/** Preços do site. O valor cobrado é sempre o do servidor (api/payments/create.ts); os testes conferem que são iguais. */
export const ORACLE_QUESTION_COST = 5;
export interface Pacote { id: 'silver' | 'gold'; nome: string; preco: number; creditos: number }
export const PACOTES: Pacote[] = [
  { id: 'silver', nome: 'Plano Prata', preco: 49, creditos: 50 },
  { id: 'gold', nome: 'Plano Ouro', preco: 120, creditos: 125 },
];
