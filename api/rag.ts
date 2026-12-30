import { getDb, verifyAuthToken } from './_lib/firebaseAdmin.js';
import { cerebroHandler } from '../serverlib/cerebro.js';

/** Dono da casa: marca de administrador na sessão, ou `role: admin` na ficha, que só o administrador consegue gravar. */
export async function ehAdministrador(sessao: { uid: string; admin?: unknown }): Promise<boolean> {
  if (sessao.admin === true) return true;
  const ficha = await getDb().collection('users').doc(sessao.uid).get();
  return ficha.data()?.role === 'admin';
}

/** Cérebro (o livro da casa): só o administrador entra. */
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  const sessao = await verifyAuthToken(req);
  if (!sessao?.uid) return res.status(401).json({ error: 'Entre na sua conta para abrir o Cérebro.', code: 'AUTH_REQUIRED' });
  try {
    if (!(await ehAdministrador(sessao))) return res.status(403).json({ error: 'Só o administrador abre o Cérebro.', code: 'ADMIN_REQUIRED' });
  } catch {
    return res.status(503).json({ error: 'O banco de dados não respondeu. Tente de novo em instantes.', code: 'SERVICE_UNAVAILABLE' });
  }
  return cerebroHandler(req, res);
}
