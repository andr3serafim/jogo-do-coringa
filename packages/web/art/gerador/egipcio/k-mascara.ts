/**
 * Egípcio K, a Máscara do Faraó (faixa 3). De frente, sobre o pedestal, sob o feixe: ouro com volume, o toucado listrado de ouro e lápis, a
 * naja e o abutre na testa (olhos de cornalina), a barba trançada e o colar largo de contas. À esquerda, a mesa de oferendas; à direita,
 * o incensário num pé alto, com a fumaça subindo e sumindo antes do canto do naipe.
 */
import { blurs, f, group, motes, rng, between, type CardSpec } from '../lib.ts';
import { CARNELIAN, GOLD, LAPIS, OBSIDIAN, tomb, TURQUOISE } from './tumba.ts';

const P = 'ek';

const NEMES_BACK = 'M150 130C124 130 112 144 110 170L86 232Q92 242 106 240H194Q208 242 214 232L190 170C188 144 176 130 150 130Z';
const LAPPET_L = 'M110 214H131L129 298H105Z';
const LAPPET_R = 'M190 214H169L171 298H195Z';
const FACE = 'M150 151C129 151 123 167 123 187C123 209 136 225 150 228C164 225 177 209 177 187C177 167 171 151 150 151Z';

function draw() {
  const t = tomb(P, { seed: 11, pedestal: { cx: 150, top: 300, half: 58, height: 52 }, beam: { top: [160, 184], bottom: [94, 206], floor: 300 } });
  const r = rng(1101);

  const defs = `
${blurs(P)}
${t.defs}
<pattern id="${P}-listras" patternUnits="userSpaceOnUse" width="300" height="7.6"><rect width="300" height="4.4" fill="${GOLD}"/><rect y="4.4" width="300" height="3.2" fill="${LAPIS}"/></pattern>
<linearGradient id="${P}-volume" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".3" stop-color="#fff" stop-opacity=".18"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
<radialGradient id="${P}-rosto" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fff2c0"/><stop offset=".35" stop-color="#f0c860"/><stop offset=".75" stop-color="#b8862a"/><stop offset="1" stop-color="#5a3c10"/></radialGradient>
<linearGradient id="${P}-barba" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a3a8a"/><stop offset=".4" stop-color="#4a5ab8"/><stop offset="1" stop-color="#101a48"/></linearGradient>
<radialGradient id="${P}-brasa" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd08a"/><stop offset=".5" stop-color="#e86a2a" stop-opacity=".7"/><stop offset="1" stop-color="#e86a2a" stop-opacity="0"/></radialGradient>
<filter id="${P}-fumaca" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="540"><feTurbulence type="fractalNoise" baseFrequency=".03 .08" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="16"/><feGaussianBlur stdDeviation="2.4"/></filter>
<linearGradient id="${P}-fumaca-g" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="250"><stop offset="0" stop-color="#c8c0d8" stop-opacity="0"/><stop offset="1" stop-color="#c8c0d8" stop-opacity=".55"/></linearGradient>`;

  // ---- a mesa de oferendas (esquerda) e o incensário (direita)
  const loaves = [38, 47, 56].map((x, i) => `<path d="M${x - 5} 312Q${x} ${300 - (i % 2) * 3} ${x + 5} 312Z" fill="#c8843a"/>`).join('');
  const lotus = (x: number, y: number, h: number): string =>
    `<path d="M${x} ${y}V${y - h}" stroke="#2a7a5a" stroke-width="1"/>` +
    `<path d="M${x} ${y - h}l-4 -8l2.6 1.4l1.4 -5l1.4 5l2.6 -1.4z" fill="#e8eef8"/><path d="M${x} ${y - h}l-1.4 -9l1.4 1l1.4 -1z" fill="#9ab8e8"/>`;
  const table =
    `<path d="M20 312H76L72 316H24Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M28 316V350M68 316V350" stroke="#3a2a20" stroke-width="3"/>` +
    loaves +
    `<path d="M62 312Q58 298 64 292H70Q76 298 72 312Z" fill="${TURQUOISE}"/><path d="M64 292H70" stroke="${GOLD}" stroke-width="1.6"/>` +
    lotus(28, 312, 18) +
    lotus(33, 312, 26);
  const censer =
    `<path d="M226 258V340M218 340H234" stroke="#2a2030" stroke-width="2.6"/>` +
    `<path d="M214 252Q226 266 238 252Z" fill="url(#${P}-ouro)"/>` +
    `<ellipse cx="226" cy="252" rx="8" ry="3" fill="url(#${P}-brasa)"/>`;
  const smoke = `<path d="M226 250C218 232 236 214 224 196C214 180 232 164 222 146" fill="none" stroke="url(#${P}-fumaca-g)" stroke-width="7" stroke-linecap="round" filter="url(#${P}-fumaca)"/>`;

  const fundo = group(`${P}-fundo-longe`, t.longe) + group(`${P}-fundo-meio`, t.calmed(t.meio + table + censer));

  // ---- a máscara
  // O colar largo: anéis de contas (turquesa, cornalina, lápis, ouro) da garganta aos ombros.
  const ring = (rx: number, ry: number, w: number, color: string, dash?: string): string =>
    `<path d="M${150 - rx} 236A${rx} ${ry} 0 0 0 ${150 + rx} 236" fill="none" stroke="${color}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const collar =
    `<path d="M88 236A62 64 0 0 0 212 236Z" fill="url(#${P}-ouro)"/>` +
    ring(57, 59, 6, TURQUOISE, '2.4 1.2') +
    ring(49, 51, 5, CARNELIAN, '2 1.4') +
    ring(41.5, 43, 5, LAPIS, '2.4 1.2') +
    ring(34, 35, 4, TURQUOISE, '1.6 1.2') +
    ring(60.5, 63, 1.4, '#fff0b8') +
    `<path d="M${150 - 62} 236A62 64 0 0 0 ${150 + 62} 236" fill="none" stroke="#5a3c10" stroke-width="1"/>` +
    // As gotas de ouro da borda.
    Array.from({ length: 15 }, (_, i) => {
      const a = Math.PI * (0.06 + (i / 14) * 0.88);
      return `<path d="M${f(150 + Math.cos(a) * 62)} ${f(236 + Math.sin(a) * 64)}l-2 1.6l2 5l2 -5z" fill="url(#${P}-ouro)"/>`;
    }).join('');
  const nemes =
    `<path d="${NEMES_BACK}" fill="url(#${P}-listras)"/>` +
    `<path d="${NEMES_BACK}" fill="url(#${P}-volume)"/>` +
    `<path d="${NEMES_BACK}" fill="none" stroke="#5a3c10" stroke-width="1"/>`;
  const lappets =
    `<path d="${LAPPET_L}" fill="url(#${P}-listras)"/><path d="${LAPPET_R}" fill="url(#${P}-listras)"/>` +
    `<path d="${LAPPET_L}" fill="url(#${P}-volume)"/><path d="${LAPPET_R}" fill="url(#${P}-volume)"/>` +
    `<path d="M105 298H129V304H105ZM171 298H195V304H171Z" fill="url(#${P}-ouro)"/>` +
    `<path d="${LAPPET_L}${LAPPET_R}" fill="none" stroke="#5a3c10" stroke-width=".8"/>`;
  const beard =
    `<path d="M143 228H157L155 266Q150 270 145 266Z" fill="url(#${P}-barba)"/>` +
    Array.from({ length: 7 }, (_, i) => `<path d="M144 ${232 + i * 5}L150 ${236 + i * 5}L156 ${232 + i * 5}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1"/>`).join('') +
    `<path d="M145 266Q150 272 155 266" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>`;
  const ears =
    `<path d="M126 178Q118 176 118 188Q118 200 128 200Z" fill="url(#${P}-rosto)"/><path d="M174 178Q182 176 182 188Q182 200 172 200Z" fill="url(#${P}-rosto)"/>` +
    `<path d="M123 184Q121 190 125 195M177 184Q179 190 175 195" fill="none" stroke="#7a5418" stroke-width=".8"/>`;
  const corpo = nemes + collar + ears + `<path d="${FACE}" fill="url(#${P}-rosto)"/>` + beard + lappets;

  // O rosto: a faixa da testa, sobrancelhas e olhos de lápis e obsidiana, o nariz, a boca; a naja e o abutre na testa.
  const face =
    `<path d="M124 172Q130 150 150 148Q170 150 176 172L172 174Q166 156 150 155Q134 156 128 174Z" fill="url(#${P}-ouro)"/>` +
    `<path d="M133 177Q140 172 147 176M153 176Q160 172 167 177" fill="none" stroke="${LAPIS}" stroke-width="2.4" stroke-linecap="round"/>` +
    // Os olhos: o contorno de kohl que se alonga para as têmporas.
    `<path d="M134 186Q140 181 147 186Q140 190 134 186Z" fill="#f4efe6"/><path d="M153 186Q160 181 166 186Q160 190 153 186Z" fill="#f4efe6"/>` +
    `<circle cx="141" cy="186" r="2.2" fill="${OBSIDIAN}"/><circle cx="159" cy="186" r="2.2" fill="${OBSIDIAN}"/>` +
    `<circle cx="140.4" cy="185.4" r=".6" fill="#fff"/><circle cx="158.4" cy="185.4" r=".6" fill="#fff"/>` +
    `<path d="M133 186Q140 180 148 186Q140 191 133 186L127 187M152 186Q160 180 167 186Q160 191 152 186M167 186L173 187" fill="none" stroke="${LAPIS}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M151.6 190Q153 198 156 203Q154 206.6 150 205.6Q151.6 198 151.6 190Z" fill="#8a5c1a" fill-opacity=".55"/>` +
    `<path d="M145 203.6Q146.6 206.4 150 205.8Q153.4 206.4 155 203.6" fill="none" stroke="#6a4414" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M148.4 191Q147 198 146.4 202" fill="none" stroke="#fff2c0" stroke-width="1.1" stroke-opacity=".7"/>` +
    `<path d="M140.6 213Q145 210 150 211.4Q155 210 159.4 213Q150 215 140.6 213Z" fill="#a8582a"/><path d="M141.6 213.4Q150 220 158.4 213.4Q150 216 141.6 213.4Z" fill="#8a4420"/>` +
    // O abutre (esquerda) e a naja (direita).
    `<path d="M144 156Q138 152 140 146Q144 143 147 147L147 156Z" fill="url(#${P}-ouro)"/><path d="M140 146l-3 2l3 1z" fill="#3a2a10"/>` +
    `<path d="M151.4 160Q147.6 151 150.4 145Q153 141 155.6 141Q158.4 141 160.4 145Q162.4 151 158.6 160Z" fill="${LAPIS}" stroke="url(#${P}-ouro)" stroke-width="1"/>` +
    `<path d="M152.6 148H158.4M152 152H159M152.4 156H158.4" stroke="${TURQUOISE}" stroke-width="1"/><path d="M155.6 145V159" stroke="${CARNELIAN}" stroke-width=".8"/>` +
    `<path d="M153.4 142Q155.6 136 157.8 142Q155.6 143.6 153.4 142Z" fill="url(#${P}-ouro)"/>` +
    `<circle cx="155.6" cy="140.4" r=".7" fill="${CARNELIAN}"/><circle cx="146.2" cy="147" r=".7" fill="${CARNELIAN}"/>`;
  const luz =
    `<path d="M130 176Q134 156 150 151" fill="none" stroke="#fff6d0" stroke-width="2" stroke-opacity=".7" filter="url(#${P}-b1)"/>` +
    `<ellipse cx="140" cy="198" rx="7" ry="12" fill="#fff6d0" fill-opacity=".22" filter="url(#${P}-b3)"/>` +
    `<path d="M150 131C132 131 118 140 114 160" fill="none" stroke="#fff6d0" stroke-width="1.4" stroke-opacity=".6" filter="url(#${P}-b05)"/>` +
    `<path d="M98 248A60 60 0 0 0 130 290" fill="none" stroke="#fff6d0" stroke-width="1.2" stroke-opacity=".5" filter="url(#${P}-b05)"/>` +
    [
      [138, 156],
      [158, 142],
      [112, 254],
    ]
      .map(([x, y]) => `<path d="M${x} ${y - 5}L${x + 0.8} ${y - 0.8}L${x + 5} ${y}L${x + 0.8} ${y + 0.8}L${x} ${y + 5}L${x - 0.8} ${y + 0.8}L${x - 5} ${y}L${x - 0.8} ${y - 0.8}Z" fill="#fff"/>`)
      .join('');
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="156" cy="300" rx="62" ry="6" fill="#020308" fill-opacity=".6" filter="url(#${P}-b2)"/>`) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-detalhe`, face) +
    group(`${P}-artefato-luz`, luz);

  let dust = '';
  for (let i = 0; i < 40; i++) {
    const y = between(r, 30, 290);
    const x = 172 - (y / 300) * 40 + between(r, -14, 14);
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos = `<g mask="url(#${P}-calmo)">${smoke}<g fill="#fff0c8" fill-opacity=".8">${dust}</g><g fill="#fff0c8">${motes(1102, 16, 150, 220, 70, 80, 0.3, 0.8)}</g></g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const mascara: CardSpec = {
  deck: 'egipcio',
  file: 'k-mascara',
  key: 'K',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A máscara de ouro do faraó, de frente sobre o pedestal da tumba, sob o feixe de luz; mesa de oferendas e incensário aos lados.',
  draw,
};
