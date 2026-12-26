/**
 * As penas do Bestiário (Grifo, Fênix): a pena tem eixo curvo, um lado mais estreito que o outro, a ponta que se abre em dedos e a beira clara.
 * O volume da lâmina vem de um filtro de `relief`; a haste, as barbas e as barras seguem a curva do eixo.
 */
import { between, rng, type Pt } from './lib.ts';
import { el } from './egito/comum.ts';

export interface Feather {
  seed: number;
  /** A meia-largura do lado largo. */
  w: number;
  fill: string;
  /** O filtro de relevo da lâmina. */
  filter: string;
  /** O quanto o eixo se curva, em unidades, para a esquerda de quem anda da base à ponta. */
  bend?: number;
  /** A ponta: 0 é redonda, 1 é lança. */
  sharp?: number;
  /** A razão do lado estreito para o largo; positivo põe o estreito à esquerda do eixo. */
  narrow?: number;
  /** As cores: haste, beira, barras, e a faixa da ponta. */
  shaft?: string;
  edge?: string;
  bar?: string;
  bars?: number;
  end?: string;
  /** Quantas fendas nas barbas. */
  splits?: number;
  /** Sem barbas nem barras: a asa que fica atrás, no escuro. */
  plain?: boolean;
  /** De onde as barbas começam (o que fica debaixo da fileira de cima não precisa delas). */
  from?: number;
  /** As barbas: cor, opacidade e distância entre elas (preto, 0,3 e 2,3 por padrão); na pena branca, um azul claro e miúdo. */
  barb?: { color: string; opacity: number; gap?: number };
}

const g = (n: number): string => (Math.round(n * 10) / 10).toString();

/** Uma pena, da base à ponta. */
export function feather(base: Pt, tip: Pt, o: Feather): string {
  const r = rng(o.seed + 3);
  const L = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
  const [ux, uy] = [(tip[0] - base[0]) / L, (tip[1] - base[1]) / L];
  const bend = o.bend ?? 0;
  const sharp = o.sharp ?? 0.3;
  /** O ponto a `u` do eixo e `v` para o lado (v < 0 à esquerda do rumo). */
  const at = (u: number, v: number): Pt => {
    const c = -4 * bend * u * (1 - u);
    return [base[0] + ux * L * u - uy * (v + c), base[1] + uy * L * u + ux * (v + c)];
  };
  const close = 0.24 + sharp * 0.42;
  const half = (u: number): number => {
    const rise = 0.34 + 0.66 * Math.min(1, u / 0.34) ** 0.8;
    const k = Math.max(0, (u - (1 - close)) / close);
    return o.w * rise * Math.max(0, 1 - k ** (2.4 - sharp * 1.1)) ** (0.56 + sharp * 0.3);
  };
  const thin = o.narrow ?? 0.62;
  const [kl, kr] = thin >= 0 ? [thin, 1] : [1, -thin];
  const us = Array.from({ length: 16 }, (_, i) => (i / 15) ** 0.8);
  const run = (k: number): Pt[] => us.map((u) => at(u, half(u) * k));
  const line = (pts: readonly Pt[], close0 = false): string => `M${pts.map(([x, y]) => `${g(x)} ${g(y)}`).join('L')}${close0 ? 'Z' : ''}`;
  let cut = '';
  // As fendas: as barbas se soltam e mostram o escuro, sempre apontadas para a ponta da pena.
  for (let i = 0; i < (o.splits ?? 1); i++) {
    const u = between(r, 0.4, 0.86);
    const s = r() < 0.5 ? -kl : kr;
    const a = at(u, half(u) * s * 1.06);
    const b = at(u + 0.05, half(u + 0.05) * s * 1.06);
    const c = at(u - 0.07, half(u) * s * 0.3);
    cut += line([a, b, c], true);
  }
  let out = `<g filter="url(#${o.filter})">${el(line([...run(-kl), ...run(kr).reverse()], true), `fill="${o.fill}"`)}</g>`;
  if (o.bar && !o.plain) {
    let d = '';
    const n = o.bars ?? 5;
    for (let i = 0; i < n; i++) {
      const u = 0.24 + (0.62 * i) / n + between(r, -0.012, 0.012);
      const t = 0.045;
      const lean = 0.055;
      d += line([at(u, 0), at(u + lean, -half(u) * kl * 0.94), at(u + lean + t, -half(u) * kl * 0.94), at(u + t, 0), at(u + lean + t, half(u) * kr * 0.94), at(u + lean, half(u) * kr * 0.94)], true);
    }
    out += el(d, `fill="${o.bar}" fill-opacity=".5"`);
  }
  if (o.end) {
    const from = 0.8;
    const tail = us.filter((u) => u >= from);
    out += el(line([at(from - 0.05, 0), ...tail.map((u) => at(u, -half(u) * kl * 0.96)), ...tail.map((u) => at(u, half(u) * kr * 0.96)).reverse()], true), `fill="${o.end}" fill-opacity=".8"`);
  }
  let barbs = '';
  for (let u = o.plain ? 1 : (o.from ?? 0.3); u < 0.93; u += (o.barb?.gap ?? 2.3) / L) {
    const n = u + 0.075;
    const j = between(r, 0.8, 0.95);
    const [a, b, c] = [at(u, 0), at(n, -Math.min(half(u), half(n)) * kl * j), at(n, Math.min(half(u), half(n)) * kr * j)];
    barbs += `M${g(b[0])} ${g(b[1])}L${g(a[0])} ${g(a[1])}L${g(c[0])} ${g(c[1])}`;
  }
  if (barbs) out += el(barbs, `fill="none" stroke="${o.barb?.color ?? '#000'}" stroke-width=".3" stroke-opacity="${o.barb ? g(o.barb.opacity) : '.3'}"`);
  if (cut) out += el(cut, 'fill="#070405" fill-opacity=".72"');
  if (o.edge) out += el(line(run(kr * 0.95).slice(2)), `fill="none" stroke="${o.edge}" stroke-width=".55" stroke-opacity=".75" stroke-linecap="round"`);
  const shaft = us.slice(0, 15);
  const sw = 0.34 + o.w * 0.05;
  out += el(line([...shaft.map((u) => at(u, -sw * (1 - u * 0.85))), ...shaft.map((u) => at(u, sw * (1 - u * 0.85))).reverse()], true), `fill="${o.shaft ?? '#e8d0a0'}" fill-opacity=".85"`);
  return out;
}

/** A ponta de uma pena que sai de `base`, dada em graus e comprimento. */
export const spanTo = (base: Pt, deg: number, len: number): Pt => [base[0] + Math.cos((deg * Math.PI) / 180) * len, base[1] + Math.sin((deg * Math.PI) / 180) * len];
