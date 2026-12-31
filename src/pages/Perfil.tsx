import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Pencil } from 'lucide-react';
import LegalPagesModal, { type LegalPageType } from '../components/LegalPages';
import { useApp } from '../contexts/AppContext';
import { primeiroNome } from '../data/caminhos';

const PLANOS: Record<string, string> = { silver: 'Plano Prata', gold: 'Plano Ouro' };
const dataBr = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : iso || '');

export const Perfil: React.FC = () => {
  const { user, natal, falas, logout, esquecerFalas, setAviso } = useApp();
  const [apagar, setApagar] = useState<LegalPageType | null>(null);
  const navigate = useNavigate();
  if (!user) return null;
  const linhas: Array<[string, string]> = [
    ['Nome', user.fullName], ['E-mail', user.email], 
    ['Nascimento', `${dataBr(user.birthDate)}${user.birthTime ? `, às ${user.birthTime}` : ''}`],
    ['Última recarga', PLANOS[user.plan || ''] || 'Nenhuma'],
  ];
  const conta: Array<[string, string]> = natal ? [
    ['Sol', natal.signoSolar], ['Lua', natal.luaNatal || 'Mudou de signo no dia; falta a hora'], ['Elemento mais forte', natal.elementoDominante],
    ['Número de destino', String(natal.destinyNumber)], ['Número da alma', String(natal.soulNumber)], ['Expressão', String(natal.expressionNumber)],
    ['Ano pessoal', String(natal.personalYear)], ['Lições', natal.karmicLessons.join(', ') || 'Nenhuma'],
  ] : [];
  const perguntas = falas.filter((f) => f.de === 'pessoa').reverse();
  const caixa = 'rounded-3xl border border-vinho-2 bg-noite/95 p-5 sm:p-7';
  const Lista = ({ itens }: { itens: Array<[string, string]> }) => (
    <dl className="mt-3 divide-y divide-vinho-2/60 text-lg">
      {itens.map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-x-4 py-2.5"><dt className="text-zinc-300">{k}</dt><dd className="min-w-0 break-words font-bold text-white">{v}</dd></div>)}
    </dl>
  );
  return (
    <div id="perfil" className="mx-auto grid w-full max-w-5xl gap-5 px-3 py-6 sm:px-6 lg:grid-cols-2 lg:py-10">
      <section className={caixa}>
        <h1 className="font-titulo text-4xl font-bold text-ouro">{primeiroNome(user.fullName)}</h1>
        <p className="mt-1 text-lg text-zinc-100">Você tem <strong className="text-white">{user.credits} créditos</strong>.</p>
        <Lista itens={linhas} />
        <div className="mt-5 grid gap-3">
          <Link to="/planos" className="grid min-h-[52px] place-items-center rounded-xl bg-carmim text-lg font-extrabold text-white hover:brightness-110">Recarregar créditos</Link>
          <Link to="/entrar?tab=dados" className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-ouro/60 text-lg font-bold text-ouro hover:bg-vinho"><Pencil className="h-5 w-5" /> Corrigir os meus dados</Link>
          <button type="button" onClick={() => setApagar('history_deletion')} className="min-h-[48px] text-base font-bold text-zinc-100 underline underline-offset-4 cursor-pointer">Apagar as minhas conversas</button>
          <button type="button" onClick={() => setApagar('deletion')} className="min-h-[48px] text-base font-bold text-zinc-100 underline underline-offset-4 cursor-pointer">Excluir a minha conta</button>
          <button type="button" id="header_logout_btn" onClick={async () => { await logout(); navigate('/'); }} className="flex min-h-[48px] items-center justify-center gap-2 text-base font-bold text-zinc-100 cursor-pointer hover:text-white"><LogOut className="h-5 w-5" /> Sair da conta</button>
        </div>
      </section>
      {conta.length > 0 && (
        <section className={caixa}>
          <h2 className="font-titulo text-3xl font-bold text-ouro">A sua conta</h2>
          <p className="mt-1 text-base text-zinc-200">Feita com o seu nome, a sua data e o céu daquele dia.</p>
          <Lista itens={conta} />
        </section>
      )}
      {apagar && <LegalPagesModal isOpen type={apagar} onClose={() => setApagar(null)} onAccountDeleted={() => { navigate('/'); setAviso({ tipo: 'certo', texto: 'A sua conta e as suas conversas foram excluídas.' }); }} onHistoryDeleted={esquecerFalas} />}
      <section className={`${caixa} lg:col-span-2`}>
        <h2 className="font-titulo text-3xl font-bold text-ouro">O que você já me perguntou</h2>
        {perguntas.length === 0 && <p className="mt-2 text-lg text-zinc-200">Ainda nada. A primeira pergunta é sempre a que mais pesa.</p>}
        <ul className="mt-3 divide-y divide-vinho-2/60">
          {perguntas.map((p) => {
            const resposta = falas[falas.indexOf(p) + 1];
            return (
              <li key={p.id} className="py-3">
                <details>
                  <summary className="cursor-pointer text-lg leading-snug text-white"><span className="mr-2 text-base text-ouro">{new Date(p.quando).toLocaleDateString('pt-BR')}</span>{p.texto}</summary>
                  {resposta?.de === 'ele' && <p className="mt-3 whitespace-pre-line border-l-4 border-ouro pl-4 text-[17px] leading-7 text-zinc-100">{resposta.mesa?.length ? `Na mesa: ${resposta.mesa.join('; ')}.\n\n` : ''}{resposta.texto.replace(/\*\*/g, '')}</p>}
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};
