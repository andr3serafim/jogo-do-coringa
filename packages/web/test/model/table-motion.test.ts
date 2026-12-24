import type { GameEvent, NumCard, SpecialCard } from '@coringa/engine';
import { MOMENT_TAIL_MS, PACE_MS, RESHUFFLE_MS, REVEAL_FLIGHT_MS, SPECIAL_EQUIP_MS, SPECIAL_MOMENT_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { arrivalEndMs, arrivalsOf, arrivalTouchMs, discardHeld, dustPerCard, extraCardOf, landingsOf, leavingOf, recoilsOf, RESHUFFLE, reshuffleOf, REVEAL, revealEndMs, revealsOf, ROW_EXIT, shardsPerCard, shiftDelaysOf, TABLE_MOTION } from '../../src/model/table-motion.ts';
import { delaysOf } from '../../src/model/effects.ts';
import { BEAT_MS, buildTimeline, DECISION_CAP_MS, timelineMs, type Beat } from '../../src/model/timeline.ts';
import { scenarioAt } from '../fixtures.ts';

const num = (id: string, value: NumCard['value'] = 5): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' });
const face = (id: string, kind: 'J' | 'Q' | 'K' | 'A' = 'K'): SpecialCard => ({ id, kind, suit: 'ouros' });

const LIVE = { mode: 'live', reducedMotion: false, decisionPending: false } as const;
const beatsOf = (...events: GameEvent[]): Beat[] => buildTimeline(events, LIVE);
/** Uma faixa antes, para a batida da jogada não começar em 0. */
const TURN: GameEvent = { type: 'TurnStarted', player: 'p1' };
const buff = (player: 'p1' | 'p2', id = 'j1'): GameEvent => ({ type: 'BuffPlayed', player, card: face(id, 'J'), as: 'J' });

describe('o recuo das cartas que saem da sua mão (§8)', () => {
  it('o seu J: o id no início da batida dele', () => {
    const beats = beatsOf(TURN, buff('p1'));
    expect([...recoilsOf(beats, 'p1')]).toEqual([['j1', beats[1]!.startMs]]);
  });

  it('o J do Bot não recua: a mão dele são versos', () => {
    expect(recoilsOf(beatsOf(buff('p2')), 'p1').size).toBe(0);
  });

  it('a sua Devastação: as três cartas recuam', () => {
    const cast: GameEvent = { type: 'DevastationCast', player: 'p1', target: 'p2', row: 'ATK', k: face('k1', 'K'), a: face('a1', 'A'), x: face('x1', 'J') };
    expect([...recoilsOf(beatsOf(cast), 'p1').keys()]).toEqual(['k1', 'a1', 'x1']);
  });
});

describe('o pouso (§8)', () => {
  it('o seu J pousa depois do recuo e da mola, sem queda', () => {
    const beats = beatsOf(TURN, buff('p1'));
    expect(landingsOf(beats, 'p1', false).get('j1')).toMatchObject({ atMs: beats[1]!.startMs + 510, drop: false });
  });

  it('o J do Bot cai no destino na batida dele', () => {
    const beats = beatsOf(TURN, buff('p2'));
    expect(landingsOf(beats, 'p1', false).get('j1')).toMatchObject({ atMs: beats[1]!.startMs + TABLE_MOTION.dropMs, drop: true });
  });

  it('as suas do Equipar só achatam com o rascunho à vista, e caem sem ele', () => {
    const placed: GameEvent = { type: 'CardsPlaced', player: 'p1', placements: [{ card: num('n1'), destination: 'ATK' }] };
    const beats = beatsOf(TURN, placed);
    const at = beats[1]!.startMs + TABLE_MOTION.dropMs;
    expect(landingsOf(beats, 'p1', true).get('n1')).toMatchObject({ atMs: at, drop: false });
    expect(landingsOf(beats, 'p1', false).get('n1')).toMatchObject({ atMs: at, drop: true });
  });

  it('as do Bot no Equipar caem', () => {
    const placed: GameEvent = { type: 'CardsPlaced', player: 'p2', placements: [{ card: num('n2'), destination: 'DEF' }] };
    expect(landingsOf(beatsOf(placed), 'p1', true).get('n2')).toMatchObject({ atMs: TABLE_MOTION.dropMs, drop: true });
  });

  it('a carta da Compra extra só aparece quando a cópia chega do centro, depois da que sai; a que vai ao cemitério não pousa, a lápide a segura', () => {
    const paced = (...events: GameEvent[]) => buildTimeline(events, { ...LIVE, viewer: 'p1' });
    const beats = paced({ type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [num('sai')] }, { type: 'ExtraPlaced', player: 'p1', card: num('n9'), row: 'DEF' });
    expect(beats[1]!.startMs).toBeGreaterThan(0);
    expect(landingsOf(beats, 'p1', false).get('n9')).toMatchObject({ atMs: beats[1]!.startMs + PACE_MS.ExtraPlaced!, drop: false, snap: true });
    const toGrave: GameEvent[] = [
      { type: 'ExtraPlaced', player: 'p1', card: num('n9') },
      { type: 'LuckSpecialUsed', player: 'p2', card: face('q9', 'Q'), role: 'Q', outcome: 'RETURNED', source: 'EXTRA_DRAW' },
    ];
    for (const event of toGrave) {
      expect(extraCardOf(event)).not.toBeNull();
      expect(landingsOf(paced(event), 'p1', false).size).toBe(0);
    }
    // Com movimento reduzido nada voa: a carta de verdade já está lá no começo da batida.
    expect(landingsOf(paced({ type: 'ExtraPlaced', player: 'p1', card: num('n9'), row: 'DEF' }), 'p1', false, true).get('n9')).toMatchObject({ atMs: 0, snap: true });
    // A do Slot que voltou não sai do centro: a cena dele já a mostrou.
    expect(extraCardOf({ type: 'LuckSpecialUsed', player: 'p2', card: face('q9', 'Q'), role: 'Q', outcome: 'RETURNED' })).toBeNull();
  });

  it('a numérica roubada voa da fileira do outro e pousa depois da mola, sem recuo', () => {
    const stolen: GameEvent = { type: 'CardStolen', player: 'p1', from: 'p2', card: num('n3'), fromRow: 'ATK', toRow: 'ATK', ace: face('a1', 'A') };
    expect(landingsOf(beatsOf(stolen), 'p1', false).get('n3')).toMatchObject({ atMs: TABLE_MOTION.landAfterMs, drop: false });
  });
});

describe('a carta da Compra extra que não coube (regras 20)', () => {
  const drawn: GameEvent = { type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: num('n9') };
  const before = num('antes');

  it('a lápide segue com a carta e a conta de antes até a comprada chegar', () => {
    const beats = beatsOf(drawn, { type: 'ExtraPlaced', player: 'p1', card: num('n9') });
    const pile = [num('fundo'), before, num('n9')];
    expect([0, 1, 2].map((index) => discardHeld(beats, index, pile, false))).toEqual([{ top: before, count: 2 }, { top: before, count: 2 }, null]);
    expect([0, 1].map((index) => discardHeld(beats, index, pile, true))).toEqual([{ top: before, count: 2 }, null]);
    expect(discardHeld(beats, 0, [num('n9')], false)).toEqual({ top: null, count: 0 });
  });

  it('a que entrou na fileira não segura nada, e o cemitério vazio também não', () => {
    const beats = beatsOf(drawn, { type: 'ExtraPlaced', player: 'p1', card: num('n9'), row: 'DEF' });
    expect(discardHeld(beats, 0, [before, num('n9')], false)).toBeNull();
    expect(discardHeld(beats, 0, [], false)).toBeNull();
  });
});

describe('a poeira do pouso cabe num teto por batida (§11)', () => {
  it('uma carta sozinha solta 5 puffs; as quatro do Equipar, que pousam juntas, 2 cada', () => {
    expect(landingsOf(beatsOf(TURN, buff('p1')), 'p1', false).get('j1')).toMatchObject({ dust: 5 });
    const placements = ['n1', 'n2', 'n3', 'n4'].map((id) => ({ card: num(id), destination: 'ATK' as const }));
    const landings = landingsOf(beatsOf({ type: 'CardsPlaced', player: 'p2', placements }), 'p1', false);
    expect(['n1', 'n2', 'n3', 'n4'].map((id) => landings.get(id)!.dust)).toEqual([2, 2, 2, 2]);
    expect(dustPerCard(4) * 4).toBeLessThanOrEqual(TABLE_MOTION.dustBudget);
  });
});

describe('as cartas que saem para o cemitério (E2, E5)', () => {
  it('4 K da Guarda quebrada: os 4 estouram', () => {
    const ks = ['k1', 'k2', 'k3', 'k4'].map((id) => face(id, 'K'));
    const leaving = leavingOf(beatsOf({ type: 'GuardBroken', player: 'p2', cards: ks }));
    expect([...leaving.values()].map((l) => l.shatter)).toEqual([true, true, true, true]);
  });

  it('a Armadilha: o A sai sem estourar, o alvo estoura', () => {
    const trap: GameEvent = { type: 'TrapUsed', player: 'p1', card: face('a1', 'A'), target: face('j9', 'J'), targetOwner: 'p2' };
    const leaving = leavingOf(beatsOf(TURN, trap));
    expect(leaving.get('a1')).toMatchObject({ shatter: false });
    expect(leaving.get('j9')).toMatchObject({ shatter: true });
  });

  it('a fileira gasta sai sem estourar, na batida dela', () => {
    const beats = beatsOf(TURN, { type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1'), num('n2')] });
    expect(leavingOf(beats).get('n2')).toMatchObject({ startMs: beats[1]!.startMs, shatter: false });
  });

  it('as cenas desenham as delas: a Devastação e o Reflect não dão cópias', () => {
    const fallen: GameEvent = { type: 'RowDevastated', player: 'p2', row: 'ATK', cards: [num('n1')], reflected: false };
    const reflect: GameEvent = { type: 'ReflectPlayed', player: 'p2', reflect: { k: face('k1'), j: face('j1', 'J'), q: face('q1', 'Q') }, against: 'ATTACK' };
    expect(leavingOf(beatsOf(fallen, reflect)).size).toBe(0);
  });
});

describe('as vizinhas esperam a batida da carta que sai', () => {
  it('a carta da frente da Defesa sai: as outras da Defesa esperam, as do Ataque não', () => {
    const { view } = scenarioAt({ self: { defenseRow: [4, 6], attackRow: [9] } });
    const beats = beatsOf(TURN, { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [num('fora')] });
    const shifts = shiftDelaysOf(beats, view);
    // A carta gasta voa em curva (2026-12-11): as vizinhas esperam ela descolar.
    const lifted = beats[1]!.startMs + Math.round(ROW_EXIT.liftAtMs + 0.35 * ROW_EXIT.flightMs);
    expect(shifts.get('x-p1-DEF-0')).toBe(lifted);
    expect(shifts.get('x-p1-DEF-1')).toBe(lifted);
    expect(shifts.has('x-p1-ATK-0')).toBe(false);
  });

  it('o seu J sai da mão: as outras da mão esperam', () => {
    const { view } = scenarioAt({ self: { hand: ['Q', 'A'] } });
    const beats = beatsOf(TURN, buff('p1'));
    const shifts = shiftDelaysOf(beats, view);
    expect(view.self.hand.map((card) => shifts.get(card.id))).toEqual([beats[1]!.startMs, beats[1]!.startMs]);
  });

  it('2 K de 4 quebram: os 2 que ficam na Guarda esperam', () => {
    const { view } = scenarioAt({ opponent: { guard: ['K', 'K'] } });
    const beats = beatsOf(TURN, { type: 'GuardBroken', player: 'p2', cards: [face('k8'), face('k9')] });
    const shifts = shiftDelaysOf(beats, view);
    expect(view.opponent.guard.map((card) => shifts.get(card.id))).toEqual([beats[1]!.startMs, beats[1]!.startMs]);
  });
});

describe('os cacos por carta', () => {
  it('cabem no teto de 40 por batida', () => {
    expect([1, 4, 5].map(shardsPerCard)).toEqual([10, 10, 8]);
  });
});

describe('o teto de decisão não muda (§8)', () => {
  it('uma jogada seguida do golpe: a saída de fileira fica inteira (fora do teto) e o resto cabe em 1 s (2026-12-11)', () => {
    const events: GameEvent[] = [
      buff('p1'),
      { type: 'AttackDeclared', player: 'p1' },
      { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 50, defense: 10, damage: 40 },
      { type: 'CardsRemovedFromRow', player: 'p1', row: 'ATK', cards: [num('n1')] },
      { type: 'TurnStarted', player: 'p2' },
    ];
    const beats = buildTimeline(events, { ...LIVE, decisionPending: true });
    expect(beats[3]!.durationMs).toBe(ROW_EXIT.beatMs);
    expect(timelineMs(beats) - ROW_EXIT.beatMs).toBeLessThanOrEqual(DECISION_CAP_MS);
  });
});

describe('o momento da especial do oponente na mesa (bloco A do playtest, ponto 1)', () => {
  const seen = (...events: GameEvent[]): Beat[] => buildTimeline(events, { ...LIVE, viewer: 'p1' });

  it('a Guarda do Bot aparece no impacto, de uma vez: a cópia do momento chega nela', () => {
    const beats = seen({ type: 'GuardPlayed', player: 'p2', cards: [face('k1'), face('k2')] });
    const landings = landingsOf(beats, 'p1', false);
    expect(landings.get('k1')).toMatchObject({ atMs: 1_600, drop: false, snap: true });
    expect(landings.get('k2')).toMatchObject({ atMs: 1_600, drop: false, snap: true });
    expect(delaysOf(beats).get('k1')).toBe(1_600);
  });

  it('a Armadilha do Bot no seu J: o J sai no impacto, com estouro; o A dele não está na mesa', () => {
    const trap: GameEvent = { type: 'TrapUsed', player: 'p2', card: face('a1', 'A'), target: face('j9', 'J'), targetOwner: 'p1' };
    const leaving = leavingOf(seen(TURN, trap));
    expect(leaving.get('j9')).toEqual({ startMs: PACE_MS.TurnStarted! + 1_600, shatter: true });
    expect(leaving.has('a1')).toBe(false);
  });

  it('o Roubo do Bot: a numérica espera o impacto para voar, e pousa depois da mola', () => {
    const stolen: GameEvent = { type: 'CardStolen', player: 'p2', from: 'p1', card: num('n3'), fromRow: 'DEF', toRow: 'ATK', ace: face('a1', 'A') };
    const beats = seen(stolen);
    expect(delaysOf(beats).get('n3')).toBe(1_600);
    expect(landingsOf(beats, 'p1', false).get('n3')).toMatchObject({ atMs: 1_600 + TABLE_MOTION.landAfterMs, drop: false });
    expect(leavingOf(beats).has('a1')).toBe(false);
    // O Ás dele, no topo do cemitério, só aparece quando a cópia do momento chega lá (a revisão final achou dois Ás à vista).
    expect(landingsOf(beats, 'p1', false).get('a1')).toMatchObject({ atMs: 1_600 + TABLE_MOTION.exitMs, drop: false, snap: true });
  });

  it('a cauda do impacto que o protocolo dá a quem age logo depois cobre o racha, o tremor e a ida da carta ao cemitério', () => {
    expect(MOMENT_TAIL_MS).toBeGreaterThanOrEqual(TABLE_MOTION.crackShakeMs + TABLE_MOTION.exitMs);
  });

  it('as vizinhas do alvo esperam o impacto', () => {
    const { view } = scenarioAt({ self: { attackBuffs: ['J'] } });
    const trap: GameEvent = { type: 'TrapUsed', player: 'p2', card: face('a1', 'A'), target: face('j9', 'J'), targetOwner: 'p1' };
    const shifts = shiftDelaysOf(seen(trap), view);
    expect(view.self.attackBuffs.map((card) => shifts.get(card.id))).toEqual([1_600]);
  });

  it('a sua jogada segue igual: o J voa da mão e pousa depois do recuo e da mola', () => {
    const beats = seen(TURN, buff('p1'));
    expect(landingsOf(beats, 'p1', false).get('j1')).toMatchObject({ atMs: beats[1]!.startMs + 510, drop: false });
    expect(landingsOf(beats, 'p1', false).get('j1')?.snap).toBeUndefined();
  });
});


describe('a especial que o Slot da Sorte entrega (a roleta voa até a zona)', () => {
  const king = face('k1');
  const slotEvents = (special: SpecialCard): GameEvent[] => [
    { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: special, pool: [special.id, 'n2'] },
    { type: 'LuckSpecialUsed', player: 'p1', card: special, role: 'K', outcome: 'EQUIPPED' },
    { type: 'GuardPlayed', player: 'p1', cards: [special] },
  ];

  it('o K assenta na Guarda logo que a cena da roleta acaba, sem esperar o fim da batida dele (a carta voada sai com a cena)', () => {
    const beats = buildTimeline(slotEvents(king), { ...LIVE, viewer: 'p1' });
    const guard = beats.find((beat) => beat.event.type === 'GuardPlayed')!;
    expect(guard.fromGrave?.id).toBe('k1');
    expect(guard.reeled).toBe(true);
    const slotEnd = beats[0]!.startMs + beats[0]!.durationMs;
    expect(landingsOf(beats, 'p1', false).get('k1')).toMatchObject({ atMs: slotEnd, drop: false, snap: true });
  });

  it('para quem assiste, a Guarda do dono segue momento, com a duração do protocolo, mas o K assenta quando a cena acaba', () => {
    const beats = buildTimeline(slotEvents(king), { ...LIVE, viewer: 'p2' });
    const guard = beats.find((beat) => beat.event.type === 'GuardPlayed')!;
    expect(guard.kind).toBe('moment');
    expect(guard.durationMs).toBe(SPECIAL_MOMENT_MS.first);
    expect(guard.reeled).toBe(true);
    const slotEnd = beats[0]!.startMs + beats[0]!.durationMs;
    expect(landingsOf(beats, 'p2', false).get('k1')).toMatchObject({ atMs: slotEnd, drop: false, snap: true });
  });

  it('o K devolvido pela roleta não vai à Guarda: nada a assentar nem a marcar', () => {
    const returned: GameEvent[] = [
      { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: king, pool: ['k1', 'n2'] },
      { type: 'LuckSpecialUsed', player: 'p1', card: king, role: 'K', outcome: 'RETURNED' },
    ];
    const beats = buildTimeline(returned, { ...LIVE, viewer: 'p1' });
    expect(beats.some((beat) => beat.reeled)).toBe(false);
    expect(landingsOf(beats, 'p1', false).has('k1')).toBe(false);
  });

  it('a especial da Ressurreição S+ (sem a roleta) segue assentando no fim da batida dela', () => {
    const events: GameEvent[] = [
      { type: 'SpecialResurrected', player: 'p1', card: king, role: 'K', outcome: 'EQUIPPED' },
      { type: 'GuardPlayed', player: 'p1', cards: [king] },
    ];
    const beats = buildTimeline(events, { ...LIVE, viewer: 'p1' });
    const guard = beats.find((beat) => beat.event.type === 'GuardPlayed')!;
    expect(guard.fromGrave?.id).toBe('k1');
    expect(landingsOf(beats, 'p1', false).get('k1')).toMatchObject({ atMs: guard.startMs + guard.durationMs, snap: true });
  });
});

describe('a carta que sai da fileira voa em curva (2026-12-11, saída ao cemitério)', () => {
  const front = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({ type: 'CardsRemovedFromRow', player, row, cards: [num(id)] });
  const DAMAGE: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 9, defense: 4, damage: 5 };

  it('a carta da frente gasta voa em curva, sem véu, no passo da corrida inteira (as duas saídas)', () => {
    const beats = beatsOf(TURN, front('p1', 'ATK', 'n1'), front('p2', 'DEF', 'n2'), TURN);
    const leaving = leavingOf(beats);
    expect(leaving.get('n1')).toEqual({ startMs: beats[1]!.startMs, shatter: false, curve: { pace: 1 } });
    expect(leaving.get('n2')).toEqual({ startMs: beats[2]!.startMs, shatter: false, curve: { pace: 1 } });
  });

  it('a trocada no Equipar voa em curva e pousa até o fim da linha do tempo (o voo encolhe para caber)', () => {
    const placed: GameEvent = { type: 'CardsPlaced', player: 'p1', placements: [{ card: num('novo'), destination: 'REPLACE_LAST_ATK', replaced: num('velho') }] };
    const beats = beatsOf(TURN, placed);
    const end = beats.at(-1)!.startMs + beats.at(-1)!.durationMs;
    const velho = leavingOf(beats).get('velho')!;
    expect(velho).toMatchObject({ shatter: false, curve: {} });
    const flightMs = ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs;
    expect(velho.startMs + velho.curve!.pace * flightMs).toBeLessThanOrEqual(end);
    expect(velho.curve!.pace).toBeLessThanOrEqual(1);
  });

  it('o K da Guarda segue estourando, sem curva', () => {
    const leaving = leavingOf(beatsOf(TURN, { type: 'GuardBroken', player: 'p2', cards: [face('k1')] }));
    expect(leaving.get('k1')).toEqual({ startMs: BEAT_MS.banner, shatter: true });
    // O K que segura o golpe quebra no contato da carta que cruza a mesa.
    const beats = beatsOf(TURN, { type: 'GuardBroken', player: 'p2', cards: [face('k1')] });
    expect(leavingOf(beats, new Map([[beats[1]!, { hitMs: 290 }]])).get('k1')).toEqual({ startMs: BEAT_MS.banner + 290, shatter: true });
  });

  it('com decisão pendente, a saída fica fora do teto: o voo é inteiro (pace 1)', () => {
    const beats = buildTimeline([DAMAGE, front('p1', 'ATK', 'n1'), front('p2', 'DEF', 'n2')], { ...LIVE, decisionPending: true });
    expect(leavingOf(beats).get('n1')!.curve!.pace).toBe(1);
  });

  it('as vizinhas da carta gasta esperam ela descolar para fechar o buraco', () => {
    const { view } = scenarioAt({ self: { attackRow: [4, 6] } });
    const beats = beatsOf(TURN, front('p1', 'ATK', 'fora'));
    const lift = ROW_EXIT.liftAtMs + 0.35 * ROW_EXIT.flightMs;
    expect(shiftDelaysOf(beats, view).get('x-p1-ATK-0')).toBe(beats[1]!.startMs + Math.round(lift));
  });
});

describe('a sua especial vai à mesa em curva (2026-12-12)', () => {
  const SEEN = { ...LIVE, viewer: 'p1' } as const;
  const guard: GameEvent = { type: 'GuardPlayed', player: 'p1', cards: [face('k1'), face('k2')] };

  it('o voo inteiro cabe na folga do protocolo', () => {
    expect(ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs).toBeLessThanOrEqual(SPECIAL_EQUIP_MS);
    expect(arrivalEndMs(100) - arrivalTouchMs(100)).toBe(ROW_EXIT.settleMs);
  });

  it('a sua J e os seus K chegam; a do oponente e a que voltou do cemitério, não', () => {
    const beats = buildTimeline([TURN, buff('p1'), guard, buff('p2', 'j2')], SEEN);
    expect([...arrivalsOf(beats, 'p1')]).toEqual([['j1', beats[1]!.startMs], ['k1', beats[2]!.startMs], ['k2', beats[2]!.startMs]]);
    const q = face('q', 'Q');
    const back = buildTimeline([{ type: 'SpecialResurrected', player: 'p1', card: q, role: 'Q', outcome: 'EQUIPPED' }, { type: 'BuffPlayed', player: 'p1', card: q, as: 'Q' }], SEEN);
    expect(arrivalsOf(back, 'p1').size).toBe(0);
  });

  it('no treino a batida dura o voo inteiro, fora do teto; online, o momento que o oponente vê (mais longo)', () => {
    const live = buildTimeline([buff('p1')], { ...SEEN, decisionPending: true });
    expect(live[0]!.durationMs).toBe(SPECIAL_EQUIP_MS);
    const online = buildTimeline([buff('p1')], { ...SEEN, decisionPending: true, holdOwnMoments: true });
    expect(online[0]!.durationMs).toBe(SPECIAL_MOMENT_MS.first);
  });

  it('com movimento reduzido, no catchUp, sem lado e na especial que volta do cemitério, a batida não cresce', () => {
    expect(buildTimeline([buff('p1')], { ...SEEN, reducedMotion: true })[0]!.durationMs).toBe(BEAT_MS.move);
    expect(buildTimeline([buff('p1')], { ...SEEN, mode: 'catchUp' })[0]!.durationMs).toBeLessThan(SPECIAL_EQUIP_MS);
    expect(buildTimeline([buff('p1')], LIVE)[0]!.durationMs).toBe(BEAT_MS.move);
    const q = face('q', 'Q');
    const back = buildTimeline([{ type: 'SpecialResurrected', player: 'p1', card: q, role: 'Q', outcome: 'EQUIPPED' }, { type: 'BuffPlayed', player: 'p1', card: q, as: 'Q' }], SEEN);
    expect(back[1]!.durationMs).toBeLessThan(SPECIAL_EQUIP_MS);
  });

  it('as vizinhas da mão esperam a carta descolar para fechar o buraco', () => {
    const { view } = scenarioAt({ self: { hand: ['K', 'A'] } });
    const beats = buildTimeline([TURN, buff('p1')], SEEN);
    const lift = Math.round(ROW_EXIT.liftAtMs + 0.35 * ROW_EXIT.flightMs);
    const neighbour = view.self.hand[0]!.id;
    expect(shiftDelaysOf(beats, view, arrivalsOf(beats, 'p1')).get(neighbour)).toBe(beats[1]!.startMs + lift);
    expect(shiftDelaysOf(beats, view).get(neighbour)).toBe(beats[1]!.startMs);
  });
});

describe('a revelação do Equipar do oponente voa (o ritmo de leitura, 2026-12-14)', () => {
  const LIVE_P1 = { mode: 'live', reducedMotion: false, decisionPending: true, viewer: 'p1' } as const;
  const placed = (player: 'p1' | 'p2', count: number, replacedAt = -1): GameEvent => ({
    type: 'CardsPlaced',
    player,
    placements: Array.from({ length: count }, (_, i) => ({
      card: num(`${player}-n${i}`),
      destination: 'ATK' as const,
      ...(i === replacedAt ? { replaced: num(`${player}-velha`) } : {}),
    })),
  });

  it('revealsOf: as do outro, escalonadas; as suas e a trocada (a velha, que vai ao cemitério) não', () => {
    const beats = buildTimeline([placed('p1', 2), placed('p2', 3, 1)], LIVE_P1);
    const start = beats[1]!.startMs;
    expect([...revealsOf(beats, 'p1')]).toEqual([['p2-n0', start], ['p2-n1', start + REVEAL.staggerMs], ['p2-n2', start + 2 * REVEAL.staggerMs]]);
  });

  it('o voo da revelação cabe na batida dela, a última carta inclusive', () => {
    expect(REVEAL.liftAtMs + REVEAL.flightMs + REVEAL.settleMs).toBeLessThanOrEqual(REVEAL_FLIGHT_MS);
    const [beat] = buildTimeline([placed('p2', 4)], LIVE_P1);
    const last = Math.max(...revealsOf([beat!], 'p1').values());
    expect(revealEndMs(last)).toBeLessThanOrEqual(beat!.startMs + beat!.durationMs);
  });

  it('no catchUp e sem quem vê, nada voa: a batida não ganhou o tempo de leitura', () => {
    expect(revealsOf(buildTimeline([placed('p2', 2)], { ...LIVE_P1, mode: 'catchUp' }), 'p1').size).toBe(0);
    expect(revealsOf(buildTimeline([placed('p2', 2)], LIVE), 'p1').size).toBe(0);
  });
});

describe('o cemitério vira monte à vista (o ritmo de leitura, 2026-12-14)', () => {
  const LIVE_P1 = { mode: 'live', reducedMotion: false, decisionPending: true, viewer: 'p1' } as const;
  const exit = (player: 'p1' | 'p2', row: 'ATK' | 'DEF', id: string): GameEvent => ({ type: 'CardsRemovedFromRow', player, row, cards: [num(id)] });
  const reshuffled = (count: number): GameEvent => ({ type: 'DeckReshuffled', count });

  it('reshuffleOf: a batida do reembaralhar, até 6 versos, e o cemitério como estava', () => {
    const beats = buildTimeline([reshuffled(40)], LIVE_P1);
    expect(reshuffleOf(beats)).toEqual({ startMs: beats[0]!.startMs, backs: RESHUFFLE.backs, graveCount: 40, graveTop: null });
    expect(reshuffleOf(buildTimeline([reshuffled(2)], LIVE_P1))?.backs).toBe(2);
  });

  it('reshuffleOf: o topo é a última carta que caiu no mesmo passo; sem nenhuma, o topo de antes', () => {
    const beats = buildTimeline([exit('p2', 'ATK', 'n7'), exit('p1', 'DEF', 'n3'), reshuffled(12)], LIVE_P1);
    expect(reshuffleOf(beats)?.graveTop?.id).toBe('n3');
    expect(reshuffleOf(buildTimeline([reshuffled(5)], LIVE_P1), num('antes'))?.graveTop?.id).toBe('antes');
    // A que cai depois do reembaralhar já é do cemitério novo.
    expect(reshuffleOf(buildTimeline([exit('p2', 'ATK', 'n7'), reshuffled(3), exit('p1', 'DEF', 'n3')], LIVE_P1))?.graveTop?.id).toBe('n7');
  });

  it('no catchUp nada voa, e o voo dos versos cabe na batida', () => {
    expect(reshuffleOf(buildTimeline([reshuffled(9)], { ...LIVE_P1, mode: 'catchUp' }))).toBeNull();
    expect((RESHUFFLE.backs - 1) * RESHUFFLE.staggerMs + RESHUFFLE.liftAtMs + RESHUFFLE.flightMs + RESHUFFLE.settleMs).toBeLessThanOrEqual(RESHUFFLE_MS);
  });
});
