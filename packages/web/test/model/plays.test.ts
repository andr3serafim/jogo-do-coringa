import { isDeepStrictEqual } from 'node:util';
import { applyAction, legalActions, type PlayerView, type SpecialCard } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { blockedRole, isLegal, legalFor, liveHandIds, roleKey, tablePlays, type TablePlays } from '../../src/model/plays.ts';
import { scenarioAt, seededSteps, viewAt, type ViewSpec } from '../fixtures.ts';

function setup(spec: ViewSpec) {
  const { state, view } = scenarioAt(spec);
  const legal = legalFor(view);
  return { state, view, legal, plays: tablePlays(view, legal) };
}

const labels = (plays: TablePlays, cardId: string): string[] => (plays.byCard.get(cardId) ?? []).map((p) => p.label);

/** A carta da mão que está na posição `index` entre as de `kind`. */
function handCard(view: PlayerView, kind: SpecialCard['kind'], index = 0): SpecialCard {
  return view.self.hand.filter((c) => c.kind === kind)[index]!;
}

describe('tablePlays: jogadas por carta', () => {
  it('J dá "Bônus de ataque"; o Selvagem dá um papel por entrada', () => {
    const { view, plays } = setup({ self: { hand: ['J', 'WILD'] } });
    expect(labels(plays, handCard(view, 'J').id)).toEqual(['Bônus de ataque']);
    expect(labels(plays, handCard(view, 'WILD').id)).toEqual(['como J: Bônus de ataque', 'como Q: Bônus de defesa']);
  });

  it('com alvo, o Selvagem também dá "como A: Armadilha" e o J, Sacrifício', () => {
    const { view, plays } = setup({ self: { hand: ['J', 'WILD'] }, opponent: { attackBuffs: ['J'], guard: ['K'] } });
    expect(labels(plays, handCard(view, 'J').id)).toEqual(['Bônus de ataque', 'Sacrifício']);
    expect(labels(plays, handCard(view, 'WILD').id)).toEqual([
      'como J: Bônus de ataque',
      'como Q: Bônus de defesa',
      'como A: Armadilha',
      'como J: Sacrifício',
    ]);
  });

  it('Sacrifício de Q com Selvagem mira só as Q do oponente', () => {
    const { view, plays } = setup({ self: { hand: ['WILD'] }, opponent: { defenseBuffs: ['Q'] } });
    const sacrifice = plays.byCard.get(handCard(view, 'WILD').id)!.find((p) => p.key === 'SACRIFICE:Q')!;
    expect(sacrifice.label).toBe('como Q: Sacrifício');
    expect(sacrifice.targets).toEqual([
      { id: view.opponent.defenseBuffs[0]!.id, zone: 'defenseBuffs', label: expect.stringMatching(/^Q. \(Bônus de defesa\)$/) },
    ]);
  });

  it('as jogadas sem alvo têm `targets` nulo; Armadilha lista J, Q e K do oponente', () => {
    const { view, plays } = setup({
      self: { hand: ['J', 'A'] },
      opponent: { attackBuffs: ['J'], defenseBuffs: ['Q'], guard: ['K'] },
    });
    const buff = plays.byCard.get(handCard(view, 'J').id)!.find((p) => p.key === 'PLAY_J')!;
    expect(buff.targets).toBeNull();
    const trap = plays.byCard.get(handCard(view, 'A').id)!.find((p) => p.key === 'TRAP')!;
    expect(trap.targets!.map((t) => t.zone)).toEqual(['attackBuffs', 'defenseBuffs', 'guard']);
    expect(trap.targets!.map((t) => t.id)).toEqual([
      view.opponent.attackBuffs[0]!.id,
      view.opponent.defenseBuffs[0]!.id,
      view.opponent.guard[0]!.id,
    ]);
  });

  it('Armadilha com 2 A: a segunda (não canônica) também é legal e o `make` usa a carta tocada', () => {
    const { state, view, legal, plays } = setup({ self: { hand: ['A', 'A'] }, opponent: { guard: ['K'] } });
    const [first, second] = [handCard(view, 'A', 0), handCard(view, 'A', 1)];
    const targetId = view.opponent.guard[0]!.id;
    expect(legal.some((a) => a.type === 'TRAP' && a.cardId === second!.id)).toBe(false);
    const trap = plays.byCard.get(second!.id)!.find((p) => p.key === 'TRAP')!;
    const action = trap.make(targetId);
    expect(action).toEqual({ type: 'TRAP', cardId: second!.id, targetId });
    expect(isLegal(action, legal, view)).toBe(true);
    expect(applyAction(state, view.me, action).ok).toBe(true);
    expect(plays.byCard.get(first!.id)!.find((p) => p.key === 'TRAP')!.make(targetId)).toMatchObject({ cardId: first!.id });
  });

  it('2 K na mão: "Pôr 1 K" e "Pôr 2 K", com o tocado primeiro', () => {
    const { state, view, plays } = setup({ self: { hand: ['K', 'K'] } });
    const [k1, k2] = [handCard(view, 'K', 0), handCard(view, 'K', 1)];
    expect(labels(plays, k2!.id)).toEqual(['Pôr 1 K', 'Pôr 2 K']);
    const made = plays.byCard.get(k2!.id)!.map((p) => p.make());
    expect(made).toEqual([
      { type: 'PLAY_K', cardIds: [k2!.id] },
      { type: 'PLAY_K', cardIds: [k2!.id, k1!.id] },
    ]);
    for (const action of made) expect(applyAction(state, view.me, action).ok).toBe(true);
  });

  it('um K só: "Pôr na Guarda"', () => {
    const { view, plays } = setup({ self: { hand: ['K'] } });
    expect(labels(plays, handCard(view, 'K').id)).toEqual(['Pôr na Guarda']);
  });

  it('o Selvagem nunca vai para a Guarda', () => {
    const { view, plays } = setup({ self: { hand: ['K', 'WILD'] } });
    for (const p of plays.byCard.get(handCard(view, 'WILD').id)!) expect(p.make().type).not.toBe('PLAY_K');
  });

  it('limite de J atingido: o J só aparece em Sacrifício', () => {
    const { view, plays } = setup({
      self: { hand: ['J'], attackBuffs: ['J', 'J', 'J', 'J'] },
      opponent: { attackBuffs: ['J'] },
    });
    expect(labels(plays, handCard(view, 'J').id)).toEqual(['Sacrifício']);
  });

  it('Defesa Absoluta do oponente: sem Armadilha nem Sacrifício', () => {
    const { view, plays } = setup({
      self: { hand: ['A', 'J'] },
      opponent: { attackBuffs: ['J'], absoluteDefense: true },
    });
    expect(plays.byCard.has(handCard(view, 'A').id)).toBe(false);
    expect(labels(plays, handCard(view, 'J').id)).toEqual(['Bônus de ataque']);
  });

  it('o alvo inválido ou a falta dele recusa o `make`', () => {
    const { view, plays } = setup({ self: { hand: ['A'] }, opponent: { guard: ['K'] } });
    const trap = plays.byCard.get(handCard(view, 'A').id)![0]!;
    expect(() => trap.make()).toThrow(/alvo/);
    expect(() => trap.make('nao-existe')).toThrow(/alvo/);
  });
});

describe('tablePlays: o Roubo (E3)', () => {
  it('o A tem uma jogada por destino, e cada uma mira todas as numéricas do oponente (as de mesmo valor também)', () => {
    const { view, legal, plays } = setup({ self: { hand: ['A'] }, opponent: { attackRow: [9, 9], defenseRow: [5] } });
    const steals = plays.byCard.get(handCard(view, 'A').id)!.filter((p) => p.key.startsWith('STEAL'));
    expect(steals.map((p) => [p.key, p.label])).toEqual([
      ['STEAL:ATK', 'Roubar para o seu Ataque'],
      ['STEAL:DEF', 'Roubar para a sua Defesa'],
    ]);
    const ids = [...view.opponent.attackRow, ...view.opponent.defenseRow].map((c) => c.id);
    for (const steal of steals) {
      expect(steal.targets!.map((t) => t.id)).toEqual(ids);
      expect(steal.targets!.map((t) => t.zone)).toEqual(['attackRow', 'attackRow', 'defenseRow']);
    }
    // O segundo 9 não é o alvo canônico do motor, mas a mesa o aceita pelo papel (fileira e valor).
    const second = steals[1]!.make(ids[1]);
    expect(second).toEqual({ type: 'STEAL', cardId: handCard(view, 'A').id, targetId: ids[1], row: 'DEF' });
    expect(isLegal(second, legal, view)).toBe(true);
  });

  it('o Selvagem rouba como A quando não há A na mão; sem numérica do oponente, nada de Roubo', () => {
    const { view, plays } = setup({ self: { hand: ['WILD'] }, opponent: { attackRow: [4] } });
    const labelsOf = labels(plays, handCard(view, 'WILD').id);
    expect(labelsOf).toContain('como A: Roubar para o seu Ataque');
    expect(labelsOf).toContain('como A: Roubar para a sua Defesa');
    const empty = setup({ self: { hand: ['A'] }, opponent: { guard: ['K'] } });
    expect(labels(empty.plays, handCard(empty.view, 'A').id).some((l) => l.includes('Roubar'))).toBe(false);
  });

  it('o alvo do Roubo não vira outra carta: o roleKey troca o id só pela fileira e pelo valor da carta do oponente', () => {
    const { view } = setup({ self: { hand: ['A'] }, opponent: { attackRow: [9, 9], defenseRow: [9] } });
    const [a, b] = view.opponent.attackRow;
    const d = view.opponent.defenseRow[0]!;
    const steal = (targetId: string) => ({ type: 'STEAL' as const, cardId: handCard(view, 'A').id, targetId, row: 'ATK' as const });
    expect(roleKey(steal(a!.id), view)).toBe(roleKey(steal(b!.id), view));
    expect(roleKey(steal(a!.id), view)).not.toBe(roleKey(steal(d.id), view));
  });
});

describe('tablePlays: combinações', () => {
  it('Reflect com J, Q, K e Selvagem na mão usa o J e a Q reais', () => {
    const { state, view, plays } = setup({ phase: 'ATTACK', self: { hand: ['WILD', 'K', 'Q', 'J'] } });
    expect(plays.reflect).toEqual({
      type: 'REFLECT',
      kId: handCard(view, 'K').id,
      jId: handCard(view, 'J').id,
      qId: handCard(view, 'Q').id,
    });
    expect(applyAction(state, view.me, plays.reflect!).ok).toBe(true);
  });

  it('sem J real, o Reflect usa o Selvagem no lugar do J', () => {
    const { state, view, plays } = setup({ phase: 'ATTACK', self: { hand: ['K', 'Q', 'WILD'] } });
    expect(plays.reflect).toEqual({
      type: 'REFLECT',
      kId: handCard(view, 'K').id,
      jId: handCard(view, 'WILD').id,
      qId: handCard(view, 'Q').id,
    });
    expect(applyAction(state, view.me, plays.reflect!).ok).toBe(true);
  });

  it('só K e dois Selvagens: o Reflect usa os dois, em ids distintos', () => {
    const { state, view, plays } = setup({ phase: 'ATTACK', self: { hand: ['K', 'WILD', 'WILD'] } });
    const action = plays.reflect as Extract<PlayerAction, { type: 'REFLECT' }>;
    expect(action.jId).not.toBe(action.qId);
    expect(applyAction(state, view.me, action).ok).toBe(true);
  });

  it('sem K, ou fora da janela de um ataque, não há Reflect (F2)', () => {
    expect(setup({ phase: 'ATTACK', self: { hand: ['J', 'Q'] } }).plays.reflect).toBeNull();
    expect(setup({ self: { hand: ['K', 'J', 'Q'] } }).plays.reflect).toBeNull();
  });

  it('Anular o Reflect (janela de reação) prefere cartas reais', () => {
    const { state, view, plays } = setup({
      phase: 'REFLECT_PLAYED',
      self: { hand: ['WILD', 'K', 'Q', 'J'] },
      opponent: { reflect: true },
    });
    expect(plays.cancelReflect).toMatchObject({
      type: 'CANCEL_REFLECT',
      jId: handCard(view, 'J').id,
      qId: handCard(view, 'Q').id,
    });
    expect(plays.reflect).toBeNull();
    expect(plays.pass).toBe(true);
    expect(applyAction(state, view.me, plays.cancelReflect!).ok).toBe(true);
  });

  it('Ressurreição: um item por valor no cemitério, só com fileiras de vaga', () => {
    const { state, view, plays } = setup({
      self: { attackRow: [2, 3, 4, 5, 6, 7, 8], resurrections: [{ row: 'ATK', value: 5 }] },
      graveyard: [5, 5, 7, 9],
    });
    expect(plays.resurrect.map((r) => [r.value, r.rows.map((x) => x.row)])).toEqual([
      [5, ['DEF']],
      [7, ['DEF']],
      [9, ['DEF']],
    ]);
    expect(plays.resurrect[0]!.rows[0]).toEqual({ row: 'DEF', leaving: null, total: { before: 0, after: 5 } });
    for (const item of plays.resurrect) {
      expect(view.graveyard.find((c) => c.id === item.cardId)).toMatchObject({ kind: 'NUM', value: item.value });
    }
    expect(applyAction(state, view.me, { type: 'RESURRECT', cardId: plays.resurrect[0]!.cardId, row: 'DEF' }).ok).toBe(true);
  });

  it('Ressurreição com as duas fileiras com vaga oferece as duas', () => {
    const { plays } = setup({ self: { resurrections: [{ row: 'DEF', value: 4 }] }, graveyard: [3] });
    expect(plays.resurrect).toEqual([
      {
        cardId: expect.any(String),
        value: 3,
        rows: [
          { row: 'ATK', leaving: null, total: { before: 0, after: 3 } },
          { row: 'DEF', leaving: null, total: { before: 0, after: 3 } },
        ],
      },
    ]);
    expect(plays.resurrectBlocked).toEqual([]);
  });

  it('Ressurreição com as duas fileiras cheias: a troca diz a carta que sai e o total da fileira antes e depois (ponto 16)', () => {
    const { state, view, plays } = setup({
      self: { attackRow: [2, 3, 4, 5, 6, 8, 9], defenseRow: [2, 3, 4, 5, 6, 8, 9], defenseBuffs: ['Q'], resurrections: [{ row: 'ATK', value: 5 }] },
      graveyard: [10],
    });
    const [item] = plays.resurrect;
    expect(item!.rows).toEqual([
      { row: 'ATK', leaving: view.self.attackRow[6], total: { before: 37, after: 38 } },
      { row: 'DEF', leaving: view.self.defenseRow[6], total: { before: 74, after: 76 } },
    ]);
    expect(applyAction(state, view.me, { type: 'RESURRECT', cardId: item!.cardId, row: 'DEF' }).ok).toBe(true);
  });

  it('a fileira cuja última é da quadra não entra na lista e aparece como protegida, com a carta (ponto 16)', () => {
    const { view, plays } = setup({
      self: { attackRow: [2, 3, 4, 7, 7, 7, 7], defenseRow: [2, 3, 4, 5, 6, 8, 9], resurrections: [{ row: 'ATK', value: 7 }] },
      graveyard: [10],
    });
    expect(plays.resurrect.map((r) => r.rows.map((x) => x.row))).toEqual([['DEF']]);
    expect(plays.resurrectBlocked).toEqual([{ row: 'ATK', last: view.self.attackRow[6] }]);
  });

  it('as duas últimas da quadra: nenhuma opção, as duas protegidas (o diálogo diz por quê)', () => {
    const { plays } = setup({
      self: { attackRow: [2, 3, 4, 7, 7, 7, 7], defenseRow: [2, 3, 9, 9, 9, 6, 9], resurrections: [{ row: 'ATK', value: 7 }] },
      graveyard: [10],
    });
    expect(plays.resurrect).toEqual([]);
    expect(plays.resurrectBlocked.map((b) => b.row)).toEqual(['ATK', 'DEF']);
  });

  it('sem direito a Ressurreição, a lista fica vazia', () => {
    expect(setup({ graveyard: [3, 4] }).plays.resurrect).toEqual([]);
  });
});

describe('tablePlays: fim de turno e reação', () => {
  it('Ataque vazio: encerrar o turno', () => {
    const { plays } = setup({ self: { hand: ['J'] } });
    expect(plays.finish).toEqual({ type: 'END_TURN' });
    expect(plays.pass).toBe(false);
  });

  it('Ataque com cartas: declarar o ataque', () => {
    expect(setup({ self: { attackRow: [5] } }).plays.finish).toEqual({ type: 'DECLARE_ATTACK' });
  });

  it('janela de reação ao ataque: passar, e Armadilha com qualquer alvo', () => {
    const { state, view, plays } = setup({
      phase: 'ATTACK',
      self: { hand: ['A'] },
      opponent: { attackBuffs: ['J'], guard: ['K'] },
    });
    expect(plays.pass).toBe(true);
    expect(plays.finish).toBeNull();
    const trap = plays.byCard.get(handCard(view, 'A').id)![0]!;
    expect(trap.targets!.map((t) => t.zone)).toEqual(['attackBuffs', 'guard']);
    expect(applyAction(state, view.me, trap.make(trap.targets![0]!.id)).ok).toBe(true);
  });

  it('reação a uma jogada de K: a Armadilha mira J, Q ou K (regras 17)', () => {
    const { view, plays } = setup({
      phase: 'K_PLAYED',
      self: { hand: ['A', 'J'] },
      opponent: { attackBuffs: ['J'], guard: ['K'] },
    });
    const trap = plays.byCard.get(handCard(view, 'A').id)![0]!;
    expect(trap.targets!.map((t) => t.zone)).toEqual(['attackBuffs', 'guard']);
    expect(plays.byCard.has(handCard(view, 'J').id)).toBe(false);
  });

  it('fora da vez, nada é jogável', () => {
    const { plays } = setup({ phase: 'WAITING', self: { hand: ['J', 'K', 'A', 'WILD'] } });
    expect(plays.byCard.size).toBe(0);
    expect(plays.reflect).toBeNull();
    expect(plays.cancelReflect).toBeNull();
    expect(plays.resurrect).toEqual([]);
    expect(plays.finish).toBeNull();
    expect(plays.pass).toBe(false);
  });

  it('no Equipar ou na escolha da ordem, a mesa não tem jogadas por carta', () => {
    const { view } = scenarioAt({ phase: { kind: 'ORDER_CHOICE', player: 'p1' }, self: { hand: ['J'] } });
    const plays = tablePlays(view, legalFor(view));
    expect(plays.byCard.size).toBe(0);
    expect(plays.finish).toBeNull();
  });
});

describe('roleKey e isLegal', () => {
  const spec: ViewSpec = {
    self: { hand: ['A', 'A', 'K', 'WILD'], resurrections: [{ row: 'ATK', value: 5 }] },
    opponent: { guard: ['K'] },
    graveyard: [5, 6],
  };

  it('troca o id da mão pelo tipo e o do cemitério por NUM:<valor>', () => {
    const view = viewAt(spec);
    const a2 = handCard(view, 'A', 1);
    const wild = handCard(view, 'WILD');
    const target = view.opponent.guard[0]!.id;
    expect(roleKey({ type: 'TRAP', cardId: a2.id, targetId: target }, view)).toBe(
      roleKey({ type: 'TRAP', cardId: handCard(view, 'A', 0).id, targetId: target }, view),
    );
    expect(roleKey({ type: 'TRAP', cardId: a2.id, targetId: target }, view)).not.toBe(
      roleKey({ type: 'TRAP', cardId: wild.id, targetId: target }, view),
    );
    expect(roleKey({ type: 'TRAP', cardId: a2.id, targetId: target }, view)).toContain(target);
    expect(roleKey({ type: 'TRAP', cardId: a2.id, targetId: target }, view)).not.toContain(a2.id);
    const five = view.graveyard[0]!.id;
    expect(roleKey({ type: 'RESURRECT', cardId: five, row: 'ATK' }, view)).toContain('NUM:5');
    expect(roleKey({ type: 'RESURRECT', cardId: five, row: 'ATK' }, view)).not.toContain(five);
  });

  it('a ordem dos campos do objeto não muda a chave', () => {
    const view = viewAt({ self: { hand: ['K', 'J', 'Q'] } });
    const [k, j, q] = (['K', 'J', 'Q'] as const).map((kind) => view.self.hand.find((c) => c.kind === kind)!.id);
    expect(roleKey({ type: 'REFLECT', qId: q!, jId: j!, kId: k! }, view)).toBe(roleKey({ type: 'REFLECT', kId: k!, jId: j!, qId: q! }, view));
  });

  it('distingue o papel do Selvagem pela posição no Reflect', () => {
    const view = viewAt({ self: { hand: ['K', 'J', 'Q', 'WILD'] } });
    const [k, j, q, w] = [handCard(view, 'K').id, handCard(view, 'J').id, handCard(view, 'Q').id, handCard(view, 'WILD').id];
    expect(roleKey({ type: 'REFLECT', kId: k, jId: w, qId: q }, view)).not.toBe(
      roleKey({ type: 'REFLECT', kId: k, jId: j, qId: w }, view),
    );
    expect(roleKey({ type: 'REFLECT', kId: k, jId: j, qId: q }, view)).toBe(
      roleKey({ type: 'REFLECT', kId: k, jId: j, qId: q }, view),
    );
  });

  it('as ações sem carta têm chave própria', () => {
    const view = viewAt({});
    const keys = [
      roleKey({ type: 'END_TURN' }, view),
      roleKey({ type: 'DECLARE_ATTACK' }, view),
      roleKey({ type: 'PASS' }, view),
      roleKey({ type: 'CHOOSE_ORDER', first: true }, view),
      roleKey({ type: 'CHOOSE_ORDER', first: false }, view),
      roleKey({ type: 'EQUIP', destinations: ['ATK', 'DEF'] }, view),
      roleKey({ type: 'EQUIP', destinations: ['DEF', 'ATK'] }, view),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('recusa carta fora da mão, papel errado e ids repetidos', () => {
    const view = viewAt({ self: { hand: ['J', 'Q', 'K', 'K', 'WILD', 'WILD'] }, opponent: { guard: ['K'] } });
    const legal = legalFor(view);
    const [j, q] = [handCard(view, 'J').id, handCard(view, 'Q').id];
    expect(isLegal({ type: 'PLAY_J', cardId: j }, legal, view)).toBe(true);
    expect(isLegal({ type: 'PLAY_J', cardId: 'nao-esta-na-mao' }, legal, view)).toBe(false);
    expect(isLegal({ type: 'PLAY_J', cardId: q }, legal, view)).toBe(false);
    expect(isLegal({ type: 'PLAY_K', cardIds: [handCard(view, 'K', 1).id] }, legal, view)).toBe(true);
    const k1 = handCard(view, 'K', 0).id;
    expect(isLegal({ type: 'PLAY_K', cardIds: [k1, k1] }, legal, view)).toBe(false);
    // O Reflect só responde a um ataque (F2): a mesma mão, na janela do ataque.
    const attacked = viewAt({ phase: 'ATTACK', self: { hand: ['J', 'Q', 'K', 'K', 'WILD', 'WILD'] }, opponent: { guard: ['K'] } });
    const inWindow = legalFor(attacked);
    const [w1, w2] = [handCard(attacked, 'WILD', 0).id, handCard(attacked, 'WILD', 1).id];
    const [rk, rj, rq] = [handCard(attacked, 'K', 0).id, handCard(attacked, 'J').id, handCard(attacked, 'Q').id];
    expect(isLegal({ type: 'REFLECT', kId: rk, jId: w1, qId: w2 }, inWindow, attacked)).toBe(true);
    expect(isLegal({ type: 'REFLECT', kId: rk, jId: w1, qId: w1 }, inWindow, attacked)).toBe(false);
    expect(isLegal({ type: 'REFLECT', kId: w1, jId: rj, qId: rq }, inWindow, attacked)).toBe(false);
    expect(isLegal({ type: 'REFLECT', kId: k1, jId: j, qId: q }, legal, view)).toBe(false);
  });
});

describe('propriedade: toda jogada montada pela mesa é aceita pelo motor', () => {
  /** Todas as ações que a mesa pode montar: cada `make` com cada alvo, as combinações, o fim de turno e o passe. */
  function every(plays: TablePlays): PlayerAction[] {
    const actions: PlayerAction[] = [];
    for (const list of plays.byCard.values()) {
      for (const play of list) {
        if (play.targets === null) actions.push(play.make());
        else for (const target of play.targets) actions.push(play.make(target.id));
      }
    }
    for (const combo of [plays.reflect, plays.cancelReflect, ...plays.devastate, plays.finish]) if (combo) actions.push(combo);
    for (const r of plays.resurrect) for (const { row } of r.rows) actions.push({ type: 'RESURRECT', cardId: r.cardId, row });
    if (plays.extraDraw) actions.push({ type: 'EXTRA_DRAW' });
    for (const { row } of plays.extraRows) actions.push({ type: 'PLACE_EXTRA', row });
    if (plays.extraDiscard) actions.push({ type: 'DISCARD_EXTRA' });
    for (const choices of plays.luckSpecial.values()) for (const special of choices) actions.push({ type: 'USE_LUCK_SPECIAL', special });
    if (plays.pass) actions.push({ type: 'PASS' });
    return actions;
  }

  const runs: Array<[string, ReturnType<typeof seededSteps>]> = [
    ...Array.from({ length: 10 }, (_, i): [string, ReturnType<typeof seededSteps>] => [
      `greedy plays-${i}`,
      seededSteps(`plays-${i}`, 400),
    ]),
    ...Array.from({ length: 10 }, (_, i): [string, ReturnType<typeof seededSteps>] => [
      `random plays-random-${i}`,
      seededSteps(`plays-random-${i}`, 400, ['random', 'random']),
    ]),
  ];

  it.each(runs)('%s', (_name, steps) => {
    expect(steps.length).toBeGreaterThan(0);
    for (const item of steps) {
      const legal = legalFor(item.view);
      const plays = tablePlays(item.view, legal);
      const actions = every(plays);
      for (const action of actions) {
        const result = applyAction(item.state, item.actor, action);
        expect(result.ok, `${JSON.stringify(action)}: ${result.ok ? '' : result.error.message}`).toBe(true);
        expect(isLegal(action, legal, item.view)).toBe(true);
      }
      // Nada que o motor oferece se perde: cada jogada canônica tem equivalente pelo papel. As
      // combinações de várias cartas são a exceção: a mesa mostra uma só (a de menos Selvagens).
      const keys = new Set(actions.map((a) => roleKey(a, item.view)));
      for (const canonical of legal) {
        // A ordem (atacar primeiro ou Defender) é do painel da ordem, não da barra.
        if (canonical.type === 'EQUIP' || canonical.type === 'CHOOSE_ORDER' || canonical.type === 'DEFEND') continue;
        if (canonical.type === 'DEVASTATE') {
          const row = canonical.row;
          expect(plays.devastate.some((a) => a.type === 'DEVASTATE' && a.row === row), JSON.stringify(canonical)).toBe(true);
          continue;
        }
        if (canonical.type === 'REFLECT' || canonical.type === 'CANCEL_REFLECT') {
          const offered = { REFLECT: 'reflect', CANCEL_REFLECT: 'cancelReflect' } as const;
          expect(plays[offered[canonical.type]], JSON.stringify(canonical)).not.toBeNull();
          continue;
        }
        if (canonical.type === 'CAST_EFFECT') {
          // Um botão por efeito (e por fileira, no Congelamento) em cada carta do par, também com a de menos Selvagens.
          const same = (a: PlayerAction) => a.type === 'CAST_EFFECT' && a.effect === canonical.effect && a.row === canonical.row;
          expect(actions.some(same), JSON.stringify(canonical)).toBe(true);
          continue;
        }
        expect(keys.has(roleKey(canonical, item.view)), JSON.stringify(canonical)).toBe(true);
      }
    }
  });

  it('não é vazia: as 20 partidas geram jogadas de verdade, inclusive de cartas não canônicas', () => {
    let total = 0;
    let nonCanonical = 0;
    const types = new Set<string>();
    for (const [, steps] of runs) {
      for (const item of steps) {
        const legal = legalActions(item.view);
        for (const action of every(tablePlays(item.view, legalFor(item.view)))) {
          total += 1;
          types.add(action.type);
          if (!legal.some((l) => isDeepStrictEqual(l, action))) nonCanonical += 1;
        }
      }
    }
    expect(total).toBeGreaterThan(1500);
    expect(nonCanonical).toBeGreaterThan(50);
    // O END_TURN (Ataque vazio) ficou raro nas partidas com o Roubo, que enche as fileiras: o teste direto dele fica acima.
    for (const type of ['PLAY_J', 'PLAY_Q', 'PLAY_K', 'TRAP', 'SACRIFICE', 'DECLARE_ATTACK', 'PASS', 'REFLECT', 'RESURRECT', 'DEVASTATE', 'CAST_EFFECT']) {
      expect(types.has(type), type).toBe(true);
    }
  });
});

describe('liveHandIds: as cartas da mão que jogam agora (bloco A do playtest, ponto 2)', () => {
  const live = (spec: ViewSpec) => {
    const { view, legal, plays } = setup(spec);
    const ids = liveHandIds(view, legal, plays);
    return { view, kinds: view.self.hand.filter((card) => ids.has(card.id)).map((card) => card.kind) };
  };

  it('na sua vez, com o limite de J cheio e nenhum J no oponente, o J fica de fora', () => {
    // O oponente tem uma numérica (o A rouba) e nenhum J (o Sacrifício do J não vale); sem K, nada de Devastação.
    const { kinds } = live({ self: { hand: ['J', 'Q', 'A', 'WILD'], attackBuffs: ['J', 'J', 'J', 'J'] }, opponent: { attackRow: [5], attackBuffs: [] } });
    expect(kinds).toEqual(['Q', 'A', 'WILD']);
  });

  it('com K e A na mão, a Devastação (K + A + J) acende o J mesmo com o limite cheio', () => {
    const { kinds } = live({ self: { hand: ['K', 'J', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, opponent: { attackRow: [5], attackBuffs: [] } });
    expect(kinds).toEqual(['K', 'J', 'A']);
  });

  it('o J volta quando o Sacrifício contra um J do oponente é legal', () => {
    const { kinds } = live({ self: { hand: ['J'], attackBuffs: ['J', 'J', 'J', 'J'] }, opponent: { attackBuffs: ['J'] } });
    expect(kinds).toEqual(['J']);
  });

  it('na janela do ataque dele, com o Reflect legal, o K, o J e a Q da combinação jogam', () => {
    const { kinds } = live({ phase: 'ATTACK', self: { hand: ['K', 'J', 'Q', 'K'] }, opponent: { attackRow: [9], attackBuffs: ['J'] } });
    expect(kinds).toEqual(['K', 'J', 'Q', 'K']);
  });

  it('na janela do ataque dele, sem combinação, só o A', () => {
    const { kinds } = live({ phase: 'ATTACK', self: { hand: ['J', 'Q', 'A'] }, opponent: { attackRow: [9], attackBuffs: ['J'] } });
    expect(kinds).toEqual(['A']);
  });

  it('na vez dele e no Equipar, nenhuma', () => {
    expect(live({ phase: 'WAITING', self: { hand: ['K', 'J', 'A'] } }).kinds).toEqual([]);
    expect(live({ phase: { kind: 'EQUIP' }, self: { hand: ['K', 'J', 'A'], pending: [5] } }).kinds).toEqual([]);
  });
});

describe('tablePlays: o J e a Q a mais (regras 27)', () => {
  it('com os Bônus cheios e o Absoluto já usado, o botão diz que reativa; com vaga, segue o de sempre', () => {
    const { view, plays } = setup({ self: { hand: ['J', 'Q'], attackBuffs: ['J', 'J', 'J', 'J'], absoluteSpent: true, defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } });
    const playOf = (kind: 'J' | 'Q', from = { view, plays }) => from.plays.byCard.get(handCard(from.view, kind).id)!.find((p) => p.key === `PLAY_${kind}`)!;
    expect(playOf('J')).toMatchObject({ label: 'Reativar o Ataque Absoluto', reactivates: true, targets: null });
    expect(playOf('Q')).toMatchObject({ label: 'Reativar a Defesa Absoluta', reactivates: true, targets: null });
    const free = setup({ self: { hand: ['J'], attackBuffs: ['J', 'J', 'J'] } });
    expect(playOf('J', free).label).toBe('Bônus de ataque');
    expect(playOf('J', free).reactivates).toBeUndefined();
  });
});

describe('tablePlays: jogadas barradas por regra', () => {
  it('o Selvagem com os Bônus cheios e o oponente no escudo: as sete barradas, nenhuma acesa, e a carta não joga', () => {
    const { view, legal, plays } = setup({
      self: { hand: ['WILD'], attackBuffs: ['J', 'J', 'J', 'J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true },
      opponent: { absoluteDefense: true, attackBuffs: ['J'], defenseBuffs: ['Q'], attackRow: [5], defenseRow: [6] },
    });
    const wild = handCard(view, 'WILD').id;
    expect(plays.byCard.has(wild)).toBe(false);
    const blocked = plays.blockedByCard.get(wild)!;
    expect(blocked.map((p) => p.key).sort()).toEqual(['PLAY_J', 'PLAY_Q', 'SACRIFICE:J', 'SACRIFICE:Q', 'STEAL:ATK', 'STEAL:DEF', 'TRAP']);
    expect(blocked.find((p) => p.key === 'PLAY_J')!.reason).toBe('BUFF_LIMIT');
    expect(blocked.find((p) => p.key === 'TRAP')!.reason).toBe('TARGET_PROTECTED');
    expect(liveHandIds(view, legal, plays).has(wild)).toBe(false);
  });

  it('a Devastação sob o escudo fica na lista barrada, uma por fileira com carta', () => {
    const { plays } = setup({ self: { hand: ['K', 'A', 'J'] }, opponent: { absoluteDefense: true, attackRow: [5] } });
    expect(plays.devastate).toEqual([]);
    expect(plays.devastateBlocked).toHaveLength(1);
    expect(plays.devastateBlocked[0]).toMatchObject({ type: 'DEVASTATE', row: 'ATK' });
  });
});

describe('tablePlays: o Roubo S+ (spec 2026-12-03-roubo-s-mais §5)', () => {
  const superOf = (plays: TablePlays, cardId: string) => plays.byCard.get(cardId)?.find((p) => p.key === 'SUPER_STEAL');

  it('o A com outro A na mão: uma jogada "Roubo S+" com os J e as Q dele; o alvo manda o A tocado e o outro A', () => {
    const { state, view, plays } = setup({ self: { hand: ['A', 'A'] }, opponent: { attackBuffs: ['J'], defenseBuffs: ['Q'] } });
    const [first, second] = [handCard(view, 'A', 0), handCard(view, 'A', 1)];
    for (const [touched, other] of [[first, second], [second, first]] as const) {
      const play = superOf(plays, touched.id)!;
      expect(play.label).toBe('Roubo S+');
      expect(play.targets!.map((t) => t.id)).toEqual([view.opponent.attackBuffs[0]!.id, view.opponent.defenseBuffs[0]!.id]);
      const action = play.make(view.opponent.attackBuffs[0]!.id);
      expect(action).toEqual({ type: 'SUPER_STEAL', aceIds: [touched.id, other.id], targetId: view.opponent.attackBuffs[0]!.id });
      expect(applyAction(state, view.me, action).ok).toBe(true);
    }
  });

  it('com A e Selvagem, o 2º Ás é o Selvagem; no Selvagem, o rótulo "como A: Roubo S+"', () => {
    const { view, plays } = setup({ self: { hand: ['A', 'WILD'] }, opponent: { attackBuffs: ['J'] } });
    const [ace, wild] = [handCard(view, 'A'), handCard(view, 'WILD')];
    const target = view.opponent.attackBuffs[0]!.id;
    expect(superOf(plays, ace.id)!.make(target)).toEqual({ type: 'SUPER_STEAL', aceIds: [ace.id, wild.id], targetId: target });
    expect(superOf(plays, wild.id)!.label).toBe('como A: Roubo S+');
    expect(superOf(plays, wild.id)!.make(target)).toEqual({ type: 'SUPER_STEAL', aceIds: [wild.id, ace.id], targetId: target });
  });

  it('com dois Selvagens, os dois roubam juntos', () => {
    const { view, plays } = setup({ self: { hand: ['WILD', 'WILD'] }, opponent: { defenseBuffs: ['Q'] } });
    const [a, b] = [handCard(view, 'WILD', 0), handCard(view, 'WILD', 1)];
    expect(superOf(plays, a.id)!.make(view.opponent.defenseBuffs[0]!.id)).toMatchObject({ aceIds: [a.id, b.id] });
  });

  it('com A, A e Selvagem, o par é A + A: o Selvagem não oferece o Roubo S+', () => {
    const { view, plays } = setup({ self: { hand: ['A', 'A', 'WILD'] }, opponent: { attackBuffs: ['J'] } });
    expect(superOf(plays, handCard(view, 'A').id)).toBeDefined();
    expect(superOf(plays, handCard(view, 'WILD').id)).toBeUndefined();
  });

  it('roleKey casa A + Selvagem com Selvagem + A; isLegal recusa o mesmo Ás duas vezes', () => {
    const { view, legal } = setup({ self: { hand: ['A', 'WILD'] }, opponent: { attackBuffs: ['J'] } });
    const [ace, wild] = [handCard(view, 'A').id, handCard(view, 'WILD').id];
    const targetId = view.opponent.attackBuffs[0]!.id;
    expect(roleKey({ type: 'SUPER_STEAL', aceIds: [ace, wild], targetId }, view)).toBe(
      roleKey({ type: 'SUPER_STEAL', aceIds: [wild, ace], targetId }, view),
    );
    expect(isLegal({ type: 'SUPER_STEAL', aceIds: [wild, ace], targetId }, legal, view)).toBe(true);
    expect(isLegal({ type: 'SUPER_STEAL', aceIds: [ace, ace], targetId }, legal, view)).toBe(false);
  });

  it('a sua zona J cheia: a jogada vale só com as Q dele, e não há barrada da mesma chave', () => {
    const { view, plays } = setup({
      self: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] },
      opponent: { attackBuffs: ['J'], defenseBuffs: ['Q'] },
    });
    const ace = handCard(view, 'A').id;
    expect(superOf(plays, ace)!.targets!.map((t) => t.zone)).toEqual(['defenseBuffs']);
    expect(plays.blockedByCard.get(ace)?.some((p) => p.key === 'SUPER_STEAL') ?? false).toBe(false);
  });

  it('as duas zonas cheias: barrada com o motivo do motor (BUFF_LIMIT, também com o escudo dele); com vaga e escudo, TARGET_PROTECTED', () => {
    const full = { hand: ['A', 'A'] as const, attackBuffs: ['J', 'J', 'J', 'J'] as const, defenseBuffs: ['Q', 'Q', 'Q', 'Q'] as const };
    for (const absoluteDefense of [false, true]) {
      const { view, plays } = setup({
        self: { ...full, hand: [...full.hand], attackBuffs: [...full.attackBuffs], defenseBuffs: [...full.defenseBuffs] },
        opponent: { absoluteDefense, attackBuffs: ['J'], defenseBuffs: ['Q'] },
      });
      const barred = plays.blockedByCard.get(handCard(view, 'A').id)!.find((p) => p.key === 'SUPER_STEAL')!;
      expect(barred.reason).toBe('BUFF_LIMIT');
    }
    const { view, plays } = setup({
      self: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] },
      opponent: { absoluteDefense: true, attackBuffs: ['J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] },
    });
    expect(plays.blockedByCard.get(handCard(view, 'A').id)!.find((p) => p.key === 'SUPER_STEAL')!.reason).toBe('TARGET_PROTECTED');
  });
});

describe('blockedRole: o papel do botão barrado', () => {
  it('o J e a Q pelo tipo; o Roubo S+ pela zona dos alvos (as duas: nenhum)', () => {
    const only = setup({ self: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'] }, opponent: { attackBuffs: ['J'] } });
    const onlyJ = only.plays.blockedByCard.get(handCard(only.view, 'A').id)!.find((p) => p.key === 'SUPER_STEAL')!;
    expect(blockedRole(onlyJ)).toBe('J');
    const both = setup({
      self: { hand: ['A', 'A'], attackBuffs: ['J', 'J', 'J', 'J'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'] },
      opponent: { attackBuffs: ['J'], defenseBuffs: ['Q'] },
    });
    expect(blockedRole(both.plays.blockedByCard.get(handCard(both.view, 'A').id)!.find((p) => p.key === 'SUPER_STEAL')!)).toBeNull();
  });

  it('o K com a Guarda cheia (4 K) fica barrado pelo limite: nunca 5 K (regras 19)', () => {
    const full = setup({ config: { openingSpecials: true }, self: { hand: ['K'], guard: ['K', 'K', 'K', 'K'] } });
    const king = handCard(full.view, 'K').id;
    expect((full.plays.byCard.get(king) ?? []).some((p) => p.key.startsWith('PLAY_K'))).toBe(false);
    const blocked = full.plays.blockedByCard.get(king)!.find((p) => p.key.startsWith('PLAY_K'))!;
    expect(blocked.reason).toBe('BUFF_LIMIT');
    expect(blockedRole(blocked)).toBe('K');
  });
});
