/**
 * Celestial 9, a Baleia Celeste (faixa 4: recorte de prata, a moldura de prata). Uma jubarte nada pelo céu da noite, de lado e subindo
 * para a esquerda, a nadadeira comprida aberta para baixo. O dorso azul-marinho guarda estrelas por dentro; a barriga é prata, com as
 * pregas. Atrás dela passa a Via Láctea, com o núcleo aceso embaixo, no meio; a lua pequena fica à esquerda, e o mar escuro lá embaixo
 * devolve a luz. Família de cor: azul-marinho e prata.
 */
import { between, blurs, f, group, motes, rimMaskPieces, rng, sample, smooth, star8, tube, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c09';
const MOON: Pt = [52, 150];
const CORE: Pt = [160, 318];
const SILVER = '#e6eeff';

/** Gira a baleia 22° em volta do meio (a cabeça sobe à esquerda) e a reduz para caber com a cauda. */
const ROT = (22 * Math.PI) / 180;
const SC = 0.84;
const R = ([x, y]: Pt): Pt => {
  const dx = (x - 160) * SC;
  const dy = (y - 236) * SC;
  return [142 + dx * Math.cos(ROT) - dy * Math.sin(ROT), 226 + dx * Math.sin(ROT) + dy * Math.cos(ROT)];
};
const RS = (pts: readonly Pt[]): Pt[] => pts.map(R);

const DORSAL: Pt[] = [
  [22, 238],
  [40, 226],
  [70, 216],
  [112, 206],
  [168, 200],
  [204, 200],
  [212, 194],
  [220, 199],
  [246, 198],
  [268, 190],
  [282, 182],
];
const VENTRAL: Pt[] = [
  [282, 186],
  [262, 206],
  [236, 228],
  [200, 250],
  [150, 266],
  [100, 270],
  [62, 262],
  [36, 250],
  [22, 240],
];
const BODY = smooth([...RS(DORSAL), ...RS(VENTRAL)], true, 0.9);
const BELLY = smooth(
  RS([
    [26, 240],
    [44, 244],
    [80, 248],
    [124, 250],
    [176, 246],
    [196, 248],
    [150, 266],
    [100, 270],
    [62, 262],
    [36, 250],
  ]),
  true,
);
const FLUKE = smooth(
  RS([
    [278, 184],
    [286, 160],
    [296, 140],
    [300, 150],
    [298, 172],
    [292, 184],
    [300, 200],
    [304, 222],
    [298, 226],
    [286, 206],
  ]),
  true,
);
const FIN_PTS: Pt[] = [
  [92, 262],
  [110, 290],
  [134, 314],
  [162, 334],
  [194, 346],
];
const FIN = tube(RS(FIN_PTS), 8.5, 1.2);
/** Os nós da borda de ataque da nadadeira (a marca da jubarte). */
const FIN_KNOBS = ((): string => {
  const c = sample(RS(FIN_PTS), 6);
  let d = '';
  for (let i = 2; i < c.length - 3; i += 3) {
    const a = c[i - 1];
    const b = c[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = 8.5 + (1.2 - 8.5) * (i / (c.length - 1));
    const x = c[i][0] + (-(b[1] - a[1]) / l) * w;
    const y = c[i][1] + ((b[0] - a[0]) / l) * w;
    d += `M${f(x + 2)} ${f(y)}A2 2 0 1 0 ${f(x - 2)} ${f(y)}A2 2 0 1 0 ${f(x + 2)} ${f(y)}Z`;
  }
  return d;
})();


function draw() {
  const r = rng(909);

  // ---- as pregas da barriga, as verrugas da cabeça, as cracas
  let pleats = '';
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const y = 246 + k * 20;
    const x1 = 170 - k * 40;
    pleats += smooth(
      RS([
        [30 + k * 10, 242 + k * 8],
        [70, y],
        [x1, y - 2 + k * 2],
      ]),
    );
  }
  let knobs = '';
  for (let i = 0; i < 8; i++) {
    const [x, y] = R([28 + i * 6.4, 234 - i * 1.6 + between(r, -1, 1)]);
    knobs += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.9, 1.5))}"/>`;
  }
  let barnacles = '';
  for (let i = 0; i < 18; i++) {
    const t = r();
    const p = FIN_PTS[Math.floor(t * 4)];
    const [x, y] = R([p[0] + between(r, -3, 3), p[1] + between(r, -3, 3)]);
    barnacles += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.5, 1.3))}"/>`;
  }
  for (let i = 0; i < 10; i++) {
    const [x, y] = R([between(r, 26, 60), between(r, 244, 256)]);
    barnacles += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.5, 1.2))}"/>`;
  }
  // Estrelas dentro do dorso, com uma pequena constelação.
  let inner = '';
  for (let i = 0; i < 60; i++) {
    const [x, y] = R([between(r, 40, 280), between(r, 196, 250)]);
    inner += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 1))}" fill-opacity="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const cons = RS([
    [92, 222],
    [128, 214],
    [160, 220],
    [196, 212],
    [232, 210],
  ]);
  const consLine = cons.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

  const pieces = [BODY, FIN, FLUKE];
  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#01040e"/><stop offset=".45" stop-color="#061436"/><stop offset=".75" stop-color="#0c2250"/><stop offset=".86" stop-color="#0a1a3e"/><stop offset="1" stop-color="#020814"/></linearGradient>
<radialGradient id="${P}-nucleo" gradientUnits="userSpaceOnUse" cx="${CORE[0]}" cy="${CORE[1]}" r="190"><stop offset="0" stop-color="#f4f0ff" stop-opacity=".85"/><stop offset=".18" stop-color="#b8c8ff" stop-opacity=".55"/><stop offset=".5" stop-color="#5a6ad0" stop-opacity=".2"/><stop offset="1" stop-color="#5a6ad0" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-via" gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="0" y2="60"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-via-m" maskUnits="userSpaceOnUse" x="-100" y="-100" width="500" height="620"><g transform="translate(${CORE[0]} ${CORE[1] - 60}) rotate(-62)"><rect x="-400" y="-60" width="800" height="120" fill="url(#${P}-via)"/></g></mask>
<filter id="${P}-poeira" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="4" seed="99"/><feColorMatrix type="matrix" values="0 0 0 0 .82  0 0 0 0 .86  0 0 0 0 1  0 0 0 2.6 -1.2"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nebula" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="19"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .5  0 0 0 0 .95  0 0 0 1.6 -.6"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="${P}-dorso" gradientUnits="userSpaceOnUse" x1="0" y1="180" x2="0" y2="290"><stop offset="0" stop-color="#2a3e7a"/><stop offset=".5" stop-color="#14245a"/><stop offset="1" stop-color="#0a1436"/></linearGradient>
<linearGradient id="${P}-barriga" gradientUnits="userSpaceOnUse" x1="0" y1="230" x2="0" y2="290"><stop offset="0" stop-color="#9aaee0"/><stop offset=".6" stop-color="#d8e2fa"/><stop offset="1" stop-color="#f4f8ff"/></linearGradient>
<linearGradient id="${P}-nadadeira" gradientUnits="userSpaceOnUse" x1="90" y1="260" x2="170" y2="370"><stop offset="0" stop-color="#c8d4f4"/><stop offset=".5" stop-color="#f4f8ff"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<linearGradient id="${P}-mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1e48"/><stop offset="1" stop-color="#02060e"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, 0, -2.4)}
${rimMaskPieces(`${P}-recorte-lua`, [BODY], 2.2, 1.6)}
<clipPath id="${P}-corpo-c"><path d="${BODY}"/></clipPath>`;

  // ---- fundo: a noite, a Via Láctea em diagonal, a nebulosa, a lua à esquerda, o mar
  let stars = '';
  for (let i = 0; i < 130; i++) {
    const x = between(r, 2, 298);
    const y = between(r, 2, 352);
    stars += r() < 0.04 ? `<path d="${star8(x, y, 3.2, 0.7, 4)}"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.25, 0.9))}" fill-opacity="${f(between(r, 0.3, 0.95))}"/>`;
  }
  let glints = '';
  for (let i = 0; i < 26; i++) {
    const y = between(r, 362, 420);
    const x = CORE[0] + between(r, -60, 60) * (1 + (y - 360) / 50);
    const w = between(r, 4, 16);
    glints += `M${f(x - w)} ${f(y)}H${f(x + w)}`;
  }
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g mask="url(#${P}-calmo)">` +
    `<g mask="url(#${P}-via-m)"><rect width="300" height="420" fill="#fff" filter="url(#${P}-nebula)" opacity=".75"/><rect width="300" height="420" fill="#fff" filter="url(#${P}-poeira)" opacity=".95"/></g>` +
    `<g fill="#f0f4ff">${stars}</g></g>` +
    `<rect width="300" height="420" fill="url(#${P}-nucleo)"/>`;
  const fundoMeio =
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="26" fill="#dfe8ff" fill-opacity=".35" filter="url(#${P}-b6)"/>` +
    `<circle cx="${MOON[0]}" cy="${MOON[1]}" r="13" fill="#f6f8ff"/>` +
    `<circle cx="${MOON[0] + 4}" cy="${MOON[1] - 3}" r="3" fill="#c8d2ee" fill-opacity=".6"/><circle cx="${MOON[0] - 4}" cy="${MOON[1] + 4}" r="2" fill="#c8d2ee" fill-opacity=".5"/>` +
    `<path d="M-10 362Q150 354 310 362V430H-10Z" fill="url(#${P}-mar)"/>` +
    `<path d="${glints}" stroke="#dfe6ff" stroke-opacity=".55" stroke-width=".8"/>` +
    `<ellipse cx="${CORE[0]}" cy="364" rx="90" ry="5" fill="#e6ecff" fill-opacity=".45" filter="url(#${P}-b2)"/>` +
    `<rect width="300" height="420" fill="#020814" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a baleia
  const mouth = smooth(
    RS([
      [24, 239],
      [44, 244],
      [66, 248],
      [80, 246],
    ]),
  );
  const [ex, ey] = R([88, 241]);
  const sombra = `<g filter="url(#${P}-b6)"><path d="${BODY}${FIN}" fill="#000" fill-opacity=".4" transform="translate(4 10)"/></g>`;
  const corpo =
    `<path d="${FLUKE}" fill="url(#${P}-dorso)"/>` +
    `<path d="${BODY}" fill="url(#${P}-dorso)"/>` +
    `<path d="${BELLY}" fill="url(#${P}-barriga)"/>` +
    `<path d="${FIN}${FIN_KNOBS}" fill="url(#${P}-nadadeira)"/>`;
  const detalhe =
    `<g clip-path="url(#${P}-corpo-c)"><g fill="#e8eeff">${inner}</g>` +
    `<path d="${BELLY}" fill="none" stroke="#3a4e8a" stroke-opacity=".5" stroke-width="2" filter="url(#${P}-b1)"/></g>` +
    `<path d="${consLine}" fill="none" stroke="#c8d6ff" stroke-opacity=".45" stroke-width=".5"/>` +
    `<g fill="#fff">${cons.map(([x, y]) => `<path d="${star8(x, y, 2.4, 0.6, 4)}"/>`).join('')}</g>` +
    `<path d="${pleats}" fill="none" stroke="#5a6ea8" stroke-opacity=".6" stroke-width=".6"/>` +
    `<path d="${mouth}" fill="none" stroke="#0a1230" stroke-width="1.2"/>` +
    `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="2.6" ry="1.8" transform="rotate(12 ${f(ex)} ${f(ey)})" fill="#050a1a"/>` +
    `<circle cx="${f(ex - 0.6)}" cy="${f(ey - 0.6)}" r=".7" fill="#fff"/>` +
    `<path d="M${f(ex - 4)} ${f(ey - 3)}Q${f(ex)} ${f(ey - 5)} ${f(ex + 4)} ${f(ey - 3)}" fill="none" stroke="#0a1230" stroke-opacity=".6" stroke-width=".6"/>` +
    `<g fill="#8a9ad0">${knobs}</g>` +
    `<g fill="#9aa8d0" fill-opacity=".8">${barnacles}</g>` +
    `<path d="${FIN}" fill="none" stroke="#7a8ac0" stroke-opacity=".5" stroke-width=".5"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="${SILVER}"/>`).join('')}</g>` +
    `<g mask="url(#${P}-recorte-lua)"><path d="${BODY}" fill="#c8d6ff" fill-opacity=".35"/></g>` +
    `<path d="${FIN}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" filter="url(#${P}-b1)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: um rastro de estrelas atrás da cauda e as gotas que caem da nadadeira
  const [tx, ty] = R([292, 184]);
  const [fx, fy] = R([194, 346]);
  const primeiroPlano =
    `<g mask="url(#${P}-calmo)"><g fill="#e6eeff" filter="url(#${P}-b05)">${motes(9091, 26, tx - 10, ty + 20, 22, 40, 0.4, 1.3)}</g>` +
    `<g fill="#fff">${motes(9092, 14, fx, fy + 6, 8, 10, 0.4, 1)}</g></g>`;

  // ---- efeitos: poeira de prata
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#dfe8ff">${motes(9093, 40, 150, 240, 150, 150, 0.3, 0.9)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const baleia: CardSpec = {
  deck: 'celestial',
  file: '09-baleia-celeste',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Uma jubarte nadando pelo céu da noite, dorso de estrelas e barriga de prata, diante da Via Láctea, com a lua à esquerda e o mar embaixo.',
  draw,
};
