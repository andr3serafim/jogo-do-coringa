/**
 * Egípcio A, a Adaga de Set (faixa 3). Flutua na vertical, de ponta para baixo, sobre um poço aberto no chão de onde sobe uma luz
 * vermelha. Duas serpentes de bronze escuro se enrolam na guarda, uma para cada lado, de boca aberta e olhos de cornalina. A lâmina é de
 * obsidiana: negra, com o veio do meio, o reflexo frio de cima e o vermelho do poço nas bordas de baixo. Brasas sobem do poço.
 */
import { between, blurs, f, group, motes, rng, type CardSpec } from '../lib.ts';
import { CARNELIAN, GLYPHS, GOLD, OBSIDIAN, tomb, TURQUOISE } from './tumba.ts';

const P = 'ea';
const X = 132;
const BLADE = `M${X - 12} 208L${X + 12} 208Q${X + 11} 262 ${X + 2} 312L${X} 324L${X - 2} 312Q${X - 11} 262 ${X - 12} 208Z`;
const SERPENT = `M${X + 2} 211C${X - 6} 214 ${X - 9} 198 ${X - 17} 198C${X - 25} 198 ${X - 25} 211 ${X - 33} 209C${X - 39} 207 ${X - 41} 198 ${X - 38} 189`;

function draw() {
  const t = tomb(P, { seed: 14, beamColor: '#e8b4a8', floor: 334 });
  const r = rng(1401);

  const defs = `
${blurs(P)}
${t.defs}
<radialGradient id="${P}-poco" gradientUnits="userSpaceOnUse" cx="${X}" cy="352" r="46"><stop offset="0" stop-color="#fff0d0"/><stop offset=".25" stop-color="#ff6a3a"/><stop offset=".7" stop-color="#b3201a"/><stop offset="1" stop-color="#3a0606"/></radialGradient>
<linearGradient id="${P}-coluna" gradientUnits="userSpaceOnUse" x1="0" y1="350" x2="0" y2="130"><stop offset="0" stop-color="#ff5a30" stop-opacity=".7"/><stop offset=".5" stop-color="#e2301a" stop-opacity=".25"/><stop offset="1" stop-color="#e2301a" stop-opacity="0"/></linearGradient>
<radialGradient id="${P}-reflexo" gradientUnits="userSpaceOnUse" cx="${X}" cy="350" r="170"><stop offset="0" stop-color="#ff3a1a" stop-opacity=".45"/><stop offset="1" stop-color="#ff3a1a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-obsidiana" gradientUnits="userSpaceOnUse" x1="${X - 12}" y1="0" x2="${X + 12}" y2="0"><stop offset="0" stop-color="#0a080e"/><stop offset=".42" stop-color="#3a3248"/><stop offset=".5" stop-color="#0e0b14"/><stop offset=".75" stop-color="#241e30"/><stop offset="1" stop-color="#050408"/></linearGradient>
<linearGradient id="${P}-borda" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="324"><stop offset="0" stop-color="#ff5a30" stop-opacity="0"/><stop offset="1" stop-color="#ff7a4a"/></linearGradient>
<linearGradient id="${P}-serpe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a6a4a"/><stop offset="1" stop-color="#14221a"/></linearGradient>`;

  // ---- o poço no chão, a coluna de luz vermelha e o reflexo nas paredes
  const well =
    `<ellipse cx="${X}" cy="352" rx="52" ry="14" fill="#0a0810"/>` +
    `<ellipse cx="${X}" cy="352" rx="50" ry="12.4" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.4"/>` +
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return `<rect x="${f(X + Math.cos(a) * 50 - 1.6)}" y="${f(352 + Math.sin(a) * 12.4 - 1.2)}" width="3.2" height="2.4" fill="${i % 2 ? CARNELIAN : TURQUOISE}"/>`;
    }).join('') +
    `<ellipse cx="${X}" cy="352" rx="44" ry="9.6" fill="url(#${P}-poco)"/>`;
  const glow =
    `<rect width="300" height="420" fill="url(#${P}-reflexo)"/>` +
    `<path d="M${X - 40} 352L${X - 22} 120H${X + 22}L${X + 40} 352Z" fill="url(#${P}-coluna)" filter="url(#${P}-b6)"/>`;
  const fundo = group(`${P}-fundo-longe`, t.longe) + group(`${P}-fundo-meio`, t.calmed(t.meio + `<g mask="url(#${P}-calmo)">${glow}</g>` + well));

  // ---- a adaga
  const engr = [0, 1, 2]
    .map((i) => `<path d="${GLYPHS[(i * 4 + 1) % GLYPHS.length]}" transform="translate(${X - 3.2} ${222 + i * 18}) scale(.64)"/>`)
    .join('');
  const hilt =
    // O pomo com a cornalina e o punho em anéis de ouro e obsidiana.
    `<rect x="${X - 6}" y="158" width="12" height="46" rx="2" fill="${OBSIDIAN}"/>` +
    Array.from({ length: 6 }, (_, i) => `<rect x="${X - 6.6}" y="${161 + i * 7.6}" width="13.2" height="2.4" fill="url(#${P}-ouro)"/>`).join('') +
    `<circle cx="${X}" cy="150" r="10" fill="url(#${P}-ouro)"/><circle cx="${X}" cy="150" r="5.2" fill="${CARNELIAN}"/><circle cx="${X - 1.6}" cy="148.4" r="1.6" fill="#ffb0a0"/>` +
    `<path d="M${X - 4} 140L${X} 132L${X + 4} 140Z" fill="url(#${P}-ouro)"/>` +
    // A guarda em crescente.
    `<path d="M${X - 30} 200Q${X} 212 ${X + 30} 200L${X + 28} 206Q${X} 216 ${X - 28} 206Z" fill="url(#${P}-ouro)"/>`;
  const blade =
    `<path d="${BLADE}" fill="url(#${P}-obsidiana)"/>` +
    `<path d="M${X} 210V318" stroke="#5a5070" stroke-width=".8"/>` +
    `<path d="${BLADE}" fill="none" stroke="url(#${P}-borda)" stroke-width="1.4"/>`;
  const serpentArt = (mirror: boolean): string => {
    const tr = mirror ? ` transform="translate(${2 * X} 0) scale(-1 1)"` : '';
    return (
      `<g${tr}>` +
      `<path d="${SERPENT}" fill="none" stroke="url(#${P}-serpe)" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="${SERPENT}" fill="none" stroke="${GOLD}" stroke-width="1" stroke-dasharray="1.6 2.6" stroke-opacity=".8"/>` +
      `<path d="${SERPENT}" fill="none" stroke="#ff7a4a" stroke-width="1" stroke-opacity=".5" transform="translate(0 1.6)"/>` +
      // A cabeça erguida para fora, de boca aberta, com a língua.
      `<g transform="translate(${X - 38} 189) rotate(-118) scale(1.5)">` +
      `<path d="M-1 -3.4Q8 -5 13 -2L7.4 -0.2L13 1.8Q8 5 -1 3.4Z" fill="url(#${P}-serpe)" stroke="#0a120c" stroke-width=".4"/>` +
      `<path d="M10 -0.2L16 -2M10 -0.2L16 1.4" stroke="${CARNELIAN}" stroke-width=".8" stroke-linecap="round"/>` +
      `<circle cx="5" cy="-2" r="1" fill="${CARNELIAN}"/></g></g>`
    );
  };
  const corpo = blade + hilt + serpentArt(false) + serpentArt(true);
  const detalhe = `<g fill="none" stroke="${GOLD}" stroke-width=".9" stroke-opacity=".55" stroke-linecap="round">${engr}</g>`;
  const luz =
    // O reflexo frio de cima numa faceta, e o fio aceso de vermelho embaixo.
    `<path d="M${X - 8} 212Q${X - 7} 254 ${X - 2} 304" fill="none" stroke="#e8e4f6" stroke-width="1.2" stroke-opacity=".7" stroke-linecap="round"/>` +
    `<path d="M${X - 9} 260Q${X - 6} 292 ${X} 324Q${X + 6} 292 ${X + 9} 260" fill="none" stroke="#ff6a3a" stroke-width="3" stroke-opacity=".5" filter="url(#${P}-b2)"/>` +
    `<path d="M${X - 28} 207Q${X} 217 ${X + 28} 207" fill="none" stroke="#ff7a4a" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M${X - 8} 146A9 9 0 0 1 ${X + 4} 141" fill="none" stroke="#fff6d0" stroke-width="1.2" stroke-opacity=".8"/>` +
    `<path d="M${X} 318L${X + 0.9} 323.1L${X + 6} 324L${X + 0.9} 324.9L${X} 330L${X - 0.9} 324.9L${X - 6} 324L${X - 0.9} 323.1Z" fill="#fff"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="${X}" cy="330" rx="18" ry="3" fill="#2a0404" fill-opacity=".5" filter="url(#${P}-b2)"/>`) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-detalhe`, detalhe) +
    group(`${P}-artefato-luz`, luz);

  let embers = '';
  for (let i = 0; i < 46; i++) {
    const y = between(r, 150, 350);
    const spread = 10 + ((350 - y) / 200) * 34;
    embers += `<circle cx="${f(X + between(r, -spread, spread))}" cy="${f(y)}" r="${f(between(r, 0.4, 1.3))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#ff9a6a" fill-opacity=".85">${embers}</g><g fill="#ffd0b8">${motes(1402, 10, X, 250, 50, 60, 0.3, 0.7)}</g></g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const adaga: CardSpec = {
  deck: 'egipcio',
  file: 'a-adaga',
  key: 'A',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A adaga de Set flutua de ponta para baixo sobre um poço de luz vermelha, com duas serpentes enroladas na guarda e lâmina de obsidiana.',
  draw,
};
