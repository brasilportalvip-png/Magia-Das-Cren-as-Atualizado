/** Coisa do livro chamada pelo nome (carta, número, espírito, anjo, sonho): abre a ficha certa em vez de procurar por palavra solta. */
import { angelByNumber } from '../src/oraculos/angelsEngine.js';
import { LENORMAND_DECK } from '../src/oraculos/baralhoCiganoEngine.js';
import { daimonByNumber } from '../src/oraculos/daimonsEngine.js';
import { FULL_DECK } from '../src/oraculos/tarotEngine.js';
import type { Tema } from '../src/data/caminhos.js';
import type { OracleRawResult } from '../src/types/spiritual.js';
import { chapterOf, oracleBookQuestions, type BookQuestion } from './services/bookContextService.js';
import { CHAMADO, simples, tituloIoruba } from './services/bookSubjects.js';

const tem = (f: string, nome: string) => ` ${f} `.includes(` ${simples(nome)} `);
const DAIMONS = Array.from({ length: 72 }, (_, i) => daimonByNumber(i + 1));
const ANJOS = Array.from({ length: 72 }, (_, i) => angelByNumber(i + 1));
const semArtigo = (n: string) => simples(n).replace(/^(o|a|os|as) /, '');
const fichas = (raw: unknown) => oracleBookQuestions(raw as OracleRawResult, '');

/** Seções que o livro já traz prontas para um assunto. */
const secao = (chapter: RegExp, start: RegExp, query: string, take: number, extra: Partial<NonNullable<BookQuestion['wholeSection']>> = {}): BookQuestion =>
  ({ query, names: [query], wholeSection: { chapter, start, ...extra }, take });

export function citadosNoLivro(mensagem: string, orixa?: { nome: string; secao: string }): BookQuestion[] {
  const f = simples(mensagem);
  const lista: BookQuestion[] = [];

  const sonho = /\bsonh(ei|o|ar|ava|amos|ou)\b(?: (?:muito|sempre|ontem|hoje|que|com|em|de|estava|vi|via|tinha|um|uma|uns|umas|o|a|os|as|meu|minha|significa|quer|dizer))* (\w{3,})/.exec(f)?.[2];
  if (sonho && !/^(significa|dizer|quer|profetico)/.test(sonho)) {
    const raiz = ({ cobra: 'serpente', cobras: 'serpente', cachorro: 'cao', cachorros: 'cao', defunto: 'morto', falecido: 'morto', morta: 'morto' }[sonho] ?? sonho).replace(/s$/, '');
    const acha = [...raiz].map((l) => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' }[l] ?? l)).join('');
    lista.push(
      secao(/^O significado dos sonhos/i, /./, 'O significado dos sonhos (o dicionário do Capa Preta)', 3, { keep: new RegExp(`•\\s*${acha}`, 'i'), radius: 90 }),
      secao(/^A explicação dos sonhos/i, /./, 'A explicação dos sonhos e aparições noturnas', 2, { keep: new RegExp(acha, 'i') }),
    );
    return lista;
  }
  if (/\b(cigan[oa]|lenormand)\b/.test(f)) {
    const c = LENORMAND_DECK.find((x) => tem(f, semArtigo(x.name)) && !/^cigan/.test(semArtigo(x.name)));
    if (c) lista.push(...fichas({ baralhoCigano: { cards: [{ card: c }] } }));
  } else if (/\b(carta|taro|tarot|arcano)\b/.test(f)) {
    const c = [...FULL_DECK].sort((a, b) => b.name.length - a.name.length).find((x) => tem(f, semArtigo(x.name)));
    if (c) lista.push(...fichas({ tarotSpread: [{ card: c }] }));
  }
  const n = /\b(?:numero|numerologia|destino|caminho de vida|ano pessoal)\D{0,18}\b(11|22|33|[1-9])\b/.exec(f)?.[1];
  if (n) lista.push(chapterOf('O sentido dos números palavras-chave luz sombra', /^(O sentido dos n[uú]meros|Os anos pessoais)/i, 3));
  if (/\b(goetia|daimon|daemon|demonio|espirito|salomao|quem e)\b/.test(f)) {
    const d = DAIMONS.find((x) => x.name.length > 4 && tem(f, x.name));
    if (d) lista.push({ query: `Espírito ${d.name} categoria legiões como aparece o que o livro lhe atribui`, names: [d.name], line: new RegExp(`Nº: ${d.number} — Espírito:`), topic: /72 esp[ií]ritos|goetia/i, take: 1 });
  }
  if (/\b(anjo|genio)\b/.test(f)) {
    const a = ANJOS.find((x) => x.name.length > 3 && tem(f, x.name));
    if (a) lista.push({ query: `Gênio ${a.name} dias que rege influência boa influência contrária`, names: [a.name], line: new RegExp(`Gênio: ${a.number} —`), topic: /g[eê]nios|72 anjos/i, take: 1 });
    if (/\b(orac(ao|oes)|reza|prece|anjo da guarda)\b/.test(f)) lista.push(chapterOf('Poderosa oração ao anjo da guarda para fortalecer o espírito', /^Mais ora[cç][oõ]es de prote[cç][aã]o/i, 2, /anjo da guarda/i));
  }
  if (/\bassent\w+\b/.test(f) && /\b(exu|pombagira|pomba gira)\b/.test(f.replace(CHAMADO, ''))) lista.push(secao(/^Os assentamentos de Exu e de Pombagira/i, /./, 'Os assentamentos de Exu e de Pombagira', 7, { radius: 40 }));
  if (/\bfalanges?\b/.test(f)) lista.push(
    secao(/falanges de Exu e Pombagira/i, /^As falanges/i, 'As falanges de Exu e Pombagira de cada orixá', 4),
    { query: 'As falanges dentro das linhas da umbanda', names: ['As falanges dentro das linhas'], take: 2 },
  );
  if (/\b(egum|egun|eguns|egungun|ancestrais)\b/.test(f) && !/\b(ebo|trabalho|amarr\w+|tirar|afastar)\b/.test(f)) lista.push(
    { query: 'Egún os ancestrais quem são', names: ['Egún', 'Egúngún', 'Bàbá Egun'], topic: /eg[uú]n|ancestrais/i, take: 4 },
  );
  if (orixa) {
    if (/\b(rezas?|orac(ao|oes)|prece|cantigas?|oriki|louvor)\b/.test(f)) lista.push(secao(/rezas e cantigas do terreiro/i, tituloIoruba(orixa.secao), 'Oríkìs, rezas e cantigas do terreiro', 4, { radius: 60 }));
    if (/\b(oferend\w+|oferec\w+|agrad\w+|comidas?|presente|dar)\b/.test(f) && orixa.secao !== 'esu') lista.push(secao(/^Mais eb[oó]s/i, /^As oferendas de cada orix/i, 'As oferendas de cada orixá oferenda onde e como', 3));
  }
  return lista;
}

/** O que o livro traz do povo cigano, por assunto da pergunta. */
const CIGANOS = /^Os ax[eé]s e servi[cç]os para os Exus, as Pombagiras e os Ciganos/i;
const NUMERADOS = /^Os trabalhos numerados/i;
const DINHEIRO = [
  secao(NUMERADOS, /^4\. Para trazer dinheiro/i, 'Para trazer dinheiro com o povo cigano frutas fitas canela cravo moedas mel vinho', 2),
  secao(CIGANOS, /Cigano Zartur/i, 'Serviço para o Cigano Zartur para prosperidade taça sal grosso punhal moedas', 1),
];
const PROTECAO = secao(CIGANOS, /Ciganos da Estrada/i, 'Axé para os Ciganos da Estrada para proteção e harmonia estrela de cinco pontas', 1);
const AMOR = [
  secao(CIGANOS, /uni[aã]o de casal/i, 'Axé cigano para união de casal mamão mel fitas farinha de milho', 2),
  secao(/^Eb[oó]s e trabalhos de Exu/i, /Cigana ajudar a sair um casamento/i, 'Para a Cigana ajudar a sair um casamento balaio espelhos vinho pandeiro baralho', 2),
];
const PARA_A_VIDA: Partial<Record<Tema, BookQuestion[]>> = {
  amor: AMOR, dinheiro: DINHEIRO, trabalho: DINHEIRO, protecao: [PROTECAO],
  familia: [PROTECAO, { query: 'paz em casa união da família ebó material como se faz', take: 3 }],
  decisao: [{ query: 'abertura de caminhos ritual material como se faz', take: 3 }],
  geral: [PROTECAO, { query: 'abertura de caminhos ritual material como se faz', take: 3 }],
};
/** Pergunta da vida: além do trecho que as palavras acharem, vai uma receita do livro que sirva ao assunto. */
export const receitaPara = (tema: Tema): BookQuestion[] => PARA_A_VIDA[tema] ?? [];

const FALA_DE_CIGANO = /\b(cigan[oa]s?|pablo|santa sara|sua|para voce|pra voce|te (dar|oferecer|agradar)|lhe (dar|oferecer))\b/;
const QUEM_E_ELE = /\b(quem (e|foi|era|sao) (voce|vc|o senhor|o? ?(cigano )?pablo|os ciganos|o povo cigano)|(sua|tua) (historia|vida|falange|linha|origem|mesa)|(historia|vida|origem|falanges?|pontos?|linha|costumes?|mesa) (cigana|d[oe]s? (cigan[oa]s?|povo cigano|pablo))|fal[ae] (de voce|de si|(de|do|sobre) (o )?(cigano )?pablo|(do|sobre o) povo cigano)|de onde (voce|vc|o senhor) ve[ji]o)\b/;
/** Pergunta sobre ele ou o povo cigano, ou agrado para eles: abre o que o livro diz. */
export function doCigano(mensagem: string, tema: Tema): BookQuestion[] {
  const inteira = simples(mensagem);
  const f = inteira.replace(CHAMADO, '');
  // Baralho cigano é jogo; carta do baralho já tem a ficha dela.
  if (/\bbaralho\b/.test(f)) return [];
  if (QUEM_E_ELE.test(f) || QUEM_E_ELE.test(inteira)) return [
    { query: 'a saudação à mesa', titulo: 'a saudação à mesa', take: 1 },
    secao(/falanges de Exu e Pombagira/i, /^As falanges/i, 'As falanges de Exu e Pombagira de cada orixá Oxum os ciganos Cigano Pablo Vladimir Juarez', 2, { keep: /Cigano Pablo/ }),
    secao(/^Os pontos cantados de Exu, Pombagira/i, /pontos do povo cigano/i, 'Os pontos do povo cigano', 2),
    { query: 'os costumes da mesa cigana brasileira', titulo: 'os costumes da mesa cigana brasileira', take: 1 },
  ];
  if (!FALA_DE_CIGANO.test(f)) return [];
  if (/\bpontos?\b/.test(f)) return [secao(/^Os pontos cantados de Exu, Pombagira/i, /pontos do povo cigano/i, 'Os pontos do povo cigano', 2)];
  if (/\b(orac(ao|oes)|rezas?|prece|saudac(ao|oes))\b/.test(f)) return [{ query: 'a oração da mesa', titulo: 'a oração da mesa', take: 1 }, { query: 'a saudação à mesa', titulo: 'a saudação à mesa', take: 1 }];
  if (/\b(oferend\w+|oferec\w+|agrad\w+|presente\w*|gosta\w*|dar|levar)\b/.test(f)) return [DINHEIRO[0], AMOR[1], { query: 'os costumes da mesa cigana brasileira', titulo: 'os costumes da mesa cigana brasileira', take: 1 }];
  if (/\b(banhos?|pedidos?|trabalhos?|ebos?|feiticos?|simpatias?|amarrac\w+|abrir|magias?|velas?|axes?)\b/.test(f)) return receitaPara(tema);
  return [];
}
