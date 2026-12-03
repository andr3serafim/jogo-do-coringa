// O Roubo S+ na mesa (spec 2026-12-03-roubo-s-mais §6 e §8, a Lâmina; §8.1, o ritmo e a luz): as fases, a batida dos dois lados, o pouso,
// a viagem da carta roubada, as saídas e o som.
import type { GameEvent, SpecialCard } from '@coringa/engine';
import { MOMENT_TAIL_MS, SUPER_STEAL_MS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { bannerBeatAt, delaysOf } from '../../src/model/effects.ts';
import { cueOf } from '../../src/model/sound.ts';
import { SUPER_STEAL_AT, SUPER_STEAL_MOTION, superStealCues } from '../../src/model/super-steal-motion.ts';
import { flightsOf, landingsOf, leavingOf, recoilsOf, shiftDelaysOf, TABLE_MOTION } from '../../src/model/table-motion.ts';
import { buildTimeline, type TimelineOptions } from '../../src/model/timeline.ts';
import { scenarioAt } from '../fixtures.ts';

const face = (id: string, kind: SpecialCard['kind']): SpecialCard => ({ id, kind, suit: 'ouros' });
const LIVE = { mode: 'live', reducedMotion: false, decisionPending: true } as const;
const ME: TimelineOptions = { ...LIVE, viewer: 'p1' };
/** O Roubo S+ de `player` no J (ou na Q) do outro. */
const superSteal = (player: 'p1' | 'p2', as: 'J' | 'Q' = 'J'): GameEvent => ({
  type: 'BuffStolen',
  player,
  from: player === 'p1' ? 'p2' : 'p1',
  card: face('alvo', as),
  as,
  aces: [face('a1', 'A'), face('a2', 'WILD')],
});
const TURN: GameEvent = { type: 'TurnStarted', player: 'p1' };

describe('as fases da Lâmina', () => {
  it('somam o tempo do protocolo: 2,4 s (D11, 3ª rodada: o Carrossel)', () => {
    const { riseMs, fuseMs, strikeMs, landMs, spinMs, apartMs, collideMs, holdMs, travelMs } = SUPER_STEAL_MOTION;
    expect(riseMs + fuseMs + strikeMs + landMs).toBe(SUPER_STEAL_MS);
    expect(SUPER_STEAL_MS).toBe(2_400);
    // Subir não tão lento; girar 2× muito rápido; afastar não tão rápido; colidir rápido; a pausa do selo; o arco; a viagem.
    expect({ riseMs, spinMs, apartMs, collideMs, holdMs, strikeMs, travelMs }).toEqual({
      riseMs: 420,
      spinMs: 360,
      apartMs: 280,
      collideMs: 110,
      holdMs: 120,
      strikeMs: 250,
      travelMs: 800,
    });
    expect(fuseMs).toBe(spinMs + apartMs + collideMs + holdMs);
  });

  it('os instantes: o giro, o afastar, a colisão (o encaixe), o golpe e a chegada, com a folga de 60 ms no fim', () => {
    expect(SUPER_STEAL_AT).toEqual({ fuseAt: 420, apartAt: 780, collideAt: 1_060, lockAt: 1_170, strikeAt: 1_290, impactAt: 1_540, arriveAt: 2_340 });
    expect(SUPER_STEAL_MS - SUPER_STEAL_AT.arriveAt).toBe(60);
  });

  it('o som: a fusão desliza até o encaixe (o clarão), e o pouso bate quando a carta roubada chega', () => {
    expect(superStealCues()).toEqual([
      { cue: 'fusao', atMs: SUPER_STEAL_AT.lockAt - SUPER_STEAL_MOTION.glideMs },
      { cue: 'pouso', atMs: SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs },
    ]);
  });
});

describe('a batida do Roubo S+', () => {
  it('quem rouba também assiste, no treino: momento sem teto, com o impacto no fim do golpe e a chegada no fim da viagem', () => {
    const [, beat] = buildTimeline([TURN, superSteal('p1')], ME);
    expect(beat).toMatchObject({ kind: 'moment', durationMs: SUPER_STEAL_MS });
    expect(beat!.moment).toEqual({
      flyAtMs: beat!.startMs + SUPER_STEAL_AT.strikeAt,
      impactAtMs: beat!.startMs + SUPER_STEAL_AT.impactAt,
      arriveAtMs: beat!.startMs + SUPER_STEAL_AT.arriveAt,
      own: true,
    });
  });

  it('a vítima vê o mesmo momento, sem a marca de quem roubou', () => {
    const [beat] = buildTimeline([superSteal('p2')], ME);
    expect(beat).toMatchObject({ kind: 'moment', durationMs: SUPER_STEAL_MS });
    expect(beat!.moment).toEqual({ flyAtMs: SUPER_STEAL_AT.strikeAt, impactAtMs: SUPER_STEAL_AT.impactAt, arriveAtMs: SUPER_STEAL_AT.arriveAt });
  });

  it('online, a de quem roubou segura também a cauda, com as fases no mesmo lugar', () => {
    const [beat] = buildTimeline([superSteal('p1')], { ...ME, holdOwnMoments: true });
    expect(beat).toMatchObject({ kind: 'moment', durationMs: SUPER_STEAL_MS + MOMENT_TAIL_MS });
    expect(beat!.moment!.impactAtMs).toBe(SUPER_STEAL_AT.impactAt);
  });

  it('com movimento reduzido segue momento (a placa e o tempo do relógio)', () => {
    expect(buildTimeline([superSteal('p2')], { ...ME, reducedMotion: true })[0]).toMatchObject({ kind: 'moment', durationMs: SUPER_STEAL_MS });
  });

  it('na reconexão e sem quem vê, é a faixa de sempre', () => {
    expect(buildTimeline([superSteal('p2')], { ...ME, mode: 'catchUp' })[0]).toMatchObject({ kind: 'banner', moment: null });
    expect(buildTimeline([superSteal('p2')], LIVE)[0]).toMatchObject({ kind: 'banner', moment: null });
  });

  it('a faixa fica com quem roubou; a vítima tem a placa', () => {
    expect(bannerBeatAt(buildTimeline([superSteal('p1')], ME), 0, false)).not.toBeNull();
    expect(bannerBeatAt(buildTimeline([superSteal('p2')], ME), 0, false)).toBeNull();
  });

  it('as cartas esperam o impacto para se mexer', () => {
    const beats = buildTimeline([TURN, superSteal('p1')], ME);
    const impact = beats[1]!.moment!.impactAtMs;
    expect(delaysOf(beats).get('alvo')).toBe(impact);
    expect(delaysOf(beats).get('a1')).toBe(impact);
  });

  it('o som do começo é o sopro da carta, dos dois lados', () => {
    for (const player of ['p1', 'p2'] as const) expect(cueOf(buildTimeline([superSteal(player)], ME)[0]!, 'p1')).toBe('carta');
  });
});

describe('a mesa no Roubo S+', () => {
  for (const player of ['p1', 'p2'] as const) {
    it(`a carta roubada pousa nos Bônus de quem roubou no fim da viagem, e os Ases aparecem no cemitério quando a cópia chega (${player} rouba)`, () => {
      const beats = buildTimeline([TURN, superSteal(player)], ME);
      const { impactAtMs: impact, arriveAtMs: arrive } = beats[1]!.moment!;
      const landings = landingsOf(beats, 'p1', false);
      expect(landings.get('alvo')).toMatchObject({ atMs: arrive, drop: false });
      expect(landings.get('alvo')!.snap).toBeUndefined();
      for (const ace of ['a1', 'a2']) expect(landings.get(ace)).toMatchObject({ atMs: impact + TABLE_MOTION.exitMs, drop: false, snap: true });
      // A viagem acaba dentro da batida: o fim das batidas remede a mesa e cortaria o voo no meio.
      expect(arrive).toBeLessThanOrEqual(beats[1]!.startMs + SUPER_STEAL_MS);
    });

    it(`a carta roubada viaja num voo próprio, do golpe à chegada (${player} rouba)`, () => {
      expect(flightsOf(buildTimeline([TURN, superSteal(player)], ME))).toEqual(new Map([['alvo', SUPER_STEAL_MOTION.travelMs]]));
    });

    it(`nada estoura nem sai em cópia: quem leva o Ás fundido ao cemitério é a camada (${player} rouba)`, () => {
      expect(leavingOf(buildTimeline([superSteal(player)], ME)).size).toBe(0);
    });
  }

  it('sem momento (reconexão), a carta roubada desliza com a mola de sempre', () => {
    expect(flightsOf(buildTimeline([superSteal('p2')], { ...ME, mode: 'catchUp' })).size).toBe(0);
  });

  it('os seus Ases não recuam: as cópias saem do lugar deles', () => {
    expect(recoilsOf(buildTimeline([superSteal('p1')], ME), 'p1').size).toBe(0);
  });

  it('as vizinhas da carta roubada e as da sua mão esperam o impacto para deslizar', () => {
    const { view } = scenarioAt({ self: { hand: ['K'] }, opponent: { attackBuffs: ['J'] } });
    const beats = buildTimeline([TURN, superSteal('p1')], ME);
    const shifts = shiftDelaysOf(beats, view);
    const impact = beats[1]!.moment!.impactAtMs;
    expect([...view.opponent.attackBuffs, ...view.self.hand].map((card) => shifts.get(card.id))).toEqual([impact, impact]);
  });
});
