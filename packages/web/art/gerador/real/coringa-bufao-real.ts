/**
 * Corte Real, o Coringa: o Bufão Real (faixa 3, coroa no topo da moldura). É o Coringa do jogo (`src/ui/cards/Coringa.tsx`: o chapéu de
 * três pontas com guizos, o rosto redondo de olhos fechados e sorriso torto, as bochechas coradas, a gola em zigue-zague), só a cabeça,
 * como no ícone, vestida de realeza: o chapéu de veludo carmim e negro bordado a ouro, guizos de ouro gravado, um diadema de ouro, pérolas
 * e rubis, o rosto de porcelana e a gola de ouro com rubis. Embaixo, três pingentes de rubi e a coroa de louros; atrás, o escuro com um
 * damasco de ouro apagado e um foco quente. Sem marcas nos cantos: o Coringa não tem valor nem naipe, só a coroa no topo.
 */
import { between, blurs, f, group, motes, rng, star8, type CardSpec } from '../lib.ts';
import { bokeh, glints, grain } from '../humano/comum.ts';
import { fleur } from './salao.ts';

const P = 'rw';

// Os traçados do Coringa do jogo, no viewBox 64 × 64 dele (cópia de `src/ui/cards/Coringa.tsx`, que o Node puro não importa).
const HAT = 'M14 31C10 23 6 17 4 10c8 2 14 6 18 12 2-8 6-14 10-18 4 4 8 10 10 18 4-6 10-10 18-12-2 7-6 13-10 21z';
const STRIPES = 'M10 16c4 2 7 5 9 9M32 10v14M54 16c-4 2-7 5-9 9';
const FACE_LINES = 'M26 37.5l3-2M35 35.5l3 2M25.5 43c3.5 5.5 9.5 5.5 13 0';
const COLLAR = 'M16 54l6-6 5 6 5-6 5 6 5-6 6 6-2 9H18z';
const BELLS = [
  [4, 10],
  [32, 4],
  [60, 10],
] as const;
/** O lóbulo do meio do chapéu (o arlequim: os dos lados carmim, o do meio negro). */
const HAT_MID = 'M22 22c2-8 6-14 10-18 4 4 8 10 10 18l-2 9H24z';

/** Do Coringa (64 × 64) para a carta: o centro x 32 vai para 150, e tudo cresce 4,1 vezes a partir de y 50. */
const K = 4.1;
const X = (x: number): number => 150 + (x - 32) * K;
const Y = (y: number): number => 50 + y * K;
const TO_CARD = `translate(150 50) scale(${K}) translate(-32 0)`;

/** Uma folha de louro de `base` na direção `deg` (graus, 0 = para cima). */
function laurelLeaf(base: readonly [number, number], deg: number, len: number, w: number): string {
  const a = (deg * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const nx = -uy;
  const ny = ux;
  const p = (t: number, o: number): string => `${f(base[0] + ux * len * t + nx * o)} ${f(base[1] + uy * len * t + ny * o)}`;
  return `M${p(0, 0)}C${p(0.3, w)} ${p(0.75, w * 0.9)} ${p(1, 0)}C${p(0.75, -w * 0.9)} ${p(0.3, -w)} ${p(0, 0)}Z`;
}

function draw() {
  const r = rng(7070);
  const cx = X(32);
  const cy = Y(40);
  const fr = 12 * K;

  const defs = `
${blurs(P)}
${grain(`${P}-veludo`, 0.85, 0.85, 77, 1.1)}
${grain(`${P}-veludo-luz`, 0.6, 0.06, 78, 1.4, [1, 0.8, 0.8])}
${grain(`${P}-porcelana-tex`, 0.5, 0.5, 79, 0.5, [0.45, 0.32, 0.2])}
${grain(`${P}-ouro-tex`, 1.4, 0.2, 80, 1.1, [0.3, 0.16, 0.02])}
<radialGradient id="${P}-fundo" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="300"><stop offset="0" stop-color="#2a0e14"/><stop offset=".45" stop-color="#12050a"/><stop offset="1" stop-color="#040103"/></radialGradient>
<radialGradient id="${P}-foco" gradientUnits="userSpaceOnUse" cx="150" cy="196" r="170"><stop offset="0" stop-color="#ffd890" stop-opacity=".55"/><stop offset=".3" stop-color="#b86a24" stop-opacity=".3"/><stop offset=".65" stop-color="#4a1010" stop-opacity=".12"/><stop offset="1" stop-color="#4a1010" stop-opacity="0"/></radialGradient>
<pattern id="${P}-damasco" patternUnits="userSpaceOnUse" width="50" height="60"><path d="${fleur(25, 26, 1.1)}${fleur(0, 56, 0.7)}${fleur(50, 56, 0.7)}${fleur(0, -4, 0.7)}${fleur(50, -4, 0.7)}" fill="#e0b050"/></pattern>
<radialGradient id="${P}-damasco-m" gradientUnits="userSpaceOnUse" cx="150" cy="210" r="210"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".7" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="${P}-damasco-mk" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-damasco-m)"/></mask>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".28" stop-color="#f2c454"/><stop offset=".62" stop-color="#9a6614"/><stop offset="1" stop-color="#3a2206"/></linearGradient>
<linearGradient id="${P}-ouro-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".5" stop-color="#d8a034"/><stop offset="1" stop-color="#6a4208"/></linearGradient>
<linearGradient id="${P}-carmim-e" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3a040a"/><stop offset=".35" stop-color="#8a0e1e"/><stop offset=".7" stop-color="#d02a3c"/><stop offset="1" stop-color="#ff6a78"/></linearGradient>
<linearGradient id="${P}-carmim-d" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3a040a"/><stop offset=".35" stop-color="#8a0e1e"/><stop offset=".7" stop-color="#c02236"/><stop offset="1" stop-color="#f05a6a"/></linearGradient>
<linearGradient id="${P}-negro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#08060a"/><stop offset=".35" stop-color="#3a3044"/><stop offset=".5" stop-color="#5a4a66"/><stop offset=".65" stop-color="#2a2232"/><stop offset="1" stop-color="#050406"/></linearGradient>
<radialGradient id="${P}-porcelana" gradientUnits="userSpaceOnUse" cx="${f(cx - 14)}" cy="${f(cy - 18)}" r="${f(fr * 1.5)}"><stop offset="0" stop-color="#fffdf6"/><stop offset=".45" stop-color="#f4e8d2"/><stop offset=".8" stop-color="#cdb898"/><stop offset="1" stop-color="#8a7254"/></radialGradient>
<radialGradient id="${P}-rubor" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e83a50" stop-opacity=".55"/><stop offset="1" stop-color="#e83a50" stop-opacity="0"/></radialGradient>
<radialGradient id="${P}-guizo" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".16" stop-color="#fff0b0"/><stop offset=".5" stop-color="#e0a432"/><stop offset=".85" stop-color="#7a4a0c"/><stop offset="1" stop-color="#3a2206"/></radialGradient>
<radialGradient id="${P}-rubi" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".16" stop-color="#ff8090"/><stop offset=".5" stop-color="#d0102a"/><stop offset="1" stop-color="#3a0208"/></radialGradient>
<radialGradient id="${P}-perola" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#ecdfd0"/><stop offset="1" stop-color="#8a7a6a"/></radialGradient>
<clipPath id="${P}-chapeu-clip"><path d="${HAT}" transform="${TO_CARD}"/></clipPath>
<clipPath id="${P}-rosto-clip"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(fr)}"/></clipPath>`;

  // ---- fundo: o escuro, o damasco de ouro apagado, o foco quente e o bokeh
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-fundo)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-damasco)" opacity=".07" mask="url(#${P}-damasco-mk)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-foco)"/>`;
  const fundoMeio =
    `<g filter="url(#${P}-b3)">${bokeh(7071, 40, 10, 40, 290, 410, ['#ffd870', '#ff9a5a', '#fff0c0'], 3, 12, 0.2)}</g>` +
    // Um aro fino de ouro, muito apagado, atrás da cabeça: o selo da corte.
    `<circle cx="150" cy="${f(cy - 20)}" r="128" fill="none" stroke="#e0b050" stroke-width=".8" stroke-opacity=".22"/>` +
    `<circle cx="150" cy="${f(cy - 20)}" r="134" fill="none" stroke="#e0b050" stroke-width=".5" stroke-opacity=".14" stroke-dasharray="1 5"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a cabeça do Bufão
  const sombra =
    `<g filter="url(#${P}-b6)" fill="#000" fill-opacity=".7"><g transform="translate(5 8) ${TO_CARD}"><path d="${HAT}"/><circle cx="32" cy="40" r="12"/><path d="${COLLAR}"/></g></g>` +
    // A contraluz de ouro em volta (o foco atrás).
    `<g filter="url(#${P}-b6)" fill="none" stroke="#ffcf70" stroke-width="2" stroke-opacity=".55"><g transform="${TO_CARD}"><path d="${HAT}"/><circle cx="32" cy="40" r="12"/></g></g>`;

  // O chapéu: veludo carmim (lóbulos dos lados) e negro (o do meio), com textura, dobras de luz e o bordado de ouro.
  const swirl = (x: number, y: number, s: number, dir: number): string =>
    `<path d="M0 0c1.6-.6 2.6-2 2-3.4-.5-1.1-1.9-1.2-2.4-.3-.4.7.1 1.4.8 1.2" transform="translate(${x} ${y}) scale(${f(s * dir)} ${f(s)})"/>`;
  let pearlsBand = '';
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = 14.6 + (49.4 - 14.6) * t;
    pearlsBand += `<circle cx="${f(x)}" cy="${f(30.2 - Math.sin(t * Math.PI) * 0.6)}" r=".42" fill="url(#${P}-perola)"/>`;
  }
  const embroidery =
    `<g fill="none" stroke="url(#${P}-ouro-v)" stroke-width=".32" stroke-linecap="round">` +
    swirl(12, 22, 1, 1) +
    swirl(15.5, 26, 0.8, -1) +
    swirl(52, 22, 1, -1) +
    swirl(48.5, 26, 0.8, 1) +
    swirl(29.6, 18, 0.8, 1) +
    swirl(34.4, 18, 0.8, -1) +
    `</g>` +
    `<path d="${STRIPES}" fill="none" stroke="url(#${P}-ouro-v)" stroke-width=".75" stroke-linecap="round"/>` +
    `<path d="${STRIPES}" fill="none" stroke="#fff4c8" stroke-width=".22" stroke-linecap="round" transform="translate(-.2 -.2)"/>` +
    `<path d="${star8(9.2, 14.2, 1.3, 0.3, 4)}${star8(54.8, 14.2, 1.3, 0.3, 4)}${star8(32, 13.2, 1.3, 0.3, 4)}${star8(17.6, 19.2, 0.9, 0.22, 4)}${star8(46.4, 19.2, 0.9, 0.22, 4)}" fill="#ffe08a"/>`;
  const chapeu =
    `<g transform="${TO_CARD}">` +
    `<path d="M14 31C10 23 6 17 4 10c8 2 14 6 18 12l2 9z" fill="url(#${P}-carmim-e)"/>` +
    `<path d="M50 31c4-8 8-14 10-21-8 2-14 6-18 12l-2 9z" fill="url(#${P}-carmim-d)"/>` +
    `<path d="${HAT_MID}" fill="url(#${P}-negro)"/>` +
    `</g>` +
    `<g clip-path="url(#${P}-chapeu-clip)">` +
    `<rect x="0" y="0" width="300" height="260" fill="#fff" filter="url(#${P}-veludo)" opacity=".55"/>` +
    `<rect x="0" y="0" width="300" height="260" fill="#fff" filter="url(#${P}-veludo-luz)" opacity=".25"/>` +
    // As sombras das dobras entre os lóbulos, e a sombra que o diadema faz no pé do chapéu.
    `<g transform="${TO_CARD}"><path d="M22 22l2 9M42 22l-2 9" stroke="#000" stroke-width="1.6" stroke-opacity=".55" filter="url(#${P}-b1)"/><path d="M12 31H52" stroke="#000" stroke-width="2.6" stroke-opacity=".5" filter="url(#${P}-b1)"/></g>` +
    `</g>` +
    `<g transform="${TO_CARD}">` +
    embroidery +
    `<path d="${HAT}" fill="none" stroke="url(#${P}-ouro-v)" stroke-width=".6" stroke-linejoin="round"/>` +
    `<path d="M22 22c2-8 6-14 10-18 4 4 8 10 10 18" fill="none" stroke="url(#${P}-ouro-v)" stroke-width=".45"/>` +
    `<path d="M4.6 10.6c8 2 14 6 17.6 11.6M59.4 10.6c-8 2-14 6-17.6 11.6" fill="none" stroke="#fff0c0" stroke-width=".22" stroke-opacity=".8"/>` +
    pearlsBand +
    `</g>`;

  const guizos = BELLS.map(([x, y], i) => {
    const bx = X(x);
    const by = Y(y);
    const rr = 3.4 * K;
    return (
      `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(rr * 2)}" fill="#ffd870" fill-opacity=".22" filter="url(#${P}-b6)"/>` +
      `<circle cx="${f(bx + 1.2)}" cy="${f(by + 1.6)}" r="${f(rr)}" fill="#000" fill-opacity=".6"/>` +
      `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(rr)}" fill="url(#${P}-guizo)" stroke="#4a2c06" stroke-width="1"/>` +
      // A faixa gravada no meio do guizo, com pontinhos.
      `<path d="M${f(bx - rr * 0.98)} ${f(by - 1)}Q${f(bx)} ${f(by + 3)} ${f(bx + rr * 0.98)} ${f(by - 1)}" fill="none" stroke="#6a4208" stroke-width="1.1"/>` +
      `<path d="M${f(bx - rr * 0.9)} ${f(by - 3.4)}Q${f(bx)} ${f(by + 0.4)} ${f(bx + rr * 0.9)} ${f(by - 3.4)}" fill="none" stroke="#fff0b0" stroke-width=".6" stroke-opacity=".8"/>` +
      `<path d="M${f(bx - rr * 0.62)} ${f(by + rr * 0.34)}Q${f(bx)} ${f(by + rr * 0.5)} ${f(bx + rr * 0.62)} ${f(by + rr * 0.34)}" fill="none" stroke="#2a1604" stroke-width="2" stroke-linecap="round"/>` +
      `<circle cx="${f(bx)}" cy="${f(by + rr * 0.62)}" r="${f(rr * 0.14)}" fill="#2a1604"/>` +
      `<ellipse cx="${f(bx - rr * 0.38)}" cy="${f(by - rr * 0.42)}" rx="${f(rr * 0.24)}" ry="${f(rr * 0.14)}" fill="#fff" fill-opacity=".9" transform="rotate(-30 ${f(bx - rr * 0.38)} ${f(by - rr * 0.42)})"/>` +
      // A argola que prende o guizo na ponta do chapéu.
      `<circle cx="${f(bx + (i === 0 ? rr * 0.7 : i === 2 ? -rr * 0.7 : 0))}" cy="${f(by + (i === 1 ? rr * 0.95 : rr * 0.72))}" r="2.2" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2"/>`
    );
  }).join('');

  // O rosto de porcelana: os olhos fechados de cílios finos, o sorriso, o rubor, os rubis das bochechas e a marca de ouro.
  let lashes = '';
  for (const [x0, y0, x1, y1] of [
    [26, 37.5, 29, 35.5],
    [35, 35.5, 38, 37.5],
  ] as const) {
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      lashes += `M${f(x)} ${f(y + 0.2)}l${f(-0.2 + (x0 < 32 ? -0.3 : 0.3) * (t - 0.5))} .9`;
    }
  }
  const rosto =
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(fr)}" fill="url(#${P}-porcelana)"/>` +
    `<g clip-path="url(#${P}-rosto-clip)"><rect x="${f(cx - fr)}" y="${f(cy - fr)}" width="${f(fr * 2)}" height="${f(fr * 2)}" fill="#fff" filter="url(#${P}-porcelana-tex)" opacity=".5"/>` +
    // A sombra do diadema e do chapéu no alto da testa.
    `<ellipse cx="${f(cx)}" cy="${f(cy - fr * 0.95)}" rx="${f(fr * 1.1)}" ry="${f(fr * 0.35)}" fill="#3a1a0c" fill-opacity=".45" filter="url(#${P}-b3)"/></g>` +
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(fr)}" fill="none" stroke="#2a1a0c" stroke-width="2.2"/>` +
    `<circle cx="${f(cx - 26)}" cy="${f(cy + 6)}" r="16" fill="url(#${P}-rubor)"/><circle cx="${f(cx + 26)}" cy="${f(cy + 6)}" r="16" fill="url(#${P}-rubor)"/>` +
    `<g transform="${TO_CARD}">` +
    `<path d="${FACE_LINES}" fill="none" stroke="#1a0e08" stroke-width=".62" stroke-linecap="round"/>` +
    `<path d="${lashes}" fill="none" stroke="#1a0e08" stroke-width=".22" stroke-linecap="round"/>` +
    `<path d="M25.1 42.4l-.6-.9M38.9 42.4l.6-.9" stroke="#1a0e08" stroke-width=".35" stroke-linecap="round"/>` +
    `<path d="M27.6 45.6Q32 48.2 36.4 45.6" fill="none" stroke="#a02030" stroke-width=".3" stroke-opacity=".6"/>` +
    `<circle cx="24.5" cy="41" r="1.35" fill="url(#${P}-rubi)" stroke="#5a0410" stroke-width=".12"/><circle cx="39.5" cy="41" r="1.35" fill="url(#${P}-rubi)" stroke="#5a0410" stroke-width=".12"/>` +
    `<path d="M37.2 30.9l1 1.7-1 1.7-1-1.7z" fill="url(#${P}-ouro)" stroke="#5a3608" stroke-width=".08"/>` +
    `</g>` +
    // O brilho da porcelana na testa e na bochecha.
    `<ellipse cx="${f(cx - 16)}" cy="${f(cy - 20)}" rx="12" ry="7" fill="#fff" fill-opacity=".5" filter="url(#${P}-b3)" transform="rotate(-24 ${f(cx - 16)} ${f(cy - 20)})"/>`;

  // O diadema: um aro de ouro sobre a testa, com pontas de pérola, filigrana e três rubis.
  const dy = Y(31) - 1;
  const diadema =
    `<path d="M${f(X(13))} ${f(dy + 7)}Q150 ${f(dy - 4)} ${f(X(51))} ${f(dy + 7)}L${f(X(50))} ${f(dy - 2)}L${f(X(44.5))} ${f(dy + 1)}L${f(X(40))} ${f(dy - 10)}L${f(X(35.6))} ${f(dy - 1)}L150 ${f(dy - 16)}L${f(X(28.4))} ${f(dy - 1)}L${f(X(24))} ${f(dy - 10)}L${f(X(19.5))} ${f(dy + 1)}L${f(X(14))} ${f(dy - 2)}Z" fill="url(#${P}-ouro)" stroke="#3a2206" stroke-width=".9"/>` +
    `<path d="M${f(X(13))} ${f(dy + 7)}Q150 ${f(dy - 4)} ${f(X(51))} ${f(dy + 7)}L${f(X(50))} ${f(dy - 2)}L${f(X(44.5))} ${f(dy + 1)}L${f(X(40))} ${f(dy - 10)}L${f(X(35.6))} ${f(dy - 1)}L150 ${f(dy - 16)}L${f(X(28.4))} ${f(dy - 1)}L${f(X(24))} ${f(dy - 10)}L${f(X(19.5))} ${f(dy + 1)}L${f(X(14))} ${f(dy - 2)}Z" fill="#fff" filter="url(#${P}-ouro-tex)" opacity=".5"/>` +
    `<path d="M${f(X(13.4))} ${f(dy + 5)}Q150 ${f(dy - 5)} ${f(X(50.6))} ${f(dy + 5)}" fill="none" stroke="#fff4c0" stroke-width="1"/>` +
    `<path d="M${f(X(16))} ${f(dy + 2.4)}Q150 ${f(dy - 6)} ${f(X(48))} ${f(dy + 2.4)}" fill="none" stroke="#6a4208" stroke-width=".6" stroke-dasharray="1.4 1.4"/>` +
    `<path d="M${f(X(24))} ${f(dy - 5)}l2.4 4-2.4 4-2.4-4zM${f(X(40))} ${f(dy - 5)}l2.4 4-2.4 4-2.4-4z" fill="url(#${P}-rubi)" stroke="#3a2206" stroke-width=".5"/>` +
    `<ellipse cx="150" cy="${f(dy - 2)}" rx="5" ry="6" fill="url(#${P}-rubi)" stroke="#3a2206" stroke-width=".7"/>` +
    [
      [X(24), dy - 12.4, 2.4],
      [X(40), dy - 12.4, 2.4],
      [150, dy - 18.6, 2.9],
      [X(14), dy - 4, 1.8],
      [X(50), dy - 4, 1.8],
    ]
      .map(([x, y, rr]) => `<circle cx="${f(x!)}" cy="${f(y!)}" r="${f(rr!)}" fill="url(#${P}-perola)" stroke="#5a3608" stroke-width=".4"/>`)
      .join('');

  // A gola de ouro em zigue-zague: o ouro gravado, a sombra do rosto, um rubi em cada ponta e os pingentes.
  const gola =
    // O corpo da gola é de veludo negro; o zigue-zague, a borda e o fio de baixo são de ouro gravado.
    `<g transform="${TO_CARD}"><path d="${COLLAR}" fill="url(#${P}-negro)" stroke="#000" stroke-width=".28" stroke-linejoin="round"/></g>` +
    `<path d="${COLLAR}" transform="${TO_CARD}" fill="#fff" filter="url(#${P}-veludo)" opacity=".5"/>` +
    `<g transform="${TO_CARD}">` +
    `<ellipse cx="32" cy="52.4" rx="10" ry="2.4" fill="#000" fill-opacity=".55" filter="url(#${P}-b05)"/>` +
    `<path d="M16.6 54.6l5.4-5.4 5 5.6 5-5.6 5 5.6 5-5.6 5.4 5.4" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M16.6 54.6l5.4-5.4 5 5.6 5-5.6 5 5.6 5-5.6 5.4 5.4" fill="none" stroke="#fff4c0" stroke-width=".3" stroke-linejoin="round" transform="translate(0 -.4)"/>` +
    `<path d="M18 62.4H46M16.4 54.4L18.2 62.6M47.6 54.4L45.8 62.6" fill="none" stroke="url(#${P}-ouro-v)" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M19 59.4H45" stroke="url(#${P}-ouro-v)" stroke-width=".4" stroke-dasharray=".6 .9"/>` +
    `<path d="${star8(24.5, 58, 0.9, 0.22, 4)}${star8(32, 58.6, 1.1, 0.26, 4)}${star8(39.5, 58, 0.9, 0.22, 4)}" fill="#ffe08a"/>` +
    `</g>` +
    [16, 22, 27, 32, 37, 42, 48]
      .map((x, i) => {
        const top = i % 2 === 1;
        const gx = X(x);
        const gy = Y(top ? 48 : 54) + (top ? 3 : 0);
        return top
          ? `<circle cx="${f(gx)}" cy="${f(gy)}" r="3.6" fill="url(#${P}-rubi)" stroke="#3a2206" stroke-width=".6"/>`
          : `<circle cx="${f(gx)}" cy="${f(gy + 3)}" r="2.2" fill="url(#${P}-perola)" stroke="#5a3608" stroke-width=".4"/>`;
      })
      .join('');
  const drops = [22, 32, 42]
    .map((x, i) => {
      const gx = X(x);
      const top = Y(63) - 2;
      const len = i === 1 ? 30 : 20;
      let chain = '';
      for (let y = top; y < top + len; y += 3.2) chain += `<ellipse cx="${f(gx)}" cy="${f(y)}" rx="1" ry="1.5" fill="none" stroke="url(#${P}-ouro)" stroke-width=".7"/>`;
      const dy2 = top + len;
      return (
        chain +
        `<path d="M${f(gx)} ${f(dy2)}C${f(gx + 5)} ${f(dy2 + 6)} ${f(gx + 5)} ${f(dy2 + 12)} ${f(gx)} ${f(dy2 + 15)}C${f(gx - 5)} ${f(dy2 + 12)} ${f(gx - 5)} ${f(dy2 + 6)} ${f(gx)} ${f(dy2)}Z" fill="url(#${P}-rubi)" stroke="#3a2206" stroke-width=".6"/>` +
        `<path d="M${f(gx - 2.4)} ${f(dy2 + 2)}h4.8" stroke="url(#${P}-ouro)" stroke-width="1.6"/>`
      );
    })
    .join('');

  // A coroa de louros embaixo, abraçando os pingentes: dois ramos de ouro que sobem para os lados da gola.
  let laurel = '';
  for (const side of [-1, 1]) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      // Do pé do louro (embaixo, no meio) até os lados da gola, num arco de raio 96.
      const th = t * 1.32;
      pts.push([150 + side * Math.sin(th) * 96, 300 + Math.cos(th) * 96]);
    }
    let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
    for (const [x, y] of pts.slice(1)) d += `L${f(x)} ${f(y)}`;
    laurel += `<path d="${d}" fill="none" stroke="url(#${P}-ouro-v)" stroke-width="2.2" stroke-linecap="round"/>`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i]!;
      const [px, py] = pts[i - 1]!;
      const along = (Math.atan2(y - py, x - px) * 180) / Math.PI + 90;
      const len = 16 - i * 0.7;
      laurel += `<path d="${laurelLeaf([x, y], along - 36, len, 3.6)}" fill="url(#${P}-ouro)" stroke="#4a2c06" stroke-width=".5"/>`;
      laurel += `<path d="${laurelLeaf([x, y], along + 36, len * 0.85, 3.2)}" fill="url(#${P}-ouro-v)" stroke="#4a2c06" stroke-width=".5"/>`;
    }
  }
  laurel += `<path d="M138 394Q150 386 162 394Q156 402 150 400Q144 402 138 394Z" fill="url(#${P}-ouro)" stroke="#4a2c06" stroke-width=".6"/><circle cx="150" cy="394" r="3.2" fill="url(#${P}-rubi)"/>`;

  const corpo = laurel + drops + chapeu + guizos + rosto + diadema + gola;
  const luz =
    // O foco de cima: o brilho no veludo do lóbulo do meio e na testa.
    `<g transform="${TO_CARD}"><path d="M32 6c2 3 4 7 5.6 12" fill="none" stroke="#fff" stroke-width=".9" stroke-opacity=".35" filter="url(#${P}-b05)"/></g>` +
    `<g fill="#fff8e0">${`<path d="${glints(7072, 10, 150, 200, 120, 150, 2, 5)}"/>`}</g>`;
  const figura = group(`${P}-artefato-sombra`, sombra) + group(`${P}-artefato-corpo`, corpo) + group(`${P}-artefato-luz`, luz);

  // ---- efeitos: poeira de ouro no foco e alguns brilhos maiores
  let big = '';
  for (let i = 0; i < 6; i++) {
    const x = between(r, 30, 270);
    const y = between(r, 80, 380);
    big += `<path d="${star8(x, y, between(r, 3, 6), 0.6, 4)}" fill="#fff4c8" fill-opacity="${f(between(r, 0.4, 0.8))}"/>`;
  }
  const efeitos =
    `<g fill="#ffe2a0">${motes(7073, 90, 150, 220, 140, 190, 0.25, 1)}</g>` +
    `<g fill="#fff8e0" filter="url(#${P}-b05)">${motes(7074, 24, 150, 200, 100, 120, 0.4, 1.2)}</g>` +
    big;

  return { defs, fundo, figura, primeiroPlano: '', efeitos };
}

export const bufaoReal: CardSpec = {
  deck: 'real',
  file: 'coringa-bufao-real',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  about: 'A cabeça do Coringa do jogo como bufão da corte: chapéu de guizos de veludo carmim e negro bordado a ouro, diadema e gola de ouro e rubis.',
  crest: 'coroa',
  draw,
};
