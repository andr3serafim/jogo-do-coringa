/**
 * Raça Bestial, a relíquia do A: a Armadilha de Ferro (faixa 3). Uma armadilha de caça aberta no chão da mata, com as duas arcadas de dentes, as
 * molas dos lados, a corrente e, de isca, um âmbar aceso no prato. As folhas do outono a escondem em parte.
 *
 * As peças são pontos no espaço (X para o lado, Y para quem olha, Z para cima), giradas e projetadas por `pr`: é isso que faz as arcadas, as
 * molas e o prato concordarem na perspectiva. O ferro é frio e enferruja nos cantos; os dentes, gastos, brilham na ponta.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { el, move, place, ribbon, round, spine } from '../egito/comum.ts';
import { dome, type Height, type Scene } from '../armadura.ts';
import { fbm, grain } from '../natureza.ts';
import { type Vec } from '../pelo.ts';
import { bench, type Piece } from '../talha.ts';
import { amber, blades, blend, bole, glade, NIGHT, rocky } from './comum.ts';

const P = 'ba';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** O meio da armadilha na carta, a altura da câmera e o giro da peça no chão. */
const [CX, CY, TILT, YAW] = [143, 226, rad(41), rad(-14)];
const pr = (X: number, Y: number, Z = 0): Pt => {
  const [a, b] = [X * Math.cos(YAW) - Y * Math.sin(YAW), X * Math.sin(YAW) + Y * Math.cos(YAW)];
  return [CX + a, CY + b * Math.sin(TILT) - Z * Math.cos(TILT)];
};
/** O raio das arcadas, a largura e a meia espessura do ferro, a altura do chão e quanto cada arcada se levanta. */
const [R, W, H, Z0, OPEN] = [79, 10.5, 3.6, 7, rad(14)];
/** Um ponto da arcada (`s` = 1 na frente, -1 atrás): o ângulo de ponta a ponta, o raio e a altura fora do plano dela. */
const jaw = (s: 1 | -1, a: number, q: number, h: number): Pt => { const [x, d] = [q * Math.cos(a), q * Math.sin(a)]; return pr(x, s * (d * Math.cos(OPEN) - h * Math.sin(OPEN)), Z0 + d * Math.sin(OPEN) + h * Math.cos(OPEN)); };
const path = (pts: readonly Pt[], close = true): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + (close ? 'Z' : '');
const sweep = (n: number, from: number, to: number, at: (v: number) => Pt): Pt[] => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n));
/** A inclinação de uma face deitada, como a câmera a vê. */
const FLAT: Height = (_x, y) => y * 0.95;

const IRON: Scene = {
  sky: [0.12, 0.17, 0.19],
  ground: [0.07, 0.045, 0.03],
  horizon: 0.35,
  windows: [
    { dir: [-0.5, -0.72, 0.5], wide: 0.62, color: [2.5, 2.5, 2.3] },
    { dir: [0.9, -0.2, 0.2], wide: 0.6, color: [0.5, 0.8, 0.86] },
    { dir: [0.05, 0.92, 0.3], wide: 0.6, color: [0.7, 0.32, 0.1] },
  ],
};

/** O dente é mais polido e pega a lua em cheio. */
const EDGE: Scene = { ...IRON, windows: [{ dir: [-0.5, -0.72, 0.5], wide: 0.62, color: [3.7, 3.9, 3.9] }, ...(IRON.windows ?? []).slice(1)] };

function draw() {
  const r = rng(7701);
  const scene = glade(P, { moon: [138, 120], reach: 190, bright: 0.85, zones: 'vm', seed: 31, mist: 120 });
  const shop = bench(P, { scene: NIGHT });
  const [wear, blot] = [fbm(43, 4), fbm(44, 3)];
  const BAIT = pr(0, 0, 21);
  const warm = (reach: number, k: number): NonNullable<Piece['glow']> => (x, y) => { const q = Math.hypot(x - BAIT[0], (y - BAIT[1]) * 1.25) / reach; const e = k * Math.exp(-q * q); return [e * 1.6, e * 0.62, e * 0.12]; };

  // ---- o ferro: frio, com a ferrugem em manchas
  // Ferro velho: a ferrugem está em toda parte, mais forte aqui e ali; o grão miúdo vem do filtro `-ferro`.
  const rust = (x: number, y: number, more = 0): number => clamp(0.28 + blot(x / 12, y / 12) * 0.8 + wear(x / 2.2, y / 2.2) * 0.45 + more * 0.7);
  const metal = (more = 0): Pick<Piece, 'tint' | 'matte' | 'own' | 'grit' | 'scene'> => ({
    tint: (x, y): Vec => blend(blend([0.34, 0.345, 0.35], [0.18, 0.185, 0.19], wear(x / 5, y / 5) + 0.5), blend([0.5, 0.17, 0.034], [0.2, 0.066, 0.018], wear(x / 2.4, y / 2.4) + 0.5), rust(x, y, more)),
    matte: (x, y) => 0.14 + 0.6 * rust(x, y, more), own: 0.42, grit: (x, y) => wear(x / 2.6, y / 2.6) * (0.4 + 1.1 * rust(x, y, more)) - 0.5 * rust(x, y, more), scene: IRON,
  });
  const face = (pts: readonly Pt[], o: Omit<Piece, 'tint'> & { more?: number }): string => shop.carve(path(pts), { ...metal(o.more), form: FLAT, bevel: 1.2, lip: 0.55, z: 10, step: 1.2, tones: 9, drop: 0.6, fall: [0.6, 1.8], edge: 0.7, ...o });
  const round3: Height = (x, y) => 40 * Math.sqrt(Math.max(0.04, 1 - ((x - CX) / 82) ** 2)) + y * 0.1;

  const iron = (body: string): string => `<g filter="url(#${P}-ferro)">${body}</g>`;

  // ---- as arcadas
  const A0 = rad(3), A1 = rad(177);
  const plate = (s: 1 | -1): string => {
    const top = [...sweep(44, A0, A1, (a) => jaw(s, a, R, H)), ...sweep(44, A1, A0, (a) => jaw(s, a, R - W, H))];
    const q = s > 0 ? R : R - W;
    const wall = [...sweep(44, A0, A1, (a) => jaw(s, a, q, H)), ...sweep(44, A1, A0, (a) => jaw(s, a, q, -H))];
    return (
      face(wall, { form: s > 0 ? round3 : (x, y) => -round3(x, y) * 0.5, open: () => (s > 0 ? 0.8 : 0.6), more: 0.25, drop: s > 0 ? 0.95 : 0.8, fall: [2, 6], blur: 'b3', glow: warm(60, s > 0 ? 0.04 : 0.26) }) +
      face(top, { drop: 0, bevel: 1.6, lip: 0.8, glow: warm(54, 0.1) }) +
      // A quina que o uso poliu.
      el(path(sweep(44, A0 + 0.1, A1 - 0.1, (a) => jaw(s, a, s > 0 ? R - 0.6 : R - 0.8, H)), false), `fill="none" stroke="#e8f4f0" stroke-opacity="${s > 0 ? 0.5 : 0.3}" stroke-width=".8" filter="url(#${P}-b05)"`) +
      // Os rebites entre os dentes.
      Array.from({ length: 8 }, (_, i) => { const p = jaw(s, rad(29 + i * 17.43), R - W / 2, H); return shop.carve(round(p[0], p[1], 1.9, 1.5), { ...metal(0.2), form: dome(p, [2, 1.6], 1.8), bevel: 0.2, z: 16, step: 0.8, drop: 0.8, fall: [0.4, 0.9] }); }).join('')
    );
  };
  const tooth = (s: 1 | -1, i: number): string => {
    const a = rad(20.3 + i * 17.43);
    const da = 8.4 / R;
    const long = (s > 0 ? 30 : 36) + 2.6 * Math.sin(i * 2.3 + s);
    const tip = jaw(s, a + 0.02 * Math.sin(i * 1.7), R - W / 2, H + long);
    const [b0, b1] = [jaw(s, a - da, R - W / 2, H), jaw(s, a + da, R - W / 2, H)];
    const heel = jaw(s, a, s > 0 ? R - 1 : R - W + 1, H);
    const [ax, ay] = [tip[0] - heel[0], tip[1] - heel[1]];
    const l = Math.hypot(ax, ay) || 1;
    const lean = (k: number): string => `${f(tip[0] + k)} ${f(tip[1] + 0.8)}`;
    const mid = (p: Pt, k: number): string => `${f(p[0] + (tip[0] - p[0]) * 0.5 + k)} ${f(p[1] + (tip[1] - p[1]) * 0.5)}`;
    const out = Math.sign(b1[0] - b0[0]) || 1;
    // A base arredondada, os lados um pouco côncavos e a ponta gasta.
    const d = `M${f(b0[0])} ${f(b0[1])}Q${mid(b0, 0.9 * out)} ${lean(-0.5 * out)}L${lean(0.5 * out)}Q${mid(b1, -0.9 * out)} ${f(b1[0])} ${f(b1[1])}Q${f(heel[0])} ${f(heel[1] + 1.6)} ${f(b0[0])} ${f(b0[1])}Z`;
    const far = (x: number, y: number): number => clamp(((x - heel[0]) * ax + (y - heel[1]) * ay) / (l * l));
    return shop.carve(d, {
      ...metal(), scene: EDGE, tint: (x, y): Vec => { const u = far(x, y); return blend(blend([0.74, 0.79, 0.82], [0.56, 0.6, 0.63], wear(x / 3, y / 3) + 0.4), blend([0.27, 0.088, 0.024], [0.11, 0.036, 0.014], wear(x / 2, y / 2) + 0.4), clamp(0.95 - u * 2.5 + wear(x / 2.2, y / 6) * 0.9)); },
      matte: (x, y) => 0.62 - 0.4 * far(x, y),
      form: (x, y) => -Math.abs(((x - heel[0]) * -ay + (y - heel[1]) * ax) / l) * 1.35 + ((x - heel[0]) * -ay + (y - heel[1]) * ax) / l * 0.12, bevel: 0.7, lip: 0.4, z: 18, step: 0.95, tones: 11, drop: 0.7, fall: [1.6, 3], blur: 'b1',
      glow: warm(58, s > 0 ? 0.2 : 0.5), edge: 0.6,
    });
  };
  // O ferro é áspero; o dente, liso: o grão fica só na arcada.
  const arcade = (s: 1 | -1): string => iron(plate(s)) + [4, 3, 5, 2, 6, 1, 7, 0, 8].map((i) => tooth(s, i)).join('');

  // ---- as molas: uma lâmina dobrada de cada lado, com o olho que abraça a dobradiça
  const spring = (s: 1 | -1): string => {
    const [x0, x1] = [R - 4, R + 41];
    const up = (t: number): number => 17 - 11 * t ** 1.6 + 3 * Math.sin(Math.PI * t);
    const half = (t: number): number => 8.4 - 2 * Math.sin(Math.PI * t) + 1.2 * t;
    const bar = (z: (t: number) => number): Pt[] => [...sweep(16, 0, 1, (t) => pr(s * (x0 + (x1 - x0) * t), -half(t), z(t))), ...sweep(16, 1, 0, (t) => pr(s * (x0 + (x1 - x0) * t), half(t), z(t)))];
    const lip = (z: (t: number) => number, h: number): Pt[] => [...sweep(16, 0, 1, (t) => pr(s * (x0 + (x1 - x0) * t), half(t), z(t))), ...sweep(16, 1, 0, (t) => pr(s * (x0 + (x1 - x0) * t), half(t), z(t) - h))];
    const bend = [...sweep(12, -1, 1, (t) => pr(s * (x1 + 7 * Math.sqrt(1 - t * t)), t * half(1), up(1))), ...sweep(12, 1, -1, (t) => pr(s * (x1 + 7 * Math.sqrt(1 - t * t)), t * half(1), -1))];
    const eye = (q: number, z: number, back = false): Pt[] => sweep(40, 0, back ? -360 : 360, (d) => pr(s * (R - 1) + q * Math.cos(rad(d)), q * 1.02 * Math.sin(rad(d)), z));
    return (
      face(bar(() => 0), { open: () => 0.4, more: 0.4, drop: 0.95, fall: [2, 5], blur: 'b3' }) + face(lip(() => 1, 3), { form: (_x, y) => -y, open: () => 0.4, drop: 0 }) +
      face(bend, { form: (x) => -s * Math.abs(x - pr(s * x1, 0)[0]) * 0.9, open: () => 0.7, more: 0.2, drop: 0 }) +
      face(bar(up), { form: (x, y) => FLAT(x, y) - 0.3 * s * (x - pr(s * R, 0)[0]) * 0.6, drop: 0.95, fall: [0, 7], blur: 'b2', bevel: 1.8, lip: 0.9 }) + face(lip(up, 3.2), { form: (_x, y) => -y, open: () => 0.66, drop: 0, more: 0.2 }) +
      el(path(sweep(16, 0.03, 0.97, (t) => pr(s * (x0 + (x1 - x0) * t), half(t) - 0.5, up(t))), false), `fill="none" stroke="#e8f4f0" stroke-opacity=".5" stroke-width=".8" filter="url(#${P}-b05)"`) +
      shop.carve(path(eye(13, 18)) + path(eye(7.4, 18, true)), { ...metal(0.1), form: FLAT, bevel: 1.6, lip: 0.8, z: 14, step: 1.1, tones: 9, drop: 0.9, fall: [0.6, 4], blur: 'b2' })
    );
  };
  // A dobradiça: um pino grosso, com a cabeça gasta, no meio de cada olho.
  const pin = (s: 1 | -1): string => {
    const [a, b] = [pr(s * (R - 1), 0, 25), pr(s * (R - 1), 0, 6)];
    return face([[a[0] - 5, a[1]], [a[0] + 5, a[1]], [b[0] + 5, b[1]], [b[0] - 5, b[1]]], { form: (x) => 5 * Math.sqrt(Math.max(0.05, 1 - ((x - a[0]) / 5.2) ** 2)), more: 0.2, open: () => 0.8, z: 20 }) + shop.carve(round(a[0], a[1], 6.4, 4.6), { ...metal(), form: dome(a, [7, 5], 3.6), bevel: 1, lip: 0.6, z: 26, step: 0.9, drop: 0.8, fall: [0.4, 1.6] });
  };

  // ---- a cruz de ferro, o prato e a isca
  const cross = (x0: number, y0: number, x1: number, y1: number, w: number): string => { const l = Math.hypot(x1 - x0, y1 - y0); const [nx, ny] = [(-(y1 - y0) / l) * w, ((x1 - x0) / l) * w]; return face([pr(x0 + nx, y0 + ny, 3), pr(x1 + nx, y1 + ny, 3), pr(x1 - nx, y1 - ny, 3), pr(x0 - nx, y0 - ny, 3)], { more: 0.35, open: () => 0.75, drop: 0.95, fall: [1, 4], blur: 'b2', glow: warm(44, 0.16) }); };

  // O braço de trás passa por baixo da arcada e só acaba do outro lado dela.
  const [baseBack, base] = [cross(0, -R - 24, 0, 0, 6), cross(-R, 0, R, 0, 7) + cross(0, 0, 0, R - 18, 6)];
  // O prato é uma chapa quadrada de cantos cortados, com um rebite em cada um: redondo, lia como um olho.
  const slab = (q: number, z: number): Pt[] => ([[-1, -0.7], [-0.7, -1], [0.7, -1], [1, -0.7], [1, 0.7], [0.7, 1], [-0.7, 1], [-1, 0.7]] as const).map(([a, b]) => pr(a * q, b * q, z));
  const [s0, s1] = [slab(27, 13), slab(27, 8)];
  const pan =
    face([s0[7]!, s0[6]!, s0[5]!, s0[4]!, s1[4]!, s1[5]!, s1[6]!, s1[7]!], { form: (_x, y) => -y, open: () => 0.7, drop: 0.95, fall: [1, 7], blur: 'b3', glow: warm(40, 0.16) }) +
    face(s0, { drop: 0, bevel: 2.2, lip: 1, glow: warm(28, 0.36) }) + el(path(slab(21.4, 13)), 'fill="none" stroke="#0a0604" stroke-width="1" stroke-opacity=".7"') + el(path(slab(20.8, 12.6)), 'fill="none" stroke="#ffd89a" stroke-width=".6" stroke-opacity=".5"') +
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = pr(a! * 19.6, b! * 19.6, 14); return shop.carve(round(p[0], p[1], 2.2, 1.7), { ...metal(0.1), form: dome(p, [2.3, 1.8], 2), bevel: 0.2, z: 18, step: 0.8, drop: 0.8, fall: [0.4, 1] }); }).join('');
  const stone = amber(P, 'isca', BAIT[0], BAIT[1] - 1, 11.4, 13, { bug: true, glow: 0.6 });
  const claws = [-150, -30, 90].map((deg) => { const a = rad(deg); const [p, q] = [pr(17 * Math.cos(a), 17 * Math.sin(a), 13), [BAIT[0] + Math.cos(a) * 10, BAIT[1] - 1 + Math.sin(a) * 11] as Pt]; const m: Pt = [(p[0] + q[0]) / 2 + Math.cos(a) * 3, (p[1] + q[1]) / 2 + Math.sin(a) * 2]; return shop.strap(spine([p, m, q], 16), (u) => 2.6 - 1.7 * u, { ...metal(0.1), z: 26, step: 0.85, drop: 0.8, fall: [0.5, 1.4], bevel: 0.7, glow: warm(30, 0.2) }); }).join('');

  // ---- a corrente: elos deitados e de pé, da mola da esquerda até a estaca
  const LINKS = spine([[pr(-(R + 46), 2, 0)[0] + 1, pr(-(R + 46), 2, 0)[1] + 4], [24, 296], [48, 318], [84, 326], [104, 348], [90, 374], [60, 381]], 200);
  const total = LINKS.reduce((s, k, i) => s + (i ? Math.hypot(k.p[0] - LINKS[i - 1]!.p[0], k.p[1] - LINKS[i - 1]!.p[1]) : 0), 0);
  const N = Math.round(total / 9.6);
  const links = Array.from({ length: N }, (_, i) => {
    const k = LINKS[Math.round(((i + 0.5) / N) * 199)]!;
    const m = place(k.p[0], k.p[1], (Math.atan2(k.t[1], k.t[0]) * 180) / Math.PI + 4 * Math.sin(i * 1.9));
    const loop = (a: number, b: number, back = false): string => { const q = Math.min(a, b); const e = a - q; return back ? `M${f(-e)} ${f(b)}L${f(e)} ${f(b)}C${f(a + q * 0.33)} ${f(b)} ${f(a + q * 0.33)} ${f(-b)} ${f(e)} ${f(-b)}L${f(-e)} ${f(-b)}C${f(-a - q * 0.33)} ${f(-b)} ${f(-a - q * 0.33)} ${f(b)} ${f(-e)} ${f(b)}Z` : `M${f(-e)} ${f(-b)}L${f(e)} ${f(-b)}C${f(a + q * 0.33)} ${f(-b)} ${f(a + q * 0.33)} ${f(b)} ${f(e)} ${f(b)}L${f(-e)} ${f(b)}C${f(-a - q * 0.33)} ${f(b)} ${f(-a - q * 0.33)} ${f(-b)} ${f(-e)} ${f(-b)}Z`; };
    const flat = i % 2 === 0;
    const d = flat ? move(loop(7.6, 5), m) + move(loop(4.8, 2.1, true), m) : move(loop(7.4, 2), m);
    const across = (x: number, y: number): number => (x - k.p[0]) * k.n[0] + (y - k.p[1]) * k.n[1];
    return { flat, art: shop.carve(d, { ...metal(0.1), form: (x, y) => { const s = across(x, y); return flat ? 2.4 * Math.cos((Math.abs(s) - 3.5) * 1.1) : 2.4 * Math.sqrt(Math.max(0.05, 1 - (s / 2.2) ** 2)); }, bevel: 1, lip: 0.6, z: 8, step: 0.95, tones: 8, drop: 0.9, fall: [1, 2.4], blur: 'b1', edge: 0.6 }) };
  });
  const chain = links.filter((l) => l.flat).map((l) => l.art).join('') + links.filter((l) => !l.flat).map((l) => l.art).join('');
  // A estaca: um toco de madeira cravado na terra, com o topo amassado pela marreta, a braçadeira de ferro e a argola onde a corrente prende.
  const wood = (dark: number) => (x: number, y: number): Vec => blend([0.3, 0.165, 0.075], [0.09, 0.042, 0.02], clamp(wear(x * 0.9, y / 16) * 1.1 + 0.45 + dark));
  const TOP: Pt = [46, 350];
  const post =
    shop.carve('M33.4 350C34 360 36 376 37.4 393L55 393C56 376 58 360 58.6 350C55 356 38 356 33.4 350Z', { tint: wood(0), form: (x) => 13 * Math.sqrt(Math.max(0.05, 1 - ((x - 46) / 13.4) ** 2)), grit: (x, y) => wear(x * 1.1, y / 14) * 1.5, matte: 0.8, open: (x) => 1.05 - 0.75 * clamp((x - 43) / 15), z: 10, step: 1, tones: 5, drop: 0.95, fall: [4, 5], blur: 'b3' }) +
    el([36.4, 38.6, 41, 43.4, 45.2, 47.8, 50, 52.4, 54.6, 56.4].map((x, i) => { const q = (y: number): number => x + ((46 - x) * (y - 352)) / 110 + 0.7 * Math.sin(y / 5 + i * 2.3); return `M${f(q(354))} ${f(354 + (i % 3) * 3)}L${f(q(362))} 362L${f(q(372))} 372L${f(q(380))} 380L${f(q(390))} ${f(390 - (i % 4) * 4)}`; }).join(''), 'fill="none" stroke="#140803" stroke-opacity=".7" stroke-width=".7" stroke-linejoin="round"') +
    el('M43 348.6L43.8 356L42.4 363L43.4 372L43 386L42.2 372L41.2 363L42.2 356Z', 'fill="#0a0402" fill-opacity=".9"') +
    shop.carve('M33 350L35 345.6L39 346.4L42 344L47 345L52 343.6L55 346L58.4 346.6L59 350.4C55 357 38 357 33 350Z', { tint: (x, y) => blend([0.52, 0.34, 0.17], [0.27, 0.15, 0.065], clamp(0.5 + 0.5 * Math.sin(Math.hypot((x - TOP[0]) / 1.1, (y - TOP[1]) * 2.1) * 1.5) + wear(x, y) * 0.6)), form: (x, y) => -0.2 * Math.hypot(x - TOP[0], (y - TOP[1]) * 2), matte: 0.8, bevel: 0.9, lip: 0.5, z: 16, step: 0.9, tones: 7, drop: 0 });
  const collar = shop.carve('M35 363.4C40 368.6 52 368.6 57.2 363.4L56.6 370.6C52 375.6 40.6 375.6 35.7 370.6Z', { ...metal(0.1), form: (x) => 13 * Math.sqrt(Math.max(0.05, 1 - ((x - 46) / 13.4) ** 2)), bevel: 1.1, lip: 0.7, z: 18, step: 0.9, tones: 9, drop: 0.9, fall: [0.6, 1.8] });
  const loopRing = shop.carve(round(55, 377.4, 6, 6.6) + 'M58.7 377.4A3.7 4.3 0 1 0 51.3 377.4A3.7 4.3 0 1 0 58.7 377.4Z', { ...metal(0.1), form: (x, y) => 2.4 * Math.cos((Math.hypot(x - 55, y - 377.4) - 5) * 1.2), bevel: 1, lip: 0.6, z: 22, step: 0.85, tones: 9, drop: 0.9, fall: [1, 2], blur: 'b1' });

  // ---- o chão da mata e as folhas do outono
  const horizon = (x: number): number => 150 + 5 * Math.sin(x * 0.045) + blot(x / 24, 4) * 10;
  const soil = Array.from({ length: 78 }, (_, i): Pt => [i * 4 - 4, horizon(i * 4 - 4)]);
  const patches = Array.from({ length: 70 }, () => { const y = 156 + r() ** 0.9 * 262; return `<ellipse cx="${f(r() * 300)}" cy="${f(y)}" rx="${f(between(r, 9, 30))}" ry="${f(between(r, 3, 10))}" fill="${r() < 0.5 ? '#2e3a1c' : '#2a1c12'}" fill-opacity="${f(between(r, 0.4, 0.9))}"/>`; }).join('');
  const earth = rocky(P, 'chao', {
    d: `${path(soil, false)}L304 424L-4 424Z`, ridge: '', seed: 37, cracks: [],
    body: `<rect y="130" width="300" height="292" fill="url(#${P}-terra)"/><g filter="url(#${P}-b3)">${patches}</g><rect y="130" width="300" height="292" fill="url(#${P}-breu)"/>`,
  });
  const LEAF = {
    faia: ['M0 0C4 -6 12 -8 21 0C12 7 4 6 0 0Z', 'M-4 0.6C5 -0.6 13 -0.6 20 0M5 -0.4L9 -4.6M9 -0.4L13 -4.4M13 -0.3L16.4 -3M5 0L9 4M9 0L13 4M13 0L16.4 2.8'],
    carvalho: ['M0 0C1 -4 4 -3 5 -5C7 -8 9 -4 11 -6C13 -9 16 -5 17 -5C20 -6 21 -2 24 0C21 2 20 6 17 5C16 5 13 9 11 6C9 4 7 8 5 5C4 3 1 4 0 0Z', 'M-5 0.6C5 -0.5 14 -0.5 23 0M6 -0.4L8 -4.6M12 -0.4L14 -5M17 -0.3L19 -3.4M6 0L8 4.6M12 0L14 5M17 0L19 3.4'],
    bordo: ['M0 0L3 -4L1 -9L7 -7L10 -13L13 -8L20 -10L18 -4L25 0L18 4L20 10L13 8L10 13L7 7L1 9L3 4Z', 'M-6 0.6C6 -0.4 14 -0.4 24 0M4 0L10 -12M4 0L10 12M6 0L19 -9M6 0L19 9'],
  } as const;
  const TONES = ['#8a4a1c', '#a45a1e', '#7a2e16', '#94702a', '#5e3a1c', '#6a2a18'];
  const leaf = (x: number, y: number, s: number, dim = 0): string => {
    const [d, veins] = LEAF[(['faia', 'carvalho', 'bordo', 'faia'] as const)[Math.floor(r() * 4)]!];
    // As folhas do chão achatam com a perspectiva.
    const [c, k] = [rad(r() * 360), 0.54];
    const lay = (q: string): string => q.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_a, u: string, v: string) => { const [px, py] = [Number(u) * s, Number(v) * s]; return `${f(x + px * Math.cos(c) - py * Math.sin(c))} ${f(y + (px * Math.sin(c) + py * Math.cos(c)) * k)}`; });
    const shape = lay(d);
    return `${el(shape, `fill="#010302" fill-opacity=".9" transform="translate(${f(2 * s)} ${f(3.4 * s)})" filter="url(#${P}-b1)"`)}<g filter="url(#${P}-folha)">${el(shape, `fill="${TONES[Math.floor(r() * TONES.length)]}"`)}</g>${dim ? el(shape, `fill="#040605" fill-opacity="${f(dim)}"`) : ''}${el(lay(veins), 'fill="none" stroke="#1a0c04" stroke-width=".6" stroke-opacity=".65"')}`;
  };
  /** Longe do campo do naipe as folhas acendem; nele, e no fundo, escurecem. */
  const dimAt = (x: number, y: number): number => clamp(0.2 + 0.5 * clamp((x - 150) / 50) * clamp((y - 270) / 30) + 0.5 * clamp((200 - y) / 40));
  // Elas se juntam em montes, com chão limpo entre eles.
  const HEAPS: readonly (readonly [number, number, number, number])[] = [[70, 300, 60, 16], [170, 306, 50, 12], [130, 392, 80, 18], [40, 200, 40, 12], [236, 196, 44, 12], [262, 300, 40, 26], [150, 292, 74, 9], [84, 344, 26, 12]];
  // Gravetos e pedrinhas: o chão da mata, e não um tapete.
  const twigs = Array.from({ length: 16 }, (_, i) => { const [x, y] = [r() * 290, 176 + r() * 236]; const s = (y - 90) / 260; const a = rad(r() * 360); const l = between(r, 12, 26) * s; const q = (t: number, k: number): Pt => [x + Math.cos(a) * l * t - Math.sin(a) * k, y + (Math.sin(a) * l * t + Math.cos(a) * k) * 0.7]; const d = ribbon(spine([q(0, 0), q(0.4, between(r, -2, 2)), q(1, between(r, -3, 3))], 14), (u) => (1.5 - u) * s) + (i % 2 ? ribbon(spine([q(0.45, 0), q(0.7, 5 * s)], 8), (u) => (0.9 - 0.7 * u) * s) : ''); const k = dimAt(x, y); return el(d, `fill="#010302" fill-opacity=".85" transform="translate(${f(1.4 * s)} ${f(2.2 * s)})" filter="url(#${P}-b05)"`) + `<g opacity="${f(1 - 0.7 * k)}">${el(d, 'fill="#4a3624"')}${el(d, `fill="none" stroke="#a89070" stroke-width=".5" stroke-opacity=".5" transform="translate(-.3 -.4)"`)}</g>`; }).join('');
  const stones = Array.from({ length: 22 }, () => { const [x, y] = [r() * 296, 172 + r() * 240]; const s = ((y - 90) / 260) * between(r, 1.6, 4.4); const k = dimAt(x, y); return `<ellipse cx="${f(x + s * 0.4)}" cy="${f(y + s * 0.5)}" rx="${f(s * 1.3)}" ry="${f(s * 0.8)}" fill="#010302" fill-opacity=".8" filter="url(#${P}-b05)"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 1.2)}" ry="${f(s * 0.78)}" fill="url(#${P}-seixo)" fill-opacity="${f(1 - 0.75 * k)}"/>`; }).join('');
  const bed = twigs + stones + Array.from({ length: 50 }, (_, i): Pt => { const [hx, hy, w, h] = HEAPS[i % HEAPS.length]!; const a = r() * 6.28; const q = Math.sqrt(r()); return [hx + Math.cos(a) * w * q, hy + Math.sin(a) * h * q]; }).sort((a, b) => a[1] - b[1]).map(([x, y]) => leaf(x, y, 0.26 + (y - 160) / 250, dimAt(x, y))).join('');
  // As que caíram em cima do ferro, e as que juntam na beira da frente.
  const strewn = [[70, 262, 0.72], [96, 286, 0.8], [206, 256, 0.7], [226, 246, 0.62], [30, 262, 0.7], [152, 294, 0.78], [184, 282, 0.7], [118, 296, 0.7], [250, 214, 0.55]].map(([x, y, s]) => leaf(x!, y!, s!, dimAt(x!, y!) * 0.6)).join('');
  const inside = [[108, 222, 0.5], [178, 206, 0.46], [128, 250, 0.52], [172, 242, 0.46]].map(([x, y, s]) => leaf(x!, y!, s!, 0.25)).join('');
  const tufts = blades(51, 60, (q) => { const x = q() * 300; return [x, horizon(x) + 5 + q() * 5]; }, { len: 26, w: 1 }) + blades(53, 34, (q) => [q() * 300, 412 + q() * 8], { len: 24, w: 1.3 });

  // A terra revolvida em volta da estaca.
  const mound = `<ellipse cx="47" cy="391" rx="19" ry="5.6" fill="#0c0906" filter="url(#${P}-b1)"/><ellipse cx="46" cy="395" rx="19" ry="5" fill="#2a2015" filter="url(#${P}-b1)"/>` + leaf(26, 396, 0.8) + leaf(56, 398, 0.74) + blades(54, 26, (q) => [28 + q() * 38, 396 + q() * 5], { len: 15, w: 0.9 });
  // As duas árvores de perto, com as raízes na terra, que fecham a clareira. A do canto do valor fica quase preta.
  const dusk: Height = (x, y) => (x < 150 ? clamp((y - 100) / 60, 0.08, 1) : clamp((y - 90) / 60, 0.14, 1));
  const tree = (line: readonly Pt[], w0: number, w1: number, seed: number, dim: number, sprout = false): string => bole(shop, { line, w0, w1, seed, dim, shade: dusk, sprout });
  const trees =
    tree([[16, -20], [22, 70], [16, 150], [-12, 206]], 19, 13, 13, 0.6) + tree([[18, 60], [26, 130], [36, 166], [62, 190]], 11, 6, 15, 0.7, true) +
    tree([[288, -20], [280, 70], [288, 146], [316, 200]], 18, 13, 17, 0.6) + tree([[284, 60], [278, 128], [272, 156], [256, 176]], 10, 6, 19, 0.6, true) + blades(57, 26, (q) => [40 + q() * 34, 190 + q() * 8], { len: 16, w: 0.9 }) + blades(58, 26, (q) => [246 + q() * 34, 176 + q() * 8], { len: 16, w: 0.9 });

  // As peças da bancada nascem antes dos `defs`, que guardam os recortes delas.
  const [backJaw, frontJaw] = [arcade(-1), arcade(1)];
  const sides = spring(1) + spring(-1);
  const pins = pin(1) + pin(-1);
  const hole = path([...sweep(40, A0, A1, (a) => jaw(1, a, R - 2, 0)), ...sweep(40, A1, A0, (a) => jaw(-1, a, R - 2, 0))]);

  const defs = `
${blurs(P)}${scene.defs}${stone.defs}${earth.defs}
<linearGradient id="${P}-terra" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="420"><stop offset="0" stop-color="#121c16"/><stop offset=".3" stop-color="#231d13"/><stop offset=".7" stop-color="#1e170f"/><stop offset="1" stop-color="#100c08"/></linearGradient>
<radialGradient id="${P}-seixo" cx=".34" cy=".26" r=".8"><stop offset="0" stop-color="#8a9088"/><stop offset=".5" stop-color="#4a4c44"/><stop offset="1" stop-color="#1a1a16"/></radialGradient>
<radialGradient id="${P}-breu" gradientUnits="userSpaceOnUse" cx="126" cy="250" r="210"><stop offset="0" stop-color="#030504" stop-opacity="0"/><stop offset=".5" stop-color="#030504" stop-opacity=".3"/><stop offset="1" stop-color="#030504" stop-opacity=".85"/></radialGradient>
<radialGradient id="${P}-clarao" gradientUnits="userSpaceOnUse" cx="${f(BAIT[0])}" cy="${f(BAIT[1])}" r="86" gradientTransform="translate(0 ${f(BAIT[1] * 0.32)}) scale(1 .68)"><stop offset="0" stop-color="#ffa63a" stop-opacity=".34"/><stop offset=".5" stop-color="#c8641a" stop-opacity=".16"/><stop offset="1" stop-color="#5a2408" stop-opacity="0"/></radialGradient>
${grain(`${P}-ferro`, 225, 61, { freq: '.6 .66', bump: 0.15, octaves: 3 })}
<filter id="${P}-folha" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.7" result="h"/><feDiffuseLighting in="h" surfaceScale="3.4" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="44"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.35" k2=".12" k3="0" k4="0" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>
${shop.defs()}`;
  const fundo = group(`${P}-fundo-longe`, scene.longe) + group(`${P}-fundo-meio`, scene.meio + earth.body + trees + tufts + `<ellipse cx="136" cy="250" rx="150" ry="74" fill="#8ab8a8" fill-opacity=".03" filter="url(#${P}-b12)"/>` + bed);
  const figura =
    group(`${P}-artefato-sombra`, el(path(sweep(60, 0, 360, (d) => pr(84 * Math.cos(rad(d)) + 5, 84 * Math.sin(rad(d)) + 8, 0))), `fill="#010302" fill-opacity=".46" filter="url(#${P}-b6)"`) + el(path(sweep(40, A0, A1, (a) => { const p = jaw(1, a, R + 2, 0); return [p[0] + 1, p[1] + 5]; }), false), `fill="none" stroke="#010201" stroke-opacity=".95" stroke-width="11" filter="url(#${P}-b3)"`) + `<g filter="url(#${P}-chao-g)">${el(hole, 'fill="#241a10" fill-opacity=".9"')}</g>` + el(hole, `fill="url(#${P}-clarao)"`)) +
    group(`${P}-artefato-corpo`, inside + iron(sides + baseBack) + backJaw + iron(base + pan)) +
    group(`${P}-artefato-luz`, stone.body + claws) +
    group(`${P}-artefato-detalhe`, iron(pins) + frontJaw + post + mound + iron(collar) + iron(chain) + iron(loopRing) + strewn);
  const efeitos = `<g fill="#ffc46a" filter="url(#${P}-b05)">${motes(821, 26, 143, 200, 80, 60, 0.4, 1.2)}</g><g fill="#e8fff4">${motes(822, 18, 150, 170, 110, 70, 0.3, 0.7)}</g>${scene.dust}`;
  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const armadilha: CardSpec = {
  deck: 'bestial',
  file: 'a-armadilha',
  key: 'A',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A Armadilha de Ferro: as duas arcadas de dentes abertas no chão da mata, com as molas, a corrente e um âmbar aceso de isca.',
  draw,
};
