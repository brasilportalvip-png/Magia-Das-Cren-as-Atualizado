import crypto from "crypto";
import { verifyAuthToken, getDb, admin } from "./_lib/firebaseAdmin.js";
import { checkRateLimit, getClientIp } from "./_lib/rateLimit.js";
import { calculateConsultationCost, debitCredits, refundCredits, markDebitCompleted } from "./_lib/ledger.js";
import { dorRecente, palavraDele } from "../serverlib/palavra.js";
import { careReply, isCrisisMessage, perguntaSobreSuicidio } from "../serverlib/services/careService.js";
import { logger } from "../serverlib/services/logger.js";
import { getTemporalContext } from "../src/oraculos/temporalEngine.js";
import { perfilDaFicha, type UserProfile } from "../src/types/spiritual.js";

export type TipoDeMensagem = "CONVERSA" | "SUPORTE" | "CONSULTA";

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Só é conversa de graça quando não sobra pergunta: "Oi Pablo, ele volta?" é consulta, não cumprimento. */
const CORTESIA = /\b(oi+|ola|opa|salve|optcha|laroye|sarava|bom dia|boa tarde|boa noite|boa madrugada|tudo bem|tudo bom|como vai|como (voce|vc|o senhor) esta|(voce|vc) esta bem|obrigad[oa]|grat[oa]|gratidao|valeu|axe|amem|tchau|ate mais|ate logo|por tudo|pel[ao] (ajuda|resposta|conselho|atencao)|muito|cigano|pablo|senhor|seu|sua|meu|minha|amigo|voce|vc|a|e|o)\b/g;
const DE_CONTA = /\bquanto custa\b.*\b(consult\w*|credito\w*|pergunt\w*)|\b(comprar|valor|preco|pacote|plano|planos|recarga) (d[eo]s? )?creditos?\b|\bpolitica de privacidade\b|\bajuda com a (minha )?conta\b|\bsuporte\b|\bmeu pagamento\b|\bmeus creditos\b/;

export function tipoDaMensagem(message: string): TipoDeMensagem {
  const t = plano(message);
  if (DE_CONTA.test(t)) return "SUPORTE";
  return t.replace(CORTESIA, " ").replace(/[^a-z0-9]/g, "") ? "CONSULTA" : "CONVERSA";
}

const SUPORTE = "Cada consulta usa 5 créditos. A Recarga tem o plano Prata, R$ 49 por 50 créditos, e o plano Ouro, R$ 120 por 125. O pagamento é pelo Mercado Pago.\n\nSe o problema é com a sua conta ou com um pagamento, toque em **Suporte**, aqui embaixo, e conte o que houve.";

function cumprimento(user: UserProfile, message: string): string {
  const t = plano(message);
  const nome = user.fullName.split(" ")[0];
  if (/\b(obrigad[oa]|grat[oa]|gratidao|valeu)\b/.test(t)) return `Palavra dada, palavra cumprida${nome ? `, ${nome}` : ""}. Vá em paz, e volte quando a estrada pedir.`;
  if (/\b(tchau|ate mais|ate logo)\b/.test(t)) return `Boa estrada${nome ? `, ${nome}` : ""}. Quando precisar, a minha mesa está posta.`;
  return `Salve! ${getTemporalContext(user.timezone || "America/Sao_Paulo").greeting}${nome ? `, ${nome}` : ""}. Sente-se e me conte o que trouxe você até aqui.`;
}

/** Se o servidor caiu no meio da consulta, ela não fica presa: passado o tempo máximo, os créditos voltam. */
const CONSULTA_PERDIDA_MS = 120_000;
const quando = (c: any): number => (typeof c?.toMillis === "function" ? c.toMillis() : typeof c?.toDate === "function" ? c.toDate().getTime() : Number(new Date(c)) || 0);

export default async function handler(req: any, res: any) {
  const inicio = Date.now();
  const requestId = crypto.randomUUID();
  const falha = (status: number, code: string, error: string, extra: Record<string, unknown> = {}) =>
    res.status(status).json({ success: false, code, error, requestId, ...extra });

  if (req.method !== "POST") return falha(405, "METHOD_NOT_ALLOWED", "Método não permitido.");
  if (Number(req.headers?.["content-length"] || 0) > 256 * 1024) return falha(413, "PAYLOAD_TOO_LARGE", "Mensagem grande demais.");

  try {
    const decoded = await verifyAuthToken(req);
    if (!decoded?.uid) return falha(401, "AUTH_REQUIRED", "Entre na sua conta para fazer a consulta.");
    const uid = decoded.uid;

    const [porConta, porIp] = [
      await checkRateLimit(`consult_uid_${uid}`, 20, 60 * 1000),
      await checkRateLimit(`consult_ip_${getClientIp(req)}`, 40, 60 * 1000),
    ];
    if (!porConta.allowed || !porIp.allowed) {
      res.setHeader("Retry-After", String(Math.max(porConta.retryAfterSec || 0, porIp.retryAfterSec || 0) || 60));
      return falha(429, "RATE_LIMITED", "Muitas perguntas em sequência. Espere um minuto e envie de novo.");
    }

    const message = typeof req.body?.message === "string" ? req.body.message.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
    if (!message || message.length > 3000) return falha(400, "INVALID_MESSAGE", "A pergunta precisa ter de 1 a 3.000 letras.");

    const rawKey = req.body?.idempotencyKey || req.body?.requestId || req.headers?.["x-idempotency-key"];
    const chaveLida = typeof rawKey === "string" ? rawKey.replace(/[^a-zA-Z0-9_-]/g, "") : "";
    const chave = chaveLida.length >= 8 && chaveLida.length <= 128 ? chaveLida : `c_${crypto.randomUUID()}`;

    const db = getDb();
    const userRef = db.collection("users").doc(uid);
    const consultaRef = userRef.collection("consultations").doc(chave);

    // Uma chave por consulta: a mesma chave devolve a mesma resposta, sem cobrar nem jogar de novo.
    const [userDoc, guardada] = await Promise.all([userRef.get(), consultaRef.get()]);
    if (!userDoc.exists) return falha(404, "USER_NOT_FOUND", "Complete o seu cadastro para consultar.");
    const user = perfilDaFicha(userDoc.data() as any, uid, decoded.email || "");
    if (guardada.exists) {
      const c = guardada.data() || {};
      return res.status(200).json({ success: true, text: c.response, mesa: c.mesa || [], consultationId: chave, cost: c.cost || 0, creditsRemaining: user.credits, cached: true, requestId });
    }

    const guardar = (texto: string, extra: Record<string, unknown>) => consultaRef.set({
      id: chave, uid, oracle: "conversa", message, response: texto, cost: 0, isContingency: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(), ...extra,
    });

    // Sofrimento grave não vira consulta nem cobrança: a resposta é de cuidado e não gasta créditos.
    if (isCrisisMessage(message) || (perguntaSobreSuicidio(message) && (await dorRecente(uid)))) {
      const texto = careReply(message);
      await guardar(texto, {}).catch((e: unknown) => logger.warn("Conversa de cuidado não foi guardada", { error: String(e) }));
      return res.status(200).json({ success: true, text: texto, mesa: [], consultationId: chave, cost: 0, creditsRemaining: user.credits, requestId });
    }
    const tipo = tipoDaMensagem(message);
    if (tipo !== "CONSULTA") {
      return res.status(200).json({ success: true, text: tipo === "SUPORTE" ? SUPORTE : cumprimento(user, message), mesa: [], consultationId: chave, cost: 0, creditsRemaining: user.credits, requestId });
    }

    const cost = calculateConsultationCost(message);
    const registroRef = userRef.collection("credit_logs").doc(chave);
    const debito = await registroRef.get();
    if (debito.exists) {
      const devolucao = await userRef.collection("credit_logs").doc(`refund_${chave}`).get();
      const jaVoltou = devolucao.exists && devolucao.data()?.status !== "refund_pending";
      if (!jaVoltou && debito.data()?.status === "debited") {
        if (Date.now() - quando(debito.data()?.createdAt) < CONSULTA_PERDIDA_MS) return falha(409, "OPERATION_IN_PROGRESS", "Pablo ainda está respondendo. Aguarde um instante.");
        const voltou = await refundCredits({ uid, amount: cost, reason: "Consulta interrompida antes da resposta", originalTransactionId: chave });
        return falha(409, "OPERATION_PREVIOUSLY_FAILED", voltou ? "A consulta foi interrompida e os créditos já voltaram. Envie a pergunta de novo." : "A consulta foi interrompida. Toque em Suporte para receber os créditos de volta.", voltou ? { refunded: true, creditsRemaining: user.credits + cost } : {});
      }
      return falha(409, "OPERATION_PREVIOUSLY_FAILED", "Esta tentativa foi encerrada. Envie a pergunta de novo.", { creditsRemaining: user.credits });
    }

    const semSaldo = (saldo: number) => falha(402, "INSUFFICIENT_CREDITS", "Você precisa de 5 créditos para esta consulta.", { creditsRequired: cost, creditsAvailable: saldo });
    if (user.credits < cost) return semSaldo(user.credits);

    const cobranca = await debitCredits({ uid, amount: cost, reason: "Consulta com o Cigano Pablo", idempotencyKey: chave, consultationId: chave });
    if (!cobranca.success) {
      return /insuficiente/i.test(cobranca.error || "") ? semSaldo(0) : falha(503, "DEBIT_FAILED", "Não foi possível abrir a consulta agora. Nenhum crédito foi gasto.");
    }
    if (cobranca.repeated) return falha(409, "OPERATION_IN_PROGRESS", "Pablo ainda está respondendo. Aguarde um instante.");
    const saldo = Number(cobranca.balanceAfter || 0);

    try {
      const palavra = await palavraDele({ ...user, credits: saldo }, message, inicio);
      // A resposta já está pronta e paga: se guardar falhar, ela é entregue mesmo assim.
      await guardar(palavra.texto, { oracle: palavra.tipo, cost, ...(palavra.mesa.length ? { mesa: palavra.mesa } : {}) })
        .catch((e: unknown) => logger.error("Consulta entregue, mas não guardada", e));
      await markDebitCompleted(uid, chave);
      return res.status(200).json({ success: true, text: palavra.texto, mesa: palavra.mesa, oracle: palavra.tipo, consultationId: chave, cost, creditsRemaining: saldo, requestId });
    } catch (err) {
      logger.error("Consulta sem resposta: devolvendo os créditos", err);
      const voltou = await refundCredits({ uid, amount: cost, reason: "A resposta não pôde ser concluída", originalTransactionId: chave });
      return falha(503, "ORACLE_UNAVAILABLE", voltou
        ? "Não consegui completar a sua resposta agora. Os 5 créditos já voltaram para você: envie a pergunta de novo."
        : "Não consegui completar a sua resposta agora. Toque em Suporte para receber os seus 5 créditos de volta.",
      { refunded: voltou, ...(voltou ? { creditsRemaining: saldo + cost } : {}) });
    }
  } catch (error: any) {
    logger.error("Falha na consulta", error);
    return falha(500, "INTERNAL_ERROR", "Algo falhou aqui. Envie a pergunta de novo em instantes.");
  }
}
