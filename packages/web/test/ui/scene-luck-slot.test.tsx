// A roleta do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Web"): o relicário abre, o rolo gira e para na sorteada, a especial
// carimba e voa à zona, e o número voa ao total. A mesa é a `PlayTable` sobre uma `Session` de verdade, com o chunk das cenas carregado e os
// timers falsos (`anim-harness`); o `requestAnimationFrame` e o `performance.now()` também são falsos. No jsdom não há Web Animations: os
// testes conferem os atributos que o React desenha.
import { buildDeck, type Card, type GameEvent, type NumCard, type SpecialCard } from '@coringa/engine';
import { SLOT_INTRO_MS, SLOT_WAIT_MS } from '@coringa/protocol';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCENE_TITLE } from '../../src/model/copy.ts';
import { REEL, SLOT_AT, SLOT_HAPTICS, SLOT_LIGHTS, SLOT_REDUCED, SLOT_SPECIAL_AT, reelOrder, reelTicks, type LuckSlotDrawnEvent } from '../../src/model/slot-motion.ts';
import type { Cue } from '../../src/model/sound.ts';
import { forgetScenes, loadScenes } from '../../src/ui/anim/scenes-loader.ts';
import { Stage } from '../../src/ui/anim/Stage.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { useSession } from '../../src/ui/useSession.ts';
import { advance, cleanup, connect, curtainState, emit, expectFlashSafe, inverted, MINE, mount, THEIRS, watchMany, type Mounted } from './anim-harness.tsx';
import { scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';

afterEach(cleanup);

/** A minha quina de 7 no Ataque, com a Guarda à vista (o K sorteado vai para ela). */
const QUINAS: ViewSpec = { ...MINE, phase: 'WAITING', self: { ...MINE.self, attackRow: [7, 7, 7, 7, 7], luckPrizes: [{ row: 'ATK', value: 7, prize: 9 }] } };
const DECK = buildDeck(scenarioAt(QUINAS).view.config);
const nums = (value: number) => DECK.filter((card): card is NumCard => card.kind === 'NUM' && card.value === value);
/** A pool: numéricas de valores diferentes, com o 9 sorteado, e um K (a pool com o Mausoléu tem especiais). */
const NINE = nums(9)[0]!;
const KING = DECK.find((card): card is SpecialCard => card.kind === 'K')!;
const POOL: Card[] = [nums(2)[0]!, NINE, nums(5)[0]!, nums(3)[1]!, KING, nums(10)[0]!];
const ACE: SpecialCard = { id: 'as-do-slot', kind: 'A', suit: 'copas' };

const drawn = (card: Card, pool: readonly Card[] = POOL): LuckSlotDrawnEvent => ({ type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card, pool: pool.map((c) => c.id) });
const usedKing: GameEvent = { type: 'LuckSpecialUsed', player: 'p1', card: KING, role: 'K', outcome: 'EQUIPPED' };
const RESURRECTED: GameEvent = { type: 'Resurrected', player: 'p1', card: { id: 'sete-da-janela', kind: 'NUM', value: 7, suit: 'ouros' }, row: 'ATK' };

const q = (m: Mounted, selector: string) => m.container.querySelector<HTMLElement>(selector);
const stageOf = (m: Mounted) => q(m, '[data-slot-estagio]')?.getAttribute('data-slot-estagio') ?? null;
/** O GIRAR já está à vista (sem a busca por papel, que pesa a cada 10 ms). */
const waiting = (m: Mounted) => m.container.querySelector('[data-girar]') !== null;
const girar = () => screen.queryByRole('button', { name: /^Girar o Slot da Sorte/ });
const spin = () =>
  act(() => {
    fireEvent.click(girar()!);
  });

/** Monta a mesa, entrega o sorteio e anda até o GIRAR. */
function opened(events: GameEvent[], spec: ViewSpec = QUINAS, prefs: { reduceMotion?: boolean } = {}): Mounted {
  const m = mount(THEIRS, { prefs });
  emit(m, spec, events);
  advance(SLOT_INTRO_MS);
  expect(girar()).not.toBeNull();
  return m;
}

describe('a roleta: o relicário, o rolo e a trava', () => {
  it('abre o portal, gira e para na sorteada', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(NINE)]);
    advance(10);
    expect(stageOf(m)).toBe('abrindo');
    advance(SLOT_INTRO_MS - 20);
    expect(stageOf(m)).toBe('abrindo');
    advance(10);
    expect(stageOf(m)).toBe('esperando');
    expect(q(m, '[data-slot-moldura]')).toHaveAttribute('data-aberta');
    spin();
    expect(stageOf(m)).toBe('girando');
    expect(q(m, '[data-carta-sorteada]')).toBeNull();
    advance(SLOT_AT.lockAt + 20);
    expect(stageOf(m)).toBe('revelada');
    expect(q(m, '[data-slot-centro]')).toHaveAttribute('data-carta-sorteada', NINE.id);
    expect(q(m, '[data-slot-centro]')).toHaveAttribute('data-card-id', NINE.id);
    advance(SLOT_AT.revealEnd - SLOT_AT.lockAt);
    expect(stageOf(m)).toBe('entrega');
  });

  it('o rolo mostra só cartas da pool, na ordem de reelOrder', () => {
    const event = drawn(NINE);
    const order = reelOrder(event);
    const pool = new Set(event.pool);
    const m = opened([event]);
    const strip = [...m.container.querySelectorAll<HTMLElement>('[data-slot-rolo] [data-rolo-carta]')];
    expect(strip.map((card) => card.getAttribute('data-rolo-carta'))).toEqual(order);
    // As cartas do rolo são cópias: o \`data-card-id\` fica só na carta do centro, para não confundir quem procura a carta da mesa.
    expect(m.container.querySelectorAll('[data-slot-rolo] [data-card-id]')).toHaveLength(0);
    spin();
    const seen = new Set<number>();
    for (let ms = 0; ms <= SLOT_AT.lockAt + 20; ms += 10) {
      advance(10);
      const center = q(m, '[data-slot-centro]')!;
      const index = Number(center.getAttribute('data-slot-indice'));
      const id = center.getAttribute('data-card-id')!;
      expect(pool.has(id)).toBe(true);
      expect(id).toBe(order[index]);
      seen.add(index);
    }
    // Passa carta a carta até a sorteada, a penúltima da ordem.
    expect(Math.max(...seen)).toBe(REEL.cards - 1);
    expect(seen.size).toBeGreaterThan(REEL.cards / 2);
  });

  it('as luzes acendem uma por vez, no passo global, e não apagam', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(NINE)]);
    const lit = () => m.container.querySelectorAll('[data-slot-moldura] [data-acesa]').length;
    let last = 0;
    let lastAt = -Infinity;
    for (let ms = 0; ms < SLOT_INTRO_MS + 4_000; ms += 10) {
      advance(10);
      const now = lit();
      expect(now - last).toBeLessThanOrEqual(1);
      expect(now).toBeGreaterThanOrEqual(last);
      if (now > last) {
        expect(ms - lastAt).toBeGreaterThanOrEqual(SLOT_LIGHTS.stepMs - 20);
        lastAt = ms;
      }
      last = now;
    }
    expect(last).toBeGreaterThan(SLOT_LIGHTS.candles);
    expect(q(m, '[data-slot-luzes]')!.style.getPropertyValue('--slot-passo')).toBe(`${SLOT_LIGHTS.stepMs}ms`);
  });
});

describe('a roleta: a entrega', () => {
  it('a numérica: o "+X" voa ao selo do prêmio, no centro do campo do dono', () => {
    // O prêmio da view é o do evento: o selo dele já ocupa o lugar, invisível, e o voo pousa ali.
    const prize = scenarioAt(QUINAS).view.self.luckPrizes![0]!.card;
    const m = opened([drawn(prize, [nums(2)[0]!, prize, nums(5)[0]!])]);
    const place = q(m, `[data-selos="p1:ATK"] [data-premio-id="${prize.id}"]`)!;
    expect(place).toHaveAttribute('data-premio-retido');
    vi.spyOn(place, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 600, y: 300, width: 40, height: 30 }));
    spin();
    advance(SLOT_AT.revealEnd + 20);
    const flight = q(m, '[data-slot-voo]')!;
    expect(flight).toHaveAttribute('data-slot-alvo', 'ROW');
    expect(flight.style.getPropertyValue('--alvo-x')).toBe('620px');
    expect(flight.style.getPropertyValue('--alvo-y')).toBe('315px');
    expect(flight).toHaveTextContent(`+${prize.value}`);
    expect(flight.querySelector('.tabular-nums')).not.toBeNull();
  });

  it('a especial: "CARTA ESPECIAL!" na trava, "USE AGORA!" na entrega', () => {
    const m = opened([drawn(KING), usedKing]);
    // A Guarda do dono, medida na hora da entrega.
    const zone = q(m, '[data-campo="p1"] [data-poder="K"]')!;
    vi.spyOn(zone, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 300, y: 500, width: 80, height: 60 }));
    spin();
    advance(SLOT_SPECIAL_AT.lockAt - 50);
    expect(screen.queryByText('CARTA ESPECIAL!')).toBeNull();
    advance(70);
    expect(q(m, '[data-slot-carimbo="especial"]')).toHaveTextContent('CARTA ESPECIAL!');
    expect(q(m, '[data-slot-explosao]')).not.toBeNull();
    expect(q(m, '[data-slot-carimbo="use"]')).toBeNull();
    advance(SLOT_SPECIAL_AT.revealEnd - SLOT_SPECIAL_AT.lockAt);
    expect(q(m, '[data-slot-carimbo="use"]')).toHaveTextContent('USE AGORA!');
    const flight = q(m, '[data-slot-voo]')!;
    expect(flight).toHaveAttribute('data-slot-alvo', 'GUARD');
    expect(flight.style.getPropertyValue('--alvo-x')).toBe('340px');
    expect(flight.style.getPropertyValue('--alvo-y')).toBe('530px');
  });

  it('o K sorteado voa uma vez só: a Guarda assenta sem o voo do cemitério', () => {
    // A sequência do motor (`resolveLuckSpecial`): o sorteio, o uso e o `equipGuard`, na mesma leva. O K sai do cemitério pela roleta; a
    // batida da Guarda tem `fromGrave`, mas o voo dela seria o segundo da mesma carta. O pouso (a carta da zona aparece quando a cena acaba,
    // `landingsOf`) é do teste do modelo: no jsdom, o esmaecer do Motion não chega ao estilo.
    const guarded: ViewSpec = { ...QUINAS, self: { ...QUINAS.self, guard: [KING] } };
    const m = opened([drawn(KING), usedKing, { type: 'GuardPlayed', player: 'p1', cards: [KING] }], guarded);
    spin();
    advance(SLOT_SPECIAL_AT.flyEnd);
    expect(q(m, '[data-slot-voo]')).toHaveAttribute('data-slot-alvo', 'GUARD');
    let sceneGone = false;
    for (let ms = SLOT_SPECIAL_AT.flyEnd; ms < SLOT_SPECIAL_AT.end + 1_000; ms += 10) {
      advance(10);
      expect(q(m, '[data-voo-especial-recolhida]')).toBeNull();
      sceneGone ||= q(m, '[data-slot-estagio]') === null;
    }
    expect(sceneGone).toBe(true);
    expect(q(m, `[data-campo="p1"] [data-poder="K"] [data-card-id="${KING.id}"]`)).not.toBeNull();
  });

  it('o K devolvido ao cemitério voa até lá, sem "USE AGORA!"', () => {
    // O K sem vaga na Guarda (`RETURNED`): a carta não é usada; o carimbo diria o contrário do que aconteceu.
    const m = opened([drawn(KING), { type: 'LuckSpecialUsed', player: 'p1', card: KING, role: 'K', outcome: 'RETURNED' }]);
    spin();
    advance(SLOT_SPECIAL_AT.lockAt + 20);
    expect(q(m, '[data-slot-carimbo="especial"]')).toHaveTextContent('CARTA ESPECIAL!');
    for (let ms = SLOT_SPECIAL_AT.lockAt + 20; ms < SLOT_SPECIAL_AT.end - 20; ms += 10) {
      advance(10);
      expect(q(m, '[data-slot-carimbo="use"]')).toBeNull();
    }
    expect(q(m, '[data-slot-voo]')).toHaveAttribute('data-slot-alvo', 'GRAVEYARD');
  });

  it('o K que o Bot sorteia voa uma vez só para quem assiste: sem o momento da especial dele depois da roleta', () => {
    // Do outro lado, a Guarda do dono vira o momento da especial do oponente (`isMomentFor`), que tiraria a carta do cemitério e a levaria
    // à zona de novo: a roleta já a levou. A batida segue com a duração do protocolo; só o desenho e o véu saem.
    const king = { ...KING, id: 'k-do-bot' };
    const BOT: ViewSpec = { ...THEIRS, phase: 'WAITING', opponent: { ...THEIRS.opponent, attackRow: [7, 7, 7, 7, 7], guard: [king] } };
    const m = mount(THEIRS, { training: 'medio' });
    emit(m, BOT, [
      { type: 'LuckSlotDrawn', player: 'p2', row: 'ATK', value: 7, card: king, pool: [king.id, NINE.id] },
      { type: 'LuckSpecialUsed', player: 'p2', card: king, role: 'K', outcome: 'EQUIPPED' },
      { type: 'GuardPlayed', player: 'p2', cards: [king] },
    ]);
    let sceneSeen = false;
    let sceneGone = false;
    for (let ms = 0; ms < 20_000 && !(sceneGone && ms > 0); ms += 10) {
      advance(10);
      const scene = q(m, '[data-slot-estagio]') !== null;
      sceneSeen ||= scene;
      sceneGone = sceneSeen && !scene;
    }
    expect(sceneGone).toBe(true);
    // A batida da Guarda dele, com a folga do protocolo: nada voa, nada vela a mesa.
    for (let ms = 0; ms < 3_000; ms += 10) {
      advance(10);
      expect(q(m, '[data-momento]')).toBeNull();
      expect(q(m, '[data-voo-especial-recolhida]')).toBeNull();
      expect(curtainState(m.container)).toBe('livre');
    }
    expect(q(m, `[data-campo="p2"] [data-poder="K"] [data-card-id="${king.id}"]`)).not.toBeNull();
  });

  it('Ás com alvo: "USE AGORA!" e a carta fica no centro', () => {
    const m = opened([drawn(ACE, [ACE])], { ...QUINAS, graveyard: [3, 5], phase: { kind: 'LUCK_SLOT', player: 'p1', card: ACE, resume: { kind: 'ATTACK_MAIN', player: 'p1' } } });
    spin();
    advance(SLOT_SPECIAL_AT.revealEnd + 20);
    expect(q(m, '[data-slot-carimbo="use"]')).toHaveTextContent('USE AGORA!');
    expect(q(m, '[data-slot-voo]')).toBeNull();
    advance(SLOT_SPECIAL_AT.end - SLOT_SPECIAL_AT.revealEnd - 80);
    expect(q(m, '[data-slot-centro]')).toHaveAttribute('data-carta-sorteada', ACE.id);
    expect(q(m, '[data-slot-voo]')).toBeNull();
    // A escolha abre depois da cena.
    expect(screen.queryByRole('dialog')).toBeNull();
    advance(100);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('com movimento reduzido: sem rolo, a carta esmaece em 1 s', () => {
    const m = opened([drawn(NINE)], QUINAS, { reduceMotion: true });
    expect(q(m, '[data-slot-rolo]')).toBeNull();
    spin();
    advance(SLOT_REDUCED.fadeMs / 2);
    const opacity = Number(q(m, '[data-slot-heroi]')!.style.opacity);
    expect(opacity).toBeGreaterThan(0.3);
    expect(opacity).toBeLessThan(0.7);
    for (let ms = SLOT_REDUCED.fadeMs / 2; ms < SLOT_REDUCED.end - 20; ms += 10) {
      advance(10);
      expect(q(m, '[data-particula]')).toBeNull();
      expect(q(m, '[data-slot-tremor]')).toBeNull();
      expect(q(m, '[data-slot-rolo]')).toBeNull();
      expect(q(m, '[data-slot-voo]')).toBeNull();
    }
    expect(q(m, '[data-slot-heroi]')!.style.opacity).toBe('1');
    expect(q(m, '[data-slot-centro]')).toHaveAttribute('data-carta-sorteada', NINE.id);
  });
});

describe('a roleta sem o chunk das cenas', () => {
  afterEach(async () => {
    await loadScenes();
  });

  it('sem o chunk, o painel com o título e o GIRAR funcionam', () => {
    forgetScenes();
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(NINE)]);
    advance(10);
    expect(q(m, '[data-slot-estagio]')).toBeNull();
    expect(q(m, '[data-painel-cena]')).toHaveTextContent(SCENE_TITLE.LUCK_SLOT);
    advance(SLOT_INTRO_MS);
    spin();
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
    expect(girar()).toBeNull();
  });
});

describe('a roleta e a fotossensibilidade', () => {
  const LIGHTS = SLOT_LIGHTS.candles + SLOT_LIGHTS.lights;
  /** Uma vela ou luz acesa: a que ainda não montou conta como apagada (montar apagada não é troca). */
  const lightProbes = (m: Mounted) => {
    // A camada das luzes, achada uma vez enquanto estiver na página: procurar cada luz na mesa inteira, a cada 10 ms, pesa.
    let layer: Element | null = null;
    const lights = () => (layer?.isConnected ? layer : (layer = m.container.querySelector('[data-slot-luzes]')));
    return Array.from({ length: LIGHTS }, (_, i) => {
      const selector = i < SLOT_LIGHTS.candles ? `[data-slot-vela="${i}"]` : `[data-slot-luz="${i - SLOT_LIGHTS.candles}"]`;
      return () => lights()?.querySelector(selector)?.hasAttribute('data-acesa') === true;
    });
  };

  it.each([
    ['a numérica', [RESURRECTED, drawn(NINE)], SLOT_AT],
    ['a especial', [RESURRECTED, drawn(KING), usedKing], SLOT_SPECIAL_AT],
  ] as const)('o Slot passa no portão de flash: %s', (_, events, times) => {
    const m = mount(THEIRS);
    // A camada das cenas e o palco ficam montados o tempo todo: as sondas procuram dentro deles (a mesa inteira, a cada 10 ms, pesa).
    const layer = m.container.querySelector<HTMLElement>('[data-camada-cena]')!;
    const palco = m.container.querySelector<HTMLElement>('[data-palco]')!;
    // A sonda da inversão olha a tela que contém a cena: se a cena saísse dela, o portão deixaria de vê-la.
    expect(palco.parentElement!.contains(layer)).toBe(true);
    const screenProbes = [
      () => inverted(palco.parentElement!),
      () => curtainState(layer),
      () => layer.querySelector('[data-slot-explosao]') !== null,
      () => layer.querySelector('[data-slot-moldura][data-aberta]') !== null,
    ];
    const lights = lightProbes(m);
    const watch = watchMany([...screenProbes, ...lights]);
    emit(m, QUINAS, [...events]);
    watch.sample();
    for (let ms = 0; !waiting(m) && ms < 20_000; ms += 10) watch.run(10);
    spin();
    watch.sample();
    // Até o fim da entrega: a cena desmonta só no fim da batida, com a moldura já fechada sob a cortina (o desmontar das luzes, invisíveis,
    // não é troca de luz).
    watch.run(times.flyEnd);
    // Nenhuma inversão no Slot (nem na Ressurreição, que também não inverte).
    expect(watch.flips[0]).toEqual([]);
    const screenFlips = watch.flips.slice(0, screenProbes.length).flat().sort((a, b) => a - b);
    expectFlashSafe(screenFlips);
    const frameFlips = watch.flips.slice(screenProbes.length).flat().sort((a, b) => a - b);
    expect(frameFlips.length).toBeGreaterThan(SLOT_LIGHTS.candles);
    expectFlashSafe(frameFlips);
    // A cena inteira sondada a cada 10 ms (~9 s sozinho): com a cobertura do `pnpm check`, em paralelo, passa de 60 s. O prazo é do teste,
    // não do portão: nenhuma sonda nem limite muda.
  }, 240_000);

  it('as luzes e a explosão ficam na moldura, e nada de tela cheia muda no giro', () => {
    const m = opened([drawn(KING), usedKing]);
    const layer = q(m, '[data-camada-cena]')!;
    // Os elementos de tela cheia, fora da moldura: a assinatura deles (classe, estilo, atributos) não muda do giro até a cortina descer.
    const fullScreen = () =>
      [layer, ...layer.querySelectorAll<HTMLElement>('*')]
        .filter((el) => /\binset-0\b|\binset-x-0\b/.test(el.className.toString()) && el.closest('[data-slot-moldura]') === null && !el.hasAttribute('data-particula'))
        .map((el) => `${el.tagName}|${el.className.toString()}|${el.getAttribute('style') ?? ''}|${el.getAttribute('data-ativa') ?? ''}`)
        .join('\n');
    const palco = q(m, '[data-palco]')!;
    spin();
    const before = fullScreen();
    const palcoStyle = palco.getAttribute('style');
    for (let ms = 0; ms < SLOT_SPECIAL_AT.revealEnd - 20; ms += 10) {
      advance(10);
      expect(fullScreen()).toBe(before);
      expect(palco.getAttribute('style')).toBe(palcoStyle);
    }
    const inFrame = [...m.container.querySelectorAll('[data-slot-vela], [data-slot-luz], [data-slot-explosao]')];
    expect(inFrame.length).toBeGreaterThan(LIGHTS - 1);
    for (const el of inFrame) expect(el.closest('[data-slot-moldura]')).not.toBeNull();
  });

  it('com movimento reduzido, nada pisca e o GIRAR fica parado', () => {
    const m = mount(THEIRS, { prefs: { reduceMotion: true } });
    const watch = watchMany(lightProbes(m));
    emit(m, QUINAS, [drawn(KING), usedKing]);
    for (let ms = 0; !waiting(m) && ms < 20_000; ms += 10) watch.run(10);
    expect(girar()).not.toHaveAttribute('data-pulsa');
    spin();
    watch.run(SLOT_REDUCED.end - 20);
    expect(watch.all).toEqual([]);
    expect(q(m, '[data-slot-explosao]')).toBeNull();
    expect(inverted(m.container)).toBe(false);
  });
});

describe('a roleta: o som e a vibração', () => {
  /** O `SoundContext` de mentira: anota as pistas e, em cada corte, quantas já tinham tocado. */
  function fakeSound() {
    const played: Cue[] = [];
    const cuts: number[] = [];
    const api: SoundApi = {
      play: (cue) => void played.push(cue),
      setEnabled() {},
      cut: () => void cuts.push(played.length),
      music() {},
      setMusicEnabled() {},
      setMusicVolume() {},
    };
    return { api, played, cuts };
  }

  /** O `navigator.vibrate` de mentira, com a aba à vista. */
  function stubVibrate() {
    const buzz = vi.fn<(pattern: number | number[]) => boolean>(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: buzz });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    return buzz;
  }

  afterEach(() => {
    delete (navigator as { vibrate?: unknown }).vibrate;
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  /** A mesa (online, com o GIRAR) dentro do som de mentira. */
  function heard(prefs: { reduceMotion?: boolean } = {}) {
    const base = connect(THEIRS, { prefs });
    const sound = fakeSound();
    const rendered = render(
      <SoundContext value={sound.api}>
        <PlayTable session={base.session} />
      </SoundContext>,
    );
    return { ...base, ...rendered, sound };
  }

  /** As cartas da desaceleração (entre `fastEnd` e `pauseEnd`) num padrão só: um pulso por carta, separados pelos intervalos dela. */
  const decelPattern = (special: boolean) => {
    const times = special ? SLOT_SPECIAL_AT : SLOT_AT;
    const ticks = reelTicks(REEL.cards - 1, special).filter((ms) => ms > times.fastEnd && ms < times.pauseEnd);
    return ticks.flatMap((ms, i) => (i === 0 ? [SLOT_HAPTICS.tick] : [Math.round(ms - ticks[i - 1]! - SLOT_HAPTICS.tick), SLOT_HAPTICS.tick]));
  };

  const count = (played: readonly Cue[], cue: Cue) => played.filter((c) => c === cue).length;

  it('o clique toca a alavanca e vibra só para quem clicou', () => {
    const buzz = stubVibrate();
    const m = heard();
    emit(m, QUINAS, [drawn(NINE)]);
    advance(SLOT_INTRO_MS);
    expect(m.sound.played).not.toContain('slot-alavanca');
    expect(buzz).not.toHaveBeenCalled();
    spin();
    expect(m.sound.played.slice(-2)).toEqual(['slot-alavanca', 'slot-giro']);
    expect(buzz.mock.calls).toEqual([[SLOT_HAPTICS.lever]]);
    // A trava e a fanfarra, no instante da trava.
    advance(SLOT_AT.lockAt - 20);
    expect(m.sound.played).not.toContain('slot-trava');
    advance(40);
    expect(m.sound.played.slice(-2)).toEqual(['slot-trava', 'slot-fanfarra']);
    // A desaceleração vibra também para o dono; a numérica não tem o pulso da especial.
    advance(SLOT_AT.end - SLOT_AT.lockAt);
    expect(buzz.mock.calls).toEqual([[SLOT_HAPTICS.lever], [decelPattern(false)]]);
    expect(m.sound.cuts).toEqual([]);
  });

  it('o oponente ouve o giro, sente a desaceleração e a especial', () => {
    const buzz = stubVibrate();
    const king = { ...KING, id: 'k-do-oponente' };
    const theirs: ViewSpec = { ...QUINAS, opponent: { ...QUINAS.opponent, attackRow: [7, 7, 7, 7, 7], guard: [king] } };
    const m = heard();
    emit(m, theirs, [
      { type: 'LuckSlotDrawn', player: 'p2', row: 'ATK', value: 7, card: king, pool: [king.id, NINE.id] },
      { type: 'LuckSpecialUsed', player: 'p2', card: king, role: 'K', outcome: 'EQUIPPED' },
    ]);
    advance(SLOT_INTRO_MS);
    expect(girar()).toBeNull();
    // O giro dele (aqui, o automático do fim da espera): o som e a vibração começam deste lado também.
    for (let ms = 0; stageOf(m) !== 'girando' && ms < SLOT_WAIT_MS + 100; ms += 10) advance(10);
    expect(stageOf(m)).toBe('girando');
    expect(m.sound.played.slice(-2)).toEqual(['slot-alavanca', 'slot-giro']);
    advance(SLOT_SPECIAL_AT.lockAt + 20);
    expect(m.sound.played.slice(-2)).toEqual(['slot-trava', 'slot-fanfarra-especial']);
    // Sem o pulso da alavanca: ele é só de quem clicou.
    expect(buzz.mock.calls).toEqual([[decelPattern(true)], [[...SLOT_HAPTICS.special]]]);
  });

  it('pular corta o giro e toca a trava', () => {
    stubVibrate();
    const m = heard();
    emit(m, QUINAS, [drawn(NINE)]);
    advance(SLOT_INTRO_MS);
    spin();
    advance(1_000);
    const skip = () =>
      act(() => {
        fireEvent.click(q(m, '[data-slot-toque]')!);
      });
    // O 1º toque vai à trava: corta o giro e toca a trava e a fanfarra já.
    skip();
    expect(m.sound.cuts).toHaveLength(1);
    expect(m.sound.played.slice(m.sound.cuts[0])).toEqual(['slot-trava', 'slot-fanfarra']);
    // O instante da trava de antes passa sem tocá-la de novo.
    advance(SLOT_AT.lockAt);
    expect(count(m.sound.played, 'slot-trava')).toBe(1);
    expect(count(m.sound.played, 'slot-fanfarra')).toBe(1);
  });

  it('pular à entrega corta a fanfarra e não toca nada mais', () => {
    stubVibrate();
    const m = heard();
    emit(m, QUINAS, [drawn(NINE)]);
    advance(SLOT_INTRO_MS);
    spin();
    advance(SLOT_AT.lockAt + 100);
    const before = m.sound.played.length;
    act(() => {
      fireEvent.click(q(m, '[data-slot-toque]')!);
    });
    expect(m.sound.cuts).toEqual([before]);
    advance(SLOT_AT.end);
    expect(m.sound.played.slice(before).filter((cue) => cue.startsWith('slot-'))).toEqual([]);
  });

  it('replay e movimento reduzido: sem vibração de giro', () => {
    const buzz = stubVibrate();
    // Com movimento reduzido: o GIRAR vibra; a alavanca no clique e a fanfarra no fim do esmaecer, sem o giro nem a trava.
    const m = heard({ reduceMotion: true });
    emit(m, QUINAS, [drawn(KING), usedKing]);
    advance(SLOT_INTRO_MS);
    spin();
    expect(m.sound.played.at(-1)).toBe('slot-alavanca');
    advance(SLOT_REDUCED.fadeMs - 20);
    expect(m.sound.played).not.toContain('slot-fanfarra-especial');
    advance(40);
    expect(m.sound.played.at(-1)).toBe('slot-fanfarra-especial');
    advance(SLOT_REDUCED.end);
    expect(m.sound.played).not.toContain('slot-giro');
    expect(m.sound.played).not.toContain('slot-trava');
    expect(buzz.mock.calls).toEqual([[SLOT_HAPTICS.lever]]);
    m.unmount();

    // No replay (o `Stage` sem `onSpin`, como o `ReplayViewer`): a roleta gira sozinha e soa, e nada vibra. Os campos e o placar de mentira
    // bastam para a cena medir a mesa e se desenhar.
    buzz.mockClear();
    const base = connect(THEIRS);
    const sound = fakeSound();
    function Replay() {
      const snapshot = useSession(base.session);
      return snapshot.state ? (
        <Stage snapshot={snapshot} reducedMotion={false}>
          <div data-placar />
          <div data-campos />
        </Stage>
      ) : null;
    }
    render(
      <SoundContext value={sound.api}>
        <Replay />
      </SoundContext>,
    );
    act(() => base.connection.emitState(stateMessage(scenarioAt(QUINAS).view, { seq: 2, events: [drawn(KING), usedKing] })));
    // Em passos curtos, como o navegador: um avanço só, de vários segundos, giraria e assentaria a roleta numa atualização só do React.
    let spun = false;
    for (let ms = 0; ms < SLOT_INTRO_MS + SLOT_WAIT_MS + SLOT_SPECIAL_AT.end; ms += 10) {
      advance(10);
      spun ||= document.querySelector('[data-slot-estagio="girando"]') !== null;
    }
    expect(spun).toBe(true);
    expect(sound.played).toContain('slot-giro');
    expect(sound.played).toContain('slot-fanfarra-especial');
    expect(buzz).not.toHaveBeenCalled();
  });
});
