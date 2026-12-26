/**
 * Pele molhada: couro liso e brilhante de bicho do mar. O corpo é o mesmo relevo de massas do pelo (`bulk`, em `pelo.ts`), e a pele é pintada
 * ponto a ponto com a luz que chega a ele (as lâmpadas da cena, a sombra das partes da frente, o brilho da água), juntada por um desfoque curto e
 * recortada pela silhueta. Por cima vêm o que o desfoque não faz: as verrugas, os respingos de luz de borda dura e as ventosas, que giram em
 * volta do tentáculo e se achatam com a perspectiva.
 */
import { between, f, rng, type Pt } from './lib.ts';
import { f2, off, type Knot } from './egito/comum.ts';
import { hexOf, roots, visible, type Bulk, type Lamp, type Part, type Vec } from './pelo.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const unit = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Uma luz sobre a pele: a do pelo, com a dureza (`shine`) e a cor (`glint`) do brilho; o `gloss` é a força dele. */
export type WetLamp = Lamp & { shine?: number; glint?: Vec };

/** O que chega a um ponto: a luz difusa (multiplica a cor), o brilho (soma) e, no plano da carta, de que lado vem a luz mais forte. */
export interface Wet {
  diffuse: Vec;
  spec: Vec;
  from: Pt;
}

/** A luz da pele molhada: `by` é quem faz sombra. `normal` troca a inclinação (a ventosa olha para fora do tentáculo). */
export function wetLight(body: Bulk, lamps: readonly WetLamp[], ambient: Vec, by: Bulk = body): (x: number, y: number, normal?: Vec) => Wet {
  return (x, y, normal) => {
    const z = body.z(x, y);
    const n = normal ?? body.normal(x, y);
    const fold = 1 - body.hollow(x, y) * 0.75;
    const d = ambient.map((a) => a * fold * (0.4 + 0.6 * n[2])) as unknown as [number, number, number];
    const s: [number, number, number] = [0, 0, 0];
    const from: [number, number] = [0, -0.01];
    for (const lamp of lamps) {
      const to = lamp.at ? ([lamp.at[0] - x, lamp.at[1] - y, lamp.at[2] - z] as Vec) : lamp.dir!;
      const L = unit(to);
      const wrap = lamp.wrap ?? 0.12;
      const facing = clamp((dot(n, L) + wrap) / (1 + wrap)) ** (lamp.tight ?? 1);
      const fall = lamp.at ? 1 / (1 + (Math.hypot(to[0], to[1], to[2]) / (lamp.reach ?? 80)) ** 2) : 1;
      const seen = lamp.shadow === 0 ? 1 : 1 - (lamp.shadow ?? 0.8) * (1 - visible(by, [x, y, z], L, lamp.at ? Math.min(140, Math.hypot(to[0], to[1])) : 110));
      const e = facing * fall * seen * (0.4 + 0.6 * fold);
      const h = unit([L[0], L[1], L[2] + 1]);
      const shine = (lamp.gloss ?? 0.5) * Math.max(0, dot(n, h)) ** (lamp.shine ?? 26) * fall * seen * (facing > 0 ? 1 : 0);
      const sum = e * (lamp.color[0] + lamp.color[1] + lamp.color[2]);
      from[0] += L[0] * sum;
      from[1] += L[1] * sum;
      for (let c = 0; c < 3; c++) {
        d[c]! += lamp.color[c]! * e;
        s[c]! += (lamp.glint ?? lamp.color)[c]! * shine;
      }
    }
    return { diffuse: d, spec: s, from };
  };
}

/** A cor de um ponto: o pigmento vezes a luz, mais `gl` do brilho. */
export const lit = (tint: Vec, w: Wet, k = 1, gl = 1): string => hexOf([0, 1, 2].map((c) => tint[c]! * w.diffuse[c]! * k + w.spec[c]! * gl) as unknown as Vec);

/** Arredonda a cor, para muitos pontos caberem no mesmo caminho. */
const coarse = (hex: string, q = 5): string => hex.replace(/[0-9a-f]{2}/g, (h) => Math.min(255, Math.round(Number.parseInt(h, 16) / q) * q).toString(16).padStart(2, '0'));

export interface Hide {
  /** O caminho que recorta a pele, e o id do recorte. */
  outline: string;
  clip: string;
  /** Onde pintar (um pouco além da silhueta, para a borda não clarear) e a caixa. */
  where: (x: number, y: number) => boolean;
  box: readonly [number, number, number, number];
  step: number;
  light: ReturnType<typeof wetLight>;
  tint: (x: number, y: number) => Vec;
  /** O desfoque que junta os pontos e o filtro da textura, por cima de tudo. */
  haze: string;
  grain?: string;
  /** O passo do arredondamento da cor (10): em pedra lisa e escura, um passo menor não deixa a sombra listrar. */
  fine?: number;
}

/** A pele: pontos da cor da luz, juntados e recortados. */
export function hide(o: Hide): string {
  const dots = new Map<string, string>();
  let row = 0;
  for (let y = o.box[1]; y <= o.box[3]; y += o.step * 0.87) {
    // Pontos vizinhos da mesma cor viram um traço só.
    let [run, x0, x1] = ['', 0, 0];
    const flush = (): void => {
      if (run) dots.set(run, (dots.get(run) ?? '') + `M${f(x0)} ${f(y)}h${f(x1 - x0)}`);
      run = '';
    };
    for (let x = o.box[0] + (row % 2 ? o.step / 2 : 0); x <= o.box[2]; x += o.step) {
      const c = o.where(x, y) ? coarse(lit(o.tint(x, y), o.light(x, y), 1, 1), o.fine ?? 10) : '';
      if (c !== run) flush();
      if (c && !run) [run, x0] = [c, x];
      x1 = x;
    }
    flush();
    row++;
  }
  const body = `<g fill="none" stroke-linecap="round" stroke-width="${f(o.step * 1.7)}" filter="url(#${o.haze})">${[...dots].map(([c, d]) => `<path d="${d}" stroke="${c}"/>`).join('')}</g>`;
  // O filtro da textura vai por fora do recorte: assim o desfoque não come a borda.
  const inner = `<clipPath id="${o.clip}"><path d="${o.outline}"/></clipPath><g clip-path="url(#${o.clip})">${body}</g>`;
  return o.grain ? `<g filter="url(#${o.grain})">${inner}</g>` : inner;
}

/** O filtro do couro molhado: rugas miúdas que quebram a luz e faíscas de brilho, só onde já há luz. `from` em graus, como no `relief`. */
export function leather(id: string, o: { from: number; seed: number; freq?: string; soft?: number; bump?: number; spark?: number; color?: string }): string {
  return (
    `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${o.freq ?? '.13 .16'}" numOctaves="2" seed="${o.seed}" result="t"/>` +
    `<feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.25" result="h0"/><feGaussianBlur in="h0" stdDeviation="${o.soft ?? 0.55}" result="h"/>` +
    `<feDiffuseLighting in="h" surfaceScale="${o.bump ?? 1.5}" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="${o.from}" elevation="52"/></feDiffuseLighting>` +
    `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.27" k2="0" k3="0" k4="0" result="c"/>` +
    `<feSpecularLighting in="h" surfaceScale="${f2((o.bump ?? 1.5) * 1.6)}" specularConstant="1" specularExponent="30" lighting-color="${o.color ?? '#e6f0ff'}" result="e"><feDistantLight azimuth="${o.from}" elevation="40"/></feSpecularLighting>` +
    `<feComposite in="SourceGraphic" in2="e" operator="arithmetic" k1="${o.spark ?? 1.5}" k2="0" k3="0" k4="0" result="g"/>` +
    `<feComposite in="c" in2="g" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>`
  );
}

/** Uma elipse girada como caminho curto: `ax` é o meio-eixo na direção `t`, `ay` o outro. */
export const oval = (x: number, y: number, t: Pt, ax: number, ay: number): string => {
  const [dx, dy] = [t[0] * ax, t[1] * ax];
  const arc = `${f2(ax)} ${f2(ay)} ${Math.round((Math.atan2(t[1], t[0]) * 180) / Math.PI)} 1 1`;
  return `M${f(x - dx)} ${f(y - dy)}a${arc} ${f(dx * 2)} ${f(dy * 2)}a${arc} ${f(-dx * 2)} ${f(-dy * 2)}z`;
};

/** Um tentáculo: a espinha, a meia-largura e a altura do eixo ao longo dela. */
export interface Arm {
  ks: readonly Knot[];
  w: (u: number) => number;
  z: (u: number) => number;
}

/** As massas do tentáculo: uma esfera por nó. */
export const armPart = (a: Arm): Part => a.ks.map((k) => ({ at: [k.p[0], k.p[1], a.z(k.u)] as Vec, r: [a.w(k.u), a.w(k.u), a.w(k.u)] as Vec }));

/** O nó mais perto de `x, y` e o lado em que o ponto está, de -1 a 1 na largura do tentáculo. */
export function nearest(a: Arm, x: number, y: number): { k: Knot; side: number } {
  let k = a.ks[0]!;
  let d = 1e9;
  for (const q of a.ks) {
    const e = (q.p[0] - x) ** 2 + (q.p[1] - y) ** 2;
    if (e < d) [d, k] = [e, q];
  }
  return { k, side: ((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) / (a.w(k.u) || 1) };
}

/**
 * As ventosas: duas fileiras que correm pela face de baixo do tentáculo. `turn` diz, em graus, para onde essa face olha ao longo dele (0 = para
 * quem vê, 90 = de perfil, na borda): perto da borda a ventosa vira um copinho achatado; de frente, um disco com o fundo escuro.
 */
export function suckers(a: Arm, o: { turn: (u: number) => number; from?: number; to?: number; size?: number; light: ReturnType<typeof wetLight>; rim: Vec; cup: Vec; seed: number }): string {
  const r = rng(o.seed);
  let out = '';
  const rows = [-1, 1].map((row) => {
    const list: { depth: number; art: string }[] = [];
    let next = 0;
    let len = 0;
    a.ks.forEach((k, i) => {
      if (i) len += Math.hypot(k.p[0] - a.ks[i - 1]!.p[0], k.p[1] - a.ks[i - 1]!.p[1]);
      if (k.u < (o.from ?? 0.05) || k.u > (o.to ?? 0.97)) return;
      const w = a.w(k.u);
      const size = w * (o.size ?? 0.34) * between(r, 0.92, 1.08);
      if (!next) next = len + (row > 0 ? size * 1.15 : 0);
      if (len < next) return;
      next = len + size * 2.3;
      const mid = o.turn(k.u);
      const s = Math.sign(mid) || 1;
      const th = ((Math.abs(mid) + row * 23) * Math.PI) / 180;
      if (th > 1.78) return;
      const [sin, cos] = [Math.sin(th) * s, Math.cos(th)];
      // O disco fica um pouco acima da pele, sobre um pé curto.
      const [x, y] = off(k, sin * (w + size * 0.24));
      const flat = Math.max(0.24, Math.abs(cos));
      const n: Vec = [k.n[0] * sin, k.n[1] * sin, Math.max(0.05, cos)];
      const at = o.light(x - k.n[0] * sin * size * 0.4, y - k.n[1] * sin * size * 0.4, n);
      const l = Math.hypot(at.from[0], at.from[1]) || 1;
      const [lx, ly] = [at.from[0] / l, at.from[1] / l];
      const [bx, by] = off(k, sin * (w - size * 0.3));
      const disc = (dx: number, dy: number, k1: number): string => oval(x + dx, y + dy, k.t, size * k1, size * k1 * flat);
      list.push({
        depth: cos,
        art:
          // A sombra na pele, o pé, a borda carnuda, o copo escuro e o fundo dele, aceso do lado contrário ao da luz.
          `<path d="${oval(bx - lx * size * 0.35, by - ly * size * 0.35, k.t, size * 1.12, size * Math.max(0.5, flat) * 1.05)}" fill="${lit(o.cup, at, 0.3, 0)}" fill-opacity=".75"/>` +
          `<path d="${disc(0, 0, 1)}" fill="${lit(o.rim, at, 0.85, 0)}"/>` +
          `<path d="${disc(lx * size * 0.09, ly * size * 0.09, 0.9)}" fill="${lit(o.rim, at, 1.55, 0.6)}"/>` +
          `<path d="${disc(0, 0, 0.6)}" fill="${lit(o.cup, at, 0.32, 0)}"/>` +
          (cos > 0.3 ? `<path d="${disc(-lx * size * 0.16, -ly * size * 0.16 * flat, 0.36)}" fill="${lit(o.cup, at, 1.15, 0)}"/>` : '') +
          (size > 1.5 && at.diffuse[0] > 0.5 ? `<path d="${oval(x + lx * size * 0.72, y + ly * size * 0.72 * Math.max(0.5, flat), [-ly, lx], size * 0.26, size * 0.09)}" fill="#f4f8ff" fill-opacity=".8"/>` : ''),
      });
    });
    return list;
  });
  // A fileira de trás (mais perto da borda) por baixo da da frente.
  const [near, edge] = rows as [{ depth: number; art: string }[], { depth: number; art: string }[]];
  for (const s of edge) out += s.art;
  for (const s of near) out += s.art;
  return out;
}

/** As verrugas do couro: cada uma com a sombra, o corpo mais claro e a gota de luz. */
export function warts(o: { seed: number; box: Hide['box']; gap: number; size: readonly [number, number]; where: (x: number, y: number) => boolean; light: ReturnType<typeof wetLight>; tint: (x: number, y: number) => Vec }): string {
  const r = rng(o.seed + 3);
  let [dark, spark] = ['', ''];
  const body = new Map<string, string>();
  for (const [x, y] of roots(o.seed, o.box, o.gap, o.where)) {
    const s = between(r, o.size[0], o.size[1]) * (r() < 0.22 ? 1.7 : 1);
    const at = o.light(x, y);
    const l = Math.hypot(at.from[0], at.from[1]) || 1;
    const [lx, ly] = [at.from[0] / l, at.from[1] / l];
    const t: Pt = [Math.cos(r() * 3), Math.sin(r() * 3)];
    dark += oval(x - lx * s * 0.55, y - ly * s * 0.55, t, s * 1.1, s);
    const c = coarse(lit(o.tint(x, y), at, 1.2, 0.25), 12);
    body.set(c, (body.get(c) ?? '') + oval(x, y, t, s, s * 0.86));
    if (at.diffuse[1] > 0.55) spark += oval(x + lx * s * 0.42, y + ly * s * 0.42, [-ly, lx], s * 0.34, s * 0.17);
  }
  return `<path d="${dark}" fill="#0a0208" fill-opacity=".5"/>${[...body].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('')}<path d="${spark}" fill="#eef4ff" fill-opacity=".75"/>`;
}

/**
 * O fio de água que corre pelo tentáculo no lugar em que a luz `L` (a direção dela, em 3D, em cada nó) bate de volta em quem olha: lâminas de
 * borda dura, partidas, como reflexo em coisa molhada.
 */
export function streak(a: Arm, o: { seed: number; toLight: (p: Vec) => Vec; seen?: (k: Knot, p: Pt) => number; width?: number; from?: number; to?: number }): string {
  const r = rng(o.seed);
  let d = '';
  let run: { p: Pt; n: Pt; w: number }[] = [];
  let left = between(r, 4, 12);
  let gap = 0;
  const close = (): void => {
    if (run.length > 9) {
      const m = run.length - 1;
      const side = (s: number): string[] => run.map((q, i) => { const h = s * q.w * Math.max(0, Math.sin((Math.PI * i) / m)) ** 0.7; return `${f2(q.p[0] + q.n[0] * h)} ${f2(q.p[1] + q.n[1] * h)}`; });
      d += `M${[...side(1), ...side(-1).reverse()].join('L')}Z`;
    }
    run = [];
  };
  for (const k of a.ks) {
    if (k.u < (o.from ?? 0.02) || k.u > (o.to ?? 0.98)) continue;
    const w = a.w(k.u);
    const L = unit(o.toLight([k.p[0], k.p[1], a.z(k.u)]));
    const h = unit([L[0], L[1], L[2] + 1]);
    const across = h[0] * k.n[0] + h[1] * k.n[1];
    const s = across / Math.hypot(across, h[2]);
    const p = off(k, s * w * 0.96);
    // Onde o tentáculo aponta para a luz não há reflexo.
    const strong = 1 - Math.abs(h[0] * k.t[0] + h[1] * k.t[1]) * 1.1;
    const ok = strong > 0.35 && (o.seen?.(k, p) ?? 1) > 0.45;
    if (gap > 0) gap--;
    if (!ok || left <= 0) {
      close();
      if (left <= 0) {
        left = between(r, 8, 22);
        gap = Math.round(between(r, 1, 3));
      }
      continue;
    }
    if (gap > 0) continue;
    left--;
    run.push({ p, n: k.n, w: w * (o.width ?? 0.075) * between(r, 0.7, 1.3) });
  }
  close();
  return d;
}
