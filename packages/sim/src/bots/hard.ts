import { actingPlayers, applyInPlace, legalActions, liveView, viewFor, type Action, type GameState, type Phase, type PlayerId, type PlayerView } from '@coringa/engine';
import { determinize } from '../experiments/determinize.ts';
import { createRng, type Rng } from '../rng.ts';
import { boardScore, effectValue, pendingLoss, placeEquip, resurrectionGain, stealValue } from './eval.ts';
import { GREEDY, greedyBot, mostSpecials } from './greedy.ts';
import type { StateBot } from './types.ts';

type EquipAction = Extract<Action, { type: 'EQUIP' }>;
const isEquip = (a: Action): a is EquipAction => a.type === 'EQUIP';

/** Limites da busca do Difícil. Mais rollouts deixam a decisão mais lenta; o que fica mais forte está em `reports/dificil.md`. */
export interface HardOptions {
  /** Rollouts por decisão, repartidos entre as candidatas em etapas (ver `hardSearchTotals`). */
  rollouts: number;
  /** Quantas ações a busca avalia, no máximo (ver `orderCandidates`; a escolha do greedy é sempre a primeira). */
  maxCandidates: number;
  /**
   * Onde a busca roda e até onde cada rollout joga: por fase da decisão, quantas rodadas de Ataque terminam no rollout (a atual,
   * se a decisão já está nela). Fase que não consta não busca: vale a escolha do greedy, sem rollout.
   */
  horizon: Partial<Record<Phase['kind'], number>>;
}

/**
 * Valores do portão (reports/dificil.md; spec 2026-12-23). O Equipar olha 2 rodadas de Ataque; a ordem, o Ataque e a reação, 3. Um horizonte
 * maior não melhorou. A Ressurreição, a janela da Compra extra e o Slot da Sorte ficam com o greedy.
 */
export const HARD_DEFAULTS: HardOptions = {
  rollouts: 96,
  maxCandidates: 12,
  horizon: { EQUIP: 2, ORDER_CHOICE: 3, ATTACK_MAIN: 3, REACTION: 3 },
};

/** Quantos Roubos e quantas Ressurreições (as listas longas, uma por carta e fileira) entram nas candidatas: os de maior ganho. */
const RANKED_KEEP = 3;

/** Valor de ganhar ou perder a partida no rollout; empate vale 0. Ordens de grandeza acima de qualquer avaliação de mesa. */
const GAME_VALUE = 1000;

/** Trava de segurança: nenhuma rodada de Ataque chega perto disso; se acontecer, o rollout é avaliado onde parou. */
const ROLLOUT_STEP_CAP = 400;

/** Valor, do ponto de vista de `seat`, de um estado no fim do rollout: o resultado da partida, ou vida e mesa. */
function evaluate(final: GameState, seat: PlayerId): number {
  const phase = final.phase;
  if (phase.kind === 'GAME_OVER') {
    return phase.result.winner === seat ? GAME_VALUE : -GAME_VALUE;
  }
  const view = liveView(final, seat);
  const { self, opponent, config } = view;
  return self.hp - pendingLoss(self, config) - (opponent.hp - pendingLoss(opponent, config)) + boardScore(self, opponent);
}

/**
 * Joga `action` por `seat` no mundo sorteado e segue com greedy × greedy até o horizonte. `world` nunca é alterado (o rollout joga numa cópia,
 * uma só, com `applyInPlace`), então todas as candidatas partem do mesmo mundo. Os dois greedy recebem sempre as mesmas sementes derivadas de
 * `seed`: as candidatas só diferem no que fazem de diferente. Para no fim da partida ou quando `horizon` rodadas de Ataque terminaram.
 */
function rollout(world: GameState, seat: PlayerId, action: Action, seed: string, horizon: number): number {
  const s = structuredClone(world);
  const rngs: Record<string, Rng> = Object.fromEntries(s.players.map((p) => [p.id, createRng(`${seed}/${p.id}`)]));
  let actor = seat;
  let next = action;
  let attackRounds = 0;
  for (let steps = 0; steps < ROLLOUT_STEP_CAP; steps += 1) {
    const { round, roundKind } = s;
    try {
      applyInPlace(s, actor, next);
    } catch (error) {
      throw new Error(`ação ilegal no rollout (${(error as Error).message}): ${JSON.stringify(next)}`, { cause: error });
    }
    if (s.phase.kind === 'GAME_OVER') break;
    // Uma rodada de Ataque acabou neste passo (a seguinte já começou).
    if (roundKind === 'ATTACK' && s.round > round) attackRounds += 1;
    if (attackRounds >= horizon) break;
    actor = actingPlayers(s)[0];
    const view = liveView(s, actor);
    next = greedyBot(view, legalActions(view), rngs[actor]);
  }
  return evaluate(s, seat);
}

/**
 * O que a jogada faz, para não gastar rollouts com duas iguais: numa Armadilha, num Sacrifício ou num Roubo S+, o alvo conta pela zona (toda Q
 * dos Bônus vale o mesmo), e o Selvagem no papel de uma carta que está na mão é a mesma jogada (`legalActions` traz a carta de verdade antes).
 */
function effectOf(view: PlayerView, action: Action): string {
  switch (action.type) {
    case 'PLAY_J':
    case 'PLAY_Q':
    case 'REFLECT':
    case 'CANCEL_REFLECT':
    case 'FUSE_ACES':
      return action.type;
    case 'CAST_EFFECT':
      return `${action.type} ${action.effect} ${action.row ?? ''}`;
    case 'DEVASTATE':
      return `${action.type} ${action.row}`;
    case 'TRAP':
    case 'SACRIFICE':
    case 'SUPER_STEAL': {
      const { attackBuffs, defenseBuffs } = view.opponent;
      const zone = attackBuffs.some((c) => c.id === action.targetId) ? 'J' : defenseBuffs.some((c) => c.id === action.targetId) ? 'Q' : 'K';
      return `${action.type} ${zone}`;
    }
    default:
      return JSON.stringify(action);
  }
}

/** Os `RANKED_KEEP` de maior `score`; empate na ordem da lista. */
const topRanked = <A extends Action>(actions: A[], score: (a: A) => number): A[] =>
  actions
    .map((action) => ({ action, value: score(action) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, RANKED_KEEP)
    .map((x) => x.action);

/** As jogadas que gastam várias cartas ou compram: raras, e no fim da lista de `legalActions`. */
const COMBOS: ReadonlySet<Action['type']> = new Set(['DEVASTATE', 'SUPER_STEAL', 'FUSE_ACES', 'EXTRA_DRAW']);

/**
 * As outras candidatas fora do Equipar, uma por efeito (`effectOf`), numa ordem em que o corte só tira o que já tem um parecido antes. Encerrar o
 * turno vem primeiro: é guardar as especiais, e na lista de `legalActions` é a última (até 2026-12-23 o corte a deixava de fora, e o Difícil
 * gastava o Ás por não saber que podia esperar). Depois, os combos, o melhor Roubo, a melhor Ressurreição e uma jogada de cada tipo; por fim, os
 * outros números de K e os Roubos e Ressurreições seguintes. A coleta do Mausoléu só entra quando é a escolha do greedy, que já compara todas.
 */
function otherPlays(view: PlayerView, legal: Action[]): Action[] {
  const steals = topRanked(legal.filter((a) => a.type === 'STEAL'), (a) => stealValue(view, a));
  // A mesa decide, e a soma das fileiras desempata (a mesma ordem do greedy).
  const resurrections = topRanked(legal.filter((a) => a.type === 'RESURRECT'), (a) => {
    const [board, sum] = resurrectionGain(view, a);
    return board * 1000 + sum;
  });
  // Um efeito só, o que mais vale agora: são até seis por mão, e todos juntos tomariam o lugar das outras jogadas e os rollouts delas.
  const casts = topRanked(legal.filter((a) => a.type === 'CAST_EFFECT'), (a) => effectValue(view, a) - GREEDY.effects[a.effect]);
  const isEnd = (a: Action) => a.type === 'DECLARE_ATTACK' || a.type === 'END_TURN';
  const plays = legal.filter((a) => !isEnd(a) && !COMBOS.has(a.type) && a.type !== 'CAST_EFFECT' && a.type !== 'STEAL' && a.type !== 'RESURRECT' && a.type !== 'RESURRECT_PLUS');
  const moreKings = (a: Action) => a.type === 'PLAY_K' && a.cardIds.length > 1;
  return [
    ...legal.filter(isEnd),
    ...legal.filter((a) => COMBOS.has(a.type)),
    ...casts.slice(0, 1),
    ...steals.slice(0, 1),
    ...resurrections.slice(0, 1),
    ...plays.filter((a) => !moreKings(a)),
    ...plays.filter(moreKings),
    ...steals.slice(1),
    ...resurrections.slice(1),
  ];
}

/**
 * As candidatas em ordem de prioridade: a escolha do greedy primeiro; no Equipar, as outras pela avaliação de mesa
 * que a montagem deixa (maior primeiro, empate na ordem da lista); nas demais fases, uma de cada efeito (`otherPlays`).
 */
function orderCandidates(state: GameState, seat: PlayerId, legal: Action[], seed: string): Action[] {
  const view = viewFor(state, seat);
  const chosen = greedyBot(view, legal, createRng(`${seed}/greedy`));
  // O greedy devolve um elemento da lista, salvo CHOOSE_ORDER e PASS, que ele monta de novo: aí vale a ação equivalente.
  let at = legal.indexOf(chosen);
  if (at < 0) {
    const key = JSON.stringify(chosen);
    at = legal.findIndex((a) => JSON.stringify(a) === key);
  }
  const rest = legal.filter((_, i) => i !== at);
  const head = at < 0 ? [] : [legal[at]];
  if (view.phase.kind !== 'EQUIP') {
    const seen = new Set<string>();
    return [...head, ...otherPlays(view, rest)].filter((a) => {
      const effect = effectOf(view, a);
      return !seen.has(effect) && seen.add(effect);
    });
  }
  const scored = rest
    .filter(isEquip)
    .map((action) => ({ action, value: boardScore(placeEquip(view, action), view.opponent) }));
  const sorted = scored.sort((a, b) => b.value - a.value).map((s) => s.action);
  // No Equipar do começo, as montagens que equipam tudo o que cabe (`mostSpecials`) vêm antes do corte: a avaliação da mesa não conta o K, e sem isso
  // a mesma montagem sem ele tomaria o lugar de outra. Com uma especial só, a melhor de cada papel sai primeiro (regras 21; o Selvagem como J e como Q).
  const full = mostSpecials(sorted);
  const roleOf = (a: Action | undefined) => {
    const [special, ...others] = a?.type === 'EQUIP' ? (a.specials ?? []) : [];
    if (special === undefined || others.length > 0) return undefined;
    return typeof special === 'string' ? view.self.hand.find((c) => c.id === special)?.kind : special.wildAs;
  };
  const tried = new Set([undefined, roleOf(head[0])]);
  const perRole = full.filter((a) => !tried.has(roleOf(a)) && tried.add(roleOf(a)));
  return [...head, ...new Set([...perRole, ...full, ...sorted])];
}

/**
 * O trabalho da busca do Difícil (specs 2026-10-22 e 2026-12-23): as candidatas (ver `orderCandidates`, cortadas em `maxCandidates`), a soma
 * dos valores dos rollouts de cada uma e o índice da escolhida (`winner`). Cada rollout joga num mundo sorteado, com a informação oculta
 * reamostrada (`determinize`), até o horizonte da fase (`options.horizon`). Numa fase sem horizonte, a única candidata é a escolha do greedy,
 * sem rollouts. Separada de `hardSearch` para os testes compararem os totais, e não só a ação escolhida. O gerador cede depois de cada rollout.
 *
 * Os rollouts saem em etapas de mesmo orçamento: depois de cada uma, só a metade melhor segue, e as que sobram ganham mais rollouts. Assim uma
 * jogada ruim custa pouco, e dá para comparar todas em vez das primeiras da lista. Empate, a primeira na ordem das candidatas.
 *
 * Sem trapaça: do `state`, só se lê o que `seat` vê (a visão) e o que `determinize` reamostra.
 * Mundos compartilhados: o rollout `j` de todas as candidatas usa o mesmo mundo e as mesmas sementes dos greedy, e as que seguem têm sempre o
 * mesmo número de rollouts, então a comparação entre elas não depende da sorte do sorteio. Gasta uma única chamada do `rng`, e nenhuma quando há
 * uma só ação legal (a única candidata, sem rollouts).
 */
export function* hardSearchTotals(
  state: GameState,
  seat: PlayerId,
  legal: Action[],
  rng: Rng,
  options: HardOptions = HARD_DEFAULTS,
): Generator<void, { candidates: Action[]; totals: number[]; winner: number }> {
  if (legal.length === 0) throw new Error('hardSearch sem ação legal');
  if (legal.length === 1) return { candidates: legal, totals: [0], winner: 0 };
  const base = `hard-${rng.int(2 ** 31)}`;
  const candidates = orderCandidates(state, seat, legal, base).slice(0, Math.max(1, options.maxCandidates));
  const horizon = options.horizon[state.phase.kind];
  if (horizon === undefined || candidates.length === 1) return { candidates: candidates.slice(0, 1), totals: [0], winner: 0 };
  const totals = candidates.map(() => 0);
  const stages = Math.ceil(Math.log2(candidates.length));
  let alive = candidates.map((_, c) => c);
  let played = 0;
  while (alive.length > 1) {
    const until = played + Math.max(1, Math.floor(options.rollouts / (stages * alive.length)));
    for (; played < until; played += 1) {
      const world = determinize(state, seat, `${base}/mundo/${played}`);
      for (const c of alive) {
        totals[c] += rollout(world, seat, candidates[c], `${base}/jogo/${played}`, horizon);
        yield;
      }
    }
    alive = alive.toSorted((a, b) => totals[b] - totals[a] || a - b).slice(0, Math.ceil(alive.length / 2));
  }
  return { candidates, totals, winner: alive[0] };
}

/**
 * Busca do Difícil: a candidata que vence as etapas (`hardSearchTotals`). O gerador cede depois de cada rollout, para a interface fatiá-la em
 * quadros.
 *
 * Na reação, a demora não pode contar ao jogador se o bot tem um Ás ou um Reflect: quando só resta passar, joga os mesmos rollouts à toa e passa.
 */
export function* hardSearch(
  state: GameState,
  seat: PlayerId,
  legal: Action[],
  rng: Rng,
  options: HardOptions = HARD_DEFAULTS,
): Generator<void, Action> {
  const horizon = options.horizon.REACTION;
  if (state.phase.kind === 'REACTION' && legal.length === 1 && horizon !== undefined) {
    const world = determinize(state, seat, 'so-resta-passar');
    for (let j = 0; j < options.rollouts; j += 1) {
      rollout(world, seat, legal[0], `so-resta-passar/${j}`, horizon);
      yield;
    }
    return legal[0];
  }
  const { candidates, winner } = yield* hardSearchTotals(state, seat, legal, rng, options);
  return candidates[winner];
}

/** A busca inteira de uma vez (o simulador e os testes): a mesma jogada de `hardSearch`, sem a demora à toa da reação sem resposta. */
export const runHard: StateBot = (state, seat, legal, rng) => {
  const search = hardSearchTotals(state, seat, legal, rng);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value.candidates[step.value.winner];
};
