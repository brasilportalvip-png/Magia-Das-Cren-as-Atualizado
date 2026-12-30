import crypto from "crypto";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { verifyAuthToken, getDb, admin } from "../_lib/firebaseAdmin.js";
import { checkRateLimit, getClientIp } from "../_lib/rateLimit.js";
import { getSpecialPlan, TAROT_PLAN } from "../_lib/specialPlans.js";
import { findPaymentByReference } from "../_lib/packageSettlement.js";
import { SPECIAL_ORDERS, SPECIAL_ORDER_ID, settleSpecialOrder } from "../_lib/specialPlanService.js";

/**
 * Plano Especial — Magia do Tarot (jogo com profissional, R$ 290).
 *  POST /api/payments/special        → cria o pedido e o checkout do Mercado Pago (precisa de login)
 *  GET  /api/payments/special?id=... → situação do pedido (paid/pending) e nº do pagamento
 * O preço vem SEMPRE do servidor. Este plano NÃO dá créditos: depois de pago, a pessoa
 * envia o comprovante no WhatsApp e o jogo é feito em até 3 dias.
 */
export default async function handler(req: any, res: any) {
  const requestId = crypto.randomUUID();
  if (req.method === "GET") return orderStatus(req, res, requestId);
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, code: "METHOD_NOT_ALLOWED", error: "Método não permitido.", requestId });
  }

  try {
    const decoded = await verifyAuthToken(req);
    if (!decoded || !decoded.uid) {
      return res.status(401).json({
        success: false,
        code: "AUTH_REQUIRED",
        error: "Faça login para contratar o Plano Especial.",
        requestId,
      });
    }
    const userId = decoded.uid;

    const rate = await checkRateLimit(`special_create_${userId}`, 10, 60 * 1000);
    if (!rate.allowed) {
      res.setHeader?.("Retry-After", String(rate.retryAfterSec || 60));
      return res.status(429).json({ success: false, code: "RATE_LIMITED", error: "Muitas tentativas. Aguarde um minuto.", requestId });
    }

    const planId = String(req.body?.planId || TAROT_PLAN.id).trim();
    const plan = getSpecialPlan(planId);
    if (!plan) {
      return res.status(400).json({ success: false, code: "INVALID_PLAN", error: "Plano inválido.", requestId });
    }

    const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
    if (!token) {
      return res.status(503).json({
        success: false,
        code: "PAYMENT_UNAVAILABLE",
        error: "Serviço de pagamento indisponível no momento. Tente mais tarde.",
        requestId,
      });
    }

    const appUrl = process.env.APP_URL || "https://www.magiadascrencas.com.br";
    const orderId = `esp_${crypto.randomBytes(16).toString("hex")}`;
    const db = getDb();
    await db.collection(SPECIAL_ORDERS).doc(orderId).set({
      orderId,
      userId,
      userEmail: decoded.email || "",
      planId: plan.id,
      title: plan.title,
      expectedAmount: plan.price,
      currency: "BRL",
      deliveryDays: plan.deliveryDays,
      status: "pending",
      ip: getClientIp(req),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const back = (s: string) => `${appUrl}/?especial=${orderId}&pagamento=${s}`;
    const result: any = await new Preference(new MercadoPagoConfig({ accessToken: token })).create({
      body: {
        items: [
          {
            id: plan.id,
            title: `${plan.badge}: ${plan.title} - Magia das Crenças`,
            description: `${plan.professional} · Tarot de Marselha 78 cartas · 1 hora`,
            quantity: 1,
            currency_id: "BRL",
            unit_price: plan.price,
          },
        ],
        payer: { email: decoded.email || undefined },
        external_reference: orderId,
        metadata: { userId, kind: "special", planId: plan.id, orderId },
        back_urls: { success: back("sucesso"), failure: back("falhou"), pending: back("pendente") },
        auto_return: "approved",
        notification_url: `${appUrl}/api/payments/webhook`,
      },
    });

    return res.status(200).json({
      success: true,
      checkoutUrl: result.init_point || result.sandbox_init_point,
      orderId,
      requestId,
    });
  } catch (error: any) {
    console.error("[SPECIAL_CREATE_ERROR]", error?.message || error);
    return res.status(500).json({ success: false, code: "PAYMENT_CREATION_FAILED", error: "Erro ao abrir o pagamento.", requestId });
  }
}

async function orderStatus(req: any, res: any, requestId: string) {
  const id = String(req.query?.id || "");
  if (!SPECIAL_ORDER_ID.test(id)) {
    return res.status(400).json({ success: false, code: "INVALID_ORDER", error: "Pedido inválido.", requestId });
  }
  try {
    const db = getDb();
    const pedido = db.collection(SPECIAL_ORDERS).doc(id);
    let snap = await pedido.get();
    if (!snap.exists) return res.status(404).json({ success: false, code: "NOT_FOUND", error: "Pedido não encontrado.", requestId });
    // Se o aviso do Mercado Pago ainda não chegou, pergunta direto a ele.
    const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
    if (token && snap.data()?.status !== "paid") {
      try {
        const pagamento = await findPaymentByReference(token, id);
        if (pagamento?.status === "approved") {
          await settleSpecialOrder(db, id, String(pagamento.id), pagamento);
          snap = await pedido.get();
        }
      } catch (e: any) {
        console.warn("[SPECIAL_STATUS_MP_WARN]", e?.message || e);
      }
    }
    const o = snap.data() || {};
    // Só o necessário para a tela de agendamento (sem dados pessoais).
    return res.status(200).json({
      success: true,
      status: o.status || "pending",
      paid: o.status === "paid",
      paymentId: o.providerPaymentId || null,
      requestId,
    });
  } catch (error: any) {
    console.error("[SPECIAL_STATUS_ERROR]", error?.message || error);
    return res.status(500).json({ success: false, code: "INTERNAL_ERROR", error: "Erro ao consultar o pedido.", requestId });
  }
}
