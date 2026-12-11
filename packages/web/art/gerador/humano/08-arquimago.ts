/**
 * Humano 8, o Arquimago (faixa 4). De frente, no alto da torre-biblioteca: o velho de barba branca até a cintura, o capuz fundo com o aro
 * de prata, a túnica violeta bordada de estrelas e luas de prata. A mão direita segura o cajado com o cristal aceso; a esquerda, aberta e
 * erguida, sustenta um selo arcano que gira no ar. À frente dele, o grimório aberto flutua, e a luz das páginas sobe pela barba. Atrás,
 * as estantes curvas da torre e a janela alta com a noite; no chão, o círculo arcano aceso. Família de cor: violeta, ciano e prata.
 */
import { between, blurs, f, group, motes, piecesFill, rimMaskPieces, rng, type CardSpec } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh, calmShade, glints, grain, silhouette, strands } from './comum.ts';

const P = 'h08';

const ROBE = 'M114 198Q84 220 74 290Q64 360 58 424H242Q236 360 226 290Q216 220 186 198Z';
const HOOD = 'M118 156Q114 112 150 104Q186 112 182 156Q190 186 196 212Q150 224 104 212Q110 186 118 156Z';
const FACE = 'M136 146Q136 128 150 126Q164 128 164 146Q165 160 158 168Q150 172 142 168Q135 160 136 146Z';
const BEARD = 'M132 154Q126 192 134 232Q142 272 150 304Q158 272 166 232Q174 192 168 154Q162 172 150 174Q138 172 132 154Z';
const SLEEVE_L = 'M114 204Q88 222 78 256L94 272Q106 254 124 238Z';
const SLEEVE_R = 'M186 204Q212 214 226 242L208 254Q198 238 178 232Z';
const HAND_L = 'M80 254Q84 246 94 248Q100 254 98 266Q94 274 84 272Q78 266 80 254Z';
const HAND_R = 'M204 246Q208 238 220 240Q230 244 228 252Q222 258 210 256Q204 254 204 246Z';

const PIECES = [ROBE, HOOD, BEARD, SLEEVE_L, SLEEVE_R, HAND_L, HAND_R];
const SIGIL = [216, 204, 24] as const;
const CRYSTAL = [86, 148] as const;
const BOOK = [150, 322] as const;

/** Um selo arcano: anéis, um polígono estrelado e marcas geométricas (nada escrito), centrado em `x, y` com raio `r`. */
function sigil(x: number, y: number, r: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const b = ((i + 2) / n) * Math.PI * 2 - Math.PI / 2;
    d += `M${f(x + Math.cos(a) * r * 0.8)} ${f(y + Math.sin(a) * r * 0.8)}L${f(x + Math.cos(b) * r * 0.8)} ${f(y + Math.sin(b) * r * 0.8)}`;
  }
  let ticks = '';
  for (let i = 0; i < n * 3; i++) {
    const a = (i / (n * 3)) * Math.PI * 2;
    const l = i % 3 === 0 ? 0.12 : 0.06;
    ticks += `M${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}L${f(x + Math.cos(a) * r * (1 - l))} ${f(y + Math.sin(a) * r * (1 - l))}`;
  }
  let dots = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    dots += `<circle cx="${f(x + Math.cos(a) * r * 0.9)}" cy="${f(y + Math.sin(a) * r * 0.9)}" r="${f(r * 0.05)}"/>`;
  }
  return (
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none"/><circle cx="${x}" cy="${y}" r="${f(r * 0.8)}" fill="none"/>` +
    `<circle cx="${x}" cy="${y}" r="${f(r * 0.32)}" fill="none"/>` +
    `<path d="${d}${ticks}" fill="none"/>` +
    `<g stroke="none">${dots}</g>`
  );
}

function draw() {
  const r = rng(808);

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
${rimMaskPieces(`${P}-recorte`, PIECES, 0, 2.6)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-pano-tex`, 0.1, 0.8, 81, 1.2)}
${grain(`${P}-madeira-tex`, 0.04, 0.6, 82, 1.3)}
<linearGradient id="${P}-torre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06040e"/><stop offset=".5" stop-color="#140c24"/><stop offset="1" stop-color="#05030a"/></linearGradient>
<radialGradient id="${P}-arcano" gradientUnits="userSpaceOnUse" cx="150" cy="300" r="220"><stop offset="0" stop-color="#6ae8ff" stop-opacity=".45"/><stop offset=".4" stop-color="#4a6aff" stop-opacity=".16"/><stop offset="1" stop-color="#4a6aff" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-tunica" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a3aa0"/><stop offset=".45" stop-color="#2a1450"/><stop offset="1" stop-color="#0a0418"/></linearGradient>
<linearGradient id="${P}-capuz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2a88"/><stop offset=".6" stop-color="#1e0e3a"/><stop offset="1" stop-color="#0a0418"/></linearGradient>
<linearGradient id="${P}-barba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#d8dcec"/><stop offset="1" stop-color="#8a90b0"/></linearGradient>
<linearGradient id="${P}-pele" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e8c8b8"/><stop offset=".6" stop-color="#b08878"/><stop offset="1" stop-color="#5a4038"/></linearGradient>
<linearGradient id="${P}-cajado" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a0e06"/><stop offset=".5" stop-color="#7a5434"/><stop offset="1" stop-color="#1a0e06"/></linearGradient>
<radialGradient id="${P}-cristal" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#a8f4ff"/><stop offset=".8" stop-color="#2a8ac8"/><stop offset="1" stop-color="#0a2a5a"/></radialGradient>
<linearGradient id="${P}-prata" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#a8aec8"/><stop offset="1" stop-color="#3a3e5a"/></linearGradient>
<linearGradient id="${P}-pagina" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8b898"/><stop offset=".5" stop-color="#fff8e8"/><stop offset="1" stop-color="#c8b898"/></linearGradient>
<radialGradient id="${P}-livro-luz" gradientUnits="userSpaceOnUse" cx="${BOOK[0]}" cy="${BOOK[1] - 6}" r="120"><stop offset="0" stop-color="#c8f8ff" stop-opacity=".8"/><stop offset=".3" stop-color="#6ae8ff" stop-opacity=".3"/><stop offset="1" stop-color="#6ae8ff" stop-opacity="0"/></radialGradient>
<clipPath id="${P}-rosto-clip"><path d="${FACE}"/></clipPath>
<clipPath id="${P}-tunica-clip"><path d="${ROBE}"/></clipPath>`;

  // ---- fundo: a torre-biblioteca, a janela alta e o círculo arcano no chão
  const spineColors = ['#4a1a1a', '#1a2a4a', '#2a3a1a', '#4a3a1a', '#3a1a4a', '#1a1a1a'];
  let shelves = '';
  for (const [x0, x1] of [
    [0, 92],
    [208, 300],
  ] as const) {
    for (let y = 130; y < 380; y += 36) {
      shelves += `<path d="M${x0} ${y + 30}H${x1}" stroke="#2a1a10" stroke-width="3"/>`;
      let x = x0 + 2;
      while (x < x1 - 4) {
        const w = between(r, 3, 6.4);
        const hgt = between(r, 20, 28);
        const c = spineColors[Math.floor(r() * spineColors.length)]!;
        shelves += `<rect x="${f(x)}" y="${f(y + 30 - hgt)}" width="${f(w)}" height="${f(hgt)}" fill="${c}"/>`;
        if (r() < 0.4) shelves += `<path d="M${f(x)} ${f(y + 30 - hgt + 4)}h${f(w)}" stroke="#c8a050" stroke-width=".5" stroke-opacity=".6"/>`;
        x += w + 0.6;
      }
    }
  }
  const windowD = 'M118 300V140Q118 92 150 74Q182 92 182 140V300Z';
  let stars = '';
  for (let i = 0; i < 26; i++) stars += `<circle cx="${f(between(r, 120, 180))}" cy="${f(between(r, 80, 296))}" r="${f(between(r, 0.3, 0.9))}"/>`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-torre)"/>` +
    `<path d="${windowD}" fill="#0a1030"/><g fill="#e8ecff">${stars}</g>` +
    `<path d="${windowD}" fill="none" stroke="#2a2040" stroke-width="6"/><path d="M150 76V300M118 180H182" stroke="#2a2040" stroke-width="2.4"/>` +
    shelves +
    `<rect width="300" height="420" fill="url(#${P}-arcano)"/>`;
  // O círculo arcano no chão, em perspectiva.
  const floorSigil = (stroke: string, w: number): string => `<g transform="translate(150 394) scale(1 .2) translate(-150 -394)" stroke="${stroke}" stroke-width="${w}">${sigil(150, 394, 130, 8)}</g>`;
  const fundoMeio =
    `<path d="M-10 370H310V430H-10Z" fill="#0c0818"/>` +
    `<g filter="url(#${P}-b2)" fill="#6ae8ff" stroke-opacity=".5">${floorSigil("#6ae8ff", 2.4)}</g>` +
    `<g fill="#c8f8ff" stroke-opacity=".9">${floorSigil("#c8f8ff", 0.8)}</g>` +
    `<rect width="300" height="420" fill="#05030a" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o arquimago
  const sombra = `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".45">${piecesFill(PIECES, '#000')}</g>`;
  // Os bordados de prata: estrelas e luas pela túnica, a barra larga embaixo.
  let embroidery = '';
  for (let i = 0; i < 26; i++) {
    const x = between(r, 70, 230);
    const y = between(r, 230, 410);
    if (r() < 0.6) embroidery += `M${f(x)} ${f(y - 2.6)}L${f(x + 0.7)} ${f(y - 0.7)}L${f(x + 2.6)} ${f(y)}L${f(x + 0.7)} ${f(y + 0.7)}L${f(x)} ${f(y + 2.6)}L${f(x - 0.7)} ${f(y + 0.7)}L${f(x - 2.6)} ${f(y)}L${f(x - 0.7)} ${f(y - 0.7)}Z`;
    else embroidery += `M${f(x)} ${f(y - 3)}A3 3 0 1 0 ${f(x)} ${f(y + 3)}A2.2 2.2 0 1 1 ${f(x)} ${f(y - 3)}Z`;
  }
  const tunica =
    `<path d="${ROBE}" fill="url(#${P}-tunica)"/>` +
    `<path d="${ROBE}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".25"/>` +
    `<g clip-path="url(#${P}-tunica-clip)">` +
    `<path d="M96 260Q88 340 84 424M120 280Q116 350 116 424M180 280Q184 350 184 424M204 260Q212 340 216 424" fill="none" stroke="#000" stroke-width="6" stroke-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<path d="M108 270Q102 340 100 424M192 270Q198 340 200 424" fill="none" stroke="#a88aff" stroke-width="4" stroke-opacity=".16" filter="url(#${P}-b2)"/>` +
    `<path d="${embroidery}" fill="#d8dcf0" fill-opacity=".75"/>` +
    `<path d="M50 396Q150 410 250 396V430H50Z" fill="#14082a"/><path d="M50 396Q150 410 250 396M50 404Q150 418 250 404" fill="none" stroke="#c8ccdc" stroke-width="1"/>` +
    `<rect width="300" height="420" fill="url(#${P}-livro-luz)" opacity=".6"/>` +
    `</g>` +
    // O cinto de corda com o pingente.
    `<path d="M108 280Q150 292 192 280" fill="none" stroke="#c8a050" stroke-width="2.4"/>`;
  const mangas =
    `<path d="${SLEEVE_L}" fill="url(#${P}-tunica)"/><path d="${SLEEVE_R}" fill="url(#${P}-tunica)"/>` +
    `<path d="M78 256L94 272M226 242L208 254" stroke="#c8ccdc" stroke-width="1.6"/>`;
  // O cajado com o cristal e o selo da mão.
  const cajado =
    `<path d="M${CRYSTAL[0] - 3} ${CRYSTAL[1] + 14}L${CRYSTAL[0] + 8} 424H${CRYSTAL[0] + 15}L${CRYSTAL[0] + 4} ${CRYSTAL[1] + 14}Z" fill="url(#${P}-cajado)"/>` +
    `<path d="M${CRYSTAL[0] - 12} ${CRYSTAL[1] + 14}Q${CRYSTAL[0] - 18} ${CRYSTAL[1] - 6} ${CRYSTAL[0] - 6} ${CRYSTAL[1] - 18}M${CRYSTAL[0] + 12} ${CRYSTAL[1] + 14}Q${CRYSTAL[0] + 18} ${CRYSTAL[1] - 6} ${CRYSTAL[0] + 6} ${CRYSTAL[1] - 18}M${CRYSTAL[0] - 12} ${CRYSTAL[1] + 14}H${CRYSTAL[0] + 12}" fill="none" stroke="#5a3a1a" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="${CRYSTAL[0]}" cy="${CRYSTAL[1]}" r="22" fill="#6ae8ff" fill-opacity=".35" filter="url(#${P}-b6)"/>` +
    `<path d="M${CRYSTAL[0]} ${CRYSTAL[1] - 14}L${CRYSTAL[0] + 7} ${CRYSTAL[1]}L${CRYSTAL[0]} ${CRYSTAL[1] + 12}L${CRYSTAL[0] - 7} ${CRYSTAL[1]}Z" fill="url(#${P}-cristal)" stroke="#e8fcff" stroke-width=".6"/>` +
    `<path d="M${CRYSTAL[0]} ${CRYSTAL[1] - 14}V${CRYSTAL[1] + 12}M${CRYSTAL[0] - 7} ${CRYSTAL[1]}H${CRYSTAL[0] + 7}" stroke="#ffffff" stroke-width=".5" stroke-opacity=".7"/>`;
  const selo =
    `<g fill="#6ae8ff" stroke="#6ae8ff" stroke-width="2.6" filter="url(#${P}-b2)" opacity=".7">${sigil(SIGIL[0], SIGIL[1], SIGIL[2], 7)}</g>` +
    `<g fill="#e8fcff" stroke="#e8fcff" stroke-width=".7">${sigil(SIGIL[0], SIGIL[1], SIGIL[2], 7)}</g>` +
    `<path d="M${SIGIL[0] - 8} 240Q${SIGIL[0]} 222 ${SIGIL[0]} ${SIGIL[1] + 8}Q${SIGIL[0] + 4} 222 ${SIGIL[0] + 10} 240" fill="none" stroke="#c8f8ff" stroke-width="1" stroke-opacity=".6" filter="url(#${P}-b1)"/>`;
  const maos =
    `<path d="${HAND_L}" fill="url(#${P}-pele)"/>` +
    `<path d="M82 256L96 254M81 262L97 260M83 268L95 266" stroke="#5a3a30" stroke-width=".8"/>` +
    `<path d="${HAND_R}" fill="url(#${P}-pele)"/>` +
    `<path d="M210 242L208 236M215 240L214 233M220 240L220 233M225 243L227 237" stroke="#e8c8b8" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M208 250Q216 252 224 248" fill="none" stroke="#5a3a30" stroke-width=".7"/>`;
  // O grimório aberto flutuando, com as linhas de marcas acesas (nada escrito) e a luz subindo.
  const [bx, by] = BOOK;
  let lines = '';
  for (let i = 0; i < 6; i++) {
    lines += `M${bx - 30} ${by - 10 + i * 4}h${f(between(r, 14, 24))}M${bx + 6} ${by - 10 + i * 4}h${f(between(r, 14, 24))}`;
  }
  const livro =
    `<ellipse cx="${bx}" cy="${by + 30}" rx="30" ry="4" fill="#6ae8ff" fill-opacity=".25" filter="url(#${P}-b3)"/>` +
    `<path d="M${bx - 38} ${by - 16}Q${bx - 18} ${by - 22} ${bx} ${by - 14}Q${bx + 18} ${by - 22} ${bx + 38} ${by - 16}L${bx + 40} ${by + 16}Q${bx + 18} ${by + 10} ${bx} ${by + 18}Q${bx - 18} ${by + 10} ${bx - 40} ${by + 16}Z" fill="#3a1a10"/>` +
    `<path d="M${bx - 35} ${by - 15}Q${bx - 18} ${by - 20} ${bx} ${by - 13}V${by + 14}Q${bx - 18} ${by + 8} ${bx - 37} ${by + 13}Z" fill="url(#${P}-pagina)"/>` +
    `<path d="M${bx + 35} ${by - 15}Q${bx + 18} ${by - 20} ${bx} ${by - 13}V${by + 14}Q${bx + 18} ${by + 8} ${bx + 37} ${by + 13}Z" fill="url(#${P}-pagina)"/>` +
    `<path d="${lines}" stroke="#2a8ac8" stroke-width="1.1"/>` +
    `<circle cx="${bx - 18}" cy="${by + 2}" r="5" fill="none" stroke="#2a8ac8" stroke-width=".8"/><circle cx="${bx + 18}" cy="${by + 2}" r="5" fill="none" stroke="#2a8ac8" stroke-width=".8"/>`;
  // A cabeça: o capuz com o aro de prata, o rosto velho, as sobrancelhas brancas, a barba longa com fios.
  const cabeca =
    `<path d="${HOOD}" fill="url(#${P}-capuz)"/>` +
    `<path d="${HOOD}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".2"/>` +
    `<path d="${FACE}" fill="url(#${P}-pele)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)"><rect x="130" y="124" width="40" height="16" fill="#0a0418" fill-opacity=".55" filter="url(#${P}-b2)"/>` +
    `<path d="M138 140Q142 138 146 140M154 140Q158 138 162 140M138 147L135 148M138 149.4L135.4 151M162 147L165 148M162 149.4L164.6 151" fill="none" stroke="#5a3a30" stroke-width=".5" stroke-opacity=".6"/></g>` +
    `<path d="M136 138Q141 133 148 137M164 138Q159 133 152 137" fill="none" stroke="#f0f2ff" stroke-width="2.4" stroke-linecap="round"/>` +
    `<ellipse cx="143" cy="142" rx="1.6" ry=".9" fill="#c8f8ff"/><ellipse cx="157" cy="142" rx="1.6" ry=".9" fill="#c8f8ff"/>` +
    `<path d="M150 141L148 154Q150 156 152 154" fill="none" stroke="#7a5040" stroke-width=".8"/>` +
    `<path d="${BEARD}" fill="url(#${P}-barba)"/>` +
    `<path d="${strands(8081, 22, [134, 160], [166, 160], 0, 120, 4)}" fill="none" stroke="#8a90b0" stroke-width=".6" stroke-opacity=".7"/>` +
    `<path d="M136 160Q150 154 164 160Q158 166 150 164Q142 166 136 160Z" fill="#f4f6ff"/>` +
    `<path d="M140 162Q150 166 160 162" fill="none" stroke="#8a90b0" stroke-width=".6"/>` +
    `<path d="M126 128Q150 118 174 128" fill="none" stroke="url(#${P}-prata)" stroke-width="2"/><path d="M147 122l3 -4l3 4l-3 4Z" fill="#6ae8ff" stroke="#e8fcff" stroke-width=".4"/>`;

  const corpo = tunica + mangas + cajado + cabeca + maos + selo;
  const luz =
    `<g mask="url(#${P}-recorte)">${piecesFill(PIECES, '#c8e8ff')}</g>` +
    `<rect width="300" height="420" fill="url(#${P}-livro-luz)" mask="url(#${P}-silhueta)" opacity=".4"/>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo + livro) + group(`${P}-criatura-luz`, luz);

  // ---- efeitos: runas (marcas geométricas) e fagulhas arcanas subindo
  let runes = '';
  for (let i = 0; i < 14; i++) {
    const x = between(r, 40, 260);
    const y = between(r, 150, 380);
    const s = between(r, 2.4, 4);
    runes += r() < 0.5 ? `M${f(x - s)} ${f(y)}L${f(x)} ${f(y - s)}L${f(x + s)} ${f(y)}L${f(x)} ${f(y + s)}Z` : `M${f(x)} ${f(y - s)}V${f(y + s)}M${f(x - s)} ${f(y - s * 0.4)}L${f(x + s)} ${f(y + s * 0.4)}`;
  }
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    `<g filter="url(#${P}-b3)">${bokeh(8082, 20, 30, 140, 270, 380, ['#6ae8ff', '#a88aff'], 2, 8, 0.3)}</g>` +
    `<path d="${runes}" fill="none" stroke="#c8f8ff" stroke-width=".7" stroke-opacity=".7"/>` +
    `<g fill="#c8f8ff">${motes(8083, 70, 150, 290, 120, 110, 0.3, 1)}</g>` +
    `<path d="${glints(8084, 8, 150, 250, 90, 90, 1.6, 3.4)}" fill="#fff"/>` +
    `</g>` +
    calmShade(`${P}-calmo`, '#05030a', 0.5);

  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const arquimago: CardSpec = {
  deck: 'humano',
  file: '08-arquimago',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Um arquimago de barba branca e túnica violeta bordada, com o cajado de cristal, um selo arcano na mão e o grimório flutuando.',
  draw,
};
