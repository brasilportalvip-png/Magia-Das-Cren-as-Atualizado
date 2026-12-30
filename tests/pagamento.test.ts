import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bancoFalso } from "./helpers/banco";

/** Banco e Mercado Pago em memória: nada sai para a internet. */
const h = vi.hoisted(() => ({ db: null as any, quem: null as any, pagamentos: [] as any[], fora: false, apagados: [] as string[] }));
vi.mock("../api/_lib/firebaseAdmin", () => ({
  getDb: () => h.db,
  verifyAuthToken: async () => h.quem,
  admin: { firestore: { FieldValue: { serverTimestamp: () => "AGORA" } }, auth: () => ({ deleteUser: async (u: string) => { h.apagados.push(u); } }) },
}));
vi.mock("../api/_lib/rateLimit", () => ({ checkRateLimit: async () => ({ allowed: true, remaining: 9 }), getClientIp: () => "127.0.0.1" }));
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class { constructor(_: any) {} },
  Preference: class { async create() { return { init_point: "https://mp/pagar", id: "p1" }; } },
  Payment: class {
    async get({ id }: any) { if (h.fora) throw { status: 500 }; const p = h.pagamentos.find((x) => String(x.id) === String(id)); if (!p) throw { status: 404 }; return p; }
    async search({ options }: any) { if (h.fora) throw { status: 500 }; return { results: h.pagamentos.filter((x) => x.external_reference === options.external_reference) }; }
  },
}));

import webhook from "../api/payments/webhook";
import status from "../api/payments/status";
import criar from "../api/payments/create";
import especial from "../api/payments/special";
import apagarConta from "../api/account/delete";
import { refundCredits } from "../api/_lib/ledger";

const chamar = async (fn: any, req: any) => {
  let code = 200, json: any;
  const res: any = { setHeader() {}, status(c: number) { code = c; return res; }, json(d: any) { json = d; return res; } };
  await fn({ method: "POST", headers: {}, query: {}, body: {}, ...req }, res);
  return { code, json };
};
const creditos = async (uid = "ana") => (await h.db.collection("users").doc(uid).get()).data()?.credits;
const avisar = (id: string, ts: string | number, extra: any = {}) => {
  const v1 = crypto.createHmac("sha256", "segredo").update(`id:${id};request-id:r1;ts:${ts};`).digest("hex");
  return chamar(webhook, { headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": "r1" }, query: { "data.id": id, type: "payment" }, body: { id: 999, type: "payment", data: { id } }, ...extra });
};
let ref = "";

beforeEach(async () => {
  process.env.MERCADO_PAGO_ACCESS_TOKEN = "t"; process.env.MERCADO_PAGO_WEBHOOK_SECRET = "segredo";
  h.db = bancoFalso(); h.quem = { uid: "ana", email: "ana@exemplo.com" }; h.fora = false; h.apagados = [];
  await h.db.collection("users").doc("ana").set({ uid: "ana", credits: 2 });
  ref = (await chamar(criar, { body: { packageId: "silver" } })).json.externalReference;
  h.pagamentos = [{ id: 777, status: "approved", currency_id: "BRL", transaction_amount: 49, external_reference: ref }];
});

describe("Nenhuma compra se perde", () => {
  it("aceita a hora do aviso em segundos e em milésimos, e credita uma vez só", async () => {
    expect((await avisar("777", Date.now())).json.credited).toBe(true);
    expect((await avisar("777", Math.floor(Date.now() / 1000))).json.credited).toBe(true);
    expect((await avisar("777", Date.now() - 6 * 3600_000)).json.credited).toBe(true);
    expect(await creditos()).toBe(52);
  });
  it("aviso falso não credita", async () => {
    const r = await chamar(webhook, { headers: { "x-signature": `ts=${Date.now()},v1=${"0".repeat(64)}`, "x-request-id": "r1" }, query: { "data.id": "777" } });
    expect(r.code).toBe(401);
    expect(await creditos()).toBe(2);
  });
  it("avisos de outro assunto e pagamento inexistente encerram sem erro; Mercado Pago fora pede de novo", async () => {
    expect((await chamar(webhook, { query: { topic: "merchant_order", id: "5" } })).json.ignored).toBe("not_a_payment");
    expect((await avisar("123456", Date.now())).json.ignored).toBe("payment_not_found");
    h.fora = true;
    expect((await avisar("777", Date.now())).code).toBe(500);
  });
  it("sem aviso nenhum, a volta ao site confere e credita uma vez", async () => {
    for (const q of [{ ref, paymentId: "777" }, { ref }]) {
      expect((await chamar(status, { method: "GET", query: q })).json).toMatchObject({ approved: true, credited: true, credits: 50 });
    }
    expect((await avisar("777", Date.now())).json.credited).toBe(true);
    expect(await creditos()).toBe(52);
  });
  it("depois do aviso, a tela recebe a confirmação de aprovado", async () => {
    await avisar("777", Date.now());
    expect((await chamar(status, { method: "GET", query: { ref } })).json).toMatchObject({ approved: true, credited: true });
  });
  it("pagamento de outra pessoa, de outro pedido ou de outro valor não credita", async () => {
    h.pagamentos.push({ ...h.pagamentos[0], id: 888, external_reference: "outro" });
    h.pagamentos[0].status = "pending";
    expect((await chamar(status, { method: "GET", query: { ref, paymentId: "888" } })).json).toMatchObject({ approved: false, status: "pending" });
    h.pagamentos[0] = { ...h.pagamentos[0], status: "approved", transaction_amount: 1 };
    expect((await chamar(status, { method: "GET", query: { ref } })).json).toMatchObject({ approved: false, status: "in_review" });
    h.quem = { uid: "rui" };
    expect((await chamar(status, { method: "GET", query: { ref } })).code).toBe(403);
    expect(await creditos()).toBe(2);
  });
  it("recusado aparece como recusado; Mercado Pago fora aparece como em espera", async () => {
    h.pagamentos[0].status = "rejected";
    expect((await chamar(status, { method: "GET", query: { ref } })).json).toMatchObject({ approved: false, status: "rejected" });
    h.fora = true;
    expect((await chamar(status, { method: "GET", query: { ref } })).json).toMatchObject({ approved: false, status: "pending" });
  });
  it("o jogo com o profissional também é conferido sem o aviso, e não dá créditos", async () => {
    const id = (await chamar(especial, { body: {} })).json.orderId;
    expect((await chamar(especial, { method: "GET", query: { id } })).json.paid).toBe(false);
    h.pagamentos.push({ id: 999, status: "approved", currency_id: "BRL", transaction_amount: 290, external_reference: id });
    expect((await chamar(especial, { method: "GET", query: { id } })).json).toMatchObject({ paid: true, paymentId: "999" });
    expect(await creditos()).toBe(2);
  });
});

describe("Créditos e conta", () => {
  it("devolução que falhou é feita na próxima tentativa, uma vez só", async () => {
    await h.db.collection("users").doc("ana").collection("credit_logs").doc("refund_c1").set({ status: "refund_pending", amount: 5 });
    const pedido = { uid: "ana", amount: 5, reason: "teste", originalTransactionId: "c1" };
    expect(await refundCredits(pedido)).toBe(true);
    expect(await refundCredits(pedido)).toBe(true);
    expect(await creditos()).toBe(7);
  });
  it("excluir a conta não deixa e-mail, IP nem código da pessoa em nenhum registro", async () => {
    await avisar("777", Date.now());
    await chamar(especial, { body: {} });
    await h.db.collection("security_logs").add({ uid: "ana", email: "ana@exemplo.com", ip: "1.1.1.1" });
    await h.db.collection("users").doc("ana").collection("consultations").doc("x").set({ uid: "ana", message: "oi" });
    h.quem = { uid: "ana", auth_time: Date.now() / 1000 };
    expect((await chamar(apagarConta, {})).json.success).toBe(true);
    const resto = JSON.stringify([...h.db.docs.entries()].filter(([k]: any) => !k.startsWith("rate")).map(([, d]: any) => d));
    expect(resto).not.toMatch(/\bana\b|1\.1\.1\.1|127\.0\.0\.1/);
    expect(h.apagados).toEqual(["ana"]);
  });
});
