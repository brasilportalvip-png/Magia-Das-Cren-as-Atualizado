import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { CampoDeData } from '../components/PrimeiraPalavra';
import { erroDeAcesso, useApp } from '../contexts/AppContext';

type Modo = 'entrar' | 'criar' | 'senha' | 'cadastro';
const TITULO: Record<Modo, string> = { entrar: 'Entre na sua conta', criar: 'Crie a sua conta', senha: 'Recuperar a senha', cadastro: 'Os seus dados' };
const campo = 'mt-1.5 block min-h-[54px] w-full min-w-0 rounded-xl border-2 border-vinho-2 bg-black px-4 text-lg text-white placeholder:text-zinc-400 focus:border-ouro focus:outline-none';
const rotulo = 'block text-base font-bold text-ouro-claro';

export const Entrar: React.FC = () => {
  const { user, sessao, ficha, faltaCadastro, pronto, login, register, salvarCadastro, resetPassword, logout } = useApp();
  const navigate = useNavigate();
  const estado = useLocation().state as { nascimento?: string; voltar?: string } | null;
  /** Quem veio de uma tela fechada volta para ela depois de entrar. */
  const [destino] = useState(() => (['/admin', '/perfil', '/planos'].includes(estado?.voltar || '') ? estado!.voltar! : '/chat'));
  const [busca] = useSearchParams();
  const aba = busca.get('tab');
  const corrigindo = aba === 'dados';
  const [modo, setModo] = useState<Modo>(aba === 'register' ? 'criar' : 'entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ver, setVer] = useState(false);
  const [nome, setNome] = useState('');
  const [nascimento, setNascimento] = useState<string>(estado?.nascimento || '');
  const [hora, setHora] = useState('');
  const [erro, setErro] = useState('');
  const [certo, setCerto] = useState('');
  const [indo, setIndo] = useState(false);

  useEffect(() => { setModo(aba === 'register' ? 'criar' : 'entrar'); setErro(''); setCerto(''); }, [aba]);
  // Conta completa vai direto para a conversa; quem veio corrigir os dados fica.
  useEffect(() => { if (user && !corrigindo && !indo) navigate(destino, { replace: true }); }, [user, corrigindo, indo, navigate, destino]);
  // A ficha chega do banco: preenche o que a pessoa ainda não escreveu.
  useEffect(() => {
    if (!ficha) return;
    setNome((n) => n || ficha.fullName);
    setNascimento((d) => d || ficha.birthDate);
    setHora((h) => h || ficha.birthTime || '');
  }, [ficha]);

  const completar = Boolean(sessao) && (faltaCadastro || corrigindo) && !(indo && modo === 'criar');
  const tela: Modo = completar ? 'cadastro' : modo;
  const comDados = tela === 'criar' || tela === 'cadastro';

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (indo) return;
    setErro(''); setCerto('');
    if (comDados && nome.trim().split(/\s+/).length < 2) { setErro('Escreva o nome completo de nascimento, com o sobrenome.'); return; }
    if (comDados && !nascimento) { setErro('Confira a data de nascimento: dia, mês e ano com quatro números.'); return; }
    const cadastro = { displayName: nome.trim(), birthDate: nascimento, birthTime: hora };
    setIndo(true);
    try {
      if (tela === 'entrar') await login(email, senha);
      if (tela === 'criar') { await register(email, senha, cadastro); navigate(destino, { replace: true }); }
      if (tela === 'cadastro') { await salvarCadastro(cadastro); navigate(corrigindo ? '/perfil' : destino, { replace: true }); }
      if (tela === 'senha') { await resetPassword(email); setCerto('Enviamos o link para o seu e-mail. Olhe também a caixa de spam.'); }
    } catch (err) {
      setErro(erroDeAcesso(err));
    } finally { setIndo(false); }
  };

  if (!pronto && !indo) return <p className="grid min-h-[60vh] place-items-center font-titulo text-2xl text-ouro">Só um instante…</p>;
  return (
    <div className="mx-auto grid w-full max-w-5xl items-center gap-10 px-3 py-6 sm:px-6 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[380px_1fr] lg:py-10">
      <img src="/image/pablo.webp" alt="Cigano Pablo" width={600} height={941} className="hidden aspect-[3/4] w-full rounded-t-full border-2 border-ouro object-cover object-top shadow-[0_30px_80px_#000] lg:block" />
      <section className="rounded-3xl border border-ouro/40 bg-noite/95 p-5 shadow-[0_20px_60px_#000] sm:p-8">
        <h1 className="font-titulo text-[1.75rem] font-bold leading-tight text-white sm:text-4xl">{TITULO[tela]}</h1>
        {tela === 'criar' && <p className="mt-2 text-lg leading-snug text-zinc-100">Você ganha 7 créditos. A primeira consulta, de 5, é por conta da casa.</p>}
        {tela === 'cadastro' && <p className="mt-2 text-lg leading-snug text-zinc-100">{corrigindo ? 'Corrija e salve. A sua conta é refeita na hora.' : 'Pablo precisa do seu nome e do seu nascimento para ler a sua vida.'}</p>}
        {tela === 'senha' && <p className="mt-2 text-lg leading-snug text-zinc-100">Escreva o e-mail da sua conta e receba o link para criar outra senha.</p>}

        <form onSubmit={enviar} className="mt-5 space-y-4" data-testid={`form-${tela}`}>
          {comDados && (
            <>
              <label className={rotulo}>Nome completo de nascimento
                <input type="text" autoComplete="name" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como está na certidão" className={campo} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={rotulo}>Dia em que você nasceu
                  <CampoDeData key={ficha?.birthDate || 'novo'} value={nascimento} onChange={setNascimento} className={campo} />
                </label>
                <label className={rotulo}>Hora, se souber
                  <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={`${campo} [color-scheme:dark]`} />
                </label>
              </div>
            </>
          )}
          {tela !== 'cadastro' && (
            <label className={rotulo}>E-mail
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" className={campo} />
            </label>
          )}
          {(tela === 'entrar' || tela === 'criar') && (
            <label className={rotulo}>Senha
              <span className="relative block">
                <input type={ver ? 'text' : 'password'} autoComplete={tela === 'criar' ? 'new-password' : 'current-password'} required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder={tela === 'criar' ? 'Pelo menos 6 letras ou números' : 'Sua senha'} className={`${campo} pr-14`} />
                <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder a senha' : 'Ver a senha'} className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-lg text-zinc-200 hover:text-white cursor-pointer">{ver ? <EyeOff className="h-6 w-6" /> : <Eye className="h-6 w-6" />}</button>
              </span>
            </label>
          )}
          {erro && <p role="alert" className="rounded-xl border border-red-500/70 bg-red-950/70 px-4 py-3 text-base leading-snug text-red-100">{erro}</p>}
          {certo && <p role="status" className="rounded-xl border border-emerald-500/70 bg-emerald-950/70 px-4 py-3 text-base leading-snug text-emerald-100">{certo}</p>}
          <button type="submit" disabled={indo} className="min-h-[58px] w-full rounded-xl bg-carmim px-4 text-xl font-extrabold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer">
            {indo ? 'Só um instante…' : { entrar: 'Entrar', criar: 'Criar conta e ganhar 7 créditos', senha: 'Enviar o link', cadastro: 'Salvar' }[tela]}
          </button>
          {tela === 'criar' && <p className="text-center text-base leading-snug text-zinc-200">Ao criar a conta, você declara ter 18 anos ou mais e aceita os <Link to="/termos-de-uso" className="font-bold text-ouro underline">Termos de Uso</Link> e a <a href="/politica-de-privacidade.html" className="font-bold text-ouro underline">Política de Privacidade</a>.</p>}
        </form>

        <div className="mt-5 grid gap-2 border-t border-vinho-2 pt-4 text-center text-lg">
          {tela === 'entrar' && <button type="button" onClick={() => navigate('/entrar?tab=register', { state: { nascimento } })} className="min-h-[48px] font-bold text-ouro underline underline-offset-4 cursor-pointer">Ainda não tenho conta</button>}
          {tela === 'entrar' && <button type="button" onClick={() => { setModo('senha'); setErro(''); }} className="min-h-[48px] text-zinc-100 underline underline-offset-4 cursor-pointer">Esqueci a minha senha</button>}
          {tela === 'criar' && <button type="button" onClick={() => navigate('/entrar')} className="min-h-[48px] font-bold text-ouro underline underline-offset-4 cursor-pointer">Já tenho conta</button>}
          {tela === 'senha' && <button type="button" onClick={() => { setModo('entrar'); setErro(''); setCerto(''); }} className="min-h-[48px] font-bold text-ouro underline underline-offset-4 cursor-pointer">Voltar para Entrar</button>}
          {tela === 'cadastro' && (corrigindo
            ? <Link to="/perfil" className="grid min-h-[48px] place-items-center font-bold text-ouro underline underline-offset-4">Voltar sem mudar</Link>
            : <button type="button" onClick={() => void logout().then(() => { setNome(''); setNascimento(''); setHora(''); })} data-testid="auth-switch-account" className="min-h-[48px] text-zinc-100 underline underline-offset-4 cursor-pointer">Não é você? Entrar com outra conta</button>)}
        </div>
      </section>
    </div>
  );
};
