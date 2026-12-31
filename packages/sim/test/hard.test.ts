import { describe, expect, it } from 'vitest';
import { actingPlayers, applyAction, legalActions, makeConfig, viewFor, type Action, type GameState, type PlayerId } from '@coringa/engine';
// Builder de cenários do motor: monta estados reais sem inventar cartas.
import { act, P1, P2, player, setup, type PlayerSetup } from '@coringa/engine/testing';
import { greedyBot } from '../src/bots/greedy.ts';
import { HARD_DEFAULTS, hardSearch, hardSearchTotals, runHard } from '../src/bots/hard.ts';
import { HARD_BOT } from '../src/bots/types.ts';
import { newGame, runGame } from '../src/match.ts';
import { createRng } from '../src/rng.ts';
import { runSeries } from '../src/series.ts';
import { equip, submitted, swapHidden } from './hidden-states.ts';

const config = makeConfig();

const legalOf = (s: GameState, who: PlayerId = P1): Action[] => legalActions(viewFor(s, who));

/** Roda o gerador até o fim: devolve o valor de retorno e quantas vezes ele cedeu. */
function drain<T>(search: Generator<void, T>): { value: T; yields: number } {
  let yields = 0;
  let step = search.next();
  while (!step.done) {
    yields += 1;
    step = search.next();
  }
  return { value: step.value, yields };
}

describe('bot Difícil', () => {
  it('sem trapaça: as candidatas, os totais e a decisão são os mesmos quando só muda a informação oculta', () => {
    const a = equip();
    const b = swapHidden(a);
    // o oponente já confirmou o Equipar: os destinos dele também são informação oculta
    const c = submitted(a, ['ATK', 'DEF', 'DISCARD']);
    const d = swapHidden(submitted(a, ['DEF', 'DEF', 'DEF']));
    const legal = legalOf(a);
    expect(legalOf(b)).toEqual(legal);
    expect(legalOf(c)).toEqual(legal);
    expect(legalOf(d)).toEqual(legal);
    const options = { ...HARD_DEFAULTS, rollouts: 48 };
    const search = (s: GameState, seed: string) => drain(hardSearchTotals(s, P1, legal, createRng(seed), options)).value;
    // a premissa da comparação: as candidatas rendem totais diferentes entre si
    const { candidates, totals } = search(a, 'x');
    expect(candidates).toHaveLength(HARD_DEFAULTS.maxCandidates);
    expect(new Set(totals).size).toBeGreaterThan(1);
    for (const seed of ['x', 'y', 'z', 'w']) {
      expect(search(b, seed)).toEqual(search(a, seed));
      expect(search(d, seed)).toEqual(search(c, seed));
    }
    expect(runHard(b, P1, legal, createRng('x'))).toEqual(runHard(a, P1, legal, createRng('x')));
    expect(runHard(d, P1, legal, createRng('x'))).toEqual(runHard(c, P1, legal, createRng('x')));
  });

  it('a primeira candidata é a escolha do greedy (um elemento da lista), em posições reais de uma partida', () => {
    const positions: Array<{ state: GameState; actor: PlayerId }> = [];
    runGame({
      config,
      seed: 'candidatas',
      bots: [greedyBot, greedyBot],
      maxSteps: 60,
      onStep: (before) => {
        const actor = actingPlayers(before)[0];
        const kind = before.phase.kind;
        if (legalOf(before, actor).length >= 2 && positions.filter((p) => p.state.phase.kind === kind).length < 3) positions.push({ state: before, actor });
      },
    });
    const kinds = new Set(positions.map((p) => p.state.phase.kind));
    for (const kind of ['EQUIP', 'ORDER_CHOICE', 'ATTACK_MAIN'] as const) expect(kinds).toContain(kind);
    for (const { state, actor } of positions) {
      const legal = legalOf(state, actor);
      for (const seed of ['g', 'h']) {
        const { candidates } = drain(hardSearchTotals(state, actor, legal, createRng(seed), { ...HARD_DEFAULTS, rollouts: 1 })).value;
        // a semente do greedy sai da semente-base que a busca sorteia do rng
        const greedy = greedyBot(viewFor(state, actor), legal, createRng(`hard-${createRng(seed).int(2 ** 31)}/greedy`));
        expect(candidates[0]).toEqual(greedy);
        for (const candidate of candidates) expect(legal).toContain(candidate);
      }
    }
  });

  it('numa fase fora de horizon não há busca: a única candidata é a escolha do greedy e o gerador não cede', () => {
    let found: { state: GameState; actor: PlayerId } | null = null;
    runGame({
      config,
      seed: 'candidatas',
      bots: [greedyBot, greedyBot],
      maxSteps: 60,
      onStep: (before) => {
        const actor = actingPlayers(before)[0];
        if (!found && before.phase.kind === 'ORDER_CHOICE') found = { state: before, actor };
      },
    });
    if (!found) throw new Error('a partida de referência não passou pela escolha da ordem');
    const { state, actor } = found as { state: GameState; actor: PlayerId };
    const legal = legalOf(state, actor);
    expect(legal).toHaveLength(2);
    const greedy = greedyBot(viewFor(state, actor), legal, createRng(`hard-${createRng('o').int(2 ** 31)}/greedy`));
    const off = drain(hardSearchTotals(state, actor, legal, createRng('o'), { ...HARD_DEFAULTS, horizon: {} }));
    expect(off.yields).toBe(0);
    expect(off.value).toEqual({ candidates: [greedy], totals: [0], winner: 0 });
    // com a fase no horizonte (o padrão), as duas opções dividem os rollouts por igual
    const on = drain(hardSearchTotals(state, actor, legal, createRng('o'), { ...HARD_DEFAULTS, rollouts: 10 }));
    expect(on.yields).toBe(10);
    expect(on.value.candidates[0]).toEqual(greedy);
    expect(on.value.candidates).toHaveLength(2);
  });

  it('a janela da Ressurreição (ponto 16): fora do horizonte, vale o greedy; com ela no horizonte, os rollouts a atravessam', () => {
    let found: { state: GameState; actor: PlayerId } | null = null;
    for (let i = 0; i < 40 && !found; i += 1) {
      runGame({
        config,
        seed: `janela-${i}`,
        bots: [greedyBot, greedyBot],
        onStep: (before) => {
          const actor = actingPlayers(before)[0];
          if (!found && before.phase.kind === 'RESURRECTION' && legalOf(before, actor).length >= 2) found = { state: before, actor };
        },
      });
    }
    if (!found) throw new Error('nenhuma das partidas passou pela janela da Ressurreição');
    const { state, actor } = found as { state: GameState; actor: PlayerId };
    const legal = legalOf(state, actor);
    expect(HARD_DEFAULTS.horizon.RESURRECTION).toBeUndefined();
    expect(drain(hardSearchTotals(state, actor, legal, createRng('j'), HARD_DEFAULTS)).yields).toBe(0);
    const on = drain(hardSearchTotals(state, actor, legal, createRng('j'), { ...HARD_DEFAULTS, rollouts: 40, horizon: { RESURRECTION: 2 } }));
    expect(on.yields).toBeGreaterThan(0);
    expect(legal).toContainEqual(on.value.candidates[0]);
  });

  it('o horizonte conta rodadas de Ataque: um maior muda os totais, e um enorme termina sem lançar', () => {
    const s = equip();
    const legal = legalOf(s);
    const totalsFor = (equipRounds: number) =>
      drain(hardSearchTotals(s, P1, legal, createRng('h'), { ...HARD_DEFAULTS, rollouts: 32, horizon: { EQUIP: equipRounds } })).value;
    const short = totalsFor(1);
    const long = totalsFor(3);
    expect(long.candidates).toEqual(short.candidates);
    expect(long.totals).not.toEqual(short.totals);
    expect(() => totalsFor(1_000)).not.toThrow();
  });

  it('determinístico para a mesma semente, sem mexer no estado recebido', () => {
    const s = equip();
    const legal = legalOf(s);
    const before = JSON.stringify(s);
    expect(runHard(s, P1, legal, createRng('d'))).toEqual(runHard(s, P1, legal, createRng('d')));
    expect(JSON.stringify(s)).toBe(before);
  });

  it('com uma ação legal, devolve-a sem rollout (o gerador termina sem ceder nem gastar o rng)', () => {
    const s = setup();
    const legal = legalOf(s);
    expect(legal).toEqual([{ type: 'END_TURN' }]);
    const rng = createRng('u');
    expect(hardSearch(s, P1, legal, rng).next()).toEqual({ done: true, value: { type: 'END_TURN' } });
    expect(rng.next()).toBe(createRng('u').next());
  });

  it('sem ação legal, avisa em vez de inventar uma', () => {
    expect(() => runHard(equip(), P1, [], createRng('v'))).toThrow('sem ação legal');
  });

  it('o gerador cede uma vez por rollout, dentro do orçamento, e a cada etapa só a metade melhor segue', () => {
    const s = equip();
    const legal = legalOf(s);
    // 8 montagens × (com ou sem as especiais do começo, regras 19).
    expect(legal).toHaveLength(16);
    const yieldsFor = (maxCandidates: number, rollouts: number): number =>
      drain(hardSearch(s, P1, legal, createRng('c'), { ...HARD_DEFAULTS, maxCandidates, rollouts })).yields;
    // 2 candidatas, uma etapa: 5 rollouts cada.
    expect(yieldsFor(2, 10)).toBe(2 * 5);
    // 8 candidatas, 3 etapas de 16: 8 × 2, 4 × 4, 2 × 8.
    expect(yieldsFor(8, 48)).toBe(48);
    // sem orçamento para todas, cada etapa ainda joga uma vez com cada uma: 8 + 4 + 2.
    expect(yieldsFor(8, 1)).toBe(14);
    expect(yieldsFor(HARD_DEFAULTS.maxCandidates, HARD_DEFAULTS.rollouts)).toBeLessThanOrEqual(HARD_DEFAULTS.rollouts);
  });

  it('sempre devolve uma ação da lista legal (20 partidas curtas, hard × greedy)', () => {
    for (let i = 0; i < 20; i += 1) {
      const hardSeat = i % 2 === 0 ? 'p1' : 'p2';
      const hardRng = createRng(`curta-${i}/hard`);
      const greedyRng = createRng(`curta-${i}/greedy`);
      let s = newGame(config, `curta-${i}`);
      for (let step = 0; step < 30 && s.phase.kind !== 'GAME_OVER'; step += 1) {
        const actor = actingPlayers(s)[0];
        const legal = legalOf(s, actor);
        const action =
          actor === hardSeat
            ? drain(hardSearch(s, actor, legal, hardRng, { ...HARD_DEFAULTS, rollouts: 8 })).value
            : greedyBot(viewFor(s, actor), legal, greedyRng);
        expect(legal).toContainEqual(action);
        const result = applyAction(s, actor, action);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        s = result.state;
      }
    }
  });

  it('o simulador joga com o Difícil num assento (HARD_BOT) e repete a mesma partida', () => {
    const play = () => runGame({ config, seed: 'sim-hard', bots: [HARD_BOT, greedyBot], maxSteps: 16, record: true });
    const first = play();
    expect(first.steps).toBe(16);
    expect(play().replay).toEqual(first.replay);
  });

  it('runSeries aceita o Difícil no lugar do nome do bot e a partida termina', () => {
    const [record] = runSeries(config, ['greedy', HARD_BOT], 1, 'serie-hard');
    expect(record.result).not.toBeNull();
  });
});

describe('o Difícil no Equipar do começo', () => {
  it('com uma de cada tipo (regras 25), só compara montagens que equipam as três: o K, que a avaliação da mesa não conta, não fica de fora', () => {
    const s = setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand: ['J', 'Q', 'K', 'K'], pending: [9, 8, 7, 6] }, p2: { pending: [3] } });
    const legal = legalActions(viewFor(s, P1));
    const { candidates } = drain(hardSearchTotals(s, P1, legal, createRng('uma'), { ...HARD_DEFAULTS, rollouts: 1 })).value;
    expect(candidates.length).toBeGreaterThan(1);
    expect(candidates.map((a) => (a.type === 'EQUIP' ? (a.specials ?? []).length : 0))).toEqual(candidates.map(() => 3));
  });

  it('com o Selvagem sozinho na mão (regras 26), compara os dois papéis, sempre equipado', () => {
    const s = setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand: ['W'], pending: [9, 8, 7] }, p2: { pending: [3] } });
    const legal = legalActions(viewFor(s, P1));
    const { candidates } = drain(hardSearchTotals(s, P1, legal, createRng('uma'), { ...HARD_DEFAULTS, rollouts: 1 })).value;
    const roles = candidates.map((a) => (a.type === 'EQUIP' && typeof a.specials?.[0] === 'object' ? a.specials[0].wildAs : null));
    expect(new Set(roles)).toEqual(new Set(['J', 'Q']));
  });

  it('com uma só ao todo (regras 21, as salas de antes), compara uma montagem de cada tipo de especial, e não só as do J', () => {
    const config = { openingOnePerKind: undefined, openingSingleSpecial: true };
    const s = setup({ config, round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { hand: ['J', 'Q', 'K'], pending: [9, 8, 7, 6] }, p2: { pending: [3] } });
    const legal = legalActions(viewFor(s, P1));
    const { candidates } = drain(hardSearchTotals(s, P1, legal, createRng('uma'), { ...HARD_DEFAULTS, rollouts: 1 })).value;
    const kinds = candidates.map((a) => (a.type === 'EQUIP' && a.specials ? s.players[0].hand.find((c) => c.id === a.specials![0])!.kind : null));
    expect(new Set(kinds)).toEqual(new Set(['J', 'Q', 'K', ...(kinds.includes(null) ? [null] : [])]));
  });
});

describe('o Difícil e o Roubo S+', () => {
  it('numa mesa com Roubo S+ legal, devolve uma ação da lista', () => {
    const s = setup({ p1: { hand: ['A', 'A'], attack: [10, 10] }, p2: { attack: [7], attackBuffs: ['J', 'J', 'J', 'J'] } });
    const legal = legalActions(viewFor(s, P1));
    expect(legal.some((a) => a.type === 'SUPER_STEAL')).toBe(true);
    expect(legal).toContainEqual(runHard(s, P1, legal, createRng('s+')));
  });
});

/** As jogadas do Difícil em `n` sementes, pelo que cada uma faz (`name`). */
const choices = (s: GameState, n: number): Set<string> => {
  const legal = legalActions(viewFor(s, P1));
  return new Set(Array.from({ length: n }, (_, i) => name(s, runHard(s, P1, legal, createRng(`escolha-${i}`)))));
};

/** O tipo da jogada e, com alvo nos Bônus de Defesa do oponente, `Q`. */
const name = (s: GameState, a: Action): string => ('targetId' in a && player(s, P2).defenseBuffs.some((c) => c.id === a.targetId) ? `${a.type} Q` : a.type);

describe('o Difícil contra a Fortaleza (o autor, 2026-12-23: quebrar a Q só quando compensa)', () => {
  const rules = { hp: 500, rowLimit: 8, resurrectSameTurn: true };
  const fortress = { attack: [9, 8, 6], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } satisfies PlayerSetup;

  it('quebra 1 Q quando isso ganha a partida, mesmo com o Sacrifício no fim da lista de jogadas', () => {
    // ATK 50 × 4 = 200 contra 42 × 5 = 210: o ataque não passa. Sem uma Q, a Defesa cai a 168, e os 32 de dano matam (vida 30).
    const s = setup({
      config: rules,
      p1: { hp: 200, hand: ['Q', 'K', 'K', 'K'], attack: [10, 10, 9, 9, 8, 4], defense: [10, 10, 9, 9, 8], attackBuffs: ['J', 'J', 'J'] },
      p2: { ...fortress, hp: 30, defense: [7, 7, 7, 6, 6, 5, 4] },
    });
    expect(choices(s, 8)).toEqual(new Set(['SACRIFICE Q']));
  });

  it('responde com o Reflect ao ataque de quem está na Fortaleza: ele quebra as 4 Q de uma vez', () => {
    // O greedy passa: o golpe não mata, e o que volta (24 − 40) é 0. Quem vê as 4 Q caírem é a busca na reação.
    const before = setup({
      config: rules,
      p1: { hp: 300, hand: ['K', 'J', 'Q'], attack: [10, 9, 8, 8, 7, 7], defense: [6, 5, 4], attackBuffs: ['J', 'J'] },
      p2: { ...fortress, hp: 250, attack: [9, 8, 7], defense: [10, 9, 8, 7, 6] },
      initiative: P2,
      turnOrder: [P2, P1],
    });
    const s = act(before, P2, { type: 'DECLARE_ATTACK' }).state;
    expect(greedyBot(viewFor(s, P1), legalOf(s), createRng('g')).type).toBe('PASS');
    expect(choices(s, 8)).toEqual(new Set(['REFLECT']));
  });

  it('não gasta o Ás numa Q quando a Defesa segue de pé e o Ás vale mais em outra jogada', () => {
    // ATK 105 contra 200: sem uma Q, a Defesa ainda é 160. O Roubo leva até 50 de vida, ou o Ás espera.
    const s = setup({
      config: rules,
      p1: { hp: 220, hand: ['A'], attack: [9, 8, 7, 6, 5], defense: [6, 5, 4], attackBuffs: ['J', 'J'] },
      p2: { ...fortress, hp: 420, defense: [10, 9, 8, 7, 6], attackBuffs: ['J'] },
    });
    expect(choices(s, 8)).not.toContain('TRAP Q');
  });
});

describe('as candidatas do Difícil no Ataque', () => {
  it('traz uma de cada efeito, sem repetir alvos equivalentes, com atacar já em segundo', () => {
    const s = setup({
      config: { rowLimit: 8 },
      p1: { hand: ['Q', 'A', 'A', 'W'], attack: [9, 8] },
      p2: { attack: [7, 7, 3], defense: [10, 9, 4], attackBuffs: ['J', 'J'], defenseBuffs: ['Q', 'Q', 'Q'], guard: 2 },
    });
    const legal = legalOf(s);
    const { candidates } = drain(hardSearchTotals(s, P1, legal, createRng('efeitos'), { ...HARD_DEFAULTS, rollouts: 1, maxCandidates: 99 })).value;
    for (const type of new Set(legal.map((a) => a.type))) expect(candidates.map((a) => a.type), type).toContain(type);
    expect(candidates.slice(0, 2).map((a) => a.type)).toContain('DECLARE_ATTACK');
    const them = player(s, P2);
    const zone = (id: string) => (them.attackBuffs.some((c) => c.id === id) ? 'J' : them.defenseBuffs.some((c) => c.id === id) ? 'Q' : 'K');
    const traps = candidates.flatMap((a) => (a.type === 'TRAP' ? [zone(a.targetId)] : []));
    expect(traps.toSorted()).toEqual(['J', 'K', 'Q']);
    // São dezenas de Roubos: só os melhores entram.
    expect(legal.filter((a) => a.type === 'STEAL').length).toBeGreaterThan(8);
    expect(candidates.filter((a) => a.type === 'STEAL')).toHaveLength(3);
  });

  it('com a mão que faz quase tudo (K, A, J e Q) e uma Compra extra, nenhum tipo de jogada fica fora do corte, nem a Devastação das duas fileiras', () => {
    // Sem os efeitos (regras 28): com o par na mão, o que mais rende entra no lugar da última jogada desta lista, o Sacrifício.
    const s = setup({
      config: { rowLimit: 8, effects: undefined },
      p1: { hand: ['K', 'A', 'J', 'Q'], attack: [9, 9, 9] },
      p2: { attack: [7, 7, 3], defense: [10, 9, 4], attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q'], guard: 1 },
      initiative: P2,
      turnOrder: [P1, P2],
    });
    player(s, P1).extraDraws = [{ row: 'ATK', value: 9 }];
    const legal = legalOf(s);
    const { candidates } = drain(hardSearchTotals(s, P1, legal, createRng('cheia'), { ...HARD_DEFAULTS, rollouts: 1 })).value;
    expect(new Set(candidates.map((a) => a.type))).toEqual(new Set(legal.map((a) => a.type)));
    expect(candidates.flatMap((a) => (a.type === 'DEVASTATE' ? [a.row] : [])).toSorted()).toEqual(['ATK', 'DEF']);
  });
});

describe('a demora do Difícil na reação', () => {
  /** P2 ataca, e P1 (o Difícil) responde com `hand`. */
  const attacked = (hand: PlayerSetup['hand']): GameState =>
    act(setup({ p1: { hand, defense: [5, 6] }, p2: { attack: [9, 8], attackBuffs: ['J'] }, initiative: P2, turnOrder: [P2, P1] }), P2, { type: 'DECLARE_ATTACK' }).state;

  it('é a mesma com e sem resposta na mão: quem só pode passar gasta os mesmos rollouts, e o jogador não descobre o Ás pelo tempo', () => {
    const count = (s: GameState) => drain(hardSearch(s, P1, legalOf(s), createRng('t')));
    const [none, ace] = [attacked(['K']), attacked(['A'])];
    expect(legalOf(none)).toEqual([{ type: 'PASS' }]);
    expect(count(none).value).toEqual({ type: 'PASS' });
    // Passar ou Armadilha no J: duas candidatas, o orçamento inteiro.
    expect(count(ace).yields).toBe(HARD_DEFAULTS.rollouts);
    expect(count(none).yields).toBe(HARD_DEFAULTS.rollouts);
  });
});
