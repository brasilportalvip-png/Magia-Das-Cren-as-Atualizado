import { describe, it, expect, vi } from "vitest";
import { bancoFalso } from "./helpers/banco";

const h = vi.hoisted(() => ({ db: null as any }));
vi.mock("../api/_lib/firebaseAdmin", () => ({
  getDb: () => (h.db ??= bancoFalso()),
  admin: { firestore: { FieldValue: { serverTimestamp: () => "agora" }, Timestamp: { fromMillis: (n: number) => n } } },
}));
import { calculateConsultationCost } from "../api/_lib/ledger";
import { checkRateLimit } from "../api/_lib/rateLimit";

describe("Ledger & Custos de Consulta", () => {
  it("determina custo de 5 para Tarot", () => {
    expect(calculateConsultationCost("Tirar 3 cartas", "tarot")).toBe(5);
    expect(calculateConsultationCost("Quero uma tiragem de tarot")).toBe(5);
  });

  it("determina custo de 5 para Mapa Astral", () => {
    expect(calculateConsultationCost("Meu mapa astral completo")).toBe(5);
  });

  it("determina custo de 5 para Búzios e Ifá", () => {
    expect(calculateConsultationCost("Jogo de búzios")).toBe(5);
    expect(calculateConsultationCost("Consulta de ifá")).toBe(5);
  });

  it("determina custo de 5 para Odù, Orixás, Numerologia e Anjo", () => {
    expect(calculateConsultationCost("Qual meu odu?")).toBe(5);
    expect(calculateConsultationCost("Quem é meu anjo guardião?")).toBe(5);
    expect(calculateConsultationCost("Numerologia do meu nome")).toBe(5);
  });

  it("determina custo de 5 para temas de Amor, Dinheiro, Trabalho", () => {
    expect(calculateConsultationCost("Ele ainda me ama?")).toBe(5);
    expect(calculateConsultationCost("Como vai meu dinheiro e trabalho?")).toBe(5);
  });

  it("determina custo padrão de 5 para perguntas gerais", () => {
    expect(calculateConsultationCost("Bom dia Cigano Pablo")).toBe(5);
  });
});

describe("Rate Limiter", () => {
  it("permite requisições dentro do limite", async () => {
    const id = "test_user_ok_" + Date.now();
    const res1 = await checkRateLimit(id, 5, 1000);

    expect(res1.allowed).toBe(true);
    expect(res1.remaining).toBe(4);
  }, 15000);

  it("bloqueia quando o limite é excedido", async () => {
    const id = "test_user_blocked_" + Date.now();

    for (let i = 0; i < 3; i++) {
      await checkRateLimit(id, 3, 1000);
    }

    const res = await checkRateLimit(id, 3, 1000);

    expect(res.allowed).toBe(false);
    expect(res.remaining).toBe(0);
    expect(res.retryAfterSec).toBeDefined();
  }, 15000);
});
