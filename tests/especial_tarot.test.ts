import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Plano Especial — Magia do Tarot (R$ 290, jogo com profissional, comprovante no WhatsApp).
 * Banco, Mercado Pago e rate limit são simulados em memória: nada sai para a internet.
 */
const h = vi.hoisted(() => {
  const docs = new Map<string, any>();
  const added: any[] = [];
  const ref = (col: string, id: string) => ({
    id,
    path: `${col}/${id}`,
    async get() {
      const d = docs.get(`${col}/${id}`);
      return { exists: d !== undefined, data: () => (d === undefined ? undefined : { ...d }) };
    },
    async set(data: any, opts?: any) {
      const key = `${col}/${id}`;
      docs.set(key, opts?.merge ? { ...(docs.get(key) || {}), ...data } : { ...data });
    },
    collection: (sub: string) => collection(`${col}/${id}/${sub}`),
  });
  const collection = (col: string) => ({
    doc: (id: string) => ref(col, id),
    async add(data: any) {
      added.push({ col, data });
      return { id: `auto${added.length}` };
    },
  });
  const db = {
    collection,
    async runTransaction(fn: any) {
      const t = {
        get: (r: any) => r.get(),
        set: (r: any, data: any, opts?: any) => {
          void r.set(data, opts);
          return t;
        },
      };
      return fn(t);
    },
  };
  return {
    docs,
    added,
    db,
    decoded: null as any,
    payment: null as any,
    prefs: [] as any[],
  };
});

vi.mock("../api/_lib/firebaseAdmin", () => ({
  getDb: () => h.db,
  verifyAuthToken: async () => h.decoded,
  admin: { firestore: { FieldValue: { serverTimestamp: () => "SERVER_TS" } } },
}));
vi.mock("../api/_lib/rateLimit", () => ({
  checkRateLimit: async () => ({ allowed: true, remaining: 9 }),
  getClientIp: () => "127.0.0.1",
}));
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {
    constructor(_: any) {}
  },
  Preference: class {
    async create(arg: any) {
      h.prefs.push(arg);
      return { init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=1", id: "pref_1" };
    }
  },
  Payment: class {
    async get() {
      return h.payment;
    }
  },
}));

import specialHandler from "../api/payments/special";
import webhookHandler from "../api/payments/webhook";
import {
  TAROT_PLAN,
  getSpecialPlan,
  bookingMessage,
  whatsappLink,
  formatWhatsapp,
  formatBRL,
} from "../api/_lib/specialPlans";
import { decideSpecialPayment, isSpecialReference, SPECIAL_ORDER_ID } from "../api/_lib/specialPlanService";

function call(handler: any, opts: { method?: string; body?: any; query?: any; headers?: any }) {
  const req = {
    method: opts.method || "POST",
    headers: opts.headers || {},
    body: opts.body || {},
    query: opts.query || {},
    socket: { remoteAddress: "127.0.0.1" },
  };
  const out = { status: 200, data: null as any };
  const res: any = {
    status(c: number) {
      out.status = c;
      return res;
    },
    json(d: any) {
      out.data = d;
      return res;
    },
    setHeader() {},
  };
  return Promise.resolve(handler(req, res)).then(() => out);
}

beforeEach(() => {
  h.docs.clear();
  h.added.length = 0;
  h.prefs.length = 0;
  h.decoded = null;
  h.payment = null;
  process.env.MERCADO_PAGO_ACCESS_TOKEN = "TEST-TOKEN";
  process.env.ALLOW_INSECURE_WEBHOOK_DEV = "true";
  process.env.NODE_ENV = "test";
  delete process.env.MERCADO_PAGO_WEBHOOK_SECRET;
});

describe("Plano Especial — dados do plano", () => {
  it("tem exatamente o conteúdo pedido", () => {
    expect(TAROT_PLAN.subtitle).toBe("Faça um jogo com um profissional");
    expect(TAROT_PLAN.title).toBe("Magia do Tarot: o Reino Encantado das Cartas");
    expect(TAROT_PLAN.professional).toBe("Jogo com o Cigano");
    expect(TAROT_PLAN.details.join(" ")).toContain("78 cartas");
    expect(TAROT_PLAN.details.join(" ")).toContain("1 hora");
    expect(TAROT_PLAN.details.join(" ")).toContain("chamada de vídeo no WhatsApp ou por foto e áudio");
    expect(TAROT_PLAN.price).toBe(290);
    expect(formatBRL(TAROT_PLAN.price)).toBe("290,00");
    expect(TAROT_PLAN.deliveryDays).toBe(3);
  });

  it("WhatsApp (22) 99857-9764 com mensagem que já leva o comprovante", () => {
    expect(formatWhatsapp(TAROT_PLAN.whatsapp)).toBe("(22) 99857-9764");
    const msg = bookingMessage(TAROT_PLAN, { orderId: "esp_" + "a".repeat(32), paymentId: "123456789" });
    expect(msg).toContain("Magia das Crenças");
    expect(msg).toContain("COMPROVANTE DO PAGAMENTO");
    expect(msg).toContain("123456789");
    expect(msg).toContain("até 3 dias");
    const link = whatsappLink(TAROT_PLAN, msg);
    expect(link.startsWith("https://wa.me/5522998579764?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1])).toBe(msg);
  });

  it("só aceita planos conhecidos", () => {
    expect(getSpecialPlan("tarot-marselha")).toBe(TAROT_PLAN);
    expect(getSpecialPlan("toString")).toBeNull();
    expect(getSpecialPlan("gold")).toBeNull();
  });
});

describe("Plano Especial — decisão do pagamento", () => {
  const order = { planId: "tarot-marselha", status: "pending", expectedAmount: 290 };
  it("aprova só R$ 290 em BRL", () => {
    expect(decideSpecialPayment({ currency_id: "BRL", transaction_amount: 290 }, order)).toBe("paid");
    expect(decideSpecialPayment({ currency_id: "BRL", transaction_amount: 1 }, order)).toBe("amount_mismatch");
    expect(decideSpecialPayment({ currency_id: "USD", transaction_amount: 290 }, order)).toBe("currency_mismatch");
    expect(decideSpecialPayment({ currency_id: "BRL", transaction_amount: 290 }, { ...order, status: "paid" })).toBe("already_processed");
    expect(decideSpecialPayment({ currency_id: "BRL", transaction_amount: 290 }, { ...order, planId: "x" })).toBe("invalid_plan");
    expect(decideSpecialPayment({ currency_id: "BRL", transaction_amount: 290 }, { ...order, expectedAmount: 10 })).toBe("amount_mismatch");
  });
  it("reconhece referências do plano especial e não as dos planos de créditos", () => {
    expect(isSpecialReference("esp_" + "0".repeat(32))).toBe(true);
    expect(isSpecialReference("order_uid_gold_x")).toBe(false);
    expect(SPECIAL_ORDER_ID.test("esp_../../x")).toBe(false);
  });
});

describe("Plano Especial — /api/payments/special", () => {
  it("exige login para contratar (401)", async () => {
    const r = await call(specialHandler, { body: { planId: "tarot-marselha" } });
    expect(r.status).toBe(401);
    expect(h.prefs.length).toBe(0);
  });

  it("recusa método inválido (405) e plano inválido (400)", async () => {
    expect((await call(specialHandler, { method: "PUT" })).status).toBe(405);
    h.decoded = { uid: "u1", email: "pessoa@exemplo.com" };
    expect((await call(specialHandler, { body: { planId: "gold" } })).status).toBe(400);
  });

  it("cria o checkout do Mercado Pago com o preço do servidor, ignorando preço enviado", async () => {
    h.decoded = { uid: "u1", email: "pessoa@exemplo.com" };
    const r = await call(specialHandler, { body: { planId: "tarot-marselha", price: 1, unit_price: 1 } });
    expect(r.status).toBe(200);
    expect(r.data.checkoutUrl).toContain("mercadopago");
    const orderId = r.data.orderId;
    expect(SPECIAL_ORDER_ID.test(orderId)).toBe(true);
    const pref = h.prefs[0].body;
    expect(pref.items[0].unit_price).toBe(290);
    expect(pref.items[0].currency_id).toBe("BRL");
    expect(pref.external_reference).toBe(orderId);
    expect(pref.back_urls.success).toContain(`/?especial=${orderId}&pagamento=sucesso`);
    expect(pref.notification_url).toContain("/api/payments/webhook");
    const order = h.docs.get(`special_orders/${orderId}`);
    expect(order).toMatchObject({ userId: "u1", planId: "tarot-marselha", expectedAmount: 290, status: "pending" });
  });

  it("consulta o pedido sem expor dados pessoais", async () => {
    h.decoded = { uid: "u1", email: "pessoa@exemplo.com" };
    const { data } = await call(specialHandler, { body: { planId: "tarot-marselha" } });
    const r = await call(specialHandler, { method: "GET", query: { id: data.orderId } });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ success: true, status: "pending", paid: false, paymentId: null });
    expect(JSON.stringify(r.data)).not.toContain("pessoa@exemplo.com");
    expect((await call(specialHandler, { method: "GET", query: { id: "../users/u1" } })).status).toBe(400);
    expect((await call(specialHandler, { method: "GET", query: { id: "esp_" + "f".repeat(32) } })).status).toBe(404);
  });
});

describe("Plano Especial — webhook do Mercado Pago", () => {
  async function newOrder() {
    h.decoded = { uid: "u1", email: "pessoa@exemplo.com" };
    const { data } = await call(specialHandler, { body: { planId: "tarot-marselha" } });
    return data.orderId as string;
  }

  it("pagamento aprovado marca o pedido como pago, uma única vez, sem dar créditos", async () => {
    const orderId = await newOrder();
    h.payment = { status: "approved", currency_id: "BRL", transaction_amount: 290, external_reference: orderId };
    const r1 = await call(webhookHandler, { body: { data: { id: "987654321" } } });
    expect(r1.status).toBe(200);
    expect(r1.data).toMatchObject({ special: true, paid: true });
    expect(h.docs.get(`special_orders/${orderId}`)).toMatchObject({ status: "paid", providerPaymentId: "987654321" });

    const r2 = await call(webhookHandler, { body: { data: { id: "987654321" } } });
    expect(r2.status).toBe(200);
    expect(h.docs.get("users/u1")).toBeUndefined(); // nenhum crédito lançado

    const st = await call(specialHandler, { method: "GET", query: { id: orderId } });
    expect(st.data).toMatchObject({ paid: true, paymentId: "987654321" });
  });

  it("recusa valor diferente de R$ 290", async () => {
    const orderId = await newOrder();
    h.payment = { status: "approved", currency_id: "BRL", transaction_amount: 2.9, external_reference: orderId };
    const r = await call(webhookHandler, { body: { data: { id: "111" } } });
    expect(r.status).toBe(400);
    expect(h.docs.get(`special_orders/${orderId}`).status).toBe("amount_mismatch");
  });

  it("pedido inexistente é registrado como erro", async () => {
    h.payment = { status: "approved", currency_id: "BRL", transaction_amount: 290, external_reference: "esp_" + "b".repeat(32) };
    const r = await call(webhookHandler, { body: { data: { id: "222" } } });
    expect(r.status).toBe(400);
    expect(h.added.some((a) => a.data.reason === "special_order_not_found")).toBe(true);
  });

  it("pagamento recusado marca o pedido como recusado (e não mexe em pedido já pago)", async () => {
    const orderId = await newOrder();
    h.payment = { status: "rejected", currency_id: "BRL", transaction_amount: 290, external_reference: orderId };
    const r = await call(webhookHandler, { body: { data: { id: "333" } } });
    expect(r.status).toBe(200);
    expect(h.docs.get(`special_orders/${orderId}`).status).toBe("rejected");

    h.payment = { status: "approved", currency_id: "BRL", transaction_amount: 290, external_reference: orderId };
    await call(webhookHandler, { body: { data: { id: "444" } } });
    h.payment = { status: "cancelled", currency_id: "BRL", transaction_amount: 290, external_reference: orderId };
    await call(webhookHandler, { body: { data: { id: "444" } } });
    expect(h.docs.get(`special_orders/${orderId}`).status).toBe("paid");
  });

  it("os planos de créditos continuam no fluxo antigo (payment_intents)", async () => {
    h.payment = { status: "approved", currency_id: "BRL", transaction_amount: 49, external_reference: "order_u1_silver_x" };
    const r = await call(webhookHandler, { body: { data: { id: "555" } } });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ credited: false, reason: "intent_not_found" });
  });
});
