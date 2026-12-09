/**
 * Egípcio J, a Khopesh de Rá (faixa 3). A espada-foice inclinada num suporte de ébano sobre o pedestal: punho com anéis de ouro, guarda,
 * a haste reta e a lâmina em crescente, com hieróglifos gravados e o fio aceso. Atrás, o disco solar de Rá com a naja em volta; o feixe
 * de cima acende o fio.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { CARNELIAN, GLYPHS, GOLD, LAPIS, tomb, TURQUOISE } from './tumba.ts';

const P = 'ej';
/** A guarda da espada na carta e a inclinação (graus, horário). */
const AT: Pt = [130, 246];
const TILT = 28;

// A espada em coordenadas próprias: a guarda na origem, a lâmina para cima (y negativo).
const OUTER = 'M-4.6 -54C-12 -86 -4 -120 24 -126C46 -130 62 -114 64 -88';
const BLADE = `${OUTER}C56 -98 44 -100 32 -94C16 -86 8 -72 4.6 -54Z`;
const SHANK = 'M-4 0L-4.8 -56H4.8L4 0Z';
const GRIP = 'M-4.6 4H4.6L5.2 56H-5.2Z';

function draw() {
  const t = tomb(P, { seed: 12, pedestal: { cx: 150, top: 306, half: 62, height: 46 } });
  const r = rng(1201);
  const place = `translate(${AT[0]} ${AT[1]}) rotate(${TILT})`;

  const defs = `
${blurs(P)}
${t.defs}
<radialGradient id="${P}-sol" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#ffc878"/><stop offset=".4" stop-color="#e2602a"/><stop offset=".85" stop-color="#8a2410"/><stop offset="1" stop-color="#3a0e06"/></radialGradient>
<radialGradient id="${P}-halo" gradientUnits="userSpaceOnUse" cx="160" cy="190" r="110"><stop offset=".4" stop-color="#ff9a4a" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-bronze" gradientUnits="userSpaceOnUse" x1="-10" y1="0" x2="60" y2="-20"><stop offset="0" stop-color="#6a4418"/><stop offset=".35" stop-color="#d8a04a"/><stop offset=".6" stop-color="#f6d890"/><stop offset="1" stop-color="#8a5a1e"/></linearGradient>
<linearGradient id="${P}-haste" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4418"/><stop offset=".45" stop-color="#f0cc78"/><stop offset="1" stop-color="#5a3812"/></linearGradient>
<linearGradient id="${P}-ebano" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1a14"/><stop offset=".4" stop-color="#5a3a2a"/><stop offset="1" stop-color="#140c0a"/></linearGradient>`;

  // ---- o disco de Rá, com a naja em volta e os raios curtos (fora das zonas)
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const r0 = 60;
    const r1 = i % 2 ? 76 : 88;
    return `M${f(160 + Math.cos(a) * r0)} ${f(192 + Math.sin(a) * r0)}L${f(160 + Math.cos(a) * r1)} ${f(192 + Math.sin(a) * r1)}`;
  }).join('');
  const sun =
    `<circle cx="160" cy="192" r="110" fill="url(#${P}-halo)"/>` +
    `<g mask="url(#${P}-calmo)"><path d="${rays}" stroke="#ffd88a" stroke-width="2" stroke-opacity=".35" stroke-linecap="round" filter="url(#${P}-b1)"/></g>` +
    `<circle cx="160" cy="192" r="54" fill="url(#${P}-sol)"/>` +
    `<circle cx="160" cy="192" r="54" fill="none" stroke="#fff0b8" stroke-width="1.6" stroke-opacity=".8"/>` +
    `<circle cx="160" cy="192" r="47" fill="none" stroke="#8a3a10" stroke-width=".8" stroke-opacity=".6"/>` +
    // A naja que abraça o disco por baixo, com a cabeça erguida à direita.
    `<path d="M208 214Q202 252 160 250Q120 250 110 214Q106 200 112 188" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M208 214Q202 252 160 250Q120 250 110 214Q106 200 112 188" fill="none" stroke="${LAPIS}" stroke-width="1.6" stroke-dasharray="3 3"/>` +
    `<path d="M107 190Q105 176 112 170Q119 176 117 190Z" fill="${LAPIS}" stroke="${GOLD}" stroke-width="1"/>` +
    `<path d="M109 182H115M109 186H115" stroke="${TURQUOISE}" stroke-width=".9"/>` +
    `<path d="M109.6 171Q112 163 114.4 171Z" fill="${GOLD}"/><circle cx="112" cy="167.6" r=".7" fill="${CARNELIAN}"/>`;
  const fundo = group(`${P}-fundo-longe`, t.longe + sun) + group(`${P}-fundo-meio`, t.meio);

  // ---- o suporte de ébano e a espada
  const stand =
    `<path d="M88 306L94 296H112L116 306Z" fill="url(#${P}-ebano)"/>` +
    `<rect x="99" y="296" width="4" height="6" fill="url(#${P}-ouro)"/>` +
    // O pé alto que segura a haste, com o garfo de ouro.
    `<rect x="137" y="232" width="6" height="74" fill="url(#${P}-ebano)"/>` +
    `<path d="M129 306H151L153 300H127Z" fill="url(#${P}-ebano)"/>` +
    `<path d="M133.6 223Q140 236 146.4 223L144.4 222Q140 230.6 135.6 222Z" fill="url(#${P}-ouro)"/>` +
    `<rect x="136.4" y="260" width="7.2" height="2.6" fill="url(#${P}-ouro)"/><rect x="136.4" y="278" width="7.2" height="2.6" fill="url(#${P}-ouro)"/>`;
  // Os hieróglifos gravados ao longo do crescente.
  const engr = [
    [0, -66, -4],
    [-1, -84, -2],
    [4, -102, 16],
    [22, -116, 52],
    [42, -116, 82],
  ]
    .map(([x, y, a], i) => `<path d="${GLYPHS[(i * 5 + 2) % GLYPHS.length]}" transform="translate(${x} ${y}) rotate(${a}) scale(.62) translate(-5 -5)"/>`)
    .join('');
  const grip =
    `<path d="${GRIP}" fill="url(#${P}-ebano)"/>` +
    Array.from({ length: 6 }, (_, i) => `<rect x="-5" y="${7 + i * 9}" width="10" height="2" fill="url(#${P}-ouro)"/>`).join('') +
    Array.from({ length: 5 }, (_, i) => `<path d="M-3.6 ${12.4 + i * 9}H3.6" stroke="${i % 2 ? CARNELIAN : TURQUOISE}" stroke-width="1.4"/>`).join('') +
    `<ellipse cx="0" cy="62" rx="7.4" ry="5.4" fill="url(#${P}-ouro)"/><circle cx="0" cy="62" r="2.2" fill="${LAPIS}"/>`;
  const sword =
    grip +
    `<path d="${SHANK}" fill="url(#${P}-haste)"/>` +
    `<path d="${BLADE}" fill="url(#${P}-bronze)"/>` +
    `<path d="${BLADE}" fill="none" stroke="#4a2a0a" stroke-width=".8"/>` +
    `<path d="M0 -2V-56" stroke="#fff0c0" stroke-width=".8" stroke-opacity=".7"/>` +
    `<path d="M-12 -3H12L10 3H-10Z" fill="url(#${P}-ouro)"/><path d="M-12 -3H12" stroke="#fff0c0" stroke-width=".6"/>`;
  const detalhe = `<g fill="none" stroke="#5a3410" stroke-width="1" stroke-opacity=".85" stroke-linecap="round">${engr}</g>`;
  const luz =
    `<path d="${OUTER}" fill="none" stroke="#fff6d0" stroke-width="5" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="${OUTER}" fill="none" stroke="#fffbe8" stroke-width="1.4"/>` +
    `<path d="M-4 -2L-4.6 -54" fill="none" stroke="#fff6d0" stroke-width=".8" stroke-opacity=".8"/>` +
    `<path d="M22 -129L23 -125L27 -124L23 -123L22 -119L21 -123L17 -124L21 -125Z" fill="#fff" transform="scale(1.4) translate(-6 34)"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="128" cy="306" rx="46" ry="4" fill="#020308" fill-opacity=".6" filter="url(#${P}-b2)"/>`) +
    group(`${P}-artefato-corpo`, stand + `<g transform="${place}">${sword}</g>`) +
    group(`${P}-artefato-detalhe`, `<g transform="${place}">${detalhe}</g>`) +
    group(`${P}-artefato-luz`, `<g transform="${place}">${luz}</g>`);

  let dust = '';
  for (let i = 0; i < 40; i++) {
    const y = between(r, 30, 300);
    const x = 172 - (y / 300) * 40 + between(r, -14, 14);
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#fff0c8" fill-opacity=".8">${dust}</g><g fill="#ffd88a">${motes(1202, 24, 160, 200, 80, 80, 0.3, 0.9)}</g></g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const khopesh: CardSpec = {
  deck: 'egipcio',
  file: 'j-khopesh',
  key: 'J',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A khopesh de Rá inclinada num suporte de ébano sobre o pedestal, com hieróglifos na lâmina em crescente; o disco solar atrás.',
  draw,
};
