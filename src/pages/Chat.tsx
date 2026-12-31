import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Coins, Gift, HelpCircle, Send, Trash2, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CaminhosDaConversa } from '../components/CaminhosDaConversa';
import { ExcluirConversas } from '../components/ExcluirConversas';
import { EsperaDele, prepararEspera } from '../components/EsperaDele';
import { TextoDele } from '../components/TextoDele';
import { ORACLE_QUESTION_COST } from '../config/pricing';
import { chaveDaConversa } from '../data/falas';
import { saudacaoDele, ultimaPergunta, type Fala } from '../data/caminhos';

const novaChave = () => (typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `c_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`);
/** Sem conversa há este tempo, ele recebe a pessoa de novo. */
const NOVA_VISITA_MS = 3 * 60 * 60 * 1000;
const LIMITE = 2000;

/** Uma consulta que saiu daqui e ainda não voltou: a mesma chave recupera a resposta sem cobrar de novo. */
interface Pendente { chave: string; texto: string; quando: string }
const guardada = (uid: string) => `pablo_consulta_${uid}`;
const lerPendente = (uid: string): Pendente | null => {
  try {
    const p = JSON.parse(sessionStorage.getItem(guardada(uid)) || 'null');
    return p && typeof p.chave === 'string' && typeof p.texto === 'string' ? p : null;
  } catch { return null; }
};
const gravarPendente = (uid: string, p: Pendente | null) => {
  try { if (p) sessionStorage.setItem(guardada(uid), JSON.stringify(p)); else sessionStorage.removeItem(guardada(uid)); } catch { /* sem armazenamento */ }
};

/** Cartas do mesmo lugar ficam na mesma linha: "Primeira resposta: A, B, C". */
const agrupar = (mesa: string[]) => {
  const grupos: Array<[string, string[]]> = [];
  for (const peca of mesa) {
    const m = /^([^:]{3,24}): (.+)$/.exec(peca);
    const casa = m?.[1] ?? '', fim = grupos[grupos.length - 1];
    if (casa && fim?.[0] === casa) fim[1].push(m![2]); else grupos.push([casa, [m ? m[2] : peca]]);
  }
  return grupos;
};

export const Chat: React.FC = () => {
  const { user, falas, falasProntas, juntarFalas, excluirConversas, natal, apiFetch, setUserCredits, visita, contarResposta, abrirAgrado, abrirSuporte, rascunho, setRascunho } = useApp();
  const navigate = useNavigate();
  const uid = user!.uid;
  const [saudacao, setSaudacao] = useState<Fala | null>(null);
  const [esperando, setEsperando] = useState<string | null>(null);
  const [pendente, setPendente] = useState<Pendente | null>(() => lerPendente(uid));
  const [aviso, setAviso] = useState('');
  /** Janela de excluir: vazia escolhe entre novas, antigas e todas; com chave, é uma conversa só. */
  const [excluir, setExcluir] = useState<{ uma?: string } | null>(null);
  const conversa = useRef<HTMLDivElement>(null);
  const ultima = useRef<HTMLDivElement>(null);
  const ocupado = useRef(false);

  useEffect(prepararEspera, []);
  // Ele fala primeiro: quem chega, ou volta depois de um tempo, é recebido com o que ele já sabe.
  useEffect(() => {
    if (!falasProntas || saudacao || natal === undefined) return;
    const fim = falas[falas.length - 1];
    if (fim && Date.now() - new Date(fim.quando).getTime() < NOVA_VISITA_MS) return;
    setSaudacao({ id: 'saudacao', de: 'ele', texto: saudacaoDele({ nome: user?.fullName, natal }, falas), quando: new Date().toISOString() });
  }, [falasProntas, falas, natal, saudacao, user?.fullName]);

  const antes = saudacao ? falas.filter((f) => f.quando < saudacao.quando) : falas;
  const depois = saudacao ? falas.filter((f) => f.quando >= saudacao.quando) : [];
  const tela = saudacao ? [...antes, saudacao, ...depois] : falas;
  const fim = tela[tela.length - 1];

  // A resposta começa pelo início, sem seguir a rolagem de quem lê.
  useEffect(() => {
    const caixa = conversa.current;
    if (!caixa || !fim) return;
    const quadro = requestAnimationFrame(() => {
      caixa.scrollTop = !esperando && fim.de === 'ele' && ultima.current ? Math.max(0, ultima.current.offsetTop - 12) : caixa.scrollHeight;
    });
    return () => cancelAnimationFrame(quadro);
  }, [fim?.id, esperando]);

  const escrever = (texto: string) => {
    setRascunho(texto);
    requestAnimationFrame(() => {
      const campo = document.getElementById('campo_pergunta') as HTMLTextAreaElement | null;
      campo?.focus();
      campo?.setSelectionRange(texto.length, texto.length);
    });
  };

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (ocupado.current) return;
    const consulta: Pendente = pendente ?? { chave: novaChave(), texto: rascunho.trim(), quando: new Date().toISOString() };
    if (!consulta.texto) return;
    ocupado.current = true;
    setAviso('');
    gravarPendente(uid, consulta);
    setPendente(consulta);
    setEsperando(consulta.texto);
    if (!pendente) { setRascunho(''); juntarFalas([{ id: `p_${consulta.chave}`, de: 'pessoa', texto: consulta.texto, quando: consulta.quando }]); }
    const encerrar = () => { gravarPendente(uid, null); setPendente(null); };
    const corte = new AbortController();
    const relogio = setTimeout(() => corte.abort(), 70_000);
    try {
      const res = await apiFetch('/api/consult', { method: 'POST', signal: corte.signal, body: JSON.stringify({ message: consulta.texto, idempotencyKey: consulta.chave }) });
      const dados: any = await res.json().catch(() => ({}));
      if (typeof dados.creditsRemaining === 'number') setUserCredits(dados.creditsRemaining);
      if (res.ok && dados.text) {
        const id = dados.consultationId || `r_${consulta.chave}`;
        juntarFalas([
          ...(falas.some((f) => f.id === `p_${consulta.chave}`) || !pendente ? [] : [{ id: `p_${consulta.chave}`, de: 'pessoa' as const, texto: consulta.texto, quando: consulta.quando }]),
          { id, de: 'ele', texto: dados.text, quando: new Date().toISOString(), ...(dados.mesa?.length ? { mesa: dados.mesa } : {}) },
        ]);
        encerrar();
        if (dados.cost > 0) contarResposta(id, consulta.texto);
        return;
      }
      // Só fica pendente o que o servidor ainda pode estar respondendo; o resto acabou aqui, sem cobrança.
      if (dados.code === 'OPERATION_IN_PROGRESS' || (res.status >= 500 && !dados.code)) {
        setAviso(dados.error || 'A resposta ainda não chegou.');
        return;
      }
      encerrar();
      setRascunho(consulta.texto);
      setAviso(dados.error || 'Não foi possível concluir esta consulta. Tente de novo.');
      if (dados.code === 'INSUFFICIENT_CREDITS') navigate('/planos');
    } catch {
      setAviso('A conexão caiu antes de a resposta chegar.');
    } finally {
      clearTimeout(relogio);
      ocupado.current = false;
      setEsperando(null);
    }
  };

  const semSaldo = user!.credits < ORACLE_QUESTION_COST;
  const atalho = 'inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-vinho-2 bg-noite px-1 text-base font-bold text-zinc-100 hover:border-ouro cursor-pointer max-[374px]:text-sm';

  return (
    <section className="mx-auto flex h-[calc(100dvh-128px)] min-h-[400px] w-full max-w-7xl flex-col gap-2.5 px-2.5 py-2.5 sm:px-6 lg:grid lg:h-[calc(100dvh-64px)] lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-8 lg:py-5">
      <div className="hidden lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-5 lg:pb-6 lg:text-center">
        <div className="relative w-full">
          <div aria-hidden="true" className={`absolute -inset-4 rounded-t-full bg-carmim blur-3xl transition-opacity duration-700 ${esperando ? 'opacity-70' : 'opacity-25'}`} />
          <img src="/image/pablo.webp" alt="Cigano Pablo" width={600} height={941} className="relative aspect-[4/5] max-h-[52dvh] w-full rounded-t-full border-2 border-ouro object-cover object-top" />
        </div>
        <p className="font-titulo text-3xl font-bold leading-tight text-white drop-shadow-[0_2px_8px_#000]">Fale comigo. Aqui ninguém julga você.</p>
        <button type="button" onClick={abrirAgrado} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-ouro/70 bg-noite/90 text-lg font-bold text-ouro hover:bg-vinho cursor-pointer"><Gift className="h-5 w-5" /> Deixar um agrado</button>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-vinho-2 bg-noite p-3 shadow-[0_20px_50px_rgba(0,0,0,0.92)] sm:p-5">
        <div id="conversa" ref={conversa} tabIndex={0} aria-label="Conversa com o Cigano Pablo" className="relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain pr-2" style={{ overflowAnchor: 'none' }}>
          {!fim && <p className="p-4 text-lg text-zinc-200">Pablo está chegando…</p>}
          {tela.map((f, i) => (
            <div key={f.id} ref={i === tela.length - 1 ? ultima : null} className={`flex max-w-full pb-1 sm:max-w-[92%] ${f.de === 'ele' ? 'mr-auto' : 'ml-auto justify-end'}`}>
              <div className={`min-w-0 rounded-2xl p-4 text-[17px] leading-7 sm:p-5 sm:text-lg sm:leading-8 ${f.de === 'ele' ? 'rounded-tl-none border border-vinho-2 bg-[#1c0f07] text-white' : 'rounded-tr-none bg-vinho-2 text-white'}`}>
                {f.mesa && f.mesa.length > 0 && (
                  <div className="mb-4 border-l-4 border-ouro bg-black/50 py-2 pl-3 pr-2" data-testid="mesa-do-jogo">
                    <p className="text-base font-bold text-ouro">O que saiu na mesa</p>
                    <ul className="mt-1 space-y-1">{agrupar(f.mesa).map(([casa, pecas]) => <li key={casa + pecas[0]} className="text-base leading-snug text-white">{casa && <strong className="text-ouro-claro">{casa}: </strong>}{pecas.join(', ')}</li>)}</ul>
                  </div>
                )}
                {f.de === 'ele' ? <TextoDele texto={f.texto} chegando={f.id === visita.ultima} /> : <p className="whitespace-pre-line">{f.texto}</p>}
                {f.id !== 'saudacao' && (
                  <div className="-mb-2 mt-1 flex items-center justify-end gap-2 text-sm text-zinc-300">
                    <span>{new Date(f.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                    {!esperando && !pendente && (f.de === 'ele' || !falas.some((r) => r.id === chaveDaConversa(f))) && <button type="button" onClick={() => setExcluir({ uma: chaveDaConversa(f) })} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-base font-bold text-white underline decoration-white/40 underline-offset-4 hover:bg-black/40 cursor-pointer"><Trash2 className="h-4 w-4" /> Excluir</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
          {esperando && <EsperaDele pergunta={esperando} />}
          {!esperando && !pendente && fim?.de === 'ele' && <CaminhosDaConversa key={fim.id} pergunta={ultimaPergunta(tela)?.texto} onEscrever={escrever} onAgrado={abrirAgrado} />}
        </div>

        <div className="mt-2 border-t border-vinho-2 pt-2">
          <div className="flex gap-1.5 pb-2 sm:gap-2">
            <button type="button" onClick={() => navigate('/perfil')} className={atalho}><User className="hidden h-5 w-5 sm:block" /> Perfil</button>
            <button type="button" onClick={() => navigate('/planos')} className={`${atalho} !text-ouro`}><Coins className="hidden h-5 w-5 sm:block" /> Recarga</button>
            <button type="button" onClick={abrirAgrado} className={`${atalho} lg:hidden`}><Gift className="hidden h-5 w-5 sm:block" /> Agrado</button>
            <button type="button" onClick={abrirSuporte} className={atalho}><HelpCircle className="hidden h-5 w-5 sm:block" /> Suporte</button>
          </div>
          {aviso && !esperando && <p role="alert" className="mb-2 rounded-lg border border-ouro/50 bg-vinho px-3 py-2 text-base leading-snug text-ouro-claro">{aviso}</p>}
          {pendente && !esperando && (
            <button type="button" onClick={() => void enviar()} className="mb-2 min-h-[48px] w-full rounded-xl bg-ouro px-4 text-base font-extrabold text-black cursor-pointer">Buscar a minha resposta, sem cobrar de novo</button>
          )}
          <form onSubmit={enviar} className="flex gap-2">
            <textarea
              id="campo_pergunta" rows={2} maxLength={LIMITE} value={rascunho} disabled={Boolean(esperando || pendente)} aria-label="Sua pergunta para o Cigano Pablo"
              onChange={(e) => setRascunho(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar(); } }}
              placeholder={semSaldo ? 'Faltam créditos. Toque em Recarga.' : 'Pergunte ao Cigano Pablo'}
              className="w-full min-w-0 flex-1 resize-none rounded-xl border-2 border-vinho-2 bg-black px-4 py-3 text-[17px] leading-6 text-white placeholder-zinc-400 focus:border-ouro focus:outline-none disabled:opacity-60"
            />
            <button type="submit" aria-label="Enviar pergunta" disabled={Boolean(esperando || pendente) || !rascunho.trim()} className="grid w-16 shrink-0 place-items-center rounded-xl bg-carmim text-white hover:brightness-110 disabled:opacity-40 cursor-pointer"><Send className="h-6 w-6" /></button>
          </form>
          <div className="mt-1 flex min-h-[44px] items-center justify-between gap-3 px-1">
            <p className="min-w-0 text-sm leading-tight text-ouro">Cada consulta usa 5 créditos</p>
            {falas.length > 0 && <button type="button" onClick={() => setExcluir({})} disabled={Boolean(esperando || pendente)} className="inline-flex shrink-0 min-h-[44px] items-center gap-1.5 text-base font-bold text-white underline decoration-white/40 underline-offset-4 hover:text-ouro disabled:opacity-50 cursor-pointer"><Trash2 className="h-4 w-4" /> Excluir conversas</button>}
          </div>
        </div>
      </div>
      {excluir && (
        <ExcluirConversas conversas={falas.map((f) => ({ chave: chaveDaConversa(f), quando: f.quando }))} uma={excluir.uma} onFechar={() => setExcluir(null)}
          onExcluir={async (chaves) => {
            await excluirConversas(chaves);
            const ficam = falas.filter((f) => !chaves.includes(chaveDaConversa(f)));
            setSaudacao((s) => s && { ...s, texto: saudacaoDele({ nome: user?.fullName, natal }, ficam) });
          }} />
      )}
    </section>
  );
};
