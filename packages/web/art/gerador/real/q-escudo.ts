/**
 * Corte Real Q, o Escudo do Paladino (faixa 3). De frente, em pé no piso de mármore, sob o feixe: o escudo de esmalte branco com a
 * borda larga de ouro e os rebites, a faixa carmim no alto com três flores-de-lis, a grande cruz pátea de ouro no campo e, no centro, o
 * rubi num quadrifólio de ouro. Arranhões e mossas de batalha, o brilho do esmalte curvo. Atrás, o salão de damasco.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec } from '../lib.ts';
import { calmShade, glints, grain } from '../humano/comum.ts';
import { fleur, hall, RUBY } from './salao.ts';

const P = 'rq';

const FLOOR = 330;
const SHIELD = 'M84 132H216Q220 222 200 272Q180 314 150 340Q120 314 100 272Q80 222 84 132Z';
const FIELD = 'M92 140H208Q211 222 193 268Q175 306 150 330Q125 306 107 268Q89 222 92 140Z';
const CHIEF = 'M92 140H208V176H92Z';

function draw() {
  const h = hall(P, { seed: 51, floor: FLOOR, beam: { top: [150, 192], bottom: [80, 220] } });
  const r = rng(5101);

  const defs = `
${blurs(P)}
${h.defs}
${grain(`${P}-esmalte-tex`, 0.5, 0.5, 511, 0.9, [0.3, 0.25, 0.2])}
${grain(`${P}-ouro-tex`, 1.4, 1.4, 512, 1.1, [0.4, 0.25, 0.02])}
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-borda" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5010"/><stop offset=".2" stop-color="#ffe08a"/><stop offset=".45" stop-color="#c8901c"/><stop offset=".7" stop-color="#fff0b0"/><stop offset="1" stop-color="#4a2c06"/></linearGradient>
<radialGradient id="${P}-esmalte" gradientUnits="userSpaceOnUse" cx="128" cy="170" r="190"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ece6dc"/><stop offset=".8" stop-color="#a8a094"/><stop offset="1" stop-color="#5a544c"/></radialGradient>
<linearGradient id="${P}-carmim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e03048"/><stop offset=".5" stop-color="#9a0e24"/><stop offset="1" stop-color="#3a0208"/></linearGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".3" stop-color="#ff3a5a"/><stop offset=".7" stop-color="${RUBY}"/><stop offset="1" stop-color="#3a0008"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="150" cy="230" r="130"><stop offset="0" stop-color="#ffe6a0" stop-opacity=".35"/><stop offset="1" stop-color="#ffe6a0" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-brilho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
<clipPath id="${P}-campo-clip"><path d="${FIELD}"/></clipPath>`;

  const fundo = group(`${P}-fundo-longe`, h.longe) + group(`${P}-fundo-meio`, h.meio);

  // ---- o escudo
  // A cruz pátea grande no campo (abaixo da faixa), com o quadrifólio e o rubi no centro.
  const cx = 150;
  const cy = 236;
  const crossD =
    `M${cx - 8} ${cy - 8}L${cx - 16} 180H${cx + 16}L${cx + 8} ${cy - 8}` +
    `L${193} ${cy - 18}V${cy + 18}L${cx + 8} ${cy + 8}` +
    `L${cx + 14} 310Q${cx} 318 ${cx - 14} 310L${cx - 8} ${cy + 8}` +
    `L${107} ${cy + 18}V${cy - 18}Z`;
  let quatre = '';
  for (const [dx, dy] of [
    [0, -9],
    [9, 0],
    [0, 9],
    [-9, 0],
  ] as const) {
    quatre += `<circle cx="${cx + dx}" cy="${cy + dy}" r="8"/>`;
  }
  // Os arranhões e mossas de batalha.
  let scratches = '';
  for (let i = 0; i < 14; i++) {
    const x = between(r, 100, 200);
    const y = between(r, 150, 300);
    const a = between(r, -0.8, 0.8);
    const l = between(r, 6, 18);
    scratches += `M${f(x)} ${f(y)}l${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`;
  }
  // Os rebites da borda.
  let rivets = '';
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    rivets += `<circle cx="${f(88 + t * 124)}" cy="136" r="1.6"/>`;
  }
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const yl = 136 + t * 190;
    const xl = 88 + Math.pow(t, 2.2) * 60;
    rivets += `<circle cx="${f(xl)}" cy="${f(yl)}" r="1.6"/><circle cx="${f(300 - xl)}" cy="${f(yl)}" r="1.6"/>`;
  }
  const escudo =
    `<path d="${SHIELD}" fill="url(#${P}-borda)" stroke="#2a1804" stroke-width="1"/>` +
    `<path d="${SHIELD}" fill="#fff" filter="url(#${P}-ouro-tex)" opacity=".35"/>` +
    `<path d="${FIELD}" fill="url(#${P}-esmalte)" stroke="#5a3a0a" stroke-width="1"/>` +
    `<path d="${FIELD}" fill="#fff" filter="url(#${P}-esmalte-tex)" opacity=".35"/>` +
    `<g clip-path="url(#${P}-campo-clip)">` +
    `<path d="${CHIEF}" fill="url(#${P}-carmim)"/>` +
    `<path d="M92 176H208" stroke="url(#${P}-ouro)" stroke-width="2.6"/><path d="M92 174.8H208" stroke="#fff6c8" stroke-width=".5"/>` +
    `<path d="${fleur(118, 158, 1)}${fleur(150, 158, 1)}${fleur(182, 158, 1)}" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".4"/>` +
    `<path d="${crossD}" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".9"/>` +
    `<path d="${crossD}" fill="#fff" filter="url(#${P}-ouro-tex)" opacity=".3"/>` +
    `<path d="M${cx - 12} 184L${cx - 6} ${cy - 10}M108 ${cy - 14}L${cx - 10} ${cy - 6}" stroke="#fff6c8" stroke-width=".8"/>` +
    `<path d="${scratches}" stroke="#fff" stroke-width=".5" stroke-opacity=".6"/><path d="${scratches}" stroke="#3a3028" stroke-width=".4" stroke-opacity=".5" transform="translate(.6 .6)"/>` +
    `<rect x="80" y="130" width="140" height="210" fill="url(#${P}-brilho)"/>` +
    `</g>` +
    `<g fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".7">${quatre}</g>` +
    `<circle cx="${cx}" cy="${cy}" r="7.4" fill="url(#${P}-rubi)" stroke="#3a2204" stroke-width=".6"/>` +
    `<path d="M${cx - 4} ${cy - 2}L${cx} ${cy - 5}L${cx + 4} ${cy - 2}" fill="none" stroke="#ffd0d8" stroke-width=".5"/>` +
    `<g fill="#fff0b0" stroke="#3a2204" stroke-width=".4">${rivets}</g>` +
    // Uma mossa na borda, embaixo à direita.
    `<path d="M196 266q4 2 2 7" fill="none" stroke="#2a1804" stroke-width="1.4"/>`;

  const luz =
    `<path d="M86 138H140" stroke="#fffbe8" stroke-width="1.4" stroke-opacity=".9" filter="url(#${P}-b05)"/>` +
    `<path d="M87 150Q86 222 104 270" fill="none" stroke="#fffbe8" stroke-width="1.2" stroke-opacity=".7" filter="url(#${P}-b05)"/>` +
    `<path d="${star8(cx - 2, cy - 4, 7, 1, 4)}${star8(112, 138, 6, 0.9, 4)}${star8(176, 196, 4, 0.6, 4)}" fill="#fff"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<rect width="300" height="420" fill="url(#${P}-halo)"/><ellipse cx="152" cy="340" rx="56" ry="6" fill="#000" fill-opacity=".6" filter="url(#${P}-b3)"/>`) +
    group(`${P}-artefato-corpo`, escudo) +
    group(`${P}-artefato-luz`, luz);

  // O reflexo do escudo no mármore.
  const primeiroPlano = `<path d="${SHIELD}" transform="translate(0 682) scale(1 -1)" fill="url(#${P}-borda)" opacity=".12" mask="url(#${P}-calmo)"/>`;
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#fff0c8">${motes(5102, 40, 150, 220, 70, 130, 0.3, 0.9)}</g>` +
    `<path d="${glints(5103, 8, 150, 230, 70, 90, 1.6, 3.2)}" fill="#fff6d8"/>` +
    `</g>` +
    calmShade(`${P}-calmo`, '#050103', 0.5);

  return { defs, fundo, figura: artefato, primeiroPlano, efeitos };
}

export const escudoPaladino: CardSpec = {
  deck: 'real',
  file: 'q-escudo',
  key: 'Q',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'O escudo do paladino, de esmalte branco e borda de ouro, com a faixa carmim de flores-de-lis, a cruz pátea e o rubi, marcado de batalha.',
  draw,
};
