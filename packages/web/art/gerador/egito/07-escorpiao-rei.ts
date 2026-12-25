/**
 * Egito 7, o Escorpião Rei (faixa 3). De frente e de baixo, simétrico, para não se confundir com o Escorpião negro (o 3, visto de cima): as
 * duas pinças erguidas dos lados, armadas em ouro; no meio, a cabeça blindada com a coroa das duas plumas, o disco e os chifres; atrás dela o
 * ventre sobe em anéis e vira a cauda, que se dobra por cima com o ferrão aceso em ametista. A luz é a da tempestade de areia violeta, atrás, e a do veneno.
 */
import { blurs, f, group, motes, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, f2, film, fissure, linear, mirror, move, off, place, radial, ramp, relief, ribbon, spine, type Matrix } from './comum.ts';

const P = 'g07';
const PALM = 'M-8 4C-21 -4 -25 -24 -20 -40C-19 -54 -15 -66 -1 -77C-6 -64 -7 -53 -3 -43C6 -41 13 -32 13 -21C13 -10 10 0 6 4C2 7 -4 7 -8 4Z';
const FINGER = 'M-2 -40C3 -45 8 -51 9 -58C10 -66 8 -73 3 -79C17 -73 24 -58 20 -45C17 -35 12 -28 6 -26C1 -29 -3 -35 -2 -40Z';
const TAIL: readonly Pt[] = [
  [150, 184],
  [184, 184],
  [209, 164],
  [212, 130],
  [190, 101],
  [158, 92],
];
/** A cabeça é estreita: as peças dela foram desenhadas largas e se fecham para o meio. */
const NARROW: Matrix = [0.84, 0, 0, 1, 24, 0];

function draw() {
  const zones = calm(P, '#070310', 0.88);
  const grain = film(`${P}-grao`, 19, 0.12);
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-ceu`, [150, 226], 250, [[0, '#ffd8ff'], [0.14, '#d898ff'], [0.32, '#9a50e0'], [0.52, '#52209a'], [0.78, '#1a0a3a'], [1, '#07030f']])}
${linear(`${P}-chao`, [0, 330], [0, 420], [[0, '#8a4cc8'], [0.28, '#4a2080'], [0.7, '#1c0a38'], [1, '#0a0418']])}
${linear(`${P}-quitina`, [0, 130], [0, 390], [[0, '#2a1840'], [0.45, '#180c28'], [1, '#0a0514']])}
${linear(`${P}-ouro`, [0, 130], [0, 340], [[0, '#ffe8a8'], [0.4, '#e2b04a'], [1, '#8a5a18']])}
${radial(`${P}-ametista`, [0, 0], 7, [[0, '#ffffff'], [0.3, '#e8b0ff'], [0.7, '#9a3ae8'], [1, '#3a0a6a']])}
${relief(`${P}-casca`, { soft: 2.8, height: 7.5, from: 272, elevation: 34, light: '#f0dcff', diffuse: 1.7, ambient: 0.22, spec: 1.1, shine: 20, specColor: '#d8a0ff' })}
${relief(`${P}-fina`, { soft: 1.3, height: 3.6, from: 272, elevation: 36, light: '#f0dcff', diffuse: 1.7, ambient: 0.22, spec: 1, shine: 16, specColor: '#d8a0ff' })}
${relief(`${P}-joia`, { soft: 1.7, height: 5.4, from: 262, elevation: 36, light: '#fff4e0', diffuse: 1.5, ambient: 0.2, spec: 1.25, shine: 18, specColor: '#ffe8c0' })}
${relief(`${P}-debaixo`, { soft: 2.8, height: 8, from: 96, elevation: 22, light: '#000000', diffuse: 0, ambient: 0, spec: 0.9, shine: 12, specColor: '#ff9a4a' })}
<filter id="${P}-tempestade" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".009 .02" numOctaves="5" seed="41"/><feColorMatrix type="matrix" values="0 0 0 0 .05  0 0 0 0 .02  0 0 0 0 .1  0 3.6 0 0 -1.6"/></filter>
<filter id="${P}-dunas" filterUnits="userSpaceOnUse" x="0" y="320" width="300" height="100" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .1" numOctaves="3" seed="8" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.3" result="h"/><feDiffuseLighting in="h" surfaceScale="8" diffuseConstant="1.45" lighting-color="#fff"><feDistantLight azimuth="268" elevation="36"/></feDiffuseLighting></filter>`;

  // ---- o deserto na tempestade: três pirâmides na contraluz e os pilonos caídos
  const pyramid = (x: number, y: number, h: number, c0: string, c1: string): string => el(`M${x} ${y - h}L${x - h * 0.86} ${y}H${x + h * 0.2}Z`, `fill="${c0}"`) + el(`M${x} ${y - h}L${x + h * 0.86} ${y}H${x + h * 0.2}Z`, `fill="${c1}"`) + el(`M${x} ${y - h}L${x - h * 0.86} ${y}`, 'stroke="#e8b0ff" stroke-width=".8" stroke-opacity=".5" fill="none"');
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" filter="url(#${P}-tempestade)" opacity=".6"/>` +
    `<g opacity=".7">${pyramid(236, 332, 118, '#5a2a94', '#2e1258')}</g>${pyramid(62, 336, 152, '#45207a', '#1e0c40')}` +
    `<ellipse cx="150" cy="330" rx="190" ry="26" fill="#c890ff" fill-opacity=".34" filter="url(#${P}-b12)"/>`;
  const meio =
    `<rect y="328" width="300" height="92" fill="url(#${P}-chao)"/><rect y="328" width="300" height="92" filter="url(#${P}-dunas)" style="mix-blend-mode:multiply" opacity=".55"/>` +
    `<path d="M0 334Q80 322 150 331T300 330V322H0Z" fill="#8a4ac0" fill-opacity=".35" filter="url(#${P}-b3)"/>` +
    zones.body;

  // ---- as peças
  const both = (fn: (flip: boolean) => string): string => fn(false) + fn(true);
  const X = (d: string, flip: boolean): string => (flip ? mirror(d, 150) : d);
  const seg = (a: Pt, b: Pt, wa: number, wb: number): string => ribbon(spine([a, b], 14), (u) => (wa + (wb - wa) * u) * (0.74 + 0.4 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12))));
  const chitin = (d: string, filter = 'casca'): string => el(d, `fill="url(#${P}-quitina)" filter="url(#${P}-${filter})"`);
  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro)" filter="url(#${P}-joia)"`);
  const gemAt = (x: number, y: number, s: number): string => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(9 * s)}" fill="#b050ff" fill-opacity=".5" filter="url(#${P}-b2)"/><g transform="translate(${f2(x)} ${f2(y)}) scale(${s})"><circle r="6.2" fill="#ffe0a0"/><circle r="4.8" fill="url(#${P}-ametista)"/><ellipse cx="-1.4" cy="-1.8" rx="1.5" ry="1" fill="#fff"/></g>`;

  // As fileiras de grânulos da quitina: contas pequenas, com relevo próprio, ao longo de uma quilha.
  const beads = (pts: readonly Pt[], n: number, s0: number, s1 = s0): string =>
    spine(pts, n).map((k) => { const q = s0 + (s1 - s0) * k.u; const [x, y] = k.p; return `M${f2(x - q)} ${f2(y)}C${f2(x - q)} ${f2(y - q * 1.4)} ${f2(x + q)} ${f2(y - q * 1.4)} ${f2(x + q)} ${f2(y)}C${f2(x + q)} ${f2(y + q * 1.3)} ${f2(x - q)} ${f2(y + q * 1.3)} ${f2(x - q)} ${f2(y)}Z`; }).join('');
  const grit = (d: string): string => el(d, `fill="#6a48a0" filter="url(#${P}-fina)"`);
  const spikes = (pts: readonly Pt[], n: number, side: number, len: number): string =>
    spine(pts, n + 2).slice(1, -1).map((k) => `M${off(k, 0, -1.8).map(f2).join(' ')}L${off(k, side * len, 1.4).map(f2).join(' ')}L${off(k, 0, 1.8).map(f2).join(' ')}Z`).join('');

  // As pernas: quatro de cada lado, arqueadas, com joelheiras de ouro.
  const LEGS: readonly (readonly Pt[])[] = [
    [[104, 262], [66, 270], [33, 268], [18, 316]],
    [[108, 272], [62, 298], [32, 308], [22, 356]],
    [[110, 284], [74, 320], [48, 334], [40, 382]],
    [[118, 292], [96, 338], [80, 358], [80, 398]],
  ];
  const legs = both((flip) => LEGS.map((leg) => {
    let out = '';
    const W = [8, 7, 5.4, 1.2];
    for (let i = leg.length - 2; i >= 0; i--) out += chitin(X(seg(leg[i]!, leg[i + 1]!, W[i]!, W[i + 1]!), flip), 'fina');
    out += chitin(X(spikes([leg[1]!, leg[2]!].map(([x, y]): Pt => [x, y - 4]), 4, -1, 8) + spikes([leg[2]!, leg[3]!].map(([x, y]): Pt => [x - 2, y]), 5, 1, 6.4), flip), 'fina');
    for (let i = 1; i < leg.length - 1; i++) {
      const [x, y] = leg[i]!;
      out += gold(X(move('M-7 -4C-3 -8 4 -8 7 -4L6 4C2 7 -3 7 -6 4Z', place(x, y, i === 1 ? 24 : -30, 0.92 - i * 0.12)), flip));
    }
    return out;
  }).join(''));

  // A cauda, em anéis que crescem para quem olha, com cintas de ouro; e o ferrão.
  const ks = spine(TAIL, 101);
  const tw = ramp([[0, 14.6], [0.5, 14], [1, 14.6]]);
  const cuts = [0, 0.18, 0.38, 0.6, 0.82, 1];
  let tail = '';
  for (let i = 0; i < 5; i++) {
    const [a, b] = [Math.round(cuts[i]! * 100), Math.round(cuts[i + 1]! * 100)];
    const part = ks.slice(a, b + 1);
    const local = part.map((k, j) => ({ ...k, u: j / (part.length - 1) }));
    tail += chitin(ribbon(local, (u) => tw((a + (b - a) * u) / 100) * (0.76 + 0.32 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)))));
    for (const s of [-0.45, 0.45]) {
      const keel = part.slice(3, -3).map((k, j) => `${j ? 'L' : 'M'}${off(k, s * tw(k.u)).map(f2).join(' ')}`).join('');
      tail += el(keel, 'fill="none" stroke="#080412" stroke-width="1.8" stroke-opacity=".7"') + el(keel, 'fill="none" stroke="#d8a0ff" stroke-width=".7" stroke-opacity=".6" stroke-dasharray="1.4 1.6" transform="translate(-.4 -.9)"');
    }
    if (i) {
      const c = Math.round(cuts[i]! * 100);
      // A cinta abraça o cilindro: as bordas são arcos, e não cortes retos.
      const k = ks[c]!;
      const w = tw(k.u) * 0.9;
      const q = (side: number, along: number): string => off(k, side * w, along).map(f2).join(' ');
      tail += el(`M${q(-1, -4)}Q${q(0, 1.6)} ${q(1, -4)}L${q(1, 3)}Q${q(0, 9)} ${q(-1, 3)}Z`, `fill="#c0842c" filter="url(#${P}-joia)"`);
    }
  }
  const T = place(158, 93, -86, 1.36, true);
  const TELSON = 'M-8 1C-13 -6 -12 -18 -4 -23C2 -28 12 -30 20 -27C26 -25 29 -20 30 -13C25 -17 20 -18 15 -15C10 -11 12 -5 8 2C4 6 -4 6 -8 1Z';
  const tipT = at(T, [30, -13]);
  const sting =
    chitin(move(TELSON, T)) +
    el(move('M-9 -1C-12 -6 -11 -12 -8 -15C-3 -10 4 -8 11 -9C10 -5 9 0 7 3C3 6 -5 5 -9 -1Z', T), `fill="#b87a28" filter="url(#${P}-joia)"`) +
    `<circle cx="${f2(tipT[0])}" cy="${f2(tipT[1])}" r="26" fill="#b050ff" fill-opacity=".5" filter="url(#${P}-b6)"/>` +
    el(move('M17 -28C25 -26 29 -20 30 -13C25 -17 20 -18 16 -16C17 -20 17 -24 17 -28Z', T), `fill="#c878ff" filter="url(#${P}-b1)"`) +
    el(move('M20 -26C26 -24 29 -19 30 -13C26 -17 22 -18 18 -17.4C19 -20 20 -23 20 -26Z', T), 'fill="#f4e0ff"') +
    `<path d="M${f2(tipT[0])} ${f2(tipT[1])}C${f2(tipT[0] + 3)} ${f2(tipT[1] + 5)} ${f2(tipT[0] + 2.6)} ${f2(tipT[1] + 9)} ${f2(tipT[0])} ${f2(tipT[1] + 9)}C${f2(tipT[0] - 2.6)} ${f2(tipT[1] + 9)} ${f2(tipT[0] - 3)} ${f2(tipT[1] + 5)} ${f2(tipT[0])} ${f2(tipT[1])}Z" fill="#f4e0ff"/>`;

  // O ventre: sete anéis que sobem atrás da coroa e se estreitam até a raiz da cauda, cada um com o fio de ouro na borda.
  let back = '';
  for (let i = 6; i >= 0; i--) {
    const [y, w] = [232 - i * 9.4, 49 - i * 2.7 - Math.max(0, i - 4) * 2];
    back += chitin(`M${f(150 - w)} ${f(y + 22)}C${f(150 - w - 2)} ${f(y + 4)} ${f(150 - w * 0.6)} ${f(y - 9)} 150 ${f(y - 10)}C${f(150 + w * 0.6)} ${f(y - 9)} ${f(150 + w + 2)} ${f(y + 4)} ${f(150 + w)} ${f(y + 22)}Z`);
    const edge = `M${f(150 - w * 0.94)} ${f(y + 9)}C${f(150 - w * 0.7)} ${f(y - 4)} ${f(150 - w * 0.4)} ${f(y - 7.4)} 150 ${f(y - 7.6)}C${f(150 + w * 0.4)} ${f(y - 7.4)} ${f(150 + w * 0.7)} ${f(y - 4)} ${f(150 + w * 0.94)} ${f(y + 9)}`;
    back += `<g filter="url(#${P}-joia)">${el(edge, 'fill="none" stroke="#c0842c" stroke-width="2.2"')}</g>`;
    for (const sd of [-1, 1]) back += grit(beads([[150 + sd * w * 0.5, y - 2.4], [150 + sd * w * 0.82, y + 5.4]], 4, 1.1));
  }

  // Os braços e as pinças, com a manopla de ouro.
  const CLAW = place(56, 246, -4, 1.18);
  const arms = both((flip) => {
    const A = (d: string): string => X(d, flip);
    const c = (d: string): string => A(move(d, CLAW));
    return (
      chitin(A(seg([116, 274], [84, 290], 11, 11.6))) +
      chitin(A(seg([86, 291], [56, 268], 11.6, 13))) +
      gold(A(move('M-12 -5C-5 -11 6 -11 12 -5L10 7C4 11 -5 11 -10 7Z', place(85, 291, 14, 0.94)))) +
      gold(A(move('M-13 -5C-5 -11 6 -11 13 -5L11 6C4 10 -5 10 -11 6Z', place(56, 262, 4, 0.92)))) +
      chitin(c(FINGER)) +
      chitin(c(PALM)) +
      grit(c(beads([[-19, -42], [-17.4, -54], [-12, -65], [-4, -74]], 13, 1.5, 0.8) + beads([[14.6, -36], [18, -46], [16, -58], [9, -70]], 12, 1.4, 0.8) + beads([[-12, -44], [-11.4, -54], [-8, -64]], 8, 1.1, 0.7))) +
      grit(A(beads([[112, 268], [100, 276], [92, 283]], 6, 1.4) + beads([[79, 282], [70, 274], [63, 268]], 6, 1.5)))
    );
  });
  const teethLine = (pts: readonly Pt[], side: number, n: number): string =>
    spine(pts, n + 2).slice(1, -1).map((k) => { const [a, b, t] = [off(k, 0, -1.7), off(k, 0, 1.7), off(k, side * 2.8)]; return `M${a.map(f2).join(' ')}L${t.map(f2).join(' ')}L${b.map(f2).join(' ')}Z`; }).join('');
  const armor = both((flip) => {
    const c = (d: string): string => X(move(d, CLAW), flip);
    const g = at(CLAW, [-4, -21]);
    return (
      el(c(teethLine([[-2.6, -45], [-6, -54], [-5, -64], [-1, -76]], 1, 7) + teethLine([[0, -42], [8, -50], [9.4, -60], [4, -77]], -1, 7)), 'fill="#e8d0ff"') +
      gold(c('M-19 -8C-23 -20 -22 -32 -17 -42C-12 -37 -8 -35 -4 -36C4 -37 10 -30 10.6 -21C11 -12 8 -4 4 1C-4 4 -14 1 -19 -8Z')) +
      el(c('M-15.6 -9C-19 -19 -18.4 -28 -15 -36C-10 -32.4 -7 -31.4 -3.6 -32C3 -32.4 7 -27 7.4 -20.6C7.6 -13 5.6 -7 2.4 -2.6C-4 -0.6 -11 -2 -15.6 -9Z'), 'fill="#1a3488"') +
      el(c('M-15 -14L6 -16M-17 -20L7 -22M-16.6 -26L6 -27M-15 -31L2 -31'), 'fill="none" stroke="#6aa0ff" stroke-width=".8" stroke-opacity=".45"') +
      gold(c('M-4 -30L-2 -23L4 -21L-2 -18L-4 -8L-6 -18L-12 -21L-6 -23Z')) +
      gemAt(flip ? 300 - g[0] : g[0], g[1], 0.72)
    );
  });

  // ---- a cabeça: o escudo largo com o sol alado de ouro, os olhos em conta, as quelíceras
  const slim = (d: string): string => move(d, NARROW);
  const SHIELD = slim('M150 226C126 222 106 226 97 238C91 250 94 268 104 280C114 290 130 291 142 287C146 285 154 285 158 287C170 291 186 290 196 280C206 268 209 250 203 238C194 226 174 222 150 226Z');
  const jaw = 'M147 282C136 276 122 279 118 291C116 303 122 314 132 321C137 325 140 330 140 337C146 330 148 321 145.6 313C149 307 150 298 149 290Z';
  const jawTip = 'M124 308C127 314 131 319 136 323C139 326.6 140 331 140 337C146 330 148 321 145.4 313.6C138 316 130 313.6 124 308Z';
  // As asas do sol gravado, em três fileiras curtas, presas à testa.
  let sunWing = '';
  for (const [row, len, y] of [[0, 46, 236], [1, 37, 241], [2, 27, 246]] as const) {
    for (let i = 0; i < 6 - row; i++) {
      const x0 = 142 - i * 1.4;
      sunWing += `M${f(x0)} ${y - 1 + i * 0.6}Q${f(x0 - len * 0.5)} ${f(y - 6 + i * 2)} ${f(150 - len + i * 4.4)} ${f(y - 3 + i * 2.9)}Q${f(x0 - len * 0.5)} ${f(y - 1.6 + i * 2.4)} ${f(x0)} ${f(y + 1.4 + i * 0.6)}Z`;
    }
  }
  const face =
    chitin(SHIELD) +
    // As quilhas do escudo, em grânulos: a da testa, a da órbita e a da borda.
    both((flip) => grit(X(slim(beads([[146, 256], [128, 253], [112, 246], [104, 240]], 12, 1.7, 1.1) + beads([[127, 276], [122, 266], [126, 257]], 7, 1.2) + beads([[98, 252], [100, 264], [108, 274], [122, 280]], 12, 1, 1.4) + beads([[133, 279], [146, 276]], 5, 1.1)), flip))) +
    both((flip) => gold(X(slim(sunWing), flip))) +
    // A borda de ouro da frente do escudo.
    gold(slim('M99 262C102 272 110 281 122 283.6C132 285.4 140 283 146 281.6C149 281 151 281 154 281.6C160 283 168 285.4 178 283.6C190 281 198 272 201 262L203 266C200 278 190 287 178 289C168 290.6 160 288 154 286.4C151 285.8 149 285.8 146 286.4C140 288 132 290.6 122 289C110 287 100 278 97 266Z')) +
    both((flip) => chitin(X(jaw, flip))) +
    both((flip) => el(X(jawTip, flip), `fill="#0c0616" filter="url(#${P}-fina)"`)) +
    both((flip) => gold(X('M118.4 294C118 284 128 278.6 140 281L147.4 284.4L147 290C136 285 124 287 121.6 298C119.6 297.6 118.6 296 118.4 294Z', flip))) +
    both((flip) => el(X('M124 300C130 306 138 308 146 305M122.6 296C128 301 138 303 147 299', flip), `fill="none" stroke="url(#${P}-ouro)" stroke-width="1.2" stroke-opacity=".9"`)) +
    // O disco no meio, de cornalina.
    gold('M150 230C156.6 230 161 235 161 241.4C161 248 156.6 253 150 253C143.4 253 139 248 139 241.4C139 235 143.4 230 150 230Z') +
    el('M150 233.4C154.6 233.4 157.8 237 157.8 241.4C157.8 246 154.6 249.6 150 249.6C145.4 249.6 142.2 246 142.2 241.4C142.2 237 145.4 233.4 150 233.4Z', `fill="#c8402a" filter="url(#${P}-joia)"`);
  // Os olhos: os dois do meio, em conta, sob um anel de quitina, e três de cada lado, na quina do escudo.
  const bead = (x: number, y: number, s: number): string =>
    `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(5.8 * s)}" fill="#0a0414"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(9 * s)}" fill="#c060ff" fill-opacity=".55" filter="url(#${P}-b2)"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(4.4 * s)}" fill="#b860ff"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(2.6 * s)}" fill="#ffffff" filter="url(#${P}-b05)"/>`;
  const eyes = both((flip) => ([[136, 264, 1.12], [107, 258, 0.6], [109, 267, 0.56], [115, 274.6, 0.5]] as const).map(([x, y, s]) => bead(at(NARROW, [flip ? 300 - x : x, 0])[0], y, s)).join(''));

  // ---- a coroa
  // As duas plumas altas e retas, de ponta redonda, o disco entre os chifres e a naja na frente da faixa: a coroa dos deuses reis.
  const tall = (flip: boolean): string => {
    const x = flip ? 158.6 : 141.4;
    const k = place(x, 206, flip ? 3.4 : -3.4);
    let ribs = '';
    for (let i = 0; i < 13; i++) ribs += `M0 ${f2(-6 - i * 3.9)}L-5.4 ${f2(-9 - i * 3.9)}M0 ${f2(-6 - i * 3.9)}L5.4 ${f2(-9 - i * 3.9)}`;
    return (
      gold(move('M-6 0C-8.4 -18 -9 -38 -7.6 -48C-6.6 -56 -3 -59 0 -59C3 -59 6.6 -56 7.6 -48C9 -38 8.4 -18 6 0Z', k)) +
      el(move('M-3.6 -3C-5.6 -20 -6.2 -38 -5.2 -46.6C-4.4 -53 -2 -55.4 0 -55.4C2 -55.4 4.4 -53 5.2 -46.6C6.2 -38 5.6 -20 3.6 -3Z', k), 'fill="#1c3f9a"') +
      el(move(ribs, k), 'fill="none" stroke="#7ab0ff" stroke-width=".9" stroke-opacity=".75"') +
      el(move('M0 -2V-55', k), 'stroke="#e2b04a" stroke-width="1.5"')
    );
  };
  const crown =
    both(tall) +
    gold('M143 208C126 206 117 192 122 175C123 170 126 167 128 165C127 173 126.6 182 130.6 189C135 197 143 199.4 150 199.4C157 199.4 165 197 169.4 189C173.4 182 173 173 172 165C174 167 177 170 178 175C183 192 174 206 157 208Z') +
    `<circle cx="150" cy="184" r="19" fill="#ff7a3a" fill-opacity=".4" filter="url(#${P}-b3)"/>` +
    gold('M150 170C158 170 164 176.4 164 184C164 191.6 158 198 150 198C142 198 136 191.6 136 184C136 176.4 142 170 150 170Z') +
    el('M150 173C156.4 173 161 178 161 184C161 190 156.4 195 150 195C143.6 195 139 190 139 184C139 178 143.6 173 150 173Z', `fill="#d8462a" filter="url(#${P}-joia)"`) +
    // A faixa.
    gold('M119 212C130 208 140 206.6 150 206.6C160 206.6 170 208 181 212L184 225C172 220 161 218.4 150 218.4C139 218.4 128 220 116 225Z') +
    el('M121.6 217C131 213.6 141 212.4 150 212.4C159 212.4 169 213.6 178.4 217', 'fill="none" stroke="#1a9a90" stroke-width="4.4" stroke-dasharray="4.4 1.6"') +
    el('M124 216.4C132 213.6 141 212.4 150 212.4C159 212.4 168 213.6 176 216.4', 'fill="none" stroke="#c8402a" stroke-width="4.4" stroke-dasharray="2 10" stroke-dashoffset="-1"') +
    // A naja, erguida na frente da faixa.
    `<g transform="translate(150 224) scale(.62) translate(-150 -218)">` +
    gold('M140 218C134 206 132 194 138 185C142 179 146 177 150 177C154 177 158 179 162 185C168 194 166 206 160 218Z') +
    el('M143.6 214C139 204 138 195 141.6 188.6C144 184.6 147 183 150 183C153 183 156 184.6 158.4 188.6C162 195 161 204 156.4 214Z', 'fill="#1c3f9a"') +
    el('M140.8 192.4H159.2M140.6 200H159.4M142 207.6H158', 'stroke="#e2b04a" stroke-width="2.4"') +
    gold('M150 186C147 186 144.6 183 143.8 179.4C142.6 175 143.4 170.4 146.4 168C148.6 166.6 151.4 166.6 153.6 168C156.6 170.4 157.4 175 156.2 179.4C155.4 183 153 186 150 186Z') +
    el('M144.6 172.4L148 175L144.8 176.4ZM155.4 172.4L152 175L155.2 176.4Z', 'fill="#e8301a"') +
    '</g>';

  // As rachaduras acesas do poder, na quitina do escudo e das pinças.
  const veins = both((flip) => [fissure(73, at(CLAW, [-16, -48]), -78, 28, 2.6, 1), fissure(75, at(CLAW, [16, -44]), -86, 28, 2.4, 1)].map((d) => X(d, flip)).join('')).toString();
  const detalhe =
    el(veins, `fill="#b050ff" stroke="#b050ff" stroke-width="3" stroke-opacity=".6" filter="url(#${P}-b2)"`) + el(veins, 'fill="#f0d0ff"') + eyes;

  const under = both((flip) => [SHIELD, move(PALM, CLAW), seg([86, 291], [56, 268], 11.6, 13)].map((d) => el(X(d, flip), `fill="#000" filter="url(#${P}-debaixo)"`)).join(''));
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="356" rx="118" ry="17" fill="#040108" fill-opacity=".8" filter="url(#${P}-b6)"/>`) +
    group(`${P}-criatura-corpo`, legs + tail + back + sting + arms + armor + face + crown) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, `<g style="mix-blend-mode:screen" opacity=".5">${under}</g>`);

  // ---- em primeiro plano: escorpiões menores na areia, em silhueta, e a poeira
  const minor = (x: number, y: number, deg: number, s: number): string => {
    const k = place(x, y, deg, s);
    return el(move('M0 -10C4 -10 5 -4 5 2C5 8 3 12 0 13C-3 12 -5 8 -5 2C-5 -4 -4 -10 0 -10Z', k), `fill="#3a2058" filter="url(#${P}-fina)"`) + el(move('M-4 -8L-9 -14L-6 -21M4 -8L9 -14L6 -21M-5 -3L-13 -6L-16 -2M5 -3L13 -6L16 -2M-5 2L-13 3L-16 8M5 2L13 3L16 8M-4 7L-11 11L-12 17M4 7L11 11L12 17M0 12C1 20 8 24 13 19C16 15 14 10 10 10', k), `fill="none" stroke="#2e1848" stroke-width="${f(2.4 * s)}" stroke-linecap="round" stroke-linejoin="round"`);
  };
  const primeiroPlano = minor(120, 392, 24, 0.7) + minor(168, 404, -30, 0.56) + minor(36, 404, 60, 0.62);
  const dust = `<g fill="#f0d8ff">${motes(71, 90, 150, 240, 140, 130, 0.3, 1.1)}</g><g fill="#c070ff" filter="url(#${P}-b1)">${motes(72, 30, 150, 220, 130, 120, 0.8, 2)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: dust + grain.body };
}

export const escorpiaoRei: CardSpec = {
  deck: 'egito',
  file: '07-escorpiao-rei',
  key: '07',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'O Escorpião Rei: de frente, pinças erguidas armadas em ouro, coroa de duas plumas com o disco entre os chifres, o ventre em anéis que vira a cauda dobrada por cima com o ferrão aceso em ametista.',
  draw,
};
