/**
 * O chão e o longe das cartas selvagens: a rocha em blocos, a serra nevada e os pinheiros. A rocha é um relevo de verdade, pintado ponto a ponto
 * com a luz da cena (a mesma lâmpada do bicho): a forma grande diz para onde cada face olha, os blocos (células de Voronoi, com a beira
 * chanfrada e a fenda entre eles) quebram essa forma, e o ruído dá o grão.
 */
import { between, f, rng, type Pt } from './lib.ts';
import { fissure } from './egito/comum.ts';
import { hexOf, roots, type Vec } from './pelo.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const unit = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Um ruído suave de -1 a 1, sempre o mesmo para a mesma semente. */
export function noise(seed: number): (x: number, y: number) => number {
  const h = (i: number, j: number): number => {
    let n = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  };
}

/** O mesmo ruído somado em oitavas. */
export function fbm(seed: number, octaves = 4): (x: number, y: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => noise(seed + i * 17));
  return (x, y) => layers.reduce((s, n, i) => s + n(x * 2 ** i, y * 2 ** i) / 2 ** (i + 1), 0);
}

/** Uma luz sobre a pedra: longe (`dir`) ou perto (`at`, com o alcance em `reach`). */
export interface Sun {
  dir?: Vec;
  at?: Vec;
  reach?: number;
  color: Vec;
}

export interface Stone {
  seed: number;
  /** Onde há pedra, e a caixa que a contém. */
  where: (x: number, y: number) => boolean;
  box: readonly [number, number, number, number];
  /** Para onde a face olha na forma grande (não precisa vir unitária). */
  form: (x: number, y: number) => Vec;
  suns: readonly Sun[];
  ambient: Vec;
  tint: (x: number, y: number) => Vec;
  /** O tamanho do bloco e o quanto ele é mais alto que largo. */
  cell?: number;
  tall?: number;
  /** A inclinação de bloco para bloco, a força da fenda e a do grão. */
  tilt?: number;
  crack?: number;
  rough?: number;
  /** A neve (ou o limo) que pousa nas faces viradas para cima: a cor e a partir de que inclinação (0 a 1). */
  dust?: { color: Vec; from: number };
  step?: number;
  /** O id do desfoque curto que junta os pontos. */
  haze: string;
}

/** A pedra: pontos da cor da luz, em corridas da mesma cor. */
export function stone(o: Stone): string {
  const step = o.step ?? 1.5;
  const cell = o.cell ?? 22;
  const tall = o.tall ?? 1.25;
  const rough = o.rough ?? 0.5;
  const crack = o.crack ?? 1;
  const warp = [fbm(o.seed + 1, 2), fbm(o.seed + 2, 2)] as const;
  const grit = fbm(o.seed + 3, 4);
  const r = rng(o.seed);
  // Dois tamanhos de bloco: o grande tem fenda; o pequeno só quebra o plano.
  const grid = (size: number, seed: number) => {
    const b: [number, number, number, number] = [o.box[0] - size, (o.box[1] - size * 2) / tall, o.box[2] + size, (o.box[3] + size * 2) / tall];
    const sites = roots(seed, b, size * 0.8, () => true).map((p) => ({ p, lean: [between(r, -1, 1), between(r, -1, 1)] as Pt, tone: between(r, -1, 1) }));
    const map = new Map<string, typeof sites>();
    for (const s of sites) {
      const k = `${Math.floor(s.p[0] / size)},${Math.floor(s.p[1] / size)}`;
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return (x: number, y0: number) => {
      const y = y0 / tall;
      const [i, j] = [Math.floor(x / size), Math.floor(y / size)];
      let [a, b1, da, db] = [sites[0]!, sites[0]!, 1e9, 1e9];
      for (let p = -2; p <= 2; p++) {
        for (let q = -2; q <= 2; q++) {
          for (const s of map.get(`${i + p},${j + q}`) ?? []) {
            const d = Math.hypot(s.p[0] - x, s.p[1] - y);
            if (d < da) [b1, db, a, da] = [a, da, s, d];
            else if (d < db) [b1, db] = [s, d];
          }
        }
      }
      const l = Math.hypot(b1.p[0] - a.p[0], b1.p[1] - a.p[1]) || 1;
      return { a, edge: (db - da) / 2, out: [(b1.p[0] - a.p[0]) / l, (b1.p[1] - a.p[1]) / l] as Pt };
    };
  };
  const big = grid(cell, o.seed + 11);
  const small = grid(cell * 0.42, o.seed + 12);
  const tiny = grid(cell * 0.17, o.seed + 13);
  const tilt = o.tilt ?? 0.5;
  // A fenda não fecha o bloco inteiro: abre aqui, some ali.
  const gape = fbm(o.seed + 4, 2);
  const shade = (x: number, y: number): string => {
    const open = clamp(gape(x / 21, y / 21) * 3 + 0.42);
    const [wx, wy] = [x + warp[0](x / 9, y / 9) * cell * 0.13, y + warp[1](x / 9, y / 9) * cell * 0.13];
    const B = big(wx, wy);
    const S = small(wx, wy);
    const T = tiny(wx, wy);
    const n0 = unit(o.form(x, y));
    const bevel = clamp(1 - B.edge / (cell * 0.1)) * 0.95 * crack * open;
    const chip = clamp(1 - S.edge / (cell * 0.07)) * 0.4;
    const e = 0.7;
    const [gx, gy] = [grit((x + e) / 6, y / 6) - grit((x - e) / 6, y / 6), grit(x / 6, (y + e) / 6) - grit(x / 6, (y - e) / 6)];
    const n = unit([
      n0[0] + B.a.lean[0] * tilt + S.a.lean[0] * tilt * 0.8 + T.a.lean[0] * tilt * 0.55 + B.out[0] * bevel + S.out[0] * chip - gx * rough * 3,
      n0[1] + B.a.lean[1] * tilt * 0.7 + S.a.lean[1] * tilt * 0.7 + T.a.lean[1] * tilt * 0.5 + B.out[1] * bevel + S.out[1] * chip - gy * rough * 3,
      n0[2],
    ]);
    const deep = 1 - crack * open * (0.88 * clamp(1 - B.edge / (step * 0.62 + 0.25 + open * 0.5)) + 0.3 * clamp(1 - B.edge / (cell * 0.1))) - crack * 0.4 * clamp(gape(x / 15 + 9, y / 15) * 3) * clamp(1 - S.edge / (step * 0.6));
    const lay = o.dust ? clamp((-n[1] - o.dust.from + warp[0](x / 3, y / 3) * 0.3) * 5) : 0;
    const t0 = o.tint(x, y);
    const t = o.dust ? (t0.map((c, i) => c + (o.dust!.color[i]! - c) * lay) as unknown as Vec) : t0;
    const v = 1 + B.a.tone * 0.16 + S.a.tone * 0.1 + grit(x / 3, y / 3) * 0.3;
    const c = o.ambient.map((a) => a * (0.6 + 0.4 * n[2])) as unknown as [number, number, number];
    for (const s of o.suns) {
      const to: Vec = s.at ? [s.at[0] - x, s.at[1] - y, s.at[2]] : s.dir!;
      const L = unit(to);
      const k = clamp(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) * (s.at ? 1 / (1 + (Math.hypot(...to) / (s.reach ?? 80)) ** 2) : 1);
      for (let i = 0; i < 3; i++) c[i]! += s.color[i]! * k;
    }
    return hexOf([0, 1, 2].map((i) => t[i]! * c[i]! * v * Math.max(0.05, deep)) as unknown as Vec);
  };
  // Arredonda o brilho e o matiz em separado: arredondar canal por canal tingiria a sombra de verde e roxo.
  const q = (hex: string): string => {
    const c = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    const top = Math.max(...c, 1);
    const level = Math.max(3, Math.round(top / 7) * 7);
    return '#' + c.map((v) => Math.min(255, Math.round((Math.round((v / top) * 32) / 32) * level)).toString(16).padStart(2, '0')).join('');
  };
  const runs = new Map<string, string>();
  for (let y = o.box[1]; y <= o.box[3]; y += step) {
    let [run, x0, x1] = ['', 0, 0];
    const flush = (): void => {
      if (run) runs.set(run, (runs.get(run) ?? '') + `M${f(x0)} ${f(y)}h${f(x1 - x0)}`);
      run = '';
    };
    for (let x = o.box[0]; x <= o.box[2]; x += step) {
      const c = o.where(x, y) ? q(shade(x, y)) : '';
      if (c !== run) flush();
      if (c && !run) [run, x0] = [c, x];
      x1 = x;
    }
    flush();
  }
  return `<g fill="none" stroke-linecap="round" stroke-width="${f(step * 1.55)}" filter="url(#${o.haze})">${[...runs].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
}

/** O grão miúdo por cima da pedra pintada: um relevo de ruído que só multiplica (não clareia o que está na sombra). `from` em graus. */
export function grain(id: string, from: number, seed: number, o: { freq?: string; bump?: number; octaves?: number } = {}): string {
  return (
    `<filter id="${id}" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${o.freq ?? '.32 .4'}" numOctaves="${o.octaves ?? 4}" seed="${seed}" result="t"/>` +
    `<feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 -.2" result="h"/><feDiffuseLighting in="h" surfaceScale="${o.bump ?? 1.6}" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="${from}" elevation="50"/></feDiffuseLighting>` +
    `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.32" k2="0" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>`
  );
}

/**
 * Um pico nevado: a silhueta quebrada, a face que recebe a luz (à esquerda da espinha) e a que fica na sombra. `rock` são as pedras à vista na
 * neve clara; `snow`, os fios de neve que descem na face escura.
 */
export function peak(o: { seed: number; top: Pt; left: number; right: number; base: number }): { shape: string; shade: string; rock: string; snow: string } {
  const r = rng(o.seed);
  const n = fbm(o.seed + 5, 4);
  const [tx, ty] = o.top;
  const drop = o.base - ty;
  const jag = (x0: number, x1: number, steps: number): Pt[] =>
    Array.from({ length: steps + 1 }, (_, i): Pt => {
      const u = i / steps;
      // Côncava: íngreme no alto, espraiada na base; os dentes diminuem perto do pico.
      return [x0 + (x1 - x0) * u, ty + drop * u ** 0.82 + (n(u * 9 + x1, 2) * 0.16 + n(u * 26 + x1, 7) * 0.07) * drop * Math.min(1, u * 5) * (1 - u * 0.5)];
    });
  const L = jag(tx, tx - o.left, 26);
  const R = jag(tx, tx + o.right, 26);
  // A espinha desce em zigue-zague para o lado da sombra.
  const spineLine = Array.from({ length: 13 }, (_, i): Pt => {
    const u = i / 12;
    return [tx + o.right * 0.16 * u + (i ? between(r, -1, 1) * drop * 0.075 : 0), ty + drop * u];
  });
  const line = (pts: readonly Pt[]): string => pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
  const shape = `M${line([...L].reverse())}L${line(R.slice(1))}Z`;
  const shade = `M${line(spineLine)}L${line([...R].reverse())}Z`;
  let [rock, snow] = ['', ''];
  const sites = (pts: readonly Pt[]): Pt[] => pts.filter((_, i) => i > 0 && i < pts.length * 0.86);
  for (const p of sites(spineLine)) {
    const u = (p[1] - ty) / drop;
    rock += fissure(Math.round(p[1] * 7 + o.seed), p, between(r, 112, 140), drop * between(r, 0.16, 0.34) * (1 - u * 0.4), drop * between(r, 0.03, 0.06), 2, 26);
    snow += fissure(Math.round(p[1] * 9 + o.seed), [p[0] + 1, p[1] + 1], between(r, 42, 66), drop * between(r, 0.16, 0.36) * (1 - u * 0.4), drop * between(r, 0.02, 0.04), 2, 24);
  }
  for (const p of sites(L).filter((_, i) => i % 2 === 0)) rock += fissure(Math.round(p[0] * 7 + o.seed), [p[0] + 0.6, p[1] + 0.8], between(r, 76, 112), drop * between(r, 0.1, 0.26), drop * between(r, 0.02, 0.05), 1, 26);
  for (const p of sites(R).filter((_, i) => i % 2 === 0)) snow += fissure(Math.round(p[0] * 7 + o.seed), [p[0] - 0.6, p[1] + 0.8], between(r, 74, 108), drop * between(r, 0.1, 0.24), drop * between(r, 0.015, 0.035), 1, 26);
  return { shape, shade, rock, snow };
}

/** Um pinheiro: o contorno e, à parte, a neve pousada nos galhos do lado `lit` (-1 esquerda, 1 direita). */
export function pine(r: () => number, x: number, y: number, h: number, lit: -1 | 1 = -1): { tree: string; snow: string } {
  const n = Math.max(6, Math.round(h / 5.4));
  let snow = '';
  const side = (s: number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const yy = y - h + h * 0.94 * k ** 1.08;
      const w = h * 0.2 * k ** 0.85 * between(r, 0.7, 1.25);
      const tip: Pt = [x + s * w, yy + w * between(r, 0.18, 0.42)];
      const hub: Pt = [x + s * w * between(r, 0.26, 0.42), yy + between(r, -1, 0.6)];
      out.push(tip, hub);
      // A neve acompanha o galho de cima até a ponta.
      const top: Pt = [x + s * w * 0.18, yy - h * 0.05];
      const thick = (s === lit ? 1 : 0.55) * Math.min(1.7, 0.4 + w * 0.13);
      if (r() < (s === lit ? 0.92 : 0.6)) snow += `M${f(top[0])} ${f(top[1])}Q${f((top[0] + tip[0]) / 2)} ${f((top[1] + tip[1]) / 2 - thick)} ${f(tip[0] - s * 0.3)} ${f(tip[1] - 0.3)}Q${f((top[0] + tip[0]) / 2)} ${f((top[1] + tip[1]) / 2 + thick * 0.7)} ${f(top[0])} ${f(top[1] + 0.8)}Z`;
    }
    return out;
  };
  const tree = `M${f(x)} ${f(y - h - 4)}` + [...side(1), [x + 1.4, y] as Pt, [x - 1.4, y] as Pt, ...side(-1).reverse()].map(([a, b]) => `L${f(a)} ${f(b)}`).join('') + 'Z';
  return { tree, snow };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Raio

/** Quebra uma linha em ziguezague: a cada passada, o meio de cada trecho sai do lugar. */
export function jag(r: () => number, pts: readonly Pt[], n = 3, amp = 0.16): Pt[] {
  let line = [...pts];
  for (let k = 0; k < n; k++) {
    line = line.flatMap((p, i): Pt[] => {
      const q = line[i + 1];
      if (!q) return [p];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const t = between(r, 0.35, 0.65);
      const d = between(r, -1, 1) * l * amp;
      return [p, [p[0] + (q[0] - p[0]) * t - ((q[1] - p[1]) / l) * d, p[1] + (q[1] - p[1]) * t + ((q[0] - p[0]) / l) * d]];
    });
  }
  return line;
}

/** Um raio de espessura viva: o tronco (de `wide[0]` a `wide[1]`) e os galhos, que afinam até sumir. */
export function lightning(seed: number, trunk: readonly Pt[], forks: readonly (readonly Pt[])[], wide: readonly [number, number] = [1, 0.6]): string {
  const r = rng(seed);
  const vein = (pts: readonly Pt[], w0: number, w1: number): string => {
    const side = (s: number): string[] =>
      pts.map((p, i) => {
        const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const w = (w0 + ((w1 - w0) * i) / (pts.length - 1)) * s;
        return `${f(p[0] - ((b[1] - a[1]) / l) * w)} ${f(p[1] + ((b[0] - a[0]) / l) * w)}`;
      });
    return `M${[...side(1), ...side(-1).reverse()].join('L')}Z`;
  };
  return vein(jag(r, trunk), wide[0], wide[1]) + forks.map((p) => vein(jag(r, p, 3, 0.18), wide[0] * 0.46, 0.1)).join('');
}
