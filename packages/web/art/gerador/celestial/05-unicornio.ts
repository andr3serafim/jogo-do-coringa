/**
 * Celestial 5, o Unicórnio (faixa 2: recorte perolado). Retrato de perfil, cabeça e pescoço, virado para a direita e de focinho baixo, sob
 * as cortinas de uma aurora boreal. O chifre em espiral é a luz da carta: acende a testa e solta faíscas. A crina e o topete voam para trás
 * em fitas de pérola, magenta e menta, as mesmas cores da aurora. Sem asas e de perfil parado: não se confunde com o Pégaso em salto.
 * Família de cor: magenta e menta sobre a noite violeta.
 */
import { between, blurs, f, group, motes, rimMaskPieces, rng, smooth, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c05';
const HORN_BASE: Pt = [158, 148];
const HORN_TIP: Pt = [190, 64];

const HEAD =
  'M132 140C146 136 160 144 170 156C190 182 212 216 228 244C236 256 240 268 234 276C228 284 216 286 208 282C198 278 186 272 172 266' +
  'C156 268 144 256 146 242C148 270 156 320 162 360C166 390 168 410 170 430L66 430C68 360 76 290 90 230C100 190 112 158 132 140Z';
const EAR_NEAR = 'M138 146C138 128 142 114 150 102C154 116 154 132 148 148Z';
const EAR_FAR = 'M128 148C124 134 124 120 128 106C134 118 137 134 137 148Z';

function draw() {
  const r = rng(505);

  // ---- a crina: fitas da crista (do topo da cabeça até o pé do pescoço) voando para trás
  const crest: Pt[] = [
    [132, 142],
    [118, 162],
    [106, 188],
    [96, 220],
    [88, 254],
    [80, 292],
    [74, 330],
    [70, 370],
    [67, 410],
  ];
  const strands: { d: string; c: string; o: number; mid: string }[] = [];
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    const k = t * (crest.length - 1);
    const a = crest[Math.floor(k)];
    const b = crest[Math.min(crest.length - 1, Math.floor(k) + 1)];
    const u = k - Math.floor(k);
    const s: Pt = [a[0] + (b[0] - a[0]) * u + between(r, -2, 3), a[1] + (b[1] - a[1]) * u];
    const len = between(r, 90, 150) * (1 - t * 0.3);
    const drop = between(r, 0.05, 0.3) + t * 0.25;
    const wave = between(r, 4, 9) * (r() < 0.5 ? -1 : 1);
    const pts: Pt[] = [
      s,
      [s[0] - len * 0.3, s[1] + len * drop * 0.3 + wave],
      [s[0] - len * 0.65, s[1] + len * drop * 0.65 - wave * 0.6],
      [s[0] - len, s[1] + len * drop + wave * 0.4],
    ];
    strands.push({ d: tube(pts, between(r, 4.5, 8), 0.3), mid: smooth(pts), c: `url(#${P}-fita${Math.floor(between(r, 0, 3))})`, o: between(r, 0.75, 1) });
  }
  // O topete: cai da nuca sobre a testa, entre as orelhas e o olho.
  const forelock: string[] = [];
  for (let i = 0; i < 7; i++) {
    const s: Pt = [138 + i * 1.8, 142 + i * 0.8];
    forelock.push(
      tube(
        [
          s,
          [s[0] + 8 + i, s[1] + 14],
          [s[0] + 4 + i * 2, s[1] + 30 + i * 1.5],
          [s[0] + 12 + i * 2.2, s[1] + 44 + i * 2],
        ],
        between(r, 2.6, 3.6),
        0.3,
      ),
    );
  }
  // O chifre: o cone e a espiral.
  const hx = HORN_TIP[0] - HORN_BASE[0];
  const hy = HORN_TIP[1] - HORN_BASE[1];
  const hl = Math.hypot(hx, hy);
  const nx = -hy / hl;
  const ny = hx / hl;
  const at = (t: number, w: number): string => `${f(HORN_BASE[0] + hx * t + nx * w)} ${f(HORN_BASE[1] + hy * t + ny * w)}`;
  const horn = `M${at(0, 6.4)}L${f(HORN_TIP[0])} ${f(HORN_TIP[1])}L${at(0, -6.4)}Z`;
  let spiral = '';
  for (let i = 0; i < 11; i++) {
    const t0 = i / 11;
    const t1 = t0 + 0.07;
    spiral += `M${at(t0, 6.4 * (1 - t0))}L${at(t1, -6.4 * (1 - t1))}`;
  }

  const pieces = [HEAD, EAR_NEAR];
  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05021a"/><stop offset=".4" stop-color="#170a3e"/><stop offset=".7" stop-color="#2a0f4a"/><stop offset="1" stop-color="#07031a"/></linearGradient>
<linearGradient id="${P}-cortina" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5ac8" stop-opacity="0"/><stop offset=".35" stop-color="#ff5ac8" stop-opacity=".55"/><stop offset=".72" stop-color="#7af5c8" stop-opacity=".85"/><stop offset=".8" stop-color="#d8fff0"/><stop offset="1" stop-color="#7af5c8" stop-opacity="0"/></linearGradient>
<filter id="${P}-fios" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".09 .002" numOctaves="2" seed="55"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.4 -.9"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<radialGradient id="${P}-luz" gradientUnits="userSpaceOnUse" cx="${HORN_TIP[0]}" cy="${HORN_TIP[1] + 40}" r="170"><stop offset="0" stop-color="#ffe8fa" stop-opacity=".7"/><stop offset=".3" stop-color="#ff8ad8" stop-opacity=".28"/><stop offset="1" stop-color="#ff8ad8" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pelo" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="430"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#f0e6fa"/><stop offset=".5" stop-color="#b6a0dc"/><stop offset=".78" stop-color="#4a2e7a"/><stop offset="1" stop-color="#0c0624"/></linearGradient>
<linearGradient id="${P}-lado" gradientUnits="userSpaceOnUse" x1="90" y1="0" x2="230" y2="0"><stop offset="0" stop-color="#5a3a96" stop-opacity="0"/><stop offset=".55" stop-color="#5a3a96" stop-opacity="0"/><stop offset="1" stop-color="#5a3a96" stop-opacity=".55"/></linearGradient>
<linearGradient id="${P}-chifre" gradientUnits="userSpaceOnUse" x1="${HORN_BASE[0]}" y1="${HORN_BASE[1]}" x2="${HORN_TIP[0]}" y2="${HORN_TIP[1]}"><stop offset="0" stop-color="#ffd2ee"/><stop offset=".6" stop-color="#fff4fb"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<linearGradient id="${P}-fita0" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff6fc"/><stop offset=".5" stop-color="#ffb4e4"/><stop offset="1" stop-color="#ff5ac8"/></linearGradient>
<linearGradient id="${P}-fita1" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffe0f4"/><stop offset=".55" stop-color="#d85ac0"/><stop offset="1" stop-color="#7a2a9a"/></linearGradient>
<linearGradient id="${P}-fita2" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c8fff0"/><stop offset="1" stop-color="#5ae0b8"/></linearGradient>
<linearGradient id="${P}-mecha" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffc2ea"/></linearGradient>
<linearGradient id="${P}-chao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9af5d8" stop-opacity="0"/><stop offset="1" stop-color="#9af5d8" stop-opacity=".22"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, 2.2, 2.4)}
<clipPath id="${P}-cabeca-c"><path d="${HEAD}"/></clipPath>`;

  // ---- fundo: a noite violeta, as cortinas da aurora, estrelas, um brilho verde no chão
  const curtain = (y0: number, amp: number, phase: number, h: number): string => {
    const top: Pt[] = [];
    for (let x = -20; x <= 320; x += 34) top.push([x, y0 + Math.sin(x / 46 + phase) * amp]);
    const bottom = top.map(([x, y]) => [x + 8, y + h] as Pt).reverse();
    return smooth(top) + 'L' + smooth(bottom).slice(1) + 'Z';
  };
  let stars = '';
  for (let i = 0; i < 70; i++) {
    const x = between(r, 4, 296);
    const y = between(r, 4, 250);
    const big = r() < 0.08;
    stars += big ? `<path d="${star8(x, y, 3, 0.7, 4)}" fill-opacity=".9"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const c1 = curtain(30, 22, 0.4, 150);
  const c2 = curtain(70, 30, 2.2, 130);
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g mask="url(#${P}-calmo)"><g fill="#fff">${stars}</g></g>` +
    `<g mask="url(#${P}-calmo)">` +
    `<path d="${c1}" fill="url(#${P}-cortina)" opacity=".75" filter="url(#${P}-b6)"/>` +
    `<path d="${c2}" fill="url(#${P}-cortina)" opacity=".9" filter="url(#${P}-b3)"/>` +
    `<path d="${c2}" fill="url(#${P}-cortina)" opacity=".5" filter="url(#${P}-fios)"/>` +
    `</g>`;
  const fundoMeio =
    `<rect width="300" height="420" fill="url(#${P}-luz)"/>` +
    `<rect y="330" width="300" height="100" fill="url(#${P}-chao)"/>` +
    `<rect width="300" height="420" fill="#05021a" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o unicórnio
  const sombra = `<g filter="url(#${P}-b6)"><path d="${HEAD}" fill="#000" fill-opacity=".4" transform="translate(6 6)"/></g>`;
  const mane = strands.map((s) => `<path d="${s.d}" fill="${s.c}" fill-opacity="${f(s.o)}"/>`).join('');
  const corpo =
    `<g filter="url(#${P}-b1)" opacity=".7">${mane}</g>` +
    `<path d="${EAR_FAR}" fill="#8a72c0"/>` +
    `<path d="${HEAD}" fill="url(#${P}-pelo)"/>` +
    `<path d="${EAR_NEAR}" fill="url(#${P}-pelo)"/>` +
    `<path d="M142 142C143 130 145 120 149 112C151 122 151 134 147 146Z" fill="#c8a0d8"/>`;
  // Detalhe: a sombra do lado, a bochecha, a queixada, o olho, a narina, a boca; as fitas da crina por cima; o topete.
  const detalhe =
    `<g clip-path="url(#${P}-cabeca-c)">` +
    `<rect x="50" y="140" width="200" height="290" fill="url(#${P}-lado)"/>` +
    `<path d="M150 236C150 256 160 266 176 268C162 262 156 250 158 236Z" fill="#5a3a8e" fill-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="M150 250C156 280 162 320 166 360" fill="none" stroke="#3a2268" stroke-width="10" stroke-opacity=".4" filter="url(#${P}-b3)"/>` +
    `<path d="M146 164C172 176 200 208 220 240" fill="none" stroke="#fff" stroke-width="8" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `</g>` +
    `<path d="M178 222C190 236 188 256 172 266" fill="none" stroke="#8a6abe" stroke-opacity=".35" stroke-width="1"/>` +
    `<path d="M164 190Q173 180 186 186Q177 198 164 190Z" fill="#100828"/>` +
    `<path d="M162 191Q173 178 188 185" fill="none" stroke="#3a2268" stroke-width="1.3"/>` +
    `<circle cx="179" cy="186" r="1.5" fill="#fff"/><circle cx="170" cy="190" r=".7" fill="#ff9ad8"/>` +
    `<path d="M222 258Q229 255 231 262Q228 267 223 265" fill="#2a1648" fill-opacity=".75"/>` +
    `<path d="M210 280Q216 283 222 281" fill="none" stroke="#3a2268" stroke-width=".9" stroke-opacity=".6"/>` +
    mane.replace(/fill-opacity="[^"]+"/g, 'fill-opacity=".92"') +
    `<path d="${strands.map((s) => s.mid).join('')}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".4"/>` +
    `<path d="${tube(crest.map(([x, y]) => [x + 1, y] as Pt), 6.5, 9.5)}" fill="#ffd8f0"/>` +
    `<path d="${smooth(crest.map(([x, y]) => [x - 5, y] as Pt))}" fill="none" stroke="#ff8ad4" stroke-opacity=".5" stroke-width="1"/>` +
    `<path d="${smooth(crest.map(([x, y]) => [x - 1, y] as Pt))}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>` +
    `<path d="${forelock.join('')}" fill="url(#${P}-mecha)"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="#ffe0f4"/>`).join('')}</g>` +
    `<path d="${horn}" fill="#ffb4e6" filter="url(#${P}-b6)"/>` +
    `<path d="${horn}" fill="url(#${P}-chifre)"/>` +
    `<path d="${spiral}" fill="none" stroke="#d86ab8" stroke-width=".9" stroke-opacity=".7"/>` +
    `<path d="${horn}" fill="none" stroke="#fff" stroke-width=".6"/>` +
    `<circle cx="${HORN_TIP[0]}" cy="${HORN_TIP[1]}" r="10" fill="#fff" fill-opacity=".8" filter="url(#${P}-b3)"/>` +
    `<path d="${star8(HORN_TIP[0], HORN_TIP[1], 12, 1.4, 4)}" fill="#fff"/>` +
    `<path d="${star8(HORN_TIP[0], HORN_TIP[1], 6, 1, 4)}" fill="#fff" transform="rotate(45 ${HORN_TIP[0]} ${HORN_TIP[1]})"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: névoa de menta embaixo e os cantos escuros
  const primeiroPlano =
    `<ellipse cx="110" cy="420" rx="150" ry="34" fill="#9af5d8" fill-opacity=".14" filter="url(#${P}-b12)"/>` +
    `<path d="M180 430Q240 380 310 376V430Z" fill="#05021a" fill-opacity=".8" filter="url(#${P}-b12)"/>`;

  // ---- efeitos: faíscas que descem do chifre, poeira de aurora
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#fff0fa" filter="url(#${P}-b05)">${motes(5051, 30, 200, 130, 60, 80, 0.4, 1.4)}</g>` +
    `<g fill="#bfffe8">${motes(5052, 40, 120, 260, 120, 150, 0.3, 1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const unicornio: CardSpec = {
  deck: 'celestial',
  file: '05-unicornio',
  key: '05',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'O unicórnio de perfil, cabeça e pescoço, de chifre aceso e crina em fitas de aurora magenta e menta, sob as cortinas da aurora boreal.',
  draw,
};
