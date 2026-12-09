/**
 * Celestial 10, o Arcanjo (faixa 5: raios divinos a partir do centro). Figura inteira, de frente, vista um pouco de baixo, de pé sobre uma
 * nuvem. Rosto visível, sereno e forte; cabelo de ouro até os ombros; armadura branca gravada a ouro; as mãos no punho da espada, que
 * desce de ponta para baixo e brilha. As asas abrem para os lados e não sobem às zonas do valor e do naipe. O halo fica a ~37% da altura,
 * abaixo do "10"; os raios saem de trás dele. Cantos em azul profundo.
 */
import { blurs, f, group, leaf, motes, star8, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c10';
const HALO: Pt = [150, 150];

/** Uma asa aberta para o lado (`side` = −1 esquerda, 1 direita), as pontas no máximo até y 132. */
function wing(side: number): { feathers: string; coverts: string; hanging: string } {
  const sx = (x: number): number => 150 + side * (x - 150);
  let feathers = '';
  let hanging = '';
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const b: Pt = [176 + t * 76, 184 - t * 32];
    const a = ((84 - t * 46) * Math.PI) / 180;
    const len = 62 + t * 44;
    hanging += leaf([sx(b[0]), b[1]], [sx(b[0] + Math.cos(a) * len), b[1] + Math.sin(a) * len], 8, 0.25 * side);
  }
  let coverts = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    // A base corre do ombro (166, 186) para fora e para cima, até (250, 150).
    const b: Pt = [166 + t * 84, 186 - t * 36];
    const a = ((-40 + t * 80) * Math.PI) / 180;
    const len = 46 + t * 34 - Math.max(0, t - 0.85) * 60;
    const tip: Pt = [b[0] + Math.cos(a) * len, Math.max(134, b[1] + Math.sin(a) * len)];
    feathers += leaf([sx(b[0]), b[1]], [sx(tip[0]), tip[1]], 7, -0.25 * side);
    if (i % 2 === 0) coverts += leaf([sx(b[0] - 2), b[1] + 2], [sx(b[0] + Math.cos(a + 0.3) * len * 0.45), b[1] + Math.sin(a + 0.3) * len * 0.45], 7.5, -0.2 * side);
  }
  return { feathers, coverts, hanging };
}

function draw() {
  const s = sky(P, { cx: 150, cy: 200, r: 250, seed: 10, ten: true, glow: 0.9, tones: ['#fffaf0', WHITE_GOLD, AURORA, '#8a7ac8'] });
  const L = wing(-1);
  const R = wing(1);
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const w = i % 2 ? 0.035 : 0.06;
    return `M${HALO[0]} ${HALO[1]}L${f(HALO[0] + Math.cos(a - w) * 380)} ${f(HALO[1] + Math.sin(a - w) * 380)}L${f(HALO[0] + Math.cos(a + w) * 380)} ${f(HALO[1] + Math.sin(a + w) * 380)}Z`;
  }).join('');

  const defs = `
${blurs(P)}
${s.defs}
<radialGradient id="${P}-raios-m-g" gradientUnits="userSpaceOnUse" cx="${HALO[0]}" cy="${HALO[1]}" r="230"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="${P}-raios-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-raios-m-g)"/></mask>
<linearGradient id="${P}-armadura" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8b0d0"/><stop offset=".35" stop-color="#fffaf4"/><stop offset=".6" stop-color="#ece6f2"/><stop offset="1" stop-color="#8a80b0"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#e8b850"/><stop offset="1" stop-color="#9a6a20"/></linearGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="130" x2="0" y2="270"><stop offset="0" stop-color="#fffdf8"/><stop offset=".6" stop-color="#f0e8f4"/><stop offset="1" stop-color="#a898c8"/></linearGradient>
<linearGradient id="${P}-lamina" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".8" stop-color="${WHITE_GOLD}"/><stop offset="1" stop-color="#fff"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4ca8"/><stop offset=".6" stop-color="#1e2a6e"/><stop offset="1" stop-color="#0e1440"/></linearGradient>
<radialGradient id="${P}-rosto" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#fbe6d4"/><stop offset="1" stop-color="#d8b8a4"/></radialGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="1" stop-color="#c8903a"/></linearGradient>
<radialGradient id="${P}-nuvem" gradientUnits="userSpaceOnUse" cx="140" cy="370" r="140"><stop offset="0" stop-color="#fff6ec"/><stop offset=".5" stop-color="#b8a4d8"/><stop offset="1" stop-color="#1c1c48"/></radialGradient>`;

  // ---- fundo: o céu e os raios divinos saindo de trás do halo
  const fundoLonge =
    s.longe +
    `<g mask="url(#${P}-calmo)"><g mask="url(#${P}-raios-m)"><path d="${rays}" fill="${WHITE_GOLD}" opacity=".29"/></g></g>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="70" fill="#fff" fill-opacity=".35" filter="url(#${P}-b12)"/>`);

  // ---- o arcanjo
  const halo =
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="23" fill="none" stroke="${WHITE_GOLD}" stroke-width="5" stroke-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="23" fill="none" stroke="#fff" stroke-width="1.6"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="20.6" fill="none" stroke="${WHITE_GOLD}" stroke-width=".6"/>`;
  const wings =
    `<path d="${L.hanging}${R.hanging}" fill="url(#${P}-pena)" stroke="#8a7ab8" stroke-opacity=".4" stroke-width=".4"/>` +
    `<path d="${L.feathers}${R.feathers}" fill="url(#${P}-pena)" stroke="#a090c8" stroke-opacity=".35" stroke-width=".4"/>` +
    `<path d="${L.coverts}${R.coverts}" fill="#fffaf2" stroke="#b8a8d8" stroke-opacity=".4" stroke-width=".35"/>`;
  // A armadura: ombreiras, peitoral, cinturão, faldas, grevas, botas.
  const armor =
    // A capa por trás, levada pelo vento para a direita: o forro azul profundo e a orla de ouro.
    `<path d="M114 188Q98 252 90 318Q86 352 98 374Q126 366 150 372Q184 380 222 364Q232 340 222 306Q206 244 186 188Z" fill="url(#${P}-capa)"/>` +
    `<path d="M98 374Q126 366 150 372Q184 380 222 364" fill="none" stroke="url(#${P}-ouro)" stroke-width="2"/>` +
    `<path d="M106 240Q100 300 104 366M200 236Q212 296 214 362M120 220Q116 290 124 368" fill="none" stroke="#0e1640" stroke-width="2.4" stroke-opacity=".5" filter="url(#${P}-b1)"/>` +
    // As botas, sob a sobreveste.
    `<path d="M128 362L148 362L148 380L122 380ZM152 362L174 362L180 380L152 380Z" fill="url(#${P}-ouro)"/>` +
    // A sobreveste longa, branca de orla dourada, abrindo em dobras até as botas.
    `<path d="M130 244L170 244L182 318L192 368Q172 362 160 370Q150 364 140 370Q126 362 108 368L118 318Z" fill="url(#${P}-armadura)"/>` +
    `<path d="M136 250Q130 310 124 364M164 250Q172 310 178 364M144 260Q142 320 140 368M158 260Q160 320 160 368" fill="none" stroke="#9a8cc0" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M108 368Q126 362 140 370Q150 364 160 370Q172 362 192 368" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.4"/>` +
    // O tronco: peitoral com o colar, a cintura.
    `<path d="M126 184Q150 176 174 184L178 232L166 244L134 244L122 232Z" fill="url(#${P}-armadura)"/>` +
    `<path d="M136 190Q150 204 164 190M150 198V240M134 214Q150 222 166 214M136 228Q150 234 164 228" fill="none" stroke="url(#${P}-ouro)" stroke-width="1"/>` +
    `<path d="${star8(150, 206, 7, 2.4)}" fill="url(#${P}-ouro)"/>` +
    // As faldas em lâminas.
    `<path d="M130 244L170 244L176 286L162 290L150 284L138 290L124 286Z" fill="url(#${P}-armadura)"/>` +
    `<path d="M138 244L134 288M150 244V284M162 244L166 288" stroke="#a89ac8" stroke-width=".8"/>` +
    `<rect x="128" y="242.5" width="44" height="3" fill="url(#${P}-ouro)"/>` +
    // As ombreiras.
    `<path d="M108 196Q110 178 128 176Q136 182 134 196Q122 204 108 196Z" fill="url(#${P}-armadura)"/>` +
    `<path d="M192 196Q190 178 172 176Q164 182 166 196Q178 204 192 196Z" fill="url(#${P}-armadura)"/>` +
    `<path d="M110 194Q120 198 132 192M190 194Q180 198 168 192" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    // Os braços descendo até as mãos no punho da espada.
    `<path d="M110 198L112 224L132 236L140 230L124 218L128 200Z" fill="#d8d0e6"/>` +
    `<path d="M190 198L188 224L168 236L160 230L176 218L172 200Z" fill="#d8d0e6"/>`;
  const sword =
    `<path d="M147 244L153 244L152.4 350L150 362L147.6 350Z" fill="url(#${P}-lamina)"/>` +
    `<path d="M150 246V352" stroke="#c8b060" stroke-width=".5"/>` +
    `<path d="M134 240H166L164 244H136Z" fill="url(#${P}-ouro)"/>` +
    `<rect x="147.4" y="222" width="5.2" height="18" rx="1" fill="#6a4a3a"/>` +
    `<circle cx="150" cy="220" r="4" fill="url(#${P}-ouro)"/>` +
    // As mãos fechadas no punho.
    `<ellipse cx="146" cy="232" rx="6" ry="5" fill="#ecd4c0"/><ellipse cx="154" cy="234" rx="6" ry="5" fill="#e4cab6"/>`;
  const face =
    // O cabelo por trás, o pescoço, o rosto, o cabelo por cima.
    `<path d="M132 152Q130 134 150 130Q170 134 168 152Q172 170 166 184Q158 178 150 178Q142 178 134 184Q128 170 132 152Z" fill="url(#${P}-cabelo)"/>` +
    `<path d="M144 166H156V182H144Z" fill="#e8ccb8"/>` +
    `<path d="M139 148Q139 136 150 135Q161 136 161 148Q161 162 150 170Q139 162 139 148Z" fill="url(#${P}-rosto)"/>` +
    `<path d="M139 146Q142 134 150 134Q158 134 161 146Q156 140 150 141Q144 140 139 146Z" fill="url(#${P}-cabelo)"/>` +
    // Sobrancelhas retas, olhos abertos e calmos, nariz reto, boca fechada.
    `<path d="M142.4 147.4H147.2M152.8 147.4H157.6" stroke="#8a6a3a" stroke-width=".9" stroke-linecap="round"/>` +
    `<ellipse cx="144.8" cy="150" rx="1.9" ry="1" fill="#2a3a6a"/><ellipse cx="155.2" cy="150" rx="1.9" ry="1" fill="#2a3a6a"/>` +
    `<path d="M142.8 149.2Q144.8 148.2 146.8 149.2M153.2 149.2Q155.2 148.2 157.2 149.2" fill="none" stroke="#5a3a2a" stroke-width=".5"/>` +
    `<path d="M150 150V157.4L148.8 158.4" fill="none" stroke="#c8a088" stroke-width=".6"/>` +
    `<path d="M147.6 162.2Q150 163 152.4 162.2" fill="none" stroke="#a86a5a" stroke-width=".8" stroke-linecap="round"/>`;
  const corpo = halo + wings + armor + sword;
  const detalhe =
    `<g transform="rotate(-4 150 170)">${face}` +
    `<path d="M155 137Q161 142 161 150Q160 162 150 170Q156 160 156 150Q156 142 155 137Z" fill="#a8786a" fill-opacity=".35"/>` +
    `<path d="M134 152Q132 166 134 180M166 152Q168 166 166 180M141 139Q146 136 152 136.6" fill="none" stroke="#fff4c8" stroke-width=".6" stroke-opacity=".8"/></g>`;
  const luz =
    `<ellipse cx="150" cy="306" rx="20" ry="64" fill="${WHITE_GOLD}" fill-opacity=".32" filter="url(#${P}-b6)"/>` +
    `<path d="M150 246V360" stroke="#fff" stroke-width="7" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="M147 244L153 244L152.4 350L150 362L147.6 350Z" fill="#fff" filter="url(#${P}-b3)" opacity=".77"/>` +
    `<path d="M147 244L153 244L152.4 350L150 362L147.6 350Z" fill="none" stroke="#c8a040" stroke-width=".7"/>` +
    `<path d="${star8(150, 362, 10, 1.4)}" fill="#fff"/>` +
    `<path d="M126 184Q150 176 174 184M108 196Q110 178 128 176M192 196Q190 178 172 176" fill="none" stroke="#fff" stroke-width="1" stroke-opacity=".8" filter="url(#${P}-b05)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="380" rx="40" ry="5" fill="#0b0e26" fill-opacity=".4" filter="url(#${P}-b2)"/>`) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: a nuvem onde ele pisa
  const cloudBits = [
    [96, 392, 22],
    [126, 386, 24],
    [160, 388, 26],
    [194, 396, 22],
    [70, 404, 18],
    [222, 408, 18],
    [140, 404, 28],
  ]
    .map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}"/>`)
    .join('');
  const primeiroPlano = `<g fill="url(#${P}-nuvem)">${cloudBits}</g>`;
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="${WHITE_GOLD}">${motes(10101, 90, 150, 240, 140, 170, 0.3, 1.2)}</g>` +
    `<g fill="${AQUA}" fill-opacity=".7">${motes(10102, 20, 150, 300, 90, 60, 0.3, 0.8)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arcanjo: CardSpec = {
  deck: 'celestial',
  file: '10-arcanjo',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'O arcanjo de pé sobre uma nuvem, de armadura branca gravada a ouro e espada de ponta para baixo acesa; halo e raios divinos atrás dele.',
  draw,
};
