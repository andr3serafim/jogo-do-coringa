/**
 * Celestial 3, o Beija-flor (faixa 1: aura de pérola). Grande e de perfil, parado no ar com as asas erguidas em V, o bico mergulhado numa
 * flor-trombeta coral que brilha por dentro. Cabeça, pescoço e corpo são um relevo só, vestido de penas miúdas que mudam de cor com a
 * inclinação: o dorso esmeralda, a garganta rubi, o ventre branco. Atrás, o sol nasce baixo no meio da carta e tinge o céu do verde-petróleo
 * ao rosa e ao coral; folhas escuras fecham os cantos. Família de cor: coral, rosa e esmeralda.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mix, radial, ramp, relief, ribbon, spine, type Knot } from '../egito/comum.ts';
import { bulk, comb, contour, fur, hexOf, hug, lighting, limb, linearOf, mass, roots, within, type Comb, type Vec } from '../pelo.ts';
import { spanTo } from '../pena.ts';
import { plume } from '../asa.ts';
import { dots, type Box } from '../tecido.ts';

const P = 'c03';
const SUN: Pt = [142, 352];
/** O centro da boca da flor, o eixo dela (para o bico) e o través. */
const RIM: Pt = [80, 207];
const AX: Pt = [0.85, -0.53];
const PR: Pt = [0.53, 0.85];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const trace = (pts: readonly Pt[], close = true): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + (close ? 'Z' : '');

/** A plumagem miúda: penas arredondadas em telha, da cauda para a cabeça, cada uma com a sombra, a lâmina e a beira. */
function plumage(o: { seed: number; box: Box; where: (x: number, y: number) => boolean; comb: Comb; size: (x: number, y: number) => number; paint: (x: number, y: number, dir: number, k: number) => string }): string {
  const q = rng(o.seed + 5);
  const all = roots(o.seed, o.box, (x, y) => o.size(x, y) * 0.45, o.where).map(([x, y]) => { const c = o.comb(x, y); return { x, y, dir: c.dir + between(q, -0.12, 0.12), s: c.s + between(q, -0.8, 0.8) }; });
  all.sort((a, b) => b.s - a.s);
  let out = '';
  for (const p of all) {
    const L = o.size(p.x, p.y) * between(q, 0.9, 1.14);
    const w = L * 0.36;
    const [ux, uy] = [Math.cos(p.dir), Math.sin(p.dir)];
    const at = (u: number, v: number): string => `${f(p.x + ux * L * u - uy * w * v)} ${f(p.y + uy * L * u + ux * w * v)}`;
    const blade = (s: number): string => `M${at(-0.5, 0)}C${at(-0.3, -1.1 * s)} ${at(0.3, -1.25 * s)} ${at(0.5, 0)}C${at(0.3, 1.25 * s)} ${at(-0.3, 1.1 * s)} ${at(-0.5, 0)}Z`;
    const v = between(q, -0.09, 0.09);
    out +=
      `<path d="M${at(-0.4, -0.7)}C${at(0.2, -1.6)} ${at(0.62, -0.8)} ${at(0.62, 0)}C${at(0.62, 0.8)} ${at(0.2, 1.6)} ${at(-0.4, 0.7)}Z" fill="${o.paint(p.x, p.y, p.dir, 0.5 + v)}"/>` +
      `<path d="${blade(1)}" fill="${o.paint(p.x, p.y, p.dir, 0.92 + v)}"/>` +
      `<path d="M${at(0.16, -0.94)}Q${at(0.56, -0.5)} ${at(0.49, 0)}Q${at(0.56, 0.5)} ${at(0.16, 0.94)}Q${at(0.34, 0)} ${at(0.16, -0.94)}Z" fill="${o.paint(p.x, p.y, p.dir, 1.16 + v)}"/>`;
  }
  return out;
}

/** Uma folha grossa: as duas metades em planos diferentes, a nervura do meio, as de lado e a beira que o sol acende. */
function blade(id: string, base: Pt, tip: Pt, w: number, bow: number, o: { dark: string; lit: string; vein: string; rim: string; side: 1 | -1; veins?: number; glow?: number }): { defs: string; body: string } {
  const L = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
  const [nx, ny] = [-(tip[1] - base[1]) / L, (tip[0] - base[0]) / L];
  const ks = spine([base, [base[0] + (tip[0] - base[0]) * 0.35 + nx * bow, base[1] + (tip[1] - base[1]) * 0.35 + ny * bow], [base[0] + (tip[0] - base[0]) * 0.7 + nx * bow * 0.9, base[1] + (tip[1] - base[1]) * 0.7 + ny * bow * 0.9], tip], 40);
  const wide = (u: number): number => w * Math.sin(Math.PI * Math.min(1, u ** 0.78)) ** 0.86 * (1 - 0.22 * u) + 0.2;
  const off = (k: Knot, v: number): Pt => [k.p[0] + k.n[0] * v, k.p[1] + k.n[1] * v];
  const ripple = (k: Knot, s: number): number => wide(k.u) * (1 + 0.035 * Math.sin(k.u * 34 + s));
  const half = (s: 1 | -1): Pt[] => ks.map((k) => off(k, s * ripple(k, s)));
  const all = trace([...half(1), ...half(-1).reverse()]);
  const plane = (s: 1 | -1): string => trace([...half(s), ...ks.map((k) => k.p).reverse()]);
  let [veins, ridges] = ['', ''];
  const n = o.veins ?? 9;
  for (let i = 1; i < n; i++) {
    const u = 0.06 + (0.82 * i) / n;
    const a = ks[Math.round(u * 39)]!;
    const b = ks[Math.min(39, Math.round((u + 0.15) * 39))]!;
    for (const s of [1, -1] as const) {
      const e = off(b, s * wide(b.u) * 0.93);
      const c = off(ks[Math.round((u + 0.05) * 39)]!, s * wide(u) * 0.55);
      veins += `M${f(a.p[0])} ${f(a.p[1])}Q${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])}`;
      const m = ks[Math.min(39, Math.round((u + 0.04) * 39))]!;
      ridges += `M${f(m.p[0])} ${f(m.p[1])}Q${f(c[0] + m.t[0] * 1.6)} ${f(c[1] + m.t[1] * 1.6)} ${f(e[0] + m.t[0])} ${f(e[1] + m.t[1])}`;
    }
  }
  const sunny = ks.filter((k) => k.u > 0.1).map((k) => off(k, o.side * ripple(k, o.side) * 0.97));
  return {
    defs: `<clipPath id="${id}"><path d="${all}"/></clipPath>` + linear(`${id}-g`, off(ks[20]!, o.side * w), off(ks[20]!, -o.side * w), [[0, o.lit], [0.5, mix(o.lit, o.dark, 0.6)], [1, o.dark]]),
    body:
      el(all, `fill="url(#${id}-g)"`) + `<g clip-path="url(#${id})">` + el(plane(-o.side as 1 | -1), `fill="${o.dark}" fill-opacity=".45"`) +
      el(veins, `fill="none" stroke="${o.dark}" stroke-width=".9" stroke-opacity=".8"`) + el(ridges, `fill="none" stroke="${o.vein}" stroke-width=".4" stroke-opacity=".5"`) +
      el(trace(sunny, false), `fill="none" stroke="${o.rim}" stroke-width="${f(w * 0.3)}" stroke-opacity="${o.glow ?? 0.35}" filter="url(#${P}-b1)"`) + '</g>' +
      el(ribbon(ks.slice(0, 38), (u) => (0.3 + w * 0.045) * (1 - u) + 0.12), `fill="${o.dark}"`) + el(ribbon(ks.slice(0, 38), (u) => (0.14 + w * 0.018) * (1 - u) + 0.05, o.side * 0.9), `fill="${o.vein}" fill-opacity=".8"`) +
      el(ribbon(spine(sunny.filter((_, i) => i % 3 === 0), 40), (u) => 0.42 * Math.sin(Math.PI * clamp(u, 0.03, 0.97)) ** 0.7), `fill="${o.rim}" fill-opacity=".85"`),
  };
}

function draw() {
  const r = rng(303);
  const zones = calm(P, '#010f0d', 0.94, false, 'vm');
  const corner = radial(`${P}-canto`, [266, 364], 102, [[0, '#010a09', 0.96], [0.62, '#04090e', 0.84], [0.82, '#240a1e', 0.56], [1, '#5a1830', 0]]);
  const dust = film(`${P}-grao`, 33, 0.1);
  let defs0 = '';

  // ---- o corpo: cabeça, pescoço, peito cheio e a garupa que afina até a cauda, num relevo só
  const AXIS: [number, number, number, number][] = [[139, 187, 0, 14], [146, 199, 1, 17.6], [157, 213, 2, 19.4], [172, 228, 1, 17.8], [188, 242, 0, 12.4], [203, 254.6, -1, 6.4]];
  const body = bulk([mass([137.4, 180, 0], [16.4, 14.6, 14], 14), limb([[128, 183, 3, 9], [121.4, 186, 3, 5]]), limb(AXIS)], { join: 9, fold: 8, creases: [{ line: [[121, 186.4], [127, 188], [133, 188.6]], width: 1.3, depth: 1.8 }] });
  const box: Box = [112, 160, 214, 266];
  const skin = contour(body, box, 0.3);
  const light = lighting(body, [
    { at: [150, 352, 40], color: [13, 4.4, 2.2], reach: 62, wrap: 0.1, shadow: 0.3 },
    { at: [80, 208, 40], color: [5.4, 2.9, 1.2], reach: 32, wrap: 0.1, shadow: 0.3 },
    { dir: [-0.42, -0.74, 0.62], color: [1, 1.24, 1.16], wrap: 0.12, shadow: 0.6 },
    { dir: [0.86, -0.36, 0.06], color: [0.7, 1.5, 1.5], wrap: 0, rim: 4, tight: 1.4, shadow: 0 },
  ], [0.09, 0.14, 0.15]);
  /** O eixo do corpo: o quanto o ponto está para o lado do ventre, de -1 (dorso) a 1, e a posição ao longo dele. */
  const mid = spine(AXIS.map(([x, y]): Pt => [x, y]), 60);
  const girth = ramp(AXIS.map(([, , , w], i): [number, number] => [i / (AXIS.length - 1), w]));
  const place = (x: number, y: number): { v: number; u: number } => {
    let [d, b] = [1e9, mid[0]!];
    for (const k of mid) { const q = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2; if (q < d) [d, b] = [q, k]; }
    return { v: ((x - b.p[0]) * b.n[0] + (y - b.p[1]) * b.n[1]) / girth(b.u), u: b.u };
  };
  const GORGET: Pt[] = [[118, 187], [123, 187.4], [130, 188.4], [137, 189], [144.6, 190.6], [150.4, 196], [149, 203.4], [143, 209], [135, 209.4], [127, 205], [121.6, 198], [118.4, 191]];
  const flow = hug(comb([[[120, 184], [134, 170], [152, 178], [170, 198], [188, 220], [206, 250]], [[121, 186], [138, 184], [156, 200], [176, 224], [205, 254]], [[121, 189], [128, 204], [142, 226], [166, 246], [202, 257]], [[121, 187.6], [136, 195], [150, 206], [172, 232]]]), body, 4);
  const EMERALD = [linearOf('#0a4a5a'), linearOf('#0e9c74'), linearOf('#3ee08a'), linearOf('#a8f27a')] as const;
  const RUBY = [linearOf('#5a0834'), linearOf('#e01a5e'), linearOf('#ff5a86'), linearOf('#ffa07c')] as const;
  const PEARL = [linearOf('#7c94a0'), linearOf('#cfdcda'), linearOf('#f4faf4'), linearOf('#ffffff')] as const;
  const KEY: Vec = [-0.36, -0.5, 0.79];
  /** A cor da pena: o matiz muda com o ângulo (do azul-petróleo, de lado, ao dourado, de frente para a luz), e a luz da cena por cima. */
  const hue = (ramp4: readonly [Vec, Vec, Vec, Vec], x: number, y: number): Vec => {
    const n = body.normal(x, y);
    const a = clamp(n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]);
    const t = clamp((a - 0.3) / 0.7) ** 1.7 * 3 - 0.001;
    const i = Math.max(0, Math.floor(t));
    return blend(ramp4[i]!, ramp4[i + 1]!, t - i);
  };
  const white = (x: number, y: number): number => { const { v, u } = place(x, y); return clamp((v - (0.12 + 0.36 * Math.abs(u - 0.4)) + 0.1 * Math.sin(x * 0.7 + y * 0.4)) * 4.5) * clamp((u - 0.06) * 9 + 0.2); };
  const lit = (t: Vec, x: number, y: number, dir: number, k: number, gl = 1): string => {
    const at = light(x, y, dir);
    return hexOf([0, 1, 2].map((c) => t[c]! * at.diffuse[c]! * k + at.gloss[c]! * 0.12 * k * gl) as unknown as Vec);
  };
  const coat = plumage({
    seed: 41, box, comb: flow,
    where: (x, y) => body.edge(x, y) < -0.5 && !within(GORGET, x, y),
    size: (x, y) => { const { u } = place(x, y); return x < 134 && y < 194 ? 2.3 + 0.7 * clamp((x - 120) / 20) : 3 + 1.9 * clamp(u * 1.5) - 1 * clamp((u - 0.8) * 5); },
    paint: (x, y, dir, k) => lit(blend(hue(EMERALD, x, y), hue(PEARL, x, y), white(x, y)), x, y, dir, k),
  });
  const base = dots({
    box, step: 1.5, tones: 5, haze: `${P}-seda`,
    at: (x, y) => {
      if (body.edge(x, y) > 0.8) return undefined;
      const t = within(GORGET, x, y) ? hue(RUBY, x, y) : blend(hue(EMERALD, x, y), hue(PEARL, x, y), white(x, y));
      const d = light(x, y, 0).diffuse;
      return [t[0] * d[0] * 0.62, t[1] * d[1] * 0.62, t[2] * d[2] * 0.62];
    },
  });
  // O ventre: plumas brancas e soltas, que sobem um pouco por cima do verde.
  const down = fur({
    seed: 45, box, body, comb: flow, light, haze: `${P}-seda`,
    where: (x, y) => body.edge(x, y) < -0.2 && white(x, y) > 0.3 && !within(GORGET, x, y),
    tint: (x, y) => blend(hue(EMERALD, x, y), hue(PEARL, x, y), 0.25 + white(x, y)).map((v) => v * 1.45) as unknown as Vec,
    length: () => 6.4, gap: 1.75, slim: 1 / 7, strands: 4, wild: 0.16, lift: 0.1, vary: 0.13, deep: 0.62,
  });
  const throat = plumage({ seed: 43, box: [114, 182, 154, 212], comb: flow, where: (x, y) => within(GORGET, x, y), size: (x) => 2.5 + 1.2 * clamp((x - 120) / 28), paint: (x, y, dir, k) => lit(hue(RUBY, x, y), x, y, dir, k * 1.1) });

  // ---- a cabeça: o bico de duas peças que nasce da face, a órbita e a mancha branca atrás do olho
  const bill = spine([[125, 183.4], [108, 189.6], [90, 199], [69, 212]], 40);
  const thick = ramp([[0, 3.5], [0.14, 2.5], [0.5, 1.6], [0.9, 0.85], [1, 0.25]]);
  const billD = ribbon(bill, thick);
  const beak =
    el(billD, `fill="#080507" transform="translate(0 1.4)" fill-opacity=".5" filter="url(#${P}-b1)"`) + el(billD, `fill="url(#${P}-bico)"`) +
    el(ribbon(bill, (u) => thick(u) * 0.3, 0.55), 'fill="#c8b4b0" fill-opacity=".55"') + el(ribbon(bill, () => 0.16, -0.12), 'fill="#000"') +
    el(ribbon(bill.slice(6), (u) => thick(u) * 0.2, -0.78), 'fill="#ff9a62" fill-opacity=".85"');
  const eyeAt: Pt = [130.6, 178.6];
  const lids = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return `<circle cx="${f(eyeAt[0] + Math.cos(a) * 4.2)}" cy="${f(eyeAt[1] + Math.sin(a) * 3.8)}" r=".5" fill="${a > 3.3 && a < 6 ? '#bff4d8' : '#4d7a72'}"/>`; }).join('');
  const face =
    // A faixa escura do bico ao olho.
    el('M121 183.4C124 180.4 126.6 179 128.6 178.4C130 181 131.6 183 134.6 183.4C130 185.6 125 186 121.4 185.8Z', `fill="#04100f" fill-opacity=".72" filter="url(#${P}-b05)"`) +
    `<ellipse cx="${eyeAt[0]}" cy="${eyeAt[1]}" rx="4.6" ry="4.2" fill="#031210" fill-opacity=".85" filter="url(#${P}-b05)"/>${lids}` +
    `<ellipse cx="${eyeAt[0]}" cy="${eyeAt[1]}" rx="3.4" ry="3.2" fill="url(#${P}-olho)"/>` +
    el('M126.4 177.4C128 174.6 132.6 174 135 177C132.4 175.8 129 175.9 126.4 177.4Z', 'fill="#03100e"') +
    `<ellipse cx="129.2" cy="177.2" rx="1.15" ry=".95" fill="#fff"/><circle cx="132.3" cy="180" r=".45" fill="#fff" fill-opacity=".7"/>` +
    el('M137 177.6C139.4 176.2 142 177 143.4 179.2C141 179.8 138.6 179.4 137 177.6Z', 'fill="#e9fbf2"');

  // ---- as asas: dez primárias compridas em foice, as secundárias curtas, e as coberteiras verdes que somem no ombro
  const makeWing = (id: string, shoulder: Pt, hand: Pt, from: number, to: number, len: number, back: boolean): string => {
    const q = rng(id.length * 31 + (back ? 5 : 9));
    const ghost = (deg: number): { d: string; b: string } => {
      let [d, b] = ['', ''];
      const n = 15;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const prim = clamp((t - 0.28) / 0.72);
        const base: Pt = [shoulder[0] + (hand[0] - shoulder[0]) * t, shoulder[1] + (hand[1] - shoulder[1]) * t];
        const a = from + (to - from) * t ** 0.86 + deg + between(q, -0.6, 0.6);
        const l = len * (0.34 + 0.66 * (1 - (1 - prim) ** 1.5) + (t < 0.28 ? t * 0.1 : 0));
        const tip = spanTo(base, a, l);
        const warm = clamp(1 - t) * 0.62 + 0.3;
        const p = plume(`${id}${i}${deg ? 'g' : ''}`, base, tip, {
          root: back ? '#1b4a46' : '#1d7a62', mid: mix(back ? '#4f8a80' : '#86c4b2', '#f0a488', warm * 0.5), end: mix(back ? '#8dbcb0' : '#eafff6', '#ffcfa6', warm),
          shaft: back ? '#8fbcb0' : '#d8f0e6', edge: mix(back ? '#a8cfc4' : '#e8fff6', '#ffc498', warm), barb: { color: back ? '#123a38' : '#1d5a56', opacity: 0.26, gap: 1.5 },
        }, { seed: 300 + i + (back ? 50 : 0), w: 6.4 - prim * 0.6, sharp: 0.4 + prim * 0.25, narrow: back ? 0.55 : -0.55, bend: back ? 3 : -3.4 - prim * 1.4, splits: i % 6 === 3 ? 1 : 0, filter: `${P}-pena`, from: 0.2 });
        d += p.defs;
        b += p.body;
      }
      return { d, b };
    };
    const main = ghost(0);
    defs0 += main.d;
    return main.b;
  };
  const near = makeWing(`${P}-a`, [177, 212], [171, 193], -44, -72, 116, false);
  const far = makeWing(`${P}-z`, [166, 199], [158, 191], -84, -109, 96, true);
  // As coberteiras da asa da frente, em três fileiras, na mesma luz do dorso.
  let coverts = '';
  const wingBone = spine([[178, 214], [175, 203], [171, 193], [170, 184]], 30);
  ([[10, 40, 3.5, 0], [9, 25, 3, 1], [8, 14, 2.7, 2]] as const).forEach(([n, len, w, row]) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const base = wingBone[Math.round(t * 29)]!.p;
      const a = -36 - 37 * t ** 0.86 + between(r, -2, 2);
      const tip = spanTo(base, a, len * (0.7 + 0.42 * t));
      const deep = 0.25 + row * 0.22;
      const p = plume(`${P}-c${row}${i}`, base, tip, { root: mix('#06403c', '#0f8a68', deep), mid: mix('#0e7a62', '#2ed08a', deep), end: mix('#86c8ae', '#a8f09a', deep), shaft: '#c8ffe0', edge: '#c8ffd8', barb: { color: '#043a34', opacity: 0.4, gap: 1.5 } }, { seed: 400 + row * 20 + i, w, sharp: 0.12, narrow: -0.8, bend: -1.6, splits: 0, filter: `${P}-pena`, from: 0.4 });
      defs0 += p.defs;
      coverts += p.body;
    }
  });
  // O ombro: penas miúdas que cobrem a raiz das coberteiras.
  const joint = bulk([limb([[176.4, 217, 12, 1.8], [175.4, 209, 15, 4.6], [172.4, 198, 14, 4.6], [170.6, 189, 12, 2.8]])], { join: 4 });
  const jointLight = lighting(joint, [{ dir: [-0.42, -0.74, 0.62], color: [1.3, 1.6, 1.4], wrap: 0.2, shadow: 0 }, { at: [156, 352, 36], color: [6, 2.2, 1.1], reach: 60, wrap: 0.1, shadow: 0 }], [0.13, 0.2, 0.2]);
  const shoulder = plumage({
    seed: 48, box: [160, 180, 188, 226], where: (x, y) => joint.edge(x, y) < -0.4, comb: (x, y) => ({ dir: (-46 - (214 - y) * 0.7) * (Math.PI / 180), s: x - y * 0.4 }), size: () => 3.6,
    paint: (x, y, dir, k) => {
      const at = jointLight(x, y, dir).diffuse;
      const t = blend(EMERALD[1], EMERALD[2], (joint.normal(x, y)[2] - 0.5) * 0.9); return hexOf([t[0] * at[0] * k, t[1] * at[1] * k, t[2] * at[2] * k].map((v) => v * 0.82) as unknown as Vec);
    },
  });

  // ---- a cauda: oito retrizes em leque, as de fora com a ponta branca, e as coberteiras por cima da raiz
  let tail = '';
  const RECT = [100, 34, 90, 44, 80, 54, 71, 62];
  RECT.forEach((a, i) => {
    const base: Pt = [200 + Math.cos((a * Math.PI) / 180) * 3, 250 + Math.sin((a * Math.PI) / 180) * 3];
    const tip = spanTo(base, a, 45 - i * 0.9);
    const p = plume(`${P}-r${i}`, base, tip, { root: '#06302c', mid: mix('#0c6a56', '#2a3a6a', i % 2 ? 0.2 : 0.5), end: i < 4 ? '#ffd8c0' : '#d08a70', shaft: '#9fe0c0', edge: '#ffc090', barb: { color: '#021a18', opacity: 0.4, gap: 1.6 } }, { seed: 500 + i, w: 6.2, sharp: 0.24, narrow: a > 67 ? 0.7 : -0.7, bend: a > 67 ? -3 : 3, splits: i % 3 === 0 ? 1 : 0, filter: `${P}-pena`, from: 0.3 });
    defs0 += p.defs;
    tail += p.body;
  });

  // ---- a flor: o tubo que engrossa até a boca, cinco lóbulos virados para fora e o fundo aceso
  const rimAt = (t: number, k = 1): Pt => [RIM[0] + PR[0] * 19 * Math.cos(t) * k + AX[0] * 8.4 * Math.sin(t) * k, RIM[1] + PR[1] * 19 * Math.cos(t) * k + AX[1] * 8.4 * Math.sin(t) * k];
  const bell = bulk([limb([[45, 279, 0, 4.2], [48.6, 262, 0, 5.2], [54, 244, 0, 7], [61, 229, 0, 10.4], [68.4, 218, 0, 14.4], [75, 211, 0, 18]])], { join: 4, fold: 5 });
  const bellLight = lighting(bell, [{ at: [120, 330, 60], color: [6, 2.6, 1.6], reach: 70, wrap: 0.2, shadow: 0 }, { dir: [-0.7, -0.45, 0.55], color: [0.8, 0.9, 1], wrap: 0.2, shadow: 0 }], [0.2, 0.15, 0.19]);
  const lip = Array.from({ length: 40 }, (_, i) => rimAt((i / 40) * Math.PI * 2, 1.02));
  const mouthSide = (x: number, y: number): number => (x - RIM[0]) * AX[0] + (y - RIM[1]) * AX[1];
  const tubeAxis = spine([[45, 279], [48.6, 262], [54, 244], [61, 229], [68.4, 218], [75, 211]], 60);
  const CORAL = [linearOf('#a81c42'), linearOf('#ff6a50'), linearOf('#ffb074')] as const;
  const tube = dots({
    box: [36, 196, 96, 286], step: 1.15, tones: 5, haze: `${P}-seda`,
    at: (x, y) => {
      if (bell.edge(x, y) > 0.6 || (mouthSide(x, y) > -1 && !within(lip, x, y))) return undefined;
      let [d, k] = [1e9, tubeAxis[0]!];
      for (const n of tubeAxis) { const q = (n.p[0] - x) ** 2 + (n.p[1] - y) ** 2; if (q < d) [d, k] = [q, n]; }
      const across = ((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) / (4.4 + 12 * k.u ** 2.2);
      const at = bellLight(x, y, 0).diffuse;
      // As nervuras do tubo, e a luz de dentro que atravessa a seda perto da boca.
      const rib = 0.8 + 0.2 * Math.cos(across * 10.5);
      const t = blend(CORAL[0], CORAL[1], 0.18 + k.u * 0.9);
      const glow = clamp((k.u - 0.52) / 0.48) ** 1.6 * (0.7 + 0.3 * Math.cos(across * 10.5));
      return [t[0] * at[0] * rib + 1.05 * glow, t[1] * at[1] * rib + 0.36 * glow, t[2] * at[2] * rib + 0.12 * glow];
    },
  });
  defs0 += `<clipPath id="${P}-tubo"><path d="${contour(bell, [36, 190, 100, 290], -0.3, 1)}"/></clipPath>`;
  /** Um lóbulo: nasce da beira da boca e se vira para trás, com a beira ondulada, a dobra do meio e os fios. */
  const lobe = (i: number, a: number, out: number, wide: number, back: number): string => {
    const id = `${P}-l${i}`;
    const c = rimAt(a, 0.5);
    const [e, g] = [rimAt(a, out), rimAt(a + 0.02, out)];
    void g;
    const [dx, dy] = [e[0] - c[0] - AX[0] * back, e[1] - c[1] - AX[1] * back];
    const L = Math.hypot(dx, dy);
    const [ux, uy] = [dx / L, dy / L];
    const at = (u: number, v: number): Pt => [c[0] + ux * L * u - uy * wide * v, c[1] + uy * L * u + ux * wide * v];
    const outline: Pt[] = [];
    for (let j = 0; j <= 30; j++) {
      const t = j / 30;
      const v = Math.cos(Math.PI * t);
      const u = 0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.72;
      const wave = 1 + 0.04 * Math.sin(j * 1.45 + i * 2);
      outline.push([u * wave, v * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 0.62)) ** 1.2) * wave]);
    }
    const ring = outline.map(([u, v]) => at(u, v));
    const d = `${smooth([at(0, 0.34), ...ring, at(0, -0.34)])}Z`;
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath>` + linear(`${id}-g`, c, at(1, 0), [[0, '#ffe0a0'], [0.26, '#ff9a6a'], [0.62, '#ff5a52'], [1, '#d8304e']]);
    let threads = '';
    for (const v of [-0.66, -0.4, -0.16, 0.16, 0.4, 0.66]) { const [p, m, q] = [at(0, v * 0.5), at(0.5, v * 1.05), at(0.94 - Math.abs(v) * 0.24, v * 1.1)]; threads += `M${f(p[0])} ${f(p[1])}Q${f(m[0])} ${f(m[1])} ${f(q[0])} ${f(q[1])}`; }
    const [m0, m1] = [at(0, 0), at(0.92, 0)];
    const edge = smooth(ring);
    return (
      el(d, `fill="#3a0618" fill-opacity=".6" transform="translate(-.6 1.4)" filter="url(#${P}-b1)"`) + el(d, `fill="url(#${id}-g)" filter="url(#${P}-petala)"`) + `<g clip-path="url(#${id})">` +
      el(threads, 'fill="none" stroke="#b81c40" stroke-width=".4" stroke-opacity=".55"') + el(`M${f(m0[0])} ${f(m0[1])}L${f(m1[0])} ${f(m1[1])}`, `fill="none" stroke="#a81438" stroke-width="1.6" stroke-opacity=".4" filter="url(#${P}-b05)"`) +
      el(edge, 'fill="none" stroke="#ffd2b0" stroke-width="1.1" stroke-opacity=".85"') + '</g>'
    );
  };
  // De trás para a frente: os três de cima e de longe, depois os dois que caem para quem olha.
  const lobes = lobe(1, 1.95, 2.2, 12, 1) + lobe(2, 0.9, 2.2, 12, 1) + lobe(0, 3.05, 1.8, 13, 2) + lobe(4, -0.1, 1.8, 13, 2) + lobe(3, 4.6, 2.5, 14, 3);
  const mouthD = trace(Array.from({ length: 40 }, (_, i) => rimAt((i / 40) * Math.PI * 2, 0.86 + 0.03 * Math.sin(i * 0.94))));
  let filaments = '';
  for (const [i, a] of [2.5, 1.9, 1.35, 0.8].entries()) {
    const [p, q] = [rimAt(a, 0.12), rimAt(a, 0.66)];
    const e: Pt = [q[0] + AX[0] * (6 + i), q[1] + AX[1] * (6 + i)];
    filaments += el(ribbon(spine([[p[0] - AX[0] * 4, p[1] - AX[1] * 4], [(p[0] + e[0]) / 2 + PR[0] * -2, (p[1] + e[1]) / 2 + PR[1] * -2], e], 12), () => 0.42), 'fill="#fff0b8"') + `<ellipse cx="${f(e[0])}" cy="${f(e[1])}" rx="1.9" ry="1.05" transform="rotate(${20 + i * 24} ${f(e[0])} ${f(e[1])})" fill="#ffc840" stroke="#a85a10" stroke-width=".3"/>`;
  }
  const calyx = [-1, 0, 1].map((s) => { const b: Pt = [44.6, 283]; const t: Pt = [48 + s * 5.4, 266 - Math.abs(s) * -2]; return el(ribbon(spine([b, [45.4 + s * 5, 275], t], 16), (u) => 2.7 * Math.sin(Math.PI * clamp(u * 0.86 + 0.14, 0, 0.99))), `fill="${s === 0 ? '#3f6a3c' : '#28502f'}" filter="url(#${P}-talo)"`); }).join('');
  const stem = spine([[44.6, 281], [41, 308], [31, 348], [17, 396], [8, 440]], 60);
  const stalk = el(ribbon(stem, (u) => 2 + u * 1), `fill="#2c5a3a" filter="url(#${P}-talo)"`) + el(ribbon(stem.slice(2), () => 0.45, -1.4), 'fill="#ff9a70" fill-opacity=".7"');

  // ---- folhas: as do ramo, as de trás em contraluz e as grandes dos cantos
  const leaves: { defs: string; body: string }[] = [];
  const leaf = (base: Pt, tip: Pt, w: number, bow: number, o: Parameters<typeof blade>[5]): string => { const l = blade(`${P}-f${leaves.length}`, base, tip, w, bow, o); leaves.push(l); return l.body; };
  const branch =
    leaf([25, 368], [-14, 326], 12, -6, { dark: '#04211c', lit: '#0d4a3a', vein: '#3f9a76', rim: '#ff9a78', side: 1, glow: 0.3 }) +
    leaf([36, 332], [84, 298], 11.5, -8, { dark: '#06302a', lit: '#1a6a4c', vein: '#7ad0a0', rim: '#ffb088', side: 1, glow: 0.55 });
  const backlit =
    leaf([112, 436], [42, 326], 21, 10, { dark: '#3a1430', lit: '#5a1f3c', vein: '#b0506a', rim: '#ff9a7a', side: -1, glow: 0.5 }) +
    leaf([116, 440], [166, 354], 15, -8, { dark: '#2a0f26', lit: '#4a1a34', vein: '#a04a60', rim: '#ffb078', side: -1, glow: 0.7 }) +
    leaf([322, 400], [246, 277], 25, -8, { dark: '#0c1216', lit: '#1a1a22', vein: '#4a3444', rim: '#e08068', side: -1, glow: 0.22 }) +
    leaf([334, 372], [284, 268], 18, 6, { dark: '#0a1114', lit: '#16181f', vein: '#4a3444', rim: '#d07864', side: -1, glow: 0.2 }) +
    leaf([286, 432], [204, 283], 27, -10, { dark: '#0c1014', lit: '#1a141e', vein: '#4a2c3c', rim: '#ff9a78', side: -1, glow: 0.3 }) +
    leaf([252, 452], [178, 312], 22, 10, { dark: '#120a16', lit: '#221020', vein: '#5a2c40', rim: '#ff9a70', side: -1, glow: 0.4 });
  const frontal =
    leaf([318, 408], [236, 300], 25, -12, { dark: '#010a09', lit: '#08281f', vein: '#2c6a50', rim: '#c87a5c', side: -1, glow: 0.22, veins: 12 }) +
    leaf([306, 440], [190, 326], 33, 12, { dark: '#020f0d', lit: '#0b3227', vein: '#347a5c', rim: '#ff9a70', side: -1, glow: 0.3, veins: 13 }) +
    leaf([-14, 446], [72, 372], 25, -10, { dark: '#020f0d', lit: '#0c362a', vein: '#3a8464', rim: '#ff9a78', side: 1, glow: 0.3, veins: 11 });

  // ---- o céu: faixas de nuvem fina acesas por baixo
  let streaks = '';
  let glows = '';
  const s0 = rng(3037);
  for (let i = 0; i < 15; i++) {
    const y = between(s0, 236, 346);
    const x = between(s0, -20, 280);
    const len = between(s0, 50, 130);
    const th = between(s0, 1.4, 4.2);
    const k = spine([[x, y], [x + len * 0.4, y + between(s0, -3, 3)], [x + len, y + between(s0, -4, 4)]], 24);
    const w = (u: number): number => th * Math.sin(Math.PI * u) ** 0.7 * (0.75 + 0.25 * Math.sin(u * 19 + i));
    streaks += ribbon(k, w);
    glows += ribbon(k.map((n) => ({ ...n, p: [n.p[0], n.p[1] + th * 0.7] as Pt })), (u) => w(u) * 0.4);
  }

  const defs = `
${blurs(P)}
${zones.defs}${corner}${dust.defs}${defs0}${leaves.map((l) => l.defs).join('')}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#011a16"/><stop offset=".33" stop-color="#063a34"/><stop offset=".52" stop-color="#2c4a52"/><stop offset=".67" stop-color="#94485e"/><stop offset=".82" stop-color="#ff806a"/><stop offset="1" stop-color="#5a1c30"/></linearGradient>
<radialGradient id="${P}-sol-luz" gradientUnits="userSpaceOnUse" cx="${SUN[0]}" cy="${SUN[1]}" r="220"><stop offset="0" stop-color="#fff4d8"/><stop offset=".12" stop-color="#ffc890" stop-opacity=".9"/><stop offset=".35" stop-color="#ff7a7a" stop-opacity=".42"/><stop offset=".7" stop-color="#ff5a8a" stop-opacity=".1"/><stop offset="1" stop-color="#ff5a8a" stop-opacity="0"/></radialGradient>
${radial(`${P}-sol`, [SUN[0], SUN[1]], 27, [[0, '#fffef4'], [0.7, '#fff2c8'], [1, '#ffd890']])}
${linear(`${P}-bico`, [124, 182], [70, 212], [[0, '#2c2226'], [0.5, '#171013'], [0.86, '#3a1c16'], [1, '#d8743c']])}
<radialGradient id="${P}-olho" cx=".4" cy=".34" r=".72"><stop offset="0" stop-color="#4a3428"/><stop offset=".55" stop-color="#160e0c"/><stop offset="1" stop-color="#020202"/></radialGradient>
${radial(`${P}-boca`, [RIM[0] - AX[0] * 3, RIM[1] - AX[1] * 3], 19, [[0, '#fffef0'], [0.28, '#fff0a8'], [0.58, '#ffb04e'], [0.86, '#f0583c'], [1, '#c02a42']])}
${relief(`${P}-pena`, { soft: 1.2, height: 2.2, from: 236, elevation: 54, light: '#f4fffa', diffuse: 0.8, ambient: 0.42, spec: 0.1, shine: 12 })}
${relief(`${P}-petala`, { soft: 2, height: 3.6, from: 230, elevation: 52, light: '#fff2e4', diffuse: 0.86, ambient: 0.4, spec: 0.2, shine: 14, specColor: '#ffe8d0' })}
${relief(`${P}-talo`, { soft: 0.9, height: 2.4, from: 210, elevation: 44, light: '#dff4e4', diffuse: 1.2, ambient: 0.24, spec: 0.25, shine: 12 })}
<filter id="${P}-seda" filterUnits="userSpaceOnUse" x="20" y="150" width="210" height="140" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".55"/></filter>`;

  // ---- fundo
  let bok = '';
  for (let i = 0; i < 32; i++) {
    const [x, y, q, o] = [between(r, 0, 300), between(r, 150, 380), between(r, 2.6, 10), between(r, 0.05, 0.17)];
    if (inCalmZone(x, y) || Math.hypot(x - SUN[0], y - SUN[1]) < 40) continue;
    const c = r() < 0.5 ? '#ffb090' : '#7af0c0';
    bok += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="${c}" fill-opacity="${f(o)}"/>`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-sol-luz)"/>` +
    el(streaks, `fill="#5a3450" fill-opacity=".34" filter="url(#${P}-b2)"`) + el(glows, `fill="#ffc09a" fill-opacity=".5" filter="url(#${P}-b1)"`) +
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="37" fill="#ffdca0" fill-opacity=".7" filter="url(#${P}-b6)"/><circle cx="${SUN[0]}" cy="${SUN[1]}" r="26" fill="url(#${P}-sol)"/>`;
  const fundoMeio = `<g filter="url(#${P}-b2)">${bok}</g><g filter="url(#${P}-b1)">${backlit}</g>` + zones.body + `<rect width="300" height="420" fill="url(#${P}-canto)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o beija-flor e a flor
  const sombra = `<path d="${skin}" fill="#02100e" fill-opacity=".25" transform="translate(-2 4)" filter="url(#${P}-b6)"/>`;
  const flower = stalk + branch + `<g clip-path="url(#${P}-tubo)">${tube}${el(ribbon(spine([[44, 270], [48, 248], [54.5, 231], [62, 217]], 30), (u) => 0.5 + 1.5 * Math.sin(Math.PI * u)), `fill="#ffd9b8" fill-opacity=".5" filter="url(#${P}-b1)"`)}</g>` + calyx + lobes + el(mouthD, `fill="url(#${P}-boca)"`) + el(mouthD, `fill="none" stroke="#fff0c0" stroke-width=".8" stroke-opacity=".6"`) + filaments;
  const corpo =
    flower + `<g opacity=".82">${far}</g>` + tail + beak + `<g clip-path="url(#${P}-pele)">${base}</g>` + coat + down + throat +
    // A asa pousa no dorso: a sombra dela, as penas e o ombro.
    `<g clip-path="url(#${P}-pele)"><ellipse cx="176" cy="209" rx="12" ry="17" transform="rotate(-24 176 209)" fill="#021412" fill-opacity=".6" filter="url(#${P}-b3)"/></g>` +
    `<g opacity=".93">${near}</g>` + coverts + shoulder;
  const luz =
    `<circle cx="${f(RIM[0] - 3)}" cy="${f(RIM[1] + 2)}" r="11" fill="#fff4c0" fill-opacity=".8" filter="url(#${P}-b3)"/><circle cx="${RIM[0]}" cy="${RIM[1]}" r="26" fill="#ffc070" fill-opacity=".3" filter="url(#${P}-b6)"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, face) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: pólen dourado em volta da flor, poeira de luz
  const efeitos =
    `<g fill="#fff0c0" filter="url(#${P}-b05)">${motes(3031, 26, RIM[0] + 4, RIM[1] - 6, 30, 30, 0.4, 1.2)}</g><g fill="#ffe0d0">${motes(3032, 34, 150, 260, 130, 110, 0.3, 0.9)}</g>` + dust.body;

  return { defs: defs + `<clipPath id="${P}-pele"><path d="${skin}"/></clipPath>`, fundo, figura, primeiroPlano: frontal, efeitos };
}

export const beijaFlor: CardSpec = {
  deck: 'celestial',
  file: '03-beija-flor',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um beija-flor de perfil, asas erguidas em V, bebendo de uma flor-trombeta coral acesa, diante do sol nascendo num céu verde, rosa e coral.',
  draw,
};
