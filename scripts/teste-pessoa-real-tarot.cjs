#!/usr/bin/env node
/**
 * TESTE DE PESSOA REAL — Plano Especial de tarot no site publicado (computador e celular).
 * Abre o navegador visível e usa o site como uma pessoa (sem login e sem pagar nada):
 *  1. visitante vê o "Novo Plano Especial" na janela de entrada e abre o plano;
 *  2. confere o texto, o preço e o botão do WhatsApp com o comprovante;
 *  3. "Contratar" sem login abre o login do site (igual aos Planos Prata e Ouro);
 *  4. o botão "✨ Tarot" do topo também abre o plano.
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');

const SITE = process.env.SITE_URL || 'https://www.magiadascrencas.com.br';
const resultados = [];
const passo = (aparelho, ok, texto) => {
  resultados.push(`${ok ? '✅ OK ' : '❌ ERRO'} [${aparelho}] ${texto}`);
  console.log(resultados[resultados.length - 1]);
};

async function conferePlano(nome, page) {
  const card = page.getByTestId('special-plan').first();
  await card.waitFor({ timeout: 10000 });
  const texto = await card.innerText();
  passo(nome, /Magia do Tarot/i.test(texto) && /Jogo com o Cigano/i.test(texto), 'título e "Jogo com o Cigano"');
  passo(nome, /78 cartas/.test(texto) && /1 hora/.test(texto) && /290,00/.test(texto), '78 cartas, 1 hora e R$ 290,00');
  passo(nome, /até 3 dias/i.test(texto), 'avisa: jogo em até 3 dias');
  const zap = decodeURIComponent((await card.getByTestId('special-plan-whatsapp').getAttribute('href')) || '');
  passo(nome, zap.includes('wa.me/5522998579764') && zap.includes('COMPROVANTE') && zap.includes('Magia das Crenças'), 'WhatsApp (22) 99857-9764 com comprovante na mensagem');
  return card;
}

async function testar(nome, opcoes) {
  const browser = await chromium.launch({ headless: false, slowMo: 150 });
  const page = await (await browser.newContext(opcoes)).newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  try {
    await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);

    // 1) Visitante: a janela de entrada mostra o Plano Especial
    const doLogin = page.getByTestId('auth-special-plan');
    if (await doLogin.isVisible().catch(() => false)) {
      passo(nome, true, 'janela de entrada mostra "Novo Plano Especial"');
      await doLogin.click();
    } else {
      passo(nome, true, 'janela de entrada não apareceu; abrindo pelo botão "✨ Tarot" do topo');
      await page.getByTestId('special-plan-open').click();
    }
    await page.getByTestId('special-plan-modal').waitFor({ timeout: 10000 });
    passo(nome, true, 'Plano Especial abriu');
    const card = await conferePlano(nome, page);
    await page.screenshot({ path: `teste-pessoa-real-${nome}.png`, fullPage: false });

    // 2) Contratar sem login → login do site
    await card.getByTestId('special-plan-buy').click();
    await page.waitForTimeout(1500);
    const loginAberto = await page.getByText('Portal de Acesso').first().isVisible().catch(() => false);
    const planoFechou = !(await page.getByTestId('special-plan-modal').isVisible().catch(() => false));
    passo(nome, loginAberto && planoFechou, '"Contratar" sem login abre o login (igual aos Planos Prata e Ouro)');

    // 3) Fecha o login e abre pelo botão do topo
    if (await page.getByTestId('auth-close').isVisible().catch(() => false)) await page.getByTestId('auth-close').click();
    await page.waitForTimeout(800);
    await page.getByTestId('special-plan-open').click();
    await page.getByTestId('special-plan-modal').waitFor({ timeout: 8000 });
    passo(nome, true, 'botão "✨ Tarot" do topo abre o plano');
    await page.getByTestId('special-plan-close').click();
    await page.waitForTimeout(500);
    passo(nome, !(await page.getByTestId('special-plan-modal').isVisible().catch(() => false)), 'botão × fecha o plano');

    passo(nome, erros.length === 0, `sem erro de JavaScript${erros.length ? ': ' + erros[0].slice(0, 120) : ''}`);
  } catch (e) {
    passo(nome, false, `falhou: ${String(e.message || e).slice(0, 160)}`);
    await page.screenshot({ path: `teste-pessoa-real-${nome}-erro.png` }).catch(() => {});
  } finally {
    await browser.close();
  }
}

(async () => {
  console.log(`\n  TESTE DE PESSOA REAL — ${SITE}\n`);
  await testar('computador', { viewport: { width: 1366, height: 860 } });
  await testar('celular', { ...devices['Pixel 5'] });
  fs.writeFileSync('relatorio-pessoa-real.txt', resultados.join('\n') + '\n', 'utf8');
  const erros = resultados.filter((r) => r.includes('ERRO')).length;
  console.log(`\n  RESULTADO: ${resultados.length - erros} OK, ${erros} com erro.\n`);
  process.exit(erros ? 1 : 0);
})();
