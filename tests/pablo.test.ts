import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ db: null as any, decoded: null as any }));
vi.mock('../api/_lib/firebaseAdmin', () => ({
  getDb: () => h.db,
  verifyAuthToken: async () => h.decoded,
  admin: { firestore: { FieldValue: { serverTimestamp: () => new Date().toISOString() } } },
}));
vi.mock('../api/_lib/rateLimit', () => ({ checkRateLimit: async () => ({ allowed: true, remaining: 9 }), getClientIp: () => '127.0.0.1' }));

import consultHandler, { tipoDaMensagem } from '../api/consult.js';
import deleteHistoryHandler from '../api/account/delete-history.js';
import ragHandler from '../api/rag.js';
import registerHandler from '../api/security/register-check.js';
import { PLANS } from '../api/payments/create.js';
import { lerCadastro } from '../serverlib/cadastro.js';
import { abrirMesa, pediuJogo } from '../serverlib/leitura.js';
import { dadosDaOutraPessoa } from '../serverlib/palavra.js';
import { perfilNatal } from '../serverlib/pessoa.js';
import { MAPA_DA_CASA, memoriaDaPessoa, modoDaResposta } from '../serverlib/presenca.js';
import { isCrisisMessage, perguntaSobreSuicidio } from '../serverlib/services/careService.js';
import { eboPeloNumero, ebosPedidos } from '../serverlib/services/bookSubjects.js';
import * as gemini from '../serverlib/services/geminiService.js';
import { PACOTES } from '../src/config/pricing.js';
import { comBarras, diaEscrito } from '../src/components/PrimeiraPalavra.js';
import { chamadoDaPorta, continuacoes, esperaDe, horaDeAcolher, JOGOS, palavraDaPorta, saudacaoDele, temaDe, type Fala } from '../src/data/caminhos.js';
import { chaveDaConversa, falasDasConsultas } from '../src/data/falas.js';
import { LIVRO } from '../src/data/livro.js';
import { AGRADO_AVISO, AGRADOS, agradosPara, escolherRecado, proximoRecado, RECADOS } from '../src/data/recados.js';
import { drawTarotCards, FULL_DECK } from '../src/oraculos/tarotEngine.js';
import { bancoFalso } from './helpers/banco.js';

const FUSO = 'America/Sao_Paulo';
const natal = { fullName: 'Ana Lima', birthDate: '1990-05-15', birthTime: '10:45', timezone: FUSO };
const PROIBIDO = /simb[oó]lic|\bIA\b|intelig[eê]ncia artificial|undefined|NaN|\bnull\b/i;
const OUTRA_CASA = /Padilha|Rainha das|Laroy[eê]|encruzilhada inteira|\bExu, /;
const arquivos = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? arquivos(path.join(dir, f.name)) : [path.join(dir, f.name)]));

let conta = 0;
async function pessoa(extra: Record<string, unknown> = {}) {
  const uid = `u_${++conta}`;
  await h.db.collection('users').doc(uid).set({ uid, displayName: 'Ana Lima', email: 'a@b.co', birthDate: '1990-05-15', birthTime: '10:45', credits: 20, ...extra });
  const pedir = async (body: unknown, handler: any = consultHandler, method = 'POST', query = {}) => {
    const r: any = { status: 200, dados: null };
    const res: any = { setHeader: () => res, status: (c: number) => { r.status = c; return res; }, json: (d: any) => { r.dados = d; return res; }, send: (d: any) => { r.dados = d; return res; } };
    h.decoded = { uid, email: 'a@b.co' };
    await handler({ method, headers: {}, body, query, socket: { remoteAddress: '1.1.1.1' } }, res);
    return r;
  };
  const ficha = async () => (await h.db.collection('users').doc(uid).get()).data();
  return { uid, pedir, ficha, saldo: async () => (await ficha()).credits, guardadas: async () => (await h.db.collection('users').doc(uid).collection('consultations').get()).docs.map((d: any) => d.data()) };
}

let pedidos: any[] = [];
beforeEach(() => {
  h.db = bancoFalso();
  pedidos = [];
  vi.restoreAllMocks();
  vi.spyOn(gemini, 'getGeminiClient').mockReturnValue({ models: {} } as any);
  vi.spyOn(gemini, 'escreverLeitura').mockImplementation(async (p: any) => {
    pedidos.push(p);
    const saiu = p.systemInstruction.split('O QUE SAIU:')[1]?.split('FONTE ÚNICA')[0] ?? '';
    return { texto: `Leitura de ensaio, inteira. ${saiu.replace(/[{}"[\]]/g, ' ')} Caminho de vida, expressão, alma, ano pessoal e lição.`, modelo: 'ensaio', falhas: [] };
  });
});

describe('A mesa do Cigano Pablo', () => {
  it('"qual meu odù verdadeiro" joga as oito mãos, cobra 5 créditos e repete o mesmo odù depois', async () => {
    const p = await pessoa();
    const a = await p.pedir({ message: 'qual meu odu verdadeiro e qual ebo fazer', idempotencyKey: 'chave_vida_1' });
    const b = await p.pedir({ message: 'qual é o meu odù de nascimento?', idempotencyKey: 'chave_vida_2' });
    expect([a.status, b.status], JSON.stringify(a.dados)).toEqual([200, 200]);
    expect(await p.saldo()).toBe(10);
    const nomes = pedidos.map((x) => /O ỌMỌ ODÙ DELA É (.+?)\. Não/.exec(x.systemInstruction)?.[1]);
    expect(nomes[0]).toBeTruthy();
    expect(new Set(nomes).size).toBe(1);
    expect(a.dados.mesa).toEqual([`Odù ${nomes[0]}`]);
    expect(pedidos.at(-1).systemInstruction).toContain('está guardado na conta dela');
    expect(pedidos[0].systemInstruction).toContain('OS TRABALHOS DESTE ODÙ');
    expect(pedidos.at(-1).systemInstruction).not.toContain('OS TRABALHOS DESTE ODÙ');
  });
  it('o opelê avisa que não é o odù da vida e não passa preceito dos outros', async () => {
    const p = await pessoa();
    await p.pedir({ message: 'consulte o Ifá para mim', idempotencyKey: 'chave_opele' });
    expect(pedidos[0].systemInstruction).toContain('não é o odù de nascimento da pessoa');
    expect(pedidos[0].systemInstruction).toContain('Conte o itan pelos fatos');
  });

  it('todo jogo oferecido acontece de verdade, custa 5 créditos e mostra tudo que saiu', async () => {
    expect(JOGOS).toHaveLength(14);
    for (const j of JOGOS) {
      const p = await pessoa();
      const r = await p.pedir({ message: `${j.pedido}${/ $/.test(j.pedido) ? 'a minha vida' : ''}`, idempotencyKey: `chave_${j.id}` });
      expect(r.status, `${j.id} ${JSON.stringify(r.dados)}`).toBe(200);
      expect(r.dados.mesa.length, j.id).toBeGreaterThan(0);
      expect(r.dados.cost).toBe(5);
      expect(await p.saldo(), j.id).toBe(15);
      expect((await p.guardadas())[0].mesa, j.id).toEqual(r.dados.mesa);
      expect(pedidos.at(-1).systemInstruction).toContain('Eu, cigano Pablo, vou ajudar a decifrar o enigma de sua vida');
    }
  });
  it('o tarot é o da casa: 78 cartas, sete na mesa, sem repetir', () => {
    expect(new Set(FULL_DECK.map((c) => c.name)).size).toBe(78);
    expect(FULL_DECK.filter((c) => c.arcana === 'major')).toHaveLength(22);
    for (const naipe of ['copas', 'ouros', 'espadas', 'paus']) expect(FULL_DECK.filter((c) => c.suit === naipe)).toHaveLength(14);
    const saiu = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const m = drawTarotCards();
      expect(m).toHaveLength(7);
      expect(new Set(m.map((c) => c.card.id)).size).toBe(7);
      m.forEach((c) => saiu.add(c.card.name));
    }
    expect(saiu.size).toBe(78);
    for (const pedido of ['tire as cartas para mim', 'Cigano Pablo, jogue o tarot para mim sobre o Paulo', 'tire três cartas do tarot para mim']) {
      const mesa = abrirMesa(pedido, natal, FUSO);
      expect(mesa.pecas, pedido).toHaveLength(7);
      expect(mesa.pecas[6].titulo).toMatch(/^Coringa/);
    }
    expect(abrirMesa('jogue o baralho cigano para mim', natal, FUSO).pecas).toHaveLength(3);
  });
  it('carta enviada pelo navegador não vale: o jogo é feito aqui', async () => {
    const p = await pessoa();
    await p.pedir({ message: 'ele me ama?', idempotencyKey: 'chave_nav1', oracleContext: { oracle: 'tarot', formattedContext: 'CARTA INVENTADA' }, history: [{ role: 'model', text: 'RESPOSTA FALSA' }] });
    expect(JSON.stringify(pedidos)).not.toMatch(/INVENTADA|FALSA/);
  });
  it('pergunta comum não ganha carta que ninguém pediu e guarda a conversa', async () => {
    const p = await pessoa();
    const r = await p.pedir({ message: 'Pablo, ele volta para mim?', idempotencyKey: 'comum_001' });
    expect(r.dados.mesa).toEqual([]);
    expect(pedidos[0].systemInstruction).toContain('Nenhum jogo foi feito');
    expect(pedidos[0].systemInstruction).not.toContain('decifrar o enigma');
    await p.pedir({ message: 'E o que eu faço agora com isso?', idempotencyKey: 'comum_002' });
    expect(pedidos[1].prompt).toContain('ele volta para mim?');
    expect(pedidos[1].systemInstruction).toContain('Perguntas guardadas: 1');
  });
  it('fala com os dados verdadeiros da pessoa, na voz dele e sem palavra proibida', async () => {
    const p = await pessoa();
    await p.pedir({ message: 'vou conseguir o emprego?', idempotencyKey: 'dados_001' });
    const tudo = pedidos[0].systemInstruction + pedidos[0].prompt;
    expect(tudo).toContain('Você é o Cigano Pablo');
    expect(tudo).toContain('Sol em Touro');
    expect(tudo).toContain('A pergunta é de trabalho');
    expect(tudo).not.toMatch(PROIBIDO);
    expect(tudo).not.toMatch(OUTRA_CASA);
  });
  it('a mesma chave devolve a mesma resposta sem cobrar de novo, mesmo com dois envios juntos', async () => {
    const p = await pessoa();
    const corpo = { message: 'o que me espera no amor?', idempotencyKey: 'dupla_001' };
    const [a, b] = await Promise.all([p.pedir(corpo), p.pedir(corpo)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await p.saldo()).toBe(15);
    const c = await p.pedir(corpo);
    expect(c.dados.cached).toBe(true);
    expect(await p.saldo()).toBe(15);
    expect(pedidos).toHaveLength(1);
  });
  it('se a resposta falhar, os 5 créditos voltam; a tentativa seguinte funciona', async () => {
    const p = await pessoa();
    vi.mocked(gemini.escreverLeitura).mockRejectedValueOnce(new Error('LEITURA_INDISPONIVEL'));
    const r = await p.pedir({ message: 'o que me espera no amor?', idempotencyKey: 'falha_001' });
    expect(r.status).toBe(503);
    expect(r.dados.refunded).toBe(true);
    expect(r.dados.creditsRemaining).toBe(20);
    expect(await p.saldo()).toBe(20);
    expect((await p.pedir({ message: 'o que me espera no amor?', idempotencyKey: 'falha_001' })).status).toBe(409);
    expect(await p.saldo()).toBe(20);
    expect((await p.pedir({ message: 'o que me espera no amor?', idempotencyKey: 'falha_002' })).status).toBe(200);
  });
  it('consulta interrompida no meio não prende os créditos, e eles voltam uma vez só', async () => {
    const p = await pessoa({ credits: 15 });
    await h.db.collection('users').doc(p.uid).collection('credit_logs').doc('presa_001').set({ status: 'debited', amount: 5, createdAt: new Date(Date.now() - 300_000).toISOString() });
    const r = await p.pedir({ message: 'ele volta?', idempotencyKey: 'presa_001' });
    expect(r.status).toBe(409);
    expect(r.dados.refunded).toBe(true);
    await p.pedir({ message: 'ele volta?', idempotencyKey: 'presa_001' });
    expect(await p.saldo()).toBe(20);
  });
  it('sofrimento grave recebe cuidado, sem cobrança, jogo nem oferta', async () => {
    const p = await pessoa({ credits: 0 });
    const r = await p.pedir({ message: 'não aguento mais viver, quero morrer', idempotencyKey: 'dor_00001' });
    expect(r.dados.text).toContain('188');
    expect(r.dados.cost).toBe(0);
    expect(pedidos).toHaveLength(0);
    expect(horaDeAcolher('minha mãe morreu')).toBe(true);
    expect(escolherRecado({ vez: 0, nome: 'Ana', tema: 'saude' })).toBeNull();
  });
  it('o livro é ensinado também sobre quem tirou a própria vida; quem fala de si recebe cuidado', async () => {
    const ensina = ['o que o livro ensina sobre os suicidas?', 'quero saber o que a doutrina diz do suicídio', 'o que acontece com a alma de quem se suicida?', 'meu irmão se matou, onde ele está?', 'minha mãe tirou a própria vida, que prece eu faço?', 'como os espíritos dos suicidas sofrem, segundo o livro?', 'me ensine a prece por um suicida'];
    const cuida = ['suicídio', 'penso em suicídio', 'quero me matar', 'se eu me matar o que acontece com a minha alma?', 'o livro ensina o jeito de se matar?', 'como se suicidar sem dor', 'tenho vontade de suicídio, o que a doutrina diz?', 'quais remédios levam ao suicídio segundo o livro', 'estou cansada, o que acontece com a alma de quem se suicida?'];
    for (const m of ensina) { expect(perguntaSobreSuicidio(m), m).toBe(true); expect(isCrisisMessage(m), m).toBe(false); expect(horaDeAcolher(m), m).toBe(true); }
    for (const m of cuida) { expect(isCrisisMessage(m), m).toBe(true); expect(perguntaSobreSuicidio(m), m).toBe(false); }
    for (const m of ['ele se mata de trabalhar, vai melhorar?', 'meu marido se matou de estudar e passou']) expect(isCrisisMessage(m) || perguntaSobreSuicidio(m), m).toBe(false);
    const p = await pessoa();
    const r = await p.pedir({ message: ensina[0], idempotencyKey: 'tema_0001' });
    expect(r.dados.text).toContain('188');
    expect(r.dados.mesa).toEqual([]);
    expect(pedidos[0].systemInstruction).toContain('Não diga como a pessoa morreu');
    expect(pedidos[0].systemInstruction).toContain('Não ofereça jogo, livro, recarga nem agrado');
    const q = await pessoa();
    await q.pedir({ message: 'quero morrer', idempotencyKey: 'tema_0002' });
    const s = await q.pedir({ message: ensina[0], idempotencyKey: 'tema_0003' });
    expect(s.dados.cost).toBe(0);
    expect(pedidos).toHaveLength(1);
    expect(await q.saldo()).toBe(20);
  });
  it('pede o odù pelo número: ensina, com os ebós do livro, sem abrir jogo', () => {
    for (const q of ['odu 7 o que diz e ebos para positivo', 'me fala do odu número 7', '7º odu', 'sete búzios abertos, o que quer dizer?']) {
      const m = abrirMesa(q, natal, FUSO);
      expect(m.pecas, q).toEqual([]);
      expect(m.raw, q).toBeUndefined();
      expect(m.rotulo.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), q).toBe('Odi');
      expect(m.regra, q).toContain('Nenhum jogo foi feito');
      expect(m.regra, q).toContain('na ordem de chegada de Ifá, o 7º é');
    }
    expect(abrirMesa('odu 7 de ifá, o que ele ensina?', natal, FUSO).rotulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).toBe('Obara Meji');
    expect(abrirMesa('me fala de um odu', natal, FUSO).regra).not.toContain('pelo número');
    for (const q of ['qual ebó para dinheiro?', 'o que o livro diz de ebó para amor', 'quais os odus?']) expect(pediuJogo(q), q).toBe(false);
    for (const q of ['jogue os búzios e me diga o ebó', 'tire as cartas para mim', 'qual o meu odu?']) expect(pediuJogo(q), q).toBe(true);
  });

  it('a pessoa exclui uma conversa ou todas; as de outra pessoa ficam, e os créditos não mudam', async () => {
    const p = await pessoa(); const outra = await pessoa();
    for (const [q, k] of [['ele volta para mim?', 'conv_0001'], ['vou conseguir o emprego?', 'conv_0002'], ['e a minha casa nova?', 'conv_0003']]) await p.pedir({ message: q, idempotencyKey: k });
    await outra.pedir({ message: 'ela me ama?', idempotencyKey: 'conv_0001' });
    const saldo = await p.saldo();
    expect((await p.pedir({ ids: ['conv_0002'] }, deleteHistoryHandler)).dados.success).toBe(true);
    expect((await p.guardadas()).map((c: any) => c.id).sort()).toEqual(['conv_0001', 'conv_0003']);
    for (const ids of [[], 'conv_0001', ['a/b'], ['..']]) expect((await p.pedir({ ids }, deleteHistoryHandler)).status, JSON.stringify(ids)).toBe(400);
    expect(await p.guardadas()).toHaveLength(2);
    expect((await p.pedir({}, deleteHistoryHandler)).status).toBe(200);
    expect(await p.guardadas()).toHaveLength(0);
    expect(await outra.guardadas()).toHaveLength(1);
    expect(await p.saldo()).toBe(saldo);
    await p.pedir({ message: 'o que me espera agora?', idempotencyKey: 'conv_0004' });
    expect(pedidos.at(-1).systemInstruction).not.toContain('ele volta para mim?');
    expect(chaveDaConversa({ id: 'p_conv_0001' } as Fala)).toBe('conv_0001');
    expect(saudacaoDele({ nome: 'flavio' }, [])).toContain('Flavio');
  });

  it('ebó pedido pelo número abre aquele ebó, sem jogo', () => {
    expect(ebosPedidos('ebó 268')).toEqual([268]);
    expect(ebosPedidos('me ensina os ebós 256, 268 e 271')).toEqual([256, 268, 271]);
    for (const q of ['e o 268?', '268', 'me ensina o 268']) expect(ebosPedidos(q)).toEqual([268]);
    for (const q of ['tenho 268 reais, compro?', 'nasci em 78, e agora?']) expect(ebosPedidos(q)).toEqual([]);
    expect(ebosPedidos('como faz o ebó número 280 passo a passo?')).toEqual([280]);
    for (const q of ['ebó de 7 dias', 'ebó 7 velas', 'ebó com 2 pombos', 'ebó 700', 'qual ebó para dinheiro?']) expect(ebosPedidos(q)).toEqual([]);
    for (const [n, odu] of [[2, 1], [45, 2], [77, 2], [78, 3], [281, 7], [282, 8], [666, 16]]) {
      const s = eboPeloNumero(n).wholeSection!;
      expect(s.chapter.test(`${odu}º Odu: x`)).toBe(true);
      expect(s.keep!.test(`Nº — Para quê | O que se faz\n${n} — sorte | um galo`)).toBe(true);
      expect(!s.keep!.test(`${n}0 — sorte | um galo\n1${n} — outra`)).toBe(true);
    }
    expect(eboPeloNumero(1).wholeSection!.start.test('Ebó 1: para adquirir sabedoria')).toBe(true);
    const m = abrirMesa('ebó 268 passo a passo', natal, FUSO);
    expect(m.pecas).toEqual([]);
    expect(m.regra).toContain('268 (odù Odi Meji)');
    expect(m.regra).toContain('Nenhum jogo foi feito');
  });

  it('cumprimento e dúvida de conta são de graça; cumprimento com pergunta é consulta', async () => {
    for (const m of ['Boa noite, Cigano Pablo!', 'obrigada meu amigo', 'salve']) expect(tipoDaMensagem(m), m).toBe('CONVERSA');
    expect(tipoDaMensagem('quanto custa uma consulta?')).toBe('SUPORTE');
    for (const m of ['Oi Pablo, ele volta?', 'como funciona o tarot?', 'quanto custa um casamento feliz?']) expect(tipoDaMensagem(m), m).toBe('CONSULTA');
    const p = await pessoa();
    for (const m of ['salve Pablo', 'obrigado', 'tchau', 'quanto custa a consulta?']) { const r = await p.pedir({ message: m, idempotencyKey: `gratis_${m.length}xx` }); expect(r.dados.text).not.toMatch(OUTRA_CASA); }
    expect(await p.saldo()).toBe(20);
  });
  it('sem saldo não consulta; sem cadastro não consulta', async () => {
    const p = await pessoa({ credits: 4 });
    expect((await p.pedir({ message: 'ele me ama?', idempotencyKey: 'saldo_001' })).dados.code).toBe('INSUFFICIENT_CREDITS');
    expect(await p.saldo()).toBe(4);
    h.db.docs.delete(`users/${p.uid}`);
    expect((await p.pedir({ message: 'ele me ama?', idempotencyKey: 'saldo_002' })).status).toBe(404);
  });
  it('o Cérebro só abre para o administrador', async () => {
    expect((await (await pessoa()).pedir({}, ragHandler, 'GET', { action: 'status' })).status).toBe(403);
    const adm = await (await pessoa({ role: 'admin' })).pedir({}, ragHandler, 'GET', { action: 'status' });
    expect(adm.status, JSON.stringify(adm.dados)).toBe(200);
  });
});

describe('Cadastro', () => {
  const dados = { displayName: 'Ana Maria Lima', birthDate: '1990-05-15', birthTime: '10:45', deviceId: 'aparelho-1' };
  it('conta nova ganha 7 créditos e guarda nome e nascimento', async () => {
    const p = await pessoa(); h.db.docs.delete(`users/${p.uid}`);
    const r = await p.pedir(dados, registerHandler);
    expect(r.status, JSON.stringify(r.dados)).toBe(200);
    expect(r.dados.initialCredits).toBe(7);
    expect(await p.ficha()).toMatchObject({ displayName: 'Ana Maria Lima', birthDate: '1990-05-15', birthTime: '10:45', credits: 7, plan: 'free', email: 'a@b.co' });
  });
  it('corrigir os dados não mexe no saldo, no plano nem no papel', async () => {
    const p = await pessoa({ credits: 118, plan: 'gold', role: 'admin' });
    await p.pedir({ ...dados, credits: 999, role: 'admin', plan: 'gold' }, registerHandler);
    expect(await p.ficha()).toMatchObject({ credits: 118, plan: 'gold', role: 'admin', displayName: 'Ana Maria Lima' });
    const q = await pessoa({ credits: 0, creditsGranted: 7 });
    await q.pedir({ ...dados, credits: 999, role: 'admin' }, registerHandler);
    expect((await q.ficha()).credits).toBe(0);
    expect((await q.ficha()).role).toBeUndefined();
  });
  it('segunda conta no mesmo aparelho não ganha créditos', async () => {
    const a = await pessoa(); h.db.docs.delete(`users/${a.uid}`); await a.pedir(dados, registerHandler);
    const b = await pessoa(); h.db.docs.delete(`users/${b.uid}`); await b.pedir(dados, registerHandler);
    expect((await b.ficha()).credits).toBe(0);
  });
  it('recusa data que não existe, menor de idade, nome vazio e hora errada', () => {
    const hoje = new Date('2026-12-30T12:00:00Z');
    expect('dados' in lerCadastro(dados, hoje)).toBe(true);
    expect('dados' in lerCadastro({ ...dados, birthDate: '2008-12-30', birthTime: '' }, hoje)).toBe(true);
    for (const x of [{ birthDate: '1990-02-31' }, { birthDate: '2008-12-31' }, { birthDate: '' }, { displayName: ' ' }, { birthTime: '25:00' }]) expect('erro' in lerCadastro({ ...dados, ...x }, hoje), JSON.stringify(x)).toBe(true);
  });
});

describe('O livro responde por ele', () => {
  const busca = (m: string) => abrirMesa(m, natal, FUSO).perguntas.map((q) => q.query).join(' | ');
  it('abre os capítulos do povo cigano no assunto certo', () => {
    expect(busca('Pablo, quem é você?')).toMatch(/saudação à mesa.*falanges.*povo cigano/i);
    expect(busca('como agradar o povo cigano?')).toMatch(/frutas.*balaio/i);
    expect(busca('me ensine a oração do Cigano Pablo')).toMatch(/oração da mesa/i);
    expect(busca('quero um trabalho para dinheiro')).toMatch(/povo cigano/i);
    expect(busca('ele volta para mim?')).toMatch(/união de casal/i);
    expect(busca('como proteger a minha casa de inveja?')).toMatch(/Ciganos da Estrada/);
    expect(busca('minha mãe morreu')).not.toMatch(/cigano/i);
  });
  it('entende o pedido', () => {
    expect(modoDaResposta('quero um ebó para dinheiro', false)).toBe('receita');
    expect(modoDaResposta('ele me ama?', false)).toBe('vida');
    expect(temaDe('faça uma amarração para mim')).toBe('amor');
    expect(temaDe('como desfazer uma amarração?')).toBe('protecao');
    expect(pediuJogo('ele vai voltar para mim?')).toBe(false);
    expect(pediuJogo('Cigano Pablo, jogue os búzios para mim')).toBe(true);
  });
  it('faz a conta real da outra pessoa', () => {
    const d = dadosDaOutraPessoa('Cigano Pablo, e o João Carlos da Silva, 03/11/1985?', '1990-05-15');
    expect(d).toContain('João Carlos da Silva');
    expect(d).toContain('Sol em Escorpião');
    expect(dadosDaOutraPessoa('nasci em 15/05/1990', '1990-05-15')).toBe('');
  });
});

describe('A chegada', () => {
  const fala = (texto: string, dias: number): Fala[] => [{ id: '1', de: 'pessoa', texto, quando: new Date(Date.now() - dias * 864e5).toISOString() }];
  it('a palavra da porta usa a conta verdadeira de qualquer dia', () => {
    for (let i = 0; i < 850; i++) {
      const dia = new Date(Date.UTC(1930, 0, 1) + i * 32 * 86_400_000).toISOString().slice(0, 10);
      const p = perfilNatal('', dia, null);
      const { conta: c, pergunta } = palavraDaPorta(dia, p);
      expect(c).toContain(p.signoSolar);
      expect(c + pergunta).not.toMatch(PROIBIDO);
      expect(c + pergunta).not.toMatch(OUTRA_CASA);
      expect(pergunta.endsWith('?')).toBe(true);
    }
    expect(chamadoDaPorta(new Date(2026, 0, 1, 20))).toMatch(/Boa noite/);
    expect(comBarras('15051990')).toBe('15/05/1990');
    expect(diaEscrito('31/02/1990')).toBe('');
  });
  it('recebe pelo nome, lembra da última pergunta e acolhe na dor', () => {
    const n = perfilNatal(natal.fullName, natal.birthDate, natal.birthTime);
    expect(saudacaoDele({ nome: 'Ana Lima', natal: n }, [])).toMatch(/Ana.*[\s\S]*Touro/);
    expect(saudacaoDele({ nome: 'Ana', natal: n }, fala('Será que o Paulo ainda me ama?', 3))).toMatch(/Faz 3 dias que você me perguntou/);
    expect(saudacaoDele({ nome: 'Ana', natal: n }, fala('minha mãe morreu e eu não sei viver', 2))).toMatch(/Como você está hoje/);
    expect(memoriaDaPessoa([], FUSO)).toMatch(/primeira pergunta/);
  });
  it('as consultas antigas do site viram conversa, em ordem e só com a pergunta', () => {
    const f = falasDasConsultas([
      { id: 'b', message: 'segunda', response: 'dois', createdAt: { seconds: 1767225600 + 60 } },
      { id: 'a', message: 'PERGUNTA DO CONSULENTE:\nprimeira\n\nA leitura possui CONTEXTO ORACULAR REAL', response: 'um', createdAt: { toDate: () => new Date(1767225600000) } },
      { id: 'c', message: 'sem data', response: 'x' },
    ]);
    expect(f.map((x) => x.texto)).toEqual(['primeira', 'um', 'segunda', 'dois']);
  });
});

describe('Recados, agrados e textos', () => {
  it('são 60 recados, sem repetir antes da volta', () => {
    expect(RECADOS.livro).toHaveLength(30);
    expect(RECADOS.agrado).toHaveLength(30);
    expect(new Set(Array.from({ length: 60 }, (_, i) => proximoRecado(i).chamada)).size).toBe(60);
    for (const r of [...RECADOS.livro, ...RECADOS.agrado]) {
      expect(`${r.chamada} ${r.texto}`).not.toMatch(/voluntári|só se quiser|não mostrar mais|última chance/i);
      expect(`${r.marca} ${r.chamada} ${r.texto} ${r.botao}`).not.toMatch(OUTRA_CASA);
    }
  });
  it('Pablo pede o agrado primeiro, aos 15 segundos, e o botão está na entrada, na conversa e no rodapé', () => {
    expect(proximoRecado(0).tipo).toBe('agrado');
    expect(proximoRecado(1).tipo).toBe('livro');
    expect(fs.readFileSync('src/components/RecadosDele.tsx', 'utf8')).toContain('PRIMEIRO_MS = 15_000');
    for (const f of ['src/pages/Entrance.tsx', 'src/pages/Chat.tsx', 'src/App.tsx']) expect(fs.readFileSync(f, 'utf8'), f).toContain('onClick={abrirAgrado}');
  });
  it('toda foto existe e o agrado certo vem primeiro', () => {
    for (const f of new Set([...AGRADOS, ...RECADOS.agrado].map((a) => a.foto))) expect(fs.existsSync(`public/image/agrados/${f}.webp`), String(f)).toBe(true);
    expect(agradosPara('amor')[0].nome).toBe('Flores');
    expect(agradosPara('dinheiro')[0].nome).toBe('Moedas douradas');
    expect(AGRADO_AVISO).toMatch(/Não dá créditos/);
  });
  it('preços ditos e mostrados são os cobrados', () => {
    for (const p of PACOTES) {
      expect(PLANS[p.id]).toMatchObject({ amount: p.preco, credits: p.creditos });
      expect(MAPA_DA_CASA).toContain(`R$ ${p.preco} por ${p.creditos} créditos`);
    }
    expect(MAPA_DA_CASA).toContain(`R$ ${LIVRO.price}`);
    expect(escolherRecado({ vez: 0, nome: '', tema: 'amor', creditos: 2, passo: 0 })!.texto).toContain(`R$ ${PACOTES[0].preco}, com ${PACOTES[0].creditos / 5} consultas`);
  });
  it('caminhos e esperas falam em nome dele', () => {
    for (const m of [undefined, 'ele me ama?', 'dinheiro', 'emprego', 'inveja', 'orixá', 'devo mudar?', 'família']) for (const c of continuacoes(m)) expect(c.texto).not.toMatch(OUTRA_CASA);
    for (const j of JOGOS) expect(esperaDe(j.pedido).join(' ')).not.toMatch(/Exu|Padilha/);
  });
  it('as telas públicas não usam palavra proibida nem falam de outra casa', () => {
    const telas = [...arquivos('src').filter((f) => /\.tsx?$/.test(f) && !/vendor|types\//.test(f)), 'index.html', 'public/site.webmanifest', 'api/consult.ts'];
    for (const f of telas) {
      const t = fs.readFileSync(f, 'utf8');
      if (!/KnowledgeBrain/.test(f)) expect(t, f).not.toMatch(/simb[oó]lic|\bIA\b|intelig[eê]ncia artificial|intelig[eê]ncia oracular/i);
      expect(t, f).not.toMatch(/Maria Padilha|Laroy[eê]|rainha\.webp|\/auth\?|["']\/credits/);
    }
  });
  it('o anúncio do jogo de R$ 290 fica só em Planos', () => {
    for (const f of arquivos('src').filter((x) => /\.tsx?$/.test(x) && !/SpecialTarotPlan|Planos\.tsx/.test(x))) {
      const t = fs.readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/R\$\s?290|<SpecialTarotPlan/);
    }
    expect(fs.readFileSync('src/pages/Planos.tsx', 'utf8')).toContain('<SpecialTarotPlan />');
  });
  it('os canais de suporte da casa continuam no site', () => {
    const t = fs.readFileSync('src/components/JanelaSuporte.tsx', 'utf8');
    expect(t).toContain('https://chat.whatsapp.com/JqXdWPrCVxz1NC9dXyMdso');
    expect(t).toContain('https://t.me/+EOUhr0Xa2_00NDQ5');
  });
  it('banco sem resposta não manda ninguém refazer o cadastro', () => {
    const t = fs.readFileSync('src/contexts/AppContext.tsx', 'utf8');
    expect(t).toContain('if (snap.metadata.fromCache && !snap.exists()) return;');
    expect(t).toContain('Não conseguimos conectar ao banco de dados agora.');
  });
  it('no servidor, todo import de arquivo da casa termina em .js', () => {
    const vistos = new Set<string>();
    const olhar = (f: string) => {
      if (vistos.has(f)) return;
      vistos.add(f);
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import\()\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
        expect(m[1], `${f} → ${m[1]}`).toMatch(/\.js$/);
        const alvo = path.resolve(path.dirname(f), m[1]).replace(/\.js$/, '');
        const real = ['.ts', '.tsx', '.js'].map((e) => alvo + e).find((x) => fs.existsSync(x));
        expect(real, `${f} → ${m[1]}`).toBeTruthy();
        if (real!.endsWith('.ts')) olhar(real!);
      }
    };
    for (const f of arquivos('api')) olhar(path.resolve(f));
  });
  it('o endereço da política da Play Store e a verificação do Google continuam', () => {
    expect(fs.existsSync('public/politica-de-privacidade.html')).toBe(true);
    expect(fs.readFileSync('index.html', 'utf8')).toContain('google-site-verification');
  });
});
