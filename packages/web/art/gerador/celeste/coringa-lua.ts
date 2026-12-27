/**
 * Raça Celestial, o Coringa: a Lua Bufona (faixa 3, as fases da lua no topo da moldura). Um quarto crescente de porcelana, de perfil, com o olho
 * fechado de quem está rindo por dentro. Na cabeça, o gorro de três pontas em veludo azul e violeta: a de trás cai com um guizo, a do meio sobe e
 * a da frente pende diante do rosto com uma estrela de ouro num fio, que é a luz quente da carta. Ela pousa num banco de nuvens.
 *
 * O rosto é um relevo só: a bola da lua, a testa, o nariz, os lábios, a bochecha e as crateras das costas. O olho, a sobrancelha e a boca são linha.
 */
import { blurs, f, group, motes, star8, type CardSpec, type Pt } from '../lib.ts';
import { el, off, ramp, ribbon, round, spine } from '../egito/comum.ts';
import { dome, rod, type Height, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { bench } from '../talha.ts';
import { blend, fbm, GOLD, HEAVEN, mist, plumpStar, sea, SILVER, starForm, track, vault } from './comum.ts';

const P = 'cw';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const hill = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** A bola da lua e a estrela que a ilumina. */
const [CX, CY, R] = [142, 236, 101];
const STAR: Pt = [245, 214];
/** O perfil, da testa (por baixo do gorro) à ponta do queixo. */
const FACE: readonly Pt[] = [[188, 146], [184, 160], [181, 178], [179, 192], [173, 203], [177, 212], [190, 221], [203, 228.6], [206, 234], [200, 239], [189, 241], [181, 243.4], [184, 249], [187.6, 253], [182, 258], [186, 263], [183.6, 269.6], [177, 274], [177, 282], [184, 292], [198, 301], [213, 304.6], [223, 301]];

/** O que a porcelana reflete: o céu frio pelas costas e o ouro da estrela pela frente. */
const CHINA: Scene = {
  sky: [0.26, 0.27, 0.42],
  ground: [0.17, 0.14, 0.36],
  horizon: 0.55,
  windows: [
    { dir: [-0.2, -0.6, 0.7], wide: 0.72, color: [1.12, 1.14, 1.2] },
    { dir: [0.92, -0.04, 0.24], wide: 0.7, color: [1.5, 0.86, 0.3] },
    { dir: [-0.9, 0.3, 0.2], wide: 0.6, color: [0.12, 0.2, 0.62] },
  ],
};

function draw() {
    const sky = vault(P, {
    sky: [[0, '#03030f'], [0.3, '#070826'], [0.55, '#10134a'], [0.8, '#20246a'], [1, '#12143c']],
    glow: { at: [150, 226], reach: 210, stops: [[0, '#8f9cff', 0.5], [0.35, '#5358c8', 0.24], [0.7, '#3a2c84', 0.07], [1, '#1a1650', 0]] },
    nebula: { at: [150, 200], deg: -52, mist: [0.56, 0.42, 0.95], thread: [0.86, 0.8, 1], wide: 110, o: 0.36 },
    zones: '', seed: 5, stars: 170, floor: 350,
  });
  const shop = bench(P, { scene: HEAVEN });
  const mottle = fbm(71, 4);
  const wear = fbm(72, 3);

  // ---- a lua
  const profile = spine(FACE, 160);
  const inFace = track(profile);
  const back = Array.from({ length: 60 }, (_, i): Pt => { const a = ((46 + (i * 256) / 59) * Math.PI) / 180; return [CX + Math.cos(a) * R, CY + Math.sin(a) * R]; });
  const outline = `${[...profile.map((k) => k.p), ...back].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`;
  /** As crateras: x, y e raio. Só nas costas, longe do rosto. */
  const CRATERS = [[72, 238, 13], [92, 286, 10], [64, 272, 6], [100, 214, 7], [116, 312, 8], [82, 206, 5], [108, 258, 5.4], [142, 326, 5], [64, 214, 4], [88, 256, 3.4], [128, 292, 3.6], [56, 246, 3.4], [78, 298, 4.2], [104, 238, 3], [96, 228, 2.4], [74, 256, 2.6], [110, 278, 2.6], [98, 304, 2.8], [120, 270, 2.4], [90, 194, 3], [130, 310, 3], [106, 196, 2.4], [84, 270, 2.2], [156, 318, 2.6]] as const;
  const pit = (x: number, y: number): number => CRATERS.reduce((s, [cx, cy, q]) => { const d = Math.hypot(x - cx, (y - cy) * 1.04) / q; return s + (d < 1.5 ? q * (-0.42 * clamp((1.02 - d) / 0.34) + 0.2 * Math.exp(-(((d - 1.1) / 0.17) ** 2))) : 0); }, 0);
  const skin: Height = (x, y) => {
    const d = Math.hypot(x - CX, y - CY) / R;
    const ball = 62 * Math.sqrt(Math.max(0.03, 1 - d * d * 0.985));
    // Perto do perfil a pele vira para dentro.
    const s = clamp(-inFace(x, y).side / 34);
    const turn = 32 * (Math.sqrt(1 - (1 - s) ** 2) - 1);
    return (
      ball * 0.8 + turn + pit(x, y) +
      13 * hill(x, y, 154, 252, 19, 17) - 9 * hill(x, y, 163, 212, 15, 9) + 6 * hill(x, y, 160, 193, 24, 8) + 4 * hill(x, y, 157, 214, 9, 5) +
      10 * hill(x, y, 192, 229, 12, 9) + 6 * hill(x, y, 183, 235, 6, 5) - 4 * hill(x, y, 172, 241, 5, 7) +
      6 * hill(x, y, 180, 250, 7, 3.4) + 6 * hill(x, y, 179, 263.4, 7, 3.8) - 5 * hill(x, y, 172, 274, 9, 4.4) + 10 * hill(x, y, 188, 296, 18, 9)
    );
  };
  const china = (x: number, y: number): Vec => {
    let c: Vec = blend([0.84, 0.84, 0.94], [0.98, 0.95, 0.94], clamp((x - 90) / 70) + mottle(x / 22, y / 22) * 0.6);
    // As costas são lua (cinza-azulado, manchada); a frente é porcelana.
    c = blend(c, [0.5, 0.55, 0.78], clamp((1 - clamp((x - 66) / 66)) * 0.5 + mottle(x / 15, y / 15) * 0.8 * (1 - clamp((x - 90) / 50))));
    for (const [cx, cy, q] of CRATERS) c = blend(c, [0.36, 0.41, 0.68], 0.55 * clamp((1 - Math.hypot(x - cx, y - cy) / q) / 0.3));
    c = blend(c, [1, 0.42, 0.44], 0.62 * hill(x, y, 152, 251, 15, 12));
    c = blend(c, [0.86, 0.2, 0.3], 0.85 * clamp(hill(x, y, 183, 257.6, 11, 9.6) * 1.6 - 0.6));
    return c;
  };
  const moon = shop.carve(outline, {
    form: skin, grit: (x, y) => (wear(x / 4, y / 4) * 0.3 + mottle(x / 10, y / 10) * 1.2) * (1 - 0.94 * clamp((x - 84) / 40)), tint: china,
    matte: 0.93, own: 0.12, bevel: 1.6, lip: 0.5, z: 0, step: 1.15, tones: 7, scene: CHINA, drop: 0.9, fall: [-3, 6], blur: 'b6',
    // O gorro faz sombra na testa.
    open: (x, y) => 1.02 - 0.62 * clamp((178 + 0.004 * (x - 136) ** 2 - y) / 16),
    glow: (x, y) => { const q = 0.16 * hill(x, y, 210, 230, 34, 44); return [q * 1.5, q * 0.9, q * 0.3]; },
    ridges: [{ line: [[172, 239], [166, 245], [164.6, 252]], width: 2.2, depth: 2.4 }],
  });
  // Os traços do rosto, em linha.
  const lidLine = spine([[141, 211], [149, 219], [160, 221], [171.6, 214.6]], 30);
  const lash = [[0.3, -1.4, 5.4], [0.48, 0.6, 7.4], [0.66, 2.8, 8.4], [0.82, 5.2, 8], [0.96, 7, 6.2]].map(([u, dx, l]) => { const k = lidLine[Math.round(u! * 29)]!; return ribbon(spine([k.p, [k.p[0] + dx! * 0.5, k.p[1] + l! * 0.66], [k.p[0] + dx! * 1.5, k.p[1] + l!]], 8), (t) => 1.15 * (1 - t) + 0.12); }).join('');
  const INK = '#1a1440';
  const smile = spine([[187, 253.6], [180.6, 257], [172, 259.4], [164, 257], [158.6, 250.4]], 40);
  const DIAMOND = 'M150 228L154 235.6L150 243.6L146 235.6Z';
  const features =
    el(DIAMOND, 'fill="#4338b8" fill-opacity=".86"') + el('M150 228L154 235.6L150 243.6Z', 'fill="#2a2280" fill-opacity=".5"') + el(DIAMOND, 'fill="none" stroke="#e8c060" stroke-width=".7"') +
    el(ribbon(spine([[140, 206], [149, 201], [160, 201.4], [170, 207.6]], 24), (u) => 0.5 * Math.sin(Math.PI * u) + 0.1), `fill="#4a3c86" fill-opacity=".6" filter="url(#${P}-b05)"`) +
    el(ribbon(lidLine, (u) => 0.4 + 1.5 * Math.sin(Math.PI * clamp(u * 0.86 + 0.13))), `fill="${INK}"`) + el(lash, `fill="${INK}"`) +
    el(ribbon(spine([[137, 197], [147, 187], [160, 185], [172, 191.6]], 30), (u) => 0.3 + 1.7 * Math.sin(Math.PI * clamp(u * 0.86 + 0.1)) ** 0.9), `fill="#4c3f8c"`) +
    el(ribbon(smile, (u) => 0.4 + 1 * Math.sin(Math.PI * clamp(u * 0.9 + 0.08))), 'fill="#5a1236"') + el(ribbon(spine([[160.4, 253], [157.6, 249.6], [156.4, 246]], 10), (u) => 0.9 * Math.sin(Math.PI * u) + 0.15), 'fill="#7a3a62" fill-opacity=".7"') +
    el('M184 238.8C185.8 236.2 190 235.8 192.4 237.8C190.2 239.8 186.6 240.2 184 238.8Z', `fill="#5a2a4e" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    el('M180.6 261.4C182.4 260.8 184 261.2 185 262.2', 'fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1" stroke-linecap="round"') +
    el('M196 226.6C199.6 228.4 202 230.4 202.8 232.6', `fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round" filter="url(#${P}-b05)"`);

  // ---- o gorro: três pontas de veludo que saem de uma faixa bordada
  const BLUE: readonly [Vec, Vec] = [[0.035, 0.09, 0.52], [0.09, 0.2, 0.86]];
  const VIOLET: readonly [Vec, Vec] = [[0.19, 0.045, 0.46], [0.36, 0.11, 0.76]];
  const ROSE: readonly [Vec, Vec] = [[0.42, 0.04, 0.36], [0.72, 0.13, 0.6]];
  const TEAL: readonly [Vec, Vec] = [[0.02, 0.2, 0.5], [0.08, 0.42, 0.8]];
  const plush = fbm(73, 4);
  /** Uma ponta: o eixo, a largura, a cor; o veludo clareia na beira e nas dobras, e o friso de ouro corre pelo meio. */
  const horn = (pts: readonly Pt[], w: (u: number) => number, tone: readonly [Vec, Vec], other: readonly [Vec, Vec], folds: readonly (readonly [number, number, number])[]): { art: string; tip: Pt; dir: Pt } => {
    const ks = spine(pts, 90);
    const inn = track(ks);
    const cloth = shop.carve(ribbon(ks, w), {
      form: rod(ks, (u) => w(u) * 1.04, 0.95), grit: (x, y) => plush(x / 1.8, y / 1.8) * 0.5,
      ridges: folds.map(([u, a, b]) => { const n = [a, (a + b) / 2, b].map((q, i) => { const k = ks[Math.round(clamp(u + (i === 1 ? 0.03 : 0)) * 89)]!; return off(k, q * w(k.u)); }); return { line: n, width: 1.8, depth: 3 }; }),
      tint: (x, y) => { const k = inn(x, y); const s = Math.abs(k.side) / w(clamp(k.u)); return blend(k.side < 0 ? tone[0] : other[0], k.side < 0 ? tone[1] : other[1], 0.16 + 0.95 * s ** 2.2 + plush(x / 7, y / 7) * 0.34); },
      matte: 0.8, own: 0.72, bevel: 1.8, lip: 0.6, z: 10, step: 1.2, tones: 5, drop: 0.3, fall: [1, 2], blur: 'b3',
    });
    const last = ks[89]!;
    const seam = shop.strap(ks.slice(4, 88), 1.15, { ...GOLD, z: 20, step: 0.8, drop: 0.7, fall: [0.4, 1], bevel: 0.4, edge: 0.4 });
    // As lantejoulas: fileiras de pontos de prata que apertam com a ponta.
    let beads = '';
    for (let i = 8; i < 84; i += 7) { const k = ks[i]!; for (const q of (i / 7) % 2 < 1 ? [-0.62, 0.62] : [-0.36, 0.36, -0.84, 0.84]) { const [x, y] = off(k, q * w(k.u)); beads += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.95 - 0.35 * k.u)}"/>`; } }
    return { art: cloth + `<g fill="#0c0828" fill-opacity=".6" transform="translate(.4 .7)">${beads}</g><g fill="#e6ecff">${beads}</g>` + seam, tip: last.p, dir: last.t };
  };
  const taper = (a: number, b: number, p = 0.9) => (u: number): number => b + (a - b) * (1 - u) ** p;
  const rear = horn([[112, 156], [86, 122], [52, 112], [30, 138], [28, 172]], taper(27, 3.4), BLUE, TEAL, [[0.42, -0.95, 0], [0.55, -0.95, -0.1], [0.3, 0.95, 0.2]]);
  const mid = horn([[134, 158], [130, 116], [136, 84], [150, 62]], taper(31, 3.4), ROSE, VIOLET, [[0.5, 0.95, 0], [0.66, 0.95, 0.1], [0.34, -0.95, -0.2]]);
  const fore = horn([[160, 156], [186, 116], [218, 102], [240, 122], [245, 150]], taper(25, 3), TEAL, BLUE, [[0.42, 0.95, 0], [0.56, 0.95, 0.1], [0.3, -0.95, -0.2]]);
  const bell = (p: Pt, dir: Pt, q: number, deg = 0): string => shop.bell(p[0] + dir[0] * q, p[1] + dir[1] * q, q, { dir: [-dir[0], -dir[1]], deg, metal: GOLD, dark: '#3a1a04', light: '#fff4cc' });
  const ferrule = shop.strap(spine([[fore.tip[0] - fore.dir[0] * 5, fore.tip[1] - fore.dir[1] * 5], fore.tip, [fore.tip[0] + fore.dir[0] * 4, fore.tip[1] + fore.dir[1] * 4]], 12), (u) => 4.4 - 2.2 * u ** 2, { ...GOLD, z: 24, step: 0.85, drop: 0.8, fall: [0.4, 1.2] });
  const bells = ferrule + bell(rear.tip, rear.dir, 10, 4) + bell(mid.tip, mid.dir, 10, 40);
  // A faixa: um rolo de veludo entre dois frisos de ouro, que dá a volta na testa.
  const brow = spine([[48.6, 197], [53, 185.4], [66, 169], [94, 155.4], [128, 149.4], [156, 150.6], [172, 155.4], [180.4, 162.6], [182.6, 170]], 110);
  const half = ramp([[0, 1.4], [0.025, 3.4], [0.1, 6.4], [0.2, 9.4], [0.5, 10.6], [0.78, 9.8], [0.88, 7.4], [0.97, 4.2], [1, 1.6]]);
  const band = shop.carve(ribbon(brow, half), { form: rod(brow, (u) => half(u) * 1.03, 0.9), grit: (x, y) => plush(x / 2, y / 2) * 0.5, tint: (x, y) => blend(VIOLET[0], VIOLET[1], 0.25 + plush(x / 7, y / 7) * 0.8), matte: 0.78, own: 0.7, bevel: 1.6, z: 24, step: 1.1, tones: 5, drop: 0.95, fall: [1, 5], blur: 'b3',
    // As pontas viram para trás da cabeça: afinam e escurecem.
    open: (x) => 0.32 + 0.68 * Math.min(clamp((x - 47) / 26), clamp((188 - x) / 20)) });
  const trim = [-1, 1].map((s) => { const ks = brow.map((k) => ({ ...k, p: off(k, s * half(k.u)) })); return shop.strap(ks, (u) => 0.5 + 1.4 * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.5, { open: (x) => 0.4 + 0.6 * Math.min(clamp((x - 46) / 24), clamp((189 - x) / 18)), ...GOLD, z: 30, step: 0.85, drop: 0.85, fall: [0.5, 1.4], bevel: 0.5 }); }).join('');
  const cord = [-1, 1].map((q) => brow.slice(12, 98).filter((_, i) => i % 3 === 0).map((k) => { const a = off(k, q * half(k.u) - 1.5, -0.9), b = off(k, q * half(k.u) + 1.5, 0.9); return `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }).join('')).join('');
  const twist = el(cord, 'fill="none" stroke="#5a2c08" stroke-width=".7" stroke-opacity=".75" stroke-linecap="round"');
  const studs = [0.2, 0.35, 0.5, 0.65, 0.79].map((u, i) => { const k = brow[Math.round(u * 109)]!; return i % 2 ? shop.carve(round(k.p[0], k.p[1], 3, 3), { ...SILVER, form: dome(k.p, [3.1, 3.1], 3), bevel: 0.2, z: 34, step: 0.75, drop: 0.8, fall: [0.4, 1] }) : shop.carve(plumpStar(k.p[0], k.p[1], 6.4, (Math.atan2(-k.n[1], -k.n[0]) * 180) / Math.PI, 0.46), { ...GOLD, form: starForm(k.p[0], k.p[1], 6.4, 3, (Math.atan2(-k.n[1], -k.n[0]) * 180) / Math.PI), bevel: 0.5, z: 34, step: 0.75, drop: 0.85, fall: [0.5, 1.2] }); }).join('');

  // ---- a estrela no fio
  const thread = `M${f(fore.tip[0])} ${f(fore.tip[1])}L${STAR[0]} ${STAR[1] - 15}`;
  const lamp =
    `<circle cx="${STAR[0]}" cy="${STAR[1]}" r="46" fill="url(#${P}-lume)"/>` + el(thread, 'fill="none" stroke="#ffe2a0" stroke-width=".9"') +
    shop.carve(plumpStar(STAR[0], STAR[1], 17, -90, 0.5), { tint: [1, 0.72, 0.26], matte: 0.3, own: 1, form: starForm(STAR[0], STAR[1], 17, 9), bevel: 1.2, lip: 0.5, z: 20, step: 0.85, drop: 0, glow: (x, y) => { const q = 0.55 * hill(x, y, STAR[0], STAR[1], 11); return [q, q * 0.72, q * 0.3]; } }) +
    shop.carve(round(STAR[0], STAR[1] - 17, 2.6, 2.6) + `M${f(STAR[0] + 1.3)} ${STAR[1] - 17}A1.3 1.3 0 1 0 ${f(STAR[0] - 1.3)} ${STAR[1] - 17}A1.3 1.3 0 1 0 ${f(STAR[0] + 1.3)} ${STAR[1] - 17}Z`, { ...GOLD, form: dome([STAR[0], STAR[1] - 17], [3, 3], 2), z: 24, step: 0.75, drop: 0 }) +
    el(star8(STAR[0], STAR[1], 30, 0.9, 4), `fill="#fff2c8" fill-opacity=".75" filter="url(#${P}-b05)"`);

  // ---- as estrelinhas penduradas do alto do céu, como num teatro
  const HANG = [[36, 74, 5], [70, 48, 3.6], [206, 50, 4], [232, 78, 3.4], [266, 60, 5], [102, 30, 3], [180, 26, 3]] as const;
  const mobiles = HANG.map(([x, y, q]) => el(`M${x} 0L${x} ${y - q}`, 'fill="none" stroke="#b8c4ff" stroke-opacity=".45" stroke-width=".5"') + `<circle cx="${x}" cy="${y}" r="${q * 2.4}" fill="#aebcff" fill-opacity=".22" filter="url(#${P}-b2)"/>` + shop.carve(plumpStar(x, y, q, -90, 0.46), { ...SILVER, form: starForm(x, y, q, 2.4), bevel: 0.4, z: 4, step: 0.75, drop: 0 })).join('');

  // ---- uma constelação, do lado vazio: a harpa
  const LYRE = [[232, 268], [250, 282], [244, 304], [262, 316], [268, 292], [250, 282]] as const;
  const lyre = el(LYRE.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(''), 'fill="none" stroke="#c4d0ff" stroke-opacity=".4" stroke-width=".6"') + LYRE.slice(0, 5).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="#aebcff" fill-opacity=".3" filter="url(#${P}-b1)"/>` + el(star8(x, y, i === 1 ? 5 : 3.6, 0.7, 4), 'fill="#fff"')).join('');

  // ---- as nuvens: três bancos na contraluz da lua, cada um mais escuro que o de trás; a beira fina acende
  const farLine = (x: number): number => 340 + 7 * Math.sin(x / 34 + 0.8) - 12 * hill(x, 0, 30, 0, 40, 1) - 14 * hill(x, 0, 262, 0, 44, 1);
  const midLine = (x: number): number => 364 + 6 * Math.sin(x / 23 + 2.4) - 12 * hill(x, 0, 128, 0, 60, 1);
  const nearLine = (x: number): number => 396 + 7 * Math.sin(x / 27 + 0.4) - 12 * hill(x, 0, 60, 0, 44, 1) - 10 * hill(x, 0, 232, 0, 40, 1);
  const glowOf = (y: number, z: number, k: number): { at: Vec; color: Vec; reach: number } => ({ at: [146, y, z], color: [2 * k, 1.9 * k, 3.8 * k], reach: 96 });
  const rimOf = (k: number): { color: Vec; deep: number; at: Pt; reach: number } => ({ color: [0.3 * k, 0.25 * k, 0.86 * k], deep: 3.4, at: [146, 330], reach: 110 });
  const soft = { curl: 0.45, warp: 2.4 };
  /** O corpo de cada banco se perde em névoa: só os tufos do alto ficam desenhados. */
  const fog = (line: (x: number) => number, dy: number, color: string, o: number): string => `<path d="M-30 450${Array.from({ length: 46 }, (_, i) => { const x = -30 + i * 8; return `L${f(x)} ${f(line(x) + dy)}`; }).join('')}L330 450Z" fill="${color}" fill-opacity="${o}" filter="url(#${P}-b6)"/>`;
  const clouds = {
    far: sea(P, { ...soft, seed: 81, line: farLine, size: [7, 24], suns: [glowOf(316, -12, 0.3), { dir: [-0.4, -0.8, 0.45], color: [0.2, 0.2, 0.4] }], ambient: [0.05, 0.045, 0.16], tint: [0.58, 0.54, 0.86], through: rimOf(0.5), hush: 0 }),
    mid: sea(P, { ...soft, seed: 84, line: midLine, size: [9, 26], extra: [[92, 338, 13], [108, 334, 12], [122, 340, 15], [138, 333, 11], [152, 339, 14], [170, 334, 12], [186, 340, 13]], step: 1.45, suns: [glowOf(330, -10, 0.2), { dir: [-0.4, -0.8, 0.45], color: [0.2, 0.2, 0.4] }], ambient: [0.032, 0.028, 0.11], tint: [0.56, 0.5, 0.88], through: rimOf(0.6), hush: 0 }),
    near: sea(P, { ...soft, seed: 82, line: nearLine, size: [11, 32], suns: [glowOf(342, -24, 0.1), { dir: [-0.4, -0.86, 0.36], color: [0.15, 0.145, 0.32] }], ambient: [0.024, 0.02, 0.09], tint: [0.5, 0.43, 0.86], through: rimOf(0.5), hush: 0 }),
  };

  const defs = `
${blurs(P)}${sky.defs}${mist(P)}
<radialGradient id="${P}-lume"><stop offset="0" stop-color="#ffe8a8" stop-opacity=".9"/><stop offset=".3" stop-color="#ffc65a" stop-opacity=".42"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, sky.body) + group(`${P}-fundo-meio`, lyre + mobiles + clouds.far + fog(farLine, -3, '#4b459f', 0.94));
  const figura =
    group(`${P}-artefato-sombra`, `<circle cx="${CX}" cy="${CY}" r="${R + 10}" fill="#c4d0ff" fill-opacity=".5" filter="url(#${P}-b12)"/>`) +
    group(`${P}-artefato-corpo`, rear.art + moon + features) +
    group(`${P}-artefato-detalhe`, fore.art + mid.art + band + trim + twist + studs + bells + lamp);
  const efeitos = `<ellipse cx="146" cy="338" rx="84" ry="10" fill="#0c0c34" fill-opacity=".5" filter="url(#${P}-b6)"/>` + clouds.mid + fog(midLine, -5, '#373083', 0.94) + clouds.near + fog(nearLine, -6, '#252060', 0.94) + `<g fill="#fff">${motes(911, 26, 150, 210, 130, 120, 0.3, 0.9)}</g>${sky.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const lua: CardSpec = {
  deck: 'celeste',
  file: 'coringa-lua',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  crest: 'lua',
  about: 'A Lua Bufona: um quarto crescente de porcelana, de perfil e de olho fechado, com o gorro de três pontas e uma estrela pendurada num fio.',
  draw,
};
