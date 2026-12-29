import { describe, expect, it } from 'vitest';
import type { GameEvent, NumCard, PlayerView, SpecialCard } from '@coringa/engine';
import { computeMarks, NO_MARKS, ownSpentIds, zoneKey } from '../../src/model/marks.ts';
import { seededSteps, viewAt } from '../fixtures.ts';

// Partida de referência (semente fixa): as `view`s de p1 antes de cada jogada dele.
const mine = seededSteps('marks-a', 400)
  .filter((s) => s.actor === 'p1')
  .map((s) => s.view);
// Outra partida, a de um K seu quebrado (com a compra reduzida da regra 15, a `marks-a` não tem um). Nas regras 16 (Defender) as duas
// partidas mudaram: os passos e os ids abaixo são os de agora.
const other = seededSteps('marks-c', 400)
  .filter((s) => s.actor === 'p1')
  .map((s) => s.view);

const none: ReadonlySet<string> = new Set();

describe('computeMarks', () => {
  it('sem base (nenhuma jogada voluntária ainda) não marca nada', () => {
    expect(computeMarks(null, mine[9]!, none)).toBe(NO_MARKS);
  });

  it('nada mudou: vazio', () => {
    const marks = computeMarks(mine[3]!, mine[3]!, none);
    expect(marks.cards.size).toBe(0);
    expect(marks.zones.size).toBe(0);
  });

  it('o K que o oponente pôs na Guarda depois da base aparece marcado, e o seu 8 destruído', () => {
    expect(mine[5]!.opponent.guard.map((c) => c.id)).toContain('b1-ouros-K');
    const marks = computeMarks(mine[4]!, mine[5]!, none);
    expect([...marks.cards].sort()).toEqual(['b1-copas-8', 'b1-ouros-K']);
  });

  it('cartas novas nas fileiras', () => {
    expect([...computeMarks(mine[0]!, mine[1]!, none).cards].sort()).toEqual(['b2-copas-4', 'b2-paus-9', 'b1-paus-2'].sort());
  });

  it('o seu K quebrado aparece marcado no cemitério', () => {
    const marks = computeMarks(other[8]!, other[9]!, none);
    expect(other[8]!.self.guard.some((c) => c.id === 'b1-ouros-K')).toBe(true);
    expect(marks.cards.has('b1-ouros-K')).toBe(true);
    expect(other[9]!.graveyard.some((c) => c.id === 'b1-ouros-K')).toBe(true);
  });

  it('vida do oponente menor: opponentHp', () => {
    const marks = computeMarks(mine[4]!, mine[5]!, none);
    expect([...marks.zones]).toEqual(['opponentHp']);
  });

  it('as duas vidas que mudaram', () => {
    const base = viewAt({});
    const next: PlayerView = { ...base, opponent: { ...base.opponent, hp: base.opponent.hp - 2 }, self: { ...base.self, hp: base.self.hp - 5 } };
    expect([...computeMarks(base, next, none).zones].sort()).toEqual(['opponentHp', 'selfHp']);
  });

  it('seen com o id: o id some, os outros ficam', () => {
    const marks = computeMarks(mine[4]!, mine[5]!, new Set(['b1-ouros-K']));
    expect([...marks.cards].sort()).toEqual(['b1-copas-8']);
  });

  it('seen com zone:opponentHp: a zona some, as outras ficam', () => {
    const base = viewAt({});
    const next: PlayerView = { ...base, opponent: { ...base.opponent, hp: base.opponent.hp - 2 }, self: { ...base.self, hp: base.self.hp - 1 } };
    const marks = computeMarks(base, next, new Set([zoneKey('opponentHp')]));
    expect([...marks.zones]).toEqual(['selfHp']);
  });

  it('tudo visto: volta ao vazio compartilhado', () => {
    const marks = computeMarks(mine[4]!, mine[5]!, new Set(['b1-ouros-K', 'b1-copas-8', 'zone:opponentHp']));
    expect(marks).toBe(NO_MARKS);
  });

  it('Guarda, buffs de defesa e Reflect do oponente contam; o que já estava na base, não', () => {
    const base = viewAt({ opponent: { defenseRow: [3] } });
    const next = viewAt({
      opponent: { defenseRow: [3], guard: ['J'], defenseBuffs: ['Q'], attackBuffs: ['K'], reflect: true },
    });
    // Os ids de cartas numéricas do cenário são estáveis; os especiais são novos.
    const marks = computeMarks(base, next, none);
    const fresh = [...marks.cards];
    expect(fresh).toHaveLength(6);
    expect(fresh).not.toContain('x-p2-DEF-0');
  });

  it('cartas suas que foram para o cemitério: campo e Reflect contam, mão não', () => {
    const base = viewAt({ self: { hand: ['J'], guard: ['Q'], reflect: true, attackRow: [5] } });
    const ids = [...base.self.guard, ...base.self.hand].map((c) => c.id);
    const reflectIds = [base.self.reflect!.k.id, base.self.reflect!.j.id, base.self.reflect!.q.id];
    const next: PlayerView = {
      ...base,
      graveyard: [
        { id: 'x-p1-ATK-0', kind: 'NUM', value: 5, suit: 'copas' },
        ...base.self.guard,
        ...base.self.hand,
        base.self.reflect!.k,
        base.self.reflect!.j,
      ],
    };
    const marks = computeMarks(base, next, none);
    expect([...marks.cards].sort()).toEqual(['x-p1-ATK-0', ids[0]!, reflectIds[0]!, reflectIds[1]!].sort());
  });
});

describe('computeMarks: as cartas que você mesmo gastou (spent)', () => {
  const base = viewAt({ self: { attackRow: [5, 6], defenseRow: [3] } });
  const gone = base.self.attackRow[0]!;
  const next: PlayerView = {
    ...base,
    self: { ...base.self, attackRow: base.self.attackRow.slice(1) },
    graveyard: [...base.graveyard, gone],
  };

  it('a carta que foi para o cemitério por ataque seu não é marcada; sem `spent`, é', () => {
    expect([...computeMarks(base, next, none).cards]).toEqual([gone.id]);
    expect(computeMarks(base, next, none, new Set([gone.id]))).toBe(NO_MARKS);
  });

  it('`spent` só vale para o cemitério: não esconde uma carta nova do oponente com o mesmo id', () => {
    const withTwin = viewAt({ self: { attackRow: [5, 6] }, opponent: { attackBuffs: ['J'] } });
    const twin = withTwin.opponent.attackBuffs[0]!;
    expect([...computeMarks(base, withTwin, none, new Set([twin.id])).cards]).toEqual([twin.id]);
  });
});

describe('ownSpentIds: o que saiu do seu campo por jogada ou efeito seu', () => {
  const num = (id: string): NumCard => ({ id, kind: 'NUM', value: 5, suit: 'copas' });
  const jack = (id: string): SpecialCard => ({ id, kind: 'J', suit: 'ouros' });
  const removed = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({
    type: 'CardsRemovedFromRow',
    player,
    row,
    cards: [num(id)],
  });

  it('a carta da sua fileira que o seu próprio Equipar trocou conta; a que o oponente trocou na fileira dele, não', () => {
    const placed = (player: 'p1' | 'p2', card: string, replaced?: string): GameEvent => ({
      type: 'CardsPlaced',
      player,
      placements: [
        replaced
          ? { card: num(card), destination: 'REPLACE_LAST_ATK', replaced: num(replaced) }
          : { card: num(card), destination: 'ATK' },
      ],
    });
    expect(ownSpentIds([placed('p1', 'n1', 'velha'), placed('p1', 'n2'), placed('p2', 'n3', 'dele')], 'p1')).toEqual(['velha']);
  });

  it('o fim do escudo da sua Defesa Absoluta não gasta Q (regra 7): um Q seu que sai depois dele não é seu', () => {
    const queen: SpecialCard = { id: 'q1', kind: 'Q', suit: 'paus' };
    const ended: GameEvent = { type: 'AbsoluteDefenseEnded', player: 'p1' };
    const spent: GameEvent = { type: 'BuffRemoved', player: 'p1', cards: [queen] };
    expect(ownSpentIds([ended, spent], 'p1')).toEqual([]);
  });

  it('sem eventos, nada', () => {
    expect(ownSpentIds([], 'p1')).toEqual([]);
  });

  it('a carta que sai do seu Ataque conta; a da sua Defesa e a do ATK do oponente, não', () => {
    expect(ownSpentIds([removed('p1', 'ATK', 'a'), removed('p1', 'DEF', 'd'), removed('p2', 'ATK', 'o')], 'p1')).toEqual(['a']);
    expect(ownSpentIds([removed('p2', 'ATK', 'o')], 'p2')).toEqual(['o']);
  });

  it('o J do Ataque Absoluto conta: o primeiro BuffRemoved seu depois do AbsoluteAttack seu', () => {
    const events: GameEvent[] = [
      { type: 'AbsoluteAttack', player: 'p1' },
      removed('p1', 'ATK', 'a'),
      { type: 'BuffRemoved', player: 'p1', cards: [jack('j1')] },
      { type: 'BuffRemoved', player: 'p1', cards: [jack('j2')] },
    ];
    expect(ownSpentIds(events, 'p1')).toEqual(['a', 'j1']);
  });

  it('o J que o seu J a mais trocou conta (regras 27); o que o oponente trocou, não', () => {
    const swap = (player: 'p1' | 'p2'): GameEvent => ({ type: 'BuffPlayed', player, card: jack('novo'), as: 'J', replaced: jack('velho') });
    expect(ownSpentIds([swap('p1')], 'p1')).toEqual(['velho']);
    expect(ownSpentIds([swap('p2')], 'p1')).toEqual([]);
  });

  it('contra a Defesa vazia a frente do Ataque fica (regra 8), e o J gasto conta do mesmo jeito', () => {
    const events: GameEvent[] = [
      { type: 'AbsoluteAttack', player: 'p1' },
      { type: 'RowCardKept', player: 'p1', row: 'ATK', card: { id: 'a', kind: 'NUM', value: 5, suit: 'copas' }, reason: 'EMPTY_DEFENSE' },
      { type: 'BuffRemoved', player: 'p1', cards: [jack('j1')] },
    ];
    expect(ownSpentIds(events, 'p1')).toEqual(['j1']);
  });

  it('contra um Reflect, o J gasto conta e as Q que o Reflect quebra não (a ordem do motor: o Absoluto vem antes de tudo)', () => {
    const queen: SpecialCard = { id: 'q1', kind: 'Q', suit: 'paus' };
    const events: GameEvent[] = [
      { type: 'AbsoluteAttack', player: 'p1' },
      { type: 'GuardBroken', player: 'p1', cards: [{ id: 'k1', kind: 'K', suit: 'copas' }] },
      { type: 'BuffRemoved', player: 'p1', cards: [queen] },
      { type: 'ReflectTriggered', owner: 'p2', attacker: 'p1', damage: 90 },
      removed('p1', 'ATK', 'a'),
      removed('p2', 'DEF', 'd'),
      { type: 'BuffRemoved', player: 'p1', cards: [jack('j1')] },
    ];
    expect(ownSpentIds(events, 'p1')).toEqual(['a', 'j1']);
  });

  it('um BuffRemoved seu sem Ataque Absoluto seu (Reflect, Armadilha) não conta, nem o de outro jogador', () => {
    expect(ownSpentIds([{ type: 'BuffRemoved', player: 'p1', cards: [jack('j1')] }], 'p1')).toEqual([]);
    expect(
      ownSpentIds(
        [{ type: 'AbsoluteAttack', player: 'p2' }, { type: 'BuffRemoved', player: 'p1', cards: [jack('j1')] }],
        'p1',
      ),
    ).toEqual([]);
    expect(
      ownSpentIds(
        [{ type: 'AbsoluteAttack', player: 'p1' }, { type: 'BuffRemoved', player: 'p2', cards: [jack('j9')] }],
        'p1',
      ),
    ).toEqual([]);
  });
});


describe('ownSpentIds: a carta que a sua Ressurreição trocou (ponto 16)', () => {
  const num = (id: string): NumCard => ({ id, kind: 'NUM', value: 5, suit: 'copas' });
  const removed = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({ type: 'CardsRemovedFromRow', player, row, cards: [num(id)] });
  const resurrected = (player: 'p1' | 'p2', row: 'ATK' | 'DEF'): GameEvent => ({ type: 'Resurrected', player, card: num('volta'), row });
  const healed = (player: 'p1' | 'p2', id: string): GameEvent => ({ type: 'Healed', player, amount: 10, source: 'DEFENSE', card: num(id) });

  it('a última que sai da sua Defesa na sua Ressurreição é sua, mesmo com a cura entre os dois', () => {
    expect(ownSpentIds([removed('p1', 'DEF', 'a'), resurrected('p1', 'DEF')], 'p1')).toEqual(['a']);
    expect(ownSpentIds([removed('p1', 'DEF', 'a'), healed('p1', 'a'), resurrected('p1', 'DEF')], 'p1')).toEqual(['a']);
  });

  it('a da Defesa que o golpe do oponente tirou não é sua, nem a troca da Ressurreição dele', () => {
    expect(ownSpentIds([removed('p1', 'DEF', 'a')], 'p1')).toEqual([]);
    expect(ownSpentIds([removed('p2', 'DEF', 'b'), resurrected('p2', 'DEF')], 'p1')).toEqual([]);
  });
});
