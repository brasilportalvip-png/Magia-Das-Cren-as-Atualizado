const SITE = 'https://www.magiadascrencas.com.br';
const INICIO = 'Magia das Crenças | Cigano Pablo, Tarot e Oráculos';
const TITULOS: Record<string, string> = {
  '/livro': 'O livro da casa: 3.985 páginas em PDF | Magia das Crenças',
  '/planos': 'Planos e créditos | Magia das Crenças',
  '/entrar': 'Entrar ou criar conta | Magia das Crenças',
  '/chat': 'Conversa com o Cigano Pablo | Magia das Crenças',
  '/perfil': 'O seu perfil | Magia das Crenças',
  '/admin': 'Área do dono | Magia das Crenças',
  '/termos-de-uso': 'Termos de Uso | Magia das Crenças',
  '/politica-de-cookies': 'Cookies | Magia das Crenças',
  '/contato': 'Contato | Magia das Crenças',
};

/** Cada página diz ao Google o próprio nome e o próprio endereço. */
export function cabecaDaPagina(caminho: string) {
  document.title = TITULOS[caminho] || INICIO;
  const endereco = SITE + (TITULOS[caminho] ? caminho : '/');
  document.querySelectorAll<HTMLLinkElement>('link[rel=canonical], link[hreflang]').forEach((l) => { l.href = endereco; });
}
