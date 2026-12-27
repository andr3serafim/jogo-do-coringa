/**
 * Entalhe: osso, presa, casco, couro, madeira, ferro velho e cristal, pintados ponto a ponto. Como a placa de `armadura.ts`, cada peça é uma
 * silhueta com uma forma grande, a beira chanfrada e os sulcos, e reflete a cena da carta; mas aqui a cor, o polimento e a aspereza mudam de
 * ponto para ponto (o marfim amarela na raiz, o ferro enferruja no vão), e a luz pode atravessar a peça (o âmbar, a beira fina da presa).
 */
import { f, sample, type Pt } from './lib.ts';
import { disc, dome, rod, shine, type Height, type Metal, type Scene } from './armadura.ts';
import { el, move, off, place, ribbon, spine, type Knot } from './egito/comum.ts';
import { flatten } from './insignias/forja.ts';
import { type Crease, type Vec } from './pelo.ts';
import { dots, type Box } from './tecido.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

type Field<T> = T | ((x: number, y: number) => T);
const read = <T extends number | Vec>(v: Field<T>, x: number, y: number): T => (typeof v === 'function' ? v(x, y) : v);

export interface Piece {
  /** A forma grande, a altura miúda (o grão da matéria) e os vincos (`depth` negativo levanta). */
  form?: Height;
  grit?: Height;
  ridges?: readonly Crease[];
  tint: Field<Vec>;
  /** Quanto espalha a luz em vez de espelhar: 0 = espelho, 1 = couro cru. */
  matte?: Field<number>;
  own?: number;
  /** A largura e a força do chanfro da beira. */
  bevel?: number;
  lip?: number;
  /** Quanto da luz chega a `x, y`. */
  open?: Height;
  /** A luz que sai de dentro ou atravessa: soma, com a distância até a beira em `e`. */
  glow?: (x: number, y: number, e: number) => Vec;
  /** A sombra no que está embaixo: a força, para onde e o desfoque. */
  drop?: number;
  fall?: Pt;
  blur?: 'b05' | 'b1' | 'b2' | 'b3' | 'b6';
  /** O contorno escuro (0 = sem). */
  edge?: number;
  z?: number;
  step?: number;
  tones?: number;
  scene?: Scene;
}

export interface Bench {
  carve: (d: string, o: Piece) => string;
  /** O guizo: a bola, o cinto, a fenda em cruz e o remate que o prende em `dir`. */
  bell: (x: number, y: number, r: number, o: { dir?: Pt; deg?: number; metal: Metal; dark: string; light: string; scene?: Scene }) => string;
  /** Uma tira (couro, corda) ao longo de uma linha, com a costura das duas beiras se `stitch`. */
  strap: (ks: readonly Knot[], w: number | ((u: number) => number), o: Piece & { stitch?: string }) => string;
  defs: () => string;
}

/** Abre a bancada: guarda os recortes das peças. Pede os desfoques `-b05` a `-b3` da carta. */
export function bench(P: string, base: { scene: Scene; step?: number }): Bench {
  let clips = '';
  let count = 0;

  const carve: Bench['carve'] = (d, p) => {
    const id = `${P}-t${count++}`;
    clips += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    const segs: [number, number, number, number][] = [];
    for (const ring of flatten(d)) {
      if (ring.length < 3) continue;
      const [a, b] = [ring[0]!, ring.at(-1)!];
      const pts = Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05 ? ring.slice(0, -1) : ring;
      pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]!; if (Math.hypot(n[0] - q[0], n[1] - q[1]) > 0.02) segs.push([q[0], q[1], n[0], n[1]]); });
    }
    const xs = segs.map((s) => s[0]);
    const ys = segs.map((s) => s[1]);
    const box: Box = [Math.max(-2, Math.min(...xs) - 1.4), Math.max(-2, Math.min(...ys) - 1.4), Math.min(302, Math.max(...xs) + 1.4), Math.min(422, Math.max(...ys) + 1.4)];
    const [bevel, lip] = [p.bevel ?? 2.2, p.lip ?? 0.9];
    const lines = (p.ridges ?? []).map((c) => { const pts = sample(c.line, 16); const r = c.width * 2.6; return { ...c, pts, box: [Math.min(...pts.map((q) => q[0])) - r, Math.min(...pts.map((q) => q[1])) - r, Math.max(...pts.map((q) => q[0])) + r, Math.max(...pts.map((q) => q[1])) + r] }; });
    const high: Height = (x, y) => {
      let z = (p.form?.(x, y) ?? 0) + (p.grit?.(x, y) ?? 0);
      for (const c of lines) {
        if (x < c.box[0]! || x > c.box[2]! || y < c.box[1]! || y > c.box[3]!) continue;
        let best = 1e9;
        c.pts.forEach((q, i) => {
          // O vinco afina nas pontas.
          const u = i / (c.pts.length - 1);
          const w = c.width * (0.35 + 0.65 * Math.sin(Math.PI * clamp(u, 0.06, 0.94)));
          best = Math.min(best, ((x - q[0]) ** 2 + (y - q[1]) ** 2) / (w * w));
        });
        z -= c.depth * Math.exp(-best);
      }
      return z;
    };
    const scene = p.scene ?? base.scene;
    const paint = (x: number, y: number): Vec | undefined => {
      let [best, ex, ey, inside] = [1e9, 0, 0, false];
      for (const [ax, ay, bx, by] of segs) {
        const [vx, vy] = [bx - ax, by - ay];
        const t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1));
        const [qx, qy] = [ax + vx * t - x, ay + vy * t - y];
        const q = qx * qx + qy * qy;
        if (q < best) [best, ex, ey] = [q, qx, qy];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
      const e = Math.sqrt(best);
      if (!inside && e > 1.5) return undefined;
      const k = 0.6;
      let gx = -(high(x + k, y) - high(x - k, y)) / (2 * k);
      let gy = -(high(x, y + k) - high(x, y - k)) / (2 * k);
      const depth = inside ? e : 0;
      if (depth < bevel) {
        const slope = lip * (1 - depth / bevel) ** 1.3 * (inside ? 1 : -1);
        gx += (ex / (e || 1)) * slope;
        gy += (ey / (e || 1)) * slope;
      }
      const l = Math.hypot(gx, gy, 1);
      const c = shine(scene, { tint: read(p.tint, x, y), matte: read(p.matte ?? 0.5, x, y), own: p.own }, [gx / l, gy / l, 1 / l], [x, y, (p.z ?? 0) + high(x, y)]);
      const v = p.open?.(x, y) ?? 1;
      const g = p.glow?.(x, y, depth) ?? [0, 0, 0];
      return [c[0] * v + g[0]!, c[1] * v + g[1]!, c[2] * v + g[2]!];
    };
    const [fx, fy] = p.fall ?? [0, 1.8];
    const edge = p.edge ?? 0.8;
    return (
      (p.drop === 0 ? '' : el(d, `transform="translate(${f(fx)} ${f(fy)})" fill="#030504" fill-opacity="${p.drop ?? 0.75}" filter="url(#${P}-${p.blur ?? 'b1'})"`)) +
      `<g clip-path="url(#${id})">` +
      dots({ box, step: p.step ?? base.step ?? 1.3, haze: `${P}-talha`, tones: p.tones ?? 7, at: paint }) +
      (edge ? el(d, `fill="none" stroke="#050605" stroke-width="${f(edge)}" stroke-opacity=".7"`) : '') +
      '</g>'
    );
  };

  const strap: Bench['strap'] = (ks, w, o) => {
    const wide = typeof w === 'number' ? (): number => w : w;
    const sew = o.stitch ? [-0.68, 0.68].map((s) => ks.map((k, i) => { const [x, y] = off(k, wide(k.u) * s); return `${i ? 'L' : 'M'}${f(x)} ${f(y)}`; }).join('')).join('') : '';
    return (
      carve(ribbon(ks, wide), { ...o, form: o.form ?? rod(ks, (u) => wide(u) * 1.06, 0.4) }) +
      (sew ? el(sew, `fill="none" stroke="#0a0604" stroke-width="1" stroke-opacity=".6" stroke-dasharray="1.9 1.3" stroke-linecap="round" transform="translate(.1 .5)"`) + el(sew, `fill="none" stroke="${o.stitch}" stroke-width=".6" stroke-dasharray="1.7 1.5" stroke-linecap="round"`) : '')
    );
  };

  const bell: Bench['bell'] = (x, y, q, o) => {
    const m = place(x, y, o.deg ?? 0);
    const metal = { tint: o.metal.tint, matte: o.metal.matte, own: o.metal.own, scene: o.scene };
    const [dx, dy] = o.dir ?? [0, -1];
    const neck = spine([[x + dx * (q - 2), y + dy * (q - 2)], [x + dx * (q + 1.4), y + dy * (q + 1.4)], [x + dx * (q + 4.6), y + dy * (q + 4.6)]], 10);
    const slot = move(`M0 ${f(q * 0.24)}L0 ${f(q * 0.88)}`, m) + ([-1, 1] as const).map((s) => move(`M${f(s * q * 0.82)} ${f(q * 0.22)}C${f(s * q * 0.78)} ${f(q * 0.52)} ${f(s * q * 0.58)} ${f(q * 0.72)} ${f(s * q * 0.4)} ${f(q * 0.82)}`, m)).join('');
    const holes = ([[0, 0.24, 0.17], [-0.82, 0.22, 0.09], [0.82, 0.22, 0.09]] as const).map(([a, b, w]) => move(disc(a * q, b * q, q * w), m)).join('');
    const belt = (h: number): string => { const w = Math.sqrt(q * q - h * h) - 0.4; return move(`M${f(-w)} ${f(h)}C${f(-w * 0.5)} ${f(h + q * 0.24)} ${f(w * 0.5)} ${f(h + q * 0.24)} ${f(w)} ${f(h)}`, m); };
    return (
      carve(ribbon(neck, (u) => q * (0.42 - 0.12 * u)), { ...metal, form: rod(neck, (u) => q * (0.45 - 0.12 * u)), bevel: 0.7, z: 20, step: 0.9 }) +
      carve(disc(x, y, q), { ...metal, form: dome([x, y], [q * 1.03, q * 1.03], q), bevel: 0.3, lip: 0.2, z: 20, step: Math.max(0.8, q * 0.09), drop: 0.85, fall: [1, 2] }) +
      el(belt(-q * 0.26) + belt(-q * 0.08), `fill="none" stroke="${o.dark}" stroke-width="${f(q * 0.1)}" stroke-opacity=".85"`) +
      el(belt(-q * 0.35) + belt(0), `fill="none" stroke="${o.light}" stroke-width="${f(q * 0.05)}" stroke-opacity=".7"`) +
      el(slot, `fill="none" stroke="${o.light}" stroke-width="${f(q * 0.14)}" stroke-opacity=".5" stroke-linecap="round" transform="translate(.6 .3)"`) +
      el(slot, `fill="none" stroke="${o.dark}" stroke-width="${f(q * 0.14)}" stroke-linecap="round"`) + el(holes, `fill="${o.dark}"`) +
      el(move(`M${f(-q * 0.62)} ${f(-q * 0.34)}C${f(-q * 0.5)} ${f(-q * 0.66)} ${f(-q * 0.2)} ${f(-q * 0.78)} ${f(q * 0.06)} ${f(-q * 0.76)}C${f(-q * 0.2)} ${f(-q * 0.64)} ${f(-q * 0.44)} ${f(-q * 0.52)} ${f(-q * 0.62)} ${f(-q * 0.34)}Z`, m), `fill="${o.light}" fill-opacity=".85" filter="url(#${P}-b05)"`)
    );
  };

  return {
    carve,
    strap,
    bell,
    defs: () => clips + `<filter id="${P}-talha" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".62"/></filter>`,
  };
}

/** O contorno de um escudo, tirado de meia beira (do alto à ponta) e espelhado: serve para saber onde se está em relação a ela. */
export interface Contour {
  rim: readonly { p: Pt; n: Pt }[];
  /** Quanto um ponto entra (negativo fora) e o ponto da beira mais perto dele. */
  depth: (x: number, y: number) => { in: number; k: { p: Pt; n: Pt } };
  /** O ponto a `t` da volta (0 a 1), `q` para dentro da beira. */
  on: (t: number, q: number) => Pt;
  /** A volta inteira, `q` para dentro; nos cantos, os pontos que se cruzam saem. */
  ring: (q: number, back?: boolean) => string;
}
export function contour(half: readonly Pt[], turned: (p: Pt) => Pt, N = 280): Contour {
  const line = [...half, ...half.map(([x, y]): Pt => [-x, y]).reverse()].map(turned);
  const far = line.reduce<number[]>((a, q, i) => [...a, i ? a[i - 1]! + Math.hypot(q[0] - line[i - 1]![0], q[1] - line[i - 1]![1]) : 0], []);
  const pts = Array.from({ length: N }, (_, i): Pt => { const t = (i / N) * far.at(-1)!; const j = Math.max(1, far.findIndex((v) => v >= t)); const k = (t - far[j - 1]!) / (far[j]! - far[j - 1]! || 1); const [a, b] = [line[j - 1]!, line[j]!]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; });
  const rim = pts.map((q, i) => { const [a, b] = [pts[(i + N - 2) % N]!, pts[(i + 2) % N]!]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: q, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as Pt }; });
  const depth = (x: number, y: number): { in: number; k: { p: Pt; n: Pt } } => { let [best, k] = [1e9, rim[0]!]; for (const q of rim) { const d = (q.p[0] - x) ** 2 + (q.p[1] - y) ** 2; if (d < best) [best, k] = [d, q]; } return { in: Math.sign((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) * Math.sqrt(best), k }; };
  const on = (t: number, q: number): Pt => { const i = (((t % 1) + 1) % 1) * N; const [a, b] = [rim[Math.floor(i) % N]!, rim[(Math.floor(i) + 1) % N]!]; const w = i % 1; const m = (j: 0 | 1): number => a.p[j] + a.n[j] * q + (b.p[j] + b.n[j] * q - a.p[j] - a.n[j] * q) * w; return [m(0), m(1)]; };
  const ring = (q: number, back = false): string => { const run = rim.map((k): Pt => [k.p[0] + k.n[0] * q, k.p[1] + k.n[1] * q]).filter(([x, y]) => q <= 0 || depth(x, y).in > q - 0.3); return `${(back ? run.reverse() : run).map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`; };
  return { rim, depth, on, ring };
}
