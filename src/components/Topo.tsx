import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BookOpen, Coins, MessageCircle, ShieldAlert, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

/** Duas telas: a conversa, onde ele fala e joga, e o livro. */
const useTelas = () => {
  const { user } = useApp();
  return [
    { to: user ? '/chat' : '/', nome: 'Conversa', Icone: MessageCircle },
    { to: '/livro', nome: 'O livro', Icone: BookOpen },
  ];
};

export const Topo: React.FC = () => {
  const { user } = useApp();
  const telas = useTelas();
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-vinho-2/70 bg-noite/95">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link to={telas[0].to} className="flex min-w-0 items-center gap-2.5" aria-label="Magia das Crenças, início">
          <img src="/image/pablo-rosto.webp" alt="" width={600} height={600} className="h-10 w-10 shrink-0 rounded-full border border-ouro object-cover" />
          <span className="truncate font-nome text-base font-bold text-ouro max-[379px]:text-[0.8rem] max-[359px]:hidden sm:text-2xl">Magia das Crenças</span>
        </Link>
        <nav aria-label="Páginas" className="hidden items-center gap-1 lg:flex">
          {telas.map(({ to, nome, Icone }) => (
            <NavLink key={nome} to={to} end className={({ isActive }) => `flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-base font-bold ${isActive ? 'bg-vinho text-ouro' : 'text-zinc-100 hover:bg-vinho/60'}`}>
              <Icone className="h-5 w-5" /> {nome}
            </NavLink>
          ))}
        </nav>
        {user ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {user.role === 'admin' && (
              <Link to="/admin" aria-label="Painel" className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-vinho-2 px-3 text-base font-bold text-zinc-100 hover:border-ouro">
                <ShieldAlert className="h-5 w-5" /><span className="hidden sm:inline">Painel</span>
              </Link>
            )}
            <Link to="/planos" id="header_credits_badge" className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-ouro/60 px-3 text-base font-bold text-ouro hover:border-ouro" aria-label={`${user.credits} créditos. Abrir recarga`}>
              <Coins className="h-5 w-5" /> {user.credits}<span className="hidden sm:inline">créditos</span>
            </Link>
            <Link to="/perfil" aria-label="Perfil" className="grid h-11 w-11 place-items-center rounded-full border border-vinho-2 text-zinc-100 hover:border-ouro">
              <User className="h-5 w-5" />
            </Link>
          </div>
        ) : (
          <Link to="/entrar" className="grid min-h-[44px] shrink-0 place-items-center rounded-full bg-carmim px-6 text-base font-extrabold text-white hover:brightness-110">Entrar</Link>
        )}
      </div>
    </header>
  );
};

export const BarraDeBaixo: React.FC = () => (
  <nav aria-label="Páginas" className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-2 border-t border-vinho-2 bg-noite lg:hidden">
    {useTelas().map(({ to, nome, Icone }) => (
      <NavLink key={nome} to={to} end className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-base font-bold ${isActive ? 'bg-vinho text-ouro' : 'text-zinc-100'}`}>
        <Icone className="h-5 w-5" /> {nome}
      </NavLink>
    ))}
  </nav>
);
