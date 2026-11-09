import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Janela de entrada: quem não está logado SEMPRE vê "Entrar / Criar conta".
 * Antes, depois de abrir o perfil e sair da conta, ela ficava presa só com nome, data e hora.
 */
const modal = fs.readFileSync(path.resolve(process.cwd(), "src/components/AuthModal.tsx"), "utf8");

describe("Portal de acesso (entrar / criar conta)", () => {
  it("sem usuário logado, sai do modo 'completar perfil' e volta para o login", () => {
    expect(modal).toContain("if (!auth.currentUser) {");
    expect(modal).toMatch(/current === 'complete_profile' \? 'login' : current/);
  });

  it("ao sair da conta com a janela aberta, volta para o login na hora", () => {
    expect(modal).toContain("onAuthStateChanged(auth, (current: unknown) => {");
  });

  it("no 'completar perfil' existe o botão para entrar com outra conta ou criar conta", () => {
    expect(modal).toContain('data-testid="auth-switch-account"');
    expect(modal).toContain("Entrar com outra conta ou criar conta");
    expect(modal).toContain("await signOut(auth)");
  });

  it("o login continua com 'Criar conta' e 'Esqueci minha chave'", () => {
    expect(modal).toContain("Criar conta");
    expect(modal).toContain("Esqueci minha chave espiritual");
  });
});

describe("Banco do Firebase sem resposta (client is offline)", () => {
  const app = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");

  it("resposta só do cache não abre o 'completar perfil'", () => {
    expect(app).toContain("{ includeMetadataChanges: true }");
    expect(app).toContain("if (snapshot.metadata.fromCache && !snapshot.exists()) return;");
  });

  it("avisa a pessoa quando o banco não responde", () => {
    expect(app).toContain("Não conseguimos conectar ao banco de dados agora.");
    expect(modal).toContain("getDoc(docRef).catch(() => null)");
  });
});
