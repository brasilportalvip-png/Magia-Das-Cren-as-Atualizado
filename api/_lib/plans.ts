/** Preço e créditos de cada plano: só o servidor decide. */
export const PLANS: Record<
  string,
  { id: string; title: string; amount: number; credits: number; planName: string }
> = {
  silver: {
    id: "silver",
    title: "Plano Prata - Magia das Crenças",
    amount: 49,
    credits: 50,
    planName: "silver",
  },
  prata: {
    id: "silver",
    title: "Plano Prata - Magia das Crenças",
    amount: 49,
    credits: 50,
    planName: "silver",
  },
  gold: {
    id: "gold",
    title: "Plano Ouro - Magia das Crenças",
    amount: 120,
    credits: 125,
    planName: "gold",
  },
  ouro: {
    id: "gold",
    title: "Plano Ouro - Magia das Crenças",
    amount: 120,
    credits: 125,
    planName: "gold",
  },
};
