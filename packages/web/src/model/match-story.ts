// A história da partida para o painel de fim (spec 2026-12-23-cinco-melhorias §5): a virada, o maior golpe e o dano total. Tudo sai do replay,
// re-executado no motor, que o treino e o servidor já entregam no fim. Puro: sem React nem DOM. Chega por `import()`, com o replay, para não
// pesar no início (`useMatchStory`).
import { applyAction, createGame, type GameEvent, type GameState, type PlayerId, type Replay } from '@coringa/engine';
import type { OutcomeNames } from './copy.ts';
import { lifeChange } from './effects.ts';

type StrokeKind = 'golpe' | 'absoluto' | 'roubo' | 'reflect' | 'veneno' | 'cura';

/** Um lance que mexeu na vida: quem o deu e em que rodada. */
export interface Stroke {
  by: PlayerId;
  kind: StrokeKind;
  /** O número que a mesa mostrou: o dano ou, na cura, a vida que voltou. */
  value: number;
  /** O dano que ele causou; 0 na cura. */
  damage: number;
  /** Quanto ele mexeu na diferença de vida: no Roubo, o dano e a cura juntos. */
  swing: number;
  round: number;
}

/**
 * Como a vantagem ficou com quem venceu. `passou`: o lance depois do qual ele não perdeu mais a frente, e quanto perdia antes dele (0: empate).
 * `liderou`: nunca esteve atrás, e desde qual rodada está na frente. `juizo`: o Juízo Final decidiu com ele atrás ou empatado.
 */
export type Turn =
  | { kind: 'passou'; behind: number; stroke: Stroke }
  | { kind: 'liderou'; round: number }
  | { kind: 'juizo'; behind: number; round: number };

export interface MatchStory {
  /** Quem venceu jogando; `null` sem vencedor, na desistência e no W.O. */
  winner: PlayerId | null;
  /** `null` sem `winner`. */
  turn: Turn | null;
  /** O lance que mais tirou vida; `null` se ninguém tirou. */
  biggest: Stroke | null;
  /** O dano que cada um causou, como o motor o registra: inclui o que passou da vida que restava. */
  damage: Record<PlayerId, number>;
}

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const other = (id: PlayerId): PlayerId => (id === 'p1' ? 'p2' : 'p1');

/** Os lances de um passo. O dano e a cura do Roubo são dois eventos e um lance só (contra quem não perde vida, sobra a cura). */
function strokesOf(events: readonly GameEvent[], round: number): Stroke[] {
  const strokes: Stroke[] = [];
  const absolute = events.some((event) => event.type === 'AbsoluteAttack');
  let at = round;
  for (const event of events) {
    // O Veneno age no começo da rodada que este passo abriu.
    if (event.type === 'RoundStarted') at = event.round;
    const change = lifeChange(event);
    if (change === null) continue;
    const swing = Math.abs(change.delta);
    if (change.delta < 0) {
      const kind = event.type === 'PoisonTicked' ? 'veneno' : event.type === 'StealDamage' ? 'roubo' : event.type === 'ReflectTriggered' ? 'reflect' : absolute ? 'absoluto' : 'golpe';
      strokes.push({ by: other(change.player), kind, value: swing, damage: swing, swing, round: at });
      continue;
    }
    const steal = event.type === 'Healed' && event.source === 'STEAL';
    const last = strokes.at(-1);
    // O Roubo de vida (regras 27) é do mesmo lance do golpe que o deu.
    if ((steal && last?.kind === 'roubo') || (event.type === 'LifeStolen' && last?.by === event.player)) last!.swing += swing;
    else strokes.push({ by: change.player, kind: steal ? 'roubo' : 'cura', value: swing, damage: 0, swing, round: at });
  }
  return strokes;
}

/** Quanto a conta ocupa de uma vez, em ms: ela roda enquanto o golpe final toca, e não pode segurar um quadro. */
const SLICE_MS = 6;

/**
 * Re-executa o replay e conta a história, ou `null` se o motor recusar o replay (adulterado). O de outra versão das regras pode passar e contar
 * outra partida: quem mostra confere o vencedor (`useMatchStory`). Numa partida longa
 * num celular a conta passa de um quadro: a cada `SLICE_MS` ela espera por `breathe`.
 */
export async function matchStory(replay: Replay, breathe: () => Promise<void> = nextTask): Promise<MatchStory | null> {
  const strokes: Stroke[] = [];
  let slice = performance.now();
  let state: GameState;
  try {
    const created = createGame(replay.config, replay.seed, replay.players);
    if (!created.ok) return null;
    state = created.state;
    for (const { player, action } of replay.steps) {
      if (performance.now() - slice > SLICE_MS) {
        await breathe();
        slice = performance.now();
      }
      const step = applyAction(state, player, action);
      if (!step.ok) return null;
      // A rodada do lance é a de antes do passo: o golpe que fecha a rodada já traz a seguinte.
      strokes.push(...strokesOf(step.events, state.round));
      state = step.state;
    }
  } catch {
    return null;
  }
  const damage: Record<PlayerId, number> = { p1: 0, p2: 0 };
  let biggest: Stroke | null = null;
  for (const stroke of strokes) {
    damage[stroke.by] += stroke.damage;
    if (stroke.damage > (biggest?.damage ?? 0)) biggest = stroke;
  }
  const result = state.phase.kind === 'GAME_OVER' ? state.phase.result : null;
  const winner = result?.kind === 'WIN' && result.reason !== 'FORFEIT' ? result.winner : null;
  return { winner, turn: winner === null ? null : turnOf(strokes, winner, state.round), biggest, damage };
}

/** O lance em que o vencedor passou à frente para não perder mais: a conta é da diferença de vida, que começa em zero. */
export function turnOf(strokes: readonly Stroke[], winner: PlayerId, lastRound: number): Turn {
  let lead = 0;
  const leads = strokes.map((stroke) => (lead += stroke.by === winner ? stroke.swing : -stroke.swing));
  const behindAt = leads.findLastIndex((value) => value <= 0);
  if (behindAt === leads.length - 1) return { kind: 'juizo', behind: Math.abs(lead), round: lastRound };
  const stroke = strokes[behindAt + 1]!;
  if (leads.every((value) => value >= 0)) return { kind: 'liderou', round: stroke.round };
  return { kind: 'passou', behind: Math.abs(leads[behindAt] ?? 0), stroke };
}

// ---------------------------------------------------------------------------------------------
// Os textos, do ponto de vista de quem olha

const STROKE: Record<StrokeKind, { noun: string; feminine?: true }> = {
  golpe: { noun: 'golpe' },
  absoluto: { noun: 'Ataque Absoluto' },
  roubo: { noun: 'Roubo' },
  reflect: { noun: 'Reflect' },
  veneno: { noun: 'Veneno' },
  cura: { noun: 'cura', feminine: true },
};

export interface StoryTexts {
  /** "A virada", com a rodada quando houve uma. */
  turn: { title: string; text: string } | null;
  biggest: { value: number; text: string } | null;
  /** O seu dano e o dele. */
  damage: [number, number];
  /** Por quanto você perdia na partida que virou; `null` se não virou. */
  comeback: number | null;
}

export function storyTexts(story: MatchStory, me: PlayerId, names: OutcomeNames): StoryTexts {
  const { winner, turn, biggest, damage } = story;
  return {
    turn: turn === null || winner === null ? null : turnTexts(turn, winner === me, names),
    biggest: biggest === null ? null : { value: biggest.value, text: `${biggest.by === me ? 'seu' : 'dele'}, rodada ${biggest.round}` },
    damage: [damage[me], damage[other(me)]],
    comeback: winner === me && turn !== null && turn.kind !== 'liderou' && turn.behind > 0 ? turn.behind : null,
  };
}

function turnTexts(turn: Turn, won: boolean, names: OutcomeNames): { title: string; text: string } {
  if (turn.kind === 'liderou') return { title: 'A virada', text: `Sem virada: ${won ? 'você' : names.opponent} liderou desde a rodada ${turn.round}.` };
  const before = turn.behind === 0 ? 'Estava empatado.' : `Você ${won ? 'perdia' : 'ganhava'} por ${turn.behind}.`;
  if (turn.kind === 'juizo') return { title: `A virada · rodada ${turn.round}`, text: `${before} O Juízo Final decidiu.` };
  const { kind, value, round } = turn.stroke;
  const { noun, feminine } = STROKE[kind];
  // O lance que põe o vencedor à frente é sempre dele.
  const who = won ? `${feminine ? 'A sua' : 'O seu'} ${noun} de ${value}` : `${feminine ? 'A' : 'O'} ${noun} de ${value} dele`;
  return { title: `A virada · rodada ${round}`, text: `${before} ${who} passou à frente.` };
}
