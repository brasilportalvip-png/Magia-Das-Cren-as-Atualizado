import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { escolherRecado, proximoRecado, type Recado } from '../data/recados';
import { LIVRO } from '../data/livro';
import { fotoDe, type Tema } from '../data/caminhos';
import { Link } from 'react-router-dom';

export const PRIMEIRO_MS = 15_000;
export const INTERVALO_MS = 90_000;
export const MAXIMO_POR_VISITA = 10;
/** Depois de uma resposta, dá tempo de ler antes de falar de novo. */
export const DEPOIS_DA_RESPOSTA_MS = 40_000;
/** Cada lista tem a sua conta: o agrado abre toda visita e nenhum recado é pulado. */
const VEZ = { agrado: 'pablo_vez_agrado', livro: 'pablo_vez_livro' };

const ler = (chave: string) => { try { return localStorage.getItem(chave); } catch { return null; } };
const gravar = (chave: string, valor: string) => { try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento */ } };
const digitando = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '');

/** Um recado por vez, no canto. Fica quieto no login, no pagamento, nos termos, na consulta e enquanto a pessoa escreve. */
interface Props {
  pausado: boolean;
  nome: string;
  /** Assunto da última pergunta respondida nesta visita. */
  tema?: Tema;
  creditos?: number;
  /** Quantas respostas chegaram nesta visita. */
  respostas: number;
  onEscrever: (texto: string) => void;
  onAgrado: () => void;
  onRecarga: () => void;
}

export function RecadosDele({ pausado, nome, tema, creditos, respostas, onEscrever, onAgrado, onRecarga }: Props) {
  const [atual, setAtual] = useState<Recado | null>(null);
  const [vistos, setVistos] = useState(0);
  const [lidas, setLidas] = useState(0);
  const passo = useRef(0);
  /** Quantos recados gerais já apareceram nesta visita. */
  const gerais = useRef(0);

  useEffect(() => {
    if (pausado) { setAtual(null); return; }
    if (atual || vistos >= MAXIMO_POR_VISITA) return;
    let relogio: number;
    const tentar = () => {
      if (digitando() || document.visibilityState !== 'visible') {
        relogio = window.setTimeout(tentar, 10_000);
        return;
      }
      const daVez = gerais.current % 2 === 0 ? 'agrado' : 'livro';
      const vez = (Number(ler(VEZ[daVez])) || 0) * 2 + (daVez === 'livro' ? 1 : 0);
      passo.current = respostas > lidas ? 0 : passo.current + 1;
      const recado = escolherRecado({ vez, nome, tema, creditos, respostas, passo: passo.current });
      // A volta dos 60 só anda quando um deles aparece: assim nenhum é pulado.
      if (recado === proximoRecado(vez)) { gravar(VEZ[daVez], String((Math.floor(vez / 2) + 1) % 3000)); gerais.current += 1; }
      setLidas(respostas);
      setAtual(recado);
      setVistos((n) => n + 1);
    };
    relogio = window.setTimeout(tentar, respostas > lidas ? DEPOIS_DA_RESPOSTA_MS : vistos === 0 ? PRIMEIRO_MS : INTERVALO_MS);
    return () => window.clearTimeout(relogio);
  }, [pausado, atual, vistos, lidas, respostas, nome, tema, creditos]);

  useEffect(() => {
    if (!atual) return;
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAtual(null); };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [atual]);

  if (!atual || pausado) return null;
  const doLivro = atual.tipo === 'livro';
  const botao = 'mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-extrabold cursor-pointer hover:brightness-110';
  return (
    <aside
      role="dialog"
      aria-label={{ livro: 'Recado do Cigano Pablo: o livro da casa', agrado: 'Recado do Cigano Pablo: agrado', jogo: 'Recado do Cigano Pablo: um jogo', recarga: 'Recado do Cigano Pablo: recarga' }[atual.tipo]}
      data-testid={`recado-${atual.tipo}`}
      className={`recado-dele fixed inset-x-3 top-[72px] z-[45] mx-auto max-w-[440px] rounded-2xl border-2 p-4 text-left shadow-[0_0_50px_rgba(0,0,0,0.9)] lg:inset-x-auto lg:bottom-5 lg:left-5 lg:top-auto lg:mx-0 lg:w-[360px] ${
        doLivro ? 'border-ouro bg-[linear-gradient(135deg,#3a1c08_0%,#0b0603_65%)]' : 'border-carmim bg-[linear-gradient(135deg,#0b0603_0%,#4a2009_100%)]'
      }`}
    >
      <button type="button" onClick={() => setAtual(null)} aria-label="Fechar recado" className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-zinc-200 hover:bg-black/60 cursor-pointer">
        <X className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-4">
        {doLivro ? (
          <img src={LIVRO.cover} alt="Capa do livro Zé Pelintra Carioca" width={640} height={905} className="w-24 shrink-0 rounded-md shadow-[8px_10px_26px_rgba(0,0,0,0.8)] " />
        ) : (
          <img src={fotoDe(atual.foto || 'coracao')} alt="" width={600} height={600} className="h-32 w-28 shrink-0 rounded-xl object-cover" />
        )}
        <div className="min-w-0">
          <p className="pr-9 text-sm font-bold text-ouro">{atual.marca}</p>
          <p className="mt-1 font-titulo text-2xl font-bold leading-[1.1] text-white" style={{ textWrap: 'balance' } as React.CSSProperties}>{atual.chamada}</p>
          <p className="mt-1.5 text-base leading-snug text-zinc-100 max-lg:[@media(max-height:640px)]:hidden">{atual.texto}</p>
        </div>
      </div>
      {doLivro ? (
        <>
          <Link to="/livro" onClick={() => setAtual(null)} className={`${botao} bg-ouro text-black`}>{atual.botao}</Link>
          <p className="mt-2 text-center text-sm text-zinc-200">
            {LIVRO.pages} páginas em PDF por R$ {LIVRO.price}
          </p>
        </>
      ) : atual.tipo !== 'agrado' ? (
        <>
          <button type="button" onClick={() => { const { pedido } = atual; setAtual(null); if (pedido) onEscrever(pedido); else onRecarga(); }} className={`${botao} bg-carmim text-white`}>{atual.botao}</button>
          <p className="mt-2 text-center text-sm text-zinc-200">{atual.pedido ? 'O jogo usa 5 créditos. Você confere antes de enviar.' : 'Prata, 50 créditos. Ouro, 125.'}</p>
        </>
      ) : (
        <>
          <button type="button" onClick={() => { setAtual(null); onAgrado(); }} className={`${botao} bg-carmim text-white`}>{atual.botao}</button>
        </>
      )}
    </aside>
  );
}
