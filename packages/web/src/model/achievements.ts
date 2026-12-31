// As conquistas de quem está na conta, como o banco as devolve (`my_achievements`, `supabase/migrations/`), e as contas da tela. Ganha é a que tem
// hora, e nunca a que tem a conta maior que a meta: quem paga, e guarda o que pagou, é ele. A que a web não conhece não aparece nem entra no placar.
import { GROUPS, type AchievementId } from './achievements-copy.ts';
import { isCount, isLevel, isTime, parseMedal, parsePrize, type Medal, type Prize, type Won } from './progress.ts';
import { isRecord } from './storage.ts';

/** Um grau: a meta, a cor e o que ele paga ou pagou. */
export interface Step extends Prize {
  goal: number;
  medal: Medal;
  /** Quando foi ganho; `null`: por ganhar. */
  at: string | null;
}

export interface Achievement {
  id: AchievementId;
  /** A conta de agora. Pode cair, e aí fica abaixo de um grau já ganho. */
  have: number;
  steps: Step[];
}

export interface Achievements {
  /** Só as que a web conhece, na ordem dela. */
  list: Achievement[];
  /** Quantas secretas faltam ganhar: delas, o banco só diz que existem. */
  hidden: number;
}

const ORDER = new Map<string, number>(GROUPS.flatMap(({ list }) => list).map(({ id }, place) => [id, place]));
/** A web a conhece, com nome e figura. */
export const isKnown = (id: unknown): id is AchievementId => typeof id === 'string' && ORDER.has(id);
/** A ordem dos grupos. */
const byOrder = (a: { id: AchievementId }, b: { id: AchievementId }): number => ORDER.get(a.id)! - ORDER.get(b.id)!;

function parseStep(value: unknown): Step | null {
  const prize = parsePrize(value);
  if (prize === null || !isRecord(value)) return null;
  const { goal, at } = value;
  const medal = parseMedal(value.medal);
  if (!isLevel(goal) || medal === null || (at !== null && !isTime(at))) return null;
  return { goal, medal, at, ...prize };
}

/** Um grau torto derruba a linha toda: sem ele, os outros mudariam de lugar. */
function parseAchievement(value: unknown): Achievement | null {
  if (!isRecord(value) || !isKnown(value.id) || !isCount(value.have) || !Array.isArray(value.steps)) return null;
  const steps = value.steps.map(parseStep).filter((step) => step !== null);
  return steps.length === 0 || steps.length !== value.steps.length ? null : { id: value.id, have: value.have, steps };
}

/** A resposta do banco, ou `null` se ela não é uma lista. Uma linha torta sai, e as outras ficam. */
export function parseAchievements(value: unknown): Achievements | null {
  if (!Array.isArray(value)) return null;
  const list = value.map(parseAchievement).filter((achievement) => achievement !== null);
  return {
    list: list.filter(({ id }, i) => list.findIndex((each) => each.id === id) === i).sort(byOrder),
    hidden: value.filter((each) => isRecord(each) && each.secret === true && each.id === undefined).length,
  };
}

/** O placar: cada grau é uma medalha, e cada secreta por ganhar conta uma no total. */
export function scoreOf({ list, hidden }: Achievements): { won: number; total: number; colors: Record<Medal, number> } {
  const steps = list.flatMap((achievement) => achievement.steps);
  const paid = steps.filter(({ at }) => at !== null);
  const colors: Record<Medal, number> = { bronze: 0, prata: 0, ouro: 0 };
  for (const { medal } of paid) colors[medal]++;
  return { won: paid.length, total: steps.length + hidden, colors };
}

/** Uma conquista como um amigo a vê: a cor de cada grau e quando foi ganho, sem as metas nem os prêmios. */
export interface SeenAchievement {
  id: AchievementId;
  steps: { medal: Medal; at: string | null; coins?: number }[];
}

/** O grau mais alto já ganho. */
const topOf = <S extends { at: string | null }>({ steps }: { steps: readonly S[] }): (S & { at: string }) | undefined =>
  steps.filter((step): step is S & { at: string } => step.at !== null).at(-1);

/** O banco paga as de uma partida uma a uma, com milésimos entre elas: a menos disto da seguinte, contam como a mesma hora. */
const SAME_TIME_MS = 1_000;

/** Até três conquistas, da mais nova para a mais velha, cada uma com a medalha mais alta. Na mesma hora, a de maior prêmio primeiro. */
export function latestOf({ list }: { list: readonly SeenAchievement[] }): { id: AchievementId; medal: Medal; at: string }[] {
  const newest = list
    .flatMap((achievement) => {
      const top = topOf(achievement);
      return top === undefined ? [] : [{ id: achievement.id, top, time: Date.parse(top.at) }];
    })
    .sort((a, b) => b.time - a.time);
  let turn = 0;
  return newest
    .map((each, i) => ({ ...each, turn: i > 0 && newest[i - 1]!.time - each.time >= SAME_TIME_MS ? ++turn : turn }))
    .sort((a, b) => a.turn - b.turn || (b.top.coins ?? 0) - (a.top.coins ?? 0) || byOrder(a, b))
    .slice(0, 3)
    .map(({ id, top }) => ({ id, medal: top.medal, at: top.at }));
}

/** Como ela aparece. `falta`: nenhuma medalha ainda, mesmo com a conta andando. */
export type AchievementState = 'falta' | 'andando' | 'feita';

/**
 * `next`: o primeiro grau por ganhar. `medal`: a do último ganho ou, sem nenhum, a do primeiro. `at`: quando veio a última medalha.
 */
export function stateOf(achievement: Achievement): { state: AchievementState; medal: Medal; next: Step | null; at: string | null } {
  const top = topOf(achievement);
  const next = achievement.steps.find(({ at }) => at === null) ?? null;
  return {
    state: next === null ? 'feita' : top === undefined ? 'falta' : 'andando',
    medal: (top ?? achievement.steps[0]!).medal,
    next,
    at: top?.at ?? null,
  };
}

/** As conhecidas, a de maior prêmio primeiro; no empate, a ordem da tabela. */
export const knownWon = (won: readonly Won[]): (Won & { id: AchievementId })[] =>
  won.filter((each): each is Won & { id: AchievementId } => isKnown(each.id)).sort((a, b) => b.coins - a.coins || byOrder(a, b));
