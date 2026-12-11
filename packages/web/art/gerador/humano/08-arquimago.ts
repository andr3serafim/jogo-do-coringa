/**
 * Humano 8, o Arquimago (faixa 4). De frente, no alto da escadaria de um templo: o capuz fundo de onde não se vê rosto nenhum, só a
 * sombra, e o manto longo de marfim acinzentado com a barra de ouro em espirais, a estola bordada e o medalhão de ouro no peito. A mão
 * direita se ergue de palma para cima, com a centelha girando sobre ela; a esquerda pende dentro da manga larga. Atrás, os anéis
 * arcanos de ouro, enormes, acesos, como as rodas de um relógio: dentes, marcas, glifos em espiral e as engrenagens menores girando
 * dos lados. Longe, as colunas do templo na penumbra e o pó de ouro no ar. Família de cor: marfim e ouro sobre a pedra azul-ardósia.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, sparkLayer, sparks } from './comum.ts';

const P = 'h08';
const RING = [150, 176] as const;
const SPARK = [228, 178] as const;

const HOOD = 'M150 78Q126 86 118 114Q112 142 120 170L180 170Q188 142 182 114Q174 86 150 78Z';
const VOID = 'M150 102Q133 104 131 124Q130 146 140 160L160 160Q170 146 169 124Q167 104 150 102Z';
const MANTLE = 'M120 160Q94 168 86 200Q80 230 84 262L216 262Q220 230 214 200Q206 168 180 160Z';
const ROBE = 'M100 220Q92 320 66 424L234 424Q208 320 200 220Z';
const ARM_R: readonly Pt[] = [
  [196, 190],
  [220, 230],
  [226, 198],
];
const FORE_R = tube(ARM_R, 10, 7);
const SLEEVE_L = 'M98 186Q74 204 70 256Q68 290 76 316Q96 324 116 312Q118 270 116 232Z';
const SLEEVE_R = 'M206 210Q228 216 240 234Q248 258 244 284Q228 276 214 264Q200 244 202 222Z';
const HAND_L = 'M86 312Q94 308 102 314Q104 324 96 328Q86 326 86 312Z';
const HAND_R = 'M212 196Q222 202 236 198Q244 194 242 188Q238 186 232 190L226 190Q222 184 216 186Q210 190 212 196Z';
const STOLE = 'M136 170L128 410L146 410L148 196L152 196L154 410L172 410L164 170Z';

const PIECES = [MANTLE, ROBE, SLEEVE_L, SLEEVE_R, FORE_R, HOOD, HAND_L, HAND_R, STOLE];

/** Espiral de Arquimedes com `turns` voltas, do centro para fora, girada `rot` radianos. */
function spiral(cx: number, cy: number, r: number, turns = 2.2, rot = 0): string {
  let d = '';
  const n = 28;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const a = rot + t * turns * Math.PI * 2;
    d += `${k === 0 ? 'M' : 'L'}${f(cx + Math.cos(a) * r * t)} ${f(cy + Math.sin(a) * r * t)}`;
  }
  return d;
}

/** Um glifo pequeno do anel: espiral, triângulo com ponto, cruz em círculo ou o olho, conforme `kind`. */
function glyph(kind: number, x: number, y: number, s: number, rot: number): string {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const p = (u: number, v: number): string => `${f(x + u * c - v * sn)} ${f(y + u * sn + v * c)}`;
  switch (kind % 4) {
    case 0:
      return spiral(x, y, s, 1.8, rot);
    case 1:
      return `M${p(0, -s)}L${p(s * 0.9, s * 0.7)}L${p(-s * 0.9, s * 0.7)}Z M${p(0.4, 0.1)}L${p(-0.4, 0.1)}`;
    case 2:
      return `M${p(-s, 0)}L${p(s, 0)}M${p(0, -s)}L${p(0, s)}M${p(s * 0.7, 0)}A${f(s * 0.7)} ${f(s * 0.7)} 0 1 0 ${p(s * 0.7, 0.01)}`;
    default:
      return `M${p(-s, 0)}Q${p(0, -s)} ${p(s, 0)}Q${p(0, s)} ${p(-s, 0)}M${p(0.6, 0)}L${p(-0.6, 0)}`;
  }
}

/** Uma engrenagem: o aro com dentes quadrados, o miolo e os raios. */
function gear(cx: number, cy: number, r: number, teeth: number, rot: number): string {
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / teeth / 2;
    const pt = (a: number, rr: number): string => `${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
    d += `${i === 0 ? 'M' : 'L'}${pt(a0, r)}L${pt(a0, r + 4)}L${pt(a1, r + 4)}L${pt(a1, r)}`;
  }
  d += 'Z';
  d += `M${f(cx + r * 0.4)} ${f(cy)}A${f(r * 0.4)} ${f(r * 0.4)} 0 1 0 ${f(cx + r * 0.4)} ${f(cy + 0.01)}`;
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * Math.PI * 2;
    d += `M${f(cx + Math.cos(a) * r * 0.4)} ${f(cy + Math.sin(a) * r * 0.4)}L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`;
  }
  return d;
}

function draw() {
  const r = rng(808);
  const [rx, ry] = RING;
  const [sx, sy] = SPARK;
  const at = (a: number, rr: number): string => `${f(rx + Math.cos(a) * rr)} ${f(ry + Math.sin(a) * rr)}`;

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 2.6)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-pano-tex`, 0.05, 0.6, 81, 1.1)}
${grain(`${P}-pedra-tex`, 0.08, 0.08, 82, 1.4)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e1018"/><stop offset=".5" stop-color="#262838"/><stop offset=".8" stop-color="#4a4038"/><stop offset="1" stop-color="#1a1612"/></linearGradient>
<radialGradient id="${P}-brilho" gradientUnits="userSpaceOnUse" cx="${rx}" cy="${ry}" r="170"><stop offset="0" stop-color="#ffe8a8" stop-opacity=".75"/><stop offset=".4" stop-color="#e8a840" stop-opacity=".3"/><stop offset="1" stop-color="#e8a840" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-coluna" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#181820"/><stop offset=".5" stop-color="#4a4650"/><stop offset="1" stop-color="#121218"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#4a2c06"/></linearGradient>
<linearGradient id="${P}-manto" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f2e8"/><stop offset=".45" stop-color="#cfcabe"/><stop offset=".8" stop-color="#8a867c"/><stop offset="1" stop-color="#4a4840"/></linearGradient>
<linearGradient id="${P}-manto-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8e4d8"/><stop offset=".6" stop-color="#b4b0a4"/><stop offset="1" stop-color="#5a5850"/></linearGradient>
<radialGradient id="${P}-vazio" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#000000"/><stop offset=".55" stop-color="#030202"/><stop offset=".85" stop-color="#1a1510"/><stop offset="1" stop-color="#3e352a"/></radialGradient>
<linearGradient id="${P}-pele" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8c8a8"/><stop offset=".6" stop-color="#b08868"/><stop offset="1" stop-color="#5a4030"/></linearGradient>
<radialGradient id="${P}-centelha" gradientUnits="userSpaceOnUse" cx="${sx}" cy="${sy}" r="34"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#fff0b0"/><stop offset=".6" stop-color="#ffc040" stop-opacity=".5"/><stop offset="1" stop-color="#ffa020" stop-opacity="0"/></radialGradient>
<clipPath id="${P}-manto-clip"><path d="${ROBE}"/><path d="${MANTLE}"/></clipPath>
<clipPath id="${P}-capuz-clip"><path d="${HOOD}"/></clipPath>`;

  // ---- fundo: o templo na penumbra, as colunas, a escadaria e os anéis arcanos acesos
  let cols = '';
  for (const [x, w, a] of [
    [24, 30, 0.95],
    [276, 30, 0.95],
    [70, 18, 0.5],
    [230, 18, 0.5],
  ] as const) {
    cols += `<g opacity="${a}"><rect x="${x - w / 2}" y="60" width="${w}" height="320" fill="url(#${P}-coluna)"/><rect x="${x - w / 2 - 4}" y="54" width="${w + 8}" height="8" fill="#3a3640"/><rect x="${x - w / 2 - 4}" y="372" width="${w + 8}" height="8" fill="#3a3640"/>`;
    for (let k = 1; k < 5; k++) cols += `<path d="M${f(x - w / 2 + (k * w) / 5)} 62V372" stroke="#0a0a10" stroke-width=".8" stroke-opacity=".7"/>`;
    cols += `</g>`;
  }
  let steps = '';
  for (let k = 0; k < 6; k++) {
    const y = 360 + k * 11;
    steps += `<rect x="0" y="${y}" width="300" height="11" fill="${k % 2 === 0 ? '#3a342e' : '#2e2924'}"/><path d="M0 ${y}H300" stroke="#c8a870" stroke-width=".6" stroke-opacity="${f(0.5 - k * 0.06)}"/>`;
  }
  // Os anéis: o de glifos, o dentado, o de marcas e o fino de fora, e os arcos grossos que giram.
  let ticks = '';
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const len = i % 10 === 0 ? 8 : i % 5 === 0 ? 5 : 3;
    ticks += `M${at(a, 120)}L${at(a, 120 - len)}`;
  }
  let teeth = '';
  for (let i = 0; i < 60; i++) {
    const a0 = (i / 60) * Math.PI * 2;
    const a1 = a0 + Math.PI / 60;
    teeth += `M${at(a0, 86)}L${at(a0, 92)}L${at(a1, 92)}L${at(a1, 86)}`;
  }
  let glyphs = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1;
    glyphs += glyph(i, rx + Math.cos(a) * 104, ry + Math.sin(a) * 104, 5, a + Math.PI / 2);
  }
  let inner = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    inner += glyph(i + 1, rx + Math.cos(a) * 66, ry + Math.sin(a) * 66, 4, a + Math.PI / 2);
  }
  const arcs =
    `M${at(-2.4, 132)}A132 132 0 0 1 ${at(-0.9, 132)}` +
    `M${at(0.4, 132)}A132 132 0 0 1 ${at(1.2, 132)}` +
    `M${at(2.0, 132)}A132 132 0 0 1 ${at(2.9, 132)}`;
  const rings =
    `<circle cx="${rx}" cy="${ry}" r="78" fill="none" stroke="#ffd870" stroke-width="1.2"/>` +
    `<circle cx="${rx}" cy="${ry}" r="54" fill="none" stroke="#ffd870" stroke-width=".8"/>` +
    `<path d="${inner}" fill="none" stroke="#ffe8a8" stroke-width=".8"/>` +
    `<circle cx="${rx}" cy="${ry}" r="86" fill="none" stroke="#ffd870" stroke-width="1"/><path d="${teeth}" fill="#ffd870" fill-opacity=".85"/>` +
    `<path d="${glyphs}" fill="none" stroke="#fff0c0" stroke-width="1"/>` +
    `<circle cx="${rx}" cy="${ry}" r="120" fill="none" stroke="#ffd870" stroke-width="1.4"/><path d="${ticks}" stroke="#ffd870" stroke-width=".8"/>` +
    `<circle cx="${rx}" cy="${ry}" r="140" fill="none" stroke="#ffd870" stroke-width=".7" stroke-dasharray="1 4"/>` +
    `<path d="${arcs}" fill="none" stroke="#fff0c0" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="${gear(52, 252, 26, 14, 0.2)}" fill="none" stroke="#ffd870" stroke-width="1.2"/>` +
    `<path d="${gear(250, 292, 20, 12, 0.5)}" fill="none" stroke="#ffd870" stroke-width="1.2"/>` +
    `<path d="${gear(40, 300, 14, 9, 0.1)}" fill="none" stroke="#ffd870" stroke-width="1"/>`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pedra-tex)" opacity=".08"/>` +
    cols +
    steps +
    `<rect width="300" height="420" fill="url(#${P}-brilho)"/>`;
  // O reflexo dos anéis no degrau polido, embaixo da figura.
  const fundoReflexo = `<ellipse cx="150" cy="366" rx="130" ry="10" fill="#ffd870" fill-opacity=".25" filter="url(#${P}-b6)"/><path d="M30 361H112M188 361H272" stroke="#ffe8a8" stroke-width=".8" stroke-opacity=".55"/>`;
  const fundoMeio =
    fundoReflexo +
    `<g filter="url(#${P}-b3)" opacity=".9">${rings}</g>` +
    rings +
    `<rect width="300" height="420" fill="#0e1018" fill-opacity=".84" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o arquimago
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".5">${piecesFill(PIECES, '#000')}</g>`;
  // A barra de ouro com as espirais: uma fileira de espirais pequenas ao longo de um caminho dado por pontos.
  const trimRow = (pts: readonly Pt[], s: number, seed: number): string => {
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i]!;
      d += spiral(x, y, s, 1.6, (i + seed) * 1.1);
    }
    return d;
  };
  const hemPts: Pt[] = [];
  for (let x = 72; x <= 228; x += 9) hemPts.push([x, 410]);
  // As pregas do manto: curvas que abrem para baixo, cada uma com a sombra e o fio de luz ao lado.
  let robeFolds = '';
  let foldLights = '';
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x0 = 104 + t * 92;
    const x1 = 70 + t * 160 + between(r, -6, 6);
    const bend = between(r, -10, 10);
    robeFolds += `M${f(x0)} ${f(between(r, 228, 262))}C${f(x0 + bend)} 300 ${f(x1 - bend)} 360 ${f(x1)} 424`;
    foldLights += `M${f(x0 + 4)} ${f(between(r, 236, 270))}C${f(x0 + bend + 4)} 306 ${f(x1 - bend + 5)} 364 ${f(x1 + 5)} 424`;
  }
  let mantleFolds = '';
  for (const [a, b] of [
    [128, 96],
    [134, 112],
    [142, 128],
    [158, 172],
    [166, 188],
    [172, 204],
  ] as const) mantleFolds += `M${a} 168Q${f((a + b) / 2 + (b - a) * 0.1)} 210 ${b} 262`;
  // As espirais da faixa que fecha a capa curta, seguindo a curva dela.
  const bandPts: Pt[] = [];
  for (let x = 92; x <= 208; x += 8) bandPts.push([x, 259 + 9 * (1 - ((x - 150) / 64) ** 2)]);
  const manto =
    `<path d="${ROBE}" fill="url(#${P}-manto-v)"/>` +
    `<path d="${MANTLE}" fill="url(#${P}-manto)"/>` +
    `<g clip-path="url(#${P}-manto-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".2"/>` +
    `<path d="${robeFolds}" fill="none" stroke="#4a4840" stroke-width="5" stroke-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<path d="${robeFolds}" fill="none" stroke="#6a665c" stroke-width=".7" stroke-opacity=".6"/>` +
    `<path d="${foldLights}" fill="none" stroke="#fff" stroke-width="1.6" stroke-opacity=".45" filter="url(#${P}-b1)"/>` +
    `<path d="${mantleFolds}" fill="none" stroke="#5a5850" stroke-width="3" stroke-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<path d="${mantleFolds}" fill="none" stroke="#fff" stroke-width=".8" stroke-opacity=".5" transform="translate(3 0)"/>` +
    `<rect x="60" y="160" width="34" height="270" fill="#1a1814" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<rect x="196" y="200" width="30" height="230" fill="#ffe0a0" fill-opacity=".22" filter="url(#${P}-b6)"/>` +
    `<path d="M66 400H234V424H66Z" fill="url(#${P}-ouro)" opacity=".9"/>` +
    `<path d="${trimRow(hemPts, 3.6, 0)}" fill="none" stroke="#4a2c06" stroke-width=".7"/>` +
    `<path d="M66 400H234M66 404H234" stroke="#fff6d0" stroke-width=".5"/>` +
    `<path d="M86 252Q150 272 214 252L216 264Q150 284 84 264Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${trimRow(bandPts, 2.8, 2)}" fill="none" stroke="#4a2c06" stroke-width=".55"/>` +
    `<path d="M86 252Q150 272 214 252M84 264Q150 284 216 264" fill="none" stroke="#fff6d0" stroke-width=".5"/>` +
    `<path d="M96 196Q110 178 126 170M204 196Q190 178 174 170" fill="none" stroke="#fff" stroke-width="1.2" stroke-opacity=".6"/>` +
    `</g>`;
  // A estola: as duas faixas de ouro com as espirais bordadas que descem até a barra.
  const stolePts: Pt[] = [];
  for (let y = 214; y < 400; y += 12) stolePts.push([137 + ((y - 214) / 186) * -4, y], [163 + ((y - 214) / 186) * 4, y]);
  const estola =
    `<path d="${STOLE}" fill="url(#${P}-ouro)"/>` +
    `<path d="${trimRow(stolePts, 4, 3)}" fill="none" stroke="#4a2c06" stroke-width=".7"/>` +
    `<path d="${STOLE}" fill="none" stroke="#4a2c06" stroke-width=".6"/>` +
    `<path d="M146 410V196M154 410V196" stroke="#2a1a06" stroke-width="1.2" stroke-opacity=".5"/>` +
    `<path d="M128 410L124 418L132 418ZM146 410L142 418L150 418ZM154 410L150 418L158 418ZM172 410L168 418L176 418Z" fill="url(#${P}-ouro)"/>` +
    // Os cordões com as borlas, pendendo da faixa dos dois lados.
    `<path d="M116 270Q112 290 116 312M184 270Q188 290 184 312" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    `<path d="M112 312h8l2 16h-12ZM180 312h8l2 16h-12Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M112 318v10M114.5 318v11M117 318v11M119.5 318v10M182 318v10M184.5 318v11M187 318v11M189.5 318v10" stroke="#4a2c06" stroke-width=".45"/>` +
    `<circle cx="116" cy="311" r="2.6" fill="url(#${P}-ouro)" stroke="#4a2c06" stroke-width=".4"/><circle cx="184" cy="311" r="2.6" fill="url(#${P}-ouro)" stroke="#4a2c06" stroke-width=".4"/>`;
  // As mangas largas e as mãos: a esquerda pende, a direita se ergue de palma para cima.
  const mangas =
    `<path d="${SLEEVE_L}" fill="url(#${P}-manto)"/>` +
    `<path d="M78 300Q96 312 116 304L116 312Q96 324 76 316Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${trimRow([[84, 308], [94, 311], [104, 311], [112, 308]], 2.6, 1)}" fill="none" stroke="#4a2c06" stroke-width=".5"/>` +
    `<path d="M94 210Q82 250 84 296M106 214Q100 260 104 300" fill="none" stroke="#5a5850" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="${HAND_L}" fill="url(#${P}-pele)"/>` +
    `<path d="M90 318L89 328M94 320L94 331M98 319L99 329" stroke="url(#${P}-pele)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M92 320L92 328M96 321L96.4 330" stroke="#5a4030" stroke-width=".4"/>` +
    `<path d="${FORE_R}" fill="url(#${P}-manto)"/>` +
    `<path d="${SLEEVE_R}" fill="url(#${P}-manto)"/>` +
    `<path d="M212 222Q224 236 232 262M220 216Q234 232 240 256" fill="none" stroke="#5a5850" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M210 214Q230 220 242 240" fill="none" stroke="#fff" stroke-width="1" stroke-opacity=".7"/>` +
    `<path d="M214 264Q228 276 244 284L246 276Q232 270 218 258Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${trimRow([[220, 266], [228, 272], [236, 277]], 2.2, 4)}" fill="none" stroke="#4a2c06" stroke-width=".45"/>` +
    `<path d="M84 210Q76 250 78 296" fill="none" stroke="#fff" stroke-width="1" stroke-opacity=".5"/>` +
    `<path d="M218 206Q232 210 230 200" fill="none" stroke="url(#${P}-ouro)" stroke-width="3"/>` +
    `<path d="${HAND_R}" fill="url(#${P}-pele)"/>` +
    `<path d="M226 190Q229 194 232 190M220 192Q224 196 226 191" fill="none" stroke="#5a4030" stroke-width=".6"/>`;
  // O capuz: o pano fundo, a borda de ouro com as espirais e o vazio de sombra no lugar do rosto.
  const capuz =
    `<path d="${HOOD}" fill="url(#${P}-manto)"/>` +
    `<g clip-path="url(#${P}-capuz-clip)">` +
    `<rect width="300" height="420" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".2"/>` +
    `<path d="M124 110Q130 92 150 84M176 110Q170 92 150 84" fill="none" stroke="#5a5850" stroke-width="3" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M126 104Q134 90 150 84" fill="none" stroke="#fff" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M120 140Q118 156 122 170M180 140Q182 156 178 170M124 124Q122 140 124 160" fill="none" stroke="#5a5850" stroke-width="2" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="M176 116Q180 136 178 160" fill="none" stroke="#fff6d8" stroke-width="1" stroke-opacity=".6"/>` +
    `</g>` +
    `<path d="M150 98Q128 100 127 124Q126 150 137 164L163 164Q174 150 173 124Q172 100 150 98Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M150 100.4Q130 102.4 129.4 124Q129 148 138.6 162L161.4 162Q171 148 170.6 124Q170 102.4 150 100.4Z" fill="#4a4438"/>` +
    `<path d="${VOID}" fill="#000" filter="url(#${P}-b1)"/>` +
    `<path d="${VOID}" fill="url(#${P}-vazio)"/>` +
    `<path d="M139 159Q150 163 161 159" fill="none" stroke="#ffd870" stroke-width="1.6" stroke-opacity=".35" filter="url(#${P}-b1)"/>` +
    `<path d="M133 120Q136 104 150 102Q164 104 167 120" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".6" filter="url(#${P}-b2)"/>` +
    `<path d="M150 98Q128 100 127 124" fill="none" stroke="#fff6d0" stroke-width=".7"/>`;
  // O medalhão de ouro no peito: o disco, a espiral gravada e a pedra.
  const medalhao =
    `<path d="M136 170Q150 186 164 170" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6"/>` +
    `<circle cx="150" cy="194" r="12" fill="url(#${P}-ouro)" stroke="#4a2c06" stroke-width=".7"/>` +
    `<circle cx="150" cy="194" r="9" fill="none" stroke="#4a2c06" stroke-width=".5"/>` +
    `<path d="${spiral(150, 194, 7, 2.4, 0)}" fill="none" stroke="#4a2c06" stroke-width=".7"/>` +
    `<circle cx="150" cy="194" r="2" fill="#fff0b0"/>`;
  // A centelha sobre a palma: o globo de luz e o pequeno anel girando em volta.
  const centelha =
    `<circle cx="${sx}" cy="${sy}" r="34" fill="url(#${P}-centelha)"/>` +
    `<ellipse cx="${sx}" cy="${sy}" rx="16" ry="5" fill="none" stroke="#ffe8a8" stroke-width=".9" transform="rotate(-18 ${sx} ${sy})"/>` +
    `<ellipse cx="${sx}" cy="${sy}" rx="12" ry="4" fill="none" stroke="#fff6d0" stroke-width=".7" transform="rotate(30 ${sx} ${sy})"/>` +
    `<path d="${spiral(sx, sy, 6, 2, 0.4)}" fill="none" stroke="#fff" stroke-width=".9"/>` +
    `<circle cx="${sx}" cy="${sy}" r="3" fill="#fff"/>`;

  const corpo = manto + estola + mangas + medalhao + capuz + centelha;
  const luz = `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#ffe8b0')}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: o pó de ouro, as fagulhas subindo da palma e dos anéis, e os brilhos
  const fagulhas = sparks(8081, 22, sx, sy - 6, 30, 30, -90, [2, 6], 80);
  const poeira = sparks(8082, 26, 150, 250, 140, 150, -80, [2, 5], 40);
  let orbit = '';
  for (let i = 0; i < 24; i++) {
    const a = between(r, 0, Math.PI * 2);
    const rr = between(r, 96, 136);
    orbit += `<circle cx="${f(rx + Math.cos(a) * rr)}" cy="${f(ry + Math.sin(a) * rr)}" r="${f(between(r, 0.5, 1.3))}"/>`;
  }
  // Glifos pequenos soltos no ar, subindo dos anéis.
  let floaters = '';
  for (let i = 0; i < 14; i++) {
    const x = between(r, 20, 280);
    const y = between(r, 140, 380);
    if ((x < 135 && y < 126) || (x > 174 && y > 294) || (x > 96 && x < 204 && y > 160)) continue;
    floaters += glyph(i, x, y, between(r, 1.8, 3), between(r, 0, 6));
  }
  const primeiroPlano = calmShade(`${P}-calmo`, '#0e1018', 0.5);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    sparkLayer(fagulhas, '#ffd060', '#fff6d0', `${P}-b2`, 0.6) +
    sparkLayer(poeira, '#e8b048', '#fff0c0', `${P}-b2`, 0.5) +
    `<g fill="#fff0c0">${orbit}</g>` +
    `<g filter="url(#${P}-b3)">${bokeh(8083, 18, 20, 160, 280, 400, ['#ffd890', '#fff6d8'], 2, 7, 0.28)}</g>` +
    `<g fill="#fff0c8">${motes(8084, 110, 150, 230, 140, 170, 0.3, 0.9)}</g>` +
    `<path d="${floaters}" fill="none" stroke="#ffe8a8" stroke-width=".6" stroke-opacity=".8"/>` +
    `<path d="${glints(8085, 5, sx, sy, 22, 22, 2, 4.4)}${glints(8086, 6, rx, ry, 130, 130, 1.6, 3.6)}" fill="#fff"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arquimago: CardSpec = {
  deck: 'humano',
  file: '08-arquimago',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Um arquimago sem rosto sob o capuz, de manto marfim com espirais de ouro e medalhão, a palma erguida com a centelha, diante dos anéis arcanos de ouro como as rodas de um relógio.',
  draw,
};
