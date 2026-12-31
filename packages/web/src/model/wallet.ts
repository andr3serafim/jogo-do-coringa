// Os guizos, a mochila, a Carta do dia e o que a loja vende a quem está na conta, como o banco os devolve (`my_wallet` e `turn_card`,
// `supabase/migrations/`). A web só mostra: a fila, os prêmios, os preços e quanto vale cada fim são dele, e é ele quem diz se há carta para virar.
import { isCount, isLevel, isTime, parsePrize, parseWon, type Prize, type Won } from './progress.ts';
import { isRecord } from './storage.ts';

const REASONS = ['GAME', 'LEVEL', 'CARD', 'GIFT', 'ACHIEVEMENT', 'BUY'] as const;

/** Uma linha do extrato. A compra (`BUY`) tira guizos, e o acerto do autor (`GIFT`), guizos ou itens: aí o número é negativo. */
export interface Move extends Prize {
  reason: (typeof REASONS)[number];
  level: number | null;
  card: number | null;
  /** Numa partida: foi vitória. */
  won: boolean | null;
  /** Numa conquista: qual, e que grau dela. */
  achievement: { id: string; step: number } | null;
  at: string;
}

export interface DailyCard {
  /** Há uma carta para virar agora. */
  open: boolean;
  /** Quantas a pessoa já virou, desde a primeira. */
  turned: number;
  /** Quando o dia vira. */
  next: string;
  /** Os prêmios da volta à vista, já com o prêmio extra na carta dele. Depois de virar a de hoje, ainda é a volta dela. */
  row: Prize[];
  /** O prêmio a cada tantas cartas, e quantas faltam para ele. */
  bonus: { every: number; in: number; prize: Prize };
}

export interface Offer {
  id: string;
  price: number;
}

export interface Wallet {
  coins: number;
  items: Record<string, number>;
  /** Do mais novo para o mais velho. */
  log: Move[];
  /** `null`: a Carta está desligada. */
  card: DailyCard | null;
  /** O que está à venda, na ordem da tela, com o preço de agora. `null`: a loja está fechada. */
  shop: readonly Offer[] | null;
  /** O que a partida paga: na vitória, na derrota, e a cada quanto de vida que sobra vem mais um (0: não vem). */
  worth: { win: number; hp: number; loss: number };
  /** O próximo prêmio de nível ainda não pago. */
  nextLevel: Prize & { level: number };
}

/** A resposta a virar a carta. `card` é a que se pediu, também se ela já tinha sido virada antes; `null`: não era a da vez. */
export interface Turn {
  card: (Prize & { number: number }) | null;
  wallet: Wallet;
  /** As medalhas que ela deu. */
  achievements: Won[];
}

function parseMove(value: unknown): Move | null {
  if (!isRecord(value) || !Number.isSafeInteger(value.coins) || !isTime(value.at)) return null;
  const coins = value.coins as number;
  const reason = REASONS.find((known) => known === value.reason);
  if (reason === undefined || !isRecord(value.items)) return null;
  const { achievement } = value;
  const items = Object.entries(value.items).filter((entry): entry is [string, number] => Number.isSafeInteger(entry[1]) && entry[1] !== 0);
  return {
    reason,
    level: isLevel(value.level) ? value.level : null,
    card: isLevel(value.card) ? value.card : null,
    won: typeof value.won === 'boolean' ? value.won : null,
    achievement:
      isRecord(achievement) && typeof achievement.id === 'string' && isLevel(achievement.step) ? { id: achievement.id, step: achievement.step } : null,
    coins,
    items: Object.fromEntries(items),
    at: value.at,
  };
}

function parseCard(value: unknown): DailyCard | null {
  if (!isRecord(value) || !isRecord(value.bonus) || !Array.isArray(value.row)) return null;
  const { open, turned, next, bonus } = value;
  const row = value.row.map(parsePrize).filter((prize) => prize !== null);
  const extra = parsePrize(bonus.prize);
  if (typeof open !== 'boolean' || !isCount(turned) || (!open && turned === 0) || !isTime(next)) return null;
  if (row.length === 0 || row.length !== value.row.length) return null;
  if (!isLevel(bonus.every) || !isCount(bonus.in) || bonus.in > bonus.every || extra === null) return null;
  return { open, turned, next, row, bonus: { every: bonus.every, in: bonus.in, prize: extra } };
}

const isOffer = (value: unknown): value is Offer => isRecord(value) && typeof value.id === 'string' && value.id !== '' && isLevel(value.price);

/** Um catálogo com um pedaço estragado fecha a loja, como no banco: faltaria um item, ou ele sairia pelo preço errado. */
const parseShop = (value: unknown): Offer[] | null =>
  Array.isArray(value) && value.length > 0 && value.every(isOffer) ? value.map(({ id, price }) => ({ id, price })) : null;

/** A resposta do banco, ou `null` se ela não dá para mostrar ou se os guizos estão desligados. Um movimento estragado sai, e os bons ficam. */
export function parseWallet(value: unknown): Wallet | null {
  if (!isRecord(value) || !Number.isSafeInteger(value.coins) || !isRecord(value.worth) || !isRecord(value.nextLevel)) return null;
  const { win, hp, loss } = value.worth;
  const next = parsePrize(value.nextLevel);
  if (!isCount(win) || !isCount(hp) || !isCount(loss) || next === null || !isLevel(value.nextLevel.level)) return null;
  return {
    coins: value.coins as number,
    items: parsePrize({ coins: 0, items: value.items })?.items ?? {},
    log: Array.isArray(value.log) ? value.log.map(parseMove).filter((move) => move !== null) : [],
    card: parseCard(value.card),
    shop: parseShop(value.shop),
    worth: { win, hp, loss },
    nextLevel: { level: value.nextLevel.level, ...next },
  };
}

export function parseTurn(value: unknown): Turn | null {
  if (!isRecord(value)) return null;
  const wallet = parseWallet(value.wallet);
  if (wallet === null) return null;
  const achievements = parseWon(value.achievements);
  if (value.card === null) return { card: null, wallet, achievements };
  const prize = parsePrize(value.card);
  if (prize === null || !isRecord(value.card) || !isLevel(value.card.number)) return null;
  return { card: { number: value.card.number, ...prize }, wallet, achievements };
}

/** A carta na fila: já virada, virada hoje, a de hoje por virar, ou fechada. */
export type SlotState = 'virada' | 'agora' | 'hoje' | 'fechada';

export interface Deal {
  slots: { prize: Prize; state: SlotState }[];
  /** A última ocupa duas colunas: sem isso, a grade de quatro ficaria com um buraco. */
  wide: boolean;
  /** As contas até o prêmio extra, uma fila de cartas por grupo; `true`: já virada. */
  groups: boolean[][];
  /** Quantas dessas já foram. */
  count: number;
}

export function dealOf({ open, turned, row, bonus }: DailyCard): Deal {
  const size = row.length;
  const done = open ? turned % size : ((turned - 1) % size) + 1;
  const state = (i: number): SlotState => (i < done ? (!open && i === done - 1 ? 'agora' : 'virada') : open && i === done ? 'hoje' : 'fechada');
  const count = bonus.every - bonus.in;
  const groups = Array.from({ length: Math.ceil(bonus.every / size) }, (_, group) =>
    Array.from({ length: Math.min(size, bonus.every - group * size) }, (_, i) => group * size + i < count),
  );
  return { slots: row.map((prize, i) => ({ prize, state: state(i) })), wide: size % 4 === 3, groups, count };
}
