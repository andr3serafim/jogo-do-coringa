/**
 * Celestial 9, a Baleia Celeste (faixa 4: o céu inteiro se curva em volta). Uma jubarte nada num arco lento entre as nuvens, da direita
 * para a esquerda, com a cauda erguida. Nadadeiras peitorais longas e brancas, sulcos na garganta, calombos na cabeça, e uma constelação
 * desenhada nas costas. A lua fica à esquerda, na meia altura (fora da zona do naipe); embaixo, um barquinho com lanterna sobre o mar de
 * nuvens dá a escala.
 */
import { blurs, f, group, motes, rng, between, sample, star8, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c09';

const SPINE: Pt[] = [
  [252, 236],
  [214, 208],
  [164, 190],
  [114, 192],
  [74, 202],
  [46, 204],
];
/** A largura do corpo ao longo da espinha (0 = focinho, 1 = pedúnculo da cauda). */
function width(u: number): number {
  const pts: [number, number][] = [
    [0, 5],
    [0.08, 15],
    [0.25, 25],
    [0.42, 24],
    [0.62, 15],
    [0.85, 6],
    [1, 3.4],
  ];
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) {
      const [u0, w0] = pts[i - 1];
      const [u1, w1] = pts[i];
      const t = (u - u0) / (u1 - u0);
      return w0 + (w1 - w0) * (t * t * (3 - 2 * t));
    }
  }
  return 3.4;
}

interface Body {
  outline: string;
  back: Pt[];
  belly: Pt[];
  spine: Pt[];
  normals: Pt[];
}

/** O contorno do corpo: as costas um pouco mais finas que a barriga. */
function body(): Body {
  const c = sample(SPINE, 12);
  const back: Pt[] = [];
  const belly: Pt[] = [];
  const normals: Pt[] = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // Andando da cabeça para a cauda (para a esquerda), a normal (−dy, dx) aponta para cima: as costas.
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    normals.push([nx, ny]);
    const w = width(i / (c.length - 1));
    back.push([c[i][0] + nx * w * 0.85, c[i][1] + ny * w * 0.85]);
    belly.push([c[i][0] - nx * w * 1.12, c[i][1] - ny * w * 1.12]);
  }
  const pt = (p: Pt): string => `${f(p[0])} ${f(p[1])}`;
  const outline = `M${back.map(pt).join('L')}L${[...belly].reverse().map(pt).join('L')}Z`;
  return { outline, back, belly, spine: c, normals };
}

function draw() {
  const r = rng(909);
  const s = sky(P, {
    cx: 150,
    cy: 230,
    r: 250,
    seed: 9,
    tones: [PEARL, AURORA, LILAC, '#6a6ab8'],
    ribbons: [
      { d: 'M-20 150Q90 120 170 140Q250 160 320 130', color: AQUA, width: 14 },
      { d: 'M-20 300Q100 270 200 290Q260 300 320 280', color: AURORA, width: 12 },
    ],
  });
  const b = body();
  const n = b.spine.length;
  // Sulcos da garganta: linhas paralelas na barriga, do focinho até o meio.
  let pleats = '';
  for (const k of [0.35, 0.6, 0.82, 0.98]) {
    const pts: string[] = [];
    for (let i = 1; i < Math.floor(n * 0.42); i++) {
      const w = width(i / (n - 1)) * 1.12 * k;
      pts.push(`${f(b.spine[i][0] - b.normals[i][0] * w)} ${f(b.spine[i][1] - b.normals[i][1] * w)}`);
    }
    pleats += `M${pts.join('L')}`;
  }
  // Calombos da cabeça.
  let knobs = '';
  for (let i = 1; i < 8; i++) {
    const w = width(i / (n - 1)) * 0.6;
    knobs += `<circle cx="${f(b.spine[i][0] + b.normals[i][0] * w)}" cy="${f(b.spine[i][1] + b.normals[i][1] * w)}" r="1.1"/>`;
  }
  // A constelação nas costas.
  const starIdx = [10, 16, 22, 27, 33, 40, 48, 56];
  const stars: Pt[] = starIdx.map((i, k) => {
    const w = width(i / (n - 1)) * (k % 2 ? 0.2 : 0.5);
    return [b.spine[i][0] + b.normals[i][0] * w, b.spine[i][1] + b.normals[i][1] * w];
  });
  const constellation = `M${stars.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}M${f(stars[2][0])} ${f(stars[2][1])}L${f(stars[2][0] - 6)} ${f(stars[2][1] + 14)}`;

  const tail = b.spine[n - 1];
  const fluke =
    `M${f(tail[0] + 2)} ${f(tail[1] - 3)}Q${f(tail[0] - 10)} ${f(tail[1] - 18)} ${f(tail[0] - 28)} ${f(tail[1] - 34)}` +
    `L${f(tail[0] - 26)} ${f(tail[1] - 26)}L${f(tail[0] - 30)} ${f(tail[1] - 20)}L${f(tail[0] - 26)} ${f(tail[1] - 13)}L${f(tail[0] - 29)} ${f(tail[1] - 6)}` +
    `L${f(tail[0] - 18)} ${f(tail[1])}` +
    `L${f(tail[0] - 29)} ${f(tail[1] + 7)}L${f(tail[0] - 26)} ${f(tail[1] + 14)}L${f(tail[0] - 30)} ${f(tail[1] + 21)}L${f(tail[0] - 27)} ${f(tail[1] + 28)}` +
    `L${f(tail[0] - 30)} ${f(tail[1] + 38)}Q${f(tail[0] - 10)} ${f(tail[1] + 20)} ${f(tail[0] + 2)} ${f(tail[1] + 3)}Z`;
  const finNear = 'M206 224Q196 246 176 266Q160 282 146 290Q142 290 144 286Q156 272 168 256Q180 238 190 222Z';
  const finFar = 'M196 208Q190 196 176 184Q170 180 172 186Q180 196 186 210Z';
  const finKnobs = [
    [190, 236],
    [180, 250],
    [168, 264],
    [156, 278],
  ];

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-costas" gradientUnits="userSpaceOnUse" x1="0" y1="170" x2="0" y2="250"><stop offset="0" stop-color="#1e2a66"/><stop offset=".5" stop-color="#3a4a9a"/><stop offset="1" stop-color="#7a86c8"/></linearGradient>
<linearGradient id="${P}-barriga" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="250"><stop offset="0" stop-color="#c8d0f0" stop-opacity="0"/><stop offset=".5" stop-color="#d8def6"/><stop offset="1" stop-color="#f4f0fa"/></linearGradient>
<linearGradient id="${P}-nadadeira" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f0fa"/><stop offset="1" stop-color="#9aa4d8"/></linearGradient>
<radialGradient id="${P}-lua" cx=".4" cy=".4" r=".6"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#eae4f4"/><stop offset="1" stop-color="#b8b0d8"/></radialGradient>
<clipPath id="${P}-corpo-c"><path d="${b.outline}"/></clipPath>
<radialGradient id="${P}-nuvem" gradientUnits="userSpaceOnUse" cx="96" cy="340" r="170"><stop offset="0" stop-color="#f4e6ee"/><stop offset=".45" stop-color="#9a8ac8"/><stop offset="1" stop-color="#22224e"/></radialGradient>`;

  // ---- fundo: o céu, a lua à esquerda, nuvens em faixas curvas, o mar de nuvens
  let streaks = '';
  for (let i = 0; i < 7; i++) {
    const y = 150 + i * 26;
    streaks += `M${f(-10 + between(r, 0, 40))} ${f(y + 20)}Q150 ${f(y - 30)} ${f(310 - between(r, 0, 40))} ${f(y + 20)}`;
  }
  const moon =
    `<circle cx="62" cy="292" r="34" fill="${PEARL}" fill-opacity=".07" filter="url(#${P}-b12)"/>` +
    `<circle cx="62" cy="292" r="20" fill="url(#${P}-lua)"/>` +
    `<circle cx="56" cy="286" r="3.4" fill="#d8d0e8" fill-opacity=".6"/><circle cx="68" cy="298" r="2.4" fill="#d8d0e8" fill-opacity=".6"/><circle cx="66" cy="284" r="1.6" fill="#d8d0e8" fill-opacity=".6"/>`;
  const sea = (seed: number, y: number, n2: number, rr0: number, rr1: number): string => {
    const rs = rng(seed);
    let d = '';
    for (let i = 0; i < n2; i++) d += `<circle cx="${f(between(rs, -20, 320))}" cy="${f(y + between(rs, -6, 10))}" r="${f(between(rs, rr0, rr1))}"/>`;
    return d;
  };
  const fundoLonge =
    s.longe +
    `<g mask="url(#${P}-calmo)"><path d="${streaks}" fill="none" stroke="#fff" stroke-opacity=".035" stroke-width="5" filter="url(#${P}-b3)"/></g>` +
    moon;
  const fundoMeio = `<g fill="url(#${P}-nuvem)" opacity=".85">${sea(91, 350, 26, 14, 26)}</g>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a baleia
  const corpo =
    `<path d="${finFar}" fill="#5a66a8"/>` +
    `<path d="${fluke}" fill="#2a3678"/>` +
    `<path d="${b.outline}" fill="url(#${P}-costas)"/>` +
    `<g clip-path="url(#${P}-corpo-c)"><path d="${b.outline}" fill="url(#${P}-barriga)"/>` +
    `<path d="${pleats}" fill="none" stroke="#6a76b8" stroke-width=".7" stroke-opacity=".8"/></g>` +
    `<path d="${finNear}" fill="url(#${P}-nadadeira)"/>` +
    `<g fill="#c8cce8">${finKnobs.map(([x, y]) => `<circle cx="${x - 3}" cy="${y - 2}" r="1.6"/>`).join('')}</g>`;
  const detalhe =
    `<g fill="#11184a">${knobs}</g>` +
    `<path d="M252 236Q236 236 222 232Q214 230 208 226" fill="none" stroke="#11184a" stroke-width="1"/>` +
    `<ellipse cx="214" cy="220" rx="2.2" ry="1.5" fill="#0a0e2a"/><circle cx="213.4" cy="219.6" r=".5" fill="#fff"/>` +
    `<path d="M196 186Q190 182 184 184L190 188Z" fill="#1e2a66"/>` +
    `<path d="${constellation}" fill="none" stroke="${WHITE_GOLD}" stroke-width=".7" stroke-opacity=".8"/>` +
    `<g fill="#fff">${stars.map(([x, y], i) => `<path d="${star8(x, y, i % 3 ? 2.6 : 3.6, 0.7)}"/>`).join('')}</g>`;
  const luz =
    `<path d="M${b.back.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}" fill="none" stroke="${AQUA}" stroke-width="1.4" stroke-opacity=".6" filter="url(#${P}-b1)"/>` +
    `<path d="M${b.back.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}" fill="none" stroke="#fff" stroke-width=".5" stroke-opacity=".6"/>` +
    `<g fill="${WHITE_GOLD}" filter="url(#${P}-b2)" opacity=".6">${stars.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="2.4"/>`).join('')}</g>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="236" rx="100" ry="20" fill="#0b0e26" fill-opacity=".18" filter="url(#${P}-b12)"/>`) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o barquinho com a lanterna, nuvens da frente
  const boat =
    `<path d="M118 352Q130 360 146 352L144 348H120Z" fill="#1a1638"/>` +
    `<path d="M132 348V322" stroke="#1a1638" stroke-width=".9"/>` +
    `<path d="M133 324L144 344H133Z" fill="#e8e0f0"/>` +
    `<circle cx="122" cy="344" r="5" fill="${WHITE_GOLD}" fill-opacity=".45" filter="url(#${P}-b2)"/><circle cx="122" cy="344" r="1.2" fill="#fff"/>`;
  const primeiroPlano =
    boat + `<g fill="url(#${P}-nuvem)">${sea(92, 384, 22, 16, 30)}</g>` + `<g fill="#16163c">${sea(93, 414, 16, 18, 30)}</g>`;
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(9091, 50, 150, 240, 140, 160, 0.3, 1.1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const baleia: CardSpec = {
  deck: 'celestial',
  file: '09-baleia-celeste',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Uma jubarte nada num arco lento entre as nuvens, com uma constelação nas costas; a lua à esquerda e um barquinho com lanterna embaixo.',
  draw,
};
