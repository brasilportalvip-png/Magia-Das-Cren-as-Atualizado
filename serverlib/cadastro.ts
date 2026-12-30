/** Confere o que a pessoa escreve no cadastro antes de guardar. */
export interface DadosDoCadastro { displayName: string; birthDate: string; birthTime: string }

const limpar = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim() : '');

/** Devolve os dados prontos para guardar, ou o que a pessoa precisa corrigir. */
export function lerCadastro(corpo: any, hoje = new Date()): { dados: DadosDoCadastro } | { erro: string } {
  const displayName = limpar(corpo?.displayName);
  if (displayName.length < 2 || displayName.length > 120 || !/\p{L}{2}/u.test(displayName)) return { erro: 'Escreva o seu nome completo de nascimento.' };
  const birthDate = limpar(corpo?.birthDate);
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? new Date(`${birthDate}T12:00:00Z`) : null;
  if (!dia || Number.isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== birthDate || birthDate < '1900-01-01') return { erro: 'Confira a data de nascimento: dia, mês e ano com quatro números.' };
  const limite = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(hoje);
  if (`${Number(birthDate.slice(0, 4)) + 18}${birthDate.slice(4)}` > limite) return { erro: 'Esta casa atende só maiores de 18 anos.' };
  const birthTime = limpar(corpo?.birthTime);
  if (birthTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime)) return { erro: 'Confira a hora de nascimento, ou deixe em branco.' };
  return { dados: { displayName, birthDate, birthTime } };
}
