import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as cloud from '../serverlib/services/ragCloud.js';
import * as gemini from '../serverlib/services/geminiService.js';
import { abrirMesa, finalidadeDoLivro } from '../serverlib/leitura.js';
import { completarEbos } from '../serverlib/ebos.js';
import { numerosDoOdu } from '../serverlib/services/bookSubjects.js';
import { getBookContext, oracleBookQuestions } from '../serverlib/services/bookContextService.js';
import { fakeFirestore } from './helpers/fakeFirestore.js';

const texto = (t: string) => `${t} `.repeat(40);
const LIVRO = [
  '# O vampirismo espiritual', texto('Quando um suga a força do outro, os dois adoecem.'),
  '# Os cristais e os signos', texto('A ametista acalma e o quartzo limpa.'),
  '# Letra B', 'boi — manso: trabalho com lucro\n\nbarco — em águas calmas: amor que chega',
  '# Letra C', 'cobra — matar: vitória sobre quem atrapalhava\n\ncama — vazia: saudade',
  '# 5. Preceitos e proibições', texto('Não comer feijão fradinho.'),
  '# O jogo de búzios (V): as qualidades e o Òpírá', '## O Òpírá: os dezesseis búzios fechados', texto('O número da caída é zero e pede limpeza com urgência.'),
].join('\n\n');
const natal = { fullName: 'Ana Lima', birthDate: '1990-05-15', birthTime: null, timezone: 'America/Sao_Paulo' };
const ler = (m: string) => getBookContext(abrirMesa(m, natal, 'America/Sao_Paulo').perguntas);
const preparar = async () => { for (let i = 0; i < 50; i++) if ((await cloud.cloudPrepare()).done) return; throw new Error('não terminou'); };

let db: ReturnType<typeof fakeFirestore>;
beforeEach(async () => {
  db = fakeFirestore();
  cloud.__useCloudForTests(db);
  vi.spyOn(gemini, 'getGeminiClient').mockReturnValue(null as any);
  await cloud.cloudIngest([{ title: 'Livro da casa', tradition: 'Umbanda', content: LIVRO }]);
  await preparar();
  cloud.__useCloudForTests(db);
});
afterEach(() => { vi.restoreAllMocks(); cloud.__useCloudForTests(null); });

describe('Ele abre o capítulo que a pessoa pede pelo nome', () => {
  it('mesmo quando o texto do capítulo não repete o título', async () => {
    expect(await ler('Pablo, me explique o vampirismo espiritual')).toContain('suga a força');
    expect(await ler('o que o livro ensina sobre os cristais e os signos?')).toContain('ametista');
  });
  it('não abre capítulo por palavra solta nem preceito sem dizer de qual odù', async () => {
    expect(await ler('me ensine a cozinhar feijoada')).not.toContain('› Abertura');
    expect(await ler('quais os preceitos e proibições?')).not.toContain('O vampirismo');
  });
  it('livro enviado antes ganha a lista de capítulos sem reenviar', async () => {
    const [ficha] = [...db.cols.get('rag_books')!.values()] as any[];
    delete ficha.store.titulos;
    await db.collection('rag_meta').doc('state').set({ revision: 'antiga' });
    cloud.__useCloudForTests(db);
    expect(await ler('Pablo, me explique o vampirismo espiritual')).not.toContain('O vampirismo espiritual ›');
    expect(await cloud.cloudPending()).toBe(true);
    await preparar();
    cloud.__useCloudForTests(db);
    expect(await ler('Pablo, me explique o vampirismo espiritual')).toContain('suga a força');
  });
  it('sonhei com cobra abre o verbete da cobra, e só ele', async () => {
    const t = await ler('Pablo, sonhei com cobras, o que significa?');
    expect(t).toContain('Sonho: cobra — matar: vitória');
    expect(t).not.toContain('Sonho: cama');
    expect(await ler('meu sonho é ter uma casa')).not.toContain('Sonho: c');
  });
  it('os dezesseis búzios fechados também têm o ensino do livro', async () => {
    expect(await getBookContext(oracleBookQuestions({ buzios: { openCount: 0, oduName: 'Òpìrà' } } as any, ''))).toContain('pede limpeza com urgência');
  });
});

it('para que serve o ebó numerado: vale a palavra do livro', () => {
  const livro = `1. [Livro | 7º Odu: Odi Meji › Abertura | p. 1]: "Nº — Para quê | O que se faz 248 — problemas conjugais | uma galinha 249 — evitar uma ação judicial dois preás para Exu (de | criação) 251 — ebó em Odi Meji para o bem | três frangos"`;
  const escrito = "Ebó 248: Problemas no lar\n• Para que serve: Reatar laços desgastados.\n• Material: 1 galinha.\n\n**Ebó nº 251**\n**Para que serve:** Trazer estabilidade.\n\nEbó 249: Justiça\n• Para que serve: Evitar ação na justiça.\n\n**Banho de Oxum**\n**Para que serve:** adoçar.";
  const saiu = "Ebó 248: Problemas no lar\n• **Para que serve:** Problemas conjugais.\n• Material: 1 galinha.\n\n**Ebó nº 251**\n**Para que serve:** Para o bem.\n\nEbó 249: Justiça\n• Para que serve: Evitar ação na justiça.\n\n**Banho de Oxum**\n**Para que serve:** adoçar.";
  expect(finalidadeDoLivro(escrito, livro)).toBe(saiu);
  expect(finalidadeDoLivro(escrito, '')).toBe(escrito);
});

describe('O título escrito na pergunta abre o capítulo', () => {
  const abre = async (titulo: string, pergunta: string) => {
    const banco = fakeFirestore();
    cloud.__useCloudForTests(banco);
    await cloud.cloudIngest([{ title: 'Outro livro da casa', tradition: 'Umbanda', content: [`# ${titulo}`, texto('Aqui está o ensino certo do capítulo.'), '# 5. Preceitos e proibições', texto('Não comer quiabo.')].join('\n\n') }]);
    await preparar();
    cloud.__useCloudForTests(banco);
    return (await ler(pergunta)).includes('ensino certo do capítulo');
  };
  it('mesmo quando o título é feito só de palavras comuns ou de nome de odù', async () => {
    expect(await abre('O que é um orixá', 'o que é um orixá?')).toBe(true);
    expect(await abre('O que são os dragões', 'Pablo, o que são os dragões?')).toBe(true);
    expect(await abre('3. O que nasceu em Ọ̀ṣẹ́ Méjì', 'o que nasceu em Oxé Meji?')).toBe(true);
    expect(await abre('4. O que Òfún Méjì diz na consulta', 'o que Ofun Meji diz na consulta?')).toBe(true);
  });
});

it('a lista dos ebós do odù sai inteira, na ordem, e sem asterisco solto', () => {
  const livro = `1. [Livro | 7º Odu: Odi Meji | p. 1]: "246 — amuleto de proteção | folhas 248 — problemas conjugais | uma galinha 252 — segurança da casa | folhas secas 281 — recuperar um doente | um coco"`;
  const escrito = "Òdí fala da cova.\n\n**Ebó 248**\n* *Para que serve:* Reatar laços.\n\n**O livro traz ainda:**\n* Ebó 245: Graça de um Egum.\n* Ebó 254: Dinheiro.\n\nQual deles toca você?";
  const saiu = completarEbos(finalidadeDoLivro(escrito, livro), livro, 7);
  expect(saiu).toContain('* **Para que serve:** Problemas conjugais.');
  const citados = [...saiu.matchAll(/Ebó (\d+)/g)].map((m) => Number(m[1]));
  expect([...new Set(citados)].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => 245 + i));
  expect(citados.slice(1)).toEqual([...citados.slice(1)].sort((a, b) => a - b));
  expect(saiu).toContain('- Ebó 252: Segurança da casa.');
  expect(saiu.endsWith('\n\nQual deles toca você?')).toBe(true);
  expect(completarEbos(saiu, livro, 7)).toBe(saiu);
  expect(completarEbos('Òdí fala da cova.\n\nQual deles toca você?', livro, 7)).toMatch(/^Òdí fala da cova\.\n\n\*\*O livro traz ainda\*\*\n- Ebó 245: Alcançar[\s\S]*\n\nQual deles toca você\?$/);
  const todos = Array.from({ length: 16 }, (_, i) => numerosDoOdu(i + 1)).flat();
  expect(todos).toEqual(Array.from({ length: 665 }, (_, i) => i + 2));
  expect(abrirMesa('me fala do odu odi e seu ebo', natal, 'America/Sao_Paulo').ebosDe).toBe(7);
  for (const q of ['qual ebó do odu odi para dinheiro?', 'me fala do odu odi']) expect(abrirMesa(q, natal, 'America/Sao_Paulo').ebosDe, q).toBeUndefined();
});
