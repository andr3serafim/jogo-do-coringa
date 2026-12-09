/**
 * Bestiário 7, a Fênix (faixa 3: fogo vivo). Sobe de uma pira de cinzas e brasa, de frente, com as asas arqueadas para cima em volta de
 * uma coluna de fogo que passa por trás dela. Pescoço em S, cabeça de perfil para a esquerda com uma crista de três plumas de chama. As
 * penas acabam em línguas de fogo; a cauda longa desce em fitas até a pira. Brasas subindo e o ar ondulando de calor. O canto do naipe do
 * campo fica na fumaça escura.
 */
import { between, blurs, f, fadeMask, group, leaf, motes, rng, smooth, type CardSpec, type Pt } from '../lib.ts';

const P = 'b07';

/** Uma asa aberta para cima (a esquerda; `side` = -1 espelha): o braço do ombro ao pulso e à mão, e as penas em leque. */
function wing(side: number, r: () => number): { primaries: string; secondaries: string; coverts: string; arm: string } {
  const sx = (x: number): number => 150 + side * (x - 150);
  const S: Pt = [140, 228];
  const W: Pt = [86, 186];
  const H: Pt = [60, 160];
  let primaries = '';
  let secondaries = '';
  let coverts = '';
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const base: Pt = [W[0] + (H[0] - W[0]) * t, W[1] + (H[1] - W[1]) * t];
    const a = ((-72 - t * 72) * Math.PI) / 180;
    const len = 46 + t * 14 - Math.max(0, t - 0.7) * 30;
    const tip: Pt = [base[0] + Math.cos(a) * len, Math.max(134, base[1] + Math.sin(a) * len)];
    primaries += flameTongue([sx(base[0]), base[1]], [sx(Math.max(18, tip[0])), tip[1]], 7, side * between(r, 1, 3));
  }
  const m = 12;
  for (let i = 0; i < m; i++) {
    const t = i / (m - 1);
    const base: Pt = [W[0] + (S[0] - W[0]) * t, W[1] + (S[1] - W[1]) * t];
    const a = ((-168 - t * 66) * Math.PI) / 180;
    const len = 56 - t * 22;
    const tip: Pt = [base[0] + Math.cos(a) * len, base[1] - Math.sin(a) * len * 0.92];
    secondaries += flameTongue([sx(base[0]), base[1]], [sx(Math.max(20, tip[0])), tip[1]], 7 - t * 1.5, side * between(r, -2, 2));
    if (i % 2 === 0) coverts += leaf([sx(base[0] + 2), base[1] - 2], [sx(base[0] + Math.cos(a) * len * 0.42), base[1] - Math.sin(a) * len * 0.4], 5, 0.2 * side);
  }
  const arm = `M${f(sx(S[0]))} ${f(S[1] - 5)}Q${f(sx(110))} ${f(196)} ${f(sx(W[0]))} ${f(W[1] - 4)}L${f(sx(H[0]))} ${f(H[1] - 3)}L${f(sx(H[0] + 3))} ${f(H[1] + 5)}L${f(sx(W[0] + 3))} ${f(W[1] + 6)}Q${f(sx(112))} ${f(210)} ${f(sx(S[0]))} ${f(S[1] + 6)}Z`;
  return { primaries, secondaries, coverts, arm };
}

/** Uma língua de fogo: uma chama esguia de `base` até `tip`, ondulando. */
function flameTongue(base: Pt, tip: Pt, w: number, wave: number): string {
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const at = (t: number, o: number): string => `${f(base[0] + dx * t + nx * o)} ${f(base[1] + dy * t + ny * o)}`;
  return `M${at(0, w)}C${at(0.35, w * 1.2 + wave)} ${at(0.6, -w * 0.4 + wave)} ${at(1, 0)}C${at(0.6, -w * 1.2 + wave)} ${at(0.35, -w * 0.9 - wave)} ${at(0, -w)}Z`;
}

function draw() {
  const r = rng(7070);
  const L = wing(1, r);
  const R = wing(-1, r);
  const body = smooth(
    [
      [150, 206],
      [162, 214],
      [168, 234],
      [164, 254],
      [150, 266],
      [136, 254],
      [132, 234],
      [138, 214],
    ],
    true,
  );
  // O pescoço em S, da base do peito à cabeça de perfil.
  const neck = 'M140 216Q128 200 134 186Q140 176 134 164L146 160Q152 176 146 188Q142 200 160 214Z';
  const head = smooth(
    [
      [134, 150],
      [146, 146],
      [154, 152],
      [152, 162],
      [144, 168],
      [134, 166],
      [130, 158],
    ],
    true,
  );
  const beak = 'M132 154Q120 154 112 162Q120 160 124 162Q128 164 132 164Z';
  const crest = flameTongue([148, 150], [176, 138], 2.6, -2) + flameTongue([150, 154], [184, 150], 2.2, -1.5) + flameTongue([146, 148], [164, 134], 2, -1) + flameTongue([150, 158], [180, 164], 1.8, 1.5);
  const tail = [
    flameTongue([144, 258], [104, 336], 4.6, 9),
    flameTongue([150, 262], [146, 350], 5, -6),
    flameTongue([156, 258], [190, 334], 4.6, -9),
    flameTongue([140, 256], [86, 314], 3.4, 10),
    flameTongue([160, 256], [210, 312], 3.4, -10),
  ];

  const defs = `
${blurs(P)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080404"/><stop offset=".45" stop-color="#1c0806"/><stop offset=".75" stop-color="#3a1008"/><stop offset="1" stop-color="#0c0404"/></linearGradient>
<radialGradient id="${P}-calor" gradientUnits="userSpaceOnUse" cx="150" cy="250" r="170"><stop offset="0" stop-color="#ff9a2a" stop-opacity=".55"/><stop offset=".4" stop-color="#c0300a" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-coluna" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6d0"/><stop offset=".35" stop-color="#ffd04a"/><stop offset=".7" stop-color="#ff6a10" stop-opacity=".8"/><stop offset="1" stop-color="#a01a04" stop-opacity="0"/></linearGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="134"><stop offset="0" stop-color="#8a1406"/><stop offset=".35" stop-color="#e0400e"/><stop offset=".7" stop-color="#ffa42a"/><stop offset="1" stop-color="#fff0a0"/></linearGradient>
<linearGradient id="${P}-pena2" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="280"><stop offset="0" stop-color="#a01a06"/><stop offset=".5" stop-color="#e8501a"/><stop offset="1" stop-color="#ffcf5a"/></linearGradient>
<linearGradient id="${P}-cobertura" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="160"><stop offset="0" stop-color="#c0300a"/><stop offset="1" stop-color="#ffb43a"/></linearGradient>
<linearGradient id="${P}-corpo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c0"/><stop offset=".4" stop-color="#ffc040"/><stop offset="1" stop-color="#e0500e"/></linearGradient>
<linearGradient id="${P}-cauda" gradientUnits="userSpaceOnUse" x1="0" y1="258" x2="0" y2="350"><stop offset="0" stop-color="#ffd04a"/><stop offset=".5" stop-color="#ff6a10"/><stop offset="1" stop-color="#ffe08a"/></linearGradient>
<linearGradient id="${P}-bico" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff0b0"/><stop offset="1" stop-color="#c08020"/></linearGradient>
<filter id="${P}-onda" x="-20%" y="-10%" width="140%" height="120%"><feTurbulence type="turbulence" baseFrequency=".02 .06" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="${P}-fumaca" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".014 .03" numOctaves="4" seed="27"/><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .08  0 0 0 0 .06  0 0 0 2.4 -1.1"/><feComposite in2="SourceGraphic" operator="in"/></filter>
${fadeMask(`${P}-fumaca-m`, 0, 140, 300, 280, 0.3, 0.05)}
<linearGradient id="${P}-sem-topo" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="150"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="${P}-abaixo-do-valor" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-topo)"/></mask>
<clipPath id="${P}-corpo-c"><path d="${body}"/></clipPath>
<radialGradient id="${P}-sem-canto" gradientUnits="userSpaceOnUse" cx="264" cy="392" r="104"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="${P}-fora-do-naipe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-sem-canto)"/></mask>`;

  // ---- fundo: noite de brasa, fumaça, a coluna de fogo atrás da ave
  const column =
    'M122 350C112 300 128 268 120 236C112 200 130 176 126 152C124 142 132 134 138 128L162 128C168 134 176 142 174 152C170 176 188 200 180 236C172 268 188 300 178 350Z';
  let tongues = '';
  for (let i = 0; i < 16; i++) {
    const x = between(r, 124, 176);
    const y = between(r, 160, 330);
    tongues += flameTongue([x, y], [x + between(r, -8, 8), y - between(r, 16, 34)], between(r, 2, 4.4), between(r, -2, 2));
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-calor)"/>` +
    `<rect x="0" y="140" width="300" height="280" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)"/>`;
  const fundoMeio =
    `<g mask="url(#${P}-abaixo-do-valor)" filter="url(#${P}-onda)">` +
    `<path d="${column}" fill="#ff6a10" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="${column}" fill="url(#${P}-coluna)"/>` +
    `<path d="${tongues}" fill="#fff0a0" fill-opacity=".55"/>` +
    `</g>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a fênix
    let breast = '';
  for (let row = 0; row < 7; row++) {
    for (let k = -3; k <= 3; k++) {
      const x = 150 + k * 6 + (row % 2) * 3;
      const y = 214 + row * 7.4;
      breast += `M${f(x - 3.2)} ${f(y)}Q${f(x)} ${f(y + 6)} ${f(x + 3.2)} ${f(y)}Q${f(x)} ${f(y + 2.4)} ${f(x - 3.2)} ${f(y)}Z`;
    }
  }
  const sombra = `<ellipse cx="150" cy="226" rx="30" ry="40" fill="#000" fill-opacity=".3" filter="url(#${P}-b6)"/>`;
  const corpo =
    `<g fill="url(#${P}-cauda)">${tail.map((d) => `<path d="${d}"/>`).join('')}</g>` +
    `<path d="${L.secondaries}${R.secondaries}" fill="url(#${P}-pena2)" stroke="#5a0a04" stroke-width=".3" stroke-opacity=".22"/>` +
    `<path d="${L.primaries}${R.primaries}" fill="url(#${P}-pena)" stroke="#5a0a04" stroke-width=".3" stroke-opacity=".18"/>` +
    `<path d="${L.arm}${R.arm}" fill="#c0400e"/>` +
    `<path d="${L.coverts}${R.coverts}" fill="url(#${P}-cobertura)" stroke="#6a1004" stroke-width=".35" stroke-opacity=".6"/>` +
    `<path d="${body}" fill="url(#${P}-corpo)"/>` +
    `<path d="${neck}" fill="url(#${P}-corpo)"/>` +
    `<path d="${head}" fill="#ffd860"/>` +
    `<path d="${beak}" fill="url(#${P}-bico)"/>`;
  const detalhe =
        `<path d="${crest}" fill="#ffd04a"/>` +
    `<path d="${crest}" fill="#fff6d0" transform="translate(1 1) scale(.99)" fill-opacity=".5"/>` +
    // O olho branco-quente, o risco do rosto, as escamas do peito.
    `<path d="M136 156Q142 152 150 154Q156 156 162 154" fill="none" stroke="#a02a06" stroke-width="1.1" stroke-linecap="round"/>` +
    `<circle cx="140" cy="155" r="2.6" fill="#ff8a1a" filter="url(#${P}-b1)"/><circle cx="140" cy="155" r="1.5" fill="#fffbe8"/><circle cx="139.6" cy="155" r=".6" fill="#6a1004"/>` +
    `<g clip-path="url(#${P}-corpo-c)"><path d="${breast}" fill="#ffe8a0" fill-opacity=".55" stroke="#e0601a" stroke-opacity=".55" stroke-width=".4"/></g>`;
  const luz =
    `<circle cx="150" cy="236" r="26" fill="#fff6d0" fill-opacity=".5" filter="url(#${P}-b12)"/>` +
    ``;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a pira de cinzas e brasa, a fumaça escura no canto
  let logs = '';
  for (const [x1, y1, x2, y2] of [
    [104, 366, 142, 334],
    [196, 366, 158, 334],
    [118, 372, 170, 340],
    [182, 372, 130, 340],
    [96, 360, 132, 350],
    [204, 360, 168, 350],
  ] as const) {
    logs += `M${x1} ${y1}L${x2} ${y2}`;
  }
  let cracks = '';
  for (let i = 0; i < 18; i++) {
    const x = between(r, 104, 196);
    const y = between(r, 334, 356);
    cracks += `M${f(x)} ${f(y)}l${f(between(r, -5, 5))} ${f(between(r, -2, 2))}`;
  }
  const primeiroPlano =
    `<path d="M80 368Q110 340 150 336Q190 340 220 368Q190 376 150 376Q110 376 80 368Z" fill="#2a2220"/>` +
    `<path d="M80 368Q110 340 150 336Q190 340 220 368" fill="none" stroke="#ff8a2a" stroke-opacity=".5" stroke-width="2" filter="url(#${P}-b2)"/>` +
    `<path d="${logs}" stroke="#140a06" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="${logs}" stroke="#ff8a2a" stroke-opacity=".35" stroke-width="1.4" stroke-linecap="round" filter="url(#${P}-b05)"/>` +
    `<path d="${cracks}" stroke="#ffb04a" stroke-width=".8" stroke-linecap="round"/>` +
    `<ellipse cx="150" cy="344" rx="46" ry="10" fill="#ff8a2a" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="M-10 430V384Q30 378 60 396Q80 412 86 430Z" fill="#0c0606" filter="url(#${P}-b3)"/>` +
    `<path d="M310 430V360Q280 368 256 390Q240 408 234 430Z" fill="#060303" filter="url(#${P}-b3)"/>`;

  // ---- efeitos: brasas subindo, faíscas
  const efeitos =
    `<g mask="url(#${P}-fora-do-naipe)"><g fill="#ffb04a">${motes(7071, 140, 150, 240, 140, 150, 0.3, 1.2)}</g>` +
    `<g fill="#fff4c0">${motes(7072, 50, 150, 220, 70, 110, 0.3, 0.8)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const fenix: CardSpec = {
  deck: 'bestiario',
  file: '07-fenix',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'A fênix sobe de uma pira de cinzas, de asas arqueadas em volta de uma coluna de fogo, pescoço em S e penas que acabam em chama.',
  draw,
};
