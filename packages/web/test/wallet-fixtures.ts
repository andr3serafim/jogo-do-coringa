// A carteira de mentira dos testes, como o banco a manda (`my_wallet`): 467 guizos, o ovo, 9 cartas viradas e a de hoje por virar.
import type { DailyCard, Move, Wallet } from '../src/model/wallet.ts';
import type { Prize } from '../src/model/progress.ts';

export const prize = (coins: number, items: Record<string, number> = {}): Prize => ({ coins, items });
export const FRAME = { 'moldura-almanaque': 1 };
/** O que a loja vende na abertura, na ordem do banco. */
export const SHOP: NonNullable<Wallet['shop']> = [
  { id: 'moldura-borboleta', price: 200 },
  { id: 'moldura-eclipse', price: 300 },
  { id: 'moldura-casa', price: 400 },
  { id: 'titulo-cara-de-pau', price: 100 },
  { id: 'titulo-carta-na-manga', price: 150 },
  { id: 'titulo-lenda-de-cordel', price: 200 },
];
export const ROW: Prize[] = [5, 3, 5, 3, 10, 3, 30].map((coins) => prize(coins));

export const move = (extra: Partial<Move> = {}): Move => ({
  reason: 'GAME',
  level: null,
  card: null,
  won: true,
  achievement: null,
  coins: 13,
  items: {},
  at: '2026-12-26T00:40:01.123+00:00',
  ...extra,
});

/** A Carta depois de `turned` viradas, com a conta do banco: a volta que se vê, o prêmio extra e quantas faltam para ele. */
export function dailyCard(turned: number, open: boolean, extra: Partial<DailyCard> = {}): DailyCard {
  const shown = open ? turned + 1 : turned;
  const first = shown <= 28;
  const round = Math.ceil(shown / 7);
  const bonus = first ? prize(0, FRAME) : prize(60);
  const row = ROW.map((each, i) => (i === 6 && round % 4 === 0 ? prize(each.coins + bonus.coins, bonus.items) : each));
  return { open, turned, next: '2099-01-01T03:00:00+00:00', row, bonus: { every: 28, in: Math.ceil(shown / 28) * 28 - turned, prize: bonus }, ...extra };
}

export const walletOf = (extra: Partial<Wallet> = {}): Wallet => ({
  coins: 467,
  items: { ovo: 1 },
  log: [move(), move({ won: false, coins: 2 }), move({ reason: 'CARD', card: 9, won: null, coins: 3 }), move({ reason: 'LEVEL', level: 9, won: null, coins: 20 })],
  card: dailyCard(9, true),
  shop: null,
  worth: { win: 10, hp: 100, loss: 2 },
  nextLevel: { level: 10, ...prize(100) },
  ...extra,
});
