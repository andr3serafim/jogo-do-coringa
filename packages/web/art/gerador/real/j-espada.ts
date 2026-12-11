/**
 * Corte Real J, a Espada do Paladino (faixa 3). De frente, em pé, com a ponta cravada num bloco de mármore rachado, sob o feixe: a lâmina
 * larga de aço claro com o sulco e a gravura de ouro acesa, a guarda em asas de ouro, o punho de couro azul com fio de ouro, a fita de
 * tabardo branca e carmim presa ao punho e o pomo com a safira. As rachaduras do bloco brilham. Atrás, o salão de damasco.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec } from '../lib.ts';
import { calmShade, glints, grain } from '../humano/comum.ts';
import { hall, RUBY, SAPPHIRE } from './salao.ts';

const P = 'rj';

const FLOOR = 356;
const BLADE = 'M138 154H162L160 300L150 330L140 300Z';
const FULLER = 'M148 160H152L151.4 282H148.6Z';
const GRIP = 'M144 96H156L157 140H143Z';
const STONE = 'M104 316L118 304H182L196 316L198 362H102Z';

/** Uma asa da guarda: penas de ouro abertas a partir de `x, y` para o lado `dir` (−1 esquerda, 1 direita). */
function wing(x: number, y: number, dir: number): string {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const len = 52 - i * 6;
    const ang = ((-14 - i * 8) * Math.PI) / 180;
    const ex = x + dir * Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const w = 4.4 - i * 0.3;
    d += `M${f(x)} ${f(y + 2)}Q${f((x + ex) / 2)} ${f((y + ey) / 2 + w)} ${f(ex)} ${f(ey)}Q${f((x + ex) / 2 + dir * 2)} ${f((y + ey) / 2 - w)} ${f(x + dir * 4)} ${f(y - 2)}Z`;
  }
  return d;
}

function draw() {
  const h = hall(P, { seed: 41, floor: FLOOR, beam: { top: [150, 192], bottom: [96, 204] } });
  const r = rng(4101);

  const defs = `
${blurs(P)}
${h.defs}
${grain(`${P}-aco-tex`, 0.2, 3, 411, 1.1)}
${grain(`${P}-couro-tex`, 1.4, 1.4, 412, 1)}
<linearGradient id="${P}-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a6270"/><stop offset=".22" stop-color="#dfe6ee"/><stop offset=".48" stop-color="#ffffff"/><stop offset=".52" stop-color="#9aa4b0"/><stop offset=".78" stop-color="#6a7280"/><stop offset="1" stop-color="#22262e"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffd870"/><stop offset=".65" stop-color="#b8821c"/><stop offset="1" stop-color="#3a2204"/></linearGradient>
<linearGradient id="${P}-couro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a1440"/><stop offset=".4" stop-color="#2a4aa8"/><stop offset="1" stop-color="#060a24"/></linearGradient>
<radialGradient id="${P}-safira" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0eaff"/><stop offset=".3" stop-color="#4a78ff"/><stop offset=".7" stop-color="${SAPPHIRE}"/><stop offset="1" stop-color="#040a2a"/></radialGradient>
<radialGradient id="${P}-rubi" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".3" stop-color="#ff3a5a"/><stop offset=".7" stop-color="${RUBY}"/><stop offset="1" stop-color="#3a0008"/></radialGradient>
<linearGradient id="${P}-pedra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a343a"/><stop offset=".3" stop-color="#c8c0c4"/><stop offset=".6" stop-color="#8a8288"/><stop offset="1" stop-color="#1a161a"/></linearGradient>
<linearGradient id="${P}-fita" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#d8d0c8"/><stop offset="1" stop-color="#7a726a"/></linearGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="120"><stop offset="0" stop-color="#ffe6a0" stop-opacity=".4"/><stop offset="1" stop-color="#ffe6a0" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-fenda" gradientUnits="userSpaceOnUse" cx="150" cy="318" r="50"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#ffc040" stop-opacity=".6"/><stop offset="1" stop-color="#ffc040" stop-opacity="0"/></radialGradient>
<clipPath id="${P}-lamina-clip"><path d="${BLADE}"/></clipPath>
<clipPath id="${P}-pedra-clip"><path d="${STONE}"/></clipPath>`;

  const fundo = group(`${P}-fundo-longe`, h.longe) + group(`${P}-fundo-meio`, h.meio);

  // ---- o bloco de mármore, rachado em volta da ponta
  let cracks = '';
  for (const [deg, len] of [
    [200, 40],
    [160, 46],
    [235, 22],
    [-20, 44],
    [20, 40],
    [-55, 22],
    [95, 30],
    [80, 34],
  ] as const) {
    let x = 150;
    let y = 312;
    cracks += `M${x} ${y}`;
    for (let i = 0; i < 4; i++) {
      const a = ((deg + between(r, -25, 25)) * Math.PI) / 180;
      x += (Math.cos(a) * len) / 4;
      y += (Math.sin(a) * len) / 4;
      cracks += `L${f(x)} ${f(y)}`;
    }
  }
  const pedra =
    `<ellipse cx="150" cy="${FLOOR + 4}" rx="62" ry="7" fill="#000" fill-opacity=".6" filter="url(#${P}-b3)"/>` +
    `<path d="${STONE}" fill="url(#${P}-pedra)"/>` +
    `<path d="M104 316L118 304H182L196 316Z" fill="#e8e0e4" fill-opacity=".5"/>` +
    `<path d="M104 316H196" stroke="#2a242a" stroke-width="1"/>` +
    `<g clip-path="url(#${P}-pedra-clip)">` +
    `<path d="M108 330Q130 324 140 344T190 352M112 350Q124 340 134 356" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".6"/>` +
    `<rect x="100" y="300" width="100" height="70" fill="url(#${P}-fenda)" opacity=".6"/>` +
    `<path d="${cracks}" fill="none" stroke="#ffb040" stroke-width="2.4" stroke-opacity=".6" filter="url(#${P}-b1)"/>` +
    `<path d="${cracks}" fill="none" stroke="#fff0b8" stroke-width=".7"/>` +
    `</g>` +
    // As lascas soltas no chão.
    [
      [96, 358, 4],
      [206, 360, 3],
      [116, 364, 2.4],
      [188, 366, 2],
    ]
      .map(([x, y, s]) => `<path d="M${x - s} ${y}L${x} ${y - s * 0.8}L${x + s} ${y - s * 0.2}L${x + s * 0.6} ${y + s * 0.4}Z" fill="#8a8288"/>`)
      .join('');

  // ---- a espada
  let engraving = '';
  for (let y = 172; y < 270; y += 16) engraving += `M146 ${y}l4 -5l4 5l-4 5Z`;
  const lamina =
    `<path d="${BLADE}" fill="url(#${P}-aco)"/>` +
    `<path d="${BLADE}" fill="#fff" filter="url(#${P}-aco-tex)" opacity=".3"/>` +
    `<g clip-path="url(#${P}-lamina-clip)">` +
    `<path d="${FULLER}" fill="#3a4250" fill-opacity=".7"/>` +
    `<path d="M147.6 160V282" stroke="#fff" stroke-width=".6"/>` +
    `<path d="${engraving}" fill="none" stroke="#ffd870" stroke-width="2.4" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    `<path d="${engraving}" fill="none" stroke="#fff4c0" stroke-width=".7"/>` +
    `<path d="M140 154L141.6 300L150 330" fill="none" stroke="#fff" stroke-width="1" stroke-opacity=".8"/>` +
    // O reflexo do feixe correndo na lâmina.
    `<rect x="136" y="186" width="28" height="18" fill="#fff" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    `<rect x="136" y="300" width="28" height="40" fill="#ffc040" fill-opacity=".3" filter="url(#${P}-b3)"/>` +
    `</g>`;
  const guarda =
    `<path d="${wing(140, 146, -1)}" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".6"/>` +
    `<path d="${wing(160, 146, 1)}" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".6"/>` +
    `<path d="M120 142H180Q184 148 180 154H120Q116 148 120 142Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".8"/>` +
    `<path d="M121 144.4H179" stroke="#fff6c8" stroke-width=".7"/>` +
    `<path d="M150 140L158 148L150 160L142 148Z" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".7"/>` +
    `<ellipse cx="150" cy="149" rx="4" ry="5" fill="url(#${P}-rubi)"/><circle cx="148.8" cy="147.4" r="1" fill="#fff" fill-opacity=".8"/>` +
    `<circle cx="120" cy="148" r="2.2" fill="url(#${P}-safira)"/><circle cx="180" cy="148" r="2.2" fill="url(#${P}-safira)"/>`;
  let wraps = '';
  for (let y = 100; y < 138; y += 4.4) wraps += `M143.6 ${f(y)}L156.4 ${f(y + 2.6)}`;
  const punho =
    `<path d="${GRIP}" fill="url(#${P}-couro)"/>` +
    `<path d="${GRIP}" fill="#fff" filter="url(#${P}-couro-tex)" opacity=".25"/>` +
    `<path d="${wraps}" stroke="#ffd870" stroke-width=".8"/><path d="${wraps}" stroke="#000" stroke-width=".6" stroke-opacity=".6" transform="translate(0 1)"/>` +
    `<path d="M142 138H158V142H142ZM143 94H157V98H143Z" fill="url(#${P}-ouro)"/>` +
    // O pomo: um disco de ouro com a safira e a borda gravada.
    `<circle cx="150" cy="82" r="12" fill="url(#${P}-ouro)" stroke="#3a2204" stroke-width=".9"/>` +
    `<circle cx="150" cy="82" r="9" fill="none" stroke="#7a5010" stroke-width=".7" stroke-dasharray="1.4 1"/>` +
    `<circle cx="150" cy="82" r="5.4" fill="url(#${P}-safira)"/><circle cx="148.4" cy="80.2" r="1.4" fill="#fff" fill-opacity=".85"/>` +
    `<path d="M147.4 70L150 64L152.6 70Z" fill="url(#${P}-ouro)"/>`;
  // A fita do tabardo, branca com a borda carmim, presa no punho e caindo pela guarda.
  // Duas pontas de pano, onduladas, com o corte em V e a barra carmim; o laço que prende ao punho.
  const tailA = 'M156 120C168 128 172 146 166 166C160 186 170 200 166 222L172 215L177 225C181 204 171 188 175 168C181 146 175 126 158 115Z';
  const tailB = 'M155 124C163 136 161 150 157 166C153 180 159 190 157 206L162 201L166 209C168 192 162 180 166 166C170 150 168 134 158 120Z';
  const fita =
    `<path d="${tailB}" fill="#a8a098"/>` +
    `<path d="M166 209C168 192 162 180 166 166C170 150 168 134 158 120" fill="none" stroke="${RUBY}" stroke-width="1.4"/>` +
    `<path d="${tailA}" fill="url(#${P}-fita)"/>` +
    `<path d="M177 225C181 204 171 188 175 168C181 146 175 126 158 115" fill="none" stroke="${RUBY}" stroke-width="2"/>` +
    `<path d="M163 132C170 146 168 160 164 172M168 182C170 196 168 206 170 214" fill="none" stroke="#7a726a" stroke-width=".7"/>` +
    `<path d="M161 150l5 -1l.6 5l-5 1Z" fill="${RUBY}"/>` +
    `<path d="M142.6 116H157.4L158 124H142Z" fill="url(#${P}-fita)" stroke="#7a726a" stroke-width=".5"/><ellipse cx="158" cy="120" rx="3.4" ry="4.4" fill="#e8e0d8" stroke="#7a726a" stroke-width=".5"/>`;

  const corpo = lamina + guarda + punho + fita;
  const luz =
    `<path d="${star8(150, 82, 9, 1.1, 4)}${star8(142, 196, 6, 0.9, 4)}${star8(150, 149, 5, 0.8, 4)}" fill="#fff"/>` +
    `<circle cx="150" cy="312" r="14" fill="#fff0b0" fill-opacity=".5" filter="url(#${P}-b6)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<rect width="300" height="420" fill="url(#${P}-halo)"/>`) +
    group(`${P}-artefato-corpo`, pedra + corpo) +
    group(`${P}-artefato-luz`, luz);

  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g fill="#fff0c8">${motes(4102, 50, 150, 220, 60, 140, 0.3, 0.9)}</g>` +
    `<g fill="#ffd070">${motes(4103, 20, 150, 300, 40, 24, 0.4, 1.1)}</g>` +
    `<path d="${glints(4104, 8, 150, 200, 60, 110, 1.6, 3.2)}" fill="#fff6d8"/>` +
    `</g>` +
    calmShade(`${P}-calmo`, '#050103', 0.5);

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const espada: CardSpec = {
  deck: 'real',
  file: 'j-espada',
  key: 'J',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A espada do paladino, de guarda em asas de ouro e pomo de safira, cravada num bloco de mármore rachado e aceso, sob o feixe.',
  draw,
};
