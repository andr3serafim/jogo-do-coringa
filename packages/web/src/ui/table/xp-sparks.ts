// As partículas do XP: a brasa que salta da ponta da barra e os naipes que voam quando o nível sobe. Só `transform` e `opacity` (`spawn`).
import { spawn } from '../anim/particles.ts';

interface Point {
  x: number;
  y: number;
}

const pick = <T,>(list: readonly [T, ...T[]], random: () => number): T => list[Math.floor(random() * list.length)] ?? list[0];

const EMBERS = ['#6fd07f', '#6fd07f', 'var(--color-ouro)', 'var(--color-papel)'] as const;

/** Três micropartículas da ponta da barra: sobem, ficam para trás e apagam. */
export function emberTrail(timers: number[], layer: Element, at: Point, random: () => number): void {
  for (let i = 0; i < 3; i++) {
    const node = document.createElement('i');
    const size = 2.5 + random() * 3.5;
    node.className = 'xp-brasa';
    node.style.cssText = `left:${at.x.toFixed(1)}px;top:${at.y.toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;background:${pick(EMBERS, random)}`;
    const dx = (random() - 0.65) * 60;
    const up = 14 + random() * 32;
    spawn(
      timers,
      layer,
      node,
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        { transform: `translate(${(dx * 0.7).toFixed(1)}px, ${(-up).toFixed(1)}px) scale(0.9)`, opacity: 0.9, offset: 0.55 },
        { transform: `translate(${dx.toFixed(1)}px, ${(-up * 0.7).toFixed(1)}px) scale(0.2)`, opacity: 0 },
      ],
      480 + random() * 380,
    );
  }
}

/** As brasas que a insígnia puxa para `at` antes de bater: vêm de `reach` px em volta e somem nela. */
export function gather(timers: number[], layer: Element, at: Point, count: number, reach: number, lifeMs: number, random: () => number): void {
  for (let i = 0; i < count; i++) {
    const node = document.createElement('i');
    const size = 4 + random() * 5;
    node.className = 'xp-brasa';
    node.style.cssText = `left:${at.x}px;top:${at.y}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;background:${pick(EMBERS, random)};opacity:0`;
    const angle = (i / count) * Math.PI * 2 + random();
    const far = reach * (0.6 + random() * 0.4);
    const [x, y] = [(Math.cos(angle) * far).toFixed(0), (Math.sin(angle) * far).toFixed(0)];
    const wait = random() * 0.4;
    spawn(
      timers,
      layer,
      node,
      [
        { transform: `translate(${x}px, ${y}px) scale(0.4)`, opacity: 0 },
        { transform: `translate(${x}px, ${y}px) scale(0.4)`, opacity: 0, offset: wait, easing: 'ease-in' },
        { opacity: 1, offset: wait + (1 - wait) * 0.4 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.9 },
      ],
      lifeMs,
      'linear',
    );
  }
}

/** Cada naipe nas cores dele (vermelho ou papel), ou em ouro. O seletor de texto (U+FE0E) impede o emoji. */
type Suit = readonly [glyph: string, color: string];
const SUITS: readonly [Suit, ...Suit[]] = [
  ['♠\uFE0E', 'var(--color-papel)'],
  ['♥\uFE0E', '#ff6b5a'],
  ['♣\uFE0E', 'var(--color-papel)'],
  ['♦\uFE0E', '#ff6b5a'],
];

/** Os naipes que estouram de `at` para todos os lados, giram e caem. `reach`: até onde o mais longe vai, em px; o tamanho deles vai junto. */
export function suitBurst(timers: number[], layer: Element, at: Point, count: number, reach: number, random: () => number): void {
  for (let i = 0; i < count; i++) {
    const node = document.createElement('i');
    node.className = 'subida-naipe';
    const [suit, color] = pick(SUITS, random);
    node.textContent = suit;
    node.style.cssText = `left:${at.x}px;top:${at.y}px;font-size:${(reach * (0.035 + random() * 0.045)).toFixed(0)}px;color:${random() < 0.45 ? 'var(--color-ouro)' : color}`;
    const angle = (i / count) * Math.PI * 2 + random() * 0.6;
    const far = reach * (0.45 + random() * 0.55);
    const [dx, dy] = [Math.cos(angle) * far, Math.sin(angle) * far * 0.8];
    const spin = (random() - 0.5) * 900;
    spawn(
      timers,
      layer,
      node,
      [
        { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 1, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        { transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) rotate(${(spin * 0.6).toFixed(0)}deg) scale(1)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
        { transform: `translate(${(dx * 1.12).toFixed(0)}px, ${(dy + 90 + random() * 80).toFixed(0)}px) rotate(${spin.toFixed(0)}deg) scale(0.8)`, opacity: 0 },
      ],
      1_300 + random() * 600,
      'linear',
    );
  }
}
