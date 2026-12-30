import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, Gift, Shield } from 'lucide-react';
import { PrimeiraPalavra } from '../components/PrimeiraPalavra';
import { useApp } from '../contexts/AppContext';

/** A porta: ele aparece, fala primeiro e faz a conta de quem chegou, antes de pedir cadastro. */
export const Entrance: React.FC = () => {
  const { user, abrirAgrado } = useApp();
  const navigate = useNavigate();
  if (user) return <Navigate to="/chat" replace />;
  const entrar = (dia?: string) => navigate('/entrar?tab=register', { state: dia ? { nascimento: dia } : undefined });

  return (
    <div id="entrance_page" className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6 lg:grid lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-14 lg:py-8">
      <div className="relative mx-auto mt-4 w-44 min-[380px]:w-60 sm:w-80 lg:sticky lg:top-24 lg:mt-0 lg:w-full lg:max-w-[min(440px,64dvh)]">
        <div aria-hidden="true" className="chama absolute -inset-6 rounded-t-full bg-carmim/40 blur-3xl" />
        <img
          src="/image/pablo.webp"
          alt="Cigano Pablo, de capuz bordado a ouro, com as mãos em volta da bola de cristal"
          width={600}
          height={941}
          fetchPriority="high"
          className="relative aspect-square w-full rounded-t-full border-2 border-ouro object-cover object-top shadow-[0_30px_80px_rgba(0,0,0,0.9)] lg:aspect-[4/5]"
        />
        <div aria-hidden="true" className="absolute inset-x-0.5 bottom-0.5 h-1/4 bg-gradient-to-t from-black/90 to-transparent lg:hidden" />
      </div>

      <div className="relative -mt-7 lg:mt-0">
        <h1 id="title" className="text-center font-nome font-bold leading-[0.95] text-white drop-shadow-[0_3px_14px_#000] lg:text-left">
          <span className="block whitespace-nowrap text-[clamp(2.1rem,10.6vw,4rem)] lg:text-[clamp(3.4rem,5.2vw,4.8rem)]">Cigano Pablo</span>
          <span className="mt-2 block text-[1.35rem] font-semibold text-ouro min-[380px]:text-2xl lg:text-4xl">Magia das Crenças</span>
        </h1>

        <div className="mt-4 rounded-3xl border border-ouro/40 bg-noite/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] sm:p-7">
          <PrimeiraPalavra onSeguir={entrar} />
        </div>

        <div id="entrance_actions" className="mt-4 grid grid-cols-2 gap-3">
          <Link id="btn_enter_faith" to="/entrar" className="grid min-h-[54px] place-items-center rounded-xl border border-zinc-400 bg-noite/90 text-lg font-bold text-white hover:border-white">Entrar</Link>
          <button id="btn_consecrate_account" type="button" onClick={() => entrar()} className="min-h-[54px] rounded-xl border border-ouro bg-noite/90 text-lg font-bold text-ouro hover:bg-vinho cursor-pointer">Criar conta</button>
          <button id="btn_agrado" type="button" onClick={abrirAgrado} className="col-span-2 flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-ouro/60 bg-vinho/90 text-lg font-bold text-ouro-claro hover:border-ouro cursor-pointer"><Gift className="h-5 w-5" /> Deixar um agrado</button>
        </div>

        <div className="mt-6 space-y-4 rounded-3xl bg-noite/90 p-5 text-base leading-relaxed text-zinc-100">
          <p id="subtitle" className="text-lg">Pergunte ao Cigano Pablo sobre amor, dinheiro, trabalho, família, proteção e caminhos. Peça o tarot, os búzios, o Ifá, a numerologia ou o seu mapa.</p>
          <p className="flex gap-3"><BookOpen className="mt-0.5 h-6 w-6 shrink-0 text-ouro" /><span><strong className="text-white">Um livro como cabeça.</strong> O que ele ensina vem das 3.985 páginas do livro da casa.</span></p>
          <p className="flex gap-3"><Shield className="mt-0.5 h-6 w-6 shrink-0 text-ouro" /><span><strong className="text-white">Guardado na sua conta.</strong> Você relê as conversas quando quiser, e apaga quando quiser.</span></p>
          <p className="font-bold text-ouro">Ganhe 7 créditos no cadastro. Cada pergunta ou consulta usa 5 créditos.</p>
          <p id="disclaimer" className="border-t border-vinho-2 pt-4 text-zinc-300">Este ambiente respeita todas as crenças e oferece orientação espiritual e oracular. Não substitui ajuda médica, psicológica, jurídica ou financeira.</p>
        </div>
      </div>
    </div>
  );
};
