import crypto from "crypto";
import { verifyAuthToken, getDb } from "../_lib/firebaseAdmin.js";
import { checkRateLimit } from "../_lib/rateLimit.js";

export default async function handler(req: any, res: any) {
  const requestId = crypto.randomUUID();

  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      code: "METHOD_NOT_ALLOWED",
      error: "Método não permitido.",
      requestId,
    });
  }

  try {
    const decoded = await verifyAuthToken(req);
    if (!decoded || !decoded.uid) {
      return res.status(401).json({
        success: false,
        code: "AUTH_REQUIRED",
        error: "Não autorizado.",
        requestId,
      });
    }

    const uid = decoded.uid;

    // Com `ids`, apaga só as conversas escolhidas. Sem `ids`, apaga todas.
    const escolheu = req.body?.ids !== undefined;
    const ids: string[] = escolheu && Array.isArray(req.body.ids) ? [...new Set<string>(req.body.ids.map(String))] : [];
    if (escolheu && (!ids.length || ids.length > 400 || ids.some((id) => !/^(?!\.{1,2}$|__.*__$)[^/]{1,200}$/.test(id)))) {
      return res.status(400).json({ success: false, code: "INVALID_IDS", error: "Escolha quais conversas excluir.", requestId });
    }

    const rate = await checkRateLimit(`${escolheu ? "delete_some" : "delete_history"}_${uid}`, escolheu ? 40 : 5, 60 * 1000);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSec || 60));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        error: "Muitas solicitações recentes. Tente novamente mais tarde.",
        requestId,
      });
    }

    const db = getDb();

const consultationsRef = db
  .collection("users")
  .doc(uid)
  .collection("consultations");

if (escolheu) {
  const batch = db.batch();
  ids.forEach((id) => batch.delete(consultationsRef.doc(id)));
  await batch.commit();
  return res.status(200).json({ success: true, deleted: ids.length, requestId });
}

while (true) {
  const snap = await consultationsRef
    .limit(400)
    .get();

  if (snap.empty) {
    break;
  }

  const batch = db.batch();

  snap.docs.forEach((document) => {
    batch.delete(document.ref);
  });

  await batch.commit();

  if (snap.size < 400) {
    break;
  }
}

    return res.status(200).json({
      success: true,
      message: "Histórico de consultas espirituais excluído com sucesso.",
      requestId,
    });
  } catch (error: any) {
    console.error("[DELETE_HISTORY_ERROR]", error);
    return res.status(500).json({
      success: false,
      code: "INTERNAL_ERROR",
      error: "Erro ao excluir histórico de consultas.",
      requestId,
    });
  }
}
