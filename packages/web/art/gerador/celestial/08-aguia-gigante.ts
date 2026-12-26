/**
 * Celestial 8, a Águia Gigante (faixa 4: recorte de ouro, a moldura de bronze). Retrato de perfil, virada para a esquerda, a cabeça e o
 * pescoço enchendo a carta, encarando o sol baixo do poente. O sol está embaixo e na frente: acende o bico por baixo, a face e a frente do
 * pescoço, e a nuca cai no escuro. A cabeça e o pescoço são um relevo só (`pelo.ts`), vestido de penas em lança que nascem miúdas na cera e
 * crescem até o peito, seguindo a curva; as da nuca se eriçam, inteiras. Família de cor: cobre e bronze.
 */
import { between, blurs, f, group, inCalmZone, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, radial, relief, ribbon, spine } from '../egito/comum.ts';
import { bulk, comb, hexOf, hug, lighting, limb, linearOf, mass, roots, type Comb, type Lamp, type Part, type Vec } from '../pelo.ts';
import { fbm } from '../natureza.ts';

const P = 'c08';
const SUN: Pt = [70, 316];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** As luzes: o sol por baixo e pela frente, o céu aceso do poente e o violeta da noite que chega por trás. */
const LAMPS: Lamp[] = [
  { at: [52, 300, 74], color: [3.5, 2.05, 0.92], reach: 116, wrap: 0.06, gloss: 0.05, shadow: 0.7 },
  { at: [58, 306, -34], color: [16, 10, 3.8], reach: 108, wrap: 0.02, tight: 1.15, rim: 6, shadow: 0, gloss: 0.03, halo: 0.02 },
  { dir: [-0.78, 0.02, 0.62], color: [1.12, 0.68, 0.38], wrap: 0.12, gloss: 0.04, shadow: 0.5 },
  { dir: [0.5, -0.7, 0.5], color: [0.36, 0.24, 0.26], wrap: 0.1, gloss: 0.02, shadow: 0.4 },
  { dir: [-0.3, -0.95, 0.06], color: [0.9, 0.42, 0.3], wrap: 0, tight: 1.2, rim: 4, shadow: 0, gloss: 0.02, halo: 0 },
];
const AMBIENT: Vec = [0.075, 0.034, 0.06];

interface Coat {
  seed: number;
  box: readonly [number, number, number, number];
  where: (x: number, y: number) => boolean;
  comb: Comb;
  /** O comprimento da pena ali. */
  size: (x: number, y: number) => number;
  /** A ponta: 0 é redonda, 1 é lança. */
  sharp: (x: number, y: number) => number;
  /** A cor da pena no tom `k` (1 é o normal). */
  paint: (x: number, y: number, dir: number, k: number) => string;
  gap: number;
  /** Penas avulsas que entram na mesma ordem (a nuca eriçada). */
  extra?: readonly Loose[];
}

interface Loose {
  x: number;
  y: number;
  dir: number;
  L: number;
  sharp: number;
  paint: (k: number) => string;
}

/** Uma pena: uma lança de duas metades, com a sombra que ela faz na de baixo, a haste, a beira acesa e, nas grandes, as barbas. */
function lance(q: () => number, x: number, y: number, dir: number, L: number, sharp: number, paint: (k: number) => string): string {
  const w = L * (0.34 - 0.12 * sharp) * between(q, 0.9, 1.1);
  const bow = L * between(q, -0.07, 0.07);
  const [ux, uy] = [Math.cos(dir), Math.sin(dir)];
  const at = (u: number, v: number): string => {
    const side = w * v + bow * 4 * u * (1 - u);
    return `${f(x + ux * L * u - uy * side)} ${f(y + uy * L * u + ux * side)}`;
  };
  const end = 0.94 - 0.32 * sharp;
  const half = (s: number): string => `C${at(0.06, 1.12 * s)} ${at(end, 1.16 * s)} ${at(1, 0)}`;
  // O lado virado para o sol é o claro.
  const lit = ux * (SUN[1] - y) - uy * (SUN[0] - x) > 0 ? 1 : -1;
  const v = between(q, -0.24, 0.18);
  const root = at(-0.25, 0);
  let out = '';
  if (L > 5) out += `<path d="M${at(-0.1, -0.9)}C${at(0.2, -1.5)} ${at(end + 0.1, -1.4)} ${at(1.12, 0.1)}C${at(end + 0.1, 1.5)} ${at(0.2, 1.5)} ${at(-0.1, 0.9)}Z" fill="${paint(0.16)}" fill-opacity=".8"/>`;
  out += `<path d="M${at(-0.25, -0.62 * lit)}${half(-lit)}L${root}Z" fill="${paint(0.7 + v)}"/><path d="M${at(-0.25, 0.62 * lit)}${half(lit)}L${root}Z" fill="${paint(0.98 + v)}"/>`;
  if (L > 8) {
    let barbs = '';
    const n = Math.round(L / 1.9);
    for (let i = 1; i < n; i++) {
      const u = 0.1 + (0.72 * i) / n;
      const r = Math.sin(Math.PI * clamp(0.2 + 0.72 * u)) * 0.84;
      barbs += `M${at(u + 0.13, -r)}L${at(u, 0)}L${at(u + 0.13, r)}`;
    }
    // O meio da pena é escuro e a margem é clara, como na águia-real.
    out += `<path d="M${at(-0.1, 0)}C${at(0.2, -0.62)} ${at(0.6, -0.5)} ${at(0.84, 0)}C${at(0.6, 0.5)} ${at(0.2, 0.62)} ${at(-0.1, 0)}Z" fill="${paint(0.44)}" fill-opacity=".5"/><path d="${barbs}" fill="none" stroke="${paint(0.36)}" stroke-width=".3" stroke-opacity=".6"/>`;
  }
  if (L > 5) out += `<path d="M${at(0.36, 0.98 * lit)}C${at(0.6, 0.96 * lit)} ${at(0.86, 0.5 * lit)} ${at(1, 0)}" fill="none" stroke="${paint(1.7 + v)}" stroke-width="${f(0.3 + L * 0.02)}" stroke-linecap="round"/><path d="M${at(-0.1, 0)}Q${at(0.4, 0)} ${at(0.9, 0)}" fill="none" stroke="${paint(1.4)}" stroke-width="${f(0.22 + L * 0.011)}"/>`;
  return out;
}

/** A plumagem de um corpo: as penas seguem o pente, e a de quem está mais perto da cabeça cobre a seguinte. */
function plumage(o: Coat): string {
  const q = rng(o.seed + 5);
  const all = roots(o.seed, [...o.box] as [number, number, number, number], (x, y) => o.size(x, y) * o.gap, o.where).map(([x, y]) => {
    const c = o.comb(x, y);
    return { x, y, dir: c.dir + between(q, -0.15, 0.15), s: c.s + between(q, -1.4, 1.4) };
  });
  const one = all.map((p) => ({ s: p.s, body: () => lance(q, p.x, p.y, p.dir, o.size(p.x, p.y) * between(q, 0.84, 1.2), o.sharp(p.x, p.y), (k) => o.paint(p.x, p.y, p.dir, k)) }));
  const loose = (o.extra ?? []).map((p) => ({ s: o.comb(p.x, p.y).s, body: () => lance(q, p.x, p.y, p.dir, p.L, p.sharp, p.paint) }));
  return [...one, ...loose].sort((a, b) => b.s - a.s).map((p) => p.body()).join('');
}

function draw() {
  const r = rng(808);
  const zones = calm(P, '#0b0510', 0.86, false, 'vm');
  const corner = calm(`${P}-r`, '#0a0408', 0.6, false, 'c');
  const dust = film(`${P}-grao`, 18, 0.1);
  const mottle = fbm(88, 3);

  // ---- a cabeça e o pescoço num relevo só: crânio, arcada, face, garganta, a coluna do pescoço e o peito que abre
  const parts: Part[] = [
    mass([172, 163, 0], [40, 35, 36], -10), mass([208, 165, -2], [46, 41, 40], 8),
    mass([160, 160, 10], [27, 24, 26]),
    limb([[134, 146, 27, 4], [150, 141, 33, 5.6], [170, 143, 32, 5.4], [184, 148, 27, 4]]),
    mass([172, 180, 14], [30, 19, 24], 8),
    limb([[206, 176, -6, 46], [208, 214, -10, 53], [204, 262, -12, 63], [198, 320, -14, 78], [194, 380, -16, 90], [190, 440, -18, 102]]),
    limb([[160, 200, 8, 17], [164, 236, 8, 23], [160, 284, 8, 31], [150, 340, 8, 42], [140, 430, 8, 56]]),
  ];
  const body = bulk(parts, {
    join: 12,
    fold: 10,
    creases: [
      { line: [[138, 152], [148, 147.6], [160, 146.6], [172, 149], [182, 154]], width: 3, depth: 8 },
      { line: [[148, 184], [166, 192], [186, 194], [206, 186]], width: 7, depth: 4 },
      { line: [[196, 236], [190, 290], [184, 350], [182, 420]], width: 12, depth: 4 },
    ],
  });
  const light = lighting(body, LAMPS, AMBIENT, body);

  // ---- a cor: cobre na face, ouro na nuca, bronze escuro no peito
  const COPPER = linearOf('#c87c42');
  const GOLD = linearOf('#f2b45c');
  const BRONZE = linearOf('#74402a');
  const PALE = linearOf('#f0cf9c');
  const UMBER = linearOf('#3e1a12');
  const tint = (x: number, y: number): Vec => {
    let c = blend(COPPER, BRONZE, clamp((y - 196) / 120) * 0.95 + mottle(x / 22, y / 22) * 0.3);
    c = blend(c, GOLD, spot(x, y, 236, 172, 42, 52) * 0.8 + spot(x, y, 186, 134, 52, 22) * 0.75);
    c = blend(c, PALE, Math.max(spot(x, y, 144, 160, 9, 11) * 0.75, spot(x, y, 158, 198, 14, 9) * 0.3));
    return blend(c, UMBER, Math.max(spot(x, y, 157, 155, 15, 8) * 0.8, spot(x, y, 182, 158, 18, 5) * 0.5));
  };
  const flow = hug(comb([
    [[134, 145], [156, 132], [188, 124], [222, 128], [244, 150], [258, 188], [270, 244], [282, 322], [294, 424]],
    [[140, 156], [166, 146], [200, 150], [230, 172], [244, 216], [254, 290], [262, 424]],
    [[142, 170], [164, 172], [194, 186], [212, 222], [218, 284], [222, 350], [222, 424]],
    [[146, 184], [162, 198], [178, 230], [184, 286], [180, 350], [174, 424]],
    [[142, 192], [148, 212], [150, 246], [140, 296], [124, 350], [102, 424]],
  ]), body, 10);
  const far = (x: number, y: number): number => Math.hypot(x - 136, (y - 164) * 0.96);
  const size = (x: number, y: number): number => 3 + 25 * clamp((far(x, y) - 16) / 190) ** 1.12;
  const paint = (x: number, y: number, dir: number, k: number): string => {
    const c = tint(x, y);
    const l = light(x, y, dir);
    // O canto do naipe e o pé do pescoço somem no escuro.
    const dim = 1 - 0.72 * clamp((x - 168) / 46) * clamp((y - 262) / 50) - 0.2 * clamp((y - 330) / 80);
    const g = 0.9 * dim * (1 + 0.62 * clamp((226 - y) / 50));
    // A beira da frente, colada no sol, acende de ouro.
    const edge = clamp(1 + body.edge(x, y) / 11) ** 1.5 * clamp(-body.normal(x, y)[0] * 1.7 - 0.3) * clamp((y - 176) / 40) * Math.exp(-(((y - 290) / 120) ** 2)) * k * k;
    // O alto do crânio pega o resto de claridade do céu.
    const crown = clamp(1 + body.edge(x, y) / 9) ** 1.4 * clamp(-body.normal(x, y)[1] * 1.6 - 0.4) * clamp((236 - x) / 30) * k * k * 0.8;
    return hexOf([0, 1, 2].map((i) => (c[i]! * l.diffuse[i]! * k + l.gloss[i]! * Math.max(0, k - 0.6)) * g + [1.5, 0.78, 0.2][i]! * edge + [1.05, 0.5, 0.2][i]! * crown) as unknown as Vec);
  };
  const EYE: Pt = [156, 155];
  const inFace = (x: number, y: number): boolean => Math.hypot((x - EYE[0]) / 9.4, (y - EYE[1]) / 7.4) > 1 && Math.hypot((x - 143) / 9.6, (y - 183) / 4.4) > 1 && (y > 180 || x > 138 - 4 * ((y - 160) / 18) ** 2);
  // ---- a nuca eriçada: penas inteiras, em duas camadas, que se levantam do pescoço
  const s = rng(811);
  const extra: Loose[] = [];
  let ruffBack = '';
  const rings = [{ n: 17, out: -3, len: 36, lift: -0.62, k: 0.62 }, { n: 20, out: -8, len: 34, lift: -0.44, k: 0.9 }, { n: 20, out: -13, len: 32, lift: -0.28, k: 1.12 }, { n: 20, out: -23, len: 25, lift: -0.13, k: 1.1 }];
  for (const [j, ring] of rings.entries()) {
    for (let i = ring.n - 1; i >= 0; i--) {
      const t = clamp((i + between(s, -0.4, 0.4)) / (ring.n - 1));
      const y = 134 + t * 142 - j * 2;
      let x = 200;
      while (x < 299 && body.edge(x, y) < -4) x += 1;
      const [bx, by] = [x + ring.out - 6, y];
      const dir = flow(bx - 6, by).dir + ring.lift * (1 - 0.55 * t) * (0.5 + 0.5 * clamp(t * 7)) + between(s, -0.13, 0.13);
      const base = blend(GOLD, BRONZE, 0.12 + t * 0.6);
      const g = ring.k * (0.98 - 0.84 * t ** 0.8) * (1 - 0.3 * clamp((bx - 240) / 40));
      const L = ring.len * between(s, 0.76, 1.18) * (0.72 + 0.28 * clamp(t * 6));
      const ink = (k: number): string => { const v = g * Math.min(k, 1.7); return hexOf([base[0] * v + 0.016, base[1] * v * 0.66 + 0.005, base[2] * v * 0.42 + 0.012]); };
      if (j) extra.push({ x: bx, y: by, dir, L, sharp: 1.35, paint: ink });
      else ruffBack += lance(s, bx, by, dir, L, 1.35, ink);
    }
  }

  const coat = plumage({ seed: 81, box: [80, 108, 300, 430], comb: flow, where: (x, y) => body.edge(x, y) < -1 && inFace(x, y), size, sharp: (x, y) => clamp((far(x, y) - 26) / 66), paint, gap: 0.37, extra });

  // ---- o bico: a boca por dentro, a língua, a peça de baixo, o gancho de cima, a cera e o canto da boca
  const UPPER = 'M140 144.6C130 141 118 140.4 108 144C94 149.4 83.6 161 79.4 177C77 187 76.6 199 79.4 210C83 205 86.4 197.6 91.4 193C97 188 105 186.4 116 185.6C127 184.8 138 183.6 152 181L156 170L150 150Z';
  const LOWER = 'M160 186C143 190.6 126 192.8 112 194.4C104 195.4 98.4 197.4 94.6 200.6C99.6 205.4 108 207 117 206C132 204.4 148 201 162 198Z';
  const CERE = 'M142 145C134 141 126 140 118.6 141C115 148 115.4 157.6 119.6 164.6C124.4 172 132 176.4 142 177.4L156 176L154 148Z';
  const GAPE = 'M118 185.6C129 184 140 181.4 149 178C152.4 177.6 154.2 179.6 153.4 182C151.4 185.2 144 186.2 136 186.8C130 187.2 124 187.4 118 187.2Z';
  const beak =
    el('M156 178C136 183 118 185 104 189.6C102 192 102 195 104 197C116 195 136 194 158 190Z', 'fill="#1c060c"') +
    el('M152 183C134 186.4 118 188.6 105.6 194C104.6 196 106.6 197.4 110 197C124 194.4 140 192.4 153 188.6Z', `fill="#d0564a" filter="url(#${P}-lingua)"`) +
    el(LOWER, `fill="url(#${P}-corno-b)" filter="url(#${P}-corno-f)"`) +
    el(UPPER, `fill="url(#${P}-corno)" filter="url(#${P}-corno-f)"`) +
    // Estrias de crescimento do chifre e o fio de luz por baixo da beira.
    el([[108, 150, 98, 160, 95, 173, 96, 187], [100, 154, 90, 165, 87, 179, 87, 197]].map(([a, b, c, d, e, g, h, i]) => `M${a} ${b}C${c} ${d} ${e} ${g} ${h} ${i}`).join(''), 'fill="none" stroke="#2a1008" stroke-width=".6" stroke-opacity=".2"') +
    el('M139 144C129 141 118 140.6 108.4 144.2C95 149.6 84.4 161 80 177C78 186 77.4 196 79 206', `fill="none" stroke="#ffb080" stroke-width="1.3" stroke-opacity=".9" filter="url(#${P}-b05)"`) +
    el('M80 206C84 200.6 87.6 196 92.4 192C98.6 187.4 107 185.4 118 184.4', `fill="none" stroke="#ffe2a0" stroke-width="1.5" stroke-opacity=".9" filter="url(#${P}-b05)"`) +
    el(CERE, `fill="url(#${P}-cera)" filter="url(#${P}-cera-f)"`) +
    
    el('M122.6 155.6C122.6 151.6 125 147.6 128.4 146.4C130.4 148.6 129.6 153.4 127 156.6C125.2 158 123 157.6 122.6 155.6Z', 'fill="#2a0c06"') +
    el('M122.6 155.6C123 157.6 125.2 158 127 156.6C129.6 153.4 130.4 148.6 128.4 146.4', 'fill="none" stroke="#ffe090" stroke-width=".7" stroke-opacity=".8"');
  const gape = el(GAPE, `fill="#dc9434" filter="url(#${P}-cera-f)"`);

  // ---- o olho debaixo da arcada: é ela que dá o olhar de águia
  const [ex, ey] = EYE;
  let lash = '';
  for (let i = 0; i < 30; i++) {
    const u = i / 29;
    const b: Pt = [135 + u * 46, 147 - 7.4 * Math.sin(Math.PI * (0.14 + 0.72 * u)) + 3.4 * u];
    const len = between(s, 7, 10);
    lash += ribbon(spine([b, [b[0] + len * 0.5, b[1] + 1.2 + u], [b[0] + len, b[1] + 3.6 + u * 2]], 7), (v) => 1.15 * (1 - v) + 0.08);
  }
  const eye =
    `<ellipse cx="${ex}" cy="${ey}" rx="10.4" ry="8.4" fill="#160608"/>` +
    `<circle cx="${ex}" cy="${ey}" r="7.3" fill="url(#${P}-iris)"/>` +
    el(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; const [c, d] = [Math.cos(a), Math.sin(a)]; return `M${f(ex + c * 3.6)} ${f(ey + d * 3.6)}L${f(ex + c * between(s, 5.4, 6.9))} ${f(ey + d * between(s, 5.4, 6.9))}`; }).join(''), 'fill="none" stroke="#7a2c06" stroke-width=".4" stroke-opacity=".6"') +
    `<circle cx="${ex - 0.6}" cy="${ey}" r="3.5" fill="#080204"/>` +
    el(`M${ex - 6.4} ${ey + 3.4}A7.3 7.3 0 0 0 ${ex + 4.6} ${ey + 5.6}`, 'fill="none" stroke="#ffe89a" stroke-width="1" stroke-opacity=".75" stroke-linecap="round"') +
    el(`M${ex - 8} ${ey - 7.4}L${ex + 8.4} ${ey - 7}L${ex + 8.8} ${ey - 1.6}C${ex + 3} ${ey - 4.6} ${ex - 3} ${ey - 4.8} ${ex - 8} ${ey - 2.6}Z`, 'fill="#120406" fill-opacity=".72"') +
    `<circle cx="${ex - 3}" cy="${ey + 1.6}" r="1.35" fill="#fff6dc"/>` +
    el(`M${ex - 9.8} ${ey + 1.6}C${ex - 7} ${ey + 7.4} ${ex + 1} ${ey + 9.6} ${ex + 9.4} ${ey + 3.4}`, `fill="none" stroke="#e8a45c" stroke-width="1.3" stroke-opacity=".85" filter="url(#${P}-b05)"`);
  const brow =
    el('M133 149C140 141.4 152 138.6 166 141.4C174 143.2 180.4 147.4 184.4 153C175 149.6 163 148.2 152 149.2C144 150 137.6 151.8 133 149Z', `fill="#a85c2a" filter="url(#${P}-arcada)"`) + el(lash, `fill="#6e3218"`) +
    el('M134.4 147.6C142 141 153 138.8 166 141.2', 'fill="none" stroke="#f6b466" stroke-width=".9" stroke-opacity=".8"');
  // As cerdas entre a cera e o olho.
  let bristles = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = [between(s, 139, 148), between(s, 150, 172)];
    const l = between(s, 4, 8);
    bristles += ribbon(spine([[x, y], [x - l * 0.5, y + l * 0.16 + (y - 158) * 0.05], [x - l, y + l * 0.5 + (y - 158) * 0.06]], 6), (u) => 0.36 * (1 - u) + 0.05);
  }

  // ---- o poente: o sol baixo, as camadas de nuvem acesas por baixo e as serras
  const range = (seed: number, y0: number, tall: number, rough: number): string => {
    const n = fbm(seed, 4);
    return `M-4 424${Array.from({ length: 155 }, (_, i) => { const x = i * 2 - 4; return `L${x} ${f(y0 - tall * (0.5 + n(x / rough, seed)) + 15 * Math.exp(-(((x - 70) / 40) ** 2)))}`; }).join('')}L304 424Z`;
  };
  let bars = '';
  let glows = '';
  for (const [x, y, l, w] of [[-20, 236, 190, 4.6], [-30, 258, 150, 3.4], [30, 270, 130, 2.6], [-40, 290, 90, 2.4], [230, 214, 100, 3], [250, 236, 80, 2.6], [-10, 212, 120, 2.6]] as const) {
    const ks = spine([[x, y], [x + l * 0.35, y - 2.4], [x + l * 0.7, y + 0.8], [x + l, y - 1]], 40);
    const thick = (u: number): number => w * Math.sin(Math.PI * u) ** 0.7 * (0.66 + 0.34 * Math.sin(u * 13 + x));
    bars += ribbon(ks, thick);
    glows += ribbon(ks, (u) => thick(u) * 0.42, w * 0.7);
  }
  const defs = `
${blurs(P)}
${zones.defs}${corner.defs}${dust.defs}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0614"/><stop offset=".28" stop-color="#2c0f26"/><stop offset=".48" stop-color="#7a2424"/><stop offset=".66" stop-color="#d45a26"/><stop offset=".79" stop-color="#ffb04e"/><stop offset=".88" stop-color="#8a3220"/><stop offset="1" stop-color="#1a080c"/></linearGradient>
${radial(`${P}-clarao`, SUN, 230, [[0, '#fff2c4', 0.95], [0.14, '#ffc458', 0.72], [0.4, '#ee6a26', 0.36], [0.75, '#a02c22', 0.12], [1, '#a02c22', 0]])}
${radial(`${P}-aura`, [168, 168], 128, [[0, '#ff8a48', 0.95], [0.42, '#e8582e', 0.72], [0.72, '#a83430', 0.32], [1, '#a83430', 0]])}
${radial(`${P}-disco`, [SUN[0], SUN[1] - 6], 38, [[0, '#fffdf0'], [0.6, '#fff0b8'], [1, '#ffc860']])}
<filter id="${P}-cirros" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".0065 .055" numOctaves="5" seed="41"/><feColorMatrix type="matrix" values="0 0 0 0 .98  0 0 0 0 .5  0 0 0 0 .26  0 0 0 3.4 -1.66"/></filter>
<filter id="${P}-cirros-e" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".0065 .055" numOctaves="5" seed="43"/><feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .05  0 0 0 0 .1  0 0 0 3.8 -1.9"/></filter>
${linear(`${P}-veu`, [0, 90], [0, 340], [[0, '#000'], [0.5, '#fff'], [0.86, '#fff'], [1, '#000']])}
<mask id="${P}-faixa" maskUnits="userSpaceOnUse" x="-4" y="60" width="308" height="300"><rect x="-4" y="60" width="308" height="300" fill="url(#${P}-veu)"/></mask>
${linear(`${P}-corno`, [138, 146], [80, 200], [[0, '#f0ac56'], [0.34, '#d68c42'], [0.6, '#94603a'], [0.82, '#523636'], [1, '#2e2028']])}
${linear(`${P}-corno-b`, [152, 188], [96, 204], [[0, '#c88444'], [0.5, '#94603e'], [1, '#4c3238']])}
${linear(`${P}-cera`, [118, 142], [146, 176], [[0, '#dc963a'], [0.6, '#d48c32'], [1, '#a65c24']])}
${radial(`${P}-iris`, [ex - 1.6, ey + 2.4], 8.4, [[0, '#fff0a0'], [0.4, '#ffc030'], [0.8, '#e07410'], [1, '#7a2c08']])}
${relief(`${P}-corno-f`, { soft: 3, height: 10, from: 128, elevation: 40, light: '#ffe2b0', diffuse: 1.35, ambient: 0.34, spec: 0.55, shine: 26, specColor: '#fff0c8' })}
${relief(`${P}-cera-f`, { soft: 1.8, height: 6, from: 128, elevation: 46, light: '#ffe8b8', diffuse: 1.2, ambient: 0.42, spec: 0.4, shine: 20, specColor: '#fff4d0', grain: { freq: '.5 .5', amount: 0.04, seed: 5 } })}
${relief(`${P}-lingua`, { soft: 1.4, height: 4, from: 128, elevation: 46, light: '#ffd8b0', diffuse: 1.2, ambient: 0.4, spec: 0.3, shine: 18, specColor: '#fff0d8' })}
${relief(`${P}-arcada`, { soft: 1.8, height: 6, from: 200, elevation: 44, light: '#ffd8a0', diffuse: 1.2, ambient: 0.34, spec: 0.06 })}
${relief(`${P}-pena`, { soft: 1.5, height: 2.6, from: 150, elevation: 50, light: '#ffe2bc', diffuse: 0.9, ambient: 0.36, spec: 0.1, shine: 12 })}`;

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-clarao)"/>` +
    `<g mask="url(#${P}-faixa)"><rect width="300" height="420" fill="#fff" filter="url(#${P}-cirros)" opacity=".55"/><rect width="300" height="420" fill="#fff" filter="url(#${P}-cirros-e)" opacity=".8"/></g>` +
    `<rect width="300" height="420" fill="url(#${P}-aura)" opacity=".2"/><circle cx="${SUN[0]}" cy="${SUN[1]}" r="42" fill="#ffd880" fill-opacity=".55" filter="url(#${P}-b6)"/><circle cx="${SUN[0]}" cy="${SUN[1]}" r="31" fill="url(#${P}-disco)"/>`;
  const meio =
    el(bars, `fill="#3c1424" fill-opacity=".85" filter="url(#${P}-b1)"`) + el(glows, `fill="#ff9a40" fill-opacity=".6" filter="url(#${P}-b1)"`) +
    el(range(91, 356, 26, 60), `fill="#7c2c22" filter="url(#${P}-b05)"`) + el(range(92, 372, 28, 44), 'fill="#431618"') + el(range(93, 392, 30, 34), 'fill="#180810"') + zones.body;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const under = `<g filter="url(#${P}-b1)">${el(`M142 146C152 134 170 127 190 126C220 126 244 138 252 164C262 200 276 300 290 430L92 430C116 370 142 300 150 240C152 222 152 206 148 194Z`, 'fill="#3a1610"')}</g>`;
  const sombra = `<g filter="url(#${P}-b6)">${el('M140 140C170 104 236 106 256 160C270 230 290 330 300 430L120 430L150 240Z', 'fill="#000" fill-opacity=".4"')}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, ruffBack + under + beak + coat) + group(`${P}-criatura-detalhe`, gape + el(bristles, 'fill="#3a1810" fill-opacity=".85"') + eye + brow) + group(`${P}-criatura-luz`, '');

  const primeiroPlano = corner.body;
  let embers = '';
  for (let i = 0; i < 46; i++) {
    const [x, y, v] = [between(r, 20, 290), between(r, 130, 400), between(r, 0.4, 1.3)];
    if (!inCalmZone(x, y) && Math.hypot(x - EYE[0], y - EYE[1]) > 26) embers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(v)}"/>`;
  }
  const efeitos = `<g fill="#ffcf80" fill-opacity=".85" filter="url(#${P}-b05)">${embers}</g><g fill="#ffe0a8">${motes(8081, 24, 30, 280, 130, 120, 0.3, 0.8)}</g>${dust.body}`;
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const aguia: CardSpec = {
  deck: 'celestial',
  file: '08-aguia-gigante',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'A águia gigante de perfil, cabeça e pescoço de penas de cobre e bronze, encarando o sol baixo do poente que acende o bico.',
  draw,
};
