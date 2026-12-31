// Quanto vale lançar cada efeito, em pontos de vitória: em todo turno com o par na mão, joga a partida até o fim em `mundos` mãos sorteadas do
// oponente, uma vez com a jogada de sempre do Médio e uma com cada lançamento, e tira a diferença. Agrupa pela mesa: travada é quando nenhum
// dos dois golpes passa. É a conta por trás do `effectValue` (`src/bots/eval.ts`). Nada disso muda o jogo.
// Uso: `node packages/sim/scripts/medir-efeitos.ts [segundos=60] [mundos=24] [semente=0]`. Vários ao mesmo tempo, com sementes diferentes, somam.
import {
  actingPlayers,
  applyInPlace,
  attackPower,
  defensePower,
  legalActions,
  liveView,
  makeConfig,
  type Action,
  type GameState,
  type PlayerId,
} from '@coringa/engine';
import { greedyBot } from '../src/bots/greedy.ts';
import { determinize } from '../src/experiments/determinize.ts';
import { newGame, PLAYERS } from '../src/match.ts';
import { createRng } from '../src/rng.ts';

type Cast = Extract<Action, { type: 'CAST_EFFECT' }>;

const until = Date.now() + Number(process.argv[2] ?? 60) * 1000;
const worlds = Number(process.argv[3] ?? 24);
const first = Number(process.argv[4] ?? 0) * 1_000_000;
const config = makeConfig({ effects: { poison: { damage: 50, rounds: 3 }, death: { rounds: 5 }, silence: { turns: 2 }, freeze: { rounds: 3 } } });

const rngsOf = (seed: string) => ({ [PLAYERS[0]]: createRng(`${seed}/a`), [PLAYERS[1]]: createRng(`${seed}/b`) });

/** 100 se `seat` vence jogando `opening` agora e o resto como o Médio, 0 se perde. */
function outcome(world: GameState, seat: PlayerId, opening: Action, seed: string): number {
  const s = structuredClone(world);
  const rngs = rngsOf(seed);
  applyInPlace(s, seat, opening);
  for (let step = 0; s.phase.kind !== 'GAME_OVER' && step < 4000; step += 1) {
    const actor = actingPlayers(s)[0]!;
    const view = liveView(s, actor);
    applyInPlace(s, actor, greedyBot(view, legalActions(view), rngs[actor]!));
  }
  return s.phase.kind !== 'GAME_OVER' ? 50 : s.phase.result.winner === seat ? 100 : 0;
}

const gains = new Map<string, number[]>();
for (let game = first; Date.now() < until; game += 1) {
  const s = newGame(config, `efeito-${game}`);
  const rngs = rngsOf(`efeito-${game}`);
  const seen = new Set<string>();
  for (let step = 0; s.phase.kind !== 'GAME_OVER' && step < 4000 && Date.now() < until; step += 1) {
    const actor = actingPlayers(s)[0]!;
    const view = liveView(s, actor);
    const legal = legalActions(view);
    const casts = new Map<string, Cast>();
    for (const a of legal) {
      const key = a.type === 'CAST_EFFECT' ? `${a.effect} ${a.row ?? ''}`.trim() : null;
      if (key && !seen.has(`${actor}${key}${s.round}`) && !casts.has(key)) casts.set(key, a as Cast);
    }
    const usual = greedyBot(view, legal.filter((a) => a.type !== 'CAST_EFFECT'), rngs[actor]!);
    if (casts.size > 0) {
      const mine = attackPower(view.self) > defensePower(view.opponent);
      const theirs = attackPower(view.opponent) > defensePower(view.self);
      const table = mine ? (theirs ? 'os dois golpes passam' : 'só o meu passa') : theirs ? 'só o dele passa' : 'travada';
      const sums = new Map([...casts.keys()].map((key) => [key, 0]));
      for (let w = 0; w < worlds; w += 1) {
        const world = determinize(s, actor, `efeito-${game}-${step}-${w}`);
        const base = outcome(world, actor, usual, `${game}-${step}-${w}`);
        for (const [key, cast] of casts) sums.set(key, sums.get(key)! + outcome(world, actor, cast, `${game}-${step}-${w}`) - base);
      }
      for (const [key, sum] of sums) {
        seen.add(`${actor}${key}${s.round}`);
        const group = `${key}, ${table}`;
        gains.set(group, [...(gains.get(group) ?? []), sum / worlds]);
      }
    }
    applyInPlace(s, actor, usual);
  }
}

for (const [group, list] of [...gains].sort(([a], [b]) => a.localeCompare(b))) {
  const mean = list.reduce((sum, x) => sum + x, 0) / list.length;
  const sd = Math.sqrt(list.reduce((sum, x) => sum + (x - mean) ** 2, 0) / list.length);
  console.log(`${group}: ${mean >= 0 ? '+' : ''}${mean.toFixed(1)} ± ${((1.96 * sd) / Math.sqrt(list.length)).toFixed(1)} pontos de vitória (${list.length} turnos)`);
}
