/**
 * Bestiário 2, o Morcego-vampiro (faixa 1). Na boca de uma caverna, ele mergulha para quem olha, de asas abertas e assimétricas (a direita
 * em escorço), contra uma lua de sangue baixa que atravessa a membrana. O tronco é um relevo de massas com pelo (`pelo.ts`): pescoço de gola,
 * peito, ombro que vira braço. A membrana é pintada ponto a ponto: a lua por trás, as pregas que nascem no punho, a sombra dos ossos. A caverna
 * é pedra de verdade (`natureza.ts`), com estalactites que saem do teto e só a beira acesa. Os três cantos ficam no escuro da rocha.
 */
import { between, blurs, f, group, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calm, crack, el, film, linear, mirror, mix, move, place, radial, ramp, relief, ribbon, round, spine } from '../egito/comum.ts';
import { both, bulk, comb, fur, lighting, limb, linearOf, mass, within, type Lamp, type Part, type Vec } from '../pelo.ts';
import { hide, type Wet } from '../molhado.ts';
import { fbm, grain, pine, stone } from '../natureza.ts';

const P = 'b02';
const MOON: Pt = [150, 240];
const MOON_R = 64;

const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = Math.min(1, Math.max(0, k));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const spot = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

interface Wing {
  side: -1 | 1;
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  digits: readonly Pt[];
  leg: Pt;
}

const LEFT: Wing = { side: -1, shoulder: [133, 231], elbow: [105, 214], wrist: [76, 186], digits: [[12, 140], [15, 200], [40, 250], [94, 274]], leg: [140, 280] };
const RIGHT: Wing = { side: 1, shoulder: [167, 231], elbow: [187, 213], wrist: [210, 191], digits: [[283, 157], [287, 211], [266, 248], [222, 270]], leg: [160, 280] };

const quad = (a: Pt, c: Pt, b: Pt, n = 12): Pt[] => Array.from({ length: n }, (_, i): Pt => { const t = (i + 1) / n; return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]; });

/** O contorno da membrana: a borda da frente pelo braço, e os arcos entre a ponta de um dedo e a do seguinte. */
function outline(w: Wing): { poly: Pt[]; hem: Pt[] } {
  const [d2, d3, d4, d5] = w.digits as [Pt, Pt, Pt, Pt];
  const arc = (a: Pt, b: Pt, k: number): Pt[] => {
    const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return quad(a, [m[0] + (w.wrist[0] - m[0]) * k, m[1] + (w.wrist[1] - m[1]) * k], b);
  };
  const front: Pt[] = [w.shoulder, ...quad(w.shoulder, [(w.shoulder[0] + w.wrist[0]) / 2 - w.side * 4, w.wrist[1] + 10], w.wrist), ...quad(w.wrist, [(w.wrist[0] + d2[0]) / 2, Math.min(w.wrist[1], d2[1]) - 2], d2)];
  const hem: Pt[] = [d2, ...arc(d2, d3, 0.3), ...arc(d3, d4, 0.3), ...arc(d4, d5, 0.34), ...arc(d5, w.leg, 0.24)];
  return { poly: [...front, ...hem.slice(1), [w.leg[0] - w.side * 6, w.leg[1] - 10], [w.shoulder[0] - w.side * 5, w.shoulder[1] + 14]], hem };
}
const path = (pts: readonly Pt[], close = true): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + (close ? 'Z' : '');

/** O lugar do ponto na asa: entre quais dedos (`i`), quanto do leque (`t`) e quanto do punho à borda (`s`). */
function fan(w: Wing): (x: number, y: number) => { i: number; t: number; s: number; gap: number } {
  const rays = [...w.digits, w.leg, w.shoulder];
  const ang = (p: Pt): number => Math.atan2(w.wrist[1] - p[1], (p[0] - w.wrist[0]) * w.side);
  const base = ang(rays[0]!);
  const turn = (a: number): number => (((base - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const as = rays.map((p) => turn(ang(p)));
  const len = rays.map((p) => Math.hypot(p[0] - w.wrist[0], p[1] - w.wrist[1]));
  return (x, y) => {
    let a = turn(ang([x, y]));
    if (a > Math.PI * 1.7) a = 0;
    const d = Math.hypot(x - w.wrist[0], y - w.wrist[1]);
    let i = 0;
    while (i < as.length - 2 && a > as[i + 1]!) i++;
    const t = clamp((a - as[i]!) / (as[i + 1]! - as[i]! || 1));
    const L = len[i]! * (1 - t) + len[i + 1]! * t;
    return { i, t, s: d / L, gap: Math.min(a - as[i]!, as[i + 1]! - a) * d };
  };
}

/** A luz: o céu de crepúsculo na frente, o clarão baixo da lua, e a lua por trás, que só pega nas beiras. */
const LAMPS: Lamp[] = [
  { dir: [-0.62, -0.6, 0.5], color: [1.15, 0.96, 1.08], wrap: 0.1, gloss: 0.1, shadow: 0.9 },
  { dir: [0.1, 0.9, 0.3], color: [1.2, 0.42, 0.2], wrap: 0.1, tight: 1.3, gloss: 0.05, shadow: 0.5 },
  { dir: [-0.98, 0.1, 0.04], color: [6.4, 2.7, 1.2], wrap: 0.06, tight: 1.1, gloss: 0.05, shadow: 0, rim: 3.4, halo: 0.05 },
  { dir: [0.98, 0.1, 0.04], color: [6.4, 2.7, 1.2], wrap: 0.06, tight: 1.1, gloss: 0.05, shadow: 0, rim: 3.4, halo: 0.05 },
];
const AMBIENT: Vec = [0.13, 0.1, 0.12];

function draw() {
  const r = rng(202);
  const zones = calm(P, '#040203', 0.94);
  const dust = film(`${P}-grao`, 22, 0.1);
  const pair = (d: string, attrs: string): string => el(d, attrs) + el(mirror(d), attrs);

  // ---- a caverna: a borda da boca em cada lado, as estalactites e o chão
  const rag = fbm(31, 4);
  const spikes: { x: number; w: number; tip: number }[] = [];
  const roof = (x: number): number => 62 + ((x - 150) / 150) ** 2 * 62 + rag(x / 24, 1) * 16;
  for (let x = 2; x < 300; x += between(r, 8, 17)) {
    const near = 1 - Math.min(1, Math.abs(x - 150) / 150);
    const len = between(r, 12, 52) * (1 - near * 0.45) + (r() < 0.18 ? 20 : 0);
    spikes.push({ x, w: between(r, 3.6, 7) + len * 0.06, tip: roof(x) + len });
  }
  const wallL = (y: number): number => 32 + Math.sin(y * 0.034 + 0.6) * 9 + rag(3, y / 17) * 17 + Math.max(0, y - 312) * 0.3 + Math.max(0, 150 - y) * 0.16;
  const wallR = (y: number): number => 268 - Math.sin(y * 0.031 + 2) * 8 + rag(9, y / 17) * 17 - Math.max(0, y - 312) * 0.3 - Math.max(0, 150 - y) * 0.16;
  const mounds = [[70, 28, 10], [96, 13, 8], [214, 32, 12], [240, 17, 9], [128, 9, 8]] as const;
  const ground = (x: number): number => {
    return 370 - Math.cos(((x - 150) / 150) * 1.5) * 20 + rag(x / 15, 40) * 15 + rag(x / 6, 60) * 3;
  };
  /** Quanto o ponto está dentro da pedra (0 na borda) e para onde a borda olha. */
  const rockAt = (x: number, y: number): { d: number; out: Pt } => {
    let best = { d: -1e9, out: [0, 1] as Pt };
    const put = (d: number, out: Pt): void => {
      if (d > best.d) best = { d, out };
    };
    put(roof(x) - y, [0, 1]);
    put(wallL(y) - x, [1, 0]);
    put(x - wallR(y), [-1, 0]);
    put(y - ground(x), [0, -1]);
    return best;
  };
  const cave = stone({
    seed: 61,
    where: (x, y) => rockAt(x, y).d > 0,
    box: [-3, -3, 303, 423],
    form: (x, y) => {
      const { d, out } = rockAt(x, y);
      const k = clamp(1 - d / 26) ** 1.4;
      return [out[0] * k * 1.6 + rag(x / 26, y / 26) * 0.5, out[1] * k * 1.6 + rag(x / 26 + 40, y / 26) * 0.5, 0.45 + (1 - k) * 0.6];
    },
    // A lua está atrás: a pedra só acende onde vira para ela.
    suns: [{ at: [MOON[0], MOON[1], -46], reach: 105, color: [2.6, 0.95, 0.46] }, { dir: [0.05, -0.2, 0.95], color: [0.075, 0.056, 0.06] }],
    ambient: [0.032, 0.025, 0.028],
    tint: (x, y) => {
      const t = blend(linearOf('#a08078'), linearOf('#74605a'), 0.5 + rag(x / 34, y / 34));
      const k = 1 - 0.84 * clamp((rockAt(x, y).d - 2) / 22);
      return [t[0] * k, t[1] * k, t[2] * k];
    },
    cell: 42,
    tall: 1,
    tilt: 1.45,
    crack: 0.9,
    rough: 0.42,
    step: 1.5,
    haze: `${P}-junta`,
  });
  // O recorte da boca: raios que saem do meio e param na primeira pedra. É ele que dá a beira nítida e o fio da lua.
  const hole: Pt[] = Array.from({ length: 520 }, (_, i): Pt => {
    const a = (i / 520) * Math.PI * 2;
    let d = 60;
    while (d < 330 && rockAt(150 + Math.cos(a) * d, 232 + Math.sin(a) * d).d <= 0) d += 0.7;
    return [150 + Math.cos(a) * d, 232 + Math.sin(a) * d];
  });
  const mouthOf = path(hole);
  /** Uma estalagmite, com a mesma pedra: larga no pé, com anéis, a ponta gasta. */
  const mound = ([cx, h, w]: (typeof mounds)[number]): string => {
    const foot = ground(cx) + 14;
    const n = 12;
    const side = (k: -1 | 1): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const u = i / n; return [cx + k * (w * ((1 - u) ** 1.35 * 1.05 + 0.05) + (i < n ? rag(cx + k * 5, i * 0.8) * 1.3 * (1 - u) : 0)), foot - (h + 14) * u]; });
    return `<g filter="url(#${P}-gelo-${cx < 150 ? 'e' : 'd'})">${el(smooth([...side(-1), ...side(1).reverse()], true, 0.8), `fill="url(#${P}-pe)"`)}</g>`;
  };
  /** Uma estalactite: nasce larga no teto, em sino, com anéis, e afina até a gota. */
  const spike = (s: { x: number; w: number; tip: number }): string => {
    const top = roof(s.x) - 12;
    const n = 14;
    const lean = between(r, -2.4, 2.4);
    const at = (i: number, k: -1 | 1): Pt => {
      const u = i / n;
      const hw = s.w * ((1 - u) ** 1.15 * 0.8 + 0.16 * (1 - u)) + Math.max(0, 1 - u * 3.4) ** 1.6 * 3.4 + (i && i < n ? rag(s.x + k * 3, i * 0.9) * 0.9 : 0);
      return [s.x + lean * u * u + k * Math.max(i === n ? 0 : 0.35, hw), top + (s.tip - top) * u];
    };
    const side = (k: -1 | 1): Pt[] => Array.from({ length: n + 1 }, (_, i) => at(i, k));
    return `<g filter="url(#${P}-gelo-${s.x < 150 ? 'e' : 'd'})">${el(smooth([...side(-1), ...side(1).reverse()], true, 0.8), `fill="url(#${P}-teto)"`)}</g>`;
  };
  const rootLine = `M-10 ${f(roof(-10) + 3)}` + Array.from({ length: 41 }, (_, i) => `L${f(-10 + i * 8)} ${f(roof(-10 + i * 8) + 3)}`).join('');
  const hang = [...spikes].sort((a, b) => a.tip - b.tip).map(spike).join('');
  const drops = spikes.filter((s) => s.tip > 112 && s.x > 40 && s.x < 262).slice(0, 5).map((s, i) => `<ellipse cx="${f(s.x)}" cy="${f(s.tip + 3 + (i % 3) * 7)}" rx=".8" ry="1.3"/>`).join('');

  // ---- as asas
  const pleat = fbm(17, 3);
  const glow = (x: number, y: number): number => {
    const d = Math.hypot(x - MOON[0], y - MOON[1]);
    return 1 / (1 + Math.exp((d - MOON_R) / 5)) * 0.62 + Math.exp(-((d / 112) ** 2)) * 0.34;
  };
  const ember = linearOf('#ff9450');
  const blood = linearOf('#a02418');
  const hideColor = linearOf('#4a2c34');
  const wingOf = (w: Wing): { skin: string; bones: string } => {
    const id = w.side < 0 ? 'e' : 'd';
    const { poly, hem } = outline(w);
    const where = fan(w);
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const wide = poly.map(([x, y]): Pt => [x + Math.sign(x - cx) * 1.6, y + Math.sign(y - cy) * 1.6]);
    const light = (x: number, y: number): Wet => {
      const { i, t, s, gap } = where(x, y);
      // As pregas saem do punho e se abrem até a borda; a membrana afunda no meio de cada gomo.
      const n = [3, 3, 4, 6, 3][i] ?? 3;
      const wave = Math.sin(t * Math.PI * 2 * n + pleat(s * 2.4 + i * 9, t * 3) * 3.4);
      const deep = Math.max(0, 1 - s) ** 0.6 * 0.62 + 0.3;
      const belly = Math.cos(t * Math.PI);
      const thin = 1 - 0.62 * Math.exp(-((gap / 3.4) ** 2)) - 0.16 * clamp(1 - s * 3);
      const T = glow(x, y) * thin * (0.8 + wave * 0.42 * deep) * (0.92 + pleat(x / 9, y / 9) * 0.3);
      const through = blend(blood, ember, clamp(T * 1.5 - 0.42));
      const lean = clamp(0.5 + 0.5 * (wave * deep * 0.9 - w.side * belly * 0.4));
      const front = 0.05 + 0.34 * lean ** 2;
      const shine = Math.max(0, wave * deep) ** 5 * 0.055;
      return { diffuse: [0, 1, 2].map((c) => hideColor[c]! * front * [1, 0.92, 1.06][c]! + through[c]! * T * 0.98) as unknown as Vec, spec: [shine, shine * 0.8, shine * 0.86], from: [0, 0] };
    };
    const skin = hide({ outline: path(poly), clip: `${P}-asa-${id}`, where: (x, y) => within(wide, x, y), box: [Math.min(...wide.map((p) => p[0])), Math.min(...wide.map((p) => p[1])), Math.max(...wide.map((p) => p[0])), Math.max(...wide.map((p) => p[1]))], step: 1.7, light, tint: () => [1, 1, 1], haze: `${P}-asa-b` });
    // As veias: saem do osso em curva, paralelas à borda, e se abrem em garfo.
    let veins = '';
    const rays = [...w.digits, w.leg];
    rays.slice(0, -1).forEach((tip, i) => {
      const next = rays[i + 1]!;
      const on = (k: number, u: number): Pt => {
        // O leque entre os dois dedos, um pouco puxado para o punho no meio.
        const s = u * (1 - 0.17 * Math.sin(Math.PI * k));
        return [w.wrist[0] + (tip[0] + (next[0] - tip[0]) * k - w.wrist[0]) * s, w.wrist[1] + (tip[1] + (next[1] - tip[1]) * k - w.wrist[1]) * s];
      };
      for (const u of [0.3, 0.52, 0.72, 0.88]) {
        const far = between(r, 0.42, 0.62);
        const drift = between(r, 0.02, 0.1);
        const run = (from: number, to: number, a: number, b: number): Pt[] => Array.from({ length: 7 }, (_, j) => on(from + ((to - from) * j) / 6, a + ((b - a) * j) / 6 + Math.sin(j * 1.9 + u * 20) * 0.008));
        veins += smooth(run(0.03, far, u, u + drift)) + smooth(run(far, far + 0.26, u + drift, u + drift + 0.1)) + smooth(run(far * 0.8, far + 0.2, u + drift * 0.8, u + drift - 0.05));
      }
    });
    // As fibras que esticam a borda, paralelas a ela.
    let fibres = '';
    for (const k of [0.95]) fibres += path(hem.map(([x, y], i): Pt => [w.wrist[0] + (x - w.wrist[0]) * (k + Math.sin(i * 1.7 + k * 40) * 0.006), w.wrist[1] + (y - w.wrist[1]) * (k + Math.sin(i * 1.3 + k * 30) * 0.006)]), false);
    const wing =
      skin +
      `<g clip-path="url(#${P}-asa-${id})">` +
      el(veins, `fill="none" stroke="#2a0608" stroke-width=".5" stroke-opacity=".46" stroke-linejoin="round" filter="url(#${P}-fino)"`) +
      el(fibres, `fill="none" stroke="#1c0507" stroke-width=".45" stroke-opacity=".34"`) +
      '</g>' +
      // A espessura da borda: um cordão escuro com a lua por cima.
      el(path(hem, false), `fill="none" stroke="#12060a" stroke-width="1.9" stroke-linejoin="round"`) +
      el(path(hem, false), `fill="none" stroke="url(#${P}-orla)" stroke-width=".9" stroke-linejoin="round" transform="translate(0 .5)"`);
    // Os ossos: braço, antebraço e dedos, com os nós das juntas.
    const tube = (a: Pt, m: Pt, b: Pt, wide0: (u: number) => number, n = 34): string => {
      const d = ribbon(spine([a, m, b], n), wide0);
      return el(d, `fill="#050203" fill-opacity=".55" transform="translate(${f(-w.side * 0.9)} 1.4)" filter="url(#${P}-b05)"`) + el(d, `fill="#3a2226" filter="url(#${P}-osso-${id})"`);
    };
    const digits = w.digits
      .map((tip, i) => {
        const b = w.side * (i - 1.5) * 2.6;
        const L = Math.hypot(tip[0] - w.wrist[0], tip[1] - w.wrist[1]);
        const m: Pt = [(w.wrist[0] + tip[0]) / 2 - ((tip[1] - w.wrist[1]) / L) * b, (w.wrist[1] + tip[1]) / 2 + ((tip[0] - w.wrist[0]) / L) * b];
        const knob = (u: number, at: number, k: number): number => k * Math.exp(-(((u - at) / 0.035) ** 2));
        const base = 1.75 - i * 0.1;
        return tube(w.wrist, m, tip, (u) => base * (1 - u * 0.72) + knob(u, 0.36, 0.55) + knob(u, 0.68, 0.42) + knob(u, 0.02, 0.6), 60);
      })
      .reverse()
      .join('');
    const [ex, ey] = w.elbow;
    const fore = tube(w.elbow, [(ex + w.wrist[0]) / 2 + w.side * 1, (ey + w.wrist[1]) / 2 - 1.6], w.wrist, ramp([[0, 3.4], [0.12, 3.9], [0.34, 3.5], [0.8, 2.3], [0.93, 2.4], [1, 2.8]]));
    // O polegar: a junta curta e a garra em gancho.
    const k = place(w.wrist[0], w.wrist[1] - 1, w.side * 14, 0.8, w.side > 0);
    const thumb =
      el(move('M-2.6 1.4C-3.4 -2 -3 -5.6 -1.4 -8.4L1.6 -7.6C1.4 -4.8 2 -1.4 2.8 1.4Z', k), `fill="#3a2226" filter="url(#${P}-osso-${id})"`) +
      el(move('M-1.8 -7.6C-2.6 -12 -0.8 -16 3.6 -17.6C2.2 -14.6 2 -11 1.8 -7.2C0.6 -6.4 -1 -6.6 -1.8 -7.6Z', k), `fill="#b39c80" filter="url(#${P}-garra)"`);
    return { skin: wing, bones: digits + fore + el(round(w.wrist[0], w.wrist[1], 3.2, 3), `fill="#3a2226" filter="url(#${P}-osso-${id})"`) + thumb };
  };
  const [L, R] = [wingOf(LEFT), wingOf(RIGHT)];

  // ---- o tronco e a cabeça
  const trunk: Part[] = [
    mass([150, 242, 6], [16.4, 21, 14]),
    mass([150, 260, 6], [10, 17, 11]),
    ...both([mass([141.6, 238, 15], [10.4, 12, 9.6], -16)]),
    mass([150, 224, 12], [15.4, 9.4, 12]),
    limb([[136, 233, 8, 9.6], [126, 226, 6, 7.4], [114, 218, 4, 5.2], [106, 214, 3, 4]]),
    limb([[164, 233, 8, 9.6], [172, 226, 6, 7.4], [180, 218, 4, 5.4], [186, 213, 3, 4.2]]),
    ...both([limb([[144.6, 266, 9, 6.4], [141, 274, 9, 4.6], [139.6, 282, 9, 2.8]])]),
  ];
  const skull: Part[] = [
    mass([150, 202, 28], [15.4, 13.4, 13]),
    ...both([mass([140.6, 208, 30], [6.6, 7, 8], 10), mass([142.6, 199.4, 39], [7.4, 3.6, 6], 24), mass([145.2, 211.4, 46], [5.6, 4.4, 7], -8)]),
    mass([150, 206, 45], [4.4, 7, 7]),
    mass([150, 223.4, 32], [8, 4, 8]),
  ];
  const torso = bulk(trunk, { join: 8, creases: [{ line: [[150, 230], [150, 242], [150, 254]], width: 3.2, depth: 5 }, { line: [[133, 246], [141, 250], [149, 250]], width: 3, depth: 4 }, { line: [[167, 246], [159, 250], [151, 250]], width: 3, depth: 4 }] });
  const head = bulk(skull, { join: 4.4, fold: 5, creases: [{ line: [[150, 192], [150, 198], [150, 203]], width: 2, depth: 4 }] });
  const all = bulk([...trunk, ...skull], { join: 5 });
  const bodyLight = lighting(torso, LAMPS, AMBIENT, all);
  const headLight = lighting(head, LAMPS, AMBIENT, all);
  const [umber, tawny, soot] = ['#4a332c', '#8a5e42', '#1c1213'].map(linearOf) as [Vec, Vec, Vec];
  const mottle = fbm(26, 3);
  const bodyTint = (x: number, y: number): Vec => blend(blend(umber, soot, (y - 246) / 40 + mottle(x / 7, y / 7) * 0.7), tawny, spot(x, y, 150, 228, 20, 9) * 0.95 + spot(x, y, 150, 246, 6, 14) * 0.3);
  const chin = (x: number, y: number): number => spot(x, y, 150, 225, 9, 2.6);
  const coat = { haze: `${P}-subpelo`, vary: 0.32, slim: 1 / 10.5, strands: 5, wild: 0.36 };
  const bodyComb = comb([[[150, 214], [150, 246], [150, 290]], [[143, 216], [140, 246], [144, 288]], [[138, 222], [128, 238], [134, 270], [139, 292]], [[140, 226], [122, 222], [104, 212]], [[140, 230], [124, 230], [106, 220]]], true);
  const inMouth = (x: number, y: number): boolean => Math.hypot((x - 150) / 7.8, (y - 218) / 4.8) < 1;
  const torsoFur = fur({
    ...coat,
    seed: 21,
    box: [102, 210, 198, 292],
    where: (x, y) => torso.edge(x, y) < -0.4 && !(head.edge(x, y) < -6),
    comb: bodyComb,
    body: torso,
    light: bodyLight,
    tint: bodyTint,
    length: (x, y) => 5.2 + 3.2 * spot(x, y, 150, 227, 18, 8) - 2.4 * clamp((Math.abs(x - 150) - 17) / 14),
    gap: 1.5,
    lift: 0.5,
  });
  const EYES: Pt = [142.6, 204.6];
  const faceTint = (x: number, y: number): Vec => {
    const d = Math.abs(x - 150);
    return blend(blend(umber, tawny, spot(d, y, 0, 194, 13, 5) * 0.6 + spot(d, y, 13, 212, 4, 6) * 0.5 + spot(d, y, 5, 212, 5, 3) * 0.8 + chin(x, y)), soot, Math.max(spot(d, y, 7.2, 204.8, 6, 4) * (1 - chin(x, y)), spot(d, y, 0, 208, 4, 7) * 0.8));
  };
  const faceFur = fur({
    ...coat,
    seed: 22,
    box: [128, 186, 172, 232],
    where: (x, y) => head.edge(x, y) < -0.4 && !inMouth(x, y) && Math.hypot((Math.abs(x - 150) - 7.4) / 2.7, (y - 204.6) / 2.2) > 1 && Math.hypot((x - 150) / 4, (y - 208) / 5) > 1,
    comb: comb([[[150, 206], [150, 196], [150, 184]], [[147, 206], [143, 197], [136, 186]], [[145, 208], [138, 206], [126, 200]], [[145, 212], [138, 214], [128, 220]], [[146, 221], [142, 227], [138, 236]], [[150, 221], [150, 228], [150, 238]]], true),
    body: head,
    light: headLight,
    tint: faceTint,
    length: (x, y) => 2.1 + 2.7 * clamp((Math.hypot(x - 150, y - 208) - 7) / 9),
    gap: (x, y) => 0.95 + 0.4 * clamp((Math.hypot(x - 150, y - 208) - 7) / 9),
    strands: 4,
    wild: 0.3,
    lift: 0.45,
  });

  // A franja: o pelo da beira, atravessado pela lua.
  const flare = [{ dir: [0, 0, 1], color: [3.4, 1.42, 0.62], wrap: 1, shadow: 0 }] as Lamp[];
  const fringe = (seed: number, body: typeof torso, box: [number, number, number, number], where: (x: number, y: number) => boolean, long: number): string =>
    fur({ ...coat, seed, loose: true, box, where: (x, y) => { const e = body.edge(x, y); return e < 0.1 && e > -1.5 && where(x, y); }, comb: bodyComb, body, light: lighting(body, flare, [0.2, 0.1, 0.06]), tint: () => tawny, length: () => long, gap: 1.7, slim: 1 / 14, strands: 3, wild: 0.4, lift: 0.5 });
  const glowFur = fringe(41, torso, [102, 210, 198, 292], (x, y) => head.edge(x, y) > 1 && y > 214, 4.6);
  const headComb = comb([[[150, 206], [150, 196], [150, 184]], [[147, 206], [143, 197], [136, 186]], [[145, 208], [138, 206], [126, 200]], [[145, 212], [138, 214], [128, 220]]], true);
  const glowHead = fur({ ...coat, seed: 42, loose: true, box: [128, 186, 172, 222], where: (x, y) => { const e = head.edge(x, y); return e < 0.1 && e > -1.4 && (y < 209 || (y < 219 && Math.abs(x - 150) > 11.5)); }, comb: headComb, body: head, light: lighting(head, flare, [0.2, 0.1, 0.06]), tint: () => tawny, length: () => 3.6, gap: 1.5, slim: 1 / 14, strands: 3, wild: 0.4, lift: 0.5 });

  // ---- as orelhas: a concha com pregas, acesa por trás, e a beira de pelo
  const EAR = 'M140 203C129 201 118.4 189 112.4 167.4C119 167.6 126 169.6 132 173.4C140 178.4 146.6 185 148.6 191.6C148 197 145 202 140 203Z';
  const EAR_IN = 'M139.6 199.6C130.4 196.6 121 186 115.8 170.4C123 171.4 131 175.6 137 181.4C141.4 185.6 144.6 189.6 145.4 193C144.8 196.6 142.6 199 139.6 199.6Z';
  const ears =
    pair(EAR, `fill="#2e1a1a" filter="url(#${P}-orelha)"`) +
    pair(EAR_IN, `fill="url(#${P}-concha)"`) +
    // As pregas atravessam a concha; as veias sobem da raiz.
    pair('M118.6 176.4C123.4 176.8 127.4 178.4 131 181M121 182.4C126.4 182.4 131 184.4 135.4 187.4M124.6 188C129.6 188 134.4 189.8 139 192.8M129.4 193.4C133.4 193.2 137 194.6 140.4 196.6', `fill="none" stroke="#1e0606" stroke-width="1.1" stroke-opacity=".55" stroke-linecap="round" filter="url(#${P}-fino)"`) +
    pair('M118.9 177.6C123.4 178 127.4 179.6 130.8 182.2M121.4 183.6C126.4 183.6 131 185.6 135 188.6M125 189.2C129.6 189.2 134.2 191 138.6 194', `fill="none" stroke="#ffa070" stroke-width=".5" stroke-opacity=".42" stroke-linecap="round" filter="url(#${P}-fino)"`) +
    pair(crack(5, [139, 197], -128, 26, 2, 8), `fill="none" stroke="#5a0e0c" stroke-width=".5" stroke-opacity=".6" filter="url(#${P}-fino)"`) +
    '';
  const earFur = fur({
    ...coat,
    seed: 23,
    loose: true,
    box: [110, 166, 190, 206],
    where: (x0, y) => {
      const x = 150 - Math.abs(x0 - 150);
      // Uma faixa ao longo da beira de fora e da raiz.
      const k = clamp((x - 112.4) / 27.6);
      const edge = 168 + 35 * k ** 0.62;
      return x > 115 && x < 146 && Math.abs(y - edge) < 1.3;
    },
    comb: comb([[[144, 203], [128, 194], [113, 170]], [[142, 206], [126, 200], [110, 180]]], true),
    body: head,
    light: headLight,
    tint: () => umber,
    length: () => 3.4,
    gap: 1,
    strands: 3,
    lift: 0,
  });

  // ---- a cara: a boca que chia, o nariz em folha, os olhos em brasa
  const MOUTH = smooth([[141.8, 214], [145.4, 213.8], [150, 215], [154.6, 213.8], [158.2, 214], [157.4, 218.4], [154.2, 222], [150, 223], [145.8, 222], [142.6, 218.4]], true);
  const fang = (d: string): string => pair(d, `fill="url(#${P}-presa)" filter="url(#${P}-marfim)"`);
  const mouth =
    el(MOUTH, `fill="#0c0204" stroke="#0e0505" stroke-width="1.4"`) +
    el(MOUTH, `fill="url(#${P}-goela)"`) +
    el('M145.8 222C146.2 219.8 148.2 218.8 150 219.2C151.8 218.8 153.8 219.8 154.2 222C152 223.2 148 223.2 145.8 222Z', `fill="#6a201f" filter="url(#${P}-orelha)"`) +
    fang('M143.6 213.6C143.7 216 144.4 218.2 145.3 219.8C146.1 218 146.3 215.8 146.1 213.8Z') +
    fang('M144.7 222C144.5 220.6 144.8 219.4 145.4 218.6C146.1 219.4 146.4 220.8 146.3 222.4Z') +
    pair('M147.4 214C147.5 215.2 147.8 215.8 148.2 216.2C148.6 215.7 148.8 215 148.8 214.4ZM149 214.4C149.1 215.2 149.3 215.8 149.6 216C149.8 215.7 149.9 215.2 149.9 214.6Z', 'fill="#d8c6a2"') +
    el('M141.4 214.2C143.6 212 147.4 212.2 150 214C152.6 212.2 156.4 212 158.6 214.2C155.8 213.8 152.8 214.2 150 215.6C147.2 214.2 144.2 213.8 141.4 214.2Z', `fill="#241312" filter="url(#${P}-orelha)"`);
  // O nariz em folha: a lança que sobe entre os olhos e a ferradura com as narinas.
  const nose =
    el('M150 198.6C148.8 201.4 147.2 203.8 147.2 206.4C147.4 208 148.6 208.8 150 208.8C151.4 208.8 152.6 208 152.8 206.4C152.8 203.8 151.2 201.4 150 198.6Z', `fill="#5a3230" filter="url(#${P}-focinho)"`) +
    el('M150 207.4C147.6 206.6 145.4 207.8 145.2 210C145.4 212.2 147.4 213 148.6 212.2C149.4 213 150.6 213 151.4 212.2C152.6 213 154.6 212.2 154.8 210C154.6 207.8 152.4 206.6 150 207.4Z', `fill="#6a3a36" filter="url(#${P}-focinho)"`) +
    pair('M149.2 210.8C148.2 211.4 146.9 210.8 147 209.6C147.9 208.8 149.2 209.6 149.2 210.8Z', 'fill="#0a0203"');
  // A brasa: sem pupila, o miolo claro, a órbita funda em volta.
  const orb = (rx: number, ry: number, attrs: string): string => [EYES[0], 300 - EYES[0]].map((x) => `<ellipse cx="${f(x)}" cy="${EYES[1]}" rx="${rx}" ry="${ry}" ${attrs}/>`).join('');
  const eye =
    orb(4, 3.4, `fill="#070102" filter="url(#${P}-b05)"`) + orb(3, 2.6, `fill="#e8340a" filter="url(#${P}-b05)"`) + orb(2.3, 2.1, 'fill="#ff7a22"') + orb(1.4, 1.3, `fill="#ffe2a0" filter="url(#${P}-fino)"`) +
    // A testa cai em cima e fecha a órbita em diagonal: é o que dá a raiva.
    pair('M137.4 200.6C140.4 201.4 144.2 203 146.6 205.4C143.8 203.6 140 202.8 137 203Z', `fill="#0c0506" filter="url(#${P}-fino)"`) +
    `<g fill="#ff4a10" fill-opacity=".6" filter="url(#${P}-b3)" style="mix-blend-mode:screen">${orb(6, 5, '')}</g>`;
  // ---- os pés: o tornozelo e cinco dedos com unha
  const feet = [-1, 1]
    .map((s) => {
      const m = place(150 + s * 11, 283, 0, 1, s > 0);
      const toes = [-34, -16, 0, 16, 32].map((a, i) => {
        const t = place(0, 3, a);
        const len = [7, 8.4, 9, 8.4, 7][i]!;
        return (
          el(move(move(`M-1 0C-1.2 ${len * 0.5} -0.9 ${len * 0.8} -0.5 ${len}L0.7 ${len}C1 ${len * 0.8} 1.2 ${len * 0.5} 1 0Z`, t), m), `fill="#4a2c2a" filter="url(#${P}-orelha)"`) +
          el(move(move(`M-0.7 ${len - 0.6}C-0.9 ${len + 2.4} 0.2 ${len + 4.4} 2 ${len + 5}C1.2 ${len + 3.2} 1 ${len + 1.4} 0.8 ${len - 0.6}Z`, t), m), `fill="#d8c4a4"`)
        );
      });
      return el(move('M-3 -3C-3.4 1 -2.8 4 -1.6 5.6H1.6C2.8 4 3.4 1 3 -3Z', m), `fill="#4a2c2a" filter="url(#${P}-orelha)"`) + toes.join('');
    })
    .join('');

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}
${linear(`${P}-ceu`, [0, 40], [0, 340], [[0, '#0b0911'], [0.3, '#1c1524'], [0.55, '#3c2030'], [0.78, '#6c2c2c'], [1, '#33161c']])}
${radial(`${P}-lua`, [142, 228], 80, [[0, '#fff6da'], [0.36, '#ffd8a0'], [0.64, '#f48a56'], [0.88, '#bc4230'], [1, '#78241e']])}
${radial(`${P}-halo`, MOON, 175, [[0, '#ff9a5a', 0.75], [0.38, '#d04a30', 0.42], [0.7, '#5a1a24', 0.1], [1, '#000000', 0]])}
${radial(`${P}-orla`, MOON, 150, [[0, '#ffbe88'], [0.45, '#f08850'], [0.75, '#c06a48'], [1, '#8a5248']])}
${radial(`${P}-concha`, [139, 199], 38, [[0, '#1e0808'], [0.35, '#4c1614'], [0.7, '#8e3222'], [1, '#c45a36']])}
${radial(`${P}-goela`, [150, 218], 7, [[0, '#050001'], [0.7, '#140303'], [1, '#230807']])}
${linear(`${P}-presa`, [0, 213], [0, 221], [[0, '#b59a72'], [0.4, '#f0e2c4'], [1, '#fffaf0']])}
${linear(`${P}-vale`, [0, 316], [0, 384], [[0, '#2c1418', 0], [0.4, '#2a1216', 0.9], [1, '#0c0507']])}
${relief(`${P}-osso-e`, { soft: 0.9, height: 3.6, from: 40, elevation: 36, light: '#ffa468', diffuse: 1.7, ambient: 0.42, spec: 0.5, shine: 14, specColor: '#ff9a60' })}
${relief(`${P}-osso-d`, { soft: 0.9, height: 3.6, from: 140, elevation: 36, light: '#ffa468', diffuse: 1.7, ambient: 0.42, spec: 0.5, shine: 14, specColor: '#ff9a60' })}
<clipPath id="${P}-boca"><path d="M-10 -10H310V430H-10Z${mouthOf}" clip-rule="evenodd"/></clipPath>
${linear(`${P}-pe`, [0, 336], [0, 372], [[0, '#54342e'], [0.6, '#2a1a1c'], [1, '#120b0d']])}
<mask id="${P}-raiz" maskUnits="userSpaceOnUse" x="-20" y="20" width="340" height="200"><path d="${rootLine}V240H-10Z" fill="#fff" filter="url(#${P}-b3)"/></mask>
${linear(`${P}-teto`, [0, 56], [0, 150], [[0, '#120b0d'], [0.3, '#2a1a1c'], [1, '#54342e']])}
${relief(`${P}-gelo-e`, { soft: 1.5, height: 5, from: 40, elevation: 26, light: '#ff9a62', diffuse: 1.6, ambient: 0.3, spec: 0.12, shine: 8, specColor: '#ff9a60', grain: { freq: '.3 .22', amount: 0.3, seed: 12 } })}
${relief(`${P}-gelo-d`, { soft: 1.5, height: 5, from: 140, elevation: 26, light: '#ff9a62', diffuse: 1.6, ambient: 0.3, spec: 0.12, shine: 8, specColor: '#ff9a60', grain: { freq: '.3 .22', amount: 0.3, seed: 12 } })}
${relief(`${P}-garra`, { soft: 0.8, height: 3, from: 200, elevation: 42, light: '#ffe8d0', diffuse: 1.4, ambient: 0.24, spec: 0.5, shine: 18, specColor: '#fff0e0' })}
${relief(`${P}-marfim`, { soft: 0.4, height: 1.6, from: 200, elevation: 46, light: '#ffffff', diffuse: 1.3, ambient: 0.26, spec: 0.3, shine: 16 })}
${relief(`${P}-orelha`, { soft: 0.8, height: 3, from: 230, elevation: 38, light: '#ffc8a8', diffuse: 1.6, ambient: 0.3, spec: 0.3, shine: 14, specColor: '#ffb890' })}
${relief(`${P}-focinho`, { soft: 0.9, height: 3.6, from: 240, elevation: 40, light: '#ffd0b8', diffuse: 1.5, ambient: 0.24, spec: 0.55, shine: 18, specColor: '#ffd8c4' })}
${grain(`${P}-pedra`, 100, 8, { freq: '.26 .3', bump: 0.46, octaves: 5 })}
<filter id="${P}-junta" filterUnits="userSpaceOnUse" x="-20" y="10" width="340" height="430" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".5"/></filter>
<filter id="${P}-asa-b" filterUnits="userSpaceOnUse" x="-20" y="100" width="340" height="220" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".72"/></filter>
<filter id="${P}-fino" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".25"/></filter>
<filter id="${P}-subpelo" filterUnits="userSpaceOnUse" x="-20" y="0" width="340" height="420" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-mares" filterUnits="userSpaceOnUse" x="80" y="170" width="140" height="140" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".026 .03" numOctaves="5" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 .36  0 0 0 0 .07  0 0 0 0 .06  0 4 0 0 -1.85"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="60" width="300" height="290" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".007 .034" numOctaves="5" seed="23"/><feColorMatrix type="matrix" values="0 0 0 0 .1  0 0 0 0 .045  0 0 0 0 .07  0 4 0 0 -1.95"/></filter>
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="280" width="300" height="100" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .04" numOctaves="4" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 .72  0 0 0 0 .3  0 0 0 0 .26  0 2.6 0 0 -1.05"/></filter>
<linearGradient id="${P}-nevoa-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${P}-nevoa-m" maskUnits="userSpaceOnUse" x="0" y="280" width="300" height="100"><rect y="280" width="300" height="100" fill="url(#${P}-nevoa-g)"/></mask>`;

  // ---- lá fora: a lua, as nuvens em lâminas, os pinhais na névoa
  const disc = (attrs: string, k2 = 1): string => `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="${f(MOON_R * k2)}" ${attrs}/>`;
  const farBat = (x: number, y: number, s: number, a: number): string => el(move('M0 0C-4 -6 -10 -7 -16 -4C-13 -3 -12 0 -12 1C-9 -1 -6 0 -4 2C-3 1 -1 1 0 3C1 1 3 1 4 2C6 0 9 -1 12 1C12 0 13 -3 16 -4C10 -7 4 -6 0 0Z', place(x, y, a, s)), 'fill="#120910"');
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-halo)"/>` +
    disc(`fill="#ff9a5a" fill-opacity=".4" filter="url(#${P}-b6)"`, 1.08) + disc(`fill="url(#${P}-lua)"`) + disc(`fill="#fff" filter="url(#${P}-mares)" opacity=".5"`, 0.99) +
    `<rect y="60" width="300" height="290" filter="url(#${P}-nuvem)" opacity=".36"/>` +
    farBat(62, 160, 0.42, -8) + farBat(236, 146, 0.36, 12) + farBat(226, 172, 0.26, 4) + farBat(196, 154, 0.25, -14) + farBat(98, 140, 0.3, 10);
  const row = (n: number, y: number, h0: number, h1: number, sway: number): string => Array.from({ length: n }, (_, i) => { const x = 20 + (260 * (i + between(r, 0.1, 0.9))) / n; return pine(r, x, y - Math.abs(Math.sin(x * 0.03 + sway)) * 14 + between(r, -2, 3), between(r, h0, h1)).tree; }).join('');
  const hill = (y: number, sway: number): string => { let d = 'M-10 430'; for (let x = -10; x <= 310; x += 8) d += `L${x} ${f(y - Math.abs(Math.sin(x * 0.03 + sway)) * 14)}`; return d + 'L310 430Z'; };
  const mist = (o: number): string => `<g mask="url(#${P}-nevoa-m)" opacity="${o}"><rect y="280" width="300" height="100" filter="url(#${P}-nevoa)"/></g>`;
  const meio =
    el(hill(314, 1.2) + row(36, 318, 7, 15, 1.2), `fill="${mix('#5a2226', '#2a1218', 0.3)}" filter="url(#${P}-b05)"`) + mist(0.5) +
    el(hill(334, 2.6) + row(26, 338, 12, 24, 2.6), `fill="#1e0c10"`) + mist(0.34) +
    `<rect y="300" width="300" height="90" fill="url(#${P}-vale)"/>` +
    mounds.map(mound).join('') + `<g clip-path="url(#${P}-boca)"><g filter="url(#${P}-pedra)">${cave}</g></g>` + el(mouthOf, `fill="none" stroke="url(#${P}-orla)" stroke-width=".9" stroke-opacity=".5" stroke-linejoin="round" filter="url(#${P}-fino)"`) + `<g mask="url(#${P}-raiz)">${hang}</g>` + `<g fill="#ffc49a" fill-opacity=".8">${drops}</g>` +
    `<g fill="#050203" fill-opacity=".8" filter="url(#${P}-b6)" clip-path="url(#${P}-boca)">${[LEFT, RIGHT].map((w) => el(path(outline(w).poly.map(([x, y]): Pt => [x + w.side * 5, y + 5])), '')).join('')}</g>` +
    zones.body;
  const fundo = group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio);

  const corpo = L.skin + R.skin + L.bones + R.bones + feet + el('M150 216C140 216 131 222 128 232C132 254 140 276 150 280C160 276 168 254 172 232C169 222 160 216 150 216Z', `fill="#0a0405" fill-opacity=".5" transform="translate(0 2)" filter="url(#${P}-b3)"`) + glowFur + torsoFur;
  const detalhe = el('M150 232C142 230 138 224 136 216H164C162 224 158 230 150 232Z', `fill="#060203" fill-opacity=".7" filter="url(#${P}-b2)"`) + ears + earFur + mouth + glowHead + faceFur + nose + eye;
  const figura = group(`${P}-criatura-sombra`, '') + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, '');
  const primeiroPlano = '';
  const efeitos = `<g fill="#ffc8a0">${motes(2021, 60, 150, 250, 100, 110, 0.25, 0.9)}</g>` + dust.body;
  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const morcego: CardSpec = {
  deck: 'bestiario',
  file: '02-morcego',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um morcego-vampiro de asas abertas mergulha da boca de uma caverna, contra uma lua de sangue que atravessa a membrana das asas.',
  draw,
};
