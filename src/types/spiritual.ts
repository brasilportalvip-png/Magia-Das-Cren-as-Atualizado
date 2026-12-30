import type { Angel } from '../oraculos/angelsEngine.js';
import type { DaimonResult } from '../oraculos/daimonsEngine.js';
import type { LetterDraw } from '../oraculos/hebrewLettersEngine.js';
import type { IfaResult } from '../oraculos/ifaEngine.js';
import type { SkyResult } from '../oraculos/skyEngine.js';

/** A ficha guardada no banco. Créditos, plano e papel só o servidor muda. */
export interface FichaDaConta {
  uid: string;
  displayName: string;
  email: string;
  credits: number;
  plan?: 'free' | 'silver' | 'gold';
  role?: string;
  birthDate?: string;
  birthTime?: string;
}
/** Quem consulta, como a leitura e as telas usam. */
export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  birthDate: string;
  birthTime?: string | null;
  timezone?: string;
  credits: number;
  plan?: string;
  role?: string;
}
export const perfilDaFicha = (f: Partial<FichaDaConta>, uid: string, email = ''): UserProfile => ({
  uid, fullName: String(f.displayName || ''), email: String(f.email || email), birthDate: String(f.birthDate || ''), birthTime: f.birthTime || null,
  timezone: 'America/Sao_Paulo', credits: Number(f.credits || 0), plan: f.plan, role: f.role,
});

export interface NatalData {
  fullName: string;
  birthDate: string; // YYYY-MM-DD or DD/MM/AAAA
  birthTime?: string | null; // HH:mm - opcional, informado somente se souber
  timezone?: string; // e.g. America/Sao_Paulo (contexto técnico do sistema, NÃO é dado natal)
}
/** O sentido de cada carta fica no livro; aqui só o nome dela. */
export interface TarotCard { id: string; number: number; name: string; arcana: 'major' | 'minor'; suit?: 'copas' | 'espadas' | 'ouros' | 'paus' }
export interface TarotDrawPosition { position: number; label: string; card: TarotCard }
export interface BuziosResult {
  openCount: number;
  closedCount: number;
  oduName: string;
  oduEnergy: string;
  oduAdvice: string;
  oduShadow: string;
  shellsOpenIndices: number[];
  shellsClosedIndices: number[];
}
export interface NumerologyResult {
  lifePathNumber: number;
  expressionNumber: number;
  soulUrgeNumber: number;
  /** Números de 1 a 9 que faltam no nome. */
  karmicLessons?: number[];
  personalYear?: number;
  summary: string;
  strengths: string[];
  challenges: string[];
}
export interface OracleRawResult {
  tarotSpread?: TarotDrawPosition[];
  buzios?: BuziosResult;
  numerology?: NumerologyResult;
  cabala?: any;
  astrology?: any;
  baralhoCigano?: any;
  baralhoTradicional?: any;
  moedas?: any;
  dados?: any;
  /** Segunda caída do jogo de búzios completo. */
  buziosSegundaCaida?: BuziosResult;
  ifa?: IfaResult;
  ceu?: SkyResult;
  letras?: LetterDraw[];
  anjos?: { guardiao: Angel & { period: string }; mensageiro: Angel };
  daimon?: DaimonResult;
}
/** Qual jogo foi feito; "conversa" quando não houve jogo. */
export type TipoDeLeitura = 'tarot' | 'baralho_cigano' | 'baralho_tradicional' | 'moedas' | 'dados' | 'numerology' | 'cabala' | 'astrology' | 'ifa_256' | 'lua_ceu' | 'cabala_letras' | 'buzios_completo' | 'anjos_72' | 'daimons_72' | 'conversa';
/** Uma consulta guardada em users/{uid}/consultations. As antigas têm só pergunta e resposta. */
export interface ConsultaGuardada { id: string; message?: string; response?: string; oracle?: string; mesa?: string[]; createdAt?: unknown }
