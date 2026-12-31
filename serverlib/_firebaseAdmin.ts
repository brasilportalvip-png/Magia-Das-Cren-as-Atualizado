/** O banco do site para o Cérebro e as leituras: aberto só quando alguém usa. */
import { getDb } from '../api/_lib/firebaseAdmin.js';

export const isFirebaseAdminActive = Boolean(process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
export const firestore: any = {
  collection: (nome: string) => getDb().collection(nome),
  getAll: (...refs: any[]) => (getDb() as any).getAll(...refs),
  batch: () => getDb().batch(),
  runTransaction: (fn: any) => (getDb() as any).runTransaction(fn),
};
