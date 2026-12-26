/**
 * Asa inteira, feita de penas (`pena.ts`): as de voo, as coberteiras em fileiras e as miúdas que vestem o osso até o bordo de ataque. Cada pena tem
 * o degradê dela, da raiz (na sombra da fileira de cima) à ponta. Quem desenha a carta dá o osso, para onde as penas apontam e as cores.
 */
import { between, f, rng, type Pt } from './lib.ts';
import { ramp, spine } from './egito/comum.ts';
import { feather, spanTo, type Feather } from './pena.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** Uma fileira de coberteiras: quantas, a que distância do osso, o tamanho, até onde vai no osso, o tom (0 a 1) e o quanto se deita ao longo dele. */
export interface Row {
  n: number;
  off: number;
  len: number;
  w: number;
  to: number;
  k: number;
  lean: number;
}

export const ROWS: readonly Row[] = [
  { n: 20, off: 2, len: 31, w: 5, to: 0.94, k: 0.4, lean: 0 },
  { n: 23, off: 0.6, len: 20.5, w: 4.2, to: 0.96, k: 0.6, lean: 0.05 },
  { n: 26, off: -1, len: 13, w: 3.4, to: 0.98, k: 0.8, lean: 0.16 },
  { n: 24, off: -3.2, len: 11, w: 3, to: 0.99, k: 0.7, lean: 0.4 },
  { n: 24, off: -5, len: 10.5, w: 2.4, to: 1, k: 0.95, lean: 0.74 },
];

/** As cores de uma pena: raiz, meio, ponta, haste, beira e barbas. */
export interface Plume {
  root: string;
  mid: string;
  end: string;
  shaft: string;
  edge?: string;
  barb?: Feather['barb'];
}

export interface Wing {
  seed: number;
  /** O prefixo dos ids dos degradês (único por asa). */
  id: string;
  /** Do ombro à ponta da mão, e a direção das penas (graus) ao longo do osso. */
  bone: readonly Pt[];
  angle: (t: number) => number;
  /** A escala das penas. */
  k?: number;
  /** O filtro de relevo da pena. */
  filter: string;
  /** Sem barbas: a asa de trás. */
  plain?: boolean;
  /** Para que lado a pena se curva e estreita: 1 para a asa cujo bordo de ataque fica à direita de quem olha da raiz para a ponta das penas. */
  side?: 1 | -1;
  /** A cor de uma pena: a fileira (0 é voo), o tom sorteado (0 a 1), a raiz e a ponta dela. */
  paint: (row: number, k: number, base: Pt, tip: Pt) => Plume;
  /** A penugem do bordo de ataque se deita na direção do osso em cada ponto (o osso que faz curva), e não na da ponta da asa. */
  follow?: boolean;
  flight?: { n: number; len: (t: number) => number; w?: (hand: number) => number };
  rows?: readonly Row[];
}

/** Uma pena solta com o degradê próprio. */
export function plume(id: string, base: Pt, tip: Pt, c: Plume, a: Omit<Feather, 'fill'>): { defs: string; body: string } {
  return {
    defs: `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(base[0])}" y1="${f(base[1])}" x2="${f(tip[0])}" y2="${f(tip[1])}"><stop offset=".1" stop-color="${c.root}"/><stop offset=".55" stop-color="${c.mid}"/><stop offset=".95" stop-color="${c.end}"/></linearGradient>`,
    body: feather(base, tip, { ...a, fill: `url(#${id})`, shaft: c.shaft, edge: c.edge, barb: c.barb }),
  };
}

export function wing(o: Wing): { defs: string; body: string } {
  const q = rng(o.seed);
  const k = o.k ?? 1;
  const side = o.side ?? 1;
  const bone = spine(o.bone, 120);
  const along = (t: number): Pt => bone[Math.round(clamp(t) * 119)]!.p;
  const heading = (t: number): number => {
    const [a, b] = [along(t - 0.06), along(t + 0.06)];
    const d = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    // O giro mais curto a partir da direção da pena.
    return o.angle(t) + ((((d - o.angle(t)) % 360) + 540) % 360) - 180;
  };
  let [defs, body, count] = ['', '', 0];
  const one = (row: number, t: number, off: number, deg: number, len: number, tone: number, a: Omit<Feather, 'filter' | 'fill'>): void => {
    const base = spanTo(along(t), deg, off);
    const tip = spanTo(base, deg, len * k);
    const p = plume(`${o.id}${(count++).toString(36)}`, base, tip, o.paint(row, tone, base, tip), { ...a, w: a.w * k, bend: (a.bend ?? 0) * side, narrow: (a.narrow ?? 0.6) * side, filter: o.filter, plain: o.plain || row > 2 });
    defs += p.defs;
    body += p.body;
  };
  const flight = o.flight ?? { n: 23, len: (t: number): number => (t < 0.5 ? 42 + t * 38 : 61 + Math.sin(clamp((t - 0.5) / 0.5) * 2.2) * 18 - clamp((t - 0.5) / 0.5) ** 3 * 16) };
  for (let i = 0; i < flight.n; i++) {
    const t = i / (flight.n - 1);
    const hand = clamp((t - 0.5) / 0.5);
    one(0, t * 0.985, 3, o.angle(t) + between(q, -1.2, 1.2), flight.len(t), between(q, 0.3, 0.6) + hand * 0.2, { seed: o.seed * 100 + i, w: flight.w?.(hand) ?? 6.2 - hand * 1.4, sharp: 0.3 + hand * 0.4, narrow: 0.62 - hand * 0.12, bend: 2 + hand * 4, splits: i % 3 === 0 ? 1 : 0, from: 0.42 });
  }
  (o.rows ?? ROWS).forEach((row, j) => {
    for (let i = 0; i < row.n; i++) {
      const t = (i / (row.n - 1)) * row.to;
      // Perto do bordo de ataque a pena se deita ao longo do osso; na ponta da mão o osso afina.
      const up = o.follow ? heading(t) : o.angle(1) + 8 * side;
      const deg = o.angle(t) + (up - o.angle(t)) * row.lean + between(q, -3, 3);
      one(j + 1, t, row.off * (row.off < 0 ? 1.5 - t * 1.1 : 1), deg, row.len * (0.92 + 0.2 * Math.sin(t * 3)) * between(q, 0.92, 1.08), clamp(row.k + between(q, -0.14, 0.14)), { seed: o.seed * 1000 + j * 100 + i, w: row.w, sharp: 0.14, narrow: 0.8, bend: 1.2, splits: 0, from: 0.5 });
    }
  });
  return { defs, body };
}

export { ramp, spanTo };
