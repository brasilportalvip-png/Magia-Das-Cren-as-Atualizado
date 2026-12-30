import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SpecialTarotPlan from '../components/SpecialTarotPlan';
import { ORACLE_QUESTION_COST, PACOTES, type Pacote } from '../config/pricing';
import { useApp } from '../contexts/AppContext';
import { guardarCompra } from '../lib/compra';

export const Planos: React.FC = () => {
  const { user, sessao, apiFetch } = useApp();
  const navigate = useNavigate();
  const [indo, setIndo] = useState('');
  const [erro, setErro] = useState('');
  const comprar = async (p: Pacote) => {
    if (!sessao) { navigate('/entrar', { state: { voltar: '/planos' } }); return; }
    setErro(''); setIndo(p.id);
    try {
      const res = await apiFetch('/api/payments/create', { method: 'POST', body: JSON.stringify({ packageId: p.id }) });
      const dados: any = await res.json().catch(() => ({}));
      if (!res.ok || !dados.checkoutUrl) throw new Error(dados.error || 'O Mercado Pago não abriu agora. Tente de novo.');
      guardarCompra(String(dados.externalReference || ''));
      window.location.href = dados.checkoutUrl;
    } catch (e: any) { setErro(e?.message || 'O Mercado Pago não abriu agora. Tente de novo.'); setIndo(''); }
  };
  return (
    <div id="planos" className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-6 sm:py-10">
      <h1 className="font-titulo text-4xl font-bold leading-tight text-white drop-shadow-[0_2px_10px_#000] sm:text-5xl">Continue a conversa</h1>
      <p className="mt-2 text-lg text-white drop-shadow-[0_1px_6px_#000]">
        Cada consulta usa {ORACLE_QUESTION_COST} créditos.{user ? <> Você tem <strong className="text-ouro">{user.credits}</strong>.</> : null} Pagamento único, pelo Mercado Pago.
      </p>
      {erro && <p role="alert" className="mt-4 rounded-xl border border-red-500/70 bg-red-950/90 px-4 py-3 text-lg text-red-100">{erro}</p>}
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {PACOTES.map((p) => {
          const ouro = p.id === 'gold', consultas = p.creditos / ORACLE_QUESTION_COST;
          return (
            <section key={p.id} data-testid={`plano-${p.id}`} className={`flex flex-col rounded-3xl border-2 bg-noite/95 p-6 shadow-[0_20px_60px_#000] sm:p-8 ${ouro ? 'border-ouro' : 'border-zinc-400/60'}`}>
              <h2 className={`font-titulo text-3xl font-bold ${ouro ? 'text-ouro' : 'text-zinc-100'}`}>{p.nome}</h2>
              <p className="mt-3 text-white"><span className="text-2xl font-bold">R$ </span><span className="text-6xl font-extrabold tabular-nums">{p.preco}</span></p>
              <p className="mt-3 text-xl font-bold text-white">{p.creditos} créditos, {consultas} consultas</p>
              <p className="mt-1 flex-1 text-lg text-zinc-200">Sai por R$ {(p.preco / consultas).toFixed(2).replace('.', ',')} cada consulta.</p>
              <button type="button" disabled={Boolean(indo)} onClick={() => void comprar(p)} className={`mt-6 min-h-[58px] w-full rounded-xl px-4 text-xl font-extrabold hover:brightness-110 disabled:opacity-60 cursor-pointer ${ouro ? 'bg-ouro text-black' : 'bg-carmim text-white'}`}>{indo === p.id ? 'Abrindo o Mercado Pago…' : `Comprar o ${p.nome}`}</button>
            </section>
          );
        })}
      </div>
      <p className="mt-4 rounded-xl bg-noite/90 px-4 py-3 text-base text-zinc-100">Os créditos entram na sua conta assim que o pagamento é aprovado. No Pix, costuma levar poucos minutos.</p>
      <div className="mt-10"><SpecialTarotPlan /></div>
    </div>
  );
};
