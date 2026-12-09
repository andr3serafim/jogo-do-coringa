/**
 * Celestial 3, o Beija-flor (faixa 1: poeira de luz). Grande no quadro, em ¾, parado no ar diante de uma flor-trombeta que brilha, com o
 * bico dentro dela. As asas são leques de movimento (várias posições translúcidas e uma nítida no alto do golpe); a garganta muda de
 * rubi para ouro conforme a luz. Bokeh de aurora e poeira de luz.
 */
import { between, blurs, f, group, leaf, rng, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, bokeh, dust, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c03';

// O pássaro em coordenadas locais, de bico para a esquerda; o ombro fica em (0, -2).
const BODY = 'M-33 -10C-22 -6 -4 -6 10 4C22 12 30 24 28 32C18 36 2 30 -10 22C-24 13 -37 4 -33 -10Z';
const BELLY = 'M-31 -4C-20 6 -4 12 10 20C18 25 24 30 26 33C16 34 2 28 -10 20C-21 12 -31 5 -31 -4Z';
const HEAD = 'M-36 -16C-36 -26 -28 -31 -20 -30C-11 -29 -8 -21 -10 -14C-12 -8 -20 -6 -28 -7C-33 -8 -36 -12 -36 -16Z';
const GORGET = 'M-35 -12C-30 -4 -22 0 -12 -2C-10 -8 -12 -12 -14 -13C-20 -10 -28 -10 -35 -12Z';
const BEAK = 'M-35 -17L-78 -4L-77.4 -2.6L-35 -13Z';
const TAIL: [Pt, Pt, number][] = [
  [[24, 30], [38, 60], 4],
  [[26, 30], [48, 56], 4],
  [[28, 28], [54, 48], 3.6],
  [[22, 32], [28, 62], 3.6],
];

/** Uma asa estendida a partir do ombro, num ângulo (graus, 0 = para a direita). */
function wingAt(angle: number, len: number, width: number): string {
  const a = (angle * Math.PI) / 180;
  return leaf([0, -2], [Math.cos(a) * len, -2 + Math.sin(a) * len], width, 0.35);
}

function draw() {
  const r = rng(303);
  const s = sky(P, {
    cx: 120,
    cy: 230,
    r: 240,
    seed: 3,
    tones: [PEARL, WHITE_GOLD, AURORA, LILAC],
    ribbons: [
      { d: 'M-20 190Q90 140 170 170Q240 200 320 140', color: AQUA, width: 16 },
      { d: 'M-20 300Q100 250 200 280Q260 300 320 260', color: AURORA, width: 14 },
    ],
  });
  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-costas" gradientUnits="userSpaceOnUse" x1="-30" y1="-20" x2="34" y2="40"><stop offset="0" stop-color="#3ad6a0"/><stop offset=".5" stop-color="#1a9a8a"/><stop offset="1" stop-color="#0e4a5a"/></linearGradient>
<linearGradient id="${P}-cabeca" gradientUnits="userSpaceOnUse" x1="-36" y1="-30" x2="-10" y2="-8"><stop offset="0" stop-color="#7af0c0"/><stop offset="1" stop-color="#147a6a"/></linearGradient>
<linearGradient id="${P}-garganta" gradientUnits="userSpaceOnUse" x1="-35" y1="-12" x2="-12" y2="0"><stop offset="0" stop-color="#ff2a6a"/><stop offset=".5" stop-color="#ff5aa0"/><stop offset="1" stop-color="${WHITE_GOLD}"/></linearGradient>
<linearGradient id="${P}-asa" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2a5a6a"/><stop offset="1" stop-color="${AQUA}"/></linearGradient>
<linearGradient id="${P}-trombeta" gradientUnits="userSpaceOnUse" x1="20" y1="330" x2="64" y2="200"><stop offset="0" stop-color="#6a4aa0"/><stop offset=".55" stop-color="${AURORA}"/><stop offset="1" stop-color="${PEARL}"/></linearGradient>
<radialGradient id="${P}-boca-flor" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${WHITE_GOLD}"/><stop offset="1" stop-color="${AURORA}"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="58" cy="208" r="70"><stop offset="0" stop-color="${PEARL}" stop-opacity=".9"/><stop offset=".4" stop-color="${WHITE_GOLD}" stop-opacity=".3"/><stop offset="1" stop-color="${AURORA}" stop-opacity="0"/></radialGradient>`;

  // ---- fundo: céu, ramos escuros e flores-trombeta ao longe, bokeh
  let branches = '';
  for (const [b, t, w] of [
    [[-10, 420], [30, 310], 20],
    [[20, 430], [-10, 340], 14],
    [[300, 430], [250, 320], 18],
    [[280, 430], [300, 330], 14],
  ] as const) {
    branches += leaf(b, t, w, 0.3);
  }
  const farFlowers =
    `<g opacity=".55" filter="url(#${P}-b1)">` +
    `<path d="M220 286Q214 266 226 250L240 244Q246 256 234 266Q228 276 226 288Z" fill="url(#${P}-trombeta)"/>` +
    `<ellipse cx="234" cy="246" rx="9" ry="4" transform="rotate(-24 234 246)" fill="url(#${P}-boca-flor)"/>` +
    `</g>`;
  const fundo =
    group(`${P}-fundo-longe`, s.longe) +
    group(`${P}-fundo-meio`, `<path d="${branches}" fill="#0c1230" opacity=".9"/>` + farFlowers + bokeh(P, 31, 28, 150, 240, 140, 160, [AQUA, AURORA, PEARL, WHITE_GOLD]));

  // ---- a flor-trombeta onde ele bebe: o caule, o tubo, a boca virada para cima e para a direita, acesa por dentro
  const flower =
    `<path d="M-10 430Q20 380 28 330Q32 310 30 296" fill="none" stroke="#1e4a52" stroke-width="3.4"/>` +
    `<path d="${leaf([24, 360], [70, 330], 12, -0.3)}${leaf([18, 392], [-10, 352], 12, 0.3)}" fill="#1e4a52"/>` +
    `<rect width="300" height="420" fill="url(#${P}-halo)" opacity=".25"/>` +
    `<path d="M26 300Q26 270 40 244Q48 228 50 212L74 214Q70 230 60 246Q42 272 34 302Z" fill="url(#${P}-trombeta)"/>` +
    `<path d="M32 296Q34 266 46 246Q54 232 58 216" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".7"/>` +
    `<path d="M38 210Q44 196 62 194Q80 196 86 208Q78 214 72 214Q62 222 50 216Q42 216 38 210Z" fill="url(#${P}-boca-flor)"/>` +
    `<path d="M44 208Q60 198 80 206" fill="none" stroke="${AURORA}" stroke-width=".8"/>` +
    `<ellipse cx="62" cy="206" rx="10" ry="4" fill="#fff" filter="url(#${P}-b2)"/>`;

  // ---- o beija-flor
  const at = 'translate(162 210) scale(1.4) rotate(-6)';
  let blurWings = '';
  for (const a of [-160, -140, -118, -96, -70, -46]) blurWings += `<path d="${wingAt(a, 54, 9)}"/>`;
  let blurWingsFar = '';
  for (const a of [-130, -100, -72, -40, -16]) blurWingsFar += `<path d="${wingAt(a, 44, 7)}"/>`;
  const tail = TAIL.map(([b, t, w]) => leaf(b, t, w)).join('');
  const bird =
    `<g transform="${at}">` +
    // A asa de longe, borrada, atrás do corpo.
    `<g fill="url(#${P}-asa)" fill-opacity=".16" filter="url(#${P}-b1)" transform="translate(8 -2)">${blurWingsFar}</g>` +
    `<path d="${tail}" fill="#0e4a5a"/>` +
    `<path d="${tail}" fill="none" stroke="${AQUA}" stroke-opacity=".5" stroke-width=".4"/>` +
    `<path d="${BODY}" fill="url(#${P}-costas)"/>` +
    `<path d="${BELLY}" fill="#e8f0ea" fill-opacity=".55"/>` +
    `<path d="${BEAK}" fill="#141018"/>` +
    `<path d="${HEAD}" fill="url(#${P}-cabeca)"/>` +
    `<path d="${GORGET}" fill="url(#${P}-garganta)"/>` +
    `<path d="M-30 -9Q-24 -5 -16 -6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".6"/>` +
    `<circle cx="-24" cy="-19" r="2.4" fill="#0a0812"/><circle cx="-24.8" cy="-19.8" r=".8" fill="#fff"/>` +
    `<path d="M-20 -17.4l3 .6" stroke="#fff" stroke-width=".8" stroke-linecap="round"/>` +
    // A asa de perto: o leque borrado e a asa nítida no alto do golpe.
    `<g fill="url(#${P}-asa)" fill-opacity=".2" filter="url(#${P}-b1)">${blurWings}</g>` +
    `<path d="M-30 -34Q-2 -62 34 -44" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".6" stroke-dasharray="2 3"/>` +
    `<path d="${wingAt(-62, 56, 10)}" fill="url(#${P}-asa)" fill-opacity=".85"/>` +
    `<path d="M0 -2L${f(Math.cos(-1.08) * 52)} ${f(-2 + Math.sin(-1.08) * 52)}" stroke="#fff" stroke-opacity=".5" stroke-width=".5"/>` +
    `</g>`;
  const luz =
    `<g transform="${at}"><path d="${HEAD}${BODY}" fill="none" stroke="${PEARL}" stroke-opacity=".55" stroke-width=".7" filter="url(#${P}-b05)" transform="translate(-.8 -.6)"/></g>` +
    `<ellipse cx="66" cy="206" rx="22" ry="12" fill="${PEARL}" fill-opacity=".08" filter="url(#${P}-b6)"/>`;
  let pollen = '';
  for (let i = 0; i < 18; i++) {
    pollen += `<circle cx="${f(62 + between(r, -16, 30))}" cy="${f(204 + between(r, -26, 6))}" r="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const figura =
    group(`${P}-criatura-sombra`, '') +
    group(`${P}-criatura-corpo`, flower + bird) +
    group(`${P}-criatura-detalhe`, `<g fill="${WHITE_GOLD}">${pollen}</g>`) +
    group(`${P}-criatura-luz`, luz);

  const primeiroPlano =
    `<g filter="url(#${P}-b6)"><circle cx="110" cy="392" r="18" fill="${AQUA}" fill-opacity=".16"/><circle cx="150" cy="406" r="10" fill="${AURORA}" fill-opacity=".2"/></g>` +
    `<path d="${leaf([-10, 440], [80, 380], 20, -0.3)}" fill="#080c22"/>`;
  const efeitos = `<g mask="url(#${P}-calmo)">${dust(3031, 60, 150, 250, 140, 150)}</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const beijaFlor: CardSpec = {
  deck: 'celestial',
  file: '03-beija-flor',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um beija-flor parado no ar, em ¾, bebendo de uma flor-trombeta que brilha; as asas são leques de movimento e a garganta é iridescente.',
  draw,
};
