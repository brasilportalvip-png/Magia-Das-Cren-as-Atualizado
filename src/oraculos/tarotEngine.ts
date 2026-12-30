/**
 * O tarô da casa: 78 cartas, com os nomes do capítulo "As 78 cartas e as suas traduções" do livro.
 * Todo monte tem sete: 1, 2 e 3 são a primeira resposta; 4, 5 e 6, a segunda; a sétima é o coringa.
 */
import crypto from 'crypto';
import type { TarotCard, TarotDrawPosition } from '../types/spiritual.js';

const MAIORES = [
  'O Louco', 'O Mago', 'A Papisa', 'A Imperatriz', 'O Imperador', 'O Papa', 'Os Namorados', 'O Carro', 'A Justiça', 'O Ermitão', 'Roda da Fortuna',
  'A Força', 'O Enforcado', 'A Morte', 'A Temperança', 'O Diabo', 'A Torre', 'A Estrela', 'A Lua', 'O Sol', 'O Julgamento', 'O Mundo',
];
const FIGURAS = ['Ás', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Valete', 'Cavaleiro', 'Rainha', 'Rei'];
const NAIPES = [['paus', 'Paus'], ['copas', 'Copas'], ['espadas', 'Espadas'], ['ouros', 'Ouros']] as const;

export const FULL_DECK: TarotCard[] = [
  ...MAIORES.map((name, number): TarotCard => ({ id: `m${String(number).padStart(2, '0')}`, number, name, arcana: 'major' })),
  ...NAIPES.flatMap(([suit, naipe]) => FIGURAS.map((f, i): TarotCard => ({ id: `${suit}_${String(i + 1).padStart(2, '0')}`, number: i + 1, name: `${f} de ${naipe}`, arcana: 'minor', suit }))),
];

export const CARTAS_DO_MONTE = 7;
const LUGAR = (i: number) => (i < 3 ? 'Primeira resposta' : i < 6 ? 'Segunda resposta' : 'Coringa');

/** Embaralha o baralho inteiro com sorteio de verdade e tira um monte, sem repetir carta. */
export function drawTarotCards(): TarotDrawPosition[] {
  const baralho = [...FULL_DECK];
  for (let i = baralho.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [baralho[i], baralho[j]] = [baralho[j], baralho[i]];
  }
  return baralho.slice(0, CARTAS_DO_MONTE).map((card, i) => ({ position: i + 1, label: LUGAR(i), card }));
}
