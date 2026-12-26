/**
 * Armadura de placas, pintada ponto a ponto. Cada placa é uma silhueta com uma forma grande (a cúpula da ombreira, o barril do antebraço), a
 * beira chanfrada e os sulcos; da altura sai a inclinação, e a inclinação reflete a cena: o céu, o horizonte escuro e as lâmpadas dela. É o
 * reflexo que faz o metal, e não um brilho por cima. O debrum, as gravuras e as pedras são vetor, por cima, para a beira ficar viva.
 *
 * Vêm junto as mãos de luva fechadas num cabo: os dedos são membros de verdade, com a dobra, a costura e a sombra de um sobre o outro.
 */
import { f, sample, type Pt } from './lib.ts';
import { at as put, el, move, place, relief, ribbon, spine, type Knot, type Matrix } from './egito/comum.ts';
import { flatten } from './insignias/forja.ts';
import { fbm } from './natureza.ts';
import { bulk, contour, limb, mass, type Bulk, type Crease, type Part, type Vec } from './pelo.ts';
import { hide, wetLight, type WetLamp } from './molhado.ts';
import { dots, type Box } from './tecido.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const unit = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---------------------------------------------------------------------------------------------------------------------------------
// A cena que o metal reflete

/** Uma lâmpada perto: um ponto ou, com `to`, um fio de luz (a lâmina acesa). `hard` fecha o reflexo; `veil` diz o quanto a luz passa em `x, y`. */
export interface Glow {
  at: Vec;
  to?: Vec;
  color: Vec;
  reach: number;
  hard?: number;
  veil?: (x: number, y: number) => number;
}

export interface Scene {
  /** A cor do alto, a do chão e o quanto o horizonte entre os dois escurece (0 a 1). */
  sky: Vec;
  ground: Vec;
  horizon?: number;
  /** Janelas de luz: de onde vêm, a abertura (o cosseno em que somem) e a cor. */
  windows?: readonly { dir: Vec; wide: number; color: Vec }[];
  glows?: readonly Glow[];
}

/** O metal: a cor que ele dá ao reflexo e o quanto espalha a luz em vez de espelhar (0 = espelho; 1 = couro). */
export interface Metal {
  tint: Vec;
  matte: number;
  /** Quanto o metal troca a cor do reflexo pela dele (o ouro sob céu azul segue ouro). */
  own?: number;
}

/** O ponto do fio de luz mais perto de `p`. */
const nearest = (g: Glow, p: Vec): Vec => {
  if (!g.to) return g.at;
  const d: Vec = [g.to[0] - g.at[0], g.to[1] - g.at[1], g.to[2] - g.at[2]];
  const t = clamp(dot([p[0] - g.at[0], p[1] - g.at[1], p[2] - g.at[2]], d) / (dot(d, d) || 1));
  return [g.at[0] + d[0] * t, g.at[1] + d[1] * t, g.at[2] + d[2] * t];
};

/** A cor que sai de um ponto `p` de inclinação `n`. */
export function shine(scene: Scene, metal: Metal, n: Vec, p: Vec): Vec {
  const r: Vec = [2 * n[2] * n[0], 2 * n[2] * n[1], 2 * n[2] * n[2] - 1];
  const up = -r[1];
  const k = ease(-0.55, 0.75, up);
  const band = 1 - (scene.horizon ?? 0.7) * Math.exp(-(((up + 0.36) / 0.26) ** 2));
  const c = [0, 1, 2].map((i) => (scene.ground[i]! * (1 - k) + scene.sky[i]! * k) * (band * (1 - metal.matte) + metal.matte * (0.45 + 0.55 * n[2]))) as [number, number, number];
  for (const w of scene.windows ?? []) {
    const d = unit(w.dir);
    const e = ease(w.wide, w.wide + (1 - w.wide) * 0.55, dot(r, d)) * (1 - metal.matte) + clamp(dot(n, d)) * metal.matte * 0.55;
    for (let i = 0; i < 3; i++) c[i]! += w.color[i]! * e;
  }
  for (const g of scene.glows ?? []) {
    const q = nearest(g, p);
    const to: Vec = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(to[0], to[1], to[2]) || 1;
    const d: Vec = [to[0] / l, to[1] / l, to[2] / l];
    const e = (clamp(dot(r, d)) ** (g.hard ?? 5) * (1 - metal.matte) + clamp(dot(n, d) + 0.1) * (0.16 + 0.6 * metal.matte)) * (g.veil?.(p[0], p[1]) ?? 1) / (1 + (l / g.reach) ** 2);
    for (let i = 0; i < 3; i++) c[i]! += g.color[i]! * e;
  }
  const own = metal.own ?? 0;
  const y = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2;
  return [0, 1, 2].map((i) => (c[i]! + (y - c[i]!) * own) * metal.tint[i]!) as unknown as Vec;
}

/** Um círculo como caminho de curvas: as placas não leem o comando `A`. */
export function disc(x: number, y: number, r: number): string {
  const k = r * 0.5523;
  return `M${f(x)} ${f(y - r)}C${f(x + k)} ${f(y - r)} ${f(x + r)} ${f(y - k)} ${f(x + r)} ${f(y)}C${f(x + r)} ${f(y + k)} ${f(x + k)} ${f(y + r)} ${f(x)} ${f(y + r)}C${f(x - k)} ${f(y + r)} ${f(x - r)} ${f(y + k)} ${f(x - r)} ${f(y)}C${f(x - r)} ${f(y - k)} ${f(x - k)} ${f(y - r)} ${f(x)} ${f(y - r)}Z`;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// As formas grandes

/** A altura de uma superfície em `x, y`. */
export type Height = (x: number, y: number) => number;

/** Uma cúpula: o centro, os dois raios, a altura e o giro em graus. */
export function dome(c: Pt, r: Pt, high: number, deg = 0): Height {
  const a = (deg * Math.PI) / 180;
  const [cs, sn] = [Math.cos(a), Math.sin(a)];
  return (x, y) => {
    const [dx, dy] = [x - c[0], y - c[1]];
    const q = ((dx * cs + dy * sn) / r[0]) ** 2 + ((-dx * sn + dy * cs) / r[1]) ** 2;
    return q < 0.96 ? high * Math.sqrt(1 - q) : high * (0.2 - (q - 0.96) * 2.5);
  };
}

/** Um barril: o eixo de `a` a `b` e o raio em cada ponta. `flat` achata a frente dele. */
export function barrel(a: Pt, b: Pt, r0: number, r1: number, flat = 1): Height {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [tx, ty] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return (x, y) => {
    const [dx, dy] = [x - a[0], y - a[1]];
    const r = r0 + (r1 - r0) * clamp((dx * tx + dy * ty) / l);
    const q = (-dx * ty + dy * tx) / r;
    return (Math.abs(q) < 0.98 ? Math.sqrt(1 - q * q) : 0.2 - (Math.abs(q) - 0.98) * 5) * r * flat;
  };
}

/** Uma vara redonda ao longo de uma espinha (o arco, uma correia, uma volta de pano): `w` é a meia-largura, `flat` achata a frente. */
export function rod(ks: readonly Knot[], w: (u: number) => number, flat = 1): Height {
  return (x, y) => {
    let [best, near] = [1e9, ks[0]!];
    for (const k of ks) {
      const q = (x - k.p[0]) ** 2 + (y - k.p[1]) ** 2;
      if (q < best) [best, near] = [q, k];
    }
    const r = w(near.u);
    const q = ((x - near.p[0]) * near.n[0] + (y - near.p[1]) * near.n[1]) / r;
    return (Math.abs(q) < 0.98 ? Math.sqrt(1 - q * q) : 0.2 - (Math.abs(q) - 0.98) * 5) * r * flat;
  };
}

export const add = (...hs: readonly Height[]): Height => (x, y) => hs.reduce((s, h) => s + h(x, y), 0);
/** A altura do outro lado da carta. */
export const flipped = (h: Height, cx = 150): Height => (x, y) => h(cx * 2 - x, y);
export const flipPts = (pts: readonly Pt[], cx = 150): Pt[] => pts.map(([x, y]) => [cx * 2 - x, y]);

/** O caminho de uma peça de braço ou de perna, de `a` a `b`, com a meia-largura em cada ponta e a boca arredondada: vai com `barrel`. */
export function sleeve(a: Pt, b: Pt, w0: number, w1: number): string {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = place(a[0], a[1], (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
  return move(`M0 ${f(-w0)}C${f(L * 0.35)} ${f(-w0 * 1.06)} ${f(L * 0.7)} ${f(-w1 * 1.14)} ${f(L)} ${f(-w1)}C${f(L + w1 * 0.4)} ${f(-w1 * 0.5)} ${f(L + w1 * 0.4)} ${f(w1 * 0.5)} ${f(L)} ${f(w1)}C${f(L * 0.7)} ${f(w1 * 1.14)} ${f(L * 0.35)} ${f(w0 * 1.06)} 0 ${f(w0)}Z`, m);
}

/** Um espinho, da base `a` à ponta `b`, com `w` de meia-largura na base; `foot` é o anel em que ele nasce. */
export function thorn(a: Pt, b: Pt, w: number): { spike: string; foot: string } {
  const [x, y] = a;
  const [dx, dy] = [b[0] - x, b[1] - y];
  const l = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / l, dx / l];
  return {
    spike: `M${f(x + nx * w)} ${f(y + ny * w)}Q${f(x + dx * 0.4 + nx * w * 0.5)} ${f(y + dy * 0.4 + ny * w * 0.5)} ${f(b[0])} ${f(b[1])}Q${f(x + dx * 0.4 - nx * w * 0.5)} ${f(y + dy * 0.4 - ny * w * 0.5)} ${f(x - nx * w)} ${f(y - ny * w)}Q${f(x - dx * 0.08)} ${f(y - dy * 0.08)} ${f(x + nx * w)} ${f(y + ny * w)}Z`,
    foot: `M${f(x + nx * (w + 2))} ${f(y + ny * (w + 2))}Q${f(x - dx * 0.1)} ${f(y - dy * 0.1)} ${f(x - nx * (w + 2))} ${f(y - ny * (w + 2))}L${f(x - nx * (w + 1.4) + dx * 0.1)} ${f(y - ny * (w + 1.4) + dy * 0.1)}Q${f(x + dx * 0.02)} ${f(y + dy * 0.02)} ${f(x + nx * (w + 1.4) + dx * 0.1)} ${f(y + ny * (w + 1.4) + dy * 0.1)}Z`,
  };
}

/**
 * A malha de ferro: fileiras de elos em telha, dentro de `d` (o recorte é o `clip`, que já existe). `light` diz o quanto cada ponto recebe, de 0
 * a 1, e `tones` as cores do fundo ao brilho; `lean` entorta as fileiras com o corpo (quanto a fileira desce em cada x).
 */
export function chain(o: { clip: string; d: string; box: Box; light: Height; tones: readonly string[]; lean?: (x: number) => number; size?: number }): string {
  const s = o.size ?? 1;
  const rows = o.tones.map(() => '');
  for (let y = o.box[1], i = 0; y <= o.box[3]; y += 1.75 * s, i++) {
    for (let x = o.box[0] + (i % 2 ? 1.25 * s : 0); x <= o.box[2]; x += 2.5 * s) {
      const q = y + (o.lean?.(x) ?? 0);
      const k = Math.min(o.tones.length - 1, Math.max(0, Math.round(o.light(x, q) * (o.tones.length - 1))));
      rows[k] += `M${f(x - 1 * s)} ${f(q - 0.4 * s)}q${f(1 * s)} ${f(2 * s)} ${f(2 * s)} 0`;
    }
  }
  return `<g clip-path="url(#${o.clip})">${el(o.d, `fill="${o.tones[0]}"`)}${rows.map((d, i) => (d ? el(d, `fill="none" stroke="${o.tones[i]}" stroke-width="${f(0.9 * s)}" stroke-linecap="round"`) : '')).join('')}</g>`;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// O contorno

/** Tira os pontos que quase não mudam a linha (Douglas-Peucker). */
function thin(line: readonly Pt[], tol: number): Pt[] {
  if (line.length < 3) return [...line];
  const [a, b] = [line[0]!, line.at(-1)!];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [far, at] = [0, 0];
  line.forEach((p, i) => {
    const q = l ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (q > far) [far, at] = [q, i];
  });
  return far <= tol ? [a, b] : [...thin(line.slice(0, at + 1), tol).slice(0, -1), ...thin(line.slice(at), tol)];
}

/** O contorno de uma placa em pontos, sem repetir o primeiro no fim. */
const outlineOf = (d: string): Pt[][] =>
  flatten(d).filter((q) => q.length > 2).map((q) => { const [a, b] = [q[0]!, q.at(-1)!]; const p = thin(q, 0.06); return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05 ? p.slice(0, -1) : p; });

/** O mesmo contorno, `by` para dentro: o eixo do debrum. */
function inset(ring: readonly Pt[], by: number): string {
  const area = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]!; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  const turn = area > 0 ? 1 : -1;
  const side = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-(b[1] - a[1]) / l) * turn, ((b[0] - a[0]) / l) * turn]; };
  return ring.map((p, i) => {
    const [n, m] = [side(ring[(i + ring.length - 1) % ring.length]!, p), side(p, ring[(i + 1) % ring.length]!)];
    const k = by / Math.max(0.55, (1 + n[0] * m[0] + n[1] * m[1]) / 2);
    return `${i ? 'L' : 'M'}${f(p[0] + ((n[0] + m[0]) / 2) * k)} ${f(p[1] + ((n[1] + m[1]) / 2) * k)}`;
  }).join('') + 'Z';
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A forja

export interface PlateLook {
  form?: Height;
  metal?: Metal;
  /** A largura e a força do chanfro da beira. */
  bevel?: number;
  lip?: number;
  /** Vincos (`depth` positivo) e quinas levantadas (negativo). */
  ridges?: readonly Crease[];
  /** A gravura, em traço: o sulco escuro e o fio de luz embaixo dele. */
  grooves?: string;
  /** O debrum de ouro: a largura à vista (0 = sem). */
  trim?: number;
  /** A sombra que a placa joga no que está embaixo (0 a 1) e para onde. */
  drop?: number;
  fall?: Pt;
  /** Quanto da luz chega a `x, y`: a sombra de quem está por cima. */
  open?: (x: number, y: number) => number;
  /** A altura da placa inteira, para a lâmpada de perto. */
  z?: number;
  step?: number;
}

export interface Forge {
  plate: (d: string, o?: PlateLook) => string;
  /** Um corpo de massas (`bulk`) vestido de pano, couro ou metal, com a sombra das dobras dele. */
  dress: (b: Bulk, o?: PlateLook) => string;
  /** O ouro em relevo: um caminho cheio, com a sombra dele. */
  gold: (d: string, drop?: number) => string;
  /** Uma pedra redonda no engaste. */
  gem: (x: number, y: number, r: number) => string;
  defs: () => string;
}

/** Abre uma forja: guarda os `defs` das placas e devolve o que as desenha. `from` é de onde vem a luz do ouro, em graus, como no `relief`. */
export function forge(P: string, o: { scene: Scene; metal: Metal; step?: number; from: number; gold?: readonly [string, string, string]; stone?: readonly [string, string, string]; dent?: number }): Forge {
  let clips = '';
  let count = 0;
  const worn = fbm(77, 3);
  const [g0, g1, g2] = o.gold ?? ['#fff0be', '#e8b455', '#8a5a1e'];
  const [s0, s1, s2] = o.stone ?? ['#cfe4ff', '#3f7be8', '#0a1658'];

  const plate: Forge['plate'] = (d, p = {}) => {
    const id = `${P}-p${count++}`;
    clips += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    const rings = outlineOf(d);
    const segs: [number, number, number, number][] = rings.flatMap((ring) => ring.map((a, i): [number, number, number, number] => { const b = ring[(i + 1) % ring.length]!; return [a[0], a[1], b[0], b[1]]; }));
    const xs = segs.map((s) => s[0]);
    const ys = segs.map((s) => s[1]);
    const box: Box = [Math.min(...xs) - 1.4, Math.min(...ys) - 1.4, Math.max(...xs) + 1.4, Math.max(...ys) + 1.4];
    const metal = p.metal ?? o.metal;
    const [bevel, lip] = [p.bevel ?? 2.4, p.lip ?? 1.1];
    const lines = (p.ridges ?? []).map((c) => ({ ...c, pts: sample(c.line, 26) }));
    const high: Height = (x, y) => {
      let z = p.form?.(x, y) ?? 0;
      for (const c of lines) {
        let best = 1e9;
        for (const q of c.pts) best = Math.min(best, (x - q[0]) ** 2 + (y - q[1]) ** 2);
        z -= c.depth * Math.exp(-best / (c.width * c.width));
      }
      return z + worn(x / 9, y / 9) * (o.dent ?? 0.35);
    };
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
      const k = 0.7;
      let gx = -(high(x + k, y) - high(x - k, y)) / (2 * k);
      let gy = -(high(x, y + k) - high(x, y - k)) / (2 * k);
      const depth = inside ? e : 0;
      if (depth < bevel) {
        const slope = lip * (1 - depth / bevel) ** 1.3 * (inside ? 1 : -1);
        gx += (ex / (e || 1)) * slope;
        gy += (ey / (e || 1)) * slope;
      }
      const n = unit([gx, gy, 1]);
      const c = shine(o.scene, metal, n, [x, y, (p.z ?? 0) + high(x, y)]);
      const v = p.open?.(x, y) ?? 1;
      return [c[0] * v, c[1] * v, c[2] * v];
    };
    const [fx, fy] = p.fall ?? [0, 1.8];
    const w = p.trim ?? 0;
    return (
      (p.drop === 0 ? '' : el(d, `transform="translate(${f(fx)} ${f(fy)})" fill="#05060c" fill-opacity="${p.drop ?? 0.75}" filter="url(#${P}-b1)"`)) +
      el(d, 'fill="#0a0c14"') +
      `<g clip-path="url(#${id})">` +
      dots({ box, step: p.step ?? o.step ?? 1.3, haze: `${P}-junta`, tones: 8, at: paint }) +
      (p.grooves ? el(p.grooves, 'fill="none" stroke="#0a0c16" stroke-width="1" stroke-opacity=".8" stroke-linecap="round"') + el(p.grooves, 'fill="none" stroke="#f4f8ff" stroke-width=".4" stroke-opacity=".7" stroke-linecap="round" transform="translate(.1 .75)"') : '') +
      (w ? el(d, `fill="none" stroke="#0a0608" stroke-width="${f(w * 2 + 1.6)}" stroke-opacity=".8"`) + el(rings.map((q) => inset(q, w / 2 + 0.15)).join(''), `fill="none" stroke="url(#${P}-ouro)" stroke-width="${f(w)}" stroke-linejoin="round" filter="url(#${P}-debrum)"`) : el(d, 'fill="none" stroke="#06070e" stroke-width=".9" stroke-opacity=".75"')) +
      '</g>'
    );
  };

  return {
    plate,
    dress: (b, p = {}) =>
      plate(contour(b, [-6, -6, 306, 426], -0.3, 1.4), { bevel: 1, lip: 0.5, ...p, form: p.form ? add(b.z, p.form) : b.z, open: (x, y) => (1 - 0.75 * b.hollow(x, y)) * (p.open?.(x, y) ?? 1) }),
    gold: (d, drop = 0.8) => (drop ? el(d, `transform="translate(0 1.3)" fill="#0a0508" fill-opacity="${drop}" filter="url(#${P}-b05)"`) : '') + el(d, `fill="url(#${P}-ouro)" stroke="#2a1606" stroke-width=".5" filter="url(#${P}-debrum)"`),
    gem: (x, y, r) =>
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 1)}" fill="url(#${P}-ouro)" filter="url(#${P}-debrum)"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 0.25)}" fill="#0a0a20"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${P}-pedra)"/>` +
      `<ellipse cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.38)}" rx="${f(r * 0.34)}" ry="${f(r * 0.22)}" fill="#fff" fill-opacity=".9"/>`,
    defs: () =>
      clips +
      `<filter id="${P}-junta" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".72"/></filter>` +
      `<linearGradient id="${P}-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g0}"/><stop offset=".5" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>` +
      `<radialGradient id="${P}-pedra" cx=".4" cy=".34" r=".72"><stop offset="0" stop-color="${s0}"/><stop offset=".42" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></radialGradient>` +
      relief(`${P}-debrum`, { soft: 0.75, height: 2.6, from: o.from, elevation: 44, light: '#fff4dc', diffuse: 1.3, ambient: 0.22, spec: 0.75, shine: 18, specColor: '#fff0c4' }),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// O pano que vai com ela

export interface Fabric {
  id: string;
  d: string;
  box: Box;
  scene: Scene;
  /** A altura das pregas; abaixo de -8, não há pano. */
  height: Height;
  /** A cor do pano, já com a sombra do lugar (o vale, o que está por cima). */
  tint: (x: number, y: number) => Vec;
  /** A luz de trás que atravessa a beira fina. */
  through?: (x: number, y: number) => Vec;
  z?: number;
  step?: number;
  tones?: number;
  haze: string;
}

/** Um pano liso aceso pela mesma cena da armadura. Sem a trama do `drape`: a prega é que fala, e a peça grande pesa menos. */
export function fabric(o: Fabric): { defs: string; body: string } {
  const k = 0.8;
  const slope = (x: number, y: number, dx: number, dy: number): number => {
    const [a, b] = [o.height(x + dx * k, y + dy * k), o.height(x - dx * k, y - dy * k)];
    return a < -8 || b < -8 ? (a < -8 ? -1.4 : 1.4) : (a - b) / (2 * k);
  };
  const paint = (x: number, y: number): Vec | undefined => {
    const z = o.height(x, y);
    if (z < -8) return undefined;
    const c = shine(o.scene, { tint: o.tint(x, y), matte: 1 }, unit([-slope(x, y, 1, 0), -slope(x, y, 0, 1), 1]), [x, y, (o.z ?? 0) + z]);
    const t = o.through?.(x, y) ?? [0, 0, 0];
    return [c[0] + t[0], c[1] + t[1], c[2] + t[2]];
  };
  return { defs: `<clipPath id="${o.id}"><path d="${o.d}"/></clipPath>`, body: `<g clip-path="url(#${o.id})">${dots({ box: o.box, step: o.step ?? 1.6, tones: o.tones ?? 7, haze: o.haze, at: paint })}</g>` };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// As mãos no cabo

/** Uma mão fechada num cabo em pé, vista de frente: `at` é o meio do punho, `side` de que lado chega o braço (-1 = esquerda), `deg` o giro dela. */
export interface Fist {
  at: Pt;
  side: 1 | -1;
  deg?: number;
  s?: number;
  /** O polegar por cima do cabo, apontado para o pomo (a mão de cima); sem isto, ele fica atrás da outra mão. */
  thumb?: boolean;
  /** A mão vista pelo lado da palma: o polegar cruza o cabo, e as pontas dos dedos dão a volta e voltam para quem olha. */
  palm?: boolean;
}

/** Quanto o mapa das mãos é maior que a carta: um dedo tem 6 unidades, e o relevo tem um ponto por unidade. */
const ZOOM = 4.4;

export interface Hands {
  fists: readonly Fist[];
  /** O meio do conjunto, na carta. */
  mid: Pt;
  lamps: readonly WetLamp[];
  ambient: Vec;
  /** A cor do couro (linear). */
  tint: Vec;
  /** A mão nua: sem as costuras da luva. */
  bare?: boolean;
  /** Ids do desfoque e do couro (`leather`). */
  haze: string;
  grain?: string;
  step?: number;
}

/**
 * As luvas: de cada mão se veem as costas, os quatro dedos por cima do cabo, um sobre o outro, que dobram do outro lado, e o polegar por trás
 * do indicador. Tudo num relevo só, para uma mão jogar sombra na outra.
 */
export function gloves(id: string, o: Hands): { defs: string; body: string; outline: string } {
  const local = ([x, y]: Pt): Pt => [(x - o.mid[0]) * ZOOM + 150, (y - o.mid[1]) * ZOOM + 210];
  const card: Matrix = [1 / ZOOM, 0, 0, 1 / ZOOM, o.mid[0] - 150 / ZOOM, o.mid[1] - 210 / ZOOM];
  const parts: Part[] = [];
  const creases: Crease[] = [];
  let [seams, clefts, contact] = ['', '', ''];
  for (const h of o.fists) {
    const s = h.s ?? 1;
    const m = place(h.at[0], h.at[1], h.deg ?? 0, s, h.side > 0);
    const pt = (x: number, y: number): Pt => local(put(m, [x, y]));
    const L = (...pts: readonly (readonly [number, number, number, number])[]): Part => limb(pts.map(([x, y, z, r]) => { const [a, b] = pt(x, y); return [a, b, z * ZOOM * s, r * ZOOM * s] as const; }));
    const M = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Part => { const [a, b] = pt(x, y); const k = ZOOM * s; return mass([a, b, z * k], [rx * k, ry * k, rz * k], (h.deg ?? 0) * 1); };
    if (h.palm) {
      parts.push(L([-27, 0.8, -3, 6.8], [-20, 0.4, -1.4, 7.2]), M(-12, 1, -2.4, 9.4, 9.6, 5), M(-11.4, -4.6, -0.6, 7.4, 5.4, 4.8));
      for (const [y, r, k] of [[-2.6, 2.8, 0], [2.9, 2.75, 0.7], [7.9, 2.35, -0.9]] as const) {
        parts.push(L([7 + k, y - 0.3, -3.4, r * 0.86], [8.6 + k, y - 0.2, 1.2, r], [6.4, y, 5.4, r * 1.04], [1.8, y + 0.2, 7.2, r * 0.98], [-2.6, y + 0.4, 6.4, r * 0.94], [-5, y + 0.5, 4.4, r * 0.84]));
        creases.push({ line: [pt(3.8, y - r), pt(4.2, y), pt(3.8, y + r)], width: 1.7 * s, depth: 2.6 * s });
        creases.push({ line: [pt(-1.6, y - r * 0.9), pt(-1.2, y), pt(-1.6, y + r * 0.9)], width: 1.5 * s, depth: 1.6 * s });
        // A ponta do dedo pousa na palma: a linha dela dá a volta.
        clefts += ribbon(spine([[-3.6, y - r * 0.98], [-6.4, y - r * 0.7], [-7.5, y + 0.4], [-6.4, y + r * 0.86], [-3.8, y + r * 1.04]].map(([a, b]) => put(m, [a!, b!])), 14), (u) => (0.12 + 0.42 * Math.sin(Math.PI * u)) * s);
      }
      for (const y of [0.15, 5.4]) clefts += ribbon(spine([[-6, y + 0.4], [-2, y + 0.3], [3, y + 0.1], [9, y - 0.2]].map(([a, b]) => put(m, [a!, b!])), 14), (u) => (0.16 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.5) * s);
      // O polegar passa por cima do cabo e aponta para o alvo; o indicador fica por baixo dele.
      parts.push(L([-9, -6, 4.4, 3.8], [-2, -8, 7.2, 3.2], [4.4, -8.4, 6.6, 2.9], [9.6, -7.8, 3, 2.6]));
      creases.push({ line: [pt(1, -11), pt(1.6, -8), pt(1, -5.2)], width: 1.6 * s, depth: 2.2 * s });
      clefts += ribbon(spine([[-4, -4.8], [2, -5.2], [9.4, -5]].map(([a, b]) => put(m, [a!, b!])), 14), (u) => (0.2 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.5) * s);
      for (const x of [-19.4, -21.6, -23.6]) creases.push({ line: [pt(x, -6.6), pt(x + 0.8, 0), pt(x, 7)], width: 1.6 * s, depth: 2.2 * s });
      continue;
    }
    // O punho e as costas da mão.
    parts.push(L([-27, 0.4, -3, 7.2], [-20, 0, -1.6, 7.6]), M(-13, -0.4, -0.8, 10.4, 10, 5.6));
    // De cada dedo: a altura, a grossura e onde fica o nó (o do meio é o mais adiante). Do nó à dobra ele é curto: atravessa o cabo e vira para trás.
    const rows = [[-8.2, 2.8, -1.7], [-2.7, 2.95, -1.2], [2.8, 2.8, -2], [7.8, 2.4, -3.4]] as const;
    for (const [y, r, k] of rows) {
      parts.push(L([-19, y * 0.6, 0, r * 0.8], [k - 4, y * 0.98, 2.4, r * 0.96]));
      parts.push(L([k, y, 5.6, r * 1.14], [k + 3.2, y + 0.1, 5.4, r * 0.9], [k + 6.6, y + 0.2, 6.6, r * 0.96], [k + 8.8, y + 0.3, 5.2, r * 1.03], [k + 10, y + 0.5, 1.2, r * 0.95], [k + 9.4, y + 0.7, -3.4, r * 0.85]));
      creases.push({ line: [pt(k + 3.2, y - r), pt(k + 3.8, y), pt(k + 3.2, y + r)], width: 2 * s, depth: 2.6 * s });
      creases.push({ line: [pt(k - 3.6, y - r * 0.9), pt(k - 3, y), pt(k - 3.6, y + r * 0.9)], width: 1.8 * s, depth: 2 * s });
    }
    // A fenda entre os dedos: nasce no vão dos nós, afunda e some do outro lado do cabo.
    for (const [y, k] of [[-5.5, -1.4], [0.05, -1.6], [5.4, -2.7]] as const) clefts += ribbon(spine([[k - 1.6, y * 0.98], [k + 2, y], [k + 6, y + 0.15], [k + 10.4, y + 0.5]].map(([a, b]) => put(m, [a!, b!])), 14), (u) => (0.18 + 0.52 * Math.min(1, u * 2.4)) * s);
    // O polegar: por cima do cabo, ou por trás, deitado sobre o indicador.
    if (h.thumb) {
      // Onde ela pousa na de baixo: a linha do mindinho e a sombra dela.
      contact += ribbon(spine([[-13, 9.4], [-7, 10.4], [-1, 10.5], [5.6, 9.8]].map(([a, b]) => put(m, [a!, b!])), 16), (u) => (0.2 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1)) ** 0.6) * s);
      parts.push(L([-17, -5.4, 1, 4.2], [-9.6, -9.6, 3.4, 3.5], [-3.4, -12.8, 5, 3], [1.4, -16.4, 4.2, 2.8]));
      creases.push({ line: [pt(-5.4, -14.4), pt(-3.4, -12.6), pt(-2, -10.4)], width: 1.6 * s, depth: 2.4 * s });
    } else {
      parts.push(L([-19, -5.6, -1, 4.4], [-11, -10.6, -0.4, 3.6], [-4, -13, 0.6, 3], [2.4, -13, 0.8, 2.7]));
      creases.push({ line: [pt(-4.6, -15.6), pt(-3.8, -13), pt(-4.4, -10.8)], width: 1.6 * s, depth: 2 * s });
    }
    // As rugas do punho.
    for (const x of [-19.4, -21.6, -23.6]) creases.push({ line: [pt(x, -7), pt(x + 0.9, 0), pt(x, 7)], width: 1.7 * s, depth: 2.4 * s });
    seams += move('M-19 -4C-14 -4.4 -9 -5 -5 -5.4M-19 0C-14 0 -9 0 -5.4 0M-19 3.8C-14 4.2 -10 4.7 -6.6 5.2', m);
  }
  const body = bulk(parts, { join: 1.6, fold: 8, creases });
  const box: Box = [-6, -6, 306, 426];
  const outline = move(contour(body, box, -0.6, 3.4), card);
  const lamps = o.lamps.map((l): WetLamp => (l.at ? { ...l, at: [...local([l.at[0], l.at[1]]), l.at[2] * ZOOM] as unknown as Vec, reach: (l.reach ?? 80) * ZOOM } : l));
  const light = wetLight(body, lamps, o.ambient);
  const xy = (x: number, y: number): Pt => local([x, y]);
  const span = o.fists.map((h) => h.at);
  const skin = hide({
    outline,
    clip: `${id}-luvas`,
    where: (x, y) => body.edge(...xy(x, y)) < 5,
    box: [Math.min(...span.map((p) => p[0])) - 34, Math.min(...span.map((p) => p[1])) - 24, Math.max(...span.map((p) => p[0])) + 34, Math.max(...span.map((p) => p[1])) + 20],
    step: o.step ?? 0.72,
    light: (x, y, n) => light(...xy(x, y), n),
    tint: () => o.tint,
    haze: o.haze,
    grain: o.grain,
    fine: 5,
  });
  return {
    defs: '',
    outline,
    body: skin + (contact && el(contact, `fill="none" stroke="#0c0503" stroke-width="2.4" stroke-opacity=".6" filter="url(#${o.haze})" transform="translate(0 1.3)"`) + el(contact, 'fill="#0c0503"')) + el(clefts, `fill="#0c0503" fill-opacity=".55" filter="url(#${o.haze})" transform="translate(0 .3)"`) + el(clefts, 'fill="#120704" fill-opacity=".85"') + (o.bare ? '' : el(seams, 'fill="none" stroke="#120804" stroke-width=".55" stroke-opacity=".7" stroke-dasharray="1.1 .8"')),
  };
}
