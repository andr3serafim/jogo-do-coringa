/**
 * Raça Celestial, a relíquia do Q: a Égide da Lua (faixa 3). Um escudo alado de prata clara, com a quina no meio e raios lavrados, num aro de
 * aço azul. No centro, um disco de noite guarda o crescente aceso, com as fases da lua em volta. Ele paira na ponta sobre as nuvens, diante de um
 * céu em que as estrelas riscaram círculos.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { el, ribbon, round, spine } from '../egito/comum.ts';
import { dome, rod, type Height, type Scene } from '../armadura.ts';
import { type Vec } from '../pelo.ts';
import { bench, contour } from '../talha.ts';
import { blend, fbm, GOLD, mist, plumpStar, sea, SILVER, starForm, vault } from './comum.ts';

const P = 'ce';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const path = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/** O meio do escudo, a inclinação e a grossura do aro. */
const [CX, CY, TILT, BAND] = [150, 210, 4, 11];
const turned = ([x, y]: Pt): Pt => { const a = (TILT * Math.PI) / 180; return [CX + x * Math.cos(a) - y * Math.sin(a), CY + x * Math.sin(a) + y * Math.cos(a)]; };
const local = (x: number, y: number): Pt => { const a = (-TILT * Math.PI) / 180; const [u, v] = [x - CX, y - CY]; return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]; };
/** Meia beira: o bico do alto, o ombro cavado, o canto em ponta e o lado que desce até a ponta de baixo. */
const HALF: readonly Pt[] = [
  ...spine([[0, -88], [8, -79], [22, -73], [40, -73], [54, -78], [66, -86]], 60).map((k) => k.p),
  ...spine([[66, -86], [66.5, -62], [70, -34], [68, -4], [58, 32], [42, 64], [22, 90], [0, 110]], 140).map((k) => k.p),
];
const { depth, on, ring } = contour(HALF, turned, 320);
const HUB = turned([0, -8]);

/** O luar: a noite azul em cima, a luz da nuvem embaixo e uma janela fria à esquerda. */
const MOONLIGHT: Scene = {
  sky: [0.2, 0.27, 0.5],
  ground: [0.1, 0.16, 0.34],
  horizon: 0.6,
  windows: [
    { dir: [-0.6, -0.56, 0.6], wide: 0.6, color: [1.7, 1.8, 2] },
    { dir: [0.3, 0.86, 0.34], wide: 0.7, color: [0.4, 0.6, 1] },
  ],
};
const GILT = { ...GOLD, tint: [1, 0.72, 0.34] as Vec, matte: 0.3 };

function draw() {
  const r = rng(8101);
  const sky = vault(P, {
    sky: [[0, '#02040f'], [0.3, '#051030'], [0.6, '#0b2552'], [0.8, '#123a68'], [1, '#040a18']],
    glow: { at: HUB, reach: 190, stops: [[0, '#5aa0e0', 0.6], [0.4, '#2a62b0', 0.34], [0.75, '#123a80', 0.12], [1, '#0a1a50', 0]] },
    zones: 'vmc', seed: 8, stars: 90, floor: 330, dark: '#01030c',
  });
  const shop = bench(P, { scene: MOONLIGHT });
  const mottle = fbm(47, 4);

  // ---- o rastro das estrelas: arcos em volta do escudo, como numa foto de exposição longa
  let [trails, bold] = ['', ''];
  for (let i = 0; i < 120; i++) {
    const q = 92 + i * 1.72 + between(r, -0.7, 0.7);
    const a = between(r, 0, Math.PI * 2);
    const span = between(r, 0.2, 0.62);
    const p = (t: number): string => `${f(HUB[0] + Math.cos(t) * q)} ${f(HUB[1] + Math.sin(t) * q)}`;
    const arc = `M${p(a)}A${f(q)} ${f(q)} 0 0 1 ${p(a + span)}`;
    if (i % 7 === 0) bold += arc; else trails += arc;
  }

  // ---- as asas: três fileiras de penas de prata de cada lado, as compridas atrás
  const wing = (s: 1 | -1): string => {
    const plume = (root: Pt, deg: number, len: number, w: number, z: number, shade: number, seed: number): string => {
      const a = (deg * Math.PI) / 180;
      const base = turned([s * root[0], root[1]]);
      const go = (t: number, lift: number): Pt => { const [x, y] = [Math.cos(a) * len * t, Math.sin(a) * len * t - lift]; const g = (TILT * Math.PI) / 180; return [base[0] + s * x * Math.cos(g) - y * Math.sin(g), base[1] + s * x * Math.sin(g) + y * Math.cos(g)]; };
      const ks = spine([base, go(0.34, -len * 0.045), go(0.7, -len * 0.03), go(1, len * 0.07)], 44);
      const wide = (u: number): number => w * (0.5 + 0.5 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.5)) * (1 - clamp((u - 0.62) / 0.38) ** 2.2) ** 0.62 + 0.15;
      const seat = (x: number, y: number): { u: number; q: number } => { let [best, u, q] = [1e9, 0, 0]; for (const k of ks) { const d = (k.p[0] - x) ** 2 + (k.p[1] - y) ** 2; if (d < best) [best, u, q] = [d, k.u, (x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]]; } return { u, q }; };
      const body = shop.carve(ribbon(ks, wide), {
        ...SILVER, matte: 0.62, own: 0.28,
        form: (x, y) => { const { u, q } = seat(x, y); const k = q / (wide(u) + 0.6); return 4.2 * Math.sqrt(Math.max(0.04, 1 - k * k)) - 1.1 * Math.exp(-((q / 0.9) ** 2)) + 0.24 * Math.sin((u * len - Math.abs(q) * 1.3) * 1.5); },
        tint: (x, y) => { const { u, q } = seat(x, y); return blend(blend([0.34, 0.44, 0.78], [0.86, 0.92, 1], clamp(u * 2.2)), [1, 1, 1], clamp((u - 0.4) / 0.4) * 0.9 + (q * s < 0 ? 0.1 : 0)); },
        open: () => shade, bevel: 0.5, lip: 0.3, z, step: 1.7, tones: 6, drop: 0.9, fall: [s * -0.6, 2.6], blur: 'b2', edge: 0.6,
      });
      const quill = path(ks.filter((k) => k.u < 0.93).map((k) => k.p));
      let barbs = '';
      const q0 = rng(seed);
      for (let u = 0.2; u < 0.93; u += 2.3 / len) for (const e of [1, -1]) if (q0() > 0.16) { const [k, m] = [ks[Math.round(u * 43)]!, ks[Math.min(43, Math.round((u + 4.6 / len) * 43))]!]; barbs += path([[k.p[0] + k.n[0] * e * 0.7, k.p[1] + k.n[1] * e * 0.7], [m.p[0] + m.n[0] * e * wide(m.u) * 0.9, m.p[1] + m.n[1] * e * wide(m.u) * 0.9]]); }
      return body + el(barbs, 'fill="none" stroke="#2a3a78" stroke-opacity=".3" stroke-width=".4"') + el(quill, 'fill="none" stroke="#f4faff" stroke-opacity=".8" stroke-width=".8" stroke-linecap="round"');
    };
    const row = (n: number, at: (t: number) => { root: Pt; deg: number; len: number; w: number }, z: number, shade: number, seed: number): string => Array.from({ length: n }, (_, i) => { const o = at(n === 1 ? 0 : i / (n - 1)); return plume(o.root, o.deg, o.len, o.w, z + i * 0.2, shade, seed + i); }).reverse().join('');
    const dim = s < 0 ? 1.16 : 1;
    // O braço nasce atrás do aro, sobe até o punho e desce para a ponta. É dele que as três fileiras saem, em leque: as de fora quase deitadas, as
    // de dentro caindo ao longo do escudo.
    const ARM: readonly Pt[] = [[44, -46], [59, -67], [77, -76], [97, -71]];
    const bone = spine(ARM, 40);
    const from = (t: number): Pt => bone[Math.round(clamp(1 - t) * 39)]!.p;
    const fan = (t: number): number => -2 + 80 * t ** 0.92;
    const arm = spine(ARM.map(([u, v]) => turned([s * u, v])), 40);
    const thick = (u: number): number => 5.4 * Math.min(1, 0.5 + 2 * u) * (1 - 0.55 * u ** 2);
    const bar = shop.strap(arm, thick, { ...SILVER, matte: 0.6, own: 0.3, form: rod(arm, (u) => thick(u) + 0.4), tint: (x, y) => blend([0.6, 0.72, 1], [0.92, 0.96, 1], 0.5 + 0.5 * Math.sin(x * 0.9 + y * 0.5)), open: () => 1.12 * dim, z: 2, step: 1.2, tones: 6, drop: 0.85, fall: [0, 2], blur: 'b2', bevel: 0.6, edge: 0.6 });
    /** O comprimento das penas de voo: curtas na ponta, para não encostar na moldura, e longas junto do escudo. */
    const reach = (t: number): number => { const [a, b] = [Math.floor(clamp(t) * 4), clamp(t) * 4]; const L = [28, 41, 64, 88, 104, 104]; return L[a]! + (L[a + 1]! - L[a]!) * (b - a); };
    return (
      row(9, (t) => ({ root: from(t * 0.96), deg: fan(t), len: reach(t), w: 7.4 + 1.8 * t }), -20, 0.92 * dim, 300) +
      row(8, (t) => ({ root: from(0.08 + t * 0.86), deg: fan(0.06 + t * 0.94) + 3, len: 0.56 * reach(0.1 + t * 0.9), w: 7 }), -12, 1.06 * dim, 320) +
      bar +
      row(9, (t) => { const [x, y] = from(0.16 + t * 0.78); return { root: [x, y + 1.6], deg: fan(0.12 + t * 0.88) + 6, len: 13 + 13 * t, w: 5 }; }, 3, 1.18 * dim, 340)
    );
  };
  const wings = wing(-1) + wing(1);

  // ---- o campo: prata clara em duas águas, com a quina no meio, raios lavrados e estrelas
  const bowl: Height = (x, y) => { const [u, v] = local(x, y); return 44 * Math.sqrt(Math.max(0.05, 1 - 0.7 * ((u / 78) ** 2 + (v / 116) ** 2))) - 0.42 * Math.abs(u); };
  const side = shop.carve(ring(0), { form: bowl, tint: [0.1, 0.16, 0.42], matte: 0.7, open: () => 0.6, step: 2.2, drop: 0.95, fall: [5, 8], blur: 'b3' });
  const plate = shop.carve(ring(BAND - 1.4), {
    ...SILVER, matte: 0.66, own: 0.5, form: bowl, grit: (x, y) => mottle(x / 3, y / 9) * 0.2,
    tint: (x, y) => { const [u, v] = local(x, y); const lit = 0.5 + 0.5 * Math.sin(v / 17 + u * 0.05); return u < 0 ? blend([0.84, 0.92, 1], [1, 1, 1], lit) : blend([0.5, 0.6, 0.9], [0.68, 0.78, 1], lit); },
    open: (x, y) => 1.2 - 0.6 * clamp((BAND + 9 - depth(x, y).in) / 9) - 0.16 * clamp((y - CY) / 110),
    glow: (x, y) => { const e = 0.2 * Math.exp(-((Math.hypot(x - HUB[0], y - HUB[1]) - 34) / 22)); return [e * 0.5, e * 0.8, e * 1.1]; },
    bevel: 1, z: 4, step: 1.35, tones: 6, drop: 0.5, fall: [0, 1],
  });
  let [rays, tips] = ['', ''];
  for (let i = 0; i < 44; i++) {
    const a = ((i + 0.5) / 44) * Math.PI * 2;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    let reach = 48;
    while (reach < 140 && depth(HUB[0] + dx * reach, HUB[1] + dy * reach).in > BAND + (i % 2 ? 13 : 5)) reach += 1;
    if (reach < 54) continue;
    rays += path([[HUB[0] + dx * 47, HUB[1] + dy * 47], [HUB[0] + dx * reach, HUB[1] + dy * reach]]);
    if (i % 2) tips += star8(HUB[0] + dx * (reach + 3.6), HUB[1] + dy * (reach + 3.6), 3, 0.9, 4);
  }
  const keel = path([turned([0, -74]), turned([0, -54])]) + path([turned([0, 38]), turned([0, 96])]);
  const graven =
    el(rays, 'fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".7" transform="translate(.5 .5)"') + el(rays, 'fill="none" stroke="#24326e" stroke-opacity=".62" stroke-width=".7" stroke-linecap="round"') +
    el(tips, 'fill="#1c2860" fill-opacity=".5" transform="translate(.3 .6)"') + el(tips, 'fill="#e0a848"') + el(keel, 'fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".95"');

  // ---- o aro de aço azul, com um fio de ouro por dentro e os cravos em estrela
  const across = (x: number, y: number): number => (depth(x, y).in - BAND / 2) / (BAND / 2);
  const hoop = shop.carve(ring(0) + ring(BAND, true), {
    ...SILVER, matte: 0.56, own: 0.3, form: (x, y) => 6.6 * Math.sqrt(Math.max(0.02, 1 - across(x, y) ** 2 * 0.95)),
    tint: (x, y) => blend([0.09, 0.15, 0.46], [0.16, 0.25, 0.64], mottle(x / 14, y / 14) + 0.5), bevel: 1.2, lip: 0.6, z: 12, step: 1.1, tones: 5, drop: 0.95, fall: [1, 2.8], blur: 'b2',
  });
  const loop = (q: number): string => ring(q);
  const wire = el(loop(BAND + 0.4), 'fill="none" stroke="#2a1a10" stroke-opacity=".7" stroke-width="2.6" stroke-linejoin="round"') + el(loop(BAND + 0.4), 'fill="none" stroke="#c88a34" stroke-width="1.7" stroke-linejoin="round"') + el(loop(BAND + 0.4), 'fill="none" stroke="#fff0c0" stroke-width=".55" stroke-linejoin="round" transform="translate(-.3 -.4)"') + el(loop(1.2), 'fill="none" stroke="#e8f2ff" stroke-opacity=".75" stroke-width=".7" stroke-linejoin="round"');
  const STUDS = [0.055, 0.215, 0.29, 0.365, 0.44, 0.56, 0.635, 0.71, 0.785, 0.945];
  const studs = STUDS.map((t) => { const c = on(t, BAND / 2); return shop.carve(plumpStar(c[0], c[1], 4.4, -90 + TILT, 0.5), { ...SILVER, form: starForm(c[0], c[1], 4.4, 2.6, -90 + TILT), bevel: 0.4, z: 20, step: 0.75, tones: 6, drop: 0.9, fall: [0.5, 1.2] }); }).join('');
  const cusp = (p: Pt, q: number): string => shop.carve(round(p[0], p[1], q, q), { ...GILT, form: dome(p, [q * 1.05, q * 1.05], q), bevel: 0.3, z: 22, step: 0.75, tones: 7, drop: 0.95, fall: [0.6, 1.6] });
  const cusps = cusp(turned([0, -84]), 5) + cusp(turned([62.6, -81]), 4.4) + cusp(turned([-62.6, -81]), 4.4) + cusp(turned([0, 104]), 4.8);

  // ---- o disco da noite: a caixa de ouro, o esmalte escuro e as fases em volta
  const bezel = shop.carve(round(HUB[0], HUB[1], 45, 45) + round(HUB[0], HUB[1], 32, 32), { ...GILT, form: (x, y) => { const q = Math.hypot(x - HUB[0], y - HUB[1]); return 5 * Math.sqrt(Math.max(0.03, 1 - ((q - 38.5) / 7) ** 2)); }, tint: [0.07, 0.1, 0.3], matte: 0.6, bevel: 1.2, lip: 0.6, z: 22, step: 1, tones: 5, drop: 0.95, fall: [0.8, 3], blur: 'b2' });
  const rims = [44.4, 32.6].map((q) => el(round(HUB[0], HUB[1], q, q), 'fill="none" stroke="#3a220c" stroke-width="2.8"') + el(round(HUB[0], HUB[1], q, q), 'fill="none" stroke="#d89a40" stroke-width="1.9"') + el(round(HUB[0], HUB[1], q, q), 'fill="none" stroke="#fff2c8" stroke-width=".6" stroke-dasharray="60 40" transform="translate(-.3 -.4)"')).join('');
  const night = el(round(HUB[0], HUB[1], 32, 32), `fill="url(#${P}-noite)"`);
  let specks = '';
  for (let i = 0; i < 46; i++) { const [a, q] = [r() * Math.PI * 2, 31 * Math.sqrt(r())]; specks += `<circle cx="${f(HUB[0] + Math.cos(a) * q)}" cy="${f(HUB[1] + Math.sin(a) * q)}" r="${between(r, 0.22, 0.7).toFixed(2)}" fill-opacity="${between(r, 0.4, 1).toFixed(2)}"/>`; }
  /** Uma fase da lua: o disco apagado e a parte acesa, de nova (0) a cheia (1). */
  const phase = (c: Pt, q: number, lit: number, waxing: boolean): string => {
    const [top, bot] = [`${f(c[0])} ${f(c[1] - q)}`, `${f(c[0])} ${f(c[1] + q)}`];
    const k = Math.abs(1 - 2 * lit) * q;
    const outer = waxing ? 1 : 0;
    const d = lit >= 1 ? round(c[0], c[1], q, q) : `M${top}A${q} ${q} 0 0 ${outer} ${bot}A${f(k)} ${q} 0 0 ${lit > 0.5 ? outer : 1 - outer} ${top}Z`;
    return el(round(c[0], c[1], q, q), 'fill="#081030" stroke="#8aa4e8" stroke-opacity=".7" stroke-width=".5"') + (lit > 0 ? el(d, 'fill="#eef6ff"') : '');
  };
  const PHASES = [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75];
  const moons = PHASES.map((v, i) => { const a = ((-90 + TILT + i * 45) * Math.PI) / 180; return phase([HUB[0] + Math.cos(a) * 38.5, HUB[1] + Math.sin(a) * 38.5], 4.1, v, i > 4); }).join('');

  // ---- o crescente aceso
  const [mx, my] = [HUB[0] - 1, HUB[1]];
  const tilt = ((-24 + TILT) * Math.PI) / 180;
  const cusp0 = (a: number, q: number, o = 0): Pt => { const [x, y] = [Math.cos(a) * q + o, Math.sin(a) * q]; return [mx + x * Math.cos(tilt) - y * Math.sin(tilt), my + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
  const outer = Array.from({ length: 61 }, (_, i) => cusp0(((52 + (256 * i) / 60) * Math.PI) / 180, 25));
  const [c0, q0] = [11.6, 19.92];
  const inner = Array.from({ length: 61 }, (_, i) => { const e = Math.atan2(25 * Math.sin((52 * Math.PI) / 180), 25 * Math.cos((52 * Math.PI) / 180) - c0); return cusp0(-e - ((Math.PI * 2 - 2 * e) * i) / 60, q0, c0); });
  const crescent = `${path([...outer, ...inner])}Z`;
  const horn = shop.carve(crescent, {
    tint: (x, y) => blend([0.84, 0.92, 1], [1, 1, 1], mottle(x / 6, y / 6) + 0.5), matte: 0.94, own: 0.9,
    form: (x, y) => { const q = Math.hypot(x - mx, y - my); return 20 * Math.sqrt(Math.max(0.04, 1 - (q / 26) ** 2)); },
    grit: (x, y) => { let h = 0; for (const [a, b, w] of [[-15, 4, 3.4], [-10, -12, 2.6], [-8, 16, 3], [-19, -6, 2], [2, 21, 1.8], [-17, 12, 1.6]] as const) { const d = Math.hypot(x - mx - a, y - my - b) / w; h += d < 1 ? -0.9 * (1 - d * d) : d < 1.5 ? 0.5 * (1.5 - d) : 0; } return h + mottle(x / 3, y / 3) * 0.24; },
    glow: () => [0.3, 0.4, 0.52], bevel: 1, z: 30, step: 0.85, tones: 5, drop: 0.7, fall: [0.6, 1.6], edge: 0.3,
  });
  const lamp = el(crescent, `fill="#a8d4ff" fill-opacity=".85" filter="url(#${P}-b6)"`) + el(crescent, `fill="#e4f4ff" fill-opacity=".8" filter="url(#${P}-b2)"`);
  const morning = star8(HUB[0] + 14, HUB[1] - 1, 7.4, 1.3, 4);

  // ---- as nuvens: o banco de trás aceso pelo escudo, os da frente no escuro, e um rolo em volta da ponta
  const tip = turned([0, 110]);
  const soft = { curl: 0.45, warp: 2.4 };
  const sun = (z: number, k: number): { at: Vec; color: Vec; reach: number } => ({ at: [150, 286, z], color: [1.1 * k, 2 * k, 3.2 * k], reach: 80 });
  const rim = (k: number): { color: Vec; deep: number; at: Pt; reach: number } => ({ color: [0.3 * k, 0.6 * k, 1 * k], deep: 3, at: [150, 290], reach: 80 });
  const far = sea(P, { ...soft, seed: 71, line: (x) => 338 + 6 * Math.sin(x / 27 + 2) - 16 * Math.exp(-(((x - 26) / 40) ** 2)) - 14 * Math.exp(-(((x - 280) / 40) ** 2)), size: [7, 23], suns: [sun(-12, 0.7), { dir: [-0.4, -0.8, 0.45], color: [0.12, 0.16, 0.3] }], ambient: [0.03, 0.05, 0.12], tint: [0.4, 0.5, 0.74], through: rim(0.4), hush: 0.95 });
  const mid = sea(P, { ...soft, seed: 72, line: (x) => 362 + 6 * Math.sin(x / 23) - 9 * Math.exp(-(((x - 80) / 40) ** 2)), size: [9, 27], suns: [sun(-10, 0.46), { dir: [-0.4, -0.8, 0.45], color: [0.07, 0.1, 0.2] }], ambient: [0.018, 0.03, 0.08], tint: [0.36, 0.44, 0.7], through: rim(0.16), hush: 0.95 });
  const near = sea(P, { ...soft, seed: 73, line: (x) => 394 + 7 * Math.sin(x / 27 + 1) - 10 * Math.exp(-(((x - 50) / 40) ** 2)), size: [11, 31], suns: [sun(-24, 0.24), { dir: [-0.4, -0.86, 0.36], color: [0.04, 0.055, 0.12] }], ambient: [0.012, 0.02, 0.055], tint: [0.3, 0.38, 0.64], through: rim(0.05), hush: 0.95 });
  const roll = sea(P, { ...soft, seed: 74, line: (x) => 329 + 0.003 * (x - tip[0]) ** 2, from: tip[0] - 56, to: tip[0] + 56, size: [6, 11], bottom: 366, suns: [{ dir: [-0.42, -0.72, 0.55], color: [0.34, 0.44, 0.62] }, { at: [tip[0], 292, 40], color: [0.3, 0.6, 0.9], reach: 40 }], ambient: [0.05, 0.08, 0.16], tint: [0.56, 0.68, 0.92], through: rim(0.2), hush: 0.9 });

  const defs = `
${blurs(P)}${sky.defs}${mist(P)}
<radialGradient id="${P}-noite" gradientUnits="userSpaceOnUse" cx="${f(HUB[0] - 6)}" cy="${f(HUB[1])}" r="34"><stop offset="0" stop-color="#2a4a9a"/><stop offset=".5" stop-color="#101f58"/><stop offset="1" stop-color="#040820"/></radialGradient>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, sky.body + el(trails, 'fill="none" stroke="#9cc4ff" stroke-opacity=".3" stroke-width=".6" stroke-linecap="round"') + el(bold, 'fill="none" stroke="#e0f0ff" stroke-opacity=".5" stroke-width=".8" stroke-linecap="round"')) + group(`${P}-fundo-meio`, far);
  const figura =
    group(`${P}-artefato-sombra`, wings + el(ring(-2), `fill="#01030e" fill-opacity=".42" transform="translate(1.4 4)" filter="url(#${P}-b6)"`) + `<g transform="translate(3.6 3)">${side}</g>`) +
    group(`${P}-artefato-corpo`, plate + graven + hoop + wire + studs + cusps) +
    group(`${P}-artefato-detalhe`, bezel + night + `<g fill="#e8f2ff">${specks}</g>` + rims + moons + lamp + horn + el(morning, 'fill="#fff"'));
  const top = turned([0, -86]);
  const efeitos = roll + mid + near + el(star8(top[0], top[1], 13, 0.9, 4), 'fill="#fff" fill-opacity=".9"') + `<g fill="#e4f2ff">${motes(941, 20, 150, 210, 120, 90, 0.3, 0.8)}</g>${sky.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const egideLua: CardSpec = {
  deck: 'celeste',
  file: 'q-egide',
  key: 'Q',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Égide da Lua: um escudo alado de prata clara, com um crescente aceso num disco de noite e as fases da lua em volta.',
  draw,
};
