/**
 * Corte Real, o Coringa: o Bufão Real (faixa 3, coroa no topo da moldura). É o Coringa do jogo (`src/ui/cards/Coringa.tsx`: o chapéu de
 * três pontas com guizos, o rosto redondo de olhos fechados e sorriso torto, as bochechas coradas, a gola em zigue-zague), só a cabeça,
 * como no ícone, vestida de realeza: o chapéu de veludo carmim e negro em gomos, com cordão de ouro na costura, os guizos de ouro com a
 * fenda em cruz, o diadema que acompanha a testa, o rosto de porcelana e a gola de veludo negro. Embaixo, os três pingentes presos na barra
 * da gola e a coroa de louros, que nasce atrás dela. Sem marcas nos cantos: o Coringa não tem valor nem naipe, só a coroa no topo.
 *
 * A luz é uma vela, perto, da esquerda e um pouco de baixo; do outro lado, por trás, um recorte frio.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { bokeh } from '../humano/comum.ts';
import { el, film, linear, mirror, move, place, radial, ramp, ribbon, spine, type Knot } from '../egito/comum.ts';
import { disc, dome, fabric, flipPts, forge, rod, type Height, type Metal, type Scene } from '../armadura.ts';
import { clay, flesh } from '../escultura.ts';
import { type Vec } from '../pelo.ts';
import { fleur } from './salao.ts';

const P = 'rw';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** O brilho do veludo ao longo de um gomo, de -1 (o lado da vela) a 1: duas barrigas, com a costura no meio. */
const sheen = (q: number): number => 0.3 + 1.25 * Math.exp(-(((q + 0.52) / 0.24) ** 2)) + 0.62 * Math.exp(-(((q - 0.4) / 0.2) ** 2)) + 0.3 * clamp((q - 0.8) / 0.2);

/** O meio e o raio do rosto: o mesmo círculo do ícone (32, 40, raio 12), crescido 4,1 vezes. */
const FACE: Pt = [150, 214];
const R = 49.2;
/** O traço preto em volta do rosto, como no ícone (0 = sem). */
const INK = 0;

const SCENE: Scene = {
  sky: [0.14, 0.13, 0.2],
  ground: [0.14, 0.07, 0.05],
  horizon: 0.5,
  windows: [
    { dir: [-0.62, 0.24, 0.74], wide: 1, color: [1.02, 0.72, 0.42] },
    { dir: [0.74, -0.54, 0.36], wide: 0.8, color: [0.5, 0.62, 1] },
    { dir: [-0.2, -0.56, 0.8], wide: 0.9, color: [0.42, 0.34, 0.3] },
  ],
  glows: [{ at: [34, 290, 70], color: [2.2, 1.4, 0.62], reach: 120, hard: 2 }],
};
/** O ouro espelha: precisa de luz mais forte e de escuro em volta, ou fica fosco. */
const GILT: Scene = {
  sky: [0.16, 0.13, 0.17],
  ground: [0.13, 0.05, 0.02],
  horizon: 0.75,
  windows: [
    { dir: [-0.6, -0.16, 0.78], wide: 0.86, color: [2.1, 1.6, 0.96] },
    { dir: [-0.34, -0.78, 0.52], wide: 0.6, color: [1.5, 1.2, 0.86] },
    { dir: [0.8, -0.42, 0.42], wide: 0.6, color: [0.5, 0.62, 1.05] },
    { dir: [-0.3, 0.86, 0.4], wide: 0.6, color: [0.9, 0.42, 0.14] },
  ],
  glows: [{ at: [34, 290, 70], color: [5, 3.2, 1.4], reach: 120, hard: 3 }],
};
const GOLD: Metal = { tint: [1.2, 0.76, 0.22], matte: 0.08, own: 0.7 };
const CRIMSON: Vec = [0.8, 0.022, 0.04];
const SABLE: Vec = [0.052, 0.034, 0.086];

function draw() {
  const r = rng(7070);
  const dust = film(`${P}-grao`, 7, 0.1);
  const smith = forge(P, { scene: GILT, metal: GOLD, from: 160, dent: 0.12, gold: ['#fff2c4', '#eab44c', '#74460f'], stone: ['#ff9aa8', '#cc0f2a', '#36020a'] });
  const { plate, gold, gem } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const cast = (d: string, o = 0.7): string => el(d, `transform="translate(2.4 2.2)" fill="#050204" fill-opacity="${o}" filter="url(#${P}-b2)"`);
  const stitch = (d: string, w = 0.9): string => el(d, `fill="none" stroke="#1c0a02" stroke-width="${f(w + 0.8)}" stroke-opacity=".7" stroke-linecap="round" transform="translate(.3 .6)"`) + el(d, `fill="none" stroke="#e8b04a" stroke-width="${w}" stroke-linecap="round"`) + el(d, `fill="none" stroke="#fff0bc" stroke-width="${f(w * 0.36)}" stroke-linecap="round" transform="translate(-.2 -.15)"`);
  const leafed = (d: string): string => el(d, 'fill="#1c0a02" fill-opacity=".75" transform="translate(.4 .8)"') + el(d, `fill="url(#${P}-fio)"`);
  /** Um cordão de ouro torcido, em cima de uma costura ou de uma beira. */
  const cord = (ks: readonly Knot[], w: number): string => {
    const turns = ks.filter((_, i) => i % 2 === 0).map((k) => `M${f(k.p[0] + k.n[0] * w - k.t[0] * w * 0.7)} ${f(k.p[1] + k.n[1] * w - k.t[1] * w * 0.7)}L${f(k.p[0] - k.n[0] * w + k.t[0] * w * 0.7)} ${f(k.p[1] - k.n[1] * w + k.t[1] * w * 0.7)}`).join('');
    return plate(ribbon(ks, () => w), { form: rod(ks, () => w * 1.15), bevel: 0.4, lip: 0.3, z: 24, step: 0.95, drop: 0.85, fall: [0.6, 1.2] }) +
      el(ks.map((k, i) => `${i ? 'L' : 'M'}${f(k.p[0] - 0.15)} ${f(k.p[1] - 0.25)}`).join(''), `fill="none" stroke="#ffdc8c" stroke-width="${f(w * 1.3)}" stroke-opacity=".8" stroke-linecap="round"`) + el(turns, 'fill="none" stroke="#5a2c08" stroke-width=".55" stroke-opacity=".75"') +
      el(ks.map((k, i) => `${i ? 'L' : 'M'}${f(k.p[0] - 0.35)} ${f(k.p[1] - 0.6)}`).join(''), `fill="none" stroke="#fffbe0" stroke-width="${f(w * 0.34)}" stroke-opacity=".8" stroke-linecap="round"`);
  };
  const pearl = (x: number, y: number, q: number): string => `<circle cx="${f(x + 0.5)}" cy="${f(y + 1)}" r="${f(q)}" fill="#080204" fill-opacity=".65" filter="url(#${P}-b05)"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="url(#${P}-perola)"/>`;

  // ---- o chapéu: três gomos de veludo cheios, com a costura no meio de cada um
  const velvet = (id: string, d: string, box: readonly [number, number, number, number], base: Vec, o: { high: Height; rim: Height; shade: Height }): string => {
    const art = fabric({
      id: `${P}-${id}`, d, box, scene: SCENE, height: o.high,
      tint: (x, y) => { const k = o.shade(x, y); return [base[0] * k, base[1] * k, base[2] * k]; },
      // O pelo do veludo acende de lado: a beira clareia, e o meio fica fundo.
      through: (x, y) => { const k = 0.8 * o.rim(x, y) ** 3 * o.shade(x, y) * (0.5 + 0.5 * clamp((210 - x) / 120)); return [(base[0] + 0.05) * k, (base[1] + 0.03) * k, (base[2] + 0.05) * k]; },
      step: 1.45, tones: 12, haze: `${P}-pelo`,
    });
    defs0 += art.defs;
    return art.body;
  };
  const LOBE = 'M36 91C69 99.5 93.5 116 110 140.6C118 152 124 170 126 186L108 198C92 190 76 172 64 152C52 132 43 113 36 91Z';
  const SPINE_L: readonly Pt[] = [[108, 188], [89, 152], [66, 119], [36, 91]];
  const axis = spine(SPINE_L, 40);
  const girth = ramp([[0, 24], [0.3, 23], [0.65, 18], [0.85, 11], [1, 5]]);
  const near = (x: number, y: number): { u: number; q: number } => { let [best, k] = [1e9, axis[0]!]; for (const c of axis) { const d = (x - c.p[0]) ** 2 + (y - c.p[1]) ** 2; if (d < best) [best, k] = [d, c]; } return { u: k.u, q: ((x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1]) / girth(k.u) }; };
  const side = (s: 1 | -1): string => {
    const own = (x: number, y: number): { u: number; q: number } => near(s > 0 ? x : 300 - x, y);
    return velvet(s > 0 ? 'gomo-e' : 'gomo-d', s > 0 ? LOBE : mirror(LOBE), s > 0 ? [34, 88, 128, 196] : [172, 88, 266, 196], CRIMSON, {
      // O gomo cheio, a vala da costura e as rugas de quem carrega o guizo.
      high: (x, y) => { const { u, q } = own(x, y); return girth(u) * 0.9 * Math.sqrt(Math.max(0.03, 1 - q * q)) - 2.6 * Math.exp(-((q / 0.16) ** 2)) + 1.5 * Math.sin(u * 25 + q * 2.6) * Math.exp(-(((u - 0.7) / 0.2) ** 2)) + 2.6 * Math.sin(q * 8.4 + u * 4) * clamp((0.5 - u) / 0.4); },
      rim: (x, y) => Math.min(1, Math.abs(own(x, y).q)),
      shade: (x, y) => { const { u, q } = own(x, y); return (0.12 + 0.88 * clamp((u - 0.1) / 0.36)) * (0.2 + 0.72 * sheen(s > 0 ? -q : q)) * (0.72 + 0.28 * Math.cos(q * 8.4 + u * 4) * clamp((0.5 - u) / 0.4) + 0.28 * (1 - clamp((0.5 - u) / 0.4))); },
    });
  };
  const MID = 'M109 141C117 108 134 84 150 66C166 84 183 108 191 141C192.4 158 190.6 174 187 190L113 190C109.4 174 107.6 158 109 141Z';
  const wide = ramp([[62, 4], [72, 9], [84, 17.4], [100, 27], [120, 35.4], [141, 41.6], [165, 42], [190, 37.6]]);
  const mid = velvet('gomo-m', MID, [106, 64, 194, 192], SABLE, {
    high: (x, y) => { const q = (x - 150) / wide(y); return wide(y) * 0.95 * Math.sqrt(Math.max(0.03, 1 - q * q)) - 2.6 * Math.exp(-(((x - 150) / 4) ** 2)) + 2.6 * Math.sin(q * 10.5) * clamp((y - 122) / 40) + 1.2 * Math.sin(y / 3.4 + q * 2) * Math.exp(-(((y - 98) / 12) ** 2)); },
    rim: (x, y) => Math.min(1, Math.abs((x - 150) / wide(y))),
    shade: (x, y) => { const q = (x - 150) / wide(y); return (1.5 - 1 * clamp((y - 132) / 36)) * sheen(q) * (1 - 0.3 * clamp((y - 122) / 40) * (0.5 + 0.5 * Math.cos(q * 10.5 + 1.2))); },
  });
  const [T0, T1] = [-216, 36];
  /** O raio do rolo: cola no rosto nas pontas, que somem atrás dele, e se afasta no alto. */
  const swell = (deg: number): number => 47 + 11.4 * Math.sin(Math.PI * clamp((deg - T0) / (T1 - T0))) ** 0.5;
  const thick = (deg: number): number => 2 + 7.6 * Math.sin(Math.PI * clamp((deg - T0) / (T1 - T0))) ** 0.55;
  const turnKs = spine(Array.from({ length: 52 }, (_, i): Pt => { const deg = T0 + ((T1 - T0) * i) / 51; const a = (deg * Math.PI) / 180; return [FACE[0] + Math.cos(a) * swell(deg), FACE[1] + Math.sin(a) * swell(deg)]; }), 96);
  const TURN = ribbon(turnKs, (u) => thick(T0 + (T1 - T0) * u));
  /** Onde o ponto está no rolo: o ângulo e o quanto se afasta do meio, de -1 (dentro) a 1 (fora). */
  const around = (x: number, y: number): readonly [number, number] => { let deg = (Math.atan2(y - FACE[1], x - FACE[0]) * 180) / Math.PI; if (deg > 90) deg -= 360; return [deg, (Math.hypot(x - FACE[0], y - FACE[1]) - swell(deg)) / thick(deg)]; };
  /** O franzido: pregas miúdas que atravessam o rolo, tortas como as de um torçal. */
  const gather = (deg: number, q: number): number => Math.abs(Math.sin((deg / 180) * Math.PI * 13 + q * 0.9)) ** 0.7;
  const joint = spine(Array.from({ length: 60 }, (_, i): Pt => { const deg = -212 + (244 * i) / 59; const a = (deg * Math.PI) / 180; const q = swell(deg) + thick(deg) - 0.4; return [FACE[0] + Math.cos(a) * q, FACE[1] + Math.sin(a) * q]; }), 150);
  const toque = velvet('touca', TURN, [82, 140, 218, 254], [0.42, 0.01, 0.024], {
    high: (x, y) => { const [a, q] = around(x, y); return 10 * Math.sqrt(Math.max(0.03, 1 - q * q)) + 3 * gather(a, q); },
    rim: (x, y) => Math.min(1, Math.abs(around(x, y)[1])),
    shade: (x, y) => { const [a, q] = around(x, y); return (0.3 + 1.15 * Math.exp(-(((q - 0.25) / 0.42) ** 2))) * (0.52 + 0.5 * gather(a, q)) * (1 - 0.35 * clamp((x - 150) / 60)); },
  });
  const SEAM_L: readonly Pt[] = [[108, 184], [89, 152], [66, 119], [44, 98]];
  const EDGE_L: readonly Pt[] = [[40, 92.4], [72, 101.6], [95, 119], [109.4, 141]];
  const HEM_L: readonly Pt[] = [[37.4, 94], [46, 115.6], [62.6, 148], [77.4, 169.6], [92.6, 186], [108, 196]];
  const pair = (pts: readonly Pt[], n: number, w: number): string => cord(spine(pts, n), w) + cord(spine(flipPts(pts), n), w);
  /** O bordado: a flor-de-lis em relevo, no pano de cada gomo. */
  const lily = (x: number, y: number, s: number, deg: number): string => move(fleur(0, 0, 1), place(x, y, deg, s));
  const sewn = [0, 1].map((k) => { const m = (d: string): string => (k ? mirror(d) : d); return gold(m(lily(91, 132, 0.92, -42)), 0.8); }).join('') + gold(lily(130.6, 126, 0.88, 0) + lily(169.4, 126, 0.88, 0), 0.8);

  // ---- os guizos: a bola de ouro, os aros do meio e a fenda em cruz, no remate da ponta
  const bell = (x: number, y: number, q: number, deg: number, dir: Pt): string => {
    const m = place(x, y, deg);
    const ferrule = spine([[x + dir[0] * (q - 2), y + dir[1] * (q - 2)], [x + dir[0] * (q + 3), y + dir[1] * (q + 3)], [x + dir[0] * (q + 8), y + dir[1] * (q + 8)]], 12);
    const slot = move(`M0 ${f(q * 0.26)}L0 ${f(q * 0.9)}`, m) + ([-1, 1] as const).map((s) => move(`M${f(s * q * 0.84)} ${f(q * 0.2)}C${f(s * q * 0.8)} ${f(q * 0.5)} ${f(s * q * 0.6)} ${f(q * 0.72)} ${f(s * q * 0.4)} ${f(q * 0.84)}`, m)).join('');
    const holes = [[0, 0.26, 0.17], [-0.84, 0.2, 0.08], [0.84, 0.2, 0.08]].map(([a, b, w]) => move(disc(a! * q, b! * q, q * w!), m)).join('');
    const belt = (h: number): string => { const w = Math.sqrt(q * q - h * h) - 0.5; return move(`M${f(-w)} ${f(h)}C${f(-w * 0.5)} ${f(h + q * 0.24)} ${f(w * 0.5)} ${f(h + q * 0.24)} ${f(w)} ${f(h)}`, m); };
    return (
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q * 1.9)}" fill="#ffc860" fill-opacity=".16" filter="url(#${P}-b6)"/>` +
      plate(ribbon(ferrule, (u) => q * (0.36 + 0.16 * u)), { form: rod(ferrule, (u) => q * (0.42 + 0.16 * u)), bevel: 0.8, z: 26, step: 0.9, drop: 0.8 }) +
      plate(disc(x, y, q), { form: dome([x, y], [q * 1.03, q * 1.03], q), bevel: 0.3, lip: 0.2, z: 26, step: 0.95, drop: 0.85, fall: [1.4, 2.4] }) +
      el(belt(-q * 0.26) + belt(-q * 0.1), 'fill="none" stroke="#4a2606" stroke-width="1" stroke-opacity=".85"') + el(belt(-q * 0.34) + belt(-q * 0.03), 'fill="none" stroke="#fff0b4" stroke-width=".5" stroke-opacity=".7"') +
      el(slot, 'fill="none" stroke="#fff0b4" stroke-width="1.4" stroke-opacity=".6" stroke-linecap="round" transform="translate(.7 .3)"') + el(slot, 'fill="none" stroke="#180802" stroke-width="1.4" stroke-linecap="round"') + el(holes, 'fill="#180802"') +
      el(move(`M${f(-q * 0.62)} ${f(-q * 0.34)}C${f(-q * 0.5)} ${f(-q * 0.66)} ${f(-q * 0.2)} ${f(-q * 0.78)} ${f(q * 0.06)} ${f(-q * 0.76)}C${f(-q * 0.2)} ${f(-q * 0.64)} ${f(-q * 0.44)} ${f(-q * 0.52)} ${f(-q * 0.62)} ${f(-q * 0.34)}Z`, m), `fill="#fffbe8" fill-opacity=".8" filter="url(#${P}-b05)"`)
    );
  };
  const bells = bell(35, 91, 14, 10, [0.72, 0.69]) + bell(265, 91, 14, -10, [-0.72, 0.69]) + bell(150, 67, 14, 0, [0, 1]);

  // ---- o rosto de porcelana: a mesma cara do ícone, com pálpebra, bochecha e lábio de verdade
  const [cx, cy] = FACE;
  const head = clay({
    mid: FACE, zoom: 2.85, at: place(cx, cy), join: 8, fold: 5, level: -0.2,
    parts: ({ L, M }) => [
      M(0, 0, 0, R, R, 40),
      ...([-1, 1] as const).flatMap((s) => [M(s * 26, 9, 21, 17, 15, 12.6), M(s * 19, -14.6, 31, 10.6, 6.4, 7, s * 24)]),
      L([-15, 27.4, 28.6, 2.6], [0, 33.4, 31.4, 3.4], [15, 27.4, 28.6, 2.6]),
    ],
    creases: ({ C }) => [
      ...([-1, 1] as const).map((s) => C(1.1, 1.5, [s * 27, -9.6], [s * 19, -13.4], [s * 10.6, -17.4])),
      C(1.3, 1.8, [-27, 12.4], [-20, 22], [-10, 28.6], [0, 30.8], [10, 28.6], [20, 22], [27, 12.4]),
    ],
  });
  const CHINA = [
    { dir: [-0.62, 0.22, 0.75] as Vec, color: [0.8, 0.6, 0.41] as Vec, wrap: 0.2, gloss: 0.34, shine: 46, shadow: 0.6 },
    { dir: [-0.3, -0.62, 0.72] as Vec, color: [0.26, 0.23, 0.23] as Vec, wrap: 0.4, gloss: 0.3, shine: 60, shadow: 0.4 },
    { dir: [0.8, -0.42, 0.34] as Vec, color: [0.5, 0.62, 1] as Vec, wrap: 0.1, gloss: 0.08, shine: 20, shadow: 0.4 },
  ];
  const china = flesh(head, {
    id: `${P}-rosto`, lamps: CHINA, ambient: [0.1, 0.085, 0.11],
    tint: (x, y) => {
      const [u, v] = [Math.abs(x - cx), y - cy];
      const blush = clamp(1.15 - Math.hypot((u - 28) / 17, (v - 8) / 15)) ** 1.3;
      const lip = clamp(1.2 - Math.hypot(u / 15, (v - 33) / 3.6));
      const lid = 0.3 * clamp(1.1 - Math.hypot((u - 19) / 12, (v + 17) / 7));
      // A sombra que o diadema deixa na testa.
      const hair = clamp((Math.hypot(u, v) - 30) / 9) * clamp((-v - 8) / 12);
      const c = blend(blend(blend([0.98, 0.9, 0.77], [0.92, 0.3, 0.27], blush), [0.8, 0.26, 0.26], lip * 0.7), [0.72, 0.5, 0.5], lid);
      const k = (1 - 0.66 * hair) * (1 - 0.6 * clamp((Math.hypot(x - cx + 13, v + 9) - 27) / 40) ** 1.25);
      return [c[0] * k, c[1] * k, c[2] * k];
    },
    haze: `${P}-louca`, step: 1.05, fine: 8,
  });
  const eye = (s: 1 | -1): string => {
    const q = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [cx + s * x, cy + y]);
    const lid = spine(q([[28, -8.8], [23.6, -11.8], [17.4, -14.4], [10.4, -17.4]]), 24);
    const lashes = [0.02, 0.2, 0.4, 0.6, 0.8].map((u, i) => { const k = lid[Math.round(u * 23)]!; const [x, y] = k.p; const l = 5 - i * 0.5; return `M${f(x)} ${f(y - 0.4)}Q${f(x + s * (2.4 - i * 0.5))} ${f(y + l * 0.44)} ${f(x + s * (2.8 - i * 0.9))} ${f(y + l)}`; }).join('');
    return el(ribbon(lid, (u) => 0.7 + 1.3 * Math.sin(Math.PI * clamp(u * 0.9 + 0.08))), 'fill="#1c0a0c"') + el(lashes, 'fill="none" stroke="#1c0a0c" stroke-width="1.25" stroke-linecap="round"');
  };
  const grin = spine([[122.4, 226.4], [130, 236], [140, 242.6], [150, 244.8], [160, 242.6], [170, 236], [177.6, 226.4]], 44);
  const smile = el(ribbon(grin, (u) => 0.6 + 1.4 * Math.sin(Math.PI * u) ** 0.6), 'fill="#3a0a10"') + el('M120.6 224.6Q121.8 227.4 125 227.8M179.4 224.6Q178.2 227.4 175 227.8', 'fill="none" stroke="#3a0a10" stroke-width="1.3" stroke-linecap="round"');
  const mark = el('M168.6 183.2Q170.4 187 172.6 189.4Q170.2 192 169 196Q167.4 192 165.2 189.6Q167.6 187 168.6 183.2Z', `fill="#c07a1a" stroke="#4a2606" stroke-width=".7"`) + el('M168.6 184.6L168.8 194.6L165.9 189.7Z', 'fill="#ffe08a"');
  const glaze = el('M106.4 208C107.4 200.4 110.4 193.8 114.8 188.6C113.4 194.6 112.6 201.4 112.6 208.4C112.4 213 106 212.6 106.4 208Z', `fill="#fffdf4" fill-opacity=".8" filter="url(#${P}-b05)"`) + el(disc(108.8, 217.4, 1.5), `fill="#fffdf4" fill-opacity=".7" filter="url(#${P}-b05)"`) + el('M190 232C185.4 242.6 177.6 250.6 167.6 255.4C178 253.6 187.6 245.4 192.4 234.6Z', `fill="#b8ccff" fill-opacity=".2" filter="url(#${P}-b1)"`);
  const face = china + glaze + (INK ? el(disc(cx, cy, R - 0.4), `fill="none" stroke="#1c100a" stroke-width="${INK}"`) : '') + mark + eye(-1) + eye(1) + smile + gem(cx - 31, cy + 5.4, 4.6) + gem(cx + 31, cy + 5.4, 4.6);

  // ---- o diadema: o aro que acompanha a testa, com as pontas que se abrem sobre o veludo
  const PEAKS: readonly (readonly [number, number, number])[] = [[-90, 20, 13], [-58, 13, 11], [-122, 13, 11], [-32, 8, 9], [-148, 8, 9]];
  const polar = (deg: number, q: number): Pt => [cx + Math.cos((deg * Math.PI) / 180) * q, cy + Math.sin((deg * Math.PI) / 180) * q];
  const crest = (deg: number): number => 51.6 + PEAKS.reduce((m, [a, h, w]) => Math.max(m, h * clamp(1 - Math.abs(deg - a) / w) ** 1.5), 0);
  const [A0, A1] = [-164, -16];
  const rim: Pt[] = Array.from({ length: 149 }, (_, i) => polar(A0 + i, crest(A0 + i)));
  const brow: Pt[] = Array.from({ length: 75 }, (_, i) => polar(A1 - i * 2, 43.4));
  const TIARA = [...rim, ...brow].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const hoop: Height = (x, y) => { const d = Math.hypot(x - cx, y - cy); return d < 51 ? 5 * Math.sqrt(Math.max(0, 1 - ((d - 47.2) / 4.4) ** 2)) : 1.6; };
  const arc = (q: number, a = A0 + 2, b = A1 - 2, n = 60): string => Array.from({ length: n }, (_, i) => { const [x, y] = polar(a + ((b - a) * i) / (n - 1), q); return `${i ? 'L' : 'M'}${f(x)} ${f(y)}`; }).join('');
  const bandKs = spine(Array.from({ length: 40 }, (_, i) => polar(A0 - 3 + ((A1 - A0 + 6) * i) / 39, 41.6)), 60);
  const BAND = ribbon(bandKs, () => 3);
  const band = velvet('faixa', BAND, [102, 166, 198, 214], [0.05, 0.012, 0.03], { high: rod(bandKs, () => 3), rim: () => 0.5, shade: (x) => 1.1 - 0.5 * clamp((x - 140) / 50) });
  const tiara =
    soft(BAND, '#1a0608', 0.75, 'b3') + band +
    plate(TIARA, { form: hoop, bevel: 1, lip: 0.9, z: 34, step: 0.95, drop: 0.9, fall: [1, 2] }) + el(arc(50.6), 'fill="none" stroke="#3a1a04" stroke-width=".8" stroke-opacity=".8"') + el(arc(49.8), 'fill="none" stroke="#fff0b8" stroke-width=".45" stroke-opacity=".8"') +
    [-74, -106, -42, -138].map((a) => leafed(move(star8(0, 0, 2.5, 0.8, 4), place(...polar(a, 47.2), a + 90)))).join('') +
    PEAKS.map(([a, h], i) => pearl(...polar(a, 51.6 + h + (i ? 1 : 1.6)), i ? (i > 2 ? 1.9 : 2.4) : 3)).join('') + gem(...polar(-90, 53.4), 5) + gem(...polar(-58, 53.4), 2.8) + gem(...polar(-122, 53.4), 2.8) + gem(...polar(A0 + 1, 46.4), 3.4) + gem(...polar(A1 - 1, 46.4), 3.4);

  // ---- a gola: o avesso atrás do pescoço, o pescoço na sombra e as pontas duras na frente
  const BACK = 'M92 272L104 254Q118 262 126 256Q150 246 174 256Q182 262 196 254L208 272L200 296L100 296Z';
  const lining = fabric({ id: `${P}-avesso`, d: BACK, box: [90, 244, 210, 298], scene: SCENE, height: (x, y) => -14 * Math.sqrt(Math.max(0, 1 - ((x - 150) / 62) ** 2)) + 2 * Math.cos((x - 150) / 4) + y * 0.02 + 14, tint: () => [0.24, 0.02, 0.035], step: 1.8, tones: 8, haze: `${P}-pelo` });
  defs0 += lining.defs;
  const neck = flesh(clay({ mid: [150, 270], zoom: 3, join: 2, fold: 4, level: -0.2, parts: ({ L }) => [L([150, 250, 0, 20], [150, 270, 0, 18.4], [150, 292, 0, 22])] }), { id: `${P}-pescoco`, lamps: CHINA, ambient: [0.1, 0.08, 0.1], tint: (_, y) => { const k = 0.34 + 0.4 * clamp((y - 262) / 14); return [0.95 * k, 0.88 * k, 0.8 * k]; }, haze: `${P}-louca`, step: 1.3, fine: 6 });
  const TOP: readonly Pt[] = [[84, 267], [109, 245], [129.5, 274], [150, 252], [170.5, 274], [191, 245], [216, 267]];
  const RUFF = TOP.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + 'L208 302C190 317 110 317 92 302Z';
  const gore = (x: number): number => (x - 150) / 41;
  const ruff = velvet('gola', RUFF, [82, 243, 218, 318], SABLE, {
    // Cada ponta é um gomo: cheio no meio, com a costura no vale, e a ponta vira para fora.
    high: (x, y) => 34 * Math.sqrt(Math.max(0.05, 1 - ((x - 150) / 72) ** 2)) + 12 * Math.abs(Math.cos(gore(x) * Math.PI)) ** 0.7 * (0.5 + 0.5 * clamp((300 - y) / 40)) + 5 * clamp((262 - y) / 16) ** 1.5,
    rim: (x) => Math.min(1, 0.4 + 0.6 * Math.abs(Math.sin(gore(x) * Math.PI))),
    shade: (x, y) => (0.4 + 0.95 * clamp((y - 252) / 30)) * (1 - 0.45 * clamp((x - 150) / 60)) * (1 - 0.5 * clamp((y - 292) / 20)) * (0.34 + 1.5 * Math.exp(-(((gore(x) - Math.round(gore(x)) + 0.17) / 0.17) ** 2))) * (1 - 0.5 * Math.exp(-(((Math.abs(x - 150) - 20.5) / 1.7) ** 2)) * clamp((y - 272) / 6)),
  });
  const seams = stitch('M129.5 277Q131 294 132.4 311M170.5 277Q169 294 167.6 311', 0.8);
  const trims = TOP.slice(1).map((b, i) => { const ks = spine([TOP[i]!, [(TOP[i]![0] + b[0]) / 2, (TOP[i]![1] + b[1]) / 2], b], 16); return plate(ribbon(ks, () => 2.3), { form: rod(ks, () => 3), bevel: 0.7, lip: 0.6, z: 40, step: 0.95, drop: 0.85 }); }).join('');
  const hemKs = spine([[91.4, 301], [108, 309.4], [128, 313], [150, 314], [172, 313], [192, 309.4], [208.6, 301]], 60);
  const flanks = ([[[84.6, 267], [88, 284], [91.8, 301]], [[215.4, 267], [212, 284], [208.2, 301]]] as const).map((pts) => { const ks = spine(pts, 16); return plate(ribbon(ks, () => 2.2), { form: rod(ks, () => 3), bevel: 0.7, lip: 0.6, z: 34, step: 0.95, drop: 0.8 }); }).join('');
  const hem = flanks + plate(ribbon(hemKs, () => 3.6), { form: rod(hemKs, () => 5, 0.8), bevel: 0.9, lip: 0.8, z: 40, step: 0.95, drop: 0.9 }) + hemKs.filter((_, i) => i % 4 === 2).map((k) => pearl(k.p[0], k.p[1], 1.2)).join('');
  const studs = gold(lily(109, 283, 0.86, 0) + lily(150, 288, 0.96, 0) + lily(191, 283, 0.86, 0), 0.8) + TOP.map(([x, y], i) => (i % 2 ? gem(x, y, 3.8) : pearl(x, y + (i === 0 || i === 6 ? 0 : -1), 2.6))).join('');

  // ---- os pingentes, cada um na sua argola da barra
  const drop = (x: number, top: number, len: number): string => {
    let links = '';
    for (let y = top + 4, i = 0; y < top + len; y += 3, i++) links += i % 2 ? `M${f(x)} ${f(y - 1.9)}L${f(x)} ${f(y + 1.9)}` : `M${f(x - 1.2)} ${f(y)}C${f(x - 1.2)} ${f(y - 2.6)} ${f(x + 1.2)} ${f(y - 2.6)} ${f(x + 1.2)} ${f(y)}C${f(x + 1.2)} ${f(y + 2.6)} ${f(x - 1.2)} ${f(y + 2.6)} ${f(x - 1.2)} ${f(y)}Z`;
    const y = top + len;
    const TEAR = `M${f(x)} ${f(y)}C${f(x + 2)} ${f(y + 5)} ${f(x + 6)} ${f(y + 8.6)} ${f(x + 6)} ${f(y + 13)}C${f(x + 6)} ${f(y + 16.6)} ${f(x + 3.4)} ${f(y + 19)} ${f(x)} ${f(y + 19)}C${f(x - 3.4)} ${f(y + 19)} ${f(x - 6)} ${f(y + 16.6)} ${f(x - 6)} ${f(y + 13)}C${f(x - 6)} ${f(y + 8.6)} ${f(x - 2)} ${f(y + 5)} ${f(x)} ${f(y)}Z`;
    return (
      el(links, 'fill="none" stroke="#1c0a02" stroke-width="1.9"') + el(links, `fill="none" stroke="url(#${P}-fio)" stroke-width=".95"`) + gold(`${disc(x, top + 2.4, 2.6)}${move(disc(0, 0, 1.3), [-1, 0, 0, 1, x, top + 2.4])}`, 0.7) + soft(TEAR, '#ff2a40', 0.3, 'b3') + el(TEAR, `fill="url(#${P}-gota)" stroke="#2a0206" stroke-width=".6"`) +
      el(`M${f(x - 3.4)} ${f(y + 11.4)}C${f(x - 3.2)} ${f(y + 8.8)} ${f(x - 1.6)} ${f(y + 7)} ${f(x - 0.6)} ${f(y + 5)}C${f(x - 0.8)} ${f(y + 8.6)} ${f(x - 1.6)} ${f(y + 11)} ${f(x - 2.6)} ${f(y + 13)}Z`, 'fill="#fff" fill-opacity=".85"') + el(`M${f(x + 0.4)} ${f(y + 17.4)}C${f(x + 3)} ${f(y + 17)} ${f(x + 4.4)} ${f(y + 15)} ${f(x + 4.6)} ${f(y + 12.6)}C${f(x + 3.6)} ${f(y + 15)} ${f(x + 2.2)} ${f(y + 16.4)} ${f(x + 0.4)} ${f(y + 17.4)}Z`, 'fill="#ff8a8a" fill-opacity=".7"') +
      gold(`M${f(x - 2)} ${f(y - 1)}L${f(x + 2)} ${f(y - 1)}L${f(x + 3.2)} ${f(y + 5)}Q${f(x)} ${f(y + 3)} ${f(x - 3.2)} ${f(y + 5)}Z`, 0.6)
    );
  };
  const drops = drop(109, 312, 17) + drop(150, 317, 24) + drop(191, 312, 17);

  // ---- os louros: dois ramos que nascem atrás da gola e se fecham embaixo
  const leaf = (k: Knot, deg: number, len: number, w: number): string => {
    const a = Math.atan2(k.t[1], k.t[0]) + (deg * Math.PI) / 180;
    const ks = spine([k.p, [k.p[0] + Math.cos(a) * len * 0.5 - Math.sin(a) * deg * 0.02, k.p[1] + Math.sin(a) * len * 0.5 + Math.cos(a) * deg * 0.02], [k.p[0] + Math.cos(a) * len, k.p[1] + Math.sin(a) * len]], 14);
    const d = ribbon(ks, (u) => w * Math.sin(Math.PI * clamp(u * 0.94 + 0.04)) ** 0.8);
    const vein = ks.map((q, i) => `${i ? 'L' : 'M'}${f(q.p[0])} ${f(q.p[1])}`).join('');
    return plate(d, { metal: { tint: [0.98, 0.62, 0.2], matte: 0.12, own: 0.7 }, open: (_, y) => 0.86 - 0.24 * clamp((y - 330) / 70), form: (x, y) => { let best = 1e9; for (const q of ks) best = Math.min(best, (x - q.p[0]) ** 2 + (y - q.p[1]) ** 2); return 3 - Math.sqrt(best) * 0.75; }, bevel: 0.5, lip: 0.3, z: 10, step: 1, drop: 0.8 }) + el(vein, 'fill="none" stroke="#3a1a04" stroke-width=".5" stroke-opacity=".8"');
  };
  const branch = (s: 1 | -1): string => {
    const pts: Pt[] = [[150, 397], [184, 391], [215, 373], [236, 346], [241, 317], [231, 293], [210, 278]];
    const ks = spine(s > 0 ? pts : flipPts(pts), 61);
    let out = plate(ribbon(ks, (u) => 1.7 - 0.8 * u), { metal: { tint: [0.92, 0.52, 0.12], matte: 0.24, own: 0.8 }, open: () => 0.6, form: rod(ks, () => 1.8), bevel: 0.4, z: 8, step: 1, drop: 0.7 });
    for (let i = 5; i < 58; i += 5) { const len = (15.6 - i * 0.08) * (1 + 0.1 * Math.sin(i * 1.7)); out += leaf(ks[i]!, -32 - 5 * Math.sin(i), len, 3.1) + leaf(ks[Math.min(60, i + 2)]!, 32 + 5 * Math.cos(i * 1.3), len * 0.9, 2.9); }
    return out;
  };
  const knot = plate('M134 397Q142 388 150 391Q158 388 166 397Q158 406 150 402Q142 406 134 397Z', { form: dome([150, 397], [17, 9], 5), bevel: 0.9, z: 18, step: 0.9, drop: 0.9 }) + gem(150, 396.6, 3.8);
  const laurel = branch(1) + branch(-1) + knot;

  // ---- a cabeça, de trás para a frente
  let layer = 0;
  const lit = (d: string, o = 1): string => { const id = `${P}-luz${layer++}`; return `<g id="${id}">${d}</g>` + (['frio', 'quente'] as const).map((n) => `<g mask="url(#${P}-m-${n})" opacity="${o}"><use href="#${id}" filter="url(#${P}-beira-${n})"/></g>`).join(''); };
  const HATS = LOBE + mirror(LOBE) + MID;
  const sombra = `<g transform="translate(5 8)">${soft(HATS + disc(cx, cy, R) + RUFF, '#000', 0.75, 'b6')}</g>`;
  const aura = el(HATS, `fill="none" stroke="#ffb850" stroke-width="3.4" stroke-opacity=".5" filter="url(#${P}-b3)"`);
  const corpo =
    laurel + lining.body + neck + aura + lit(side(1)) + lit(side(-1)) + pair(EDGE_L, 44, 1.8) + pair(HEM_L, 44, 1.8) + pair(SEAM_L, 44, 1.5) + cast(MID, 0.85) + lit(mid) + cord(spine([[109.4, 141], [117.6, 110], [132, 86], [146, 70]], 44), 1.8) + cord(spine(flipPts([[109.4, 141], [117.6, 110], [132, 86], [146, 70]]), 44), 1.8) + cord(spine([[150, 78], [150, 110], [150, 150]], 40), 1.6) +
    sewn + bells + cast(TURN, 0.9) + soft(TURN, '#000', 0.5, 'b3') + soft(ribbon(joint, () => 3.4), '#000', 0.7, 'b2') + lit(toque) + cord(joint, 1.2) + cast(disc(cx, cy, R), 0.6) + lit(face, 0.8) + tiara + drops + cast(RUFF, 0.75) + lit(ruff) + seams + hem + trims + studs;
  const figura = group(`${P}-artefato-sombra`, sombra) + group(`${P}-artefato-corpo`, corpo);

  const defs = `
${blurs(P)}
${dust.defs}${smith.defs()}${defs0}
${radial(`${P}-fundo`, [140, 214], 300, [[0, '#3a1216'], [0.4, '#1a070c'], [1, '#040103']])}
${radial(`${P}-foco`, [126, 232], 150, [[0, '#ffcf80', 0.6], [0.34, '#c06a26', 0.36], [0.68, '#5a1612', 0.14], [1, '#4a1010', 0]])}
${radial(`${P}-vela`, [10, 330], 170, [[0, '#ffb450', 0.3], [0.4, '#a04414', 0.14], [1, '#5a1810', 0]])}
${radial(`${P}-frio`, [276, 70], 150, [[0, '#5a78c8', 0.3], [0.5, '#2a3a78', 0.12], [1, '#1a2450', 0]])}
${linear(`${P}-fio`, [0, 90], [0, 400], [[0, '#ffe9a4'], [0.5, '#f0bc54'], [1, '#d89a34']])}
<radialGradient id="${P}-perola" cx=".34" cy=".36" r=".78"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f0e2d2"/><stop offset=".84" stop-color="#a08a80"/><stop offset="1" stop-color="#c8ccea"/></radialGradient>
<radialGradient id="${P}-gota" cx=".36" cy=".6" r=".72"><stop offset="0" stop-color="#ff7a88"/><stop offset=".34" stop-color="#d8142e"/><stop offset="1" stop-color="#3a020a"/></radialGradient>
<pattern id="${P}-damasco" patternUnits="userSpaceOnUse" width="50" height="60"><path d="${fleur(25, 26, 1.1)}${fleur(0, 56, 0.7)}${fleur(50, 56, 0.7)}${fleur(0, -4, 0.7)}${fleur(50, -4, 0.7)}" fill="#e0b050"/></pattern>
${radial(`${P}-damasco-m`, [110, 230], 220, [[0, '#fff', 1], [0.6, '#fff', 0.42], [1, '#fff', 0.06]])}
<mask id="${P}-damasco-mk" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-damasco-m)"/></mask>
<filter id="${P}-pelo" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-louca" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".62"/></filter>
${([['frio', -1.3, 1, '#c4d4ff', 0.75], ['quente', 1.3, -0.9, '#ffd694', 0.7]] as const).map(([n, dx, dy, c, o]) => `<filter id="${P}-beira-${n}" primitiveUnits="userSpaceOnUse" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer><feOffset in="a" dx="${dx}" dy="${dy}" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".45"/><feComposite in2="a" operator="in" result="c"/><feFlood flood-color="${c}" flood-opacity="${o}"/><feComposite in2="c" operator="in"/></filter>`).join('')}
<linearGradient id="${P}-lado-d" gradientUnits="userSpaceOnUse" x1="120" y1="240" x2="250" y2="130"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${P}-m-frio" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-lado-d)"/></mask>
<linearGradient id="${P}-lado-e" gradientUnits="userSpaceOnUse" x1="180" y1="180" x2="50" y2="250"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${P}-m-quente" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-lado-e)"/></mask>`;

  // ---- fundo: o escuro, o damasco de ouro apagado, o clarão atrás da cabeça, a vela de um lado e o frio do outro
  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-fundo)"/><rect width="300" height="420" fill="url(#${P}-damasco)" opacity=".13" mask="url(#${P}-damasco-mk)"/>` + ['foco', 'vela', 'frio'].map((n) => `<rect width="300" height="420" fill="url(#${P}-${n})"${n === 'foco' ? '' : ' style="mix-blend-mode:screen"'}/>`).join('');
  const fundoMeio = `<g filter="url(#${P}-b3)">${bokeh(7071, 34, 10, 40, 290, 410, ['#ffd870', '#ff9a5a', '#fff0c0'], 3, 11, 0.16)}</g><circle cx="150" cy="194" r="128" fill="none" stroke="#e0b050" stroke-width="1" stroke-opacity=".26"/><circle cx="150" cy="194" r="133" fill="none" stroke="#e0b050" stroke-width=".6" stroke-opacity=".18" stroke-dasharray="1 5"/>`;

  // ---- efeitos: poeira de ouro na luz da vela e alguns brilhos maiores
  let big = '';
  for (let i = 0; i < 6; i++) { const [x, y] = [between(r, 30, 270), between(r, 60, 390)]; if (Math.hypot(x - cx, y - cy) < 62) continue; big += `<path d="${star8(x, y, between(r, 3, 5.4), 0.6, 4)}" fill="#fff4c8" fill-opacity="${f(between(r, 0.3, 0.7))}"/>`; }
  const efeitos = `<g fill="#ffe2a0" opacity=".8">${motes(7073, 70, 130, 230, 140, 180, 0.25, 0.9)}</g>` + big + dust.body;

  return { defs, fundo: group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio), figura, primeiroPlano: '', efeitos };
}

export const bufaoReal: CardSpec = {
  deck: 'real',
  file: 'coringa-bufao-real',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A cabeça do Coringa do jogo como bufão da corte: chapéu de guizos de veludo carmim e negro bordado a ouro, diadema e gola de ouro e rubis.',
  crest: 'coroa',
  draw,
};
