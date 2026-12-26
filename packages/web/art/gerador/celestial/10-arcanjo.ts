/**
 * Celestial 10, o Arcanjo (faixa 5: raios divinos a partir do centro). Figura inteira, pairando sobre o mar de nuvens. Atrás dele as nuvens se
 * rasgam num corte de luz dourada, que é a luz da carta: ele fica na contraluz. A armadura é montada placa por placa, cada uma com
 * o seu rebordo: escura no meio, acesa nas beiras pelo rasgo e, por dentro, pela lâmina. As duas manoplas fecham no punho da espada, uma acima da outra; a capa
 * azul-real se abre em pregas; as asas têm voo e cinco fileiras (`asa.ts`). O rosto continua apagado. O halo fica abaixo do "10". Família de cor: ouro
 * intenso, com o azul-real só nos cantos e nas sombras.
 */
import { between, blurs, f, group, inCalmZone, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, film, linear, mirror, mix, move, place, radial, ramp, relief, ribbon, spine } from '../egito/comum.ts';
import { bulk, contour, hexOf, lighting, limb, linearOf, mass, tress, tufts, type Vec } from '../pelo.ts';
import { spanTo } from '../pena.ts';
import { plume, wing, type Plume } from '../asa.ts';
import { dots, drape, type Box } from '../tecido.ts';
import type { Sun } from '../natureza.ts';
import { bank, cloud, type Puff } from '../nuvem.ts';
import { calmMask } from './ceu.ts';

const P = 'c10';
const HALO: Pt = [150, 152];
const RIFT: Pt = [150, 226];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const blend = (a: Vec, b: Vec, k: number): Vec => {
  const t = clamp(k);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const flip = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [300 - x, y]);

/** O osso da asa direita, do ombro à ponta da mão, e para onde as penas apontam. */
const BONE: Pt[] = [[166, 198], [184, 178], [204, 162], [225, 151], [245, 148], [262, 152], [276, 162]];
const FALL = ramp([[0, 96], [0.2, 86], [0.4, 74], [0.6, 62], [0.8, 48], [1, 30]]);

/** A capa: do ombro à barra. `half` é a meia-largura em cada altura; a barra ondula com as pregas. */
const half = ramp([[176, 36], [200, 57], [232, 67], [270, 72], [310, 78], [350, 86], [372, 89]]);
const across = (x: number, y: number): number => (x - 150 - (y - 200) * 0.03) / half(y);
const folds = (u: number, v: number): number => Math.cos(u * 11.4 + 0.5 + v * 0.7) * 0.62 + Math.cos(u * 21 + 1.9 - v * 1.3) * 0.24 + Math.cos(u * 4.6 - 0.7) * 0.4;
const hemY = (u: number): number => 352 + folds(u, 1) * 6.4 + 5 * u * u;

function draw() {
  const r = rng(1010);
  const zones = calm(P, '#050826', 0.98, true, 'vm');
  const corner = calm(`${P}-r`, '#050824', 0.92, false, 'c');
  const dust = film(`${P}-grao`, 21, 0.1);
  let defs0 = '';
  let count = 0;

  // ---- a armadura: cada placa tem contorno, bisel e rebordo próprios; a de trás entra primeiro
  const steel = (d: string, o: { fill?: string; trim?: number; shade?: number; lit?: boolean; grooves?: string; sheen?: string } = {}): string => {
    const id = `${P}-p${count++}`;
    defs0 += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    const w = o.trim ?? 1.7;
    return (
      el(d, `transform="translate(0 1.8)" fill="#0a0508" fill-opacity="${o.shade ?? 0.7}" filter="url(#${P}-b1)"`) +
      el(d, `fill="url(#${P}-${o.fill ?? 'bronze'})" filter="url(#${P}-chapa)"`) +
      `<g clip-path="url(#${id})">` +
      (o.sheen ?? '') +
      (o.grooves ? el(o.grooves, 'fill="none" stroke="#1c0d06" stroke-width="1.3" stroke-opacity=".75"') + el(o.grooves, 'fill="none" stroke="#ffe6a8" stroke-width=".5" stroke-opacity=".8" transform="translate(0 .9)"') : '') +
      (o.lit ? el(d, `fill="url(#${P}-acesa)" style="mix-blend-mode:screen"`) : '') +
      (w ? el(d, `fill="none" stroke="#2a1408" stroke-width="${f(w * 2 + 1.3)}" stroke-opacity=".7"`) + el(d, `fill="none" stroke="url(#${P}-ouro)" stroke-width="${f(w * 2)}" filter="url(#${P}-debrum)"`) : '') +
      '</g>'
    );
  };
  const pair = (d: string, o: Parameters<typeof steel>[1] = {}, other: Parameters<typeof steel>[1] = {}): string => steel(d, o) + steel(mirror(d), { ...o, ...other, grooves: o.grooves ? mirror(o.grooves) : undefined });

  /** Uma perna, desenhada do lado esquerdo e espelhada; `dy` levanta a outra. */
  const leg = (s: 1 | -1, dy: number): string => {
    const g = (d: string): string => move(s < 0 ? mirror(d) : d, [1, 0, 0, 1, 0, dy]);
    return (
      steel(g('M126 290C125 300 126.6 310 129.4 319L146.4 319C148 310 148.4 300 148 290Z'), { fill: 'fundo', lit: true }) +
      steel(g('M132.4 357C130.8 364 132.4 372 139.6 385C145.4 373 146.4 364.6 144.4 357C140.4 360 136.4 360 132.4 357Z'), { fill: 'fundo', trim: 1, lit: true, grooves: g('M131 365.4Q138.6 369 146 365M132 371.6Q139 375 145.4 371.4') }) +
      steel(g('M129.4 330C126.6 340 128 350 132 360.6L144.8 360.6C147.8 350 148.8 340 146.8 330C141 334 135 334 129.4 330Z'), { fill: 'fundo', lit: true, grooves: g('M138.2 335L138.8 357') }) +
      steel(g('M130 316C123.6 314.4 120.6 319 121.2 325.6C124.6 329 128.6 328 131.4 326Z'), { trim: 0.9 }) +
      steel(g('M138.2 311.4C143.6 311.6 148 315 148.6 320.6C148.2 327 143.8 332 138.2 334.4C132.6 332 128.2 327 127.8 320.6C128.4 315 132.8 311.6 138.2 311.4Z'), { trim: 1.3, lit: true, grooves: g('M138.2 314L138.2 332') })
    );
  };
  const legs = leg(-1, -5) + leg(1, 0);
  const skirt =
    pair('M125 242L113 236.6C104.6 248 102.4 262 106.4 276C117 269 123.8 257 125 242Z', { trim: 1.4, grooves: 'M118 241C113 252 109 262 107.4 273' }) +
    pair('M138 245L122.4 241.6C116.4 256 116 274 124 290C133.4 279 138.6 263 138 245Z', { trim: 1.5, lit: true, grooves: 'M130 245C126 258 124 272 124 287' }) +
    pair('M150.4 247L134.4 245C131.4 262 133 282 141.6 298C148 286 150.8 268 150.4 247Z', { trim: 1.6, lit: true, grooves: 'M142.4 247C140.6 264 140.8 280 141.6 295' });
  const lame = (y: number, w: number): string => `M${150 - w} ${y - 3.4}C${150 - w * 0.5} ${y + 1.4} ${150 + w * 0.5} ${y + 1.4} ${150 + w} ${y - 3.4}L${150 + w + 1.4} ${y + 5}C${150 + w * 0.5} ${y + 10} ${150 - w * 0.5} ${y + 10} ${150 - w - 1.4} ${y + 5}Z`;
  const belly = [240.6, 233.6, 226.6].map((y, i) => steel(lame(y, 26.4 - i * 1.6), { fill: 'fundo', trim: 1 })).join('');
  const glow = (d: string, c: string, o: number, blur: string): string => el(d, `fill="${c}" fill-opacity="${o}" filter="url(#${P}-${blur})"`);
  // O redondo do peito: a luz de cima nos dois peitorais, o escuro embaixo deles e nas laterais.
  const pecs =
    glow('M116 202C126 214 141 214 150 208C159 214 174 214 184 202L180 226L150 236L120 226Z', '#2a1108', 0.42, 'b2') +
    glow('M112 176L124 178C120 192 118 204 124 224L112 214ZM188 176L176 178C180 192 182 204 176 224L188 214Z', '#2a1108', 0.46, 'b2') +
    glow('M125 188C129 183 139 184 144 190C142 199 131 202 125 197Z', '#ffc870', 0.6, 'b2') + glow('M157 189C162 184 171 184 174 188C175 196 166 201 158 197Z', '#f0b060', 0.42, 'b2') +
    glow('M127 187C130 184.6 135 184.6 138 186C135 188 130 190 127 191Z', '#fff4d0', 0.85, 'b05') +
    glow('M128 210H172V236H128Z', '#120608', 0.42, 'b3');
  const dome = (x: number, y: number): string => glow(`M${x - 10} ${y}C${x - 6} ${y - 9} ${x + 4} ${y - 11} ${x + 10} ${y - 8}C${x + 5} ${y - 3} ${x - 4} ${y + 1} ${x - 10} ${y}Z`, '#ffeab4', 0.75, 'b2');
  const chest = steel('M127.6 171.6C134 176 142 178.6 150 178.6C158 178.6 166 176 172.4 171.6L184 177C180.4 186 181 195 185.4 202C184.4 212 179 221 171 228C164 232 157 233.6 150 234.6C143 233.6 136 232 129 228C121 221 115.6 212 114.6 202C119 195 119.6 186 116 177Z', {
    fill: 'peito',
    trim: 2.1,
    sheen: pecs,
    grooves: 'M118 205C127 214.6 141 213.6 150 207.4C159 213.6 173 214.6 182 205M150 210V232M126 181C134 187 142 189.4 150 189.4C158 189.4 166 187 174 181',
  });
  const collar = steel('M133.6 168.4C137.6 174.6 143.6 177.4 150 177.4C156.4 177.4 162.4 174.6 166.4 168.4L171 173.4C166 181.6 158.4 185 150 185.4C141.6 185 134 181.6 129 173.4Z', { fill: 'claro', trim: 1.2 });

  // Ombreira em três folhas, braço, cotoveleira, antebraço e o punho aberto da manopla.
  const upperArm = pair('M102 204C96 212 89.6 222 87 235L105 241C110 232 118 219 123 207Z', { fill: 'fundo', trim: 1, grooves: 'M112 209C106 217 99.6 227 96 236' });
  const pauldron =
    pair('M97.4 205.4C106 200 118 198.4 127.4 201L125 210.4C116.4 208.4 107 210 99.6 215.4Z', { trim: 1.4 }) +
    pair('M95 200C104 194.4 118.4 192.6 129.4 195.6L127.2 205.6C118 202.6 106 204.2 97 210Z', { trim: 1.5 }) +
    pair('M128.4 171C116 166.4 101.6 170.6 95.6 183C91.8 191 92.4 199 95.4 205C106 199.4 119 197.6 130.4 200C133.8 189.6 133.6 179.6 128.4 171Z', { trim: 2.2, sheen: dome(109, 184) + glow('M92 196C104 192 120 190 134 194L132 204L94 208Z', '#2a1108', 0.6, 'b2'), grooves: 'M99.4 192C106 181.4 117 176.6 128.6 178.6' }, { sheen: dome(186, 184) + glow('M208 196C196 192 180 190 166 194L168 204L206 208Z', '#2a1108', 0.6, 'b2') });
  // A cotoveleira articulada: uma lâmina do lado do braço, outra do lado do antebraço e a concha por cima da dobra, com a quina para fora.
  const cop = (m: ReturnType<typeof place>): string =>
    steel(move('M-8.6 -15C-1 -16.6 7.6 -12.6 12 -7.4L8.4 -0.6C4 -5.6 -3 -8.4 -9.6 -7.6Z', m), { trim: 0.9 }) +
    steel(move('M8 -9.4C14.4 -5 16 4.6 13 11.4L6.6 11.2C9 4.6 8 -2.4 3.6 -6.6Z', m), { trim: 0.9 }) +
    steel(move('M-8.6 -9.6C-2 -11.4 5.4 -8 8.4 -2.6C10.8 2.4 10.4 7.2 7.6 11C1.6 12.8 -6 12 -9.8 8.4L-13.4 9.6L-11.8 4.4C-12.4 -0.6 -11.4 -6 -8.6 -9.6Z', m), { trim: 1.4, grooves: move('M-9.6 7.4C-4.6 3 -0.4 -1.6 1.6 -7.6M-9 8C-3 5.6 3.4 3.6 9 3.4', m) });
  const elbow = cop(place(96, 236.4, 0)) + cop(place(204, 235.4, 9, 1, true));
  // O antebraço no eixo dele: a origem no cotovelo, +x para o punho.
  const FORE = 'M2 -7.6C12 -7.4 22 -6.2 32 -4.4L32 5C22 7.6 11 8.6 2 7.8C-0.6 3 -0.6 -3 2 -7.6Z';
  const CUFF = 'M23 -8.4L35 -5.2L35 5.8L23 9.2C20.4 3.6 20.4 -3 23 -8.4Z';
  const armAt = (x: number, y: number, deg: number, back: boolean, long = 1): string => {
    const m = place(x, y, deg, long, back);
    return steel(move(FORE, m), { trim: 0, grooves: move('M4 -1C14 -1.4 22 -1 31 0', m) }) + steel(move(CUFF, m), { fill: 'claro', trim: 1.3 });
  };
  const arms = armAt(97, 236.6, -5, false, 1.08) + armAt(203, 236, 27, true, 1.16);
  /** A manopla fechada no punho: as costas da mão, quatro dedos de duas falanges, um por cima do outro, e o polegar. */
  const seg = (a: Pt, b: Pt, w: number, fill: string): string => {
    const pill = (q: number): string => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [(-(b[1] - a[1]) / l) * q, ((b[0] - a[0]) / l) * q];
      return `M${f(a[0] + nx)} ${f(a[1] + ny)}A${f(q)} ${f(q)} 0 0 1 ${f(a[0] - nx)} ${f(a[1] - ny)}L${f(b[0] - nx)} ${f(b[1] - ny)}A${f(q)} ${f(q)} 0 0 1 ${f(b[0] + nx)} ${f(b[1] + ny)}Z`;
    };
    return el(pill(w / 2 + 0.5), 'fill="#120807"') + el(pill(w / 2), `fill="${fill}" filter="url(#${P}-dedo)"`);
  };
  const fist = (y: number, s: 1 | -1): string => {
    const X = (dx: number): number => 150 - dx * s;
    const back = `M${X(16)} ${y - 5.6}C${X(12)} ${y - 7.6} ${X(8)} ${y - 7.8} ${X(5)} ${y - 7}L${X(5)} ${y + 6.8}C${X(8)} ${y + 8} ${X(12)} ${y + 7.6} ${X(16)} ${y + 6}Z`;
    let out = steel(back, { fill: 'claro', trim: 0, grooves: `M${X(14)} ${y - 3}L${X(6)} ${y - 3.4}M${X(14)} ${y + 0.4}L${X(6)} ${y + 0.2}M${X(14)} ${y + 3.6}L${X(6)} ${y + 3.8}` });
    for (let j = 3; j >= 0; j--) {
      const v = y - 5 + j * 3.4;
      out += seg([X(-1.4), v + 0.2], [X(-4.2), v + 0.6], 2.9, '#b07a34') + seg([X(5), v], [X(0.4), v], 3.3, '#f0bc62');
    }
    return out + seg([X(8), y - 7.4], [X(2), y - 9], 3.1, '#ffd68a');
  };
  const hands = fist(232.4, 1) + fist(217.4, -1);

  // ---- a espada: pomo, punho de couro, guarda e lâmina numa peça só
  const BLADE = 'M145.6 245L154.4 245L153.6 350L150 372L146.4 350Z';
  const GUARD = 'M150 240C142 240 134 238.4 124.6 232C126.4 240 134.6 246 143.4 247L150 250.6L156.6 247C165.4 246 173.6 240 175.4 232C166 238.4 158 240 150 240Z';
  const blade =
    `<path d="M145.6 245L150 245L150 372L146.4 350Z" fill="url(#${P}-gume-e)"/><path d="M150 245L154.4 245L153.6 350L150 372Z" fill="url(#${P}-gume-d)"/>` +
    `<path d="M149 247L151 247L150.6 338L150 344L149.4 338Z" fill="#e2b45c" fill-opacity=".5"/>`;
  const sword =
    `<path d="${BLADE}" fill="#ffe6a0" fill-opacity=".9" filter="url(#${P}-b6)"/>` +
    `<path d="${BLADE}" fill="#fff6d8" stroke="#ffe9ac" stroke-width="3" stroke-opacity=".55" filter="url(#${P}-b1)"/>` +
    blade +
    `<path d="M146.8 205H153.2V243H146.8Z" fill="#2a1a16"/>` +
    steel(GUARD, { fill: 'claro', trim: 1.1 }) + steel('M150 198.6C153.2 198.6 155.4 200.8 155.4 203.8C155.4 206.8 153.2 209 150 209C146.8 209 144.6 206.8 144.6 203.8C144.6 200.8 146.8 198.6 150 198.6Z', { fill: 'claro', trim: 0.9 });
  const gem = (x: number, y: number, k: number): string =>
    `<circle cx="${x}" cy="${y}" r="${f(k + 0.9)}" fill="#3a2408"/><circle cx="${x}" cy="${y}" r="${f(k)}" fill="url(#${P}-safira)"/><ellipse cx="${f(x - k * 0.3)}" cy="${f(y - k * 0.36)}" rx="${f(k * 0.34)}" ry="${f(k * 0.22)}" fill="#fff" fill-opacity=".9"/>`;

  // ---- a capa e o saiote de pano
  const royal = linearOf('#1b2768');
  const hem = Array.from({ length: 81 }, (_, i): Pt => { const u = i / 40 - 1; const y = hemY(u); return [150 + (y - 200) * 0.03 + u * half(y), y]; });
  const side = (s: 1 | -1): Pt[] => Array.from({ length: 18 }, (_, i): Pt => { const y = 178 + (hemY(s) - 178) * (i / 17); return [150 + (y - 200) * 0.03 + s * half(y) + Math.sin(y / 23 + s) * 1.6 * clamp((y - 230) / 60), y]; });
  const capeD = [...side(-1), ...hem, ...side(1).reverse()].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
  const cape = drape({
    id: `${P}-capa`,
    d: capeD,
    box: [56, 176, 246, 370],
    height: (x, y) => { const u = across(x, y); return folds(u, clamp((y - 190) / 170)) * (4 + 8 * clamp((y - 190) / 150)); },
    lamps: [{ dir: [-0.78, -0.3, 0.42], color: [0.72, 0.78, 1.1] }, { at: [150, 300, 30], color: [2.6, 1.9, 1.2], reach: 32 }, { dir: [0.9, 0.1, 0.12], color: [0.7, 0.42, 0.3] }],
    ambient: [0.05, 0.055, 0.11],
    tint: () => royal,
    // Contra o rasgo, o pano acende perto das beiras.
    through: (x, y) => { const k = clamp((Math.abs(across(x, y)) - 0.9) / 0.1) ** 2 * Math.exp(-(((y - 250) / 80) ** 2)); return [0.34 * k, 0.17 * k, 0.05 * k]; },
    seed: 5,
    step: 1.6,
    haze: `${P}-pano`,
  });
  const under = (x: number): number => 304 + Math.cos((x - 150) * 0.36) * 1.6 - Math.abs(x - 150) * 0.05;
  const kiltD = `M124 246L176 246L${Array.from({ length: 31 }, (_, i) => { const x = 184 - i * 2.27; return `${f(x)} ${f(under(x))}`; }).join('L')}Z`;
  const kilt = drape({
    id: `${P}-saia`,
    d: kiltD,
    box: [112, 246, 188, 310],
    height: (x, y) => Math.cos(((x - 150) / (0.75 + (y - 246) / 170)) * 0.42) * (1 + 2 * clamp((y - 250) / 50)),
    lamps: [{ dir: [-0.4, -0.4, 0.7], color: [0.4, 0.46, 0.8] }, { at: [150, 300, 22], color: [3, 2.4, 1.7], reach: 22 }],
    ambient: [0.07, 0.08, 0.17],
    tint: () => linearOf('#34489c'),
    seed: 9,
    step: 1.4,
    haze: `${P}-pano`,
  });
  defs0 += cape.defs + kilt.defs;
  /** A barra bordada: uma fita de ouro que acompanha a ondulação do pano, com um fio por dentro. */
  const border = (pts: readonly Pt[], w: number): string => {
    const lift = (dy: number): Pt[] => pts.map(([x, y]) => [x, y - dy]);
    return el(ribbon(spine(lift(w), 120), () => w + 0.5), 'fill="#1a0d08" fill-opacity=".7"') + el(ribbon(spine(lift(w), 120), () => w), `fill="url(#${P}-ouro)" filter="url(#${P}-debrum)"`) + el(ribbon(spine(lift(w * 3 + 1), 120), () => 0.4), 'fill="#e8b85a" fill-opacity=".85"');
  };
  const kiltHem = Array.from({ length: 31 }, (_, i): Pt => { const x = 116.6 + i * 2.226; return [x, under(x)]; });
  const capeAll = cape.body + `<g clip-path="url(#${P}-capa)">${border(hem.filter((_, i) => i % 4 === 0), 1.7)}</g>`;
  const kiltAll = el(kiltD, `transform="translate(0 3)" fill="#05040f" fill-opacity=".6" filter="url(#${P}-b2)"`) + kilt.body + border(kiltHem.filter((_, i) => i % 2 === 0), 1.3);

  // ---- as asas: o lado de dentro na sombra azul, as pontas atravessadas pela luz do rasgo
  const feathered = (row: number, k: number, base: Pt, tip: Pt): Plume => {
    const far = clamp((Math.hypot(tip[0] - 150, tip[1] - 200) - 36) / 96);
    const low = clamp((tip[1] - 196) / 60);
    const warm = clamp(1 - Math.hypot(tip[0] - RIFT[0], tip[1] - RIFT[1]) / 118) * 0.75 + 0.12;
    void base;
    return {
      root: mix(mix(row > 2 ? '#7c88cc' : '#333d8e', row > 2 ? '#a8b2ea' : '#5a66b4', k), '#7a4a6a', warm * 0.4),
      mid: mix(mix(mix('#7886cc', '#b4bfec', k), '#eef1ff', far * 0.6), '#ffcf96', warm * 0.55),
      end: mix(mix('#c2ccf4', '#ffffff', clamp(k * 0.5 + far * 0.7)), '#ffe9bc', clamp(warm * 0.8 + low * 0.2)),
      shaft: mix('#ffffff', '#fff0cc', warm),
      edge: row > 2 ? undefined : mix('#ffffff', '#fff0cc', warm),
      barb: { color: '#3c4694', opacity: 0.2, gap: 1.7 },
    };
  };
  const span = (t: number): number => (t < 0.5 ? 58 + t * 34 : 75 + Math.sin(clamp((t - 0.5) / 0.5) * 2) * 9);
  const rows = [
    { n: 18, off: 2, len: 39, w: 6.2, to: 0.96, k: 0.4, lean: 0 },
    { n: 21, off: 0.6, len: 25, w: 5, to: 0.97, k: 0.6, lean: 0.05 },
    { n: 23, off: -1, len: 15.5, w: 4, to: 0.98, k: 0.8, lean: 0.16 },
    { n: 26, off: -2, len: 11, w: 2.9, to: 0.99, k: 0.75, lean: 0.45 },
    { n: 30, off: -2.6, len: 9.4, w: 1.9, to: 1, k: 0.95, lean: 0.86 },
  ];
  const right = wing({ seed: 12, id: `${P}-d`, bone: BONE, angle: FALL, side: -1, follow: true, filter: `${P}-pena`, paint: feathered, flight: { n: 20, len: span, w: (h) => 7.6 - h * 1.6 }, rows });
  const left = wing({ seed: 14, id: `${P}-e`, bone: flip(BONE), angle: (t) => 180 - FALL(t), side: 1, follow: true, filter: `${P}-pena`, paint: feathered, flight: { n: 20, len: span, w: (h) => 7.6 - h * 1.6 }, rows });

  // O forro: por trás das coberteiras, para nenhuma fresta virar furo.
  const bone = spine(BONE, 24);
  const lining = (s: 1 | -1): string => {
    const out = [...bone.map((k): Pt => k.p), ...bone.map((k, i): Pt => { const t = i / 24; const a = (FALL(t) * Math.PI) / 180; const l = span(t) * 0.66; return [k.p[0] + Math.cos(a) * l, k.p[1] + Math.sin(a) * l]; }).reverse()];
    const d = out.map(([x, y], i) => `${i ? 'L' : 'M'}${f(s > 0 ? x : 300 - x)} ${f(y)}`).join('') + 'Z';
    return el(d, `fill="#7c84ba" filter="url(#${P}-b2)"`);
  };

  // ---- a cabeça: o rosto é um relevo quase todo no escuro (arcada, nariz, faces e queixo, sem olho nem boca), recortado pela luz de trás; o cabelo
  // em tufos, soprado para a direita
  const face = bulk([mass([150, 145.6, -2], [10.8, 11.6, 13]), limb([[150, 150, 3, 9.8], [150, 157, 3, 7.8], [150, 162.8, 4, 4.6]]), mass([143, 152.4, 5], [3.4, 2.6, 4], -20), mass([157, 152.4, 5], [3.4, 2.6, 4], 20), limb([[150, 143, 11, 1.6], [150, 149, 13, 1.5], [150, 153.4, 16, 2]])], {
    join: 3,
    fold: 4,
    creases: [{ line: [[141.4, 147], [145, 147.4], [148.4, 148]], width: 1.7, depth: 3 }, { line: [[151.6, 148], [155, 147.4], [158.6, 147]], width: 1.7, depth: 3 }],
  });
  const faceBox: Box = [136, 130, 164, 172];
  const faceD = contour(face, faceBox, -0.3, 1);
  const faceLight = lighting(face, [
    { dir: [-0.97, -0.1, -0.05], color: [5.4, 3.4, 1.7], wrap: 0, tight: 2, rim: 2.6, shadow: 0 },
    { dir: [0.97, -0.1, -0.05], color: [5.4, 3.4, 1.7], wrap: 0, tight: 2, rim: 2.6, shadow: 0 },
    { dir: [0, 0.9, 0.4], color: [0.2, 0.13, 0.08], wrap: 0, shadow: 0.4 },
    { dir: [0, -0.62, 0.6], color: [0.075, 0.066, 0.11], wrap: 0, shadow: 0.4 },
  ], [0.02, 0.015, 0.026]);
  const SKIN = linearOf('#c08a6c');
  const faceDots = dots({ box: faceBox, step: 0.95, tones: 4, haze: `${P}-pele`, at: (x, y) => { if (face.edge(x, y) > 0.8) return undefined; const d = faceLight(x, y, 0).diffuse; return [SKIN[0] * d[0], SKIN[1] * d[1], SKIN[2] * d[2]]; } });
  const neckD = 'M142.4 158C143 166 141.6 171 135 175L140 182L160 182L165 175C158.4 171 157 166 157.6 158Z';
  const strand = (x: number, y: number, k: number): string => {
    // A luz vem de trás: quem está na beira de fora acende; perto do rosto, sombra.
    const out = clamp((Math.hypot(x - 150, (y - 152) * 0.8) - 11) / 14);
    const deep = blend(linearOf('#5a3216'), linearOf('#a8691f'), out);
    const mid = blend(linearOf('#c88a3a'), linearOf('#ffc55e'), out);
    const top = blend(linearOf('#ffdc94'), linearOf('#fffae0'), out);
    return hexOf(k < 0.5 ? blend(deep, mid, k * 2) : blend(mid, top, k * 2 - 1));
  };
  const wavy = (pts: Pt[], amp: number, phase: number): Pt[] => pts.map(([x, y], i) => [x + Math.sin(i * 1.9 + phase) * amp * (i / pts.length), y]);
  const hairBack = tress(75, [
    ...tufts(751, { n: 8, per: 10, span: 0.24, w: 1.35, lit: -1, lane: (t, q) => wavy([[150, 130], [142.4 - t * 4, 133], [135.4 - t * 5, 143], [133 - t * 6, 155], [131.6 - t * 7, 167], [131 - t * 9, 179], [133 - t * 13 + q() * 3, 191 - t * 5]], 3.4, 1 + t) }),
    ...tufts(752, { n: 9, per: 10, span: 0.24, w: 1.35, lit: 1, lane: (t, q) => wavy([[150, 130], [157.6 + t * 4, 133], [164.6 + t * 5, 143], [168 + t * 7, 154], [172 + t * 11, 165], [178 + t * 15, 175 - t * 3], [186 + t * 19, 183 - t * 11 + q() * 5]], 3.2, 2.4 + t) }),
  ], strand, { strands: 5, width: 0.3 });
  const hairFront = tress(76, [
    ...tufts(753, { n: 4, per: 9, span: 0.34, w: 1.05, lit: -1, gather: 0.7, lane: (t) => wavy([[149.6, 131.6], [143.4 - t * 2.4, 133.6 - t], [139.4 - t * 2.4, 141], [138.4 - t * 3, 150], [138 - t * 3.6, 159], [135.6 - t * 5, 169]], 2.2, 0.6) }),
    ...tufts(754, { n: 4, per: 9, span: 0.34, w: 1.05, lit: 1, gather: 0.7, lane: (t) => wavy([[150.4, 131.6], [156.6 + t * 2.4, 133.6 - t], [160.6 + t * 2.4, 141], [161.8 + t * 3, 150], [162.4 + t * 4, 159], [166 + t * 6, 168]], 2.2, 2.2) }),
  ], strand, { strands: 6, width: 0.36 });
  const head =
    `<g clip-path="url(#${P}-rosto-c)">${faceDots}</g>`;
  const throat = el(neckD, `fill="url(#${P}-pescoco)"`) + el('M142.6 159C143 166 141.6 171 138 175M157.4 159C157 166 158.4 171 162 175', `fill="none" stroke="#e09a58" stroke-width="1.1" stroke-opacity=".7" filter="url(#${P}-b05)"`);
  defs0 += `<clipPath id="${P}-rosto-c"><path d="${faceD}"/></clipPath>`;

  // ---- as nuvens: as paredes do rasgo, dos dois lados, e o mar embaixo
  const wall = (seed: number, s: 1 | -1): Puff[] => {
    const q = rng(seed);
    const out: Puff[] = [];
    for (let y = 152; y < 400; y += between(q, 13, 20)) {
      if (y > 176 && y < 236) continue;
      const reach = 62 + 26 * Math.sin((y - 150) / 34 + s) + (y > 300 ? (y - 300) * 0.3 : 0);
      for (let x = -6; x < reach; x += between(q, 18, 30)) out.push([s > 0 ? 300 - x : x, y + between(q, -7, 7), between(q, 14, 29)]);
    }
    return out;
  };
  const dim = (c: Vec, k: number): Vec => [c[0] * k, c[1] * k, c[2] * k];
  const veil = (x: number, y: number): number => 1 - 0.8 * clamp((x - 180) / 64) * clamp((y - 280) / 50);
  const SUNS: Sun[] = [{ at: [150, 236, 34], color: [3.7, 1.6, 0.52], reach: 58 }, { dir: [0, -0.8, 0.6], color: [0.04, 0.04, 0.15] }];
  const walls = cloud({ seed: 51, puffs: [...wall(51, -1), ...wall(52, 1)], box: [-4, 128, 304, 392], suns: SUNS, ambient: [0.05, 0.03, 0.13], tint: (x, y) => dim(linearOf('#c88c98'), veil(x, y) * (0.5 + 0.5 * clamp((y - 132) / 40))), through: { color: [1.5, 0.8, 0.28], deep: 2.6, at: RIFT, reach: 84 }, warp: 3.6, curl: 0.95, step: 2.1, haze: `${P}-nuvem` });
  const seaLine = (x: number): number => 400 + 4 * Math.sin(x / 26 + 0.6) + 5 * ((x - 150) / 150) ** 2 * -1;
  const sea = cloud({ seed: 53, puffs: bank(53, seaLine, { rmin: 11, rmax: 28, heap: 5 }), box: [-4, 344, 304, 426], floor: (x) => seaLine(x) + 9, suns: [{ at: [150, 356, 40], color: [3.8, 2, 0.76], reach: 48 }, { dir: [0, -0.8, 0.5], color: [0.1, 0.08, 0.24] }], ambient: [0.06, 0.036, 0.13], tint: (x, y) => dim(linearOf('#dba6a0'), veil(x, y) * (1 - 0.4 * clamp((y - 392) / 30))), through: { color: [1.3, 0.72, 0.28], deep: 2.8, at: [150, 340], reach: 74 }, warp: 3.4, curl: 0.95, step: 1.8, haze: `${P}-nuvem` });

  let rays = '';
  const beam = rng(1016);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + between(beam, -0.06, 0.06);
    const w = between(beam, 0.018, 0.05);
    rays += `<path d="M${RIFT[0]} ${RIFT[1]}L${f(RIFT[0] + Math.cos(a - w) * 360)} ${f(RIFT[1] + Math.sin(a - w) * 360)}L${f(RIFT[0] + Math.cos(a + w) * 360)} ${f(RIFT[1] + Math.sin(a + w) * 360)}Z" fill-opacity="${f(between(beam, 0.45, 1))}"/>`;
  }
  const rift = 'M150 118C162 138 184 148 198 172C214 200 232 224 228 256C226 284 218 304 204 330C190 352 164 366 150 386C136 366 110 352 96 330C82 304 74 284 72 256C68 224 86 200 102 172C116 148 138 138 150 118Z';

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`, true)}
${zones.defs}${corner.defs}${dust.defs}${defs0}${right.defs}${left.defs}
${radial(`${P}-ceu`, RIFT, 300, [[0, '#ffe9b0'], [0.16, '#ffc860'], [0.32, '#d8782c'], [0.5, '#7a3040'], [0.72, '#241a54'], [1, '#060a2c']])}
${radial(`${P}-rasgo`, RIFT, 130, [[0, '#ffffff'], [0.4, '#fff4c4'], [0.75, '#ffd268'], [1, '#ffb43a']])}
${radial(`${P}-raio`, RIFT, 240, [[0, '#fff2c0', 0.75], [0.45, '#ffe09a', 0.4], [1, '#ffd890', 0]])}
<radialGradient id="${P}-bronze" cx=".5" cy=".46" r=".62"><stop offset="0" stop-color="#6e3f18"/><stop offset=".5" stop-color="#a4682a"/><stop offset=".85" stop-color="#e2a84a"/><stop offset="1" stop-color="#ffd884"/></radialGradient>
<radialGradient id="${P}-fundo" cx=".5" cy=".46" r=".62"><stop offset="0" stop-color="#361c0e"/><stop offset=".5" stop-color="#5e3617"/><stop offset=".85" stop-color="#a06a2c"/><stop offset="1" stop-color="#dca850"/></radialGradient>
<radialGradient id="${P}-peito" cx=".5" cy=".36" r=".66"><stop offset="0" stop-color="#b87a34"/><stop offset=".45" stop-color="#a5692a"/><stop offset=".85" stop-color="#d89c44"/><stop offset="1" stop-color="#ffd884"/></radialGradient>
<radialGradient id="${P}-claro" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#b47a34"/><stop offset=".6" stop-color="#e6b256"/><stop offset="1" stop-color="#ffe6a4"/></radialGradient>
<radialGradient id="${P}-aco" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#221a30"/><stop offset=".7" stop-color="#4a3a4c"/><stop offset="1" stop-color="#a8805a"/></radialGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0be"/><stop offset=".5" stop-color="#efbc58"/><stop offset="1" stop-color="#b9782c"/></linearGradient>
${linear(`${P}-acesa`, [120, 0], [180, 0], [[0, '#ffb648', 0], [0.36, '#ffb648', 0.16], [0.46, '#ffd88c', 0.6], [0.54, '#ffd88c', 0.6], [0.64, '#ffb648', 0.16], [1, '#ffb648', 0]])}
<filter id="${P}-pele" filterUnits="userSpaceOnUse" x="130" y="124" width="40" height="54" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".5"/></filter>
${linear(`${P}-pescoco`, [0, 158], [0, 178], [[0, '#0e070c'], [1, '#3e2626']])}
${relief(`${P}-chapa`, { soft: 2.4, height: 7.5, from: 236, elevation: 42, light: '#fff2dc', diffuse: 1.4, ambient: 0.26, spec: 0.75, shine: 20, specColor: '#ffeec0' })}
${relief(`${P}-debrum`, { soft: 0.8, height: 2.6, from: 236, elevation: 42, light: '#fff6e0', diffuse: 1.35, ambient: 0.28, spec: 0.8, shine: 16, specColor: '#fff0c4' })}
${relief(`${P}-dedo`, { soft: 0.9, height: 3.2, from: 240, elevation: 42, light: '#fff2dc', diffuse: 1.4, ambient: 0.24, spec: 0.8, shine: 16, specColor: '#ffeec0' })}
${linear(`${P}-ponta-g`, [0, 270], [0, 306], [[0, '#000'], [1, '#fff']])}<mask id="${P}-ponta-m" maskUnits="userSpaceOnUse" x="130" y="260" width="40" height="130"><rect x="130" y="260" width="40" height="130" fill="url(#${P}-ponta-g)"/></mask>
${linear(`${P}-gume-e`, [146, 0], [150, 0], [[0, '#fff3cc'], [0.5, '#ffffff'], [1, '#ffe8ae']])}
${linear(`${P}-gume-d`, [150, 0], [154, 0], [[0, '#fffbe8'], [0.6, '#fff0c0'], [1, '#ffd98a']])}
<radialGradient id="${P}-safira" cx=".4" cy=".34" r=".7"><stop offset="0" stop-color="#bfe0ff"/><stop offset=".4" stop-color="#3f7be8"/><stop offset="1" stop-color="#0d1c6a"/></radialGradient>
${relief(`${P}-pena`, { soft: 1.5, height: 2.4, from: 250, elevation: 56, light: '#fbf8ff', diffuse: 0.72, ambient: 0.52, spec: 0.05, shine: 10 })}
<filter id="${P}-pano" filterUnits="userSpaceOnUse" x="40" y="160" width="220" height="230" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="-20" y="100" width="340" height="340" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.1"/></filter>
<filter id="${P}-raios" filterUnits="userSpaceOnUse" x="-60" y="0" width="420" height="430" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="29"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 3 0 0 -.72" result="n"/><feComposite in="r" in2="n" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/></filter>`;

  const fundoLonge = `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` + `<g mask="url(#${P}-calmo)"><g fill="url(#${P}-raio)" filter="url(#${P}-raios)">${rays}</g></g>`;
  const fundoMeio =
    walls +
    `<path d="${rift}" fill="#ffb848" fill-opacity=".8" filter="url(#${P}-b12)"/><path d="${rift}" fill="url(#${P}-rasgo)" fill-opacity=".9" filter="url(#${P}-b6)"/>` + zones.body;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  const halo =
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="26" fill="none" stroke="#ffe6a0" stroke-width="7" stroke-opacity=".55" filter="url(#${P}-b3)"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="26" fill="none" stroke="#fffdf0" stroke-width="2"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="23" fill="none" stroke="#ffd264" stroke-width=".8"/>` +
    el(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; const q = i % 2 ? 29.8 : 32; return `M${f(HALO[0] + c * 28.2)} ${f(HALO[1] + s * 28.2)}L${f(HALO[0] + c * q)} ${f(HALO[1] + s * q)}`; }).join(''), 'fill="none" stroke="#ffeeb8" stroke-width=".9" stroke-linecap="round" stroke-opacity=".85"');
  const corpo = halo + lining(-1) + lining(1) + left.body + right.body + capeAll + legs + kiltAll + skirt + belly + chest + upperArm + pauldron + hairBack + throat + collar + head + hairFront;
  // Barriga, braços, saiote e pernas descem um tom, para as manoplas, a guarda e a lâmina saltarem em miniatura.
  const hush =
    `<g style="mix-blend-mode:multiply"><path d="M118 214C130 208 170 208 182 214L212 236C206 262 190 288 172 298L170 372H130L128 298C110 288 94 262 88 236Z" fill="#6a4038" fill-opacity=".62" filter="url(#${P}-b6)"/>` +
    `<path d="M126 212H174L182 250H118Z" fill="#5a3430" fill-opacity=".5" filter="url(#${P}-b3)"/></g>`;
  const detalhe =
    // A estrela gravada no peito, solta do pomo.
    el(star8(150, 190.6, 8.6, 2.6), `fill="#1a0a06" fill-opacity=".7" filter="url(#${P}-b1)" transform="translate(0 1)"`) + el(star8(150, 190.6, 8, 2.4), `fill="url(#${P}-ouro)" filter="url(#${P}-debrum)"`) +
    arms + elbow + hush + sword + hands + gem(150, 203.8, 2.4) + gem(150, 244.4, 2.2) + gem(112, 187, 2.8) + gem(188, 187, 2.8);
  const luz =
    `<path d="${star8(150, 371, 17, 2)}" fill="#fff8e0" filter="url(#${P}-b05)"/><path d="${star8(150, 371, 11, 1.6)}" fill="#fff"/><circle cx="150" cy="370" r="10" fill="#fff6d0" fill-opacity=".6" filter="url(#${P}-b6)"/>` +
    `<path d="M150 242V364" stroke="#fff4cc" stroke-width="12" stroke-opacity=".16" stroke-linecap="round" filter="url(#${P}-b6)"/>`;
  const figura = group(`${P}-criatura-sombra`, '') + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, '');

  // A metade de baixo da lâmina e a estrela da ponta voltam por cima do escuro do naipe, que chega até o meio da carta.
  const tip = `<g mask="url(#${P}-ponta-m)"><path d="${BLADE}" fill="#ffe6a0" fill-opacity=".8" filter="url(#${P}-b3)"/>${blade}</g>` + luz;
  const primeiroPlano = sea + corner.body + tip;
  // As plumas soltas, escolhidas uma a uma, e a poeira de ouro.
  let loose = '';
  let looseDefs = '';
  ([[44, 282, 40, 11], [78, 318, 150, 9], [262, 270, 200, 10], [96, 268, 100, 8], [232, 296, 30, 9]] as const).forEach(([x, y, a, l], i) => {
    const tip = spanTo([x, y], a, l);
    const p = plume(`${P}-s${i}`, [x, y], tip, feathered(1, 0.9, [x, y], tip), { seed: 900 + i, w: 2.4, sharp: 0.3, bend: 2.4, filter: `${P}-pena` });
    looseDefs += p.defs;
    loose += p.body;
  });
  let sparks = '';
  for (let i = 0; i < 60; i++) {
    const [x, y] = [between(r, 16, 284), between(r, 136, 360)];
    if (!inCalmZone(x, y) && Math.abs(x - 150) > 40) sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1.1))}" fill-opacity="${f(between(r, 0.4, 0.95))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#fff2c0">${sparks}</g>${loose}</g>${dust.body}`;

  return { defs: defs + looseDefs, fundo, figura, primeiroPlano, efeitos };
}

export const arcanjo: CardSpec = {
  deck: 'celestial',
  file: '10-arcanjo',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'O arcanjo paira diante de um rasgo de luz dourada nas nuvens, de armadura de bronze e ouro, capa azul ao vento e espada acesa de ponta para baixo.',
  draw,
};
