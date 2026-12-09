/**
 * Celestial 3, o Beija-flor (faixa 1: aura de pérola). Grande e de perfil, parado no ar com as asas erguidas em V, o bico mergulhado numa
 * flor-trombeta coral que brilha por dentro. A garganta é rubi iridescente, o dorso esmeralda em escamas finas, a cauda aberta em leque.
 * Atrás, o sol nasce baixo no meio da carta e tinge o céu do verde-petróleo ao rosa e ao coral; folhas escuras fecham os cantos.
 * Família de cor: coral, rosa e esmeralda.
 */
import { between, blurs, f, group, inCalmZone, leaf, motes, rimMaskPieces, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c03';
const SUN: Pt = [156, 352];
const MOUTH: Pt = [70, 214];

const HEAD_C: Pt = [136, 180];
const HEAD_R = 17;
const BODY = 'M122 188C122 206 134 226 154 240C172 252 192 258 208 256C212 246 206 232 194 220C180 204 166 186 150 168Z';
const BILL = 'M121 177C104 186 86 198 67 211C66 212 67 214 69 213C88 202 106 194 123 188Z';
const GORGET = 'M121 182C120 196 128 206 142 208C150 202 150 192 144 186C136 182 128 180 121 182Z';

function draw() {
  const r = rng(303);
  const headD = `M${HEAD_C[0] - HEAD_R} ${HEAD_C[1]}a${HEAD_R} ${HEAD_R} 0 1 0 ${HEAD_R * 2} 0a${HEAD_R} ${HEAD_R} 0 1 0 ${-HEAD_R * 2} 0Z`;

  // ---- asas em V: primárias longas a partir do pulso, secundárias curtas perto do ombro
  const wing = (shoulder: Pt, tipDeg: number, len: number): string => {
    let d = '';
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const base: Pt = [shoulder[0] + t * 6, shoulder[1] - t * 10];
      const a = ((tipDeg + 26 - t * 26) * Math.PI) / 180;
      const l = len * (0.55 + t * 0.45);
      d += leaf(base, [base[0] + Math.cos(a) * l, base[1] + Math.sin(a) * l], 5.4, 0.3);
    }
    return d;
  };
  const nearWing = wing([174, 204], -76, 114);
  const farWing = wing([162, 196], -110, 98);
  // Cauda em leque.
  let tail = '';
  for (let i = 0; i < 6; i++) {
    const a = ((40 + i * 11) * Math.PI) / 180;
    tail += leaf([204, 252], [204 + Math.cos(a) * 42, 252 + Math.sin(a) * 42], 5, 0.1);
  }
  // Escamas: fileiras pequenas no dorso e na garganta.
  const scales = (x0: number, x1: number, y0: number, y1: number, s: number): string => {
    let d = '';
    for (let y = y0; y <= y1; y += s * 0.8) {
      for (let x = x0 + (Math.round(y / (s * 0.8)) % 2 ? s * 0.5 : 0); x <= x1; x += s) {
        d += `M${f(x - s * 0.5)} ${f(y)}Q${f(x)} ${f(y + s * 0.9)} ${f(x + s * 0.5)} ${f(y)}`;
      }
    }
    return d;
  };

  // ---- a flor: um sino que abre para cima e para a direita, na direção do bico; a boca acesa, a borda em lóbulos
  const RIM: Pt = [80, 206];
  const ax: Pt = [0.85, -0.53];
  const pr: Pt = [0.53, 0.85];
  const rimAt = (t: number, k = 1): Pt => [RIM[0] + pr[0] * 22 * Math.cos(t) * k + ax[0] * 7 * Math.sin(t) * k, RIM[1] + pr[1] * 22 * Math.cos(t) * k + ax[1] * 7 * Math.sin(t) * k];
  const lobes: string[] = [];
  for (let i = 0; i < 7; i++) {
    const t = (i / 7) * Math.PI * 2;
    const b = rimAt(t, 0.8);
    const e = rimAt(t, 1.45);
    lobes.push(leaf(b, [e[0] + ax[0] * 4, e[1] + ax[1] * 4], 7.5, 0));
  }
  const [r1x, r1y] = rimAt(0);
  const [r2x, r2y] = rimAt(Math.PI);
  const bell = `M58 226C56 214 60 200 ${f(r2x)} ${f(r2y)}L${f(r1x)} ${f(r1y)}C84 230 78 232 74 230Z`;
  const rimD = `M${smooth(Array.from({ length: 16 }, (_, i) => rimAt((i / 16) * Math.PI * 2)), true).slice(1)}`;
  const tube = 'M58 224C52 240 44 258 40 276L50 280C54 262 62 244 74 228Z';
  const stem = smooth([
    [44, 278],
    [40, 310],
    [30, 350],
    [16, 400],
    [8, 440],
  ]);

  const pieces = [BODY, headD, nearWing, tail];
  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#011a16"/><stop offset=".35" stop-color="#063a32"/><stop offset=".58" stop-color="#2a4a4a"/><stop offset=".72" stop-color="#a84a5a"/><stop offset=".84" stop-color="#ff8a6a"/><stop offset="1" stop-color="#3a1220"/></linearGradient>
<radialGradient id="${P}-sol-luz" gradientUnits="userSpaceOnUse" cx="${SUN[0]}" cy="${SUN[1]}" r="220"><stop offset="0" stop-color="#fff4d8"/><stop offset=".12" stop-color="#ffc890" stop-opacity=".85"/><stop offset=".35" stop-color="#ff7a7a" stop-opacity=".4"/><stop offset=".7" stop-color="#ff5a8a" stop-opacity=".1"/><stop offset="1" stop-color="#ff5a8a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-dorso" gradientUnits="userSpaceOnUse" x1="150" y1="160" x2="190" y2="270"><stop offset="0" stop-color="#3af0b0"/><stop offset=".4" stop-color="#10a878"/><stop offset=".8" stop-color="#065a48"/><stop offset="1" stop-color="#033a30"/></linearGradient>
<linearGradient id="${P}-peito" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="268"><stop offset="0" stop-color="#e8f6ec"/><stop offset=".6" stop-color="#b8d8c8"/><stop offset="1" stop-color="#ffb08a"/></linearGradient>
<linearGradient id="${P}-rubi" gradientUnits="userSpaceOnUse" x1="120" y1="182" x2="146" y2="208"><stop offset="0" stop-color="#ff2a6a"/><stop offset=".5" stop-color="#ff7ab0"/><stop offset="1" stop-color="#c0104a"/></linearGradient>
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="80"><stop offset="0" stop-color="#3a6a5a"/><stop offset=".5" stop-color="#9ac8b8"/><stop offset="1" stop-color="#f4fff8"/></linearGradient>
<linearGradient id="${P}-cauda" gradientUnits="userSpaceOnUse" x1="204" y1="252" x2="236" y2="294"><stop offset="0" stop-color="#0a5a48"/><stop offset=".7" stop-color="#1a3a30"/><stop offset="1" stop-color="#f4fff8"/></linearGradient>
<radialGradient id="${P}-flor" gradientUnits="userSpaceOnUse" cx="78" cy="208" r="24"><stop offset="0" stop-color="#fffbe0"/><stop offset=".25" stop-color="#ffd890"/><stop offset=".55" stop-color="#ff7a5a"/><stop offset="1" stop-color="#c8204a"/></radialGradient>
<linearGradient id="${P}-tubo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a6a"/><stop offset="1" stop-color="#8a1a3a"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, -1.2, -2.4)}
<clipPath id="${P}-corpo-c"><path d="${BODY}"/><path d="${headD}"/></clipPath>
<clipPath id="${P}-garganta-c"><path d="${GORGET}"/></clipPath>`;

  // ---- fundo: o céu da aurora, o sol nascendo, bokeh rosado, folhas longe
  let bok = '';
  for (let i = 0; i < 30; i++) {
    const x = between(r, 0, 300);
    const y = between(r, 150, 380);
    if (inCalmZone(x, y)) continue;
    bok += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 3, 11))}" fill="${r() < 0.5 ? '#ffb090' : '#7af0c0'}" fill-opacity="${f(between(r, 0.06, 0.2))}"/>`;
  }
  let farLeaves = '';
  for (let i = 0; i < 7; i++) {
    const x = between(r, 0, 300);
    const base: Pt = [x, 430];
    farLeaves += leaf(base, [x + between(r, -70, 70), between(r, 318, 356)], between(r, 12, 20), between(r, -0.3, 0.3));
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sol-luz)"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="26" fill="#fff8e4"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="34" fill="#ffe0b0" fill-opacity=".6" filter="url(#${P}-b3)"/>`;
  const fundoMeio =
    `<path d="${farLeaves}" fill="#2a1428" fill-opacity=".55" filter="url(#${P}-b2)"/>` +
    `<g mask="url(#${P}-calmo)" filter="url(#${P}-b3)">${bok}</g>` +
    `<rect width="300" height="420" fill="#011410" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o beija-flor e a flor
  const sombra = `<g filter="url(#${P}-b6)"><path d="${BODY}${headD}" fill="#000" fill-opacity=".3" transform="translate(-4 6)"/></g>`;
  const corpo =
    `<path d="${stem}" fill="none" stroke="#0a2a22" stroke-width="3.4"/>` +
    `<path d="${leaf([36, 330], [80, 300], 13, -0.3)}${leaf([26, 366], [-8, 330], 12, 0.3)}" fill="#0a3a2e"/>` +
    `<path d="${tube}" fill="url(#${P}-tubo)"/>` +
    `<path d="${bell}" fill="url(#${P}-tubo)"/>` +
    `<path d="${lobes.join('')}" fill="#ff6a5a" stroke="#8a1a3a" stroke-opacity=".3" stroke-width=".4"/>` +
    `<path d="${rimD}" fill="url(#${P}-flor)"/>` +
    `<g filter="url(#${P}-b05)"><path d="${farWing}" fill="url(#${P}-asa)" fill-opacity=".55"/></g>` +
    `<path d="${tail}" fill="url(#${P}-cauda)" stroke="#022a20" stroke-opacity=".5" stroke-width=".5"/>` +
    `<path d="${BODY}" fill="url(#${P}-dorso)"/>` +
    `<path d="M124 198C130 222 150 240 178 250C192 254 202 256 208 256C196 250 176 238 162 224C150 212 138 204 124 198Z" fill="url(#${P}-peito)"/>` +
    `<path d="${headD}" fill="url(#${P}-dorso)"/>` +
    `<path d="${BILL}" fill="#1a1414"/>` +
    `<path d="${GORGET}" fill="url(#${P}-rubi)"/>` +
    `<path d="${nearWing}" fill="url(#${P}-asa)" fill-opacity=".82" stroke="#e8fff4" stroke-opacity=".5" stroke-width=".4"/>`;
  const detalhe =
    `<g clip-path="url(#${P}-corpo-c)"><path d="${scales(140, 216, 168, 240, 4.6)}" fill="none" stroke="#7affd0" stroke-opacity=".35" stroke-width=".45"/></g>` +
    `<g clip-path="url(#${P}-garganta-c)"><path d="${scales(118, 150, 180, 210, 3.6)}" fill="none" stroke="#ffe0ee" stroke-opacity=".55" stroke-width=".45"/></g>` +
    `<circle cx="130" cy="177" r="3.6" fill="#05100c"/><circle cx="128.8" cy="175.8" r="1.2" fill="#fff"/>` +
    `<circle cx="140" cy="176" r="1.4" fill="#f4fff8"/>` +
    `<path d="M121 179C106 187 88 199 70 210" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".5"/>` +
    `<path d="M60 226C54 240 48 256 44 274" fill="none" stroke="#ffd0a0" stroke-opacity=".5" stroke-width=".8"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="#ffc8a0"/>`).join('')}</g>` +
    `<circle cx="${MOUTH[0]}" cy="${MOUTH[1]}" r="12" fill="#fff4c8" fill-opacity=".85" filter="url(#${P}-b3)"/>` +
    `<path d="${nearWing}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.2" filter="url(#${P}-b1)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: folhas grandes e escuras nos cantos de baixo
  const primeiroPlano =
    `<path d="${leaf([300, 430], [196, 330], 34, 0.2)}${leaf([310, 400], [240, 300], 22, -0.2)}${leaf([-10, 440], [70, 370], 26, -0.2)}" fill="#020e0c"/>` +
    `<path d="M300 430L196 330M310 400L240 300M-10 440L70 370" fill="none" stroke="#1a4a3a" stroke-opacity=".5" stroke-width=".7"/>`;

  // ---- efeitos: pólen dourado em volta da flor, poeira de luz
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#fff0c0" filter="url(#${P}-b05)">${motes(3031, 26, MOUTH[0] + 10, MOUTH[1] - 10, 30, 30, 0.4, 1.2)}</g>` +
    `<g fill="#ffe0d0">${motes(3032, 34, 150, 260, 130, 110, 0.3, 0.9)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const beijaFlor: CardSpec = {
  deck: 'celestial',
  file: '03-beija-flor',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'Um beija-flor de perfil, asas erguidas em V, bebendo de uma flor-trombeta coral acesa, diante do sol nascendo num céu verde, rosa e coral.',
  draw,
};
