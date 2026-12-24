// A cena do golpe final (bloco B dos pontos do playtest, ponto 15), na direção A do canvas de 2026-12-08: o golpe comum com um congelamento no
// contato. A investida é do CSS da fileira (aqui, animações falsas nas cartas); a cena a segura até o contato e a congela no pico até o impacto.
// No jsdom não há Web Animations nem layout: a caixa é falsa, e os testes conferem o que existe e quando (timers falsos). A carta que cruza a
// mesa, o número, o tremor, os respingos, a vida que desce e o retrato que racha são do palco e do placar (`animation.test.tsx`).
import type { GameEvent, PlayerId } from '@coringa/engine';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rowKey } from '../../src/model/effects.ts';
import { roomNames } from '../../src/model/history.ts';
import { FINAL_BLOW_MS, SCENE_MOMENTS } from '../../src/model/scene-moments.ts';
import { buildTimeline } from '../../src/model/timeline.ts';
import type { SceneBox } from '../../src/ui/anim/scene-box.ts';
import { FinalBlow } from '../../src/ui/scenes/FinalBlow.tsx';

const T = SCENE_MOMENTS.FINAL_BLOW;

/** A caixa falsa: o p1 embaixo, o p2 em cima, cada fileira de Ataque com 8 vagas de 50 × 70, a cada 60 px. */
function fakeBox(): SceneBox {
  return {
    band: { x: 0, y: 90, w: 1000, h: 500 },
    hudBottom: 90,
    portrait: { voce: { x: 40, y: 48 }, oponente: { x: 960, y: 48 } },
    reflectZone: () => null,
    graveyard: () => null,
    row: (player) => {
      const y = player === 'p1' ? 400 : 120;
      return {
        rect: { x: 40, y, w: 700, h: 80 },
        slots: Array.from({ length: 8 }, (_, i) => ({ x: 40 + i * 60, y, w: 50, h: 70 })),
        field: { x: 0, y: y - 30, w: 1000, h: 200 },
      };
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  delete (Element.prototype as Partial<Element>).getAnimations;
  vi.useRealTimers();
});

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

const kill = (attacker: PlayerId): GameEvent[] => [
  { type: 'DamageDealt', attacker, defender: attacker === 'p1' ? 'p2' : 'p1', attack: 290, defense: 95, damage: 195 },
  { type: 'GameOver', result: { kind: 'WIN', winner: attacker, reason: 'HP' } },
];

interface Show {
  attacker?: PlayerId;
  me?: PlayerId;
  reduced?: boolean;
}

function element({ attacker = 'p1', me = 'p1', reduced = false }: Show) {
  const [beat] = buildTimeline(kill(attacker), { mode: 'live', reducedMotion: reduced, decisionPending: false });
  return (
    <div data-palco>
      <div data-campos>
        <div data-fileira={rowKey(attacker, 'ATK')}>
          <ul>
            <li />
            <li />
          </ul>
        </div>
      </div>
      <FinalBlow beat={beat!} names={roomNames(me, [])} reduced={reduced} me={me} hitLanded={false} box={fakeBox()} field={null} />
    </div>
  );
}

/** Uma animação falsa numa carta: a investida (`fileira-investe`) ou outra qualquer. */
function fakeMotion(animationName: string, delay: number) {
  const motion = {
    animationName,
    playState: 'running' as AnimationPlayState,
    currentTime: 0 as number | null,
    effect: { getTiming: () => ({ delay }) },
    pause: vi.fn(() => {
      motion.playState = 'paused';
    }),
    play: vi.fn(() => {
      motion.playState = 'running';
    }),
  };
  return motion;
}

/** Monta a cena com a investida falsa nas duas cartas (a segunda começa 15 ms depois) e mais uma animação que não é dela. */
function show(options: Show = {}) {
  const lunges = [fakeMotion('fileira-investe', 0), fakeMotion('fileira-investe', 15)];
  const other = fakeMotion('carta-entra', 0);
  // A cena procura a investida assim que monta: as animações falsas têm de estar nas cartas antes.
  const spy = vi.fn(function (this: Element) {
    const index = [...(this.parentElement?.children ?? [])].indexOf(this);
    return (index === 0 ? [lunges[0], other] : [lunges[1]]) as unknown as Animation[];
  });
  Element.prototype.getAnimations = spy as unknown as Element['getAnimations'];
  return { ...render(element(options)), lunges, other };
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector);

describe('o golpe final é o golpe comum, com congelamento', () => {
  it('nada das cenas raras: nem tarjas, corte, halo, faísca, respingo de carimbo nem carimbo', () => {
    show();
    for (let t = 0; t < FINAL_BLOW_MS + 500; t += 50) {
      advance(50);
      for (const selector of ['[data-tarja]', '[data-corte]', '[data-acesa]', '[data-particula]', '[data-carimbo]']) expect(q(selector)).toBeNull();
    }
  });

  it('a investida espera, parte a tempo do contato, para nele no pico de cada carta e segue no impacto', () => {
    const { lunges, other } = show();
    expect(lunges.map((motion) => motion.playState)).toEqual(['paused', 'paused']);
    expect(lunges.map((motion) => motion.currentTime)).toEqual([0, 15]);
    advance(T.contactAt - 94);
    expect(lunges.map((motion) => motion.playState)).toEqual(['running', 'running']);
    expect(q('[data-congelado]')).toBeNull();
    advance(94);
    expect(lunges.map((motion) => motion.playState)).toEqual(['paused', 'paused']);
    expect(lunges.map((motion) => motion.currentTime)).toEqual([94, 15 + 94]);
    expect(other.pause).not.toHaveBeenCalled();
    expect(q('[data-congelado]')).not.toBeNull();
    advance(T.hitAt - T.contactAt - 1);
    expect(lunges.map((motion) => motion.playState)).toEqual(['paused', 'paused']);
    advance(1);
    expect(lunges.map((motion) => motion.playState)).toEqual(['running', 'running']);
    expect(q('[data-congelado]')).toBeNull();
  });

  it('o pulo no meio do congelamento solta a investida', () => {
    const { lunges, unmount } = show();
    advance(T.contactAt);
    unmount();
    expect(lunges.map((motion) => motion.playState)).toEqual(['running', 'running']);
  });
});

describe('o golpe final com movimento reduzido', () => {
  it('nada a congelar: a investida não para', () => {
    const { lunges } = show({ reduced: true });
    advance(FINAL_BLOW_MS);
    expect(lunges[0]!.pause).not.toHaveBeenCalled();
    expect(q('[data-congelado]')).toBeNull();
  });
});

describe('o golpe final no celular em pé', () => {
  it('os campos rolam até a fileira de quem bate antes da medida', () => {
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 360, width: 360, height: bottom - top, x: 0, y: top, toJSON: () => ({}) });
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-campos')) return rect(0, 640) as DOMRect;
      if (this.getAttribute('data-fileira') === rowKey('p1', 'ATK')) return rect(900, 980) as DOMRect;
      return rect(0, 0) as DOMRect;
    });
    show();
    expect(q('[data-campos]')!.scrollTop).toBe(980 - 640 + 12);
    spy.mockRestore();
  });
});
