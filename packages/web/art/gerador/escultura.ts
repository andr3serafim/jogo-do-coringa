/**
 * Escultura: peças pequenas de carne, osso, porcelana ou metal fosco modeladas em massas (`bulk`, em `pelo.ts`) e pintadas ponto a ponto. O mapa
 * de alturas tem um ponto por unidade da carta, pouco para um rosto ou um crânio; aqui a peça se modela ampliada e volta ao tamanho dela na
 * pintura. As medidas entram sempre em unidades da carta (ou da peça, com `at`).
 */
import { type Pt } from './lib.ts';
import { at as put, move, type Matrix } from './egito/comum.ts';
import { flatten } from './insignias/forja.ts';
import { bulk, contour, limb, mass, type Bulk, type Crease, type Part, type Vec } from './pelo.ts';
import { hide, wetLight, type WetLamp } from './molhado.ts';

/** As ferramentas de modelar, nas unidades da peça: o membro, a massa e o vinco. */
export interface Tools {
  L: (...pts: readonly (readonly [number, number, number, number])[]) => Part;
  M: (x: number, y: number, z: number, rx: number, ry: number, rz: number, deg?: number) => Part;
  C: (width: number, depth: number, ...line: readonly Pt[]) => Crease;
}

export interface Clay {
  body: Bulk;
  /** A silhueta, na carta. */
  outline: string;
  /** Da carta para o mapa ampliado. */
  up: (x: number, y: number) => Pt;
  /** A distância até a beira e a altura, em unidades da carta. */
  edge: (x: number, y: number) => number;
  z: (x: number, y: number) => number;
  zoom: number;
}

/** Modela uma peça: `mid` é o meio dela na carta, `zoom` a ampliação (o mapa cobre 300 / zoom por 420 / zoom unidades) e `at` leva a peça à carta. */
export function clay(o: { mid: Pt; zoom: number; at?: Matrix; join?: number; fold?: number; level?: number; parts: (t: Tools) => Part[]; creases?: (t: Tools) => Crease[] }): Clay {
  const m: Matrix = o.at ?? [1, 0, 0, 1, 0, 0];
  const s = Math.hypot(m[0], m[1]);
  const k = s * o.zoom;
  const up = (x: number, y: number): Pt => [(x - o.mid[0]) * o.zoom + 150, (y - o.mid[1]) * o.zoom + 210];
  const pt = (x: number, y: number): Pt => up(...(put(m, [x, y]) as [number, number]));
  const tools: Tools = {
    L: (...pts) => limb(pts.map(([x, y, z, r]) => [...pt(x, y), z * k, r * k] as const)),
    M: (x, y, z, rx, ry, rz, deg = 0) => {
      const a = (deg * Math.PI) / 180;
      const turn = (Math.atan2(m[1] * Math.cos(a) + m[3] * Math.sin(a), m[0] * Math.cos(a) + m[2] * Math.sin(a)) * 180) / Math.PI;
      return mass([...pt(x, y), z * k], [rx * k, ry * k, rz * k], turn);
    },
    C: (width, depth, ...line) => ({ line: line.map(([x, y]) => pt(x, y)), width: width * k, depth: depth * k }),
  };
  const body = bulk(o.parts(tools), { join: (o.join ?? 3) * k, fold: Math.max(2, Math.round((o.fold ?? 4) * k)), creases: o.creases?.(tools) });
  const back: Matrix = [1 / o.zoom, 0, 0, 1 / o.zoom, o.mid[0] - 150 / o.zoom, o.mid[1] - 210 / o.zoom];
  return {
    body,
    outline: move(contour(body, [-6, -6, 306, 426], o.level ?? -0.6, 1 + o.zoom * 0.5), back),
    up,
    edge: (x, y) => body.edge(...(up(x, y) as [number, number])) / o.zoom,
    z: (x, y) => body.z(...(up(x, y) as [number, number])) / o.zoom,
    zoom: o.zoom,
  };
}

export interface Flesh {
  id: string;
  lamps: readonly WetLamp[];
  ambient: Vec;
  tint: (x: number, y: number) => Vec;
  haze: string;
  grain?: string;
  step?: number;
  fine?: number;
  /** Quem mais faz sombra nela (só com a mesma ampliação). */
  by?: Bulk;
  /** Onde não pintar: o que outra peça cobre. */
  skip?: (x: number, y: number) => boolean;
}

/** Pinta a peça com as luzes da carta. */
export function flesh(c: Clay, o: Flesh): string {
  const [xs, ys]: [number[], number[]] = [[], []];
  for (const ring of flatten(c.outline)) for (const [x, y] of ring) { xs.push(x); ys.push(y); }
  if (!xs.length) return '';
  const lamps = o.lamps.map((l): WetLamp => ({ ...l, ...(l.at ? { at: [...c.up(l.at[0], l.at[1]), l.at[2] * c.zoom] as unknown as Vec, reach: (l.reach ?? 80) * c.zoom } : {}), ...(l.rim ? { rim: l.rim * c.zoom } : {}) }));
  const light = wetLight(c.body, lamps, o.ambient, o.by ?? c.body);
  return hide({
    outline: c.outline,
    clip: o.id,
    where: (x, y) => c.edge(x, y) < 1.6 && !o.skip?.(x, y),
    box: [Math.min(...xs) - 1.5, Math.min(...ys) - 1.5, Math.max(...xs) + 1.5, Math.max(...ys) + 1.5],
    step: o.step ?? 1,
    light: (x, y, n) => light(...(c.up(x, y) as [number, number]), n),
    tint: o.tint,
    haze: o.haze,
    grain: o.grain,
    fine: o.fine ?? 6,
  });
}

/** Um rosto de homem, de frente, com o meio dos olhos em 0, 0 e 26 de largura: arcada, nariz, faces e queixo. Para ficar no escuro, só com a beira acesa. */
export const faceParts = ({ L, M }: Tools): Part[] => [
  M(0, -8, -3, 15, 18, 15),
  L([0, 8, 1, 13.2], [0, 18, 1, 11], [0, 26, 2, 8]),
  M(-7.8, 8, 6.6, 4.6, 2.6, 5, -28),
  M(7.8, 8, 6.6, 4.6, 2.6, 5, 28),
  L([-11.4, -2, 8, 1.8], [-7, -4.4, 11.4, 2.3], [-2.4, -3.2, 13.2, 1.9]),
  L([11.4, -2, 8, 1.8], [7, -4.4, 11.4, 2.3], [2.4, -3.2, 13.2, 1.9]),
  L([0, -3.4, 12.6, 1.9], [0, 3, 15.4, 1.7], [0, 9.4, 18, 2.4]),
  L([-3.2, 11, 13.6, 1.5], [0, 11.6, 15.6, 1.6], [3.2, 11, 13.6, 1.5]),
];
export const faceCreases = ({ C }: Tools): Crease[] => [
  C(1.5, 2.2, [-10.2, 0.6], [-6.6, 1.4], [-3, 1.8]),
  C(1.5, 2.2, [10.2, 0.6], [6.6, 1.4], [3, 1.8]),
  C(0.8, 0.9, [-4, 11], [-7, 14.4], [-8.4, 18]),
  C(0.8, 0.9, [4, 11], [7, 14.4], [8.4, 18]),
];
