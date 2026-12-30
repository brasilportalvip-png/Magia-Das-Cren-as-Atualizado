import crypto from "crypto";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { getDb, admin } from "../_lib/firebaseAdmin.js";
import { settlePackagePayment } from "../_lib/packageSettlement.js";
import { isSpecialReference, settleSpecialOrder, SPECIAL_ORDERS, SPECIAL_ORDER_ID } from "../_lib/specialPlanService.js";

const JANELA_DO_AVISO_MS = 7 * 24 * 60 * 60 * 1000;
/** `body.id` é o número do aviso, não do pagamento: usar ele perderia a compra. */
const idDoPagamento = (req: any): string => String(req.query?.["data.id"] || req.body?.data?.id || req.query?.id || "");

export function verifyWebhookSignature(req: any): { valid: boolean; reason?: string } {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;

  if (!secret) {
    if (
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_INSECURE_WEBHOOK_DEV === "true"
    ) {
      console.warn("[MERCADO_PAGO_WEBHOOK] Development mode: ALLOW_INSECURE_WEBHOOK_DEV is active");
      return { valid: true };
    }
    console.error(
      "[MERCADO_PAGO_WEBHOOK_CONFIG_ERROR] MERCADO_PAGO_WEBHOOK_SECRET is missing. Fail-closed."
    );
    return { valid: false, reason: "secret_not_configured" };
  }

  const xSignature = req.headers?.["x-signature"];
  const xRequestId = req.headers?.["x-request-id"];
  if (!xSignature || !xRequestId) {
    return { valid: false, reason: "missing_headers" };
  }

  const parts = String(xSignature).split(",");
  let ts = "";
  let v1 = "";
  for (const part of parts) {
    const [k, v] = part.split("=");
    if (k?.trim() === "ts") ts = v?.trim();
    if (k?.trim() === "v1") v1 = v?.trim();
  }

  if (!ts || !v1) {
    return { valid: false, reason: "malformed_signature" };
  }

  // O Mercado Pago manda a hora em segundos ou em milésimos, e repete o aviso por dias quando não
  // consegue entregar. Repetir não credita de novo: o valor vem da API deles e entra uma vez só.
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, reason: "invalid_timestamp" };
  }
  const enviadoEm = tsNum > 1e11 ? tsNum : tsNum * 1000;
  if (Math.abs(Date.now() - enviadoEm) > JANELA_DO_AVISO_MS) {
    return { valid: false, reason: "timestamp_expired" };
  }

  const dataId = idDoPagamento(req).toLowerCase();
  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const hmac = crypto.createHmac("sha256", secret).update(manifest).digest("hex");

  // P0-8: Constant-time comparison
  const hmacBuf = Buffer.from(hmac, "utf8");
  const v1Buf = Buffer.from(v1, "utf8");

  if (hmacBuf.length !== v1Buf.length) {
    return { valid: false, reason: "signature_length_mismatch" };
  }

  const matches = crypto.timingSafeEqual(hmacBuf, v1Buf);
  return { valid: matches, reason: matches ? undefined : "signature_mismatch" };
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(200).json({ received: true });
  }

  // Avisos de outros assuntos (merchant_order, assinatura...) não são pagamento.
  const assunto = String(req.body?.type || req.query?.type || req.query?.topic || req.body?.topic || "payment");
  if (assunto !== "payment") return res.status(200).json({ received: true, ignored: "not_a_payment" });

  try {
    // P0-7: Fail-closed signature verification
    const sigCheck = verifyWebhookSignature(req);
    if (!sigCheck.valid) {
      if (sigCheck.reason === "secret_not_configured") {
        return res.status(503).json({ error: "Webhook secret not configured in production." });
      }
      return res.status(401).json({ error: `Assinatura inválida: ${sigCheck.reason}` });
    }

    const paymentId = idDoPagamento(req);
    if (!paymentId) {
      return res.status(200).json({ received: true, ignored: "no_payment_id" });
    }

    const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
    if (!token) {
      console.error("[WEBHOOK_CONFIG_ERROR] MERCADO_PAGO_ACCESS_TOKEN not set");
      return res.status(503).json({ error: "Mercado Pago credentials not configured." });
    }

    const mp = new MercadoPagoConfig({ accessToken: token });
    const paymentClient = new Payment(mp);

    // P0-10: Fetch payment directly from official Mercado Pago API
    let paymentData: any;
    try {
      paymentData = await paymentClient.get({ id: String(paymentId) });
    } catch (e: any) {
      // Pagamento que não existe (teste do painel do Mercado Pago): encerra. Outra falha: pede para avisar de novo.
      if (Number(e?.status || e?.statusCode) === 404) return res.status(200).json({ received: true, ignored: "payment_not_found" });
      throw e;
    }
    const status = paymentData?.status;
    const currency = paymentData?.currency_id;
    const externalRef = paymentData?.external_reference;
    const transactionAmount = Number(paymentData?.transaction_amount || 0);

    const db = getDb();

    // Log raw webhook event
    await db.collection("payment_webhooks").doc(String(paymentId)).set(
      {
        paymentId: String(paymentId),
        externalReference: externalRef || null,
        status,
        currency,
        amount: transactionAmount,
        receivedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    // Plano Especial (jogo de tarot com profissional): pedido próprio, NÃO credita créditos.
    if (isSpecialReference(externalRef)) {
      const orderId = String(externalRef);
      if (!SPECIAL_ORDER_ID.test(orderId)) {
        return res.status(400).json({ error: "Pedido especial inválido." });
      }
      if (status !== "approved") {
        if (status === "rejected" || status === "cancelled") {
          const orderRef = db.collection(SPECIAL_ORDERS).doc(orderId);
          await db.runTransaction(async (t) => {
            const snap = await t.get(orderRef);
            if (snap.exists && snap.data()?.status !== "paid") {
              t.set(orderRef, { status: "rejected", providerPaymentId: String(paymentId), updatedAt: new Date().toISOString() }, { merge: true });
            }
          });
        }
        return res.status(200).json({ received: true, status, special: true });
      }
      const decision = await settleSpecialOrder(db, orderId, String(paymentId), paymentData);
      if (decision === "order_missing") {
        await db.collection("payment_errors").add({
          paymentId: String(paymentId),
          externalReference: orderId,
          reason: "special_order_not_found",
          amount: transactionAmount,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return res.status(400).json({ error: "Pedido especial não encontrado." });
      }
      if (decision === "paid" || decision === "already_processed") {
        return res.status(200).json({ success: true, received: true, special: true, paid: true });
      }
      console.error(`[WEBHOOK_SPECIAL_REJECTED] ${decision} order=${orderId} payment=${paymentId}`);
      return res.status(400).json({ error: `Pagamento especial recusado: ${decision}` });
    }

    // Only process approved payments
    if (status !== "approved") {
      return res.status(200).json({ received: true, status });
    }

    const acerto = await settlePackagePayment(db, String(paymentId), paymentData);
    if (acerto === "credited" || acerto === "already_credited") {
      return res.status(200).json({ success: true, received: true, credited: true });
    }
    // Decisão final: repetir o aviso não muda nada. O motivo fica em payment_errors.
    return res.status(200).json({ received: true, credited: false, reason: acerto });
  } catch (error: any) {
    console.error("[PAYMENT_WEBHOOK_ERROR]", error?.message || error);
    // P0-14: Classify internal errors properly so MP can retry
    return res.status(500).json({ error: "Erro interno no processamento do webhook." });
  }
}
