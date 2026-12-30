import { MercadoPagoConfig, Payment } from "mercadopago";
import { admin } from "./firebaseAdmin.js";
import { PLANS } from "./plans.js";

/** O que aconteceu com um pagamento aprovado do Plano Prata ou Ouro. */
export type Acerto = "credited" | "already_credited" | "currency_mismatch" | "missing_reference" | "intent_not_found" | "amount_mismatch" | "invalid_package";

/**
 * Credita um pagamento APROVADO, uma única vez. É chamado pelo aviso do Mercado Pago e
 * também quando a pessoa volta ao site: se o aviso atrasar ou falhar, a compra não se perde.
 * Quem recebe e quanto recebe vêm do pedido guardado aqui, nunca do navegador.
 */
export async function settlePackagePayment(db: any, paymentId: string, payment: any): Promise<Acerto> {
  const externalRef = String(payment?.external_reference || "");
  const amount = Number(payment?.transaction_amount || 0);
  const agora = () => admin.firestore.FieldValue.serverTimestamp();
  const recusar = async (reason: Acerto, extra: Record<string, unknown> = {}) => {
    console.error(`[PAYMENT_REJECTED] ${reason} payment=${paymentId} ref=${externalRef}`);
    await db.collection("payment_errors").add({ paymentId, externalReference: externalRef || null, reason, amount, ...extra, createdAt: agora() });
    return reason;
  };

  if (payment?.currency_id !== "BRL") return recusar("currency_mismatch");
  if (!externalRef) return recusar("missing_reference");
  const intentRef = db.collection("payment_intents").doc(externalRef);
  const intentSnap = await intentRef.get();
  if (!intentSnap.exists) return recusar("intent_not_found");

  const intent = intentSnap.data() || {};
  const userId = String(intent.userId || "");
  const expectedAmount = Number(intent.expectedAmount || intent.amount || 0);
  const credits = Number(intent.credits || 0);
  const plan = intent.plan || "silver";
  if (amount !== expectedAmount) return recusar("amount_mismatch", { userId, expectedAmount });
  const pacote = PLANS[intent.packageId];
  if (!userId || !pacote || pacote.credits !== credits) return recusar("invalid_package", { userId });

  const paymentRef = db.collection("payments").doc(paymentId);
  const userRef = db.collection("users").doc(userId);
  const logRef = userRef.collection("credit_logs").doc(`pay_${paymentId}`);
  return db.runTransaction(async (t: any): Promise<Acerto> => {
    const pago = await t.get(paymentRef);
    if (pago.exists && pago.data()?.status === "credited") return "already_credited";
    const userDoc = await t.get(userRef);
    const antes = userDoc.exists ? Number(userDoc.data()?.credits || 0) : 0;
    const depois = antes + credits;
    t.set(userRef, { uid: userId, credits: depois, plan, lastPurchaseAt: agora(), updatedAt: agora() }, { merge: true });
    t.set(intentRef, { status: "credited", paymentId, creditedAt: agora(), updatedAt: agora() }, { merge: true });
    t.set(paymentRef, { paymentId, externalReference: externalRef, userId, packageId: intent.packageId, plan, amount, currency: "BRL", credits, status: "credited", createdAt: agora() });
    t.set(logRef, {
      transactionId: `pay_${paymentId}`, uid: userId, type: "purchase", amount: credits, balanceBefore: antes, balanceAfter: depois,
      packageId: intent.packageId, plan, paymentId, externalReference: externalRef, status: "completed", createdAt: agora(),
    });
    return "credited";
  });
}

/** Pergunta ao Mercado Pago como está um pedido: o aprovado vem primeiro, senão a tentativa mais nova. */
export async function findPaymentByReference(token: string, externalReference: string): Promise<any | null> {
  const busca: any = await new Payment(new MercadoPagoConfig({ accessToken: token })).search({
    options: { external_reference: externalReference, sort: "date_created", criteria: "desc" },
  });
  const achados = (busca?.results || []).filter((p: any) => p?.external_reference === externalReference);
  return achados.find((p: any) => p.status === "approved") || achados[0] || null;
}
