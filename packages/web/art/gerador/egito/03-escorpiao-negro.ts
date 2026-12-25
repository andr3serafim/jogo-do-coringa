/**
 * Egito 3, o Escorpião negro (faixa 1). Visto de cima na areia do deserto, em diagonal, com as pinças abertas e a cauda enrolada à esquerda,
 * o ferrão apontado para a frente. O corpo é de obsidiana, com um fio de céu frio no dorso; a luz é a de uma lamparina de barro caída na areia,
 * embaixo à esquerda, rasante: acende as ondas da areia em laranja e joga a sombra comprida para o alto.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { at, calm, el, f2, film, linear, mirror, move, off, place, radial, ramp, relief, ribbon, spine, type Matrix } from './comum.ts';

const P = 'g03';
const M: Matrix = place(168, 232, 21, 0.96);
const LAMP: Pt = [114, 382];
/** A cauda, em coordenadas da carta: da ponta do abdome ao começo da vesícula. */
const TAIL: readonly Pt[] = [
  [138, 306],
  [113, 338],
  [77, 348],
  [44, 322],
  [33, 284],
  [42, 248],
];

const m = (d: string): string => move(d, M);

const CARAPACE = 'M-14 -37C-6 -40 6 -40 14 -37C20 -30 24 -12 24 1C12 6 -12 6 -24 1C-24 -12 -20 -30 -14 -37Z';
/** As sete placas do dorso: `y` do alto, altura e meia-largura. */
const TERGITES: readonly (readonly [number, number, number])[] = [
  [1, 11, 25],
  [11, 12, 28],
  [22, 13, 30],
  [34, 14, 31],
  [47, 14, 30],
  [60, 14, 27],
  [73, 17, 22],
];

/** A pinça (quela), com a base na origem e os dedos para cima: a palma com o dedo fixo, e o dedo móvel. */
const PALM = 'M-7 2C-18 -5 -20 -24 -14 -37C-13 -50 -10 -61 0 -70C-3 -59 -3 -49 0 -40C7 -37 12 -29 12 -20C12 -10 9 -1 5 2C2 4 -4 4 -7 2Z';
const FINGER = 'M1 -37C5 -42 8 -48 9 -54C10 -61 9 -66 5 -72C16 -67 21 -54 18 -43C16 -34 11 -27 6 -25C2 -28 0 -33 1 -37Z';

function draw() {
  const r = rng(303);
  const zones = calm(P, '#0a0402', 0.88);
  const grain = film(`${P}-grao`, 9, 0.12);
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-areia`, [112, 312], 330, [[0, '#ffc070'], [0.22, '#f59040'], [0.42, '#d8682a'], [0.6, '#8a3a18'], [0.8, '#32120a'], [1, '#120604']])}
${radial(`${P}-lampada`, LAMP, 120, [[0, '#fff0b8', 0.95], [0.18, '#ffb84a', 0.6], [0.5, '#ff7a1a', 0.22], [1, '#ff6a10', 0]])}
${linear(`${P}-negro`, at(M, [-40, 60]), at(M, [40, -60]), [[0, '#1e1518'], [0.4, '#121017'], [1, '#0b0c14']])}
${linear(`${P}-perna`, [90, 330], [250, 160], [[0, '#24161a'], [0.4, '#141016'], [1, '#0c0c14']])}
${relief(`${P}-casca`, { soft: 2.6, height: 6.5, from: 128, elevation: 32, light: '#ffcf9a', diffuse: 2, ambient: 0.35, spec: 0.95, shine: 24, specColor: '#ff9a4a' })}
${relief(`${P}-ceu`, { soft: 2.2, height: 6, from: 300, elevation: 38, light: '#000000', diffuse: 0, ambient: 0, spec: 1.15, shine: 26, specColor: '#a8c4ff' })}
${relief(`${P}-fogo`, { soft: 2, height: 6, from: 62, elevation: 24, light: '#000000', diffuse: 0, ambient: 0, spec: 1.3, shine: 16, specColor: '#ff9a3a' })}
${linear(`${P}-chama`, [0, -46], [0, 6], [[0, '#ff6a14', 0], [0.3, '#ff8a24', 0.75], [0.62, '#ffc858'], [1, '#fff4cc']])}
${relief(`${P}-fina`, { soft: 1.2, height: 3.2, from: 128, elevation: 34, light: '#ffcf9a', diffuse: 2, ambient: 0.35, spec: 0.9, shine: 18, specColor: '#ff9a4a' })}
${relief(`${P}-barro`, { soft: 3, height: 7, from: 330, elevation: 36, light: '#ffdca8', diffuse: 1.5, ambient: 0.15, spec: 0.45, shine: 9, specColor: '#ffd8a0' })}
${relief(`${P}-seixo`, { soft: 3, height: 7, from: 128, elevation: 36, light: '#ffdca8', diffuse: 1.5, ambient: 0.15, spec: 0.2, shine: 8, grain: { freq: '.2', amount: 0.4, seed: 3 } })}
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .062" numOctaves="3" seed="17" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.25" result="h"/><feDiffuseLighting in="h" surfaceScale="9" diffuseConstant="1.3" lighting-color="#ffffff"><feDistantLight azimuth="118" elevation="48"/></feDiffuseLighting></filter>
<filter id="${P}-graos" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .8  0 0 0 0 .5  0 3.4 0 0 -1.95"/></filter>`;

  // ---- a areia: ondas do vento, rasantes, e os grãos
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-areia)"/>` +
    `<g style="mix-blend-mode:multiply" opacity=".62" transform="rotate(-14 150 210) translate(-45 -60) scale(1.32)"><rect width="300" height="420" filter="url(#${P}-ondas)"/></g>` +
    `<rect width="300" height="420" filter="url(#${P}-graos)" opacity=".34" style="mix-blend-mode:overlay"/>` +
    `<rect width="300" height="420" fill="url(#${P}-lampada)" style="mix-blend-mode:screen"/>`;
  // O rastro: a marca das patas e da cauda, vindo de baixo.
  let tracks = '';
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const x = 210 - u * 60;
    const y = 412 - u * 92;
    for (const s of [-1, 1]) tracks += `M${f(x + s * (20 + (i % 3) * 5))} ${f(y + s * 9)}l${f(2.4 * s)} -2.4`;
  }
  const meio = el(tracks, 'fill="none" stroke="#5a2008" stroke-width="1.8" stroke-linecap="round" stroke-opacity=".55"') + zones.body;

  // ---- as pernas: quatro de cada lado, em quatro segmentos com as juntas dobradas
  const seg = (a: Pt, b: Pt, wa: number, wb: number): string => {
    const ks = spine([a, b], 12);
    return ribbon(ks, (u) => (wa + (wb - wa) * u) * (0.72 + 0.42 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12))));
  };
  const LEGS: readonly (readonly Pt[])[] = [
    [[20, -24], [40, -40], [58, -46], [74, -62], [84, -72]],
    [[23, -14], [48, -20], [70, -14], [88, -24], [98, -30]],
    [[24, -4], [50, 6], [72, 22], [88, 38], [98, 42]],
    [[23, 2], [46, 24], [62, 50], [72, 78], [80, 90]],
  ];
  const RAISED: readonly Pt[] = [[24, -4], [50, -2], [73, 5], [90, 6], [101, 1]];
  const W = [4.6, 4, 3, 1.9, 0.6];
  const legs: string[] = [];
  for (const flip of [true, false]) {
    // A terceira pata deste lado se ergue, para o ferrão ficar sozinho na areia clara.
    for (const leg of flip ? LEGS.map((l, i) => (i === 2 ? RAISED : l)) : LEGS) {
      const pts = leg.map(([x, y], i): Pt => at(M, [flip ? -x + (i > 2 ? 3 : 0) : x, y + (flip ? 4 : 0)]));
      for (let i = pts.length - 2; i >= 0; i--) legs.push(seg(pts[i]!, pts[i + 1]!, W[i]!, W[i + 1]!));
    }
  }
  const pernas = legs.map((d) => el(d, `fill="url(#${P}-perna)" filter="url(#${P}-fina)"`)).join('');

  // ---- as pinças
  const arm = (pts: readonly Pt[], deg: number, s: number, flip: boolean): string[] => {
    const q = pts.map((p) => at(M, p));
    const k = place(q.at(-1)![0], q.at(-1)![1], deg, s, flip);
    return [seg(q[0]!, q[1]!, 5.6, 5.4), seg(q[1]!, q[2]!, 6, 6.6), move(FINGER, k), move(PALM, k)];
  };
  const claws = [...arm([[-15, -30], [-38, -44], [-42, -68]], 24, 0.98, false), ...arm([[15, -30], [40, -42], [54, -62]], 40, 0.98, true)];
  const pincas = claws.map((d) => el(d, `fill="url(#${P}-negro)" filter="url(#${P}-casca)"`)).join('');

  // ---- o corpo e a cauda
  const plates = TERGITES.map(([y, h, w]) => m(`M${-w} ${y + 2}C${-w * 0.5} ${y - 3} ${w * 0.5} ${y - 3} ${w} ${y + 2}C${w + 2} ${y + h * 0.5} ${w} ${y + h} ${w - 2.4} ${y + h + 2}C${w * 0.5} ${y + h + 5} ${-w * 0.5} ${y + h + 5} ${-w + 2.4} ${y + h + 2}C${-w} ${y + h} ${-w - 2} ${y + h * 0.5} ${-w} ${y + 2}Z`)).reverse();
  const ks = spine(TAIL, 101);
  const tailW = ramp([[0, 11.4], [0.5, 10.6], [1, 9.6]]);
  const segs: string[] = [];
  const keels: string[] = [];
  const cuts = [0, 0.15, 0.32, 0.5, 0.7, 0.98];
  for (let i = 0; i < 5; i++) {
    const [a, b] = [Math.round(cuts[i]! * 100), Math.round(cuts[i + 1]! * 100)];
    const part = ks.slice(a, b + 1);
    segs.push(ribbon(part.map((k, j) => ({ ...k, u: j / (part.length - 1) })), (u) => tailW((a + (b - a) * u) / 100) * (0.74 + 0.34 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)))));
    for (const s of [-0.42, 0.42]) keels.push(part.slice(2, -2).map((k, j) => `${j ? 'L' : 'M'}${off(k, s * tailW(k.u)).map(f2).join(' ')}`).join(''));
  }
  // A vesícula e o ferrão, na ponta da cauda, dobrados para a frente.
  const T = place(ks.at(-1)!.p[0], ks.at(-1)!.p[1], 25, 1.12);
  const TELSON = move('M-7 2C-12 -5 -11 -17 -3 -22C2 -27 9 -33 20 -34C28 -34 34 -30 38 -24C30 -27 24 -26 19 -22C14 -17 12 -8 7 1C3 5 -4 5 -7 2Z', T);
  const body = [...segs.slice().reverse(), TELSON, ...plates, m(CARAPACE)];
  const chelicerae = [m('M-9 -36C-12 -44 -8 -50 -3 -50C-1 -46 -1 -40 -2 -36Z'), m(mirror('M-9 -36C-12 -44 -8 -50 -3 -50C-1 -46 -1 -40 -2 -36Z', 0))];
  const corpo = pernas + chelicerae.map((d) => el(d, `fill="url(#${P}-negro)" filter="url(#${P}-fina)"`)).join('') + pincas + body.map((d) => el(d, `fill="url(#${P}-negro)" filter="url(#${P}-casca)"`)).join('');

  // ---- o detalhe: quilhas, grânulos, os olhos do meio, os dentes das pinças
  let bumps = '';
  for (let i = 0; i < 150; i++) {
    const y = between(r, -32, 82);
    const w = y < 0 ? 18 : 25;
    const [a, b] = at(M, [between(r, -w, w), y]);
    bumps += `M${f2(a)} ${f2(b)}h.01`;
  }
  const teeth: string[] = [];
  for (const [deg, i, flip] of [[24, 0, false], [40, 1, true]] as const) {
    const q = at(M, i ? [54, -62] : [-42, -68]);
    const k = place(q[0], q[1], deg, 0.98, flip);
    // Os dentes seguem o fio de dentro de cada dedo.
    const inner = (pts: readonly Pt[], side: number): void => {
      for (const n of spine(pts, 9).slice(1, -1)) {
        const [x0, y0] = off(n, 0, -1.3);
        const [x1, y1] = off(n, side * 1.9);
        const [x2, y2] = off(n, 0, 1.3);
        teeth.push(move(`M${f2(x0)} ${f2(y0)}L${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}Z`, k));
      }
    };
    inner([[0.4, -41], [-2.6, -50], [-2, -60], [0, -69]], 1);
    inner([[2, -38], [8, -47], [9.4, -57], [6, -70]], -1);
  }
  // O céu frio pega o que está longe da chama; perto dela, a borda é de fogo.
  const near = new Set(segs.slice(0, 4));
  const skyline =
    [...body, ...claws].map((d) => el(d, `fill="#000" filter="url(#${P}-ceu)"${near.has(d) ? ' opacity=".22"' : ''}`)).join('') +
    [...near].map((d) => el(d, `fill="#000" filter="url(#${P}-fogo)"`)).join('');
  const detalhe =
    `<g style="mix-blend-mode:screen">${skyline}</g>` +
    el(keels.join(''), 'fill="none" stroke="#000" stroke-width="1.6" stroke-opacity=".7"') +
    el(keels.join(''), 'fill="none" stroke="#c8885a" stroke-width=".6" stroke-opacity=".7" stroke-dasharray="1.2 1.4" transform="translate(-.6 .6)"') +
    el(m('M0 6V82M-13 8C-15 30 -15 56 -11 82M13 8C15 30 15 56 11 82'), 'fill="none" stroke="#000" stroke-width="1.5" stroke-opacity=".55"') +
    el(m('M0 6V82M-13 8C-15 30 -15 56 -11 82M13 8C15 30 15 56 11 82'), 'fill="none" stroke="#e09a68" stroke-width=".55" stroke-opacity=".5" stroke-dasharray="1.4 1.8" transform="translate(-.7 .7)"') +
    el(bumps, 'fill="none" stroke="#d89a70" stroke-width=".9" stroke-linecap="round" stroke-opacity=".38"') +
    el(m('M-12 -30C-7 -18 -7 -8 -14 0M12 -30C7 -18 7 -8 14 0M0 -34V-24M0 -14V2'), 'fill="none" stroke="#000" stroke-width="1.3" stroke-opacity=".7"') +
    el(teeth.join(''), 'fill="#16121a"') +
    // Os olhos do meio e os das bordas: contas negras com um ponto de fogo.
    [[-3.4, -19], [3.4, -19]].map((q) => { const [x, y] = at(M, q as unknown as Pt); return `<circle cx="${f2(x)}" cy="${f2(y)}" r="2.3" fill="#050308" stroke="#5a3a2a" stroke-width=".6"/><circle cx="${f2(x - 0.7)}" cy="${f2(y + 0.6)}" r=".8" fill="#ffb060"/>`; }).join('') +
    [[-13, -33], [-15, -30], [13, -33], [15, -30]].map((q) => { const [x, y] = at(M, q as unknown as Pt); return `<circle cx="${f2(x)}" cy="${f2(y)}" r=".9" fill="#ffb060"/>`; }).join('');
  const stinger = el(move('M20 -34C28 -34 34 -30 38 -24C32 -26 26 -25.6 21 -23C21 -27 21 -31 20 -34Z', T), `fill="#050308" fill-opacity=".9" filter="url(#${P}-b05)"`);
  // A gota de veneno na ponta do ferrão.
  const tip = at(T, [38, -24]);
  const venom = `<circle cx="${f2(tip[0] + 0.6)}" cy="${f2(tip[1] + 2)}" r="7" fill="#ffd88a" fill-opacity=".45" filter="url(#${P}-b2)"/>` + el(`M${f2(tip[0])} ${f2(tip[1] - 1)}C${f2(tip[0] + 3)} ${f2(tip[1] + 3)} ${f2(tip[0] + 2.6)} ${f2(tip[1] + 6)} ${f2(tip[0])} ${f2(tip[1] + 6)}C${f2(tip[0] - 2.6)} ${f2(tip[1] + 6)} ${f2(tip[0] - 2.6)} ${f2(tip[1] + 3)} ${f2(tip[0])} ${f2(tip[1] - 1)}Z`, 'fill="#ffe8a0"');

  const all = [...legs, ...claws, ...body].join('');
  const sombra =
    `<g transform="translate(16 -20)" opacity=".6">${el(all, `fill="#2a0a02" filter="url(#${P}-b3)"`)}</g>` +
    `<g transform="translate(6 -8)" opacity=".8">${el(all, `fill="#140402" filter="url(#${P}-b1)"`)}</g>`;
  const figura = group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, stinger + venom);

  // ---- a lamparina caída e o óleo em chama, embaixo à esquerda; pedras soltas
  const L = place(LAMP[0], LAMP[1], -16, 0.92);
  // A chama é uma só, de contorno macio: some em cima, e o miolo branco fica junto do pavio.
  const FL: Pt = [LAMP[0] + 31, LAMP[1] - 15];
  const flame =
    `<g transform="translate(${FL[0]} ${FL[1]}) rotate(9) scale(.82)">` +
    `<g filter="url(#${P}-b1)">${el('M0 6C-11 1 -11 -12 -6 -20C-3 -27 -3 -36 2 -47C5 -36 12 -26 11 -11C11 0 7 6 0 6Z', `fill="url(#${P}-chama)"`)}</g>` +
    `<g filter="url(#${P}-b1)">${el('M0.6 4C-6 1 -6 -8 -2 -14C0 -18 1 -22 2.6 -28C5 -20 7.6 -14 6.6 -7C6 1 4 4 0.6 4Z', 'fill="#fffbe6"')}</g></g>`;
  const lamp =
    `<ellipse cx="${LAMP[0] - 8}" cy="${LAMP[1] + 16}" rx="36" ry="6" fill="#1c0602" fill-opacity=".7" filter="url(#${P}-b2)"/>` +
    // A alça em anel, o pé, o bojo com o bico, a boca do óleo e o friso.
    `<g filter="url(#${P}-barro)">${el(move('M-32 -4C-46 -12 -52 6 -40 9C-36 10 -33 8 -31 6', L), 'fill="none" stroke="#9a5028" stroke-width="5.4" stroke-linecap="round"')}</g>` +
    el(move('M-18 12H12L16 20H-22Z', L), `fill="#8a4424" filter="url(#${P}-barro)"`) +
    el(move('M-34 2C-33 -9 -16 -14 0 -13C12 -12 21 -8 30 -14C35 -17 40 -13 37 -7C32 2 22 5 17 11C12 16 4 17 -8 17C-22 17 -34 13 -34 2Z', L), `fill="#b0602f" filter="url(#${P}-barro)"`) +
    el(move('M-14 -11.4C-9 -16 5 -15.6 9 -11C4 -8.4 -8 -8.4 -14 -11.4Z', L), 'fill="#1c0804"') +
    el(move('M-14 -11.4C-9 -16 5 -15.6 9 -11', L), 'fill="none" stroke="#ffc888" stroke-width=".9" stroke-opacity=".7"') +
    el(move('M-31 4C-18 0 4 0 21 2', L), 'fill="none" stroke="#4a1e0c" stroke-width="1.3" stroke-opacity=".8"') +
    el(move('M-28 8.4C-16 5 2 5 15 7', L), 'fill="none" stroke="#4a1e0c" stroke-width="1.6" stroke-opacity=".7" stroke-dasharray="1.4 2.6"') +
    `<ellipse cx="${FL[0]}" cy="${FL[1] - 14}" rx="24" ry="30" fill="#ff9a2a" fill-opacity=".5" filter="url(#${P}-b6)"/>` +
    flame;
  const pebbles = [[46, 392, 8], [64, 404, 5], [24, 352, 6], [252, 262, 6], [266, 270, 3.6], [96, 176, 4.4], [30, 212, 5]]
    .map(([x, y, s]) => `<ellipse cx="${x! + s! * 0.7}" cy="${y! - s! * 0.8}" rx="${s! * 1.3}" ry="${s! * 0.8}" fill="#1c0602" fill-opacity=".5" filter="url(#${P}-b1)"/>` + el(move('M-10 3C-11 -4 -4 -8 3 -7C9 -6 12 0 9 4C4 8 -7 8 -10 3Z', place(x!, y!, x! * 7, s! / 10)), `fill="#a8623a" filter="url(#${P}-seixo)"`))
    .join('');

  const embers = `<g fill="#ffd08a">${motes(31, 46, 120, 300, 110, 110, 0.3, 0.9)}</g><g fill="#ffb050" filter="url(#${P}-b1)">${motes(32, 14, 100, 320, 80, 80, 0.7, 1.6)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano: pebbles + lamp, efeitos: embers + grain.body };
}

export const escorpiao: CardSpec = {
  deck: 'egito',
  file: '03-escorpiao-negro',
  key: '03',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'O escorpião negro: visto de cima na areia, de obsidiana, pinças abertas e a cauda enrolada com o ferrão à frente, aceso por uma lamparina caída.',
  draw,
};
