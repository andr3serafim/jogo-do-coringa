/**
 * Humano 2, o Guerreiro (faixa 1, o soldado comum). De frente, do joelho para cima, de pé atrás da espada cravada no chão, com as duas mãos
 * enluvadas uma sobre a outra no punho. O capuz de lã, o cabelo comprido e a barba emolduram um rosto todo na sombra. Gibão de couro cor de
 * vinho em gomos costurados, malha de ferro nas mangas e na barra, ombreiras e braçais de couro com rebites, a correia atravessada no peito e a
 * capa verde-oliva. Nada de ouro: é ferro gasto e couro. Atrás, o campo de batalha no crepúsculo, com lanças quebradas, fogueiras longe e fumaça.
 *
 * Duas luzes: a fogueira, embaixo e à esquerda, que manda; e o resto do crepúsculo, frio, atrás e à direita, que só recorta o capuz e o ombro.
 */
import { between, blurs, f, group, inCalmZone, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, mix, move, place, radial, ramp, ribbon, spine } from '../egito/comum.ts';
import { add, barrel, chain, disc, dome, fabric, flipped, flipPts, forge, gloves, rod, type Height, type Metal, type PlateLook, type Scene } from '../armadura.ts';
import { hexOf, linearOf, tress, tufts, type Lock, type Vec } from '../pelo.ts';
import { clay, faceCreases, faceParts, flesh } from '../escultura.ts';
import { blaze } from '../fogo.ts';
import { fbm } from '../natureza.ts';

const P = 'h02';
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pleat = (t: number): number => (Math.cos(t) ** 2 + 0.035) ** 0.4;
/** O meio da fogueira. */
const FIRE: Pt = [46, 392];

// ---- as luzes
const SCENE: Scene = {
  sky: [0.042, 0.044, 0.064],
  ground: [0.16, 0.055, 0.018],
  horizon: 0.6,
  windows: [
    { dir: [-0.84, 0.44, 0.3], wide: 0.74, color: [2.9, 1.2, 0.34] },
    { dir: [0.92, -0.38, 0.06], wide: 0.82, color: [0.42, 0.58, 0.9] },
    { dir: [-0.24, -0.76, 0.6], wide: 0.88, color: [0.26, 0.26, 0.34] },
  ],
  glows: [{ at: [FIRE[0], FIRE[1] - 14, 62], color: [11, 4.3, 1.1], reach: 84, hard: 3 }],
};
const IRON: Metal = { tint: [0.36, 0.35, 0.35], matte: 0.1 };
const STEEL: Metal = { tint: [0.86, 0.86, 0.92], matte: 0.16 };
const HIDE: Metal = { tint: [0.2, 0.08, 0.032], matte: 0.58, own: 0.3 };
const WINE: Metal = { tint: [0.14, 0.015, 0.021], matte: 0.6, own: 0.4 };
const WOOL: Metal = { tint: [0.088, 0.074, 0.066], matte: 1, own: 0.1 };

function draw() {
  const r = rng(202);
  const zones = calm(P, '#050304', 0.94, false, 'vmc');
  const dust = film(`${P}-grao`, 2, 0.13);
  // O debrum das peças é ferro, não ouro.
  const smith = forge(P, { scene: SCENE, metal: HIDE, from: 130, dent: 0.4, gold: ['#e8e0d8', '#8d8580', '#34302f'], stone: ['#d8d0c8', '#6a6460', '#1c1a1a'] });
  const { plate, gold: ferro } = smith;
  let defs0 = '';
  const soft = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  const turned = (o: PlateLook): PlateLook => ({ ...o, form: o.form && flipped(o.form), grooves: o.grooves && mirror(o.grooves), ridges: o.ridges?.map((c) => ({ ...c, line: flipPts(c.line) })), open: o.open && flipped(o.open) });
  const pair = (d: string, o: PlateLook): string => plate(d, o) + plate(mirror(d), turned(o));
  const line = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  /** A costura: pontos claros com o furo escuro embaixo. */
  const stitch = (d: string, o = 0.75): string => el(d, `fill="none" stroke="#0a0302" stroke-width="1" stroke-opacity=".7" stroke-dasharray="2.1 1.3"`) + el(d, `fill="none" stroke="#d9a070" stroke-width=".55" stroke-opacity="${o}" stroke-dasharray="1.7 1.7" stroke-dashoffset="-.2" transform="translate(0 -.3)"`);
  const rivet = (x: number, y: number, s = 1): string => el(disc(x, y + 0.7, 1.9 * s), 'fill="#050202" fill-opacity=".8"') + ferro(disc(x, y, 1.6 * s), 0) + el(disc(x - 0.5 * s, y + 0.3 * s, 0.5 * s), 'fill="#ffd9a8"');
  /** Uma correia de couro com a costura nas beiras. */
  const strap = (pts: readonly Pt[], w: number, z = 14, look: Partial<PlateLook> = {}): string => { const ks = spine(pts, 30); return plate(ribbon(ks, () => w), { metal: HIDE, form: rod(ks, () => w * 1.6, 0.5), bevel: 0.9, lip: 0.9, z, drop: 0.8, ...look }) + [-1, 1].map((s) => stitch(line(ks.map((k): Pt => [k.p[0] + k.n[0] * w * 0.62 * s, k.p[1] + k.n[1] * w * 0.62 * s])), 0.5)).join(''); };
  const buckle = (x: number, y: number, deg: number, s = 1): string => { const m = place(x, y, deg, s); return ferro(move('M-6.4 -7.4L6.4 -7.4L6.4 7.4L-6.4 7.4ZM-4 -5L-4 5L4 5L4 -5Z', m)) + ferro(move('M-5 -0.9L6 -0.9L6 0.9L-5 0.9Z', m), 0.5); };

  // ---- a capa: presa nos ombros, aberta atrás do corpo
  const HALF = ramp([[174, 52], [186, 74], [204, 84], [230, 88.6], [262, 91], [300, 87], [350, 86], [430, 91]]);
  const across = (x: number, y: number): number => (x - 150) / HALF(y);
  const edge = (s: 1 | -1): Pt[] => Array.from({ length: 27 }, (_, i): Pt => { const y = 174 + i * 9.8; return [150 + s * (HALF(y) + Math.sin(y / 17 + s * 1.4) * 2.2 * clamp((y - 230) / 60)), y]; });
  const wave = (t: number): number => 0.5 + 0.5 * Math.cos(t);
  const capeD = line([...edge(-1), ...edge(1).reverse()]) + 'Z';
  const ply = (u: number, v: number): number => u * 11.5 + 0.9 * Math.sin(u * 4.4 + 0.6) + 0.4 + Math.sin(v * 2.4 + u * 2.6) * 0.6;
  const cape = fabric({
    id: `${P}-capa`, d: capeD, box: [30, 172, 270, 432], scene: SCENE,
    height: (x, y) => { const [u, v] = [across(x, y), clamp((y - 196) / 210)]; return (pleat(ply(u, v)) * 0.9 + pleat(u * 17 + v) * 0.14) * (7 + 11 * v) + Math.cos(u * 2.6) * 6; },
    tint: (x, y) => {
      const [u, v] = [across(x, y), clamp((y - 196) / 210)];
      const near = 0.12 + 0.88 * clamp((Math.abs(x - 150) - 40) / 30) * (0.55 + 0.45 * clamp((y - 180) / 60));
      const k = near * (0.1 + 0.9 * clamp(pleat(ply(u, v)) * 1.7 - 0.55) ** 1.2) * (x > 176 ? 1 - 0.55 * clamp((y - 280) / 50) : 1) * 0.26;
      return [0.07 * k, 0.12 * k, 0.07 * k];
    },
    step: 3.3, tones: 6, haze: `${P}-pano`,
  });
  defs0 += cape.defs;

  // ---- as abas da frente: caem das ombreiras por cima dos cotovelos, e o antebraço sai por dentro delas
  const FRONT = { e: [[110, 204], [101, 219], [92.6, 233], [85, 246], [80, 259], [78.6, 273], [82, 290], [84.6, 312], [82.6, 338], [84, 364], [80, 392], [78, 432]], d: [[190, 204], [199, 220], [208, 236], [215.6, 250], [221, 264], [222.6, 279], [218.6, 296], [214.6, 316], [216.6, 342], [215, 368], [219.6, 396], [221, 432]] } as const;
  const flap = (s: 1 | -1): { d: string; body: string } => {
    const inner = spine(FRONT[s < 0 ? 'e' : 'd'], 40).map((k) => k.p);
    const at = ramp(inner.map(([x, y]) => [y, x]));
    const outer = Array.from({ length: 27 }, (_, i): Pt => { const y = 194 + i * 9.2; return [150 + s * (HALF(y) + 1.2 + Math.sin(y / 17 + s * 1.4) * 2.2 * clamp((y - 230) / 60)), y]; });
    const d = line([...inner, ...outer.reverse()]) + 'Z';
    // De 0, na beira de dentro, a 1, na de fora.
    const q = (x: number, y: number): number => clamp((x - at(y)) / (150 + s * HALF(y) - at(y)), -0.1, 1.1);
    const elbow: Pt = s < 0 ? [69, 262] : [231, 267];
    // Do cotovelo para baixo o pano pende dele: as pregas abrem em leque; para cima, vêm da ombreira.
    const fold = (x: number, y: number): number => { const [t, v] = [q(x, y), clamp((y - elbow[1]) / 150)]; return t * (y < elbow[1] ? 9 : 9 + 5 * v) + 0.6 + Math.sin(y / 40 + s) * 0.5 + 0.7 * Math.sin(t * 5 + s); };
    const deep = (y: number): number => 0.5 + 0.5 * clamp(Math.abs(y - elbow[1]) / 46);
    const art = fabric({
      id: `${P}-aba${s < 0 ? 'e' : 'd'}`, d, box: s < 0 ? [44, 192, 120, 434] : [180, 192, 256, 434], scene: SCENE,
      height: (x, y) => wave(fold(x, y)) * (3 + 5 * clamp((y - 214) / 120)) * deep(y) + 15 * Math.exp(-(((x - elbow[0]) / 15) ** 2) - ((y - elbow[1]) / (y < elbow[1] ? 30 : 19)) ** 2) + 3 * Math.exp(-((q(x, y) / 0.1) ** 2)),
      tint: (x, y) => {
        const p = wave(fold(x, y));
        const k = (0.2 + 0.8 * (1 - (1 - p) * deep(y))) * (0.3 + 0.7 * clamp((y - 206) / 26)) * (s > 0 ? 1 - 0.6 * clamp((y - 290) / 50) : 1) * 1.05;
        return [0.058 * k, 0.124 * k, 0.064 * k];
      },
      step: 2.1, tones: 13, haze: `${P}-aba`,
    });
    defs0 += art.defs;
    const hemLine = line(inner);
    return { d, body: art.body + `<g clip-path="url(#${P}-aba${s < 0 ? 'e' : 'd'}-c)">` + el(hemLine, 'fill="none" stroke="#0a0d06" stroke-width="7" stroke-opacity=".5"') + el(hemLine, 'fill="none" stroke="#7c7a3c" stroke-width="4.6" stroke-opacity=".34"') + el(hemLine, 'fill="none" stroke="#07080a" stroke-width="1.6" stroke-opacity=".8"') + '</g>' };
  };
  const flaps = [flap(-1), flap(1)];
  for (const [i, k] of (['e', 'd'] as const).entries()) defs0 += `<clipPath id="${P}-aba${k}-c"><path d="${flaps[i]!.d}"/></clipPath>`;

  // ---- as pernas: a calça escura e as botas de couro com a dobra do cano
  // A calça: lã escura, com as dobras do joelho.
  const FOLDS = 'M107 344C114 351 125 353 137 349M145 347C139 353 132 356 123 356.6M106.6 366C114 369.6 122 370 131 368.4M144 366C138 370 133 371.4 127 372';
  const trouser = pair('M107 334C106 350 105.4 366 106 392L143.4 392C144.4 370 145.4 352 145.6 334Z', { metal: { tint: [0.02, 0.019, 0.022], matte: 1 }, form: add(barrel([127, 334], [125, 392], 20.6, 19), dome([124.6, 360], [13, 10], 5)), bevel: 1.2 }) + [FOLDS, mirror(FOLDS)].map((d) => el(d, `fill="none" stroke="#050304" stroke-width="2.4" stroke-opacity=".75" stroke-linecap="round" filter="url(#${P}-b05)"`) + el(d, `fill="none" stroke="#8a6a50" stroke-width="1" stroke-opacity=".28" stroke-linecap="round" transform="translate(0 2)" filter="url(#${P}-b05)"`)).join('');
  const legs =
    trouser +
    pair('M106.6 380C106 394 104 412 101 430L143 430C142.6 412 142.6 394 143 380Z', { form: add(barrel([125, 378], [122, 430], 19.6, 21), (x, y) => Math.sin(y / 5 + x / 14) * 0.7 * clamp((y - 388) / 10)), bevel: 1.6, z: 4, grooves: 'M105 398C114 402 130 401 142 396' }) +
    pair('M102.6 368C113 373 136 373 146.6 368.4L144.4 385C134 390 116 390 105.4 385Z', { metal: { ...HIDE, tint: [0.13, 0.056, 0.026] }, form: add(barrel([124.6, 366], [124.6, 390], 23, 20), (x) => Math.sin(x / 3.1) * 0.5), bevel: 2, z: 8, lip: 1.2 });

  // ---- a barra de malha e a saia do gibão, em panos de couro sobrepostos
  const rowLight: Height = (x, y) => clamp(0.12 + 0.75 * clamp((150 - x) / 60 + 0.35) * clamp((y - 180) / 160) + 0.42 * clamp((x - 186) / 18));
  const TONES = ['#100d0d', '#231c1a', '#3a2e28', '#5c473a', '#8c6c52', '#dcb088'];
  const HEM = 'M102 322C116 330 134 333 150 333C166 333 184 330 198 322L201.4 339L197 340.4L191 340L185.4 343L178 342L170.6 345L165 343.6L157 346L150 344.6L142 346.4L135 343.8L127.4 345L121 342L114.6 343.4L108.4 340.4L103 341L98.6 339Z';
  defs0 += `<clipPath id="${P}-barra"><path d="${HEM}"/></clipPath>`;
  const hem = soft(HEM, '#000', 0.8, 'b2') + chain({ clip: `${P}-barra`, d: HEM, box: [94, 314, 206, 352], light: (x, y) => rowLight(x, y) * (0.45 + 0.55 * clamp((y - 334) / 8)), tones: TONES, lean: (x) => 8 - ((x - 150) / 18) ** 2 });
  const SKIRT = [-3, 3, -2, 2, -1, 1, 0];
  const skirt = SKIRT.map((i) => {
    const [t, b] = [150 + i * 11.4, 150 + i * 15.2];
    const [w, v] = [7.4, 9.6];
    const [y0, y1] = [276 - Math.abs(i) * 0.7, 330 - i * i * 0.9];
    const d = `M${f(t - w)} ${f(y0)}L${f(t + w)} ${f(y0)}L${f(b + v)} ${f(y1 - 1)}C${f(b + v * 0.5)} ${f(y1 + 4)} ${f(b - v * 0.5)} ${f(y1 + 4)} ${f(b - v)} ${f(y1 - 1)}Z`;
    return plate(d, { metal: WINE, form: add(barrel([t, y0], [b, y1], w + 3, v + 4), (x) => -Math.abs(x - 150) * 0.1), bevel: 1.8, lip: 1.1, z: 6 + (3 - Math.abs(i)) * 2, drop: 0.85, open: (_, y) => 0.45 + 0.55 * clamp((y - 292) / 16) }) + stitch(`M${f(t - w + 1.8)} ${f(y0 + 8)}L${f(b - v + 2.4)} ${f(y1 - 2.4)}C${f(b - v * 0.4)} ${f(y1 + 0.8)} ${f(b + v * 0.4)} ${f(y1 + 0.8)} ${f(b + v - 2.4)} ${f(y1 - 2.4)}L${f(t + w - 1.8)} ${f(y0 + 8)}`, 0.6);
  }).join('');

  // ---- o gibão: gomos verticais de couro, com a costura em cada vale
  const TORSO = 'M112 186C124 194 138 197 150 197C162 197 176 194 188 186L194 208C189 226 186 246 187 262L190 284C176 290 163 292 150 292C137 292 124 290 110 284L113 262C114 246 111 226 106 208Z';
  const waist = (y: number): number => 1 - 0.13 * Math.exp(-(((y - 262) / 30) ** 2));
  const SEAMS = [-32, -21.4, -10.7, 0, 10.7, 21.4, 32];
  const torso = plate(TORSO, {
    metal: WINE,
    form: add(barrel([150, 180], [150, 300], 50, 48), (x, y) => { const u = (x - 150) / waist(y) / 10.7; return 2.4 * Math.sqrt(Math.max(0, 1 - ((u - Math.floor(u)) * 2 - 1) ** 2)); }),
    bevel: 2.4, z: 4, step: 1.15, open: (x, y) => (0.5 + 0.5 * clamp((y - 204) / 16)) * (1 - 0.5 * clamp((x - 152) / 34)),
  }) + SEAMS.map((s) => stitch(line(Array.from({ length: 12 }, (_, i): Pt => { const y = 200 + i * 7.6; return [150 + s * waist(y), y]; })), 0.65)).join('');

  // ---- a correia atravessada, o cinto com a fivela, a bolsa e a faca
  const baldric = strap([[116, 196], [134, 218], [158, 250], [186, 280]], 4.4, 16) + buckle(171.6, 265, 47, 0.72);
  const BELT = 'M109 272C122 279 137 281.6 150 281.6C163 281.6 178 279 191 272L193.4 286C179 292.6 164 295 150 295C136 295 121 292.6 106.6 286Z';
  const belt = plate(BELT, { metal: HIDE, form: (x) => -((x - 150) ** 2) / 70, bevel: 2, lip: 1, z: 18, drop: 0.9 }) + stitch('M110 275.4C123 282 137 284.4 150 284.4C163 284.4 177 282 190 275.4', 0.6) + stitch('M108.6 283C122 289.4 136 292 150 292C164 292 178 289.4 191.4 283', 0.6) + buckle(134, 286.6, 3, 0.96) + [116, 122.6, 171, 178, 184.6].map((x) => rivet(x, 280.4 + 7.4 * (1 - ((x - 150) / 42) ** 2), 0.7)).join('');
  const pouch =
    plate('M160 288C167 286.4 177 286 184 288L186.4 308C181 315 167 316 160.6 310Z', { form: dome([172, 302], [15, 16], 8), bevel: 2.4, z: 20, drop: 0.8 }) + plate('M159 286C167 284 177 283.6 185.4 286L185.6 298C178 304 168 304.6 159.4 300Z', { metal: { ...HIDE, tint: [0.36, 0.16, 0.07] }, form: dome([172, 292], [16, 12], 6), bevel: 2, z: 22 }) + stitch('M161.4 298.6C169 302 177.6 301.4 184 296.8', 0.7) + rivet(172, 300.6, 0.9);

  // ---- os braços: a manga de malha, a cotoveleira e o braçal de couro
  const ELBOW: Pt = [82, 262];
  const ARM_L = 'M84 204C80 216 76 230 72 244C67 256 66 268 72 276C77 280.6 83 278.6 88 274.6L108.6 259.6C105.6 254 101.6 247.4 96.6 240.4C99 230 104 219 110 211Z';
  const ARM_R = 'M216 204C220 216 224 230 228 246C233 258 234 271 228 279C223 283.4 217 281.4 212 278.8L193.4 270.6C195.6 264 199 256.6 203.4 248.6C201 234 196 219 190 211Z';
  const mailLight = (s: 1 | -1): Height => (x, y) => {
    const q = s < 0 ? x : 300 - x;
    const [ex, ey, wx, wy] = s < 0 ? [82, 262, 126.6, 230] : [82, 265, 126.6, 251];
    const L = Math.hypot(wx - ex, wy - ey);
    // De través no antebraço: -1 em cima, 1 embaixo.
    const t = ((q - ex) * -(wy - ey) + (y - ey) * (wx - ex)) / L / 13;
    const tube = Math.sqrt(Math.max(0, 1 - (t * 0.94) ** 2));
    const fore = clamp((t + 1.15) / 0.3);
    const under = clamp((y - 208) / 24);
    const arm = 0.16 + 0.3 * clamp((104 - q) / 20);
    // O fogo vem de baixo, à esquerda: acende a barriga do antebraço de lá; no outro, só o topo pega o frio.
    const lit = s < 0 ? 0.22 + 0.62 * tube * clamp(0.62 + 0.4 * t) : 0.16 + 0.46 * tube * clamp(0.7 - 0.36 * t);
    return clamp((arm * (1 - fore) + lit * fore) * (0.3 + 0.7 * under));
  };
  const upper = ([-1, 1] as const).map((s) => { const d = s < 0 ? ARM_L : ARM_R; const id = `${P}-manga${s < 0 ? 'e' : 'd'}`; defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath>`; return soft(d, '#000', 0.7, 'b2') + chain({ clip: id, d, box: s < 0 ? [62, 196, 120, 282] : [180, 196, 238, 286], light: mailLight(s), tones: TONES, lean: (x) => { const q = s < 0 ? x : 300 - x; return 3 - ((q - 90) / 8.4) ** 2 + clamp((q - 92) / 10) * -4; } }) + el(d, 'fill="none" stroke="#060404" stroke-width="1"'); }).join('');
  const bracer = (s: 1 | -1, wrist: Pt): string => {
    const E: Pt = s < 0 ? ELBOW : [300 - ELBOW[0], ELBOW[1] + 3];
    const a: Pt = [E[0] + (wrist[0] - E[0]) * 0.4, E[1] + (wrist[1] - E[1]) * 0.4];
    const deg = (Math.atan2(wrist[1] - E[1], wrist[0] - E[0]) * 180) / Math.PI;
    const L = Math.hypot(wrist[0] - a[0], wrist[1] - a[1]);
    const m = place(a[0], a[1], deg);
    const T = (d: string): string => move(d, m);
    // O debrum de couro da manga, por cima da malha e do braçal.
    const band = (x: number, w: number): string => plate(T(`M${f(x)} ${f(-w)}C${f(x + 2.4)} ${f(-w * 0.5)} ${f(x + 2.4)} ${f(w * 0.5)} ${f(x)} ${f(w)}L${f(x + 5)} ${f(w - 0.4)}C${f(x + 7.4)} ${f(w * 0.5)} ${f(x + 7.4)} ${f(-w * 0.5)} ${f(x + 5)} ${f(-w + 0.4)}Z`), { metal: { ...HIDE, tint: [0.17, 0.07, 0.035] }, form: barrel(a, wrist, 14.6, 11), bevel: 1, z: 24, drop: 0 });
    const stud = (x: number): string => { const [px, py] = [m[0] * (x + 3.4) + m[4], m[1] * (x + 3.4) + m[5]]; return rivet(px, py, 0.8); };
    return (
      plate(T(`M0 -11.6C3 -7 3 7 0 11.6C${f(L * 0.3)} 11.6 ${f(L * 0.7)} 10.4 ${f(L)} 9.6L${f(L)} -9.6C${f(L * 0.7)} -10.4 ${f(L * 0.3)} -11.6 0 -11.6Z`), { form: barrel(a, wrist, 15.8, 11), bevel: 1.8, z: 18, drop: 0, ridges: [{ line: [a, [(a[0] + wrist[0]) / 2, (a[1] + wrist[1]) / 2 - 0.6], wrist], width: 1.4, depth: -1.2 }] }) +
      stitch(T(`M4 9.6C${f(L * 0.4)} 9.2 ${f(L * 0.7)} 8.2 ${f(L - 2)} 7.4M4 -9.6C${f(L * 0.4)} -9.2 ${f(L * 0.7)} -8.2 ${f(L - 2)} -7.4`), 0.6) + band(2.6, 13.2) + stud(2.6)
    );
  };
  /** O cano da luva: uma boca larga de couro, por cima do fim do braçal, com a correia no punho. */
  const cuff = (s: 1 | -1, [x, y]: Pt, deg: number): string => {
    const m = place(x, y, deg);
    const T = (d: string): string => move(d, m);
    const [a, b]: [Pt, Pt] = [[m[4], m[5]], [m[0] * 24 + m[4], m[1] * 24 + m[5]]];
    return (
      plate(T('M0 -8.2C2.6 -4 2.6 4 0 8.2C7 9.6 14 12 20.6 14.2C25 8 25 -8 20.6 -14.2C14 -12 7 -9.6 0 -8.2Z'), { metal: { ...HIDE, tint: [0.2, 0.085, 0.036] }, form: barrel(a, b, 9.4, 16), bevel: 1.6, lip: 1.3, z: 28, step: 1, drop: 0 }) + stitch(T('M18.8 -12.2C22 -7 22 7 18.8 12.2'), 0.7) +
      plate(T('M0.6 -8.8C3 -4 3 4 0.6 8.8L6 9.8C8.4 4.4 8.4 -4.4 6 -9.8Z'), { metal: { ...HIDE, tint: [0.12, 0.05, 0.024] }, form: barrel(a, b, 10, 13), bevel: 0.9, z: 34, step: 0.95, drop: 0 }) + rivet(...(T2(m, [4.6, s * 3.4])), 0.8)
    );
  };
  const T2 = (m: readonly number[], [x, y]: Pt): [number, number] => [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];
  // ---- as ombreiras: três lâminas de couro cozido, com rebites, presas à correia do peito
  const CAP = 'M125 189C119 178 106 174 94 177C80 181 72 192 70.6 206C82 199 99 197.6 116 202C121.6 198 124.6 193.6 125 189Z';
  const LAMES = ['M70.6 203C82 196.6 99 195.6 116.6 200L114 214C99 209.6 84 210.6 71 217.6C69.4 213 69.4 208 70.6 203Z', 'M71 214.6C83 208.4 98 207.6 114 212L110.4 226C97 221.6 85 222.6 73.4 229C71.2 224.6 70.4 219.6 71 214.6Z'];
  const pauldrons =
    pair(LAMES[1]!, { form: dome([95, 212], [32, 36], 18), bevel: 2.6, lip: 1.2, z: 14, drop: 0.8 }) + pair(LAMES[0]!, { form: dome([96, 204], [34, 36], 20), bevel: 2.6, lip: 1.2, z: 18, drop: 0.8 }) +
    pair(CAP, { form: dome([98, 200], [34, 29], 24), bevel: 2.8, lip: 1.3, z: 22, drop: 0.8 }) +
    el(mirror(CAP + LAMES.join('')), 'fill="#04050c" fill-opacity=".4"') +
    [CAP, ...LAMES].map((_, i) => { const y = [201.4, 214, 225.4][i]!; const d = `M${72.6 + i * 0.4} ${y}C84 ${y - 6.4} 98 ${y - 6.8} ${114 - i * 2} ${y - 3}`; return stitch(d, 0.7) + stitch(mirror(d), 0.5); }).join('') +
    [[80, 195.6], [96, 190.4], [111, 191.6], [79, 209], [106, 205.4], [80, 221], [103, 217.8]].flatMap(([x, y]) => [rivet(x!, y!, 1), rivet(300 - x!, y!, 1)]).join('');

  // ---- a espada: ferro gasto, cravada no chão
  const [Y0, GUARD, TIP] = [200, 262, 424];
  const BLADE = `M143 ${GUARD}L157 ${GUARD}L155.2 ${TIP - 18}L151 ${TIP}L149 ${TIP}L144.8 ${TIP - 18}Z`;
  const bladeForm: Height = (x) => { const q = Math.abs(x - 150); return q < 1.8 ? -0.9 : q < 2.8 ? -0.9 + (q - 1.8) * 0.9 : -(q - 2.8) * 0.7; };
  const blade =
    soft(BLADE, '#000', 0.9, 'b3') + plate(BLADE, { metal: STEEL, form: bladeForm, bevel: 0.8, lip: 0.5, z: 34, step: 0.9, drop: 0.9, fall: [2, 1] }) +
    el(`M150 ${GUARD + 4}L150 ${TIP - 60}`, 'stroke="#120c0a" stroke-width="1.5" stroke-opacity=".75"') + el(`M143.3 ${GUARD + 4}L145 ${TIP - 18}L149 ${TIP}`, 'fill="none" stroke="#ffd0a0" stroke-width=".9" stroke-opacity=".95"') + el(`M156.7 ${GUARD + 4}L155 ${TIP - 18}L151 ${TIP}`, 'fill="none" stroke="#a8bcd8" stroke-width=".7" stroke-opacity=".8"');
  const GRIP = `M145.6 ${Y0 + 6}L154.4 ${Y0 + 6}L154.8 ${GUARD}L145.2 ${GUARD}Z`;
  let cord = '';
  for (let y = Y0 + 8; y < GUARD - 2; y += 3.2) cord += `M145.2 ${f(y)}C148 ${f(y + 1.5)} 152 ${f(y + 2.4)} 154.8 ${f(y + 2)}`;
  const half = `C157 ${GUARD - 5} 160 ${GUARD - 3} 166 ${GUARD - 2.8}C173 ${GUARD - 2.6} 178 ${GUARD - 3.6} 183 ${GUARD - 7}L189 ${GUARD - 5}L190.6 ${GUARD + 2}L186 ${GUARD + 6.4}C180 ${GUARD + 3.4} 173 ${GUARD + 3} 166 ${GUARD + 3}C160 ${GUARD + 3.2} 158 ${GUARD + 9} 150 ${GUARD + 12}`;
  const QUILLON = `M150 ${GUARD - 5}${half}Z`;
  const arm = (s: 1 | -1): string => plate(s > 0 ? QUILLON : mirror(QUILLON), { metal: IRON, form: (x, y) => 5 * Math.sqrt(Math.max(0.04, 1 - ((y - GUARD - 0.4) / (4.4 + 3.4 * clamp((Math.abs(x - 150) - 26) / 10) + 7 * clamp((15 - Math.abs(x - 150)) / 12))) ** 2)), bevel: 1.3, lip: 0.9, z: 36, step: 0.95, drop: 0.9, fall: [1, 3] });
  const guard = arm(1) + arm(-1) + plate(`M143 ${GUARD - 5.6}L157 ${GUARD - 5.6}L156 ${GUARD + 6}L150 ${GUARD + 13}L144 ${GUARD + 6}Z`, { metal: { ...IRON, tint: [0.46, 0.45, 0.45] }, form: (x) => -Math.abs(x - 150) * 0.7, bevel: 1.2, lip: 0.8, z: 40, step: 0.9, drop: 0.7, fall: [0, 1] });
  const pommel = plate(disc(150, Y0, 8), { metal: IRON, form: dome([150, Y0], [9, 9], 7), bevel: 1.4, z: 34, step: 0.9 }) + plate(disc(150, Y0, 3.6), { metal: { ...IRON, tint: [0.52, 0.5, 0.49] }, form: dome([150, Y0], [4.6, 4.6], 3), bevel: 1, z: 38, step: 0.8, drop: 0.8, fall: [0, 0.8] });
  const sword = blade + el(GRIP, `fill="url(#${P}-cabo)" stroke="#050202" stroke-width=".8"`) + el(cord, 'fill="none" stroke="#0c0402" stroke-width="1.5"') + el(cord, 'fill="none" stroke="#b07a50" stroke-width=".7"') + pommel + guard;

  // ---- as mãos enluvadas, uma sobre a outra
  const hands = gloves(P, {
    fists: [{ at: [149.4, 246], side: 1, deg: 6, s: 0.92 }, { at: [150.6, 226], side: -1, deg: -8, s: 0.92 }], mid: [150, 236],
    lamps: [
      { at: [FIRE[0], FIRE[1], 90], color: [8, 3.3, 0.9], reach: 74, wrap: 0.1, gloss: 0.5, shine: 14, shadow: 0.6, glint: [2.2, 1.2, 0.5] },
      { dir: [0.8, -0.5, 0.3], color: [0.36, 0.46, 0.66], wrap: 0, gloss: 0.3, shine: 14, shadow: 0.3 },
      { dir: [-0.2, -0.7, 0.7], color: [0.28, 0.24, 0.26], wrap: 0.1, shadow: 0.4 },
    ],
    ambient: [0.05, 0.045, 0.055], tint: linearOf('#54301c'), haze: `${P}-junta`, step: 0.9,
  });

  // ---- a gola do capuz sobre os ombros
  const COWL = 'M124 160C116 172 108 182 101 190C108 200 118 206 128 208C134 214 142 217 150 219C158 217 166 214 172 208C182 206 192 200 199 190C192 182 184 172 176 160Z';
  const wrap = (x: number, y: number): number => Math.hypot((x - 150) * 0.86, y - 150);
  const cowl = fabric({
    id: `${P}-gola`, d: COWL, box: [98, 158, 202, 222], scene: SCENE,
    height: (x, y) => pleat(wrap(x, y) * 0.42 + Math.sin((x - 150) / 13) * 0.9) * 3.6 + pleat((x - 150) / 9 + 0.6) * 1.2 + Math.cos((x - 150) / 40) * 8,
    tint: (x, y) => { const k = (0.24 + 0.76 * clamp(pleat(wrap(x, y) * 0.42 + Math.sin((x - 150) / 13) * 0.9) * 1.3 - 0.1)) * (0.5 + 0.5 * clamp((wrap(x, y) - 26) / 14)); return [0.115 * k, 0.092 * k, 0.078 * k]; },
    step: 1.4, haze: `${P}-linho`,
  });
  defs0 += cowl.defs;

  // ---- a cabeça: o capuz que assenta na testa, o rosto na sombra, a barba e o cabelo que sai por baixo
  const HOOD = 'M147 107.6C139 107.4 134 111 130 115C123 120 119.6 128 118 137C115.8 148 118 158 114 167C112.6 172 111 175.6 108.4 180C120 189.4 134 194 150 194C166 194 180.6 189 192 179C188 173 186 168 185.4 161C184.6 153 183.8 146 181.4 137C179 127 174 119.6 167 115C161 111 154 107.8 147 107.6Z';
  const fold = (x: number, y: number): number => Math.hypot((x - 150) * 1.06, (y - 152) * (y < 152 ? 1.05 : 0.5)) * 0.46 + Math.sin(y / 19 + (x < 150 ? 0 : 2)) * 0.7;
  const deep = (x: number, y: number): number => clamp((y - 120) / 34) * (0.7 + 0.3 * clamp((y - 150) / 30));
  const hood = fabric({
    id: `${P}-capuz`, d: HOOD, box: [106, 108, 194, 198], scene: SCENE,
    height: (x, y) => dome([150, 154], [42, 46], 34)(x, y) + wave(fold(x, y)) * 5 * deep(x, y),
    tint: (x, y) => { const k = 0.34 + 0.66 * (1 - deep(x, y) * (1 - clamp(wave(fold(x, y)) * 1.5 - 0.35))); return [0.118 * k, 0.094 * k, 0.078 * k]; },
    step: 1.3, haze: `${P}-linho`,
  });
  defs0 += hood.defs;
  const MOUTH = 'M150 125C138 125 130.6 134 129.6 148C128.8 162 131 176 137 188L163 188C169 176 171.2 162 170.4 148C169.4 134 162 125 150 125Z';
  const face = clay({ mid: [150, 158], zoom: 3.2, at: place(150, 149, 0, 1.02), join: 1.6, fold: 4, parts: faceParts, creases: faceCreases });
  const faceArt = flesh(face, {
    id: `${P}-rosto`,
    lamps: [{ dir: [-0.6, 0.62, 0.42], color: [0.75, 0.3, 0.08], wrap: 0, shadow: 0.9 }, { dir: [-0.96, 0.1, -0.05], color: [1.5, 0.66, 0.2], wrap: 0, tight: 2, rim: 2, shadow: 0 }, { dir: [0.97, -0.1, -0.05], color: [0.3, 0.4, 0.6], wrap: 0, tight: 2, rim: 2, shadow: 0 }],
    ambient: [0.016, 0.012, 0.014], tint: () => linearOf('#a87a5c'), haze: `${P}-junta`, step: 1, fine: 6,
  });
  const cave = el(MOUTH, 'fill="#060304"') + `<g clip-path="url(#${P}-vao)">${faceArt}${el(MOUTH, `fill="url(#${P}-sombra)"`)}</g>`;
  const RIM: readonly Pt[] = [[150, 206], [140, 200], [133, 189], [129.6, 176], [128.6, 160], [128.6, 146], [132.4, 133.4], [139.6, 125.2], [148.6, 122], [158.4, 124.6], [166.8, 133], [170.6, 146], [172.2, 160], [170.4, 176], [167, 189], [160, 200], [150, 206]];
  const rimKs = spine(RIM, 60);
  const brim = plate(ribbon(rimKs, (u) => 2.3 + 1.5 * Math.sin(Math.PI * u) ** 2 + 0.42 * Math.sin(u * 23) + 0.34 * Math.sin(u * 41 + 1)), { metal: { ...WOOL, tint: [0.125, 0.102, 0.088] }, form: add(rod(rimKs, () => 4.6), (x, y) => Math.sin(Math.atan2(x - 150, 150 - y) * 9 + 0.6) * 1.1), bevel: 0.9, z: 34, step: 1, drop: 0.9, fall: [0, 1.4] });
  /** O castanho do cabelo, da sombra ao fio aceso pela fogueira; do lado direito, o resto de luz é frio. */
  const brown = (x: number, y: number, k: number): string => {
    const heat = clamp((168 - x) / 40) * clamp((y - 140) / 36);
    const cold = clamp((x - 162) / 14);
    const [lo, mid, hi] = [linearOf('#120906'), blend(linearOf('#3a2116'), linearOf('#8a4820'), heat), blend(blend(linearOf('#6a4c38'), linearOf('#f0a052'), heat), linearOf('#8fa2bc'), cold * 0.7)];
    const c = k < 0.5 ? blend(lo, mid, k * 2) : blend(mid, hi, k * 2 - 1);
    // Nasce da sombra do capuz: escura em cima, acesa embaixo.
    const v = 0.12 + 0.88 * clamp((y - 156) / 30) ** 1.2;
    return hexOf([c[0] * v, c[1] * v, c[2] * v]);
  };
  const both = (seed: number, n: number, per: number, w: number, lane: (t: number, q: () => number) => Pt[]): Lock[] => [...tufts(seed, { n, per, span: 0.24, w, lit: -1, lane }), ...tufts(seed + 1, { n, per, span: 0.24, w, lit: -1, lane: (t, q) => flipPts(lane(t, q)) })];
  const BEARD = 'M134 160C133 172 135 184 141 194C144 196.6 147 198.6 150 199.6C153 198.6 156 196.6 159 193C165 184 167 172 166 160C162 168 157 170.6 150 170.6C143 170.6 138 168 134 160Z';
  const beard = soft(BEARD, '#030102', 0.9, 'b2') + el(BEARD, 'fill="#1a0e09"') + tress(28, [
    ...both(281, 5, 6, 1.35, (t, q) => { const x = 134.6 + t * 13.6; return [[x, 158 + 12 * t ** 0.6], [x - 1 + t * 0.8 + Math.sin(t * 9) * 0.8, 171 + t * 8], [x + 1.4 - t * 0.4, 180 + t * 6], [x + 6.6 - t * 5.4, 189 + t * 8 + q() * 3]]; }),
    ...tufts(285, { n: 5, per: 5, span: 0.3, w: 1.2, lit: -1, lane: (t, q) => [[142 + t * 16, 169], [142.6 + t * 14.8, 179], [144.8 + t * 10.4, 188], [147 + t * 6, 195 + q() * 5]] }),
    ...both(287, 3, 5, 1.05, (t, q) => [[149.8 - t * 1.4, 167 + t * 2.2], [145.6 - t * 1.4, 168.2 + t * 3], [140.8 - t * 1.4, 171.4 + t * 3.6], [136.4 - t * 0.6, 177 + t * 4 + q() * 2]]),
  ], brown, { strands: 3, width: 0.45, lit: -1 });
  const hair = tress(29, both(291, 4, 6, 1.7, (t, q) => { const x = 134.6 - t * 2.4; return [[x, 154 + t * 5], [x - 0.6 - t, 168], [x - 4 - t * 5 + Math.sin(t * 7) * 2, 184], [x - 7 - t * 5, 200], [x - 4 - t * 9 + q() * 4, 214 + Math.sin(t * 5) * 7 + q() * 6]]; }), brown, { strands: 3, width: 0.5, lit: -1 });

  // ---- a fogueira: pedras em volta, a lenha e as chamas
  const [fx, fy] = FIRE;
  const log = (a: Pt, b: Pt, w: number): string => plate(ribbon(spine([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1], b], 16), (u) => w * (0.94 + 0.1 * Math.sin(u * 21))), { metal: { tint: [0.075, 0.045, 0.03], matte: 1 }, form: add(barrel(a, b, w + 0.8, w + 0.8), (x, y) => Math.sin((x + y * 2) * 1.6) * 0.5), bevel: 1, z: -40, drop: 0.7 });
  const embersBed = `<ellipse cx="${fx}" cy="${fy + 10}" rx="34" ry="8" fill="#ff5a14" filter="url(#${P}-b3)"/>` + `<ellipse cx="${fx}" cy="${fy + 10}" rx="22" ry="4.6" fill="#ffc35c" filter="url(#${P}-b2)"/>`;
  const rockAt = (x: number, y: number, w: number, seed: number): string => { const q = rng(seed); const n = 8; const pts = Array.from({ length: n }, (_, i): Pt => { const a = (i / n) * Math.PI * 2 + between(q, -0.2, 0.2); return [x + Math.cos(a) * w * between(q, 0.82, 1.1), y + Math.sin(a) * w * 0.68 * between(q, 0.82, 1.12)]; }); return plate(line(pts) + 'Z', { metal: { tint: [0.085, 0.07, 0.064], matte: 1 }, form: dome([x, y], [w * 1.2, w * 0.86], w * 0.7), bevel: 2.4, lip: 1.4, z: -30, drop: 0.9 }); };
  const flames = (seed: number, tall: number, wide: number, dx: number): string => blaze({ seed, box: [0, 292, 122, 414], heat: (x, y) => { const h = clamp((fy + 12 - y) / tall); const c = fx + dx + Math.sin(y / 15) * 4 * h; return 1.34 * (1 - h) ** 0.72 * clamp(1.3 - Math.abs(x - c) / (3 + wide * (1 - h) ** 0.8)) * clamp((fy + 16 - y) / 6); }, haze: `${P}-fogo`, size: [7, 24], tear: 1.15, step: 1.35 });
  const fire =
    `<ellipse cx="${fx}" cy="${fy + 14}" rx="66" ry="16" fill="#000" fill-opacity=".6" filter="url(#${P}-b6)"/>` + [[14, 398, 9], [30, 394, 8], [72, 394, 8], [88, 399, 9]].map(([x, y, w], i) => rockAt(x!, y!, w!, 31 + i)).join('') + embersBed +
    log([26, 404], [66, 384], 5) + log([78, 405], [38, 385], 5) + log([50, 408], [56, 380], 4.4) + flames(27, 92, 26, 0) + flames(26, 58, 20, 3) +
    [[22, 407, 10], [44, 410, 9], [64, 410, 10], [84, 407, 9]].map(([x, y, w], i) => rockAt(x!, y!, w!, 41 + i)).join('') +
    `<g style="mix-blend-mode:screen"><ellipse cx="${fx}" cy="${fy + 11}" rx="42" ry="9" fill="#ff6a18" fill-opacity=".5" filter="url(#${P}-b3)"/>` + [[22, 401.6, 8], [44, 404.6, 7], [64, 404.6, 8], [84, 401.6, 7]].map(([x, y, w]) => el(`M${x! - w!} ${y! + 1}Q${x} ${y! - 2.6} ${x! + w!} ${y! + 1}`, `fill="none" stroke="#ffc070" stroke-width="1.5" stroke-opacity=".85" stroke-linecap="round" filter="url(#${P}-b05)"`)).join('') + '</g>';

  // ---- o fundo: o crepúsculo, a fumaça, o campo com as lanças quebradas
  const hill = (seed: number, y: number, a: number): string => { const n = fbm(seed, 3); return `M-4 430L-4 ${f(y)}` + Array.from({ length: 32 }, (_, i) => `L${i * 10} ${f(y + n(i / 5, seed) * a)}`).join('') + 'L304 430Z'; };
  const spear = (x: number, y: number, deg: number, len: number, whole: boolean): string => { const m = place(x, y, deg); return move(`M-0.9 6L-0.7 ${-len}L0.7 ${-len}L0.9 6Z` + (whole ? `M0 ${-len - 13}C2.6 ${-len - 8} 2.8 ${-len - 4} 0.9 ${-len + 1}L-0.9 ${-len + 1}C-2.8 ${-len - 4} -2.6 ${-len - 8} 0 ${-len - 13}Z` : `M-0.7 ${-len}L-1.4 ${-len - 4}L-0.2 ${-len - 1.6}L0.5 ${-len - 6}L0.7 ${-len}Z`), m); };
  const SPEARS = [[22, 306, -11, 52, true], [34, 304, 7, 36, false], [44, 308, -26, 44, false], [12, 310, 18, 34, false], [251, 304, 9, 66, true], [268, 308, -14, 40, false], [284, 306, 13, 50, true], [240, 308, 24, 30, false], [276, 312, 30, 30, false]] as const;
  const spears = SPEARS.map(([x, y, a, l, w]) => spear(x, y, a, l, w)).join('');
  const BANNER = 'M259 240C266 238 270 243 277 241C282 240 285 242 288 241L284 249L288 256C282 258 278 255 272 257C267 258 263 255 257.6 257Z';
  const FIRES = [[30, 301, 2.4], [70, 299, 1.7], [232, 299, 1.8], [262, 302, 2.6], [288, 300, 1.8]] as const;
  const farFires = FIRES.map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${f(s * 5)}" ry="${f(s * 4)}" fill="#ff7a24" fill-opacity=".5" filter="url(#${P}-b3)"/>` + el(`M${x} ${y + 1}C${f(x - s * 1.1)} ${y + 1} ${f(x - s * 0.9)} ${f(y - s * 1.2)} ${f(x - s * 0.2)} ${f(y - s * 2.6)}C${f(x + s * 0.1)} ${f(y - s * 1.5)} ${f(x + s * 1.1)} ${y + 1} ${x} ${y + 1}Z`, `fill="#ffc060" filter="url(#${P}-b05)"`)).join('');
  const clod = fbm(17, 4);
  const soil = Array.from({ length: 53 }, (_, i): Pt => { const x = -6 + i * 6; return [x, 401 + clod(x / 17, 3) * 5 - 5.4 * Math.exp(-(((x - 150) / 17) ** 2)) + 3 * clamp((x - 200) / 60)]; });
  const mound =
    soft(`${line(soil)}L306 432L-6 432Z`, '#000', 0.9, 'b3') +
    plate(`${line(soil)}L306 434L-6 434Z`, { metal: { tint: [0.075, 0.046, 0.032], matte: 1 }, form: add((x, y) => 9 - ((y - 424) / 9) ** 2, (x, y) => clod(x / 6, y / 4) * 4.4 + clod(x / 2.4, y / 2) * 0.8), bevel: 1.4, z: -20, drop: 0, step: 1.7 }) +
    soft('M142 397.6C146 394.4 154 394.4 158 397.6L154 400.4L146 400.4Z', '#030101', 0.9, 'b1') + [[139, 398.6, 2.6, 61], [161.6, 399, 2.2, 62], [145.4, 401.4, 1.8, 63], [156, 402, 2.4, 64], [170, 401.6, 1.6, 65], [131, 401.8, 1.8, 66]].map(([x, y, w, s]) => rockAt(x!, y!, w!, s!)).join('');
  const arms = bracer(-1, [126.6, 230]) + bracer(1, [173.4, 251]);
  const cuffs = cuff(1, [129.4, 229.6], 157) + cuff(-1, [170.6, 250.6], 11);
  /** A sombra dos braços no corpo, solta atrás deles: assim a beira acesa não a pega. */
  const ARMS = 'M94 242L126 221L132 240L106 260ZM206 250L174 240L172 262L200 272Z';

  // O mato seco na frente das botas: a figura é cortada na canela, atrás dele.
  const gq = rng(77);
  let [blades, tips] = ['', ''];
  for (let i = 0; i < 230; i++) {
    const x = between(gq, 88, 292);
    const near = Math.exp(-(((Math.abs(x - 150) - 26) / 20) ** 2));
    const [h, lean, w] = [between(gq, 5, 13) + near * between(gq, 2, 12) - 6 * Math.exp(-(((x - 150) / 9) ** 2)), between(gq, -5, 6), between(gq, 0.5, 1.1)];
    if (h < 3) continue;
    const y = 408 + between(gq, -4, 4);
    blades += `M${f(x - w)} ${f(y)}Q${f(x - w * 0.4 + lean * 0.2)} ${f(y - h * 0.6)} ${f(x + lean)} ${f(y - h)}Q${f(x + w + lean * 0.3)} ${f(y - h * 0.5)} ${f(x + w)} ${f(y)}Z`;
    if (x < 150 + between(gq, -10, 40)) tips += `M${f(x - w * 0.4 + lean * 0.3)} ${f(y - h * 0.5)}Q${f(x + lean * 0.6)} ${f(y - h * 0.8)} ${f(x + lean)} ${f(y - h)}`;
  }
  // A terra que a lâmina revolveu: torrões em volta do corte, por cima da relva.
  const clods = soft('M134 399C140 393 160 393 166 399L166 406L134 406Z', '#050203', 0.95, 'b1') + ([[137.6, 402.4, 3, 71], [143, 399.6, 2.7, 72], [149.4, 401.8, 3.2, 73], [156, 399.4, 2.6, 74], [161.6, 402.2, 3, 75], [146, 404.6, 2.4, 76], [154, 404.4, 2.6, 77], [132.6, 404.6, 2, 78], [167, 404.8, 1.8, 79]] as const).map(([x, y, w, s]) => { const q = rng(s); const pts = Array.from({ length: 9 }, (_, i): Pt => { const a = (i / 9) * Math.PI * 2; return [x + Math.cos(a) * w * between(q, 0.74, 1.14), y + Math.sin(a) * w * 0.74 * between(q, 0.74, 1.14)]; }); return plate(line(pts) + 'Z', { metal: { tint: [0.07, 0.042, 0.028], matte: 1 }, form: add(dome([x, y], [w * 1.15, w * 0.9], w * 0.8), (a, b) => clod(a / 1.6, b / 1.4) * 0.8), bevel: 1.4, z: -20, drop: 0.7, step: 0.9 }); }).join('');
  const grass = soft('M92 402C112 390 134 388 150 392C166 388 190 390 212 402L212 412L92 412Z', '#050203', 0.85, 'b2') + el(blades, 'fill="#0d0706"') + el(tips, 'fill="none" stroke="#c87434" stroke-width=".5" stroke-opacity=".6"');

  const defs = `
${blurs(P)}
${zones.defs}${dust.defs}${smith.defs()}${defs0}${hands.defs}
<clipPath id="${P}-vao"><path d="${MOUTH}"/></clipPath>
${linear(`${P}-ceu`, [0, 0], [0, 310], [[0, '#07060a'], [0.36, '#150d12'], [0.62, '#3a1c1a'], [0.84, '#8a3f20'], [1, '#d0722c']])}
${radial(`${P}-frio`, [262, 196], 130, [[0, '#50708e', 0.55], [0.5, '#33495e', 0.26], [1, '#22303e', 0]])}
${radial(`${P}-clarao`, FIRE, 190, [[0, '#ff8a30', 0.6], [0.35, '#c84a14', 0.28], [1, '#7a2408', 0]])}
${radial(`${P}-calor`, [FIRE[0], FIRE[1] - 10], 230, [[0, '#ffa850', 0.5], [0.4, '#ff9a48', 0.3], [0.75, '#c87a48', 0.12], [1, '#c87a48', 0]])}
${linear(`${P}-noite`, [130, 0], [300, 0], [[0, '#04060e', 0], [0.36, '#04060e', 0.44], [1, '#04060e', 0.66]])}
${linear(`${P}-sombra`, [0, 126], [0, 186], [[0, '#040203', 0.98], [0.42, '#040203', 0.9], [0.72, '#040203', 0.66], [1, '#040203', 0.4]])}
${linear(`${P}-cabo`, [145, 0], [155, 0], [[0, '#7a4826'], [0.4, '#4a2814'], [1, '#160a05']])}
${linear(`${P}-terra`, [0, 300], [0, 420], [[0, '#2a130c'], [0.35, '#170b08'], [1, '#080405']])}
${radial(`${P}-quieto`, [246, 352], 88, [[0, '#050304', 0.5], [0.62, '#050304', 0.34], [1, '#050304', 0]])}
<filter id="${P}-pano" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".95"/></filter>
<filter id="${P}-aba" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.5"/></filter>
<filter id="${P}-linho" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-fogo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".6"/></filter>
${[['q', '#ffa050', -1.4, 1], ['f', '#a4bcdc', 1.5, -0.7]].map(([k, c, dx, dy]) => `<filter id="${P}-beira-${k}" primitiveUnits="userSpaceOnUse" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="14" intercept="-13"/></feComponentTransfer><feOffset in="a" dx="${-Number(dx)}" dy="${-Number(dy)}" result="b"/><feComposite in="a" in2="b" operator="out"/><feGaussianBlur stdDeviation=".5"/><feComposite in2="a" operator="in" result="c"/>${[0, 1, 2].map((i) => `<feFlood ${k === 'q' ? `x="0" y="0" width="${120 + i * 40}" height="440"` : `x="${134 + i * 26}" y="0" width="${176 - i * 26}" height="440"`} flood-color="${c}" flood-opacity="${k === 'q' ? 0.42 : 0.15}"/><feComposite in2="c" operator="in" result="d${i}"/>`).join('')}<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="d0"/><feMergeNode in="d1"/><feMergeNode in="d2"/></feMerge></filter>`).join('')}
<filter id="${P}-fumaca" filterUnits="userSpaceOnUse" x="0" y="60" width="300" height="250" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .026" numOctaves="5" seed="12"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .025  0 0 0 0 .03  2.6 0 0 0 -1.05"/></filter>`;

  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-frio)"/><rect y="60" width="300" height="250" filter="url(#${P}-fumaca)" opacity=".8"/>`;
  const fundoMeio =
    el(hill(5, 296, 7), 'fill="#2c1510"') + farFires + el(BANNER, 'fill="#1a0c0c"') + el(spears, 'fill="#120908"') + el(spears, `fill="none" stroke="#c86a34" stroke-width=".4" stroke-opacity=".6" transform="translate(-.4 0)"`) +
    el(hill(8, 316, 9), `fill="url(#${P}-terra)"`) + `<rect width="300" height="420" fill="url(#${P}-clarao)" style="mix-blend-mode:screen"/>` + zones.body;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a figura
  const lit = (d: string): string => `<g filter="url(#${P}-beira-f)"><g filter="url(#${P}-beira-q)">${d}</g></g>`;
  /** As sombras das peças de um grupo, soltas atrás dele: assim a beira acesa não as pega. */
  const cast = (d: string): string => el(d, `transform="translate(1 2.4)" fill="#040203" fill-opacity=".8" filter="url(#${P}-b2)"`);
  const corpo =
    lit(cape.body) + soft('M104 200L196 200L204 300L196 420L104 420L96 300Z', '#030102', 0.8, 'b6') + lit(legs) + hem + skirt + torso + baldric + belt + pouch + soft('M74 262L128 222L176 238L228 266L214 282L174 262L128 252L88 280Z', '#030102', 0.7, 'b3') + cast(ARMS) + upper + lit(arms) + flaps.map((a) => cast(a.d) + lit(a.body)).join('') + lit(pauldrons) +
    soft(COWL, '#000', 0.8, 'b2') + lit(cowl.body) + lit(soft(HOOD, '#000', 0.6, 'b2') + hood.body) + cave + lit(brim) + hair + beard;
  const detalhe =
    sword + el(hands.outline, `transform="translate(1 2)" fill="#000" fill-opacity=".85" filter="url(#${P}-b1)"`) + lit(hands.body) + lit(cuffs);
  const GROW = ' transform="matrix(1.08 0 0 1.08 -12 -33)"';
  const figura = group(`${P}-criatura-corpo`, corpo, GROW) + group(`${P}-criatura-detalhe`, detalhe, GROW);
  const primeiroPlano = `<rect width="300" height="420" fill="url(#${P}-calor)" style="mix-blend-mode:overlay"/><rect width="300" height="420" fill="url(#${P}-noite)"/><rect x="150" y="260" width="150" height="160" fill="url(#${P}-quieto)"/>` + mound + grass + clods + fire;

  // ---- as faíscas que sobem da fogueira e a cinza
  let [sparks, ash] = ['', ''];
  for (let i = 0; i < 70; i++) {
    const t = r() ** 1.3;
    const [x, y] = [fx + between(r, -26, 30) * (0.4 + t * 1.5) + t * 20, 350 - t * 210];
    if (inCalmZone(x, y) || (Math.abs(x - 150) < 26 && y < 262)) continue;
    if (i % 4) { const l = between(r, 0.4, 3.4) * (1 - t * 0.7); sparks += `<path d="M${f(x)} ${f(y)}l${f(between(r, -0.5, 1) * l * 0.4)} ${f(-l)}" stroke="${mix('#ff8a2a', '#ffe8a8', r())}" stroke-width="${f(between(r, 0.4, 0.9))}" stroke-opacity="${f(between(r, 0.5, 1))}"/>`; } else ash += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.4, 0.8))}" fill="#a89a90" fill-opacity=".5"/>`;
  }
  const sparkArt = `<g fill="none" stroke-linecap="round">${sparks}</g>`;
  const efeitos = `<g filter="url(#${P}-b1)" opacity=".8">${sparkArt}</g>${sparkArt}${ash}${dust.body}`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const guerreiro: CardSpec = {
  deck: 'humano',
  file: '02-guerreiro',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um guerreiro de capuz e barba, o rosto na sombra, com as duas mãos no punho da espada cravada no chão, entre a fogueira e o campo de batalha.',
  draw,
};
