import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { JanelaAgrado } from './components/JanelaAgrado';
import { JanelaSuporte } from './components/JanelaSuporte';
import LegalPagesModal, { type LegalPageType } from './components/LegalPages';
import { RecadosDele } from './components/RecadosDele';
import { OPEN_LOGIN_EVENT, SpecialOrderReturn } from './components/SpecialTarotPlan';
import { BarraDeBaixo, Topo } from './components/Topo';
import { AppProvider, useApp } from './contexts/AppContext';
import { cabecaDaPagina } from './lib/cabeca';
import { horaDeAcolher, temaDe, primeiroNome } from './data/caminhos';
import { compraEsperando, guardarCompra } from './lib/compra';
import { auth } from './lib/firebase';
import { Chat } from './pages/Chat';
import { Entrance } from './pages/Entrance';
import { Entrar } from './pages/Entrar';

const Livro = lazy(() => import('./pages/Livro').then((m) => ({ default: m.Livro })));
const Perfil = lazy(() => import('./pages/Perfil').then((m) => ({ default: m.Perfil })));
const Planos = lazy(() => import('./pages/Planos').then((m) => ({ default: m.Planos })));
const Painel = lazy(() => import('./pages/Painel').then((m) => ({ default: m.Painel })));

const Chegando = () => <div className="grid min-h-[60vh] place-items-center font-titulo text-2xl text-ouro">Só um instante…</div>;

const Privada: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, pronto } = useApp();
  const { pathname } = useLocation();
  if (!pronto) return <Chegando />;
  // Depois do login, volta para a tela que a pessoa pediu.
  return user ? <>{children}</> : <Navigate to="/entrar" replace state={{ voltar: pathname }} />;
};

/** Textos legais nos endereços que o Google e a Play Store já conhecem. */
const Legal: React.FC<{ tipo: LegalPageType }> = ({ tipo }) => {
  const navigate = useNavigate();
  return <><div className="min-h-[60vh]" /><LegalPagesModal isOpen type={tipo} onClose={() => navigate('/')} /></>;
};
const LEGAIS: Array<[string, LegalPageType]> = [
  ['/termos-de-uso', 'terms'], ['/termos', 'terms'], ['/politica-de-cookies', 'cookies'], ['/cookies', 'cookies'],
  ['/contato', 'contact'], ['/politica-de-privacidade', 'privacy'], ['/privacidade', 'privacy'],
];
/** Aqui ele não interrompe: cadastro, pagamento, painel e textos legais. */
const SEM_RECADO = ['/entrar', '/planos', '/admin', '/livro', ...LEGAIS.map(([p]) => p)];

function Rodape() {
  const { abrirSuporte, abrirAgrado } = useApp();
  const link = 'min-h-[44px] inline-flex items-center underline underline-offset-4 hover:text-ouro cursor-pointer';
  return (
    <footer className="border-t border-vinho-2/70 bg-noite/95 px-4 py-7 text-center text-base text-zinc-200">
      <p className="font-nome text-xl font-bold text-ouro">Magia das Crenças</p>
      <p className="mx-auto mt-1 max-w-xl">Orientação espiritual e oracular. Não substitui médico, psicólogo, advogado ou quem cuida do seu dinheiro.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-x-6">
        <button type="button" onClick={abrirAgrado} className={link}>Deixar um agrado</button>
        <Link to="/planos" className={link}>Planos</Link>
        <button type="button" onClick={abrirSuporte} className={link}>Suporte</button>
        <a href="/politica-de-privacidade.html" className={link}>Privacidade (LGPD)</a>
        <Link to="/termos-de-uso" className={link}>Termos de Uso</Link>
        <Link to="/politica-de-cookies" className={link}>Cookies</Link>
        <Link to="/contato" className={link}>Contato</Link>
      </div>
      <p className="mt-4 text-sm text-zinc-300">© {new Date().getFullYear()} Magia das Crenças. Todos os direitos reservados.</p>
    </footer>
  );
}

/** Volta do Mercado Pago: lido uma vez, antes de qualquer tela trocar o endereço. */
const volta = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
function useVoltaDoPagamento() {
  const { setAviso, apiFetch } = useApp();
  useEffect(() => {
    const situacao = volta.get('payment');
    // Sem volta do Mercado Pago, confere em silêncio a compra que ficou esperando (Pix pago depois).
    const esperando = situacao ? '' : compraEsperando();
    if (!situacao && !esperando) return;
    if (situacao) window.history.replaceState({}, document.title, window.location.pathname);
    if (situacao === 'failure') { setAviso({ tipo: 'erro', texto: 'O pagamento não foi concluído no Mercado Pago. Nada foi cobrado por aqui.' }); return; }
    if (situacao) setAviso({ tipo: 'espera', texto: 'Conferindo o seu pagamento no Mercado Pago…' });
    // A sessão demora um instante para voltar depois do Mercado Pago.
    const parar = onAuthStateChanged(auth, async (u) => {
      if (!u) return;
      parar();
      const q = new URLSearchParams();
      const pagamento = volta.get('payment_id') || volta.get('collection_id');
      const pedido = volta.get('ref') || esperando;
      if (pedido) q.set('ref', pedido);
      if (pagamento) q.set('paymentId', pagamento);
      try {
        const res = await apiFetch(`/api/payments/status?${q}`);
        const dados: any = await res.json();
        const certo = res.ok && dados.credited === true;
        const recusado = res.ok && ['rejected', 'cancelled'].includes(dados.status);
        if (certo || recusado || dados.status === 'in_review' || [403, 404].includes(res.status)) guardarCompra('');
        if (certo) setAviso({ tipo: 'certo', texto: 'Pagamento aprovado. Os seus créditos já estão na conta.' });
        else if (res.ok && dados.status === 'in_review') setAviso({ tipo: 'erro', texto: 'O seu pagamento precisa ser conferido. Toque em Suporte e conte o que houve.' });
        else if (!situacao) return;
        else if (recusado) setAviso({ tipo: 'erro', texto: 'O Mercado Pago não aprovou este pagamento. Você pode tentar de novo em Planos.' });
        else setAviso({ tipo: 'espera', texto: 'O Mercado Pago ainda está confirmando. Os créditos entram sozinhos assim que aprovar.' });
      } catch { if (situacao) setAviso({ tipo: 'espera', texto: 'Os créditos entram sozinhos assim que o Mercado Pago aprovar.' }); }
    });
    return () => parar();
  }, []);
}

function AvisoDaCasa() {
  const { aviso, setAviso } = useApp();
  useEffect(() => {
    if (!aviso) return;
    const relogio = window.setTimeout(() => setAviso(null), aviso.tipo === 'erro' ? 20_000 : 12_000);
    return () => window.clearTimeout(relogio);
  }, [aviso]);
  if (!aviso) return null;
  const cor = { certo: 'border-emerald-400 bg-emerald-950', erro: 'border-red-400 bg-red-950', espera: 'border-ouro bg-vinho' }[aviso.tipo];
  return (
    <div role="status" className={`fixed inset-x-3 top-[72px] z-[60] mx-auto flex max-w-lg items-start gap-3 rounded-2xl border-2 p-4 text-lg leading-snug text-white shadow-[0_0_50px_#000] ${cor}`}>
      <p className="flex-1">{aviso.texto}</p>
      <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-black/40 cursor-pointer"><X className="h-5 w-5" /></button>
    </div>
  );
}

function Site() {
  const { user, pronto, visita, agradoAberto, abrirAgrado, fecharAgrado, suporteAberto, fecharSuporte, setRascunho, aviso } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [respondendo, setRespondendo] = useState(false);
  const nome = primeiroNome(user?.fullName);
  // Na dor não se vende: quem falou de saúde, luto ou desespero não recebe oferta.
  const assunto = visita.pergunta ? (horaDeAcolher(visita.pergunta) ? 'saude' : temaDe(visita.pergunta)) : undefined;

  useVoltaDoPagamento();
  useEffect(() => { window.scrollTo(0, 0); cabecaDaPagina(pathname); }, [pathname]);
  // Plano Especial: "Contratar" sem login leva para o login do site.
  useEffect(() => {
    const entrar = () => navigate('/entrar', { state: { voltar: '/planos' } });
    window.addEventListener(OPEN_LOGIN_EVENT, entrar);
    return () => window.removeEventListener(OPEN_LOGIN_EVENT, entrar);
  }, [navigate]);
  // Enquanto ele responde, nenhum recado aparece.
  useEffect(() => {
    const olho = new MutationObserver(() => setRespondendo(Boolean(document.querySelector('[data-testid=espera-dele]'))));
    olho.observe(document.body, { childList: true, subtree: true });
    return () => olho.disconnect();
  }, []);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip pb-16 text-white antialiased selection:bg-carmim lg:pb-0">
      <picture aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 select-none">
        <source media="(max-width: 767px)" srcSet="/image/cena-cel.webp" />
        <img src="/image/cena.webp" alt="" className="h-full w-full object-cover brightness-[0.8]" />
      </picture>
      <Topo />
      <main className="relative w-full flex-1">
        <Suspense fallback={<Chegando />}>
          <Routes>
            <Route path="/" element={pronto ? <Entrance /> : <Chegando />} />
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/livro" element={<Livro />} />
            <Route path="/planos" element={<Planos />} />
            <Route path="/chat" element={<Privada><Chat /></Privada>} />
            <Route path="/perfil" element={<Privada><Perfil /></Privada>} />
            <Route path="/admin" element={<Privada><Painel /></Privada>} />
            {LEGAIS.map(([p, tipo]) => <Route key={p} path={p} element={<Legal tipo={tipo} />} />)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {pathname !== '/chat' && <Rodape />}
      <BarraDeBaixo />

      <RecadosDele
        pausado={!pronto || agradoAberto || suporteAberto || respondendo || Boolean(aviso) || SEM_RECADO.some((p) => pathname.startsWith(p))}
        nome={nome}
        tema={assunto}
        creditos={user?.credits}
        respostas={visita.quantas}
        onEscrever={(texto) => {
          setRascunho(texto);
          navigate('/chat');
          requestAnimationFrame(() => document.getElementById('campo_pergunta')?.focus());
        }}
        onAgrado={abrirAgrado}
        onRecarga={() => navigate('/planos')}
      />
      {agradoAberto && <JanelaAgrado nome={nome} tema={assunto} onFechar={fecharAgrado} />}
      {suporteAberto && <JanelaSuporte onFechar={fecharSuporte} />}
      <AvisoDaCasa />
      {/* Volta do Mercado Pago do Plano Especial: envio do comprovante no WhatsApp */}
      <SpecialOrderReturn />
    </div>
  );
}

export default function App() {
  return <AppProvider><BrowserRouter><Site /></BrowserRouter></AppProvider>;
}
