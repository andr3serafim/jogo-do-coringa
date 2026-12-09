/**
 * Celestial 8, a Águia Gigante (faixa 4: o céu inteiro se curva em volta). De frente, mergulhando para quem olha, com a envergadura passando
 * das bordas da carta. A cabeça branca fica abaixo das zonas do valor e do naipe; as primárias abrem em dedos nas pontas. Bem embaixo,
 * minúsculos, montanhas e um castelo; o sol fica no meio para baixo e as faixas de nuvem se curvam em volta da ave.
 */
import { between, blurs, f, group, leaf, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { AQUA, AURORA, LILAC, PEARL, sky, WHITE_GOLD } from './ceu.ts';

const P = 'c08';

interface Edge {
  S: Pt;
  W: Pt;
  T: Pt;
}

/** As penas de uma asa vista de frente, a partir da borda de ataque (ombro, pulso, ponta); `side` = 1 é a esquerda. */
function wing(e: Edge, side: number): { coverts: string; secondaries: string; primaries: string; edge: string } {
  const ang = (deg: number): number => ((side > 0 ? deg : 180 - deg) * Math.PI) / 180;
  let coverts = '';
  let secondaries = '';
  let primaries = '';
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const b: Pt = [e.S[0] + (e.W[0] - e.S[0]) * t, e.S[1] + (e.W[1] - e.S[1]) * t];
    const a = ang(96 + t * 12);
    secondaries += leaf(b, [b[0] + Math.cos(a) * 52, b[1] + Math.sin(a) * 52], 7.4, 0.25 * side);
    coverts += leaf([b[0], b[1] - 1], [b[0] + Math.cos(a) * 24, b[1] + Math.sin(a) * 24], 7, 0.2 * side);
  }
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const b: Pt = [e.W[0] + (e.T[0] - e.W[0]) * t * 0.7, e.W[1] + (e.T[1] - e.W[1]) * t * 0.7];
    const a = ang(112 + t * 64);
    const len = 64 + t * 8;
    primaries += leaf(b, [b[0] + Math.cos(a) * len, b[1] + Math.sin(a) * len], 6.4, 0.3 * side);
  }
  const edge = `M${e.S[0]} ${e.S[1]}Q${f((e.S[0] + e.W[0]) / 2)} ${f(Math.min(e.S[1], e.W[1]) - 12)} ${e.W[0]} ${e.W[1]}L${e.T[0]} ${e.T[1]}`;
  return { coverts, secondaries, primaries, edge };
}

function draw() {
  const r = rng(808);
  const s = sky(P, { cx: 120, cy: 334, r: 240, seed: 8, tones: [WHITE_GOLD, AURORA, LILAC] });
  const L = wing({ S: [134, 204], W: [64, 168], T: [-10, 152] }, 1);
  const R = wing({ S: [166, 204], W: [236, 168], T: [310, 152] }, -1);

  const defs = `
${blurs(P)}
${s.defs}
<linearGradient id="${P}-asa" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="270"><stop offset="0" stop-color="#d8aa66"/><stop offset=".55" stop-color="#8a5a34"/><stop offset="1" stop-color="#3a2418"/></linearGradient>
<linearGradient id="${P}-cobertura" gradientUnits="userSpaceOnUse" x1="0" y1="160" x2="0" y2="230"><stop offset="0" stop-color="#f4d08a"/><stop offset="1" stop-color="#a87440"/></linearGradient>
<linearGradient id="${P}-peito" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8945a"/><stop offset="1" stop-color="#5a3a22"/></linearGradient>
<radialGradient id="${P}-cabeca" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#efe8f2"/><stop offset="1" stop-color="#b8a8cc"/></radialGradient>
<linearGradient id="${P}-bico" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".7" stop-color="#e0a030"/><stop offset="1" stop-color="#4a3018"/></linearGradient>
<linearGradient id="${P}-monte" gradientUnits="userSpaceOnUse" x1="60" y1="330" x2="240" y2="420"><stop offset="0" stop-color="#8a80c0"/><stop offset=".55" stop-color="#4a4486"/><stop offset="1" stop-color="#1c1c48"/></linearGradient>
<radialGradient id="${P}-sol" gradientUnits="userSpaceOnUse" cx="118" cy="338" r="62"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="${WHITE_GOLD}" stop-opacity=".5"/><stop offset="1" stop-color="${WHITE_GOLD}" stop-opacity="0"/></radialGradient>`;

  // ---- fundo: o céu, as faixas de nuvem curvas em volta, o sol, as montanhas e o castelo lá embaixo
  let arcs = '';
  for (let i = 0; i < 9; i++) {
    const rx = 110 + i * 22;
    const ry = 60 + i * 16;
    const a0 = between(r, 0.15, 0.5);
    const a1 = between(r, 0.6, 0.9);
    for (const side of [-1, 1]) {
      const p0: Pt = [140 + side * rx * Math.cos(Math.PI * a0), 330 - ry * Math.sin(Math.PI * a0)];
      const p1: Pt = [140 + side * rx * Math.cos(Math.PI * a1), 330 - ry * Math.sin(Math.PI * a1)];
      arcs += `M${f(p0[0])} ${f(p0[1])}A${rx} ${ry} 0 0 ${side > 0 ? 0 : 1} ${f(p1[0])} ${f(p1[1])}`;
    }
  }
  const mountains =
    `<path d="M-10 372L20 348L40 358L66 336L90 352L112 340L136 360L160 344L184 362L214 340L240 356L270 342L310 360L310 430L-10 430Z" fill="url(#${P}-monte)" opacity=".75"/>` +
    `<path d="M-10 392L28 366L56 384L84 362L118 386L150 370L188 392L226 368L262 388L310 374L310 430L-10 430Z" fill="#1c1c48"/>` +
    // O castelo minúsculo num pico.
    `<g fill="#14143a"><rect x="80" y="352" width="3" height="10"/><rect x="86" y="348" width="4" height="14"/><rect x="92" y="354" width="3" height="8"/><path d="M79.6 352l1.9-4 1.9 4zM85.6 348l2.4-5 2.4 5zM91.6 354l1.9-4 1.9 4z"/><rect x="82" y="357" width="11" height="6"/></g>` +
    `<rect x="87.4" y="352" width="1.2" height="1.6" fill="${WHITE_GOLD}"/>` +
    `<path d="M40 380Q60 376 70 384M180 384Q200 380 216 388" fill="none" stroke="${AQUA}" stroke-opacity=".4" stroke-width=".7"/>`;
  const fundoLonge =
    s.longe +
    `<g mask="url(#${P}-calmo)"><path d="${arcs}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round" filter="url(#${P}-b2)"/>` +
    `<path d="${arcs}" fill="none" stroke="${PEARL}" stroke-opacity=".35" stroke-width=".6" stroke-linecap="round"/></g>` +
    `<rect width="300" height="420" fill="url(#${P}-sol)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, mountains);

  // ---- a águia
  const wingArt = (w: ReturnType<typeof wing>): string =>
    `<path d="${w.primaries}" fill="url(#${P}-asa)" stroke="#2a180e" stroke-opacity=".5" stroke-width=".4"/>` +
    `<path d="${w.secondaries}" fill="url(#${P}-asa)" stroke="#2a180e" stroke-opacity=".45" stroke-width=".4"/>` +
    `<path d="${w.coverts}" fill="url(#${P}-cobertura)" stroke="#5a3a22" stroke-opacity=".45" stroke-width=".35"/>`;
  const tail = [-16, -8, 0, 8, 16].map((dx) => leaf([150, 250], [150 + dx * 1.6, 290], 6)).join('');
  const corpo =
    `<path d="${tail}" fill="#f4eef6" stroke="#a898c0" stroke-opacity=".5" stroke-width=".4"/>` +
    wingArt(L) +
    wingArt(R) +
    `<path d="${L.edge}${R.edge}" fill="none" stroke="#f6d690" stroke-width="2" stroke-linecap="round"/>` +
    `<ellipse cx="150" cy="226" rx="24" ry="32" fill="url(#${P}-peito)"/>` +
    // As garras recolhidas, amarelas, sob o peito.
    `<path d="M138 252Q136 262 140 268L146 266Q144 258 146 252ZM162 252Q164 262 160 268L154 266Q156 258 154 252Z" fill="#e8b040"/>` +
    `<path d="M138 268l-2 4M141 269l-1 4M144 268l0 4M162 268l2 4M159 269l1 4M156 268l0 4" stroke="#1a1008" stroke-width="1" stroke-linecap="round"/>`;
  const head =
    `<path d="M150 150C164 150 174 160 174 174C174 190 164 200 150 202C136 200 126 190 126 174C126 160 136 150 150 150Z" fill="url(#${P}-cabeca)"/>` +
    `<path d="M130 190Q140 204 150 206Q160 204 170 190Q166 214 150 218Q134 214 130 190Z" fill="#e8e0ee"/>` +
    // O bico visto de frente: a cera amarela e o gancho apontando para baixo, para quem olha.
    `<path d="M141 178Q150 172 159 178L157 184Q150 181 143 184Z" fill="#f6d070"/>` +
    `<path d="M143 183Q150 180 157 183L155 198Q151 208 150 210Q149 208 145 198Z" fill="url(#${P}-bico)"/>` +
    `<path d="M147 185q1 1.4 0 2.6M153 185q-1 1.4 0 2.6" stroke="#4a3018" stroke-width=".8" stroke-linecap="round"/>` +
    // Os olhos âmbar sob a sobrancelha dura.
    `<ellipse cx="137" cy="172" rx="4.2" ry="3.2" fill="#f0b020"/><circle cx="137.4" cy="172" r="1.9" fill="#0a0602"/><circle cx="136.6" cy="171.2" r=".6" fill="#fff"/>` +
    `<ellipse cx="163" cy="172" rx="4.2" ry="3.2" fill="#f0b020"/><circle cx="162.6" cy="172" r="1.9" fill="#0a0602"/><circle cx="161.8" cy="171.2" r=".6" fill="#fff"/>` +
    `<path d="M130 168Q137 164 144 170M170 168Q163 164 156 170" fill="none" stroke="#5a4a6a" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M136 158q4 3 6 8M164 158q-4 3 -6 8M150 154v8" fill="none" stroke="#c8bcd8" stroke-width=".6"/>`;
  const luz =
    `<path d="${L.edge}${R.edge}" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".35" filter="url(#${P}-b2)"/>` +
    `<path d="M128 172Q130 156 150 150Q170 156 172 172" fill="none" stroke="#fff" stroke-width="1.4" stroke-opacity=".8" filter="url(#${P}-b05)"/>` +
    `<ellipse cx="150" cy="234" rx="18" ry="22" fill="${WHITE_GOLD}" fill-opacity=".05" filter="url(#${P}-b6)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="230" rx="110" ry="40" fill="#0b0e26" fill-opacity=".15" filter="url(#${P}-b12)"/>`) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, head) +
    group(`${P}-criatura-luz`, luz);

  const primeiroPlano = `<g filter="url(#${P}-b6)" fill="#fff" fill-opacity=".03"><ellipse cx="40" cy="300" rx="50" ry="10"/><ellipse cx="110" cy="320" rx="40" ry="6"/></g>`;
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="${PEARL}" fill-opacity=".3">${motes(8081, 40, 150, 260, 140, 150, 0.3, 1.1)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const aguia: CardSpec = {
  deck: 'celestial',
  file: '08-aguia-gigante',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'A águia gigante mergulha de frente para quem olha, de asas passando das bordas; montanhas e um castelo minúsculos lá embaixo.',
  draw,
};
