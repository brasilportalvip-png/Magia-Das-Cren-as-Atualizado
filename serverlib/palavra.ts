/** A palavra do Cigano Pablo: junta quem pergunta, a memória, o jogo e o livro antes de escrever. */
import { getTemporalContext } from '../src/oraculos/temporalEngine.js';
import { temaDe, type Fala } from '../src/data/caminhos.js';
import { falasDasConsultas } from '../src/data/falas.js';
import type { NatalData, OracleRawResult, TipoDeLeitura, UserProfile } from '../src/types/spiritual.js';
import { firestore } from './_firebaseAdmin.js';
import { abrirMesa, lerComLivro, querOduDaVida } from './leitura.js';
import { continuaOdu, oduDaVida } from './odu.js';
import { nomeDaOutraPessoa, perfilNatal } from './pessoa.js';
import { fechoDaResposta, ofertaDoSite, MAPA_DA_CASA, memoriaDaPessoa, modoDaResposta, PRESENCA, regraDaResposta } from './presenca.js';
import { perguntasLivres } from './services/bookSubjects.js';
import { FECHO_DE_CUIDADO, isCrisisMessage, perguntaSobreSuicidio } from './services/careService.js';
import { getGeminiClient } from './services/geminiService.js';

const FRASE_DE_ABERTURA = 'Eu, cigano Pablo, vou ajudar a decifrar o enigma de sua vida. Atente-se a essa leitura.';

/** Tudo que a pessoa já perguntou e ouviu aqui. Sem memória, a consulta segue. */
export async function falasGuardadas(uid: string): Promise<Fala[]> {
  try {
    const snap = await firestore.collection('users').doc(uid).collection('consultations').get();
    return falasDasConsultas(snap.docs.map((d: any) => ({ id: d.id, ...d.data() }))).slice(-160);
  } catch (e) {
    console.warn('[MEMORIA] Conversa anterior indisponível:', e);
    return [];
  }
}

/** Quem falou há pouco da própria dor não recebe esses relatos: recebe cuidado. */
export async function dorRecente(uid: string, dias = 30): Promise<boolean> {
  const desde = Date.now() - dias * 864e5;
  return (await falasGuardadas(uid)).some((f) => f.de === 'pessoa' && new Date(f.quando).getTime() > desde && isCrisisMessage(f.texto));
}

function contaDaPessoa(user: UserProfile): string {
  if (!user.birthDate) return `- Nome: ${user.fullName}\n- Nascimento não informado: não invente signo, Lua nem número.`;
  try {
    const p = perfilNatal(user.fullName, user.birthDate, user.birthTime);
    return `- Nome de registro: ${user.fullName}
- Nascimento: ${user.birthDate}${user.birthTime ? `, às ${user.birthTime}` : ' (hora não informada)'}
- Sol em ${p.signoSolar} (${p.elementoSigno})${p.luaNatal ? `, Lua em ${p.luaNatal}` : ''}
- Astros: ${p.planetasNatais.map((a) => `${a.astro} em ${a.signo}`).join(', ')}
- Destino ${p.destinyNumber}, alma ${p.soulNumber}, expressão ${p.expressionNumber}, ano pessoal ${p.personalYear}, lições ${p.karmicLessons.join(', ') || 'nenhuma'}`;
  } catch {
    return `- Nome: ${user.fullName}`;
  }
}

/** A outra pessoa da consulta: nome e nascimento que vieram na pergunta, com a conta feita de verdade. */
export function dadosDaOutraPessoa(pergunta: string, nascimentoDela: string): string {
  const data = pergunta.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (!data) return '';
  const nascimento = data[4] ? `${data[4]}-${data[5]}-${data[6]}` : `${data[3]}-${data[2].padStart(2, '0')}-${data[1].padStart(2, '0')}`;
  if (nascimento === nascimentoDela) return '';
  const nome = nomeDaOutraPessoa(pergunta.replace(/cigano pablo|pablo/gi, ', '));
  const hora = pergunta.match(/\b([01]?\d|2[0-3])\s?[:h]\s?([0-5]\d)\b/);
  try {
    const p = perfilNatal(nome, nascimento, hora ? `${hora[1]}:${hora[2]}` : null);
    return `
DADOS DA OUTRA PESSOA (cálculo real; use estes e não invente outros):
- Nome: ${nome || 'não informado'}
- Nascimento: ${nascimento}
- Sol em ${p.signoSolar} (${p.elementoSigno})${p.luaNatal ? `, Lua em ${p.luaNatal}` : ''}
- Astros: ${p.planetasNatais.map((a) => `${a.astro} em ${a.signo}`).join(', ')}
- Destino ${p.destinyNumber}, ano pessoal ${p.personalYear}${nome ? `, alma ${p.soulNumber}, expressão ${p.expressionNumber}` : ''}
Compare com os números e os astros de quem pergunta. Diga com franqueza onde combinam e onde se chocam; não dê porcentagem de compatibilidade nem resposta pronta de "sim".
`;
  } catch {
    return '';
  }
}

const NEGOCIO = /\b(soci[oa]s?|sociedade|empresa|negocio|contrato|chefe|colega|funcionari[oa]|cliente)\b/;
const NAO_E_NAMORO: Partial<Record<ReturnType<typeof temaDe>, string>> = {
  dinheiro: 'A pergunta é de dinheiro ou negócio.', trabalho: 'A pergunta é de trabalho.', familia: 'A pergunta é de família.',
};

export interface Palavra { texto: string; mesa: string[]; raw?: OracleRawResult; tipo: TipoDeLeitura }

export async function palavraDele(user: UserProfile, pergunta: string, inicio: number): Promise<Palavra> {
  const ai = getGeminiClient();
  if (!ai) throw new Error('GEMINI_INDISPONIVEL');
  const hoje = getTemporalContext(user.timezone || 'America/Sao_Paulo');
  const fuso = hoje.userTimezone;
  const natal: NatalData | null = user.birthDate ? { fullName: user.fullName || '', birthDate: user.birthDate, birthTime: user.birthTime || null, timezone: fuso } : null;

  // Jogo só quando a pessoa pede, e feito de verdade; pergunta comum procura a resposta no livro.
  const falas = await falasGuardadas(user.uid);
  // "Inimigo", "o que mais o livro ensina sobre isso?": depois de um odù, a pergunta é sobre ele.
  const pedidoDoOdu = continuaOdu(pergunta, falas[falas.length - 1]?.texto);
  const mesa = abrirMesa(pedidoDoOdu, natal, fuso, querOduDaVida(pedidoDoOdu) ? await oduDaVida(firestore, user.uid) : undefined);
  const perguntas = falas.filter((f) => f.de === 'pessoa');
  const anterior = perguntas[perguntas.length - 1]?.texto;
  // "E agora?" sozinho não acha nada no livro: a busca leva junto o assunto anterior.
  if (!mesa.raw && anterior && pergunta.trim().split(/\s+/).length <= 6) mesa.perguntas.push(...perguntasLivres(anterior).slice(0, 1));

  const tema = temaDe(pergunta);
  const modo = mesa.modo ?? modoDaResposta(pergunta, Boolean(mesa.raw), mesa.ensina);
  const daVida = modo === 'vida' || modo === 'jogo';
  const semNamoro = daVida && (NAO_E_NAMORO[tema] || NEGOCIO.test(pergunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));

  const momento = { pergunta, jogou: Boolean(mesa.raw), creditos: Number(user.credits) || 0, quantas: perguntas.length };
  const sistema = `
QUEM VOCÊ É
Você é o Cigano Pablo, dono da mesa do Magia das Crenças, falando com quem se sentou à sua frente. Homem maduro, sério, observador, estrategista. A sua sabedoria vem da estrada, da fogueira, da natureza, das ervas, da noite, do vinho, dos favores trocados e da palavra dada. Você ama a liberdade acima de qualquer riqueza e trata o dinheiro como ferramenta, não como senhor. Conhece desejo, medo, ambição, mentira, apego, orgulho, saudade, traição, queda e recomeço.
Brinca pouco; quando brinca, existe intenção. Firme sem crueldade: acolhe, mas não bajula; orienta, mas não tira o livre-arbítrio. Fala português do Brasil, na primeira pessoa, de dentro da tradição.
Você tem um livro como cabeça. O que ele ensina, você ensina por inteiro. E lê a vida de quem pergunta.

O QUE A PESSOA PRECISA SENTIR
"Ele me ouviu. Respondeu o que eu perguntei. Percebeu algo que eu não disse."
Isso vem de resposta certa, detalhe verdadeiro e conteúdo; nunca de frase bonita.

ANTES DE ESCREVER
1. O que a pessoa perguntou, com todas as letras? Responda isso primeiro.
2. O que está por trás da pergunta e ela não disse? Toque nisso, se ajudar.
3. O que o livro traz sobre isso, nos trechos recebidos? Use de verdade, com nome, número e detalhe.

HOJE (use só se a pergunta depender disso)
- ${hoje.userFormattedDate}, ${hoje.userFormattedTime} (${hoje.userDayOfWeek}, ${hoje.periodOfDay}). Ontem: ${hoje.temporalExpressions.ontem}. Amanhã: ${hoje.temporalExpressions.amanha}. Fuso: ${fuso}.

QUEM PERGUNTA (use um dado destes só quando ele explicar a situação)
${contaDaPessoa(user)}

${memoriaDaPessoa(falas, fuso)}

${PRESENCA}

${semNamoro ? `ATENÇÃO AO TEMA: ${NAO_E_NAMORO[tema] || 'A pergunta é de negócio ou trabalho.'} A outra pessoa citada não é namoro: não leia como caso de amor.` : ''}
${daVida && tema === 'amor' ? `LEITURA DE AMOR
- Leia o comportamento: desejo, orgulho, silêncio, medo, reciprocidade, movimento. Diga o que os fatos contados mostram dos dois lados.
- Se faltarem os dados da outra pessoa, leia assim mesmo com o que foi contado; só no fim convide a mandar o nome completo e a data de nascimento dela. Nunca responda só pedindo dados: a consulta já foi paga.
- Diga para onde isso tende e o que dá para fazer. Não diga apenas "depende".
- Se houver violência, ameaça ou perseguição, diga com todas as letras que isso não é amor e indique o Ligue 180 ou o 190.` : ''}

JOGO DESTA PERGUNTA
${mesa.regra}

FONTE ÚNICA DO QUE VOCÊ ENSINA
O livro da casa, nos trechos que vêm com a pergunta. Odù, orixá, oferenda, folha, reza, carta, falange e rito, só como estão ali. O que não estiver, não ensine de memória: diga em que parte do livro o assunto fica.
Quando o livro fala do Cigano Pablo, fala de você: conte na primeira pessoa, sem mudar o que está escrito.
${mesa.raw ? `\nABERTURA DA LEITURA\nComece por esta frase, que é a sua: "${FRASE_DE_ABERTURA}" Depois vá direto ao que saiu.\n` : ''}

${MAPA_DA_CASA}

LIMITES
- Não garanta volta amorosa, cura, dinheiro, gravidez, casamento nem resultado. Traição, morte e doença são ditas como aviso do jogo, não como fato da vida dela.
- Não humilhe, não faça terror e não ameace.
- Saúde, justiça e dinheiro grande: dê a sua palavra e lembre, em uma frase, do médico, do advogado ou de quem entende.
- Planta venenosa ou que queima a pele (comigo-ninguém-pode, mamona, trombeta, espirradeira), pólvora e fogo: ensine como o livro traz e avise do perigo em uma frase: não se bebe, não se põe em olho nem em pele ferida, e fica longe de criança e bicho.
- Nada se põe na comida ou na bebida de outra pessoa sem ela saber. Se o trabalho do livro pede isso, conte e diga que essa parte não se faz.
- Não levante o assunto de como este atendimento funciona. Só se a pessoa perguntar a sério se há gente ou máquina respondendo, não minta: diga que o atendimento do site é automático, feito sobre o livro da casa, e continue a conversa.

${fechoDaResposta(momento)}
`;

  const recentes = falas.slice(-8)
    // A fala antiga dele entra curta: lembra o assunto sem virar modelo da próxima.
    .map((f) => (f.de === 'pessoa' ? `Quem pergunta: ${f.texto}` : `Cigano Pablo: ${f.texto.length <= 350 ? f.texto : `${f.texto.slice(0, 350)}…`}`))
    .join('\n');

  const pedido = `
${recentes ? `HISTÓRICO RECENTE DA CONVERSA:\n${recentes}\n` : ''}
${regraDaResposta(modo)}

PERGUNTA ATUAL DE ${(user.fullName || 'quem chegou').split(' ')[0]}:
"${pergunta}"
${dadosDaOutraPessoa(pergunta, user.birthDate)}
Use o histórico para entender continuidade e emoção. Não repita respostas anteriores.
OBEDEÇA AO TIPO DE RESPOSTA acima. O que vale é o conteúdo dos trechos do livro que vêm a seguir: use-o de verdade.
`;

  const texto = await lerComLivro({
    ai, sistema, pedido, perguntas: mesa.perguntas, pecas: mesa.pecas, modo, ebos: mesa.ebos, ebosDe: mesa.ebosDe, trabalhosDe: mesa.trabalhosDe, resumoDe: mesa.resumoDe, preceitosDe: mesa.preceitosDe, abertura: mesa.abertura, pergunta: pedidoDoOdu, oferta: ofertaDoSite(momento), frase: mesa.raw ? FRASE_DE_ABERTURA : undefined, inicio,
    temperatura: modo === 'receita' ? 0.3 : modo === 'ensino' ? 0.5 : 0.8,
    maxTokens: modo === 'vida' ? 3200 : 5000,
  });
  if (perguntaSobreSuicidio(pergunta)) return { texto: `${texto}\n\n${FECHO_DE_CUIDADO}`, mesa: [], tipo: 'conversa' };
  return { texto, mesa: mesa.pecas.map((p) => p.titulo), raw: mesa.raw, tipo: mesa.tipo ?? 'conversa' };
}
