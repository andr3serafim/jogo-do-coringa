// A Lâmina, a animação do Roubo S+ na mesa (spec 2026-12-03-roubo-s-mais §6.1 e §8): dos dois lados, as fases, a placa só da vítima, a
// faixa de quem roubou, o som e o movimento reduzido.
import type { GameEvent, SpecialCard } from '@coringa/engine';
import { SUPER_STEAL_MS } from '@coringa/protocol';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Cue } from '../../src/model/sound.ts';
import { SUPER_STEAL_AT, SUPER_STEAL_MOTION } from '../../src/model/super-steal-motion.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { forgetScenes, loadScenes } from '../../src/ui/anim/scenes-loader.ts';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import type { ViewSpec } from '../fixtures.ts';
import { advance, cleanup, connect, emit, MINE, mount, stage, THEIRS } from './anim-harness.tsx';

afterEach(cleanup);

const ALVO: SpecialCard = { id: 'alvo', kind: 'J', suit: 'paus' };
const AS1: SpecialCard = { id: 'as1', kind: 'A', suit: 'copas' };
const AS2: SpecialCard = { id: 'as2', kind: 'A', suit: 'paus' };
const steal = (player: 'p1' | 'p2'): GameEvent => ({ type: 'BuffStolen', player, from: player === 'p1' ? 'p2' : 'p1', card: ALVO, as: 'J', aces: [AS1, AS2] });

/** Duda rouba o seu J. */
const VICTIM_BEFORE: ViewSpec = { ...THEIRS, self: { ...THEIRS.self, attackBuffs: [ALVO] } };
const VICTIM_AFTER: ViewSpec = {
  ...THEIRS,
  self: { ...THEIRS.self, attackBuffs: [] },
  opponent: { ...THEIRS.opponent, hand: ['K'], attackBuffs: ['J', ALVO] },
  graveyard: [3, 5, 8, AS1, AS2],
};
/** Você rouba o J de Duda. */
const THIEF_BEFORE: ViewSpec = { ...MINE, self: { ...MINE.self, hand: [AS1, AS2, 'K'] }, opponent: { ...MINE.opponent, attackBuffs: [ALVO] } };
const THIEF_AFTER: ViewSpec = {
  ...MINE,
  self: { ...MINE.self, hand: ['K'], attackBuffs: ['J', 'WILD', ALVO] },
  opponent: { ...MINE.opponent, attackBuffs: [] },
  graveyard: [3, 5, 8, AS1, AS2],
};

const layer = (root: HTMLElement) => root.querySelector('[data-momento="BuffStolen"]');
const plate = (root: HTMLElement) => root.querySelector('[data-placa-momento]');

describe('a Lâmina, do lado da vítima', () => {
  it('as fases, a placa até o golpe, e a camada sai com o pouso da carta roubada', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'rise');
    expect(plate(m.container)).toHaveTextContent('Duda rouba o seu J♣ com o Roubo S+');
    expect(plate(m.container)).toHaveAttribute('data-visivel', 'true');
    // Os Ases saem dos versos dele: duas cópias, e o verso que vira.
    expect(m.container.querySelectorAll('[data-lamina-as]')).toHaveLength(2);
    expect(m.container.querySelector('[data-momento-verso]')).not.toBeNull();
    advance(SUPER_STEAL_AT.fuseAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'fuse');
    advance(SUPER_STEAL_AT.strikeAt - SUPER_STEAL_AT.fuseAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'strike');
    advance(SUPER_STEAL_AT.impactAt - SUPER_STEAL_AT.strikeAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'land');
    expect(plate(m.container)).not.toHaveAttribute('data-visivel');
    const end = SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs;
    advance(end - SUPER_STEAL_AT.impactAt - 1);
    expect(layer(m.container)).not.toBeNull();
    // A placa não volta depois do golpe.
    expect(plate(m.container)).not.toHaveAttribute('data-visivel');
    advance(1);
    expect(layer(m.container)).toBeNull();
  });

  it('sem luz dourada (2ª rodada do autor): nem halo, raios, clarão, linhas de ouro, rastro ou pulso; na colisão, um relâmpago só', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    const gone = ['halo', 'raios', 'clarao', 'linhas', 'rastro', 'pulso', 'tracos'].map((part) => `[data-lamina-${part}]`).join(', ');
    expect(m.container.querySelector(gone)).toBeNull();
    expect(m.container.querySelectorAll('[data-lamina-raio]')).toHaveLength(1);
  });

  it('na viagem, a carta roubada de verdade voa no tempo dela, até o fim da batida', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(m.container.querySelector('[data-card-id="alvo"]')).toHaveAttribute('data-viagem', 'true');
    advance(SUPER_STEAL_MS + 10);
    expect(m.container.querySelector('[data-card-id="alvo"]')).not.toHaveAttribute('data-viagem');
  });

  it('o seu J fica no lugar até o golpe; os Ases só aparecem no cemitério quando a cópia chega', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(m.container.querySelector('[data-card-id="as2"]')).toHaveAttribute('data-entra', String((SUPER_STEAL_AT.impactAt + TABLE_MOTION.exitMs) / 1000));
  });

  it('a carta nova do topo do cemitério começa apagada (o `snap`): a lápide não a mostra antes de o Ás fundido chegar', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(m.container.querySelector<HTMLElement>('[data-cemiterio] [data-card-id="as2"]')!.style.opacity).toBe('0');
  });

  it('o mesmo vale para o Ás do Roubo comum do Bot (a lápide reaproveitava a carta de antes)', () => {
    const n3 = { id: 'n3', kind: 'NUM', value: 6, suit: 'copas' } as const;
    const m = mount(THEIRS, { training: 'medio' });
    emit(m, { ...THEIRS, graveyard: [3, 5, 8, AS1] }, [{ type: 'CardStolen', player: 'p2', from: 'p1', card: n3, fromRow: 'ATK', toRow: 'ATK', ace: AS1 }]);
    expect(m.container.querySelector<HTMLElement>('[data-cemiterio] [data-card-id="as1"]')!.style.opacity).toBe('0');
  });
});

describe('a Lâmina, do lado de quem roubou', () => {
  it('sem placa: as cópias saem dos seus Ases, e a faixa diz o roubo', () => {
    const m = mount(THIEF_BEFORE, { training: 'medio' });
    emit(m, THIEF_AFTER, [steal('p1')]);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'rise');
    expect(plate(m.container)).toBeNull();
    expect(m.container.querySelectorAll('[data-lamina-as]')).toHaveLength(2);
    expect(m.container.querySelector('[data-momento-verso]')).toBeNull();
    advance(10);
    expect(m.container.querySelector('[data-fita]')).toHaveAttribute('data-faixa', 'Você roubou o J♣ de Duda com o Roubo S+');
    // Os seus Ases ficam escondidos (a cópia é que sobe) até chegarem ao cemitério.
    expect(m.container.querySelector('[data-card-id="as2"]')).toHaveAttribute('data-entra');
  });

  it('a batida dura o tempo do protocolo', () => {
    const m = mount(THIEF_BEFORE, { training: 'medio' });
    emit(m, THIEF_AFTER, [steal('p1')]);
    advance(SUPER_STEAL_MS - 10);
    expect(m.container.querySelector('[data-ocupado]')).not.toBeNull();
    advance(20);
    expect(m.container.querySelector('[data-ocupado]')).toBeNull();
  });
});

describe('o som da Lâmina', () => {
  function mountWithSound(spec: ViewSpec, options: Parameters<typeof connect>[1] = {}) {
    const base = connect(spec, options);
    const played: Cue[] = [];
    const api: SoundApi = { play: (cue) => void played.push(cue), setEnabled: () => {}, cut: () => {}, music: () => {}, setMusicEnabled: () => {}, setMusicVolume: () => {} };
    const rendered = render(
      <SoundContext value={api}>
        <PlayTable session={base.session} training="medio" />
      </SoundContext>,
    );
    return { ...base, ...rendered, played };
  }

  it('o sopro na saída dos Ases, a fusão até o encaixe e o pouso quando a carta roubada chega', () => {
    const m = mountWithSound(VICTIM_BEFORE);
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(10);
    expect(m.played).toEqual(['carta']);
    const fusao = SUPER_STEAL_AT.lockAt - SUPER_STEAL_MOTION.glideMs;
    advance(fusao - 10);
    expect(m.played).toEqual(['carta', 'fusao']);
    const pouso = SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs;
    advance(pouso - fusao - 1);
    expect(m.played).toEqual(['carta', 'fusao']);
    advance(1);
    expect(m.played).toEqual(['carta', 'fusao', 'pouso']);
  });

  it('com movimento reduzido os três sons tocam do mesmo jeito (o pouso também)', () => {
    const m = mountWithSound(VICTIM_BEFORE, { prefs: { reduceMotion: true } });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    // Em dois passos: num `advance` só, o React desmontaria a camada depois de todos os timers e o teste não veria o pouso calado.
    advance(SUPER_STEAL_AT.impactAt + 10);
    advance(SUPER_STEAL_AT.arriveAt - SUPER_STEAL_AT.impactAt - 10 - TABLE_MOTION.dropMs);
    expect(m.played).toEqual(['carta', 'fusao', 'pouso']);
  });

  it('pulado antes, nada mais soa', () => {
    const m = mountWithSound(VICTIM_BEFORE);
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(100);
    act(() => stage(m.container).click());
    advance(3_000);
    expect(m.played).toEqual(['carta']);
  });
});

describe('a Lâmina com movimento reduzido e no pulo', () => {
  it('com movimento reduzido nada voa: sem cópias, só a placa', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio', prefs: { reduceMotion: true } });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(layer(m.container)).toHaveAttribute('data-reduzido', 'true');
    expect(m.container.querySelector('[data-lamina-as], [data-lamina-fundida], [data-momento-verso]')).toBeNull();
    // Nem o relâmpago; e a carta roubada não viaja (aparece no destino).
    expect(m.container.querySelector('[data-lamina-raio]')).toBeNull();
    expect(m.container.querySelector('[data-card-id="alvo"]')).not.toHaveAttribute('data-viagem');
    expect(plate(m.container)).toHaveAttribute('data-visivel', 'true');
  });

  it('o pulo tira a camada e mostra a mesa de depois na hora', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(400);
    act(() => stage(m.container).click());
    expect(layer(m.container)).toBeNull();
    expect(m.container.querySelector('[data-card-id="as2"]')).not.toHaveAttribute('data-entra');
  });
});

describe('o véu da Lâmina', () => {
  const veil = (root: HTMLElement) => root.querySelector('[data-cortina][data-ativa][data-veu="momento"]');

  it('a vítima tem o véu leve; quem roubou vê a mesa à vista, com a faixa', () => {
    const victim = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(victim, VICTIM_AFTER, [steal('p2')]);
    advance(10);
    expect(veil(victim.container)).not.toBeNull();
    cleanup();
    const thief = mount(THIEF_BEFORE, { training: 'medio' });
    emit(thief, THIEF_AFTER, [steal('p1')]);
    advance(10);
    expect(thief.container.querySelector('[data-cortina][data-ativa]')).toBeNull();
  });
});

describe('a fusão e o golpe da Lâmina (3ª rodada do autor: o Carrossel, a colisão com tremor e o golpe em arco com o raio)', () => {
  interface Call {
    el: HTMLElement;
    frames: Keyframe[];
    options: KeyframeAnimationOptions;
  }
  let calls: Call[] = [];
  beforeEach(() => {
    calls = [];
    HTMLElement.prototype.animate = function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
      calls.push({ el: this, frames, options });
      return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
    } as HTMLElement['animate'];
  });
  afterEach(() => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  });
  const ys = (frames: Keyframe[]) => frames.map((frame) => Number(/translate\([^,]+,\s*(-?[\d.]+)px\)/.exec(String(frame.transform))![1]));

  it('o Ás fundido voa em arco (o meio do caminho passa acima da reta) e acelera até bater', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(SUPER_STEAL_AT.strikeAt);
    const fused = m.container.querySelector('[data-lamina-fundida]');
    const strike = calls.find((call) => call.el === fused && call.options.duration === SUPER_STEAL_MOTION.strikeMs)!;
    expect(strike.frames.length).toBeGreaterThanOrEqual(5);
    const path = ys(strike.frames);
    const middle = path[Math.floor(path.length / 2)]!;
    expect(middle).toBeLessThan(Math.min(path[0]!, path.at(-1)!));
    expect(strike.options.easing).toMatch(/^cubic-bezier/);
    expect(SUPER_STEAL_MOTION.strikeMs).toBe(250);
  });

  it('no golpe, nada treme; o raio estala no ponto do golpe, por fora da borda da carta e com o contorno de tinta', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(SUPER_STEAL_AT.strikeAt);
    // O tremor é da colisão dos Ases (3ª rodada), não do golpe.
    expect(calls.filter((call) => call.el === m.container.querySelector('[data-campos]'))).toHaveLength(0);
    const raio = m.container.querySelector('[data-lamina-raio]')!;
    const bolt = calls.find((call) => call.el === raio)!;
    expect(bolt.options.delay).toBe(SUPER_STEAL_MOTION.strikeMs);
    // Papel sobre papel, dentro da carta, ele sumia: cada traço tem o contorno de tinta por baixo e começa fora da carta (o desenho do raio
    // tem 1,8 vez a altura dela, e o traço sai a 34 de 60 do centro).
    const strokes = [...raio.querySelectorAll('path')].map((path) => path.getAttribute('stroke'));
    expect(strokes.filter((stroke) => stroke === 'var(--color-tinta)')).toHaveLength(3);
    expect(strokes.filter((stroke) => stroke === 'var(--color-papel)')).toHaveLength(3);
    expect(raio.querySelector('path')!.getAttribute('d')).toMatch(/^M34 0/);
  });

  it('depois do golpe, o Ás fundido vai do ponto do golpe ao cemitério, mesmo que o voo ainda não tenha chegado lá (máquina lenta)', () => {
    // A camada no canto da tela; o alvo e o cemitério em lugares fixos; o Ás fundido, medido no meio do voo (o timer do impacto chegou antes
    // do último quadro do golpe). O caminho até o cemitério tem de partir do alvo, senão soma-se ao fim do voo e passa do lugar.
    const rect = (x: number, y: number, w: number, h: number) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }) as DOMRect;
    const original = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      if (this.matches('[data-card-id="alvo"]')) return rect(500, 400, 40, 60);
      if (this.matches('[data-cemiterio]')) return rect(100, 100, 40, 60);
      if (this.matches('[data-lamina-fundida]')) return rect(300, 300, 0, 0);
      return rect(0, 0, 1000, 800);
    };
    try {
      const m = mount(VICTIM_BEFORE, { training: 'medio' });
      emit(m, VICTIM_AFTER, [steal('p2')]);
      advance(SUPER_STEAL_AT.strikeAt);
      advance(SUPER_STEAL_MOTION.strikeMs + 10);
      const fused = m.container.querySelector('[data-lamina-fundida]');
      const away = calls.find((call) => call.el === fused && call.options.duration === TABLE_MOTION.exitMs)!;
      expect(away.frames.at(-1)!.translate).toBe('-400.0px -300.0px');
    } finally {
      Element.prototype.getBoundingClientRect = original;
    }
  });

  it('o Carrossel: os 2 Ases dão 2 voltas um em volta do outro, com profundidade (o da frente cresce, o de trás fica atrás)', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(SUPER_STEAL_AT.fuseAt);
    const aces = [...m.container.querySelectorAll('[data-lamina-as]')];
    const spins = aces.map((ace) => calls.find((call) => call.el === ace && call.options.duration === SUPER_STEAL_MOTION.spinMs)!);
    const scales = (frames: Keyframe[]) => frames.map((frame) => Number(/scale\((-?[\d.]+)\)/.exec(String(frame.transform))![1]));
    spins.forEach((spin) => {
      expect(spin.frames.length).toBeGreaterThanOrEqual(40);
      expect(spin.options.delay ?? 0).toBe(0);
      const s = scales(spin.frames);
      expect(Math.max(...s) / Math.min(...s)).toBeGreaterThan(1.4);
    });
    // Um na frente e o outro atrás, e eles trocam de lugar (cada um passa pela frente).
    const front = spins[0]!.frames.map((frame, i) => Math.sign(Number(frame.zIndex) - Number(spins[1]!.frames[i]!.zIndex)));
    expect(new Set(front.filter((side) => side !== 0))).toEqual(new Set([1, -1]));
    // O giro termina onde começou: lado a lado, de novo.
    expect(spins[0]!.frames.at(-1)!.transform).toBe(spins[0]!.frames[0]!.transform);
  });

  it('depois do giro, afastam sem pressa e colidem acelerando, no mesmo ponto; na colisão, o segundo some no primeiro, o selo entra e a mesa treme', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(SUPER_STEAL_AT.fuseAt);
    const aces = [...m.container.querySelectorAll('[data-lamina-as]')];
    const { spinMs, apartMs, collideMs } = SUPER_STEAL_MOTION;
    const lock = SUPER_STEAL_AT.lockAt - SUPER_STEAL_AT.fuseAt;
    aces.forEach((ace) => {
      expect(calls.find((call) => call.el === ace && call.options.duration === apartMs)!.options.delay).toBe(spinMs);
      const hit = calls.find((call) => call.el === ace && call.options.duration === collideMs)!;
      expect(hit.options).toMatchObject({ delay: spinMs + apartMs, easing: expect.stringMatching(/^cubic-bezier\(0\.5/) });
    });
    const ends = aces.map((ace) => calls.find((call) => call.el === ace && call.options.duration === collideMs)!.frames.at(-1)!.transform);
    expect(ends[0]).toBe(ends[1]);
    expect(lock).toBe(spinMs + apartMs + collideMs);
    const gone = calls.find((call) => call.el === aces[1] && call.frames.at(-1)!.opacity === 0)!;
    expect(gone.options.delay).toBe(lock);
    const seal = calls.find((call) => call.el === m.container.querySelector('[data-lamina-selo]'))!;
    expect(seal.options.delay).toBe(lock);
    // O tremor das cenas (`shakeFrames`, nos campos): começa em `shakePx` e morre até parar no lugar.
    const shake = calls.find((call) => call.el === m.container.querySelector('[data-campos]'))!;
    expect(shake.options).toMatchObject({ duration: SUPER_STEAL_MOTION.shakeMs, delay: lock });
    const offsets = (frame: Keyframe) => [...String(frame.transform).matchAll(/-?[\d.]+(?=px)/g)].map((v) => Math.abs(Number(v[0])));
    expect(Math.max(...shake.frames.flatMap(offsets))).toBe(SUPER_STEAL_MOTION.shakePx);
    expect({ shakePx: SUPER_STEAL_MOTION.shakePx, shakeMs: SUPER_STEAL_MOTION.shakeMs }).toEqual({ shakePx: 6, shakeMs: 300 });
    expect(offsets(shake.frames.at(-1)!)).toEqual([0, 0]);
  });

  it('com movimento reduzido nada treme nem estala', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio', prefs: { reduceMotion: true } });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    // Em passos, para passar pelas fases da fusão (o tremor) e do golpe: um avanço só as pularia.
    advance(SUPER_STEAL_AT.fuseAt);
    advance(SUPER_STEAL_AT.strikeAt - SUPER_STEAL_AT.fuseAt);
    advance(SUPER_STEAL_AT.impactAt + 10 - SUPER_STEAL_AT.strikeAt);
    expect(calls.filter((call) => call.el === m.container.querySelector('[data-campos]'))).toHaveLength(0);
    expect(m.container.querySelector('[data-lamina-raio]')).toBeNull();
  });
});

describe('a Lâmina quando o chunk das cenas chega atrasado', () => {
  afterEach(async () => {
    await loadScenes();
  });

  it('não monta no meio da batida: a mesa muda sozinha no golpe, e a próxima batida já a tem', async () => {
    forgetScenes();
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(layer(m.container)).toBeNull();
    // O chunk chega com a batida já andando: os timers da Lâmina contariam da montagem, fora do passo com as cartas que já se moveram.
    await act(async () => {
      await loadScenes();
    });
    advance(SUPER_STEAL_AT.fuseAt);
    expect(layer(m.container)).toBeNull();
    advance(SUPER_STEAL_MS);
    cleanup();
    const next = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(next, VICTIM_AFTER, [steal('p2')]);
    expect(layer(next.container)).toHaveAttribute('data-fase', 'rise');
  });
});
