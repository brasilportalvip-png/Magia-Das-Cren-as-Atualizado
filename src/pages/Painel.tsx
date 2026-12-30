import React, { useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { KnowledgeBrain } from '../components/KnowledgeBrain';
import { useApp } from '../contexts/AppContext';
import { auth, db } from '../lib/firebase';

/** Só o administrador abre o Cérebro. Quem decide quem é o dono são as regras do banco, não esta tela. */
export const Painel: React.FC = () => {
  const { user, setAviso } = useApp();
  const [indo, setIndo] = useState(false);
  const [recado, setRecado] = useState('');
  if (user?.role === 'admin') return (
    <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">
      <h1 className="mb-4 font-titulo text-4xl font-bold text-ouro">Painel: o Cérebro da casa</h1>
      <KnowledgeBrain />
    </div>
  );

  const liberar = async () => {
    const conta = auth.currentUser;
    if (!conta) return;
    setIndo(true); setRecado('');
    try {
      await conta.reload();
      if (!auth.currentUser?.emailVerified) {
        await sendEmailVerification(conta);
        setRecado('Enviamos um link para o e-mail desta conta. Abra o e-mail, toque no link e volte aqui para tocar no botão de novo.');
        return;
      }
      await conta.getIdToken(true);
      await updateDoc(doc(db, 'users', conta.uid), { role: 'admin' });
      setAviso({ tipo: 'certo', texto: 'Painel liberado.' });
    } catch (e: any) {
      setRecado(/too-many-requests/.test(e?.code || '') ? 'O link já foi enviado há pouco. Olhe o e-mail e a caixa de spam.' : 'Esta conta não é a do dono do site. Entre com o e-mail do dono.');
    } finally { setIndo(false); }
  };
  return (
    <div className="mx-auto w-full max-w-xl px-3 py-10 sm:px-6">
      <section className="rounded-3xl border border-ouro/40 bg-noite/95 p-6 sm:p-8">
        <h1 className="font-titulo text-3xl font-bold text-ouro">Área do dono</h1>
        <p className="mt-3 text-lg leading-snug text-zinc-100">Você entrou com <strong className="break-all text-white">{user?.email}</strong>. O painel abre só para a conta do dono do site, com o e-mail confirmado.</p>
        {recado && <p role="status" className="mt-4 rounded-xl border border-ouro/60 bg-vinho px-4 py-3 text-lg leading-snug text-ouro-claro">{recado}</p>}
        <button type="button" onClick={() => void liberar()} disabled={indo} className="mt-5 min-h-[58px] w-full rounded-xl bg-ouro text-xl font-extrabold text-black hover:brightness-110 disabled:opacity-60 cursor-pointer">{indo ? 'Só um instante…' : 'Liberar o meu painel'}</button>
      </section>
    </div>
  );
};
