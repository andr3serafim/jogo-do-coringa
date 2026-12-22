import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/legal-actions.ts';
import { noPlayReason } from '../src/no-play.ts';
import type { Action, GameState, PlayerId, Replay, RowName } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, player, setup, steps, values, type PlayerSetup, type Setup } from './helpers.ts';
import { runReplay } from './replay.ts';

/** A revelação do Equipar da rodada `round`: os dois confirmam, cada numérica pendente no Ataque. */
function reveal(spec: Setup & { p1?: PlayerSetup; p2?: PlayerSetup }, round = 2): { state: GameState; events: ReturnType<typeof act>['events'] } {
  const s = setup({ phase: { kind: 'EQUIP' }, round, roundKind: 'EQUIP', ...spec });
  const equip = (id: PlayerId): Action => ({ type: 'EQUIP', destinations: player(s, id).pending.map(() => 'ATK' as const) });
  return steps(s, [
    [P1, equip(P1)],
    [P2, equip(P2)],
  ]);
}

const resurrectFirst = (s: GameState, row: RowName, nth = 0): Action => ({
  type: 'RESURRECT',
  cardId: s.graveyard.filter((c) => c.kind === 'NUM')[nth].id,
  row,
});

describe('Ressurreição usada no mesmo turno', () => {
  it('uma coleta bloqueia quem coletou até terminar a terceira rodada seguinte, sem barrar o oponente', () => {
    const s = setup({ config: { resurrectSameTurn: true }, p1: { defense: [7, 7, 7, 7] }, graveyard: [5, 6] });
    player(s, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: 3 }];
    const collected = act(s, P1, resurrectFirst(s, 'DEF'));
    expect(viewFor(collected.state, P2).opponent.collectionBlockedThroughRound).toBe(6);
    expect(viewFor(collected.state, P2).self.collectionBlockedThroughRound).toBeUndefined();
    for (const round of [3, 4, 5, 6, 7]) {
      const atRound = structuredClone(collected.state);
      atRound.round = round;
      player(atRound, P1).resurrections = [{ row: 'DEF', value: 7, formedAtRound: round }];
      const options = legalActions(viewFor(atRound, P1)).filter((action) => action.type === 'RESURRECT');
      expect(options.length > 0).toBe(round === 7);
      if (round < 7) expect(actErr(atRound, P1, resurrectFirst(atRound, 'DEF'))).toBe('NO_RESURRECTION');
    }
  });

  it('uma coleta encerra as outras oportunidades de quem coletou, e o oponente ainda decide a dele', () => {
    const r = reveal({
      config: { resurrectSameTurn: true },
      p1: { attack: [7, 7, 7], pending: [7], defense: [9, 9, 9] },
      p2: { attack: [8, 8, 8], pending: [8] },
      graveyard: [9, 5],
    });
    const collected = act(r.state, P1, resurrectFirst(r.state, 'DEF'));
    expect(collected.state.phase).toEqual({ kind: 'RESURRECTION', player: P2, next: null });
    expect(player(collected.state, P1).resurrections).toEqual([]);
    expect(player(collected.state, P2).resurrections).toHaveLength(1);
    expect(player(collected.state, P1).quads).toContainEqual({ row: 'DEF', value: 9 });
  });
  it.each(['PASS', 'TIMEOUT'] as const)('perde a oportunidade com %s e conserva o bônus da quadra', (type) => {
    const r = reveal({ config: { resurrectSameTurn: true }, p1: { attack: [7, 7, 7], pending: [7] }, graveyard: [5] });
    const passed = act(r.state, type === 'TIMEOUT' ? 'system' : P1, { type });
    expect(player(passed.state, P1).resurrections).toEqual([]);
    expect(player(passed.state, P1).quads).toEqual([{ row: 'ATK', value: 7 }]);
  });

  it('cemitério vazio na concessão perde a chance mesmo com a quadra ainda na mesa', () => {
    const r = reveal({ config: { resurrectSameTurn: true }, p1: { attack: [7, 7, 7], pending: [7] } });
    expect(player(r.state, P1).resurrections).toEqual([]);
    expect(player(r.state, P1).quads).toEqual([{ row: 'ATK', value: 7 }]);
  });

  it('timeout encerra a chance do primeiro mesmo quando o segundo ainda está na janela', () => {
    const r = reveal({
      config: { resurrectSameTurn: true },
      p1: { attack: [7, 7, 7], pending: [7] },
      p2: { attack: [8, 8, 8], pending: [8] },
      graveyard: [5],
    });
    const timedOut = act(r.state, 'system', { type: 'TIMEOUT' });
    expect(timedOut.state.phase).toEqual({ kind: 'RESURRECTION', player: P2, next: null });
    expect(player(timedOut.state, P1).resurrections).toEqual([]);
    expect(player(timedOut.state, P2).resurrections).toHaveLength(1);
  });

  it('usar o Roubo para formar quadra concede coleta apenas até o fim do próprio turno', () => {
    const s = setup({ config: { resurrectSameTurn: true }, p1: { defense: [7, 7, 7], hand: ['A'] }, p2: { attack: [7] }, graveyard: [5] });
    const stolen = act(s, P1, {
      type: 'STEAL', cardId: player(s, P1).hand[0].id, targetId: player(s, P2).attackRow[0].id, row: 'DEF',
    });
    expect(legalActions(viewFor(stolen.state, P1)).some((action) => action.type === 'RESURRECT')).toBe(true);
    const ended = act(stolen.state, P1, { type: 'END_TURN' });
    expect(player(ended.state, P1).resurrections).toEqual([]);
    expect(player(ended.state, P1).quads).toEqual([{ row: 'DEF', value: 7 }]);
  });

  it('conserva a chance concedida quando a fileira fica temporariamente protegida no mesmo turno', () => {
    let s = setup({
      config: { resurrectSameTurn: true, rowLimit: 5 },
      p1: { attack: [6, 6, 6, 6, 6], defense: [7, 7, 7], hand: ['A', 'A', 'A'] },
      p2: { attack: [7, 7, 4] },
      graveyard: [5],
    });
    for (let i = 0; i < 3; i += 1) {
      s = act(s, P1, {
        type: 'STEAL', cardId: player(s, P1).hand[0].id, targetId: player(s, P2).attackRow[0].id, row: 'DEF',
      }).state;
    }
    expect(legalActions(viewFor(s, P1)).some((action) => action.type === 'RESURRECT')).toBe(true);
    expect(player(s, P1).resurrections).toHaveLength(1);
  });

  it('a visão de fim de partida encerra a oportunidade mesmo se o ataque letal pulou endTurn', () => {
    const s = setup({
      config: { resurrectSameTurn: true },
      p1: { attack: [10], defense: [7, 7, 7], hand: ['A'] },
      p2: { hp: 1, attack: [7] },
      graveyard: [5],
    });
    const stolen = act(s, P1, {
      type: 'STEAL', cardId: player(s, P1).hand[0].id, targetId: player(s, P2).attackRow[0].id, row: 'DEF',
    });
    const attack = act(stolen.state, P1, { type: 'DECLARE_ATTACK' });
    const ended = act(attack.state, P2, { type: 'PASS' });
    expect(ended.state.phase.kind).toBe('GAME_OVER');
    expect(viewFor(ended.state, P1).self.resurrectionCount).toBe(0);
  });
});

describe('a janela da Ressurreição (ponto 16)', () => {
  it('a revelação forma a quadra de P1: a janela dele abre antes da rodada seguinte, e passar guarda a Ressurreição', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7] }, graveyard: [5] });
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(r.state.round).toBe(2);
    expect(r.events.some((e) => e.type === 'RoundStarted')).toBe(false);
    expect(legalActions(viewFor(r.state, P1))[0]).toEqual({ type: 'PASS' });
    const passed = act(r.state, P1, { type: 'PASS' });
    expect(passed.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
    expect(passed.state.round).toBe(3);
    expect(viewFor(passed.state, P1).self.resurrections).toEqual([{ row: 'ATK', value: 7, formedAtRound: 2 }]);
  });

  it('a Ressurreição na janela põe a carta e, sem outra, a rodada segue', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7] }, graveyard: [5] });
    const done = act(r.state, P1, resurrectFirst(r.state, 'DEF'));
    expect(values(player(done.state, P1).defenseRow)).toEqual([5]);
    expect(done.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
  });

  it('sem numérica no cemitério, a revelação vai direto à rodada seguinte, sem janela', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7] }, graveyard: ['K'] });
    expect(r.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
  });

  it('os dois formam quadra: decide primeiro quem tem a iniciativa, depois o outro', () => {
    const r = reveal({ initiative: P2, p1: { attack: [7, 7, 7], pending: [7] }, p2: { attack: [8, 8, 8], pending: [8] }, graveyard: [5, 6] });
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P2, next: P1 });
    expect(legalActions(viewFor(r.state, P1))).toEqual([]);
    const passed = act(r.state, P2, { type: 'PASS' });
    expect(passed.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
  });

  it('a jogada do primeiro tira a única numérica do cemitério: o segundo não ganha a vez', () => {
    const r = reveal({ initiative: P2, p1: { attack: [7, 7, 7], pending: [7] }, p2: { attack: [8, 8, 8], pending: [8] }, graveyard: [5] });
    const done = act(r.state, P2, resurrectFirst(r.state, 'DEF'));
    expect(done.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P2 });
  });

  it('o segundo decide vendo a jogada do primeiro: a carta que a troca dele tirou pode voltar pelo outro', () => {
    const r = reveal({
      initiative: P2,
      p1: { attack: [7, 7, 7], pending: [7] },
      p2: { attack: [8, 8, 8, 2, 3, 4], defense: [2, 3, 4, 5, 6, 9, 10], pending: [8] },
      graveyard: [5],
    });
    const leaving = player(r.state, P2).defenseRow[6];
    const first = act(r.state, P2, resurrectFirst(r.state, 'DEF'));
    expect(first.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(first.state.graveyard.map((c) => c.id)).toEqual([leaving.id]);
    const second = act(first.state, P1, { type: 'RESURRECT', cardId: leaving.id, row: 'DEF' });
    expect(player(second.state, P1).defenseRow.map((c) => c.id)).toEqual([leaving.id]);
  });

  it('em cadeia: a ressuscitada forma outra quadra e o jogador segue na janela até não ter mais jogada', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7], defense: [9, 9, 9] }, graveyard: [9, 5] });
    const chained = act(r.state, P1, resurrectFirst(r.state, 'DEF'));
    expect(chained.events).toContainEqual({ type: 'QuadFormed', player: P1, quad: { row: 'DEF', value: 9 } });
    expect(chained.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    const last = act(chained.state, P1, resurrectFirst(chained.state, 'ATK'));
    expect(last.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
  });

  it('o tempo esgotado passa só quem decide agora; o segundo da fila ainda decide', () => {
    const r = reveal({ initiative: P2, p1: { attack: [7, 7, 7], pending: [7] }, p2: { attack: [8, 8, 8], pending: [8] }, graveyard: [5] });
    const timedOut = act(r.state, 'system', { type: 'TIMEOUT' });
    expect(timedOut.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    expect(viewFor(timedOut.state, P2).self.resurrections).toHaveLength(1);
    expect(act(timedOut.state, 'system', { type: 'TIMEOUT' }).state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P2 });
  });

  it('depois do 1º Equipar, a janela leva ao 2º Equipar', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7] }, graveyard: [5] }, 1);
    expect(r.state.phase).toEqual({ kind: 'RESURRECTION', player: P1, next: null });
    const passed = act(r.state, P1, { type: 'PASS' });
    expect(passed.state.phase).toEqual({ kind: 'EQUIP' });
    expect(passed.state.round).toBe(2);
  });

  it('na janela as especiais esperam (no começo, o Equipar já fechou: regras 21), e só quem decide joga', () => {
    const r = reveal({ p1: { attack: [7, 7, 7], pending: [7], hand: ['J'] }, graveyard: [5] });
    const j = player(r.state, P1).hand[0];
    expect(actErr(r.state, P1, { type: 'PLAY_J', cardId: j.id })).toBe('WRONG_PHASE');
    expect(actErr(r.state, P2, { type: 'PASS' })).toBe('NOT_YOUR_TURN');
    expect(actErr(r.state, P2, resurrectFirst(r.state, 'DEF'))).toBe('NOT_YOUR_TURN');
    expect(noPlayReason(viewFor(r.state, P1), j)).toBe('OPENING_DONE');
  });

  it('sem resurrectOnQuad, a mesma revelação vai direto à rodada seguinte', () => {
    const r = reveal({ config: { resurrectOnQuad: undefined }, p1: { attack: [7, 7, 7], pending: [7] }, graveyard: [5] });
    expect(r.state.phase).toEqual({ kind: 'ORDER_CHOICE', player: P1 });
  });

  // Os 200 primeiros passos da fixture `exodia-devastacao` do E2E gravada na regra 6, sem a chave (copiados para cá em 2026-11-24: a
  // partida inteira diverge na regra 7, no passo 272, e a fixture do E2E foi regravada). Têm as quadras na revelação e 5 Ressurreições.
  // Sem a chave `keepAttackOnEmptyDefense`, a regra 8 não vale nela (a carta do Ataque sai contra a Defesa vazia, como antes).
  it('o replay guardado sem a chave (com quadras na revelação) reproduz, com as Ressurreições dele', () => {
    const replay = JSON.parse(readFileSync(new URL('./fixtures/legacy-no-resurrect-key.json', import.meta.url), 'utf8')) as Replay;
    expect(replay.config.resurrectOnQuad).toBeUndefined();
    const { events } = runReplay(replay);
    expect(events.filter((event) => event.type === 'Resurrected')).toHaveLength(5);
  });
});
