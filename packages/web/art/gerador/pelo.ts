/**
 * Pelo longo, por mechas. O corpo do bicho é um relevo de verdade: massas (elipsoides e membros) somadas num mapa de alturas, com vincos. Cada
 * mecha pergunta a esse relevo quanta luz chega à raiz dela (a inclinação, a sombra das partes da frente, a dobra funda) e sai já com a cor
 * certa; o volume vem do corpo, e não de um filtro por cima. O pente (`comb`) diz para onde o pelo corre: quem nasce mais perto da origem é
 * pintado por último, como telha, e as mechas da beira formam a silhueta.
 */
import { between, f, rng, sample, type Pt } from './lib.ts';

export type Vec = readonly [number, number, number];

const len3 = (v: Vec): number => Math.hypot(v[0], v[1], v[2]) || 1;
const unit = (v: Vec): Vec => {
  const l = len3(v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------------------------------------------------------------------------
// O corpo: massas somadas num mapa de alturas (z cresce na direção de quem olha)

/** Um elipsoide: o centro, os três raios e o giro no plano da carta, em graus. */
export interface Mass {
  at: Vec;
  r: Vec;
  deg?: number;
}

/** Um vinco: uma linha afundada no relevo (a ruga do focinho, o meio do peito). `depth` negativo levanta uma crista. */
export interface Crease {
  line: readonly Pt[];
  width: number;
  depth: number;
}

/** Uma peça do corpo: massas que valem como uma só (a maior altura ganha); a emenda macia é entre peças. */
export type Part = readonly Mass[];

/** Um membro: esferas ao longo de uma curva; cada ponto traz `x, y, z` e o raio. */
export function limb(pts: readonly (readonly [number, number, number, number])[]): Part {
  const xy = sample(pts.map(([x, y]): Pt => [x, y]), 14);
  const zr = sample(pts.map(([, , z, r]): Pt => [z, r]), 14);
  return xy.map(([x, y], i): Mass => ({ at: [x, y, zr[i]![0]], r: [zr[i]![1], zr[i]![1], zr[i]![1]] }));
}

/** Uma massa só, como peça. */
export const mass = (at: Vec, r: Vec, deg = 0): Part => [{ at, r, deg }];

/** As peças da esquerda e o espelho delas em volta de `cx`. */
export const both = (parts: readonly Part[], cx = 150): Part[] => [...parts, ...parts.map((p): Part => p.map((m) => ({ at: [cx * 2 - m.at[0], m.at[1], m.at[2]], r: m.r, deg: -(m.deg ?? 0) })))];

const GW = 320;
const GH = 440;
const OX = 10;
const OY = 10;
const FLOOR = -70;

export interface Bulk {
  /** A altura do corpo em `x, y`. */
  z: (x: number, y: number) => number;
  /** A distância até a beira: negativa dentro, positiva fora. */
  edge: (x: number, y: number) => number;
  normal: (x: number, y: number) => Vec;
  /** O quanto o ponto está numa dobra, de 0 a 1. */
  hollow: (x: number, y: number) => number;
}

/** Soma as peças (`join` arredonda a emenda entre elas) e afunda os vincos. */
export function bulk(parts: readonly Part[], o: { join?: number; creases?: readonly Crease[]; fold?: number } = {}): Bulk {
  const k = o.join ?? 8;
  const Z = new Float32Array(GW * GH).fill(FLOOR);
  const E = new Float32Array(GW * GH).fill(60);
  for (const part of parts) {
    const pz = new Float32Array(GW * GH).fill(FLOOR);
    const pe = new Float32Array(GW * GH).fill(60);
    for (const m of part) {
      const a = ((m.deg ?? 0) * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const R = Math.min(m.r[0], m.r[1]);
      const far = Math.max(m.r[0], m.r[1]) + 40;
      for (let j = Math.max(0, Math.floor(m.at[1] - far) + OY); j < Math.min(GH, m.at[1] + far + OY); j++) {
        for (let i = Math.max(0, Math.floor(m.at[0] - far) + OX); i < Math.min(GW, m.at[0] + far + OX); i++) {
          const dx = i - OX - m.at[0];
          const dy = j - OY - m.at[1];
          const q = Math.hypot((dx * c + dy * s) / m.r[0], (-dx * s + dy * c) / m.r[1]);
          const e = (q - 1) * R;
          if (e > 40) continue;
          const g = j * GW + i;
          pz[g] = Math.max(pz[g]!, q < 1 ? m.at[2] + m.r[2] * Math.sqrt(1 - q * q) : m.at[2] - e * 4);
          pe[g] = Math.min(pe[g]!, e);
        }
      }
    }
    for (let g = 0; g < Z.length; g++) {
      const hz = clamp(k - Math.abs(Z[g]! - pz[g]!), 0, k) / k;
      Z[g] = pz[g]! <= FLOOR ? Z[g]! : Math.max(Z[g]!, pz[g]!) + (hz * hz * k) / 4;
      const he = clamp(k - Math.abs(E[g]! - pe[g]!), 0, k) / k;
      E[g] = pe[g]! >= 60 ? E[g]! : Math.min(E[g]!, pe[g]!) - (he * he * k) / 4;
    }
  }
  for (const cr of o.creases ?? []) {
    const line = sample(cr.line, 10);
    const reach = cr.width * 3;
    const xs = line.map((p) => p[0]);
    const ys = line.map((p) => p[1]);
    for (let j = Math.max(0, Math.floor(Math.min(...ys) - reach) + OY); j < Math.min(GH, Math.max(...ys) + reach + OY); j++) {
      for (let i = Math.max(0, Math.floor(Math.min(...xs) - reach) + OX); i < Math.min(GW, Math.max(...xs) + reach + OX); i++) {
        let d = 1e9;
        let u = 0;
        line.forEach((p, n) => {
          const q = Math.hypot(i - OX - p[0], j - OY - p[1]);
          if (q < d) [d, u] = [q, n / (line.length - 1)];
        });
        // O vinco some nas duas pontas.
        Z[j * GW + i]! -= cr.depth * Math.exp(-((d / cr.width) ** 2)) * Math.min(1, Math.sin(Math.PI * clamp(u, 0.04, 0.96)) * 1.8);
      }
    }
  }
  const soft = blurInside(Z, E, 1);
  const wide = blurInside(Z, E, o.fold ?? 9);
  const read = (g: Float32Array) => (x: number, y: number): number => {
    const X = clamp(x + OX, 0, GW - 1.01);
    const Y = clamp(y + OY, 0, GH - 1.01);
    const [i, j] = [Math.floor(X), Math.floor(Y)];
    const [u, v] = [X - i, Y - j];
    const a = j * GW + i;
    return (g[a]! * (1 - u) + g[a + 1]! * u) * (1 - v) + (g[a + GW]! * (1 - u) + g[a + GW + 1]! * u) * v;
  };
  const z = read(soft);
  const w = read(wide);
  return {
    z,
    edge: read(E),
    normal: (x, y) => unit([-(z(x + 1.2, y) - z(x - 1.2, y)) / 2.4, -(z(x, y + 1.2) - z(x, y - 1.2)) / 2.4, 1]),
    hollow: (x, y) => clamp((w(x, y) - z(x, y)) / 9),
  };
}

/** Desfoca o mapa só com o que está dentro do corpo (senão a beira cairia no vazio). */
function blurInside(Z: Float32Array, E: Float32Array, r: number): Float32Array {
  let v: Float32Array = Z.map((z, i) => (E[i]! < 0 ? z : 0));
  let w: Float32Array = E.map((e) => (e < 0 ? 1 : 0));
  const pass = (src: Float32Array, step: number): Float32Array => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[i + k * step] ?? 0;
      out[i] = s / (r * 2 + 1);
    }
    return out;
  };
  for (const step of [1, GW, 1, GW]) {
    v = pass(v, step);
    w = pass(w, step);
  }
  return Z.map((z, i) => (w[i]! > 0.02 ? v[i]! / w[i]! : z));
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A luz

/** Uma luz: perto (`at`, com o alcance em `reach`) ou longe (`dir`, de onde ela vem). As cores são lineares. */
export interface Lamp {
  at?: Vec;
  dir?: Vec;
  color: Vec;
  reach?: number;
  /** Quanto a luz dá a volta na forma (0 = corte seco; 0,4 = pelo fofo). */
  wrap?: number;
  /** Concentra a luz no que está bem de frente para ela (acima de 1 = só o recorte). */
  tight?: number;
  /** A luz de recorte: só pega na beira do bicho inteiro, e morre a esta distância dela. */
  rim?: number;
  /** O brilho que corre pelo fio. */
  gloss?: number;
  /** A luz que atravessa a ponta dos fios, vinda de trás: soma, seja qual for a cor do pelo. */
  halo?: number;
  /** Quanto a sombra das partes da frente apaga (0 a 1). */
  shadow?: number;
}

/** De `#rrggbb` para a cor linear, e de volta (com um ombro suave, para a luz forte não estourar). */
export const linearOf = (hex: string): Vec => {
  const c = [1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return [c[0]!, c[1]!, c[2]!];
};
export const hexOf = (c: Vec): string =>
  '#' + c.map((v) => Math.round(255 * clamp(v < 0.55 ? v : 0.55 + 0.45 * (1 - Math.exp(-(v - 0.55) / 0.45))) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');

/** A sombra que o relevo `by` joga em `p` na direção da luz, de 0 (tapado) a 1 (livre). */
export function visible(by: Bulk, p: Vec, to: Vec, far: number): number {
  let open = 1;
  const flat = Math.hypot(to[0], to[1]) || 0.001;
  for (let t = 3; t < far; t += 2) {
    const k = t / flat;
    const gap = p[2] + 1.5 + to[2] * k - by.z(p[0] + to[0] * k, p[1] + to[1] * k);
    open = Math.min(open, 0.5 + (gap * 3.2) / t);
    if (open <= 0) return 0;
  }
  return clamp(open);
}

/** O que a luz faz numa mecha: a difusa, o brilho, o que atravessa a ponta e, no plano da carta, de que lado ela vem. */
export interface Lit {
  diffuse: Vec;
  gloss: Vec;
  halo: Vec;
  from: Pt;
}

/** A luz que chega a um fio que nasce em `x, y` e corre na direção `dir`: a difusa (multiplica a cor do pelo) e a do brilho (soma). */
export function lighting(body: Bulk, lamps: readonly Lamp[], ambient: Vec, by: Bulk = body): (x: number, y: number, dir: number) => Lit {
  return (x, y, dir) => {
    const z = body.z(x, y);
    const n = body.normal(x, y);
    // O fio deitado sobre a superfície.
    const flow: Vec = [Math.cos(dir), Math.sin(dir), 0];
    const k = dot(flow, n);
    const t = unit([flow[0] - n[0] * k, flow[1] - n[1] * k, flow[2] - n[2] * k + 0.12]);
    const fold = 1 - body.hollow(x, y) * 0.8;
    const d = ambient.map((a) => a * fold * (0.45 + 0.55 * n[2])) as unknown as [number, number, number];
    const g: [number, number, number] = [0, 0, 0];
    const back: [number, number, number] = [0, 0, 0];
    const from: [number, number] = [0, -0.02];
    for (const lamp of lamps) {
      const to = lamp.at ? ([lamp.at[0] - x, lamp.at[1] - y, lamp.at[2] - z] as Vec) : lamp.dir!;
      const dist = lamp.at ? len3(to) : 0;
      const L = unit(to);
      const wrap = lamp.wrap ?? 0.25;
      const facing = clamp((dot(n, L) + wrap) / (1 + wrap)) ** (lamp.tight ?? 1);
      if (facing <= 0) continue;
      const near = lamp.rim ? clamp(1 + by.edge(x, y) / lamp.rim) : 1;
      if (near <= 0) continue;
      const fall = lamp.at ? 1 / (1 + (dist / (lamp.reach ?? 80)) ** 2) : 1;
      const seen = 1 - (lamp.shadow ?? 1) * (1 - visible(by, [x, y, z], L, lamp.at ? Math.min(150, Math.hypot(to[0], to[1])) : 130));
      const e = facing * near * fall * seen * (0.35 + 0.65 * fold);
      const h = unit([L[0], L[1], L[2] + 1]);
      const shine = (lamp.gloss ?? 0.3) * Math.max(0, 1 - dot(t, h) ** 2) ** 14 * e;
      const sum = e * (lamp.color[0] + lamp.color[1] + lamp.color[2]);
      from[0] += L[0] * sum;
      from[1] += L[1] * sum;
      for (let c = 0; c < 3; c++) {
        d[c]! += lamp.color[c]! * e;
        g[c]! += lamp.color[c]! * shine;
        back[c]! += lamp.color[c]! * e * (lamp.halo ?? 0);
      }
    }
    return { diffuse: d, gloss: g, halo: back, from };
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// O pente

/** Para onde o pelo corre em `x, y`, e o quanto o ponto está longe da origem do fluxo. */
export type Comb = (x: number, y: number) => { dir: number; s: number };

/** O pente por linhas-guia: a direção em cada ponto é a média das guias, pesada pela distância. `twin` soma o espelho delas. */
export function comb(guides: readonly (readonly Pt[])[], twin = false, cx = 150): Comb {
  const all = twin ? [...guides, ...guides.map((g) => g.map(([x, y]): Pt => [cx * 2 - x, y]))] : guides;
  const lines = all.map((g) => {
    const p = sample(g, 12);
    let s = 0;
    return p.map((q, i) => {
      const a = p[Math.max(0, i - 1)]!;
      const b = p[Math.min(p.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (i) s += Math.hypot(q[0] - a[0], q[1] - a[1]);
      return { q, t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as Pt, s };
    });
  });
  return (x, y) => {
    let [tx, ty, s, w] = [0, 0, 0, 0];
    for (const line of lines) {
      let best = line[0]!;
      let d = 1e9;
      for (const k of line) {
        const q = (k.q[0] - x) ** 2 + (k.q[1] - y) ** 2;
        if (q < d) [d, best] = [q, k];
      }
      const v = 1 / (d + 6) ** 1.6;
      tx += best.t[0] * v;
      ty += best.t[1] * v;
      s += best.s * v;
      w += v;
    }
    return { dir: Math.atan2(ty, tx), s: s / w };
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// As mechas

export interface Coat {
  seed: number;
  /** Onde o pelo nasce. */
  where: (x: number, y: number) => boolean;
  /** A caixa que contém o `where`: x0, y0, x1, y1. */
  box: readonly [number, number, number, number];
  comb: Comb;
  body: Bulk;
  light: ReturnType<typeof lighting>;
  /** A cor do pelo (linear) na raiz. */
  tint: (x: number, y: number) => Vec;
  /** O comprimento da mecha e a distância entre raízes. */
  length: (x: number, y: number) => number;
  gap: number | ((x: number, y: number) => number);
  /** A meia-largura em relação ao comprimento (1/11 por padrão; mais larga vira folha). */
  slim?: number;
  /** Quantos fios por mecha. */
  strands?: number;
  /** O desalinho, em radianos, e o quanto a mecha da beira se abre para fora. */
  wild?: number;
  lift?: number;
  /** O id de um desfoque curto (em sRGB) para o subpelo não mostrar os pontos. */
  haze?: string;
  /** Sem o subpelo: para as mechas soltas que caem por cima de outra peça. */
  loose?: boolean;
  /** A variação de cor de mecha para mecha. */
  vary?: number;
  /** A força da sombra do tufo e do subpelo (0,34 e 0,36 por padrão): no pelo branco, mais clara, ou o branco vira cinza. */
  deep?: number;
}

/** Sorteia raízes que não se encostam (disco de Poisson), sempre as mesmas para a mesma semente. */
export function roots(seed: number, box: readonly [number, number, number, number], spacing: Coat['gap'], where: (x: number, y: number) => boolean): Pt[] {
  const r = rng(seed);
  const gapAt = typeof spacing === 'number' ? (): number => spacing : spacing;
  // A célula vale o maior espaço da caixa; a conta de tentativas, o menor.
  let gap = 0;
  let least = 1e9;
  for (let i = 0; i <= 24; i++) {
    for (let j = 0; j <= 24; j++) {
      const v = gapAt(box[0] + ((box[2] - box[0]) * i) / 24, box[1] + ((box[3] - box[1]) * j) / 24);
      gap = Math.max(gap, v);
      least = Math.min(least, v);
    }
  }
  const cols = Math.ceil((box[2] - box[0]) / gap) + 1;
  const cells = new Map<number, Pt[]>();
  const out: Pt[] = [];
  const tries = Math.round(((box[2] - box[0]) * (box[3] - box[1]) * 9) / (least * least));
  for (let i = 0; i < tries; i++) {
    const p: Pt = [between(r, box[0], box[2]), between(r, box[1], box[3])];
    if (!where(p[0], p[1])) continue;
    const [cx, cy] = [Math.floor((p[0] - box[0]) / gap), Math.floor((p[1] - box[1]) / gap)];
    const need = gapAt(p[0], p[1]);
    let free = true;
    for (let a = -1; a <= 1 && free; a++) {
      for (let b = -1; b <= 1 && free; b++) {
        for (const q of cells.get((cy + b) * cols + cx + a) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < need) free = false;
      }
    }
    if (!free) continue;
    const key = cy * cols + cx;
    cells.set(key, [...(cells.get(key) ?? []), p]);
    out.push(p);
  }
  return out;
}

/** Uma lente de `p` até `p + (dx, dy)`, com a barriga em `bow` e a meia-espessura `th`: o fio, ou a sombra da mecha. */
const lens = (x: number, y: number, dx: number, dy: number, bow: number, th: number): string => {
  const l = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / l, dx / l];
  const c = (k: number): string => `${f(dx * 0.5 + nx * k)} ${f(dy * 0.5 + ny * k)}`;
  return `M${f(x)} ${f(y)}q${c(bow + th)} ${f(dx)} ${f(dy)}q${f(-dx * 0.5 + nx * (bow - th))} ${f(-dy * 0.5 + ny * (bow - th))} ${f(-dx)} ${f(-dy)}z`.replace(/ -/g, '-').replace(/(^|[^\d.])0\./g, '$1.');
};

/** O pelo: cada mecha é um tufo: uma sombra larga e, por cima, de três a cinco fios que se juntam na ponta, do lado escuro para o lado da luz. */
export function fur(o: Coat): string {
  const r = rng(o.seed + 7);
  const slim = o.slim ?? 1 / 11;
  const n = o.strands ?? 4;
  // O desalinho é de vizinhança: mechas próximas pendem para o mesmo lado, como pelo que assentou.
  const drift = (x: number, y: number): number => Math.sin(x * 0.13 + y * 0.05 + o.seed) * 0.5 + Math.sin(y * 0.17 - x * 0.07 + o.seed * 2) * 0.5;
  const patch = (x: number, y: number): number => Math.sin(x * 0.31 + Math.sin(y * 0.23 + o.seed) * 1.7) * Math.sin(y * 0.27 + Math.sin(x * 0.19 - o.seed) * 1.9);
  const wild = o.wild ?? 0.2;
  const gapOf = typeof o.gap === 'number' ? (): number => o.gap as number : o.gap;
  const locks = roots(o.seed, o.box, o.gap, o.where).map(([x, y]) => {
    const c = o.comb(x, y);
    const nrm = o.body.normal(x, y);
    const out = Math.hypot(nrm[0], nrm[1]) * (o.lift ?? 0.4);
    const dir = Math.atan2(Math.sin(c.dir) + nrm[1] * out, Math.cos(c.dir) + nrm[0] * out) + (between(r, -1, 1) * 0.55 + drift(x, y)) * wild;
    return { x, y, dir, s: c.s + between(r, -2, 2) };
  });
  locks.sort((a, b) => b.s - a.s);
  // O subpelo: pontos largos da cor local, bem mais escura, juntados por tom. Nenhum buraco entre as mechas, e nada passa da beira.
  const step = Math.max(1.8, Math.min(...locks.slice(0, 400).map((k) => gapOf(k.x, k.y))) * 1.15);
  const under0 = (o.deep ?? 0.34) + 0.02;
  const dots = new Map<string, string>();
  for (let y = o.loose ? 1e9 : o.box[1]; y <= o.box[3]; y += step) {
    for (let x = o.box[0]; x <= o.box[2]; x += step) {
      if (o.body.edge(x, y) > -step * 1.5 || ![0, step, -step].every((k) => o.where(x + k, y) && o.where(x, y + k))) continue;
      const at = o.light(x, y, o.comb(x, y).dir).diffuse;
      const t = o.tint(x, y);
      const c = hexOf([t[0] * at[0] * under0, t[1] * at[1] * under0, t[2] * at[2] * under0]).replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / 7) * 7).toString(16).padStart(2, '0'));
      dots.set(c, (dots.get(c) ?? '') + `M${f(x)} ${f(y)}h0`);
    }
  }
  const under = o.loose ? '' : `<g fill="none" stroke-linecap="round" stroke-width="${f(step * 2.3)}"${o.haze ? ` filter="url(#${o.haze})"` : ''}>${[...dots].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
  // A luz do tufo é a da vizinhança da raiz: um ponto só, na beira de uma sombra, faria um tufo escuro sozinho no meio dos claros.
  const steady = (x: number, y: number, dir: number): Lit => {
    const spots = [0, 0, 1, 2, 3, 4].map((k): Pt => (k ? [x + Math.cos((k * Math.PI) / 2) * 2.6, y + Math.sin((k * Math.PI) / 2) * 2.6] : [x, y])).filter(([a, b], i) => i < 2 || o.body.edge(a, b) < -0.5);
    const lit = spots.map(([a, b]) => o.light(a, b, dir));
    const mean = (pick: (l: Lit) => Vec): Vec => [0, 1, 2].map((c) => lit.reduce((s, l) => s + pick(l)[c]!, 0) / lit.length) as unknown as Vec;
    return { diffuse: mean((l) => l.diffuse), gloss: mean((l) => l.gloss), halo: mean((l) => l.halo), from: lit[0]!.from };
  };
  let body = '';
  for (const lock of locks) {
    const { dir } = lock;
    const L = o.length(lock.x, lock.y) * between(r, 0.7, 1.3);
    // Quem nasce na beira recua a raiz para dentro: mecha nenhuma fica solta no ar.
    const back = o.loose ? 0 : 0.3 * L * clamp(1 + o.body.edge(lock.x, lock.y) / 5);
    const [x, y] = [lock.x - Math.cos(dir) * back, lock.y - Math.sin(dir) * back];
    const w = L * slim * between(r, 0.85, 1.2);
    const bow = between(r, -1, 1) * w * 1.8;
    const [ux, uy] = [Math.cos(dir), Math.sin(dir)];
    const at = steady(lock.x, lock.y, dir);
    const t = o.tint(lock.x, lock.y);
    // O tom muda de tufo para tufo e, mais devagar, de região para região.
    const v = 1 + (between(r, -1, 1) + patch(x, y) * 0.8) * (o.vary ?? 0.26);
    const sheen = clamp((t[0] + t[1] + t[2]) / 0.3);
    const tone = (k: number, gl: number): string => hexOf([0, 1, 2].map((c) => (t[c]! * at.diffuse[c]! * k + at.gloss[c]! * gl * sheen + at.halo[c]! * gl) * v) as unknown as Vec);
    body += `<path d="${lens(x, y, ux * L * 0.94, uy * L * 0.94, bow, w * 1.9)}" fill="${tone(o.deep ?? 0.34, 0)}"/>`;
    // O tufo tem corpo: os fios do lado da luz são claros; os do outro lado, escuros. De dois em dois, no mesmo tom.
    const lit = -uy * at.from[0] + ux * at.from[1] >= 0 ? 1 : -1;
    const tones = Math.ceil(n / 2);
    for (let g = 0; g < tones; g++) {
      let d = '';
      for (let k = g * 2; k < Math.min(n, g * 2 + 2); k++) {
        const q = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
        const side = (q * 0.6 + between(r, -0.24, 0.24)) * w * lit;
        const start = between(r, 0, 0.3) * L;
        const end = L * between(r, 0.62, 1.12);
        // Desfiado: cada fio acaba num lugar, uns fechando na ponta e outros abrindo.
        const join = q * lit * w * between(r, -0.1, 1.2);
        const [px, py] = [x + ux * start - uy * side, y + uy * start + ux * side];
        d += lens(px, py, x + ux * end - uy * join - px, y + uy * end + ux * join - py, bow + q * lit * w * 0.6, ((w * 2.4) / n) * between(r, 0.7, 1.2));
      }
      const u = tones === 1 ? 0.6 : g / (tones - 1);
      body += `<path d="${d}" fill="${tone(0.54 + 0.6 * u + between(r, -0.12, 0.12), u ** 2)}"/>`;
    }
  }
  return under + body;
}

/** O ponto está dentro do polígono? (para abrir a boca e os olhos no pelo) */
export function within(poly: readonly Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i]!, poly[j]!];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// O pelo curto

export interface Sleek {
  seed: number;
  where: (x: number, y: number) => boolean;
  box: readonly [number, number, number, number];
  comb: Comb;
  body: Bulk;
  light: ReturnType<typeof lighting>;
  tint: (x: number, y: number) => Vec;
  length: (x: number, y: number) => number;
  /** A distância entre fios e a espessura deles. */
  gap: number;
  width?: number;
  wild?: number;
  lift?: number;
  haze?: string;
  /** A diferença de fio para fio, e a de região para região. */
  vary?: number;
  patchy?: number;
  /** Só os fios, sem a pele por baixo. */
  loose?: boolean;
}

/**
 * O pelo curto e assentado (o rosto do cervo, o corpo do cavalo): a pele lisa, já com a luz do corpo, e por cima fios finos da mesma cor, um pouco
 * mais claros ou mais escuros. Quem dá a forma é a luz; o fio só dá a direção e quebra a beira. Pesa muito menos que os tufos do `fur`.
 */
export function sleek(o: Sleek): string {
  const r = rng(o.seed + 11);
  const wild = o.wild ?? 0.16;
  const vary = o.vary ?? 0.16;
  const patchy = o.patchy ?? 0.07;
  const drift = (x: number, y: number): number => Math.sin(x * 0.15 + y * 0.06 + o.seed) * 0.5 + Math.sin(y * 0.19 - x * 0.08 + o.seed * 2) * 0.5;
  const patch = (x: number, y: number): number => Math.sin(x * 0.37 + Math.sin(y * 0.21 + o.seed) * 1.7) * Math.sin(y * 0.29 + Math.sin(x * 0.23 - o.seed) * 1.9);
  const paint = (x: number, y: number, dir: number, v: number, gl: number): string => {
    const at = o.light(x, y, dir);
    const t = o.tint(x, y);
    const c = [0, 1, 2].map((i) => (t[i]! * at.diffuse[i]! + (at.gloss[i]! + at.halo[i]!) * gl) * v) as unknown as Vec;
    return hexOf(c).replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / 6) * 6).toString(16).padStart(2, '0'));
  };
  let under = '';
  if (!o.loose) {
    const step = 1.7;
    const dots = new Map<string, string>();
    for (let y = o.box[1]; y <= o.box[3]; y += step) {
      for (let x = o.box[0]; x <= o.box[2]; x += step) {
        if (o.body.edge(x, y) > -step || !o.where(x, y)) continue;
        const c = paint(x, y, o.comb(x, y).dir, 0.88, 0);
        dots.set(c, (dots.get(c) ?? '') + `M${f(x)} ${f(y)}h0`);
      }
    }
    under = `<g fill="none" stroke-linecap="round" stroke-width="${f(step * 2.2)}"${o.haze ? ` filter="url(#${o.haze})"` : ''}>${[...dots].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
  }
  const hairs = roots(o.seed, o.box, o.gap, o.where).map(([x, y]) => {
    const c = o.comb(x, y);
    const n = o.body.normal(x, y);
    const out = Math.hypot(n[0], n[1]) * (o.lift ?? 0.12);
    const dir = Math.atan2(Math.sin(c.dir) + n[1] * out, Math.cos(c.dir) + n[0] * out) + (between(r, -1, 1) * 0.7 + drift(x, y) * 0.6) * wild;
    return { x, y, dir, s: c.s + between(r, -3, 3) };
  });
  hairs.sort((a, b) => b.s - a.s);
  // Em telha, por faixas: dentro de cada faixa, os fios do mesmo tom são um caminho só.
  const band = Math.max(60, Math.ceil(hairs.length / 14));
  let body = '';
  for (let i = 0; i < hairs.length; i += band) {
    const tones = new Map<string, string>();
    for (const h of hairs.slice(i, i + band)) {
      const L = o.length(h.x, h.y) * between(r, 0.65, 1.3);
      // Quem nasce na beira recua a raiz: fio nenhum fica solto no ar.
      const back = o.loose ? 0 : 0.35 * L * clamp(1 + o.body.edge(h.x, h.y) / 4);
      const [ux, uy] = [Math.cos(h.dir) * L, Math.sin(h.dir) * L];
      const bow = between(r, -0.09, 0.09);
      const u = between(r, -1, 1);
      const c = paint(h.x, h.y, h.dir, 1 + u * vary + patch(h.x, h.y) * patchy, Math.max(0, u));
      const [x, y] = [h.x - (ux * back) / L, h.y - (uy * back) / L];
      tones.set(c, (tones.get(c) ?? '') + `M${f(x)} ${f(y)}q${f(ux * 0.5 - uy * bow)} ${f(uy * 0.5 + ux * bow)} ${f(ux)} ${f(uy)}`.replace(/ -/g, '-').replace(/(^|[^\d.])0\./g, '$1.'));
    }
    body += [...tones].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('');
  }
  return `${under}<g fill="none" stroke-linecap="round" stroke-width="${o.width ?? 0.45}">${body}</g>`;
}

/** O pente que se deita ao longo da beira: a menos de `reach` dela, o fio corre com o contorno, e a silhueta fica lisa (o cavalo não é felpudo). */
export function hug(base: Comb, body: Bulk, reach = 5): Comb {
  return (x, y) => {
    const c = base(x, y);
    const k = clamp(1 + body.edge(x, y) / reach);
    if (k <= 0) return c;
    const [gx, gy] = [body.edge(x + 1, y) - body.edge(x - 1, y), body.edge(x, y + 1) - body.edge(x, y - 1)];
    const l = Math.hypot(gx, gy);
    if (l < 0.05) return c;
    let [tx, ty] = [-gy / l, gx / l];
    if (tx * Math.cos(c.dir) + ty * Math.sin(c.dir) < 0) [tx, ty] = [-tx, -ty];
    // Um pouco para dentro: a ponta não passa da beira.
    [tx, ty] = [tx - (gx / l) * 0.12, ty - (gy / l) * 0.12];
    return { dir: Math.atan2(Math.sin(c.dir) * (1 - k) + ty * k, Math.cos(c.dir) * (1 - k) + tx * k), s: c.s };
  };
}

/** O contorno do corpo como caminho, na altura `level` da distância à beira: para recortar o pelo curto numa silhueta limpa. */
export function contour(body: Bulk, box: readonly [number, number, number, number], level = -0.8, step = 1.5): string {
  const [nx, ny] = [Math.ceil((box[2] - box[0]) / step) + 1, Math.ceil((box[3] - box[1]) / step) + 1];
  const v = (i: number, j: number): number => (i <= 0 || j <= 0 || i >= nx || j >= ny ? 9 : body.edge(box[0] + i * step, box[1] + j * step) - level);
  const next = new Map<string, { to: string; p: Pt }>();
  const cut = (i: number, j: number, k: number, l: number): { id: string; p: Pt } => {
    const [a, b] = [v(i, j), v(k, l)];
    const t = a / (a - b);
    const first = i < k || j < l;
    return { id: first ? `${i},${j},${k},${l}` : `${k},${l},${i},${j}`, p: [box[0] + (i + (k - i) * t) * step, box[1] + (j + (l - j) * t) * step] };
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      // Anda pela célula no sentido do relógio: cada entrada (fora → dentro) se liga à saída seguinte.
      const c: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const inside = c.map(([x, y]) => v(x, y) < 0);
      for (let s = 0; s < 4; s++) {
        if (inside[s] || !inside[(s + 1) % 4]) continue;
        let q = (s + 1) % 4;
        while (inside[(q + 1) % 4]) q = (q + 1) % 4;
        const from = cut(...c[s]!, ...c[(s + 1) % 4]!);
        const to = cut(...c[q]!, ...c[(q + 1) % 4]!);
        next.set(from.id, { to: to.id, p: from.p });
      }
    }
  }
  let out = '';
  while (next.size) {
    const start = next.keys().next().value!;
    const loop: Pt[] = [];
    for (let id = start; next.has(id); ) {
      const n = next.get(id)!;
      next.delete(id);
      loop.push(n.p);
      id = n.to;
    }
    if (loop.length < 8) continue;
    // Meio de cada lado como ponto, canto como controle: a escada da grade some.
    const mid = loop.map((p, i): Pt => { const n = loop[(i + 1) % loop.length]!; return [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; });
    out += `M${f(mid.at(-1)![0])} ${f(mid.at(-1)![1])}` + loop.map((p, i) => `Q${f(p[0])} ${f(p[1])} ${f(mid[i]![0])} ${f(mid[i]![1])}`).join('') + 'Z';
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Crina e cauda

/** Uma mecha comprida: a linha do meio, a meia-largura na parte mais cheia e o tom dela (de -1, na sombra, a 1, na luz). */
export interface Lock {
  path: readonly Pt[];
  w: number;
  tone?: number;
}

/**
 * Cabelo comprido (crina, cauda): cada mecha é um corpo que nasce fino, enche e acaba em ponta, com fios por cima que correm com ela, do lado da
 * sombra para o lado da luz, e se soltam no fim. `paint` dá a cor do ponto `x, y` para um tom de 0 (fundo) a 1 (brilho). A primeira fica embaixo.
 */
export function tress(seed: number, locks: readonly Lock[], paint: (x: number, y: number, k: number) => string, o: { strands?: number; width?: number; lit?: 1 | -1 } = {}): string {
  const r = rng(seed);
  const n = o.strands ?? 7;
  const lit = o.lit ?? 1;
  let out = '';
  for (const lock of locks) {
    const c = sample(lock.path, 10);
    const count = lock.w < 1.5 ? 8 : 12;
    const pts = Array.from({ length: count }, (_, i) => c[Math.round((i / (count - 1)) * (c.length - 1))]!);
    const nrm = pts.map((_, i): Pt => {
      const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(count - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const wide = (u: number): number => lock.w * (0.2 + 0.8 * Math.sin(Math.PI * Math.min(0.5, u * 1.3))) * Math.max(0, 1 - u ** 2.2) ** 0.8;
    const side = (q: (u: number) => number): Pt[] => pts.map((p, i) => { const u = i / (count - 1); return [p[0] + nrm[i]![0] * q(u), p[1] + nrm[i]![1] * q(u)]; });
    const curve = (line: readonly Pt[], from = 0): string =>
      line.slice(from).map(([x, y], i, all) => (i === 0 ? `M${f(x)} ${f(y)}` : i < all.length - 1 ? `Q${f(x)} ${f(y)} ${f((x + all[i + 1]![0]) / 2)} ${f((y + all[i + 1]![1]) / 2)}` : `L${f(x)} ${f(y)}`)).join('');
    const mid = pts[Math.floor(count / 3)]!;
    const tone = (lock.tone ?? 0) * 0.16;
    const [a, b] = [side((u) => wide(u)), side((u) => -wide(u)).reverse()];
    out += `<path d="${curve(a)}${curve(b).replace('M', 'L')}Z" fill="${paint(mid[0], mid[1], clamp((lock.w < 1.5 ? 0.42 : 0.3) + tone))}"/>`;
    const own = lock.w < 1.5 ? Math.min(n, 1) : n;
    for (let i = 0; i < own; i++) {
      const q = ((i + 0.5) / own) * 2 - 1 + between(r, -0.1, 0.1);
      const wave = between(r, -0.18, 0.18);
      const phase = between(r, 0, 6);
      // No fim da mecha o fio se solta um pouco para fora dela.
      const free = q * lock.w * between(r, 0.1, 0.5);
      const line = side((u) => wide(u) * (q * 0.92 + wave * Math.sin(u * 5 + phase)) + free * u ** 3);
      const stop = count - Math.floor(between(r, 0, 3));
      const k = clamp(0.36 + tone + q * lit * 0.3 + between(r, -0.2, 0.26));
      out += `<path d="${curve(line.slice(0, stop))}" fill="none" stroke="${paint(mid[0], mid[1], k)}" stroke-width="${f((o.width ?? 0.7) * between(r, 0.6, 1.3))}" stroke-linecap="round"/>`;
    }
  }
  return out;
}

/**
 * O cabelo comprido em tufos: cada tufo nasce espalhado pela raiz e as mechas dele se juntam na ponta. `lane` dá o caminho do tufo em `t` (de 0 a 1 ao
 * longo da raiz); `span` é o quanto da raiz um tufo ocupa. De um lado do tufo fica a sombra, do outro a luz.
 */
export function tufts(seed: number, o: { n: number; per: number; span: number; lane: (t: number, r: () => number) => Pt[]; w: number; gather?: number; lit?: 1 | -1; order?: (t: number) => number }): Lock[] {
  const r = rng(seed);
  const gather = o.gather ?? 0.85;
  const lit = o.lit ?? 1;
  const all: { key: number; locks: Lock[] }[] = [];
  for (let i = 0; i < o.n; i++) {
    const t = clamp((i + between(r, 0.2, 0.8)) / o.n);
    const own = between(r, 0, 1);
    const still = (): number => own;
    const mid = o.lane(t, still);
    const [a, b] = [o.lane(clamp(t - o.span), still)[0]!, o.lane(clamp(t + o.span), still)[0]!];
    const locks: Lock[] = [{ path: mid, w: o.w * 2.1, tone: -1.6 }];
    const back: Lock[] = [];
    for (let j = 0; j < o.per; j++) {
      const s = ((j + between(r, 0.1, 0.9)) / o.per) * 2 - 1;
      const off: Pt = s < 0 ? [(a[0] - mid[0]![0]) * -s, (a[1] - mid[0]![1]) * -s] : [(b[0] - mid[0]![0]) * s, (b[1] - mid[0]![1]) * s];
      const long = between(r, 0.78, 1.04);
      const loose = between(r, -1, 1);
      const path = mid.map((p, k): Pt => {
        const u = k / (mid.length - 1);
        const open = 1 - gather * Math.min(1, u * 1.35) ** 0.8;
        const [x, y] = [mid[0]![0] + (p[0] - mid[0]![0]) * long, mid[0]![1] + (p[1] - mid[0]![1]) * long];
        return [x + off[0] * open + loose * u * o.w * 0.5, y + off[1] * open + loose * u * o.w * 1.1];
      });
      back.push({ path, w: o.w * between(r, 0.35, 0.95), tone: s * lit * 1.5 + between(r, -0.7, 0.7) });
    }
    all.push({ key: o.order ? o.order(t) : t, locks: [...locks, ...back.sort((p, q) => p.tone! - q.tone!)] });
  }
  return all.sort((p, q) => p.key - q.key).flatMap((g) => g.locks);
}
