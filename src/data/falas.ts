import type { ConsultaGuardada } from '../types/spiritual.js';
import type { Fala } from './caminhos.js';

/** O banco guarda a data como carimbo; a tela e o servidor usam o texto ISO. */
const dataIso = (d: any): string => {
  const data = typeof d?.toDate === 'function' ? d.toDate() : typeof d?.seconds === 'number' ? new Date(d.seconds * 1000) : typeof d === 'string' ? new Date(d) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : '';
};
/** O site antigo mandava um pedido técnico junto da pergunta: na conversa vai só o que a pessoa escreveu. */
const soAPergunta = (t: string) => (/^\s*PERGUNTA DO CONSULENTE:\s*([\s\S]*?)\s*(?:A leitura possui CONTEXTO|$)/.exec(t)?.[1] || t).replace(/\*\*/g, '').trim();

/** As consultas guardadas, em forma de conversa e na ordem em que aconteceram. */
export function falasDasConsultas(consultas: ConsultaGuardada[]): Fala[] {
  return consultas
    .map((c) => ({ ...c, quando: dataIso(c.createdAt) }))
    .filter((c) => c.message && c.response && c.quando)
    .sort((a, b) => a.quando.localeCompare(b.quando))
    .flatMap((c) => [
      { id: `p_${c.id}`, de: 'pessoa' as const, texto: soAPergunta(String(c.message)), quando: c.quando },
      { id: c.id, de: 'ele' as const, texto: String(c.response).trim(), quando: c.quando, ...(c.mesa?.length ? { mesa: c.mesa } : {}) },
    ]);
}

/** Pergunta e resposta têm a mesma chave: são excluídas juntas. */
export const chaveDaConversa = (f: Fala) => f.id.replace(/^p_/, '');
