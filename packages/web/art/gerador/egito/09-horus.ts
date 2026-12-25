/**
 * Egito 9, Hórus (faixa 4). O falcão do céu, colossal, de frente, de asas abertas além da moldura, por cima das pirâmides minúsculas. No
 * mito, os olhos dele são o sol e a lua: aqui ele os leva nas garras, e o céu se parte com eles, dia à esquerda e noite à direita. A cabeça
 * é de perfil, com as marcas do udjat e a coroa dupla. É a ave inteira (o 10, Rá, é o deus de corpo de homem).
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { calm, el, f2, film, linear, mirror, mix, move, place, quill, radial, ramp, relief, scales, spine } from './comum.ts';
import { falconHead } from './falcao.ts';

const P = 'g09';
const W: Pt = [80, 164];
const HAND: Pt = [54, 158];
const THIGH = 'M148 254C136 246 120 252 114 266C109 280 112 292 116 302H127C136 292 150 276 148 254Z';

function draw() {
  const r = rng(909);
  const zones = calm(P, '#030a1c', 0.82, false, 'vm');
  const grain = film(`${P}-grao`, 23, 0.12);
  const lit = (id: string, from: number, o: Partial<Parameters<typeof relief>[1]> = {}): string =>
    relief(`${P}-${id}`, { soft: 1.4, height: 3.8, from, elevation: 38, light: '#fff8e8', diffuse: 1.55, ambient: 0.24, spec: 0.6, shine: 14, specColor: '#ffe8b8', ...o });
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${linear(`${P}-ceu`, [0, 0], [0, 350], [[0, '#05122e'], [0.3, '#0e3a86'], [0.55, '#2a80d0'], [0.78, '#7ac8f0'], [0.94, '#ffeec0'], [1, '#ffdc98']])}
${radial(`${P}-luz`, [150, 178], 170, [[0, '#ffffff', 0.95], [0.22, '#c8ecff', 0.62], [0.55, '#5ab0f0', 0.22], [1, '#2a70c0', 0]])}
${linear(`${P}-deserto`, [0, 336], [0, 420], [[0, '#ffe0a0'], [0.2, '#e8a850'], [0.6, '#9a5a24'], [1, '#3a1e10']])}
${linear(`${P}-noite`, [140, 200], [250, 216], [[0, '#081a44', 0], [0.5, '#081a44', 0.62], [1, '#050f2c', 0.95]])}
${radial(`${P}-sombra`, [214, 400], 150, [[0, '#0a0c1c', 0.95], [0.55, '#0c1024', 0.8], [1, '#0c1024', 0]], 0.42)}
${linear(`${P}-ouro`, [0, 70], [0, 340], [[0, '#fff4c8'], [0.4, '#ecb84e'], [1, '#8a5c1a']])}
${linear(`${P}-cabeca`, [120, 130], [176, 196], [[0, '#141a3a'], [0.45, '#2c3a72'], [1, '#4a5e98']])}
${linear(`${P}-bico`, [172, 150], [196, 184], [[0, '#7a86a0'], [0.5, '#39425c'], [1, '#10131e']])}
${linear(`${P}-branca`, [170, 90], [136, 120], [[0, '#fff8e8'], [0.45, '#ead9ba'], [1, '#8a7a72']])}
${linear(`${P}-rubra`, [174, 110], [116, 130], [[0, '#e85a34'], [0.6, '#b8301e'], [1, '#6a1414']])}
<radialGradient id="${P}-olho"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd84a"/><stop offset=".8" stop-color="#ff9a1a"/><stop offset="1" stop-color="#a84a08"/></radialGradient>
${radial(`${P}-astro-sol`, [114, 320], 17, [[0, '#ffffff'], [0.4, '#ffe88a'], [0.8, '#ffb030'], [1, '#d86a10']])}
${radial(`${P}-astro-lua`, [174, 320], 17, [[0, '#f0f6ff'], [0.5, '#a8c0e0'], [1, '#3a5488']])}
${lit('pena-e', 312)}${lit('pena-d', 228)}${lit('pena-c', 270)}
${lit('aurea', 262, { soft: 1.5, height: 5, spec: 1.2, shine: 18, specColor: '#fff4d0' })}
${lit('volume', 268, { soft: 6, height: 15, spec: 0.35, shine: 8 })}
${lit('fina', 270, { soft: 1, height: 2.8, spec: 0.4 })}
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .026" numOctaves="6" seed="27"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92  0 4.6 0 0 -2.3"/></filter>
<filter id="${P}-dunas" filterUnits="userSpaceOnUse" x="0" y="330" width="300" height="90" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .12" numOctaves="3" seed="3" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.3" result="h"/><feDiffuseLighting in="h" surfaceScale="5" diffuseConstant="1.45" lighting-color="#fff"><feDistantLight azimuth="250" elevation="42"/></feDiffuseLighting></filter>
<clipPath id="${P}-coxa-e"><path d="${THIGH}"/></clipPath><clipPath id="${P}-coxa-d"><path d="${mirror(THIGH, 150)}"/></clipPath>
${linear(`${P}-nilo`, [0, 342], [0, 420], [[0, '#ffe6b0'], [0.2, '#c8c0a0'], [0.45, '#4a86a0'], [1, '#143a62']])}
<mask id="${P}-faixa" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-faixa-g" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="352"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff"/><stop offset=".85" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><rect width="300" height="420" fill="url(#${P}-faixa-g)"/></mask>
<mask id="${P}-frente" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-frente-g" gradientUnits="userSpaceOnUse" x1="0" y1="288" x2="0" y2="350"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><rect width="300" height="420" fill="url(#${P}-frente-g)"/></mask>`;

  let stars = '';
  for (let i = 0; i < 70; i++) {
    const [x, y] = [between(r, 206, 296), between(r, 120, 334)];
    if (x > 180 && y > 296) continue;
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f2(between(r, 0.25, 0.85))}" fill-opacity="${f2(between(r, 0.3, 0.95) * Math.min(1, (x - 200) / 50))}"/>`;
  }

  // ---- o céu, as nuvens e, lá embaixo, o deserto com as pirâmides e o Nilo
  const pyramid = (x: number, y: number, h: number): string => {
    let courses = '';
    for (let i = 1; i < h / 2.6; i++) {
      const [t, q] = [i * 2.6, i * 2.6 * 0.92];
      courses += `M${f2(x - q)} ${f2(y - h + t)}H${f2(x + q)}`;
    }
    return (
      el(`M${x + h * 0.24} ${y}H${x + h * 0.92}L${f(x + h * 2.5)} ${f(y + h * 0.3)}Z`, `fill="#3a1c10" fill-opacity=".6" filter="url(#${P}-b05)"`) +
      el(`M${x} ${y - h}L${x - h * 0.92} ${y}L${f(x + h * 0.24)} ${f(y + h * 0.1)}Z`, 'fill="#ffdc98"') +
      el(`M${x} ${y - h}L${x + h * 0.92} ${y}L${f(x + h * 0.24)} ${f(y + h * 0.1)}Z`, 'fill="#8a4c22"') +
      el(courses, 'fill="none" stroke="#6a3a18" stroke-width=".45" stroke-opacity=".5"')
    );
  };
  // O Nilo em perspectiva: nasce de um fio no horizonte e se alarga em curvas até a borda de baixo.
  const course = spine([[131, 342], [116, 345], [126, 349], [101, 356], [117, 365], [84, 379], [101, 395], [70, 412], [60, 430]], 90);
  const breadth = ramp([[0, 0.8], [0.25, 3], [0.6, 8.5], [1, 17]]);
  const nile = (bank: number): string =>
    `M${[...course.map((k) => `${f2(k.p[0] - breadth(k.u) - bank * k.u * 1.4)} ${f2(k.p[1])}`), ...course.map((k) => `${f2(k.p[0] + breadth(k.u) + bank * k.u * 1.4)} ${f2(k.p[1])}`).reverse()].join('L')}Z`;
  let ripples = '';
  for (const k of course.slice(24)) {
    if (r() < 0.6) continue;
    const [w, x] = [breadth(k.u), between(r, -0.5, 0.3)];
    ripples += `M${f2(k.p[0] + w * x)} ${f2(k.p[1])}h${f2(w * between(r, 0.2, 0.5))}`;
  }
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" fill="url(#${P}-luz)" style="mix-blend-mode:screen"/>` +
    `<g mask="url(#${P}-faixa)"><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".8"/></g>` +
    // Os anéis finos do céu, com as estrelas do dia.
    `<g fill="none" stroke="#fff4d0" stroke-opacity=".5"><circle cx="150" cy="164" r="62" stroke-width="1.1"/><circle cx="150" cy="164" r="67" stroke-width=".5"/><circle cx="150" cy="164" r="64.5" stroke-width="2.6" stroke-dasharray=".1 8.44" stroke-linecap="round"/></g>`;
  const meio =
    `<rect y="338" width="300" height="82" fill="url(#${P}-deserto)"/><rect y="338" width="300" height="82" filter="url(#${P}-dunas)" style="mix-blend-mode:multiply" opacity=".45"/>` +
    `<path d="M0 340Q80 334 150 338T300 337V345Q200 342 150 344T0 346Z" fill="#fff0c8" fill-opacity=".8" filter="url(#${P}-b2)"/>` +
    // O Nilo, com o reflexo do céu e as margens verdes.
    el(nile(2.4), `fill="#2c4a2a" fill-opacity=".85" filter="url(#${P}-b05)"`) +
    el(nile(0), `fill="url(#${P}-nilo)"`) +
    el(ripples, 'fill="none" stroke="#fff0c8" stroke-width=".7" stroke-opacity=".45" stroke-linecap="round" filter="url(#' + P + '-b05)"') +
    pyramid(34, 368, 25) + pyramid(62, 360, 17) + pyramid(18, 360, 13) +
    // A noite entra pela direita, do lado da lua, com as estrelas: é ela que escurece o canto do naipe.
    `<rect width="300" height="420" fill="url(#${P}-noite)"/><g fill="#e8f0ff">${stars}</g><rect width="300" height="420" fill="url(#${P}-sombra)" opacity=".6"/>` +
    zones.body;

  // ---- as asas, vistas por baixo, abertas: primárias em leque na mão, secundárias, três fileiras de coberteiras e a borda de ouro
  const both = (fn: (flip: boolean) => string): string => fn(false) + fn(true);
  const X = (q: Pt, flip: boolean): Pt => (flip ? [300 - q[0], q[1]] : q);
  const XP = (d: string, flip: boolean): string => (flip ? mirror(d, 150) : d);
  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro)" filter="url(#${P}-aurea)"`);
  const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const wing = (flip: boolean): string => {
    const filter = `${P}-pena-${flip ? 'd' : 'e'}`;
    let out = '';
    const put = (base: Pt, deg: number, len: number, w: number, o: Omit<Parameters<typeof quill>[3], 'filter'>): void => {
      const a = (deg * Math.PI) / 180;
      const tip: Pt = [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len];
      out += quill(X(base, flip), X(tip, flip), w, { ...o, filter });
    };
    // Secundárias (do corpo para o punho).
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      put(lerp([124, 214], W, u), 88 + u * 22, 84 + Math.sin(u * 2.4) * 10, 7, { fill: mix('#23407e', '#1a3068', (i % 2) * 0.7), bars: '#e8c078', count: 6, tip: '#fff0cc', barb: '#050c20' });
    }
    // Primárias.
    for (let i = 0; i < 10; i++) {
      const u = i / 9;
      put(lerp(W, HAND, u), 114 + u * 74, 100 + Math.sin(u * 2.7) * 22, 7.2 - u * 1.2, { fill: mix('#1f3a78', '#12244e', u * 0.8 + (i % 2) * 0.15), bars: '#e2b468', count: 7, tip: '#0a1430', barb: '#040a1c', blunt: 0.1 });
    }
    // As coberteiras: três fileiras, do azul ao ouro.
    const rows: readonly { n: number; len: number; w: number; fill: readonly [string, string]; bars: string; t: number }[] = [
      { n: 17, len: 46, w: 5.8, fill: ['#2f6ab8', '#245a9e'], bars: '#cfe8ff', t: 0.0 },
      { n: 18, len: 30, w: 5, fill: ['#d8a24a', '#c08a38'], bars: '#7a4a14', t: 0.02 },
      { n: 19, len: 18, w: 4.4, fill: ['#f4dca8', '#e8c888'], bars: '#a8742e', t: 0.04 },
    ];
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        const u = i / (row.n - 1);
        const onArm = u < 0.66;
        const b = onArm ? lerp([126, 210], W, u / 0.66) : lerp(W, HAND, (u - 0.66) / 0.34);
        const deg = onArm ? 90 + (u / 0.66) * 24 : 114 + ((u - 0.66) / 0.34) * 72;
        put([b[0], b[1] - 2], deg, row.len * (0.86 + 0.2 * Math.sin(u * 3)), row.w, { fill: row.fill[i % 2]!, bars: row.bars, count: 3, barb: '#201408' });
      }
    }
    // A borda da asa: a armadura de ouro com lápis, do ombro ao punho.
    const edge = 'M136 200C122 188 104 172 84 156C72 148 56 146 44 152C40 156 42 163 48 164C58 162 68 166 76 173C94 188 110 202 126 214C134 214 140 206 136 200Z';
    out += gold(XP(edge, flip));
    out += el(XP('M128 200C114 188 98 174 82 163C72 156 60 153 51 156.4C60 157 70 161 78 168C94 181 108 194 122 205C126 206 129 203 128 200Z', flip), 'fill="#1a3a8a"');
    for (let i = 0; i < 6; i++) {
      const q = X(lerp([120, 198], [66, 159], i / 5), flip);
      out += `<circle cx="${f2(q[0])}" cy="${f2(q[1])}" r="2" fill="${i % 2 ? '#e8502e' : '#5ae0d8'}" stroke="#ffe8a8" stroke-width=".7"/>`;
    }
    return out;
  };

  // ---- a cauda, as pernas e as garras nos anéis shen
  let tail = '';
  for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) {
    const a = ((90 - i * 8.4) * Math.PI) / 180;
    const len = 92 - Math.abs(i) * 3.4;
    tail += quill([150 + i * 2.6, 274], [150 + i * 2.6 + Math.cos(a) * len, 274 + Math.sin(a) * len], 7.4, { fill: i % 2 ? '#1d3570' : '#28488c', filter: `${P}-pena-c`, bars: '#e8c078', count: 7, tip: '#fff0cc', barb: '#050c20' });
  }
  // A coxa emplumada, da mesma pena clara do peito.
  const thighDown = scales(spine([[134, 246], [128, 270], [121, 304]], 60), ramp([[0, 20], [0.4, 18], [1, 7]]), { size: 8, cols: 5, tones: 2, seed: 8, gap: 0.05 });
  const legs = both((flip) => {
    const c = (d: string): string => XP(d, flip);
    const cx = flip ? 179 : 121;
    // O astro na garra: o sol à esquerda, a lua à direita.
    const orb =
      `<circle cx="${cx}" cy="326" r="30" fill="${flip ? '#a8c8ff' : '#ffc040'}" fill-opacity="${flip ? 0.3 : 0.6}" filter="url(#${P}-b6)"/>` +
      `<circle cx="${cx}" cy="326" r="14.6" fill="url(#${P}-astro-${flip ? 'lua' : 'sol'})"/>` +
      (flip
        ? `<g fill="#4a6496" fill-opacity=".5"><circle cx="175" cy="330" r="3.6"/><circle cx="184" cy="322" r="2.4"/><circle cx="183" cy="333" r="2"/></g>`
        : el(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return `M${f2(121 + Math.cos(a - 0.08) * 15.4)} ${f2(326 + Math.sin(a - 0.08) * 15.4)}L${f2(121 + Math.cos(a) * (i % 2 ? 20 : 24))} ${f2(326 + Math.sin(a) * (i % 2 ? 20 : 24))}L${f2(121 + Math.cos(a + 0.08) * 15.4)} ${f2(326 + Math.sin(a + 0.08) * 15.4)}Z`; }).join(''), 'fill="#ffd870"')) +
      `<circle cx="${cx}" cy="326" r="14.6" fill="none" stroke="${flip ? '#dce8ff' : '#fff6d0'}" stroke-width="1" stroke-opacity=".8"/>`;
    let toes = '';
    for (const [x, deg, s] of [[111.6, 30, 0.86], [121, 0, 0.98], [130.4, -30, 0.86]] as const) {
      const k = place(x, 309, deg, s);
      toes += gold(c(move('M-4 -5C-6 2 -5 9 -2 13.6C1 15.6 4 14 4.6 10C5.4 4 5 -2 4 -5Z', k))) + el(c(move('M-3 0H4.4M-3.4 4H4.8M-3 8H4.6', k)), 'fill="none" stroke="#7a4a10" stroke-width=".8" stroke-opacity=".8"') + el(c(move('M-3 11C-4 18 -1 24 4 27C3.6 22 4.4 16.6 4.6 11Z', k)), `fill="#14161f" filter="url(#${P}-aurea)"`);
    }
    // A palma que junta os dedos. O dedo de trás fica escondido pelo astro.
    const pad = gold(c('M110.4 306C112 300.6 130 300.6 131.6 306C134.4 311 130.6 316.4 121 316.6C111.4 316.4 107.6 311 110.4 306Z'));
    const thigh = c(THIGH);
    return gold(c('M115.6 296H127L127.6 312H114.6Z')) + el(c('M115 301H127M115 306H127.2'), 'stroke="#7a4a10" stroke-width=".9" stroke-opacity=".8"') + orb + `<g filter="url(#${P}-volume)">${el(thigh, 'fill="#c89a5e"')}<g clip-path="url(#${P}-coxa-${flip ? 'd' : 'e'})"><g filter="url(#${P}-fina)">${thighDown.map((d, i) => el(c(d), `fill="${i ? '#fff0d2' : '#ecd2a4'}"`)).join('')}</g></g></g>` + toes + pad;
  });

  // ---- o peito: escamas de pena clara com o risco escuro
  const TRUNK = 'M150 190C132 190 122 200 119 214C116 232 119 252 130 268C138 280 162 280 170 268C181 252 184 232 181 214C178 200 168 190 150 190Z';
  const ks = spine([[150, 192], [150, 280]], 140);
  const cw = ramp([[0, 26], [0.2, 32], [0.5, 32], [1, 18]]);
  const down = scales(ks, cw, { size: 9, cols: 10, tones: 2, seed: 5, gap: 0.05 });
  // O risco escuro no meio de cada pena, em gota, mais ralo no alto do peito.
  let marks = '';
  for (let row = 0; row < 11; row++) {
    for (let i = -5; i <= 5; i++) {
      const [x, y] = [150 + (i + (row % 2) * 0.5) * 6.2 + between(r, -0.8, 0.8), 226 + row * 5.4];
      marks += `M${f2(x)} ${f2(y)}C${f2(x - 1.3)} ${f2(y + 2)} ${f2(x - 1)} ${f2(y + 3.6)} ${f2(x)} ${f2(y + 3.8)}C${f2(x + 1)} ${f2(y + 3.6)} ${f2(x + 1.3)} ${f2(y + 2)} ${f2(x)} ${f2(y)}Z`;
    }
  }
  const chest =
    el(TRUNK, `fill="#b88c56" filter="url(#${P}-volume)"`) +
    `<clipPath id="${P}-tronco"><path d="${TRUNK}"/></clipPath><g clip-path="url(#${P}-tronco)"><g filter="url(#${P}-fina)">${down.map((d, i) => el(d, `fill="${i ? '#fff2d8' : '#f2dcb4'}"`)).join('')}</g>${el(marks, 'fill="#5a3a3a" fill-opacity=".7"')}` +
    el(TRUNK, `fill="none" stroke="#3a2030" stroke-width="18" stroke-opacity=".55" filter="url(#${P}-b6)"`) + '</g>';

  // O colar largo, no pescoço da ave.
  const ring = (R: number, w: number, c: string, dash?: string): string => `<path d="M${f(150 - R)} 190A${R} ${f(R * 0.86)} 0 0 0 ${f(150 + R)} 190" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  let drops = '';
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.05 + (i / 16) * 0.9);
    drops += move('M-2 0C-3 3 -1.8 6.6 0 7.8C1.8 6.6 3 3 2 0Z', place(150 + Math.cos(a) * 36.5, 190 + Math.sin(a) * 31.4, (a * 180) / Math.PI - 90));
  }
  const collar =
    gold(drops) +
    `<g filter="url(#${P}-aurea)">${el('M112.6 190A37.4 32 0 0 0 187.4 190L170 182Q150 200 130 182Z', `fill="#c4862a"`)}${ring(33.4, 4.8, '#1a3a8a', '3 1')}${ring(27.6, 4.2, '#d8462a', '2.6 1')}${ring(22, 4, '#2ab8b0', '2.6 1')}${ring(17, 3.6, '#1a3a8a', '2.2 0.9')}${ring(12.4, 3.2, '#d8462a', '2 0.9')}</g>`;

  // ---- a cabeça de perfil, virada para a direita, com as marcas do udjat, que são as do falcão
  const H = place(-6, -11, 0, 1.06);
  const head = falconHead(P, H, 95, { nape: '#a8c0f0', face: '#fff0d4', malar: '#1a2048', brow: '#2c3a72', glow: '#ffb830' });

  // ---- a coroa dupla, de perfil: a branca nasce de dentro da vermelha, que sobe atrás; a espiral e a naja na frente
  // A coroa é um pouco menor que a cabeça pede, para o alto da carta ficar livre.
  const K = place(-6 + 148 * 1.06 * 0.14, -11 + 150 * 1.06 * 0.14, 0, 1.06 * 0.86);
  const kr = (d: string): string => move(d, K);
  const crown =
    el(kr('M124 158C120 136 115 110 110 82C110 78 120 76 122 80C125 98 129 114 136 126L172 129C176 136 177.6 144 177 152C160 142 140 144 124 158Z'), `fill="url(#${P}-rubra)" filter="url(#${P}-volume)"`) +
    el(kr('M133 128C130 108 135 92 144 79C148 73 149 67 148 61C147.6 54 158 51.6 161 58C163 64 160.6 71 164 79C171 94 175 112 171 130C158 125 146 125 133 128Z'), `fill="url(#${P}-branca)" filter="url(#${P}-volume)"`) +
    `<g filter="url(#${P}-aurea)">${el(kr('M110 82C110 78 120 76 122 80C125 98 129 114 136 126C148 122.6 160 123.6 172 129M110 82C115 110 120 136 124 158M168 128C176 116 184 106 188 95C190.6 87 183 82.6 179.4 87.6C177.4 91.4 181.4 94.4 183.4 91.6'), `fill="none" stroke="url(#${P}-ouro)" stroke-width="2.1" stroke-linecap="round"`)}</g>` +
    gold(kr('M123 151C139 137 161 135 177.6 145.6L177 153.6C160 143 140 145 124.6 159Z')) +
    el(kr('M126.6 153.4C141 141.6 160 140 174.6 148.8'), 'fill="none" stroke="#1a3a8a" stroke-width="3" stroke-dasharray="3.4 1.6"') +
    // A naja da testa, de perfil.
    gold(kr('M174 150C178 146 181 141.6 180 136.6C179 132.6 180.6 128 185 127.4C189 127 191 130.6 189.4 133.6C188 136 187.6 138 188 141C188.6 147 183.6 152 178 154Z')) +
    el(kr('M181.6 135.6H187.4M182 139.6H187.8M181 143.6H187'), 'stroke="#1a3a8a" stroke-width="1.6"') +
    el(kr('M186 130.6L186.01 130.6'), 'stroke="#d8301a" stroke-width="1.8" stroke-linecap="round"');

  const figura =
    group(`${P}-criatura-sombra`, `<path d="M20 190Q150 330 280 190L250 270Q150 330 50 270Z" fill="#04122e" fill-opacity=".35" filter="url(#${P}-b12)"/>`) +
    group(`${P}-criatura-corpo`, tail + wing(false) + wing(true) + legs + chest + head + crown + collar) +
    group(`${P}-criatura-detalhe`, '') +
    group(`${P}-criatura-luz`, '');
  // Uma nuvem baixa passa na frente da cauda e das pontas das asas: a ave é maior que o tempo.
  const primeiroPlano = `<g mask="url(#${P}-frente)"><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".5" transform="translate(300 0) scale(-1 1)"/></g>`;
  const glow = `<g fill="#fff4d0">${motes(91, 60, 150, 220, 140, 120, 0.3, 1)}</g><g fill="#ffe08a" filter="url(#${P}-b1)">${motes(92, 18, 150, 180, 120, 90, 0.8, 1.8)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: glow + grain.body };
}

export const horus: CardSpec = {
  deck: 'egito',
  file: '09-horus',
  key: '09',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'Hórus, o falcão do céu: colossal, de frente, asas abertas além da moldura, coroa dupla, o sol e a lua nas garras, entre o dia e a noite, sobre as pirâmides minúsculas.',
  draw,
};
