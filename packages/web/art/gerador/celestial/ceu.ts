/**
 * O céu comum do Celestial, "Céu da aurora": índigo `#14183a` nos cantos e uma luz no centro (pérola, rosa de aurora, lilás). Cada carta
 * escolhe onde fica a luz e o quanto ela abre; as fitas de aurora, as estrelas e o bokeh passam por uma máscara que deixa as três zonas
 * do valor e dos naipes em paz.
 */
import { between, f, motes, rng } from '../lib.ts';

export const INDIGO = '#14183a';
export const PEARL = '#fff3df';
export const AURORA = '#f2c6c2';
export const AQUA = '#9fe3e0';
export const WHITE_GOLD = '#ffe9a8';
export const LILAC = '#b9a6e8';

export interface SkyOptions {
  /** O centro da luz. */
  cx: number;
  cy: number;
  /** O raio da luz (padrão 230). */
  r?: number;
  /** As cores do centro para fora, antes do índigo (padrão: pérola, aurora, lilás). */
  tones?: readonly string[];
  /** As fitas de aurora: uma curva cada, em [x, y] de pontos de controle `M Q Q`. */
  ribbons?: readonly { d: string; color: string; width: number }[];
  /** O quanto as zonas calmas escurecem (padrão .8). */
  calm?: number;
  /** A zona do valor larga, do 10. */
  ten?: boolean;
  /** A força do centro claro, de 0 a 1 (padrão .18): abaixo de 1, um véu índigo cobre o centro, mais forte onde a luz é mais branca. */
  glow?: number;
  /** Quantas estrelas (padrão 70). */
  stars?: number;
  seed: number;
}

/** A máscara que apaga as três zonas calmas (valor, naipe da mão e naipe do campo); `ten` alarga a do valor para os dois dígitos. */
export function calmMask(id: string, ten = false): string {
  const zones = `<rect x="-30" y="-30" width="${ten ? 233 : 173}" height="164"/><rect x="196" y="-30" width="134" height="156"/><rect x="166" y="286" width="164" height="164"/>`;
  return (
    // O contrário: só as zonas, para escurecê-las por cima da luz.
    `<mask id="${id}-zonas" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><g fill="#fff" filter="url(#${id}-b)">${zones}</g></mask>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="#fff"/>` +
    `<g fill="#000" filter="url(#${id}-b)">${zones}</g></mask>` +
    `<filter id="${id}-b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>`
  );
}

/** Os `defs` e o fundo-longe do céu da aurora. */
export function sky(P: string, o: SkyOptions): { defs: string; longe: string } {
  const r = o.r ?? 230;
  const glow = o.glow ?? 0.18;
  const veil = 1 - glow;
  const tones = o.tones ?? [PEARL, AURORA, LILAC];
  const stops = tones.map((c, i) => `<stop offset="${f((i / tones.length) * 0.62)}" stop-color="${c}"/>`).join('');
  const defs =
    `<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${o.cx}" cy="${o.cy}" r="${r}">${stops}<stop offset=".8" stop-color="#2a2a5e"/><stop offset="1" stop-color="${INDIGO}"/></radialGradient>` +
    `<radialGradient id="${P}-cupula" gradientUnits="userSpaceOnUse" cx="150" cy="${o.cy}" r="290"><stop offset=".45" stop-color="#0b0e26" stop-opacity="0"/><stop offset="1" stop-color="#0b0e26" stop-opacity=".92"/></radialGradient>` +
    `<filter id="${P}-fita" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="540"><feGaussianBlur stdDeviation="7"/></filter>` +
    `<radialGradient id="${P}-veu" gradientUnits="userSpaceOnUse" cx="${o.cx}" cy="${o.cy}" r="${r}"><stop offset="0" stop-color="${INDIGO}" stop-opacity="${f(veil)}"/><stop offset=".4" stop-color="${INDIGO}" stop-opacity="${f(veil * 0.75)}"/><stop offset=".8" stop-color="${INDIGO}" stop-opacity="${f(veil * 0.3)}"/><stop offset="1" stop-color="${INDIGO}" stop-opacity="0"/></radialGradient>` +
    calmMask(`${P}-calmo`, o.ten);
  const rr = rng(o.seed);
  let stars = '';
  for (let i = 0; i < (o.stars ?? 70); i++) {
    // As estrelas ficam onde a luz já caiu para o índigo.
    const a = between(rr, 0, Math.PI * 2);
    const d = between(rr, r * 0.55, 330);
    const x = o.cx + Math.cos(a) * d;
    const y = o.cy + Math.sin(a) * d * 1.2;
    if (x < 4 || x > 296 || y < 4 || y > 416) continue;
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(rr, 0.3, 0.9))}" fill-opacity="${f(between(rr, 0.4, 0.95))}"/>`;
  }
  const ribbons = (o.ribbons ?? [])
    .map((b) => `<path d="${b.d}" fill="none" stroke="${b.color}" stroke-width="${b.width}" stroke-linecap="round" opacity="${f(0.32 * Math.min(0.9, glow * 1.6))}" filter="url(#${P}-fita)"/>`)
    .join('');
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    (veil > 0 ? `<rect width="300" height="420" fill="url(#${P}-veu)"/>` : '') +
    `<g mask="url(#${P}-calmo)">${ribbons}<g fill="#fff">${stars}</g></g>` +
    `<rect width="300" height="420" fill="url(#${P}-cupula)"/>` +
    `<rect width="300" height="420" fill="#0b0e26" fill-opacity="${o.calm ?? 0.8}" mask="url(#${P}-calmo-zonas)"/>`;
  return { defs, longe };
}

/** Bokeh: círculos desfocados de luz, fora das zonas calmas. Precisa do filtro `${P}-b3` (de `blurs`). */
export function bokeh(P: string, seed: number, n: number, cx: number, cy: number, rx: number, ry: number, colors: readonly string[]): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = cx + between(r, -rx, rx);
    const y = cy + between(r, -ry, ry);
    const c = colors[Math.floor(r() * colors.length)];
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 2, 9))}" fill="${c}" fill-opacity="${f(between(r, 0.03, 0.1))}"/>`;
  }
  return `<g mask="url(#${P}-calmo)" filter="url(#${P}-b3)">${out}</g>`;
}

/** Poeira de luz (a aura da faixa 1), fora das zonas calmas. */
export function dust(seed: number, n: number, cx: number, cy: number, rx: number, ry: number): string {
  return `<g fill="${PEARL}" fill-opacity=".3">${motes(seed, Math.round(n * 0.6), cx, cy, rx, ry, 0.3, 0.9)}</g>`;
}
