import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, getDocs, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { apiFetch } from '../api';
import { chaveDaConversa, falasDasConsultas } from '../data/falas';
import type { Fala } from '../data/caminhos';
import type { PerfilNatal } from '../../serverlib/pessoa';
import { perfilDaFicha, type ConsultaGuardada, type UserProfile } from '../types/spiritual';

export interface Aviso { tipo: 'espera' | 'certo' | 'erro'; texto: string }
export interface Cadastro { displayName: string; birthDate: string; birthTime: string }

interface AppContextType {
  /** Quem está na conta, com o cadastro completo. */
  user: UserProfile | null;
  /** Entrou, mas falta nome ou nascimento: vai completar antes de conversar. */
  faltaCadastro: boolean;
  /** E-mail da sessão aberta, mesmo sem cadastro completo. */
  sessao: { uid: string; email: string } | null;
  /** O que a ficha já tem, para completar ou corrigir. */
  ficha: UserProfile | null;
  /** A sessão já foi conferida: antes disso não se manda ninguém para o login. */
  pronto: boolean;
  falas: Fala[];
  falasProntas: boolean;
  juntarFalas: (novas: Fala[]) => void;
  esquecerFalas: () => void;
  /** Exclui do banco e da tela as conversas escolhidas (pergunta e resposta juntas). */
  excluirConversas: (chaves: string[]) => Promise<void>;
  /** A conta do nascimento; indefinida enquanto é feita, nula quando falta a data. */
  natal: PerfilNatal | null | undefined;
  /** Respostas que chegaram nesta visita: os recados falam do assunto da última. */
  visita: { quantas: number; ultima?: string; pergunta?: string };
  contarResposta: (id: string, pergunta: string) => void;
  agradoAberto: boolean;
  abrirAgrado: () => void;
  fecharAgrado: () => void;
  suporteAberto: boolean;
  abrirSuporte: () => void;
  fecharSuporte: () => void;
  /** O que está escrito no campo da conversa: os recados e os caminhos escrevem aqui. */
  rascunho: string;
  setRascunho: (texto: string) => void;
  aviso: Aviso | null;
  setAviso: (a: Aviso | null) => void;
  login: (email: string, senha: string) => Promise<void>;
  register: (email: string, senha: string, cadastro: Cadastro) => Promise<void>;
  salvarCadastro: (cadastro: Cadastro) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  apiFetch: typeof apiFetch;
  setUserCredits: (creditos: number) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const SEM_BANCO = 'Não conseguimos conectar ao banco de dados agora. Verifique sua internet (ou desative bloqueadores de anúncio) e atualize a página.';

/** O mesmo aparelho já conhecido do site antigo: segura os créditos de boas-vindas repetidos. */
function aparelho(): string {
  try {
    const guardado = localStorage.getItem('spirit_device_id');
    if (guardado) return guardado;
    const novo = typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `d_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem('spirit_device_id', novo);
    return novo;
  } catch { return 'dev_not_tracked'; }
}

/** O recado do Firebase em português claro. */
export function erroDeAcesso(e: any): string {
  const codigo = String(e?.code || '');
  if (/invalid-credential|user-not-found|wrong-password/.test(codigo)) return 'E-mail ou senha incorretos.';
  if (/email-already-in-use/.test(codigo)) return 'Este e-mail já tem conta. Toque em Entrar.';
  if (/weak-password/.test(codigo)) return 'A senha precisa ter pelo menos 6 letras ou números.';
  if (/invalid-email/.test(codigo)) return 'Confira o e-mail: ele não parece completo.';
  if (/too-many-requests/.test(codigo)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/network-request-failed/.test(codigo)) return 'Sem conexão com a internet agora. Tente de novo.';
  if (codigo.startsWith('auth/')) return 'Não foi possível entrar agora. Tente de novo em instantes.';
  return e?.message || 'Algo falhou. Tente de novo.';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sessao, setSessao] = useState<AppContextType['sessao']>(null);
  const [ficha, setFicha] = useState<UserProfile | null>(null);
  const [pronto, setPronto] = useState(false);
  const [falas, setFalas] = useState<Fala[]>([]);
  const [falasProntas, setFalasProntas] = useState(false);
  const [natal, setNatal] = useState<PerfilNatal | null | undefined>(undefined);
  const [visita, setVisita] = useState<AppContextType['visita']>({ quantas: 0 });
  const [agradoAberto, setAgradoAberto] = useState(false);
  const [suporteAberto, setSuporteAberto] = useState(false);
  const [rascunho, setRascunho] = useState('');
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const juntarFalas = useCallback((novas: Fala[]) => setFalas((antes) => [...antes.filter((f) => !novas.some((n) => n.id === f.id)), ...novas]), []);
  const esquecerFalas = useCallback(() => setFalas([]), []);
  const excluirConversas = useCallback(async (chaves: string[]) => {
    for (let i = 0; i < chaves.length; i += 400) {
      const parte = chaves.slice(i, i + 400);
      const res = await apiFetch('/api/account/delete-history', { method: 'POST', body: JSON.stringify({ ids: parte }) });
      const dados: any = await res.json().catch(() => ({}));
      if (!res.ok || !dados.success) throw new Error(dados.error || 'Não foi possível excluir agora. Tente de novo.');
      setFalas((antes) => antes.filter((f) => !parte.includes(chaveDaConversa(f))));
    }
  }, []);
  const contarResposta = useCallback((ultima: string, pergunta: string) => setVisita((v) => ({ quantas: v.quantas + 1, ultima, pergunta })), []);
  const abrirAgrado = useCallback(() => setAgradoAberto(true), []);
  const fecharAgrado = useCallback(() => setAgradoAberto(false), []);
  const abrirSuporte = useCallback(() => setSuporteAberto(true), []);
  const fecharSuporte = useCallback(() => setSuporteAberto(false), []);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setSessao(u ? { uid: u.uid, email: u.email || '' } : null);
    if (!u) {
      setFicha(null); setFalas([]); setFalasProntas(false); setNatal(undefined); setVisita({ quantas: 0 }); setRascunho('');
      setPronto(true);
    }
  }), []);

  const uid = sessao?.uid;
  const email = useRef('');
  email.current = sessao?.email || '';
  // A ficha fica ligada ao banco: crédito comprado aparece sem atualizar a página.
  useEffect(() => {
    if (!uid) return;
    let respondeu = false;
    setPronto(false);
    const relogio = window.setTimeout(() => {
      if (respondeu) return;
      setPronto(true);
      setAviso({ tipo: 'erro', texto: SEM_BANCO });
    }, 10_000);
    const parar = onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, (snap) => {
      // Só o cache respondeu e está vazio: não dá para concluir que a pessoa não tem cadastro.
      if (snap.metadata.fromCache && !snap.exists()) return;
      if (!snap.metadata.fromCache && !respondeu) {
        respondeu = true;
        window.clearTimeout(relogio);
        setAviso((a) => (a?.texto === SEM_BANCO ? null : a));
      }
      setFicha(snap.exists() ? perfilDaFicha(snap.data(), uid, email.current) : null);
      setPronto(true);
    }, (erro) => {
      console.error('[BANCO] A ficha não abriu:', erro);
      window.clearTimeout(relogio);
      setPronto(true);
      if (auth.currentUser) setAviso({ tipo: 'erro', texto: SEM_BANCO });
    });
    getDocs(collection(db, 'users', uid, 'consultations'))
      .then((s) => setFalas((agora) => { const antigas = falasDasConsultas(s.docs.map((d) => ({ id: d.id, ...d.data() } as ConsultaGuardada))); return [...antigas, ...agora.filter((f) => !antigas.some((a) => a.id === f.id))]; }))
      .catch((e) => console.warn('[BANCO] As conversas antigas não abriram:', e))
      .finally(() => setFalasProntas(true));
    return () => { window.clearTimeout(relogio); parar(); };
  }, [uid]);

  const completo = Boolean(ficha?.fullName && ficha?.birthDate);
  const user = sessao && completo ? ficha : null;
  const faltaCadastro = Boolean(sessao && pronto && !completo);

  // A conta do nascimento é feita aqui no aparelho, com a mesma régua do servidor.
  useEffect(() => {
    if (!user) return;
    let vale = true;
    setNatal(undefined);
    import('../../serverlib/pessoa').then(({ perfilNatal }) => perfilNatal(user.fullName, user.birthDate, user.birthTime)).catch(() => null).then((n) => { if (vale) setNatal(n); });
    return () => { vale = false; };
  }, [user?.uid, user?.fullName, user?.birthDate, user?.birthTime]);

  const salvarCadastro = useCallback(async (cadastro: Cadastro) => {
    const res = await apiFetch('/api/security/register-check', {
      method: 'POST',
      body: JSON.stringify({ ...cadastro, deviceId: aparelho(), browser: navigator.userAgent, sessionSign: `${navigator.language}-${screen.width}x${screen.height}` }),
    });
    const dados: any = await res.json().catch(() => ({}));
    if (!res.ok || !dados.success) throw new Error(dados.error || 'Não foi possível guardar o cadastro agora. Tente de novo.');
  }, []);
  const login = useCallback(async (e: string, senha: string) => { await signInWithEmailAndPassword(auth, e.trim(), senha); }, []);
  const register = useCallback(async (e: string, senha: string, cadastro: Cadastro) => {
    await createUserWithEmailAndPassword(auth, e.trim(), senha);
    await salvarCadastro(cadastro);
  }, [salvarCadastro]);
  const resetPassword = useCallback((e: string) => sendPasswordResetEmail(auth, e.trim()), []);
  const logout = useCallback(async () => { await signOut(auth); }, []);
  const setUserCredits = useCallback((credits: number) => setFicha((f) => (f ? { ...f, credits } : f)), []);

  return (
    <AppContext.Provider value={{
      user, faltaCadastro, sessao, ficha, pronto, falas, falasProntas, juntarFalas, esquecerFalas, excluirConversas, natal, visita, contarResposta,
      agradoAberto, abrirAgrado, fecharAgrado, suporteAberto, abrirSuporte, fecharSuporte, rascunho, setRascunho, aviso, setAviso,
      login, register, salvarCadastro, resetPassword, logout, apiFetch, setUserCredits,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const c = useContext(AppContext);
  if (!c) throw new Error('useApp deve ser usado dentro de AppProvider');
  return c;
};
