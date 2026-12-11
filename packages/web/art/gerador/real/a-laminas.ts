/**
 * Corte Real A, as Lâminas do Assassino (faixa 3). Duas adagas curvas cruzadas em X, de ponta para cima, sob um feixe vermelho: aço
 * escurecido com o padrão de damasco e o fio claro, a guarda negra de pontas, o punho de couro negro com o cordão carmim e o pomo de prata
 * com o rubi. Sangue escorre de uma lâmina e pinga no mármore. Embaixo, à esquerda, a vela acesa e o frasco de veneno. O salão está mais
 * escuro que o das outras relíquias: a corte de noite.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec } from '../lib.ts';
import { ash, calmShade, glints, grain, smokeFilter } from '../humano/comum.ts';
import { hall, RUBY } from './salao.ts';

const P = 'ra';

const FLOOR = 340;
/** O ponto onde as lâminas se cruzam, e a inclinação de cada uma. */
const CROSS = [150, 216] as const;
const TILT = 24;
const SCALE = 1.3;

// A adaga em pé, no próprio referencial: a guarda em y 0, a ponta em y −112, o pomo em y 52.
const BLADE = 'M-8 0C-10 -36 -7 -74 3 -112C9 -76 10 -38 8 0Z';
const EDGE = 'M8 0C10 -38 9 -76 3 -112';
const GUARD = 'M-22 -2Q-26 -8 -30 -6Q-24 -1 -20 4H20Q24 -1 30 -6Q26 -8 22 -2Z';
const GRIP = 'M-5 4H5L6 40H-6Z';

/** A transformação que leva o ponto `y` (no eixo da adaga) ao cruzamento, inclinada `deg` graus. */
function place(deg: number, y: number): string {
  const a = (deg * Math.PI) / 180;
  const px = -Math.sin(a) * y * SCALE;
  const py = Math.cos(a) * y * SCALE;
  return `translate(${f(CROSS[0] - px)} ${f(CROSS[1] - py)}) rotate(${deg}) scale(${SCALE})`;
}

function dagger(deg: number, blood: boolean): string {
  let damask = '';
  for (let i = 0; i < 9; i++) {
    const y = -6 - i * 11;
    damask += `M-10 ${y}q4 -3 8 0t8 0t8 0`;
  }
  let cord = '';
  for (let y = 6; y < 40; y += 4) cord += `M-5.6 ${y}L5.6 ${y + 2.4}`;
  return (
    `<g transform="${place(deg, -42)}">` +
    `<path d="${BLADE}" fill="url(#${P}-aco)"/>` +
    `<path d="${BLADE}" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".25"/>` +
    `<g clip-path="url(#${P}-lamina-clip)"><path d="${damask}" fill="none" stroke="#9aa0b0" stroke-width=".5" stroke-opacity=".45"/></g>` +
    `<path d="${EDGE}" fill="none" stroke="#f0f2f8" stroke-width="1.2"/>` +
    `<path d="${EDGE}" fill="none" stroke="#ff5a5a" stroke-width="3" stroke-opacity=".35" filter="url(#${P}-b1)"/>` +
    `<path d="M0 -4C-1 -40 0 -76 2 -100" fill="none" stroke="#0a0a10" stroke-width="1.4" stroke-opacity=".7"/>` +
    (blood
      ? `<path d="M7.4 -58C8.6 -40 8.4 -20 7.6 -4L4 -4C5 -18 5.6 -34 5 -50Z" fill="url(#${P}-sangue)"/><circle cx="6" cy="-56" r="1.6" fill="#7a0010"/>`
      : '') +
    `<path d="${GUARD}" fill="url(#${P}-ferro)" stroke="#000" stroke-width=".6"/>` +
    `<path d="M-20 -1H20" stroke="#c8ccd8" stroke-width=".5"/>` +
    `<path d="${GRIP}" fill="#0c0a0c"/>` +
    `<path d="${cord}" stroke="${RUBY}" stroke-width="1.4"/><path d="${cord}" stroke="#000" stroke-width=".5" transform="translate(0 1.2)"/>` +
    `<path d="M-6 40H6L5 44H-5Z" fill="url(#${P}-ferro)"/>` +
    // O pomo: garras de prata segurando o rubi.
    `<path d="M-6 44L-8 52L-3 50ZM6 44L8 52L3 50ZM0 44L-2 56H2Z" fill="url(#${P}-ferro)"/>` +
    `<circle cx="0" cy="50" r="4.4" fill="url(#${P}-rubi)" stroke="#000" stroke-width=".5"/><circle cx="-1.2" cy="48.6" r="1.1" fill="#fff" fill-opacity=".8"/>` +
    `</g>`
  );
}

function draw() {
  const h = hall(P, { seed: 61, floor: FLOOR, wall: '#22060a', beamColor: '#ff6a5a', beamStrength: 0.6, beam: { top: [152, 190], bottom: [90, 210] } });
  const r = rng(6101);

  const defs = `
${blurs(P)}
${h.defs}
${grain(`${P}-aco-tex`, 0.3, 2.4, 611, 1.1)}
${smokeFilter(`${P}-fumaca`, 612, [0.4, 0.05, 0.06], 0.012, 0.04)}
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2c36"/><stop offset=".35" stop-color="#6e7282"/><stop offset=".55" stop-color="#c0c4d0"/><stop offset=".7" stop-color="#444652"/><stop offset="1" stop-color="#121218"/></linearGradient>
<linearGradient id="${P}-ferro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0f2f8"/><stop offset=".4" stop-color="#8a8e9c"/><stop offset="1" stop-color="#1a1c24"/></linearGradient>
<linearGradient id="${P}-sangue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0102a"/><stop offset="1" stop-color="#5a0008"/></linearGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".3" stop-color="#ff3a5a"/><stop offset=".7" stop-color="${RUBY}"/><stop offset="1" stop-color="#3a0008"/></radialGradient>
<radialGradient id="${P}-vela-luz" gradientUnits="userSpaceOnUse" cx="56" cy="270" r="120"><stop offset="0" stop-color="#ffc070" stop-opacity=".55"/><stop offset=".4" stop-color="#e06a2a" stop-opacity=".2"/><stop offset="1" stop-color="#e06a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-chama" cx=".5" cy=".8" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#ffe08a"/><stop offset=".8" stop-color="#ff8a30"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-veneno" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#c8ffb0"/><stop offset=".4" stop-color="#4ac84a"/><stop offset="1" stop-color="#0a3a10"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="150" cy="210" r="120"><stop offset="0" stop-color="#ff5a4a" stop-opacity=".28"/><stop offset="1" stop-color="#ff5a4a" stop-opacity="0"/></radialGradient>
<clipPath id="${P}-lamina-clip"><path d="${BLADE}"/></clipPath>
<linearGradient id="${P}-fumaca-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-fumaca-m" maskUnits="userSpaceOnUse" x="0" y="140" width="300" height="200"><rect y="140" width="300" height="200" fill="url(#${P}-fumaca-g)"/></mask>`;

  const fundo =
    group(`${P}-fundo-longe`, h.longe + `<rect x="0" y="140" width="300" height="200" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)" opacity=".3"/>`) +
    group(`${P}-fundo-meio`, h.meio + `<rect width="300" height="420" fill="url(#${P}-vela-luz)"/>`);

  // ---- as lâminas
  const sombra = `<ellipse cx="150" cy="${FLOOR + 8}" rx="60" ry="5" fill="#000" fill-opacity=".55" filter="url(#${P}-b3)"/>`;
  const corpo = dagger(-TILT, false) + dagger(TILT, true);
  // A gota de sangue que cai da guarda da adaga da direita e a pequena poça no mármore.
  const a = (TILT * Math.PI) / 180;
  const gx = CROSS[0] - Math.sin(a) * 42 * SCALE - 4;
  const gy = CROSS[1] + Math.cos(a) * 42 * SCALE + 6;
  const sangue =
    `<path d="M${f(gx)} ${f(gy)}q-1.6 4 0 6q1.6 -2 0 -6Z" fill="url(#${P}-sangue)"/>` +
    `<path d="M${f(gx)} ${f(gy + 34)}q-2.6 5 0 8q2.6 -3 0 -8Z" fill="url(#${P}-sangue)"/>` +
    `<ellipse cx="${f(gx + 2)}" cy="${FLOOR + 14}" rx="9" ry="2.4" fill="#5a0008"/><ellipse cx="${f(gx)}" cy="${FLOOR + 13.4}" rx="4" ry="1" fill="#c0102a" fill-opacity=".6"/>` +
    [-12, 13, 18]
      .map((dx, i) => `<circle cx="${f(gx + dx)}" cy="${f(FLOOR + 14 + i * 1.4)}" r="${f(0.8 + i * 0.3)}" fill="#5a0008"/>`)
      .join('');
  const luz =
    `<path d="${star8(CROSS[0], CROSS[1], 7, 1, 4)}${star8(176, 124, 5, 0.8, 4)}" fill="#fff"/>` +
    `<circle cx="${CROSS[0]}" cy="${CROSS[1]}" r="10" fill="#ff8a7a" fill-opacity=".35" filter="url(#${P}-b6)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<rect width="300" height="420" fill="url(#${P}-halo)"/>${sombra}`) +
    group(`${P}-artefato-corpo`, corpo + sangue) +
    group(`${P}-artefato-luz`, luz);

  // ---- primeiro plano: a vela e o frasco de veneno, embaixo à esquerda
  let drips = '';
  for (let i = 0; i < 4; i++) {
    const x = between(r, 47, 63);
    drips += `M${f(x)} 292q-1.4 ${f(between(r, 6, 14))} 0 ${f(between(r, 8, 16))}q1.4 -2 1.4 -${f(between(r, 6, 12))}`;
  }
  const vela =
    `<ellipse cx="56" cy="352" rx="22" ry="4" fill="#000" fill-opacity=".6" filter="url(#${P}-b2)"/>` +
    `<path d="M38 346H74L70 352H42Z" fill="url(#${P}-ferro)"/>` +
    `<path d="M46 292H66V346H46Z" fill="#e8dcc8"/><path d="M46 292H52V346H46Z" fill="#fff6e8"/><path d="M62 292H66V346H62Z" fill="#8a7a68"/>` +
    `<path d="${drips}" fill="#f0e6d4"/>` +
    `<path d="M56 292V284" stroke="#1a1010" stroke-width="1"/>` +
    `<circle cx="56" cy="276" r="14" fill="#ffb060" fill-opacity=".45" filter="url(#${P}-b6)"/>` +
    `<path d="M56 266Q51 276 53 282Q56 286 59 282Q61 276 56 266Z" fill="url(#${P}-chama)"/>`;
  const frasco =
    `<ellipse cx="94" cy="352" rx="14" ry="3" fill="#000" fill-opacity=".6" filter="url(#${P}-b2)"/>` +
    `<path d="M90 312H98V322Q110 328 108 340Q106 350 94 350Q82 350 80 340Q78 328 90 322Z" fill="#0a1a0c" fill-opacity=".7" stroke="#8a9a8a" stroke-width=".7"/>` +
    `<path d="M81.4 334Q82 348 94 348Q106 348 106.6 334Q94 338 81.4 334Z" fill="url(#${P}-veneno)"/>` +
    `<circle cx="94" cy="340" r="12" fill="#6aff6a" fill-opacity=".18" filter="url(#${P}-b3)"/>` +
    `<path d="M89 306H99V313H89Z" fill="#3a2418"/>` +
    `<path d="M84 330Q86 324 90 323" fill="none" stroke="#fff" stroke-width=".8" stroke-opacity=".6"/>`;
  const primeiroPlano = vela + frasco + calmShade(`${P}-calmo`, '#050103', 0.55);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#ff8a7a">${motes(6102, 30, 150, 220, 80, 120, 0.3, 0.9)}</g>` +
    `<g fill="#5a4a4a">${ash(6103, 24, 20, 120, 280, 330)}</g>` +
    `<path d="${glints(6104, 6, 150, 200, 50, 80, 1.6, 3)}" fill="#ffe8e8"/>` +
    `</g>`;

  return { defs, fundo, figura: artefato, primeiroPlano, efeitos };
}

export const laminas: CardSpec = {
  deck: 'real',
  file: 'a-laminas',
  key: 'A',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'As duas adagas curvas do assassino, cruzadas, de aço escurecido e pomo de rubi, sob um feixe vermelho, com sangue pingando, a vela e o veneno.',
  draw,
};
