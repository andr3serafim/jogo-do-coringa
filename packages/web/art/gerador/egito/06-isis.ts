/**
 * Egito 6, Ísis (faixa 3). De pé entre as colunas do templo alagado, de ombros de frente e cabeça de perfil, como nas paredes das tumbas, com
 * os braços abertos e as asas pendendo deles em três fileiras de penas. O rosto fica na contraluz (nenhuma carta mostra rosto às claras): só o
 * contorno e um brilho no olho. A luz é a do disco entre os chifres e a névoa turquesa atrás dela.
 */
import { blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { GLYPHS } from '../egipcio/tumba.ts';
import { calm, el, f2, film, linear, mirror, move, place, radial, ramp, relief, ribbon, spine } from './comum.ts';

const P = 'g06';
const DISC: Pt = [152, 92];

/** O perfil, virado para a esquerda, da testa ao pescoço. */
const FACE = 'M139 124C134 129 132.4 134 132 139C131.4 142 130 145 127.6 148.6C126.4 150.6 126.6 152 128.8 152.6L130 153C129 154.4 128 155.6 128.4 156.8C129 157.8 130 158 130.2 158.6C129.6 159.6 129 160.6 129.6 161.8C130.2 163 131 163.4 130.8 165C130.4 167.4 130.6 169.6 133 171.4C137 174 142 173.4 146 172L147 190H168L170 140C168 126 152 118 139 124Z';
const WIG = 'M138 124C142 113 158 110 170 119C181 128 182 144 181 160C181 178 183 192 181 202C174 205 166 205 161 203C162 192 160 180 158 168C156 158 152 152 148 148C146 142 143 136 136 134C135 130 136 127 138 124Z';
const LAPPET = 'M148 150C154 156 156 168 155 182C154 192 152 199 150 204C146 206 141 205 138 203C141 194 143 184 143 172C143 164 145 156 148 150Z';

function draw() {
  const r = rng(606);
  const zones = calm(P, '#010808', 0.88);
  const grain = film(`${P}-grao`, 17, 0.12);
  const lights = (id: string, from: number): string =>
    relief(`${P}-pena-${id}`, { soft: 1.3, height: 3.4, from, elevation: 38, light: '#eafff6', diffuse: 1.6, ambient: 0.2, spec: 0.7, shine: 14, specColor: '#c8fff0' }) +
    relief(`${P}-ouro-${id}`, { soft: 1.2, height: 4, from, elevation: 38, light: '#fff6d8', diffuse: 1.5, ambient: 0.2, spec: 1.1, shine: 16, specColor: '#fff0c0' });
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-fundo`, [150, 214], 250, [[0, '#a8ffe8'], [0.12, '#4ad8c0'], [0.32, '#14807a'], [0.58, '#063c42'], [0.82, '#02161c'], [1, '#01080a']], 1.1)}
${radial(`${P}-disco`, [DISC[0] - 3, DISC[1] - 3], 18, [[0, '#ffffff'], [0.5, '#e8fff2'], [0.85, '#9affe0'], [1, '#3ad0b8']])}
${radial(`${P}-aura`, DISC, 74, [[0, '#d8fff0', 0.85], [0.3, '#5af0d0', 0.42], [0.65, '#1a9a90', 0.14], [1, '#0a5a5a', 0]])}
${linear(`${P}-coluna-e`, [8, 0], [72, 0], [[0, '#010a0c'], [0.55, '#0a3438'], [0.9, '#2a8a80'], [1, '#6ae0c8']])}
${linear(`${P}-coluna-d`, [292, 0], [228, 0], [[0, '#010a0c'], [0.55, '#082c30'], [0.9, '#227a74'], [1, '#5ad0ba']])}
${linear(`${P}-agua`, [0, 340], [0, 420], [[0, '#1a8a80'], [0.25, '#0a4448'], [1, '#010a0e']])}
${linear(`${P}-pele`, [126, 150], [172, 150], [[0, '#2a5a54'], [0.35, '#1c3434'], [1, '#101c20']])}
${linear(`${P}-braco`, [0, 170], [0, 206], [[0, '#8a6a4a'], [0.5, '#4a3630'], [1, '#1a1a20']])}
${linear(`${P}-peruca`, [140, 120], [182, 200], [[0, '#1a2c3a'], [0.5, '#0a141e'], [1, '#04080e']])}
${linear(`${P}-vestido`, [122, 0], [180, 0], [[0, '#0e5a5a'], [0.3, '#3ab0a0'], [0.5, '#8ae8d0'], [0.7, '#2a9a90'], [1, '#063a40']])}
${linear(`${P}-ouro`, [0, 110], [0, 260], [[0, '#fff0b8'], [0.5, '#e2b04a'], [1, '#8a6018']])}
${lights('e', 320)}${lights('d', 220)}${lights('c', 270)}
${relief(`${P}-pedra`, { soft: 1.8, height: 6, from: 0, elevation: 44, light: '#ffffff', diffuse: 1.3, ambient: 0.1, spec: 0, shine: 8, grain: { freq: '.05 .07', amount: 0.8, seed: 44 } })}
${relief(`${P}-corpo`, { soft: 4.5, height: 11, from: 268, elevation: 40, light: '#eafff6', diffuse: 1.5, ambient: 0.18, spec: 0.5, shine: 12, specColor: '#c8fff0' })}
<filter id="${P}-nevoa" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .024" numOctaves="4" seed="19"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 1  0 0 0 0 .9  0 2.6 0 0 -1.2"/></filter>
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="336" width="300" height="84" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".016 .2" numOctaves="3" seed="6" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.3" result="h"/><feSpecularLighting in="h" surfaceScale="4" specularConstant="1" specularExponent="16" lighting-color="#8affe0"><fePointLight x="146" y="326" z="56"/></feSpecularLighting></filter>
<clipPath id="${P}-cabelo"><path d="${WIG}"/><path d="${LAPPET}"/></clipPath>
<mask id="${P}-meio" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><radialGradient id="${P}-meio-g" gradientUnits="userSpaceOnUse" cx="150" cy="250" r="170"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect width="300" height="420" fill="url(#${P}-meio-g)"/></mask>`;

  // ---- o templo: colunas de papiro em dois planos, a porta de luz no fundo
  const column = (x: number, w: number, top: number, fill: string, far: boolean): string => {
    const base = far ? 326 : 356;
    const capital = `M${x - w * 0.42} ${top + 46}C${x - w * 0.5} ${top + 26} ${x - w * 0.86} ${top + 14} ${x - w * 0.9} ${top}H${x + w * 0.9}C${x + w * 0.86} ${top + 14} ${x + w * 0.5} ${top + 26} ${x + w * 0.42} ${top + 46}Z`;
    const shaft = `M${x - w * 0.44} ${top + 46}H${x + w * 0.44}C${x + w * 0.52} ${base - 90} ${x + w * 0.54} ${base - 30} ${x + w * 0.5} ${base}H${x - w * 0.5}C${x - w * 0.54} ${base - 30} ${x - w * 0.52} ${base - 90} ${x - w * 0.44} ${top + 46}Z`;
    let petals = '';
    for (let i = -4; i <= 4; i++) petals += `M${f(x + i * w * 0.1)} ${top + 46}Q${f(x + i * w * 0.13)} ${top + 24} ${f(x + i * w * 0.2)} ${top + 3}`;
    let bands = '';
    for (const y of [50, 55, 60, 65]) bands += `M${f(x - w * 0.45)} ${top + y}Q${x} ${top + y + 4} ${f(x + w * 0.45)} ${top + y}`;
    let signs = '';
    if (!far) for (let row = 0; row < 9; row++) for (const dx of [-0.2, 0.2]) signs += `<path d="${GLYPHS[Math.floor(r() * GLYPHS.length)]}" transform="translate(${f(x + dx * w - 6)} ${top + 84 + row * 18}) scale(1.2)"/>`;
    const lines = (c: string, o: number, t: string): string => `<g fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${far ? 0.7 : 1.1}" stroke-linecap="round" stroke-linejoin="round"${t}>${el(petals + bands, '')}${signs}</g>`;
    return (
      el(shaft, `fill="${fill}"${far ? '' : ` filter="url(#${P}-pedra)"`}`) +
      el(capital, `fill="${fill}"${far ? '' : ` filter="url(#${P}-pedra)"`}`) +
      lines('#010a0c', 0.75, '') +
      lines('#9affe0', far ? 0.25 : 0.35, ' transform="translate(.8 .7)"')
    );
  };
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-fundo)"/>` +
    el('M112 338V150H190V338Z', `fill="#e8fff4" fill-opacity=".5" filter="url(#${P}-b12)"`) +
    `<g opacity=".85">${column(88, 27, 108, '#0c5a58', true)}${column(214, 27, 108, '#0a5250', true)}</g>` +
    `<rect width="300" height="420" filter="url(#${P}-nevoa)" mask="url(#${P}-meio)" opacity=".45"/>`;
  const meio =
    `<rect y="338" width="300" height="82" fill="url(#${P}-agua)"/><rect y="338" width="300" height="82" filter="url(#${P}-ondas)" style="mix-blend-mode:screen"/>` +
    column(30, 58, 96, `url(#${P}-coluna-e)`, false) +
    column(270, 58, 96, `url(#${P}-coluna-d)`, false) +
    el('M-4 60H304V98H-4Z', `fill="#021416" filter="url(#${P}-pedra)"`) +
    zones.body;

  // ---- as asas: três fileiras de penas presas ao braço, da ponta para o corpo
  const ARM: readonly Pt[] = [
    [129, 188],
    [104, 190],
    [76, 178],
    [52, 160],
    [36, 142],
  ];
  const arm = spine(ARM, 101);
  const feather = (base: Pt, tip: Pt, w: number, colors: readonly [string, string, string], side: 'e' | 'd'): string => {
    const F = (q: Pt): Pt => (side === 'd' ? [302 - q[0], q[1]] : q);
    const [a, b] = [F(base), F(tip)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    const k: readonly [number, number, number, number, number, number] = [dx / L, dy / L, -dy / L, dx / L, a[0], a[1]];
    // A pena em coordenadas próprias: a base na origem, a ponta em x = L; arredondada na ponta, como nas pinturas.
    const shape = (l0: number, l1: number, v: number): string => `M${f2(l0)} ${f2(-v * 0.7)}C${f2(l0 + (l1 - l0) * 0.4)} ${f2(-v)} ${f2(l1 - v * 1.6)} ${f2(-v)} ${f2(l1 - v * 0.6)} ${f2(-v * 0.72)}C${f2(l1)} ${f2(-v * 0.4)} ${f2(l1)} ${f2(v * 0.4)} ${f2(l1 - v * 0.6)} ${f2(v * 0.72)}C${f2(l1 - v * 1.6)} ${f2(v)} ${f2(l0 + (l1 - l0) * 0.4)} ${f2(v)} ${f2(l0)} ${f2(v * 0.7)}Z`;
    let barbs = '';
    for (let x = L * 0.16; x < L - w; x += 2.5) barbs += `M${f2(x)} 0L${f2(x + w * 0.9)} ${f2(-w * 0.86)}M${f2(x)} 0L${f2(x + w * 0.9)} ${f2(w * 0.86)}`;
    return (
      `<g filter="url(#${P}-pena-${side})">${el(move(shape(0, L, w), k), `fill="${colors[0]}"`)}</g>` +
      el(move(shape(L * 0.55, L - w * 0.35, w * 0.72), k), `fill="${colors[1]}" fill-opacity=".85"`) +
      el(move(shape(L * 0.8, L - w * 0.7, w * 0.46), k), `fill="${colors[2]}"`) +
      el(move(barbs, k), 'fill="none" stroke="#011416" stroke-width=".45" stroke-opacity=".5"') +
      el(move(`M0 0L${f2(L * 0.9)} 0`, k), 'fill="none" stroke="#fff0b8" stroke-width=".8" stroke-opacity=".85"')
    );
  };
  // Cada fileira: `u` ao longo do braço, a direção que abre em leque e o comprimento.
  const TIERS: readonly { n: number; len: readonly [number, number]; w: readonly [number, number]; colors: readonly (readonly [string, string, string])[] }[] = [
    { n: 17, len: [148, 128], w: [6.4, 5.4], colors: [['#14807c', '#1c4a9a', '#e8b84a'], ['#0f6e74', '#123a86', '#c8502e']] },
    { n: 15, len: [86, 78], w: [5.8, 5], colors: [['#2ab0a0', '#e2b04a', '#a8341e'], ['#1f9c96', '#d8a23c', '#1c4a9a']] },
    { n: 14, len: [46, 40], w: [5, 4.4], colors: [['#7ae8d0', '#1c5aa8', '#ffe08a'], ['#5ad8c4', '#a83a24', '#ffe08a']] },
  ];
  const wing = (side: 'e' | 'd'): string => {
    let out = '';
    for (const t of TIERS) {
      for (let i = 0; i < t.n; i++) {
        // Da ponta da asa (u = 1) para o corpo (u = 0), para as de dentro ficarem por cima.
        const u = 1 - i / (t.n - 1);
        const k = arm[Math.round((0.03 + u * 0.97) * 100)]!;
        const deg = 84 + u * u * 34;
        const len = t.len[1] + (t.len[0] - t.len[1]) * Math.sin(u * Math.PI * 0.62);
        const a = (deg * Math.PI) / 180;
        out += feather([k.p[0], k.p[1] + 2], [k.p[0] + Math.cos(a) * len, k.p[1] + 2 + Math.sin(a) * len], t.w[1] + (t.w[0] - t.w[1]) * u, t.colors[i % 2]!, side);
      }
    }
    // As coberteiras, em escama, e o braço com os braceletes por cima.
    const X = (q: Pt): Pt => (side === 'd' ? [302 - q[0], q[1]] : q);
    const flip = (d: string): string => (side === 'd' ? mirror(d, 151) : d);
    let small = '';
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 26; i++) {
        const k = arm[Math.min(100, 3 + i * 4 - (row % 2) * 2)]!;
        const [x, y] = [k.p[0], k.p[1] + 15 - row * 5];
        small += flip(`M${f2(x - 1.7)} ${f2(y - 3)}C${f2(x - 2)} ${f2(y + 1)} ${f2(x - 1.2)} ${f2(y + 3.6)} ${f2(x)} ${f2(y + 4.4)}C${f2(x + 1.2)} ${f2(y + 3.6)} ${f2(x + 2)} ${f2(y + 1)} ${f2(x + 1.7)} ${f2(y - 3)}Z`);
      }
    }
    const w = ramp([[0, 7.6], [0.4, 5.6], [0.55, 5.8], [0.92, 3.4], [1, 3]]);
    const limb = flip(ribbon(arm, w));
    const cuff = (u0: number, u1: number): string => flip(ribbon(arm.slice(Math.round(u0 * 100), Math.round(u1 * 100) + 1), (u) => w(u) + 1.4));
    const stripe = (u0: number, u1: number, c: string): string => el(flip(ribbon(arm.slice(Math.round(u0 * 100), Math.round(u1 * 100) + 1), (u) => w(u) + 1.1)), `fill="${c}"`);
    // A mão chata das pinturas, no prolongamento do braço: quatro dedos juntos e o polegar aberto.
    const h = X([34.6, 140.4]);
    const H = place(h[0], h[1], side === 'd' ? 41 : -41, 1.12, side === 'd');
    const hand = move('M-3.6 7C-4.6 3 -5 -1 -4.4 -5C-4 -10 -3.4 -14 -2.2 -17C-1.4 -18.6 0 -18.4 0.4 -17C1.4 -18 2.6 -17.2 2.8 -15.6C3.8 -15.6 4.4 -14.6 4.2 -13C4.2 -10 4 -7 3.8 -4C5.4 -6.4 7 -8.6 8.4 -8.8C9.8 -8.6 9.4 -6.6 8.6 -5C7.2 -2 5.6 1.4 4 4L3.6 7Z', H);
    const fingers = move('M-2 -5.6L-1.2 -14.6M0.3 -5.4L0.6 -14.4M2.4 -5L2.6 -12.6', H);
    return (
      out +
      el(flip(ribbon(arm.slice(2), () => 6.4)), `fill="#0a3a3e" transform="translate(0 9)"`) +
      el(small, `fill="#e2b04a" filter="url(#${P}-ouro-${side})"`) +
      `<g filter="url(#${P}-corpo)">${el(limb, `fill="url(#${P}-braco)"`)}${el(hand, 'fill="#8a6a50"')}</g>` +
      el(fingers, 'fill="none" stroke="#1a0c08" stroke-width=".6" stroke-opacity=".75" stroke-linecap="round"') +
      el(cuff(0.3, 0.4) + cuff(0.78, 0.9), `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-${side})"`) +
      stripe(0.33, 0.37, '#1c4a9a') +
      stripe(0.81, 0.84, '#a8341e') +
      stripe(0.855, 0.88, '#1a9a90')
    );
  };

  // ---- o corpo: vestido justo em rede de contas, cinto com o nó de Ísis, colar largo
  const DRESS = 'M127 186C124 198 129 208 133 218C137 227 139.4 233 139 240C136 252 127.4 262 126 280C125 300 132 318 134.6 338C135.4 350 133 360 128.6 369C141 376 163 376 175.4 369C171 360 168.6 350 169.4 338C172 318 179 300 178 280C176.6 262 168 252 165 240C164.6 233 167 227 171 218C175 208 180 198 177 186Z';
  let net = '';
  for (let i = -16; i < 34; i++) net += `M${122 + i * 7} 212L${122 + i * 7 + 62} 392M${122 + i * 7 + 62} 212L${122 + i * 7} 392`;
  let pleats = '';
  for (let i = 0; i < 9; i++) pleats += `M${f(133 + i * 4.6)} 250Q${f(129 + i * 5.6)} 320 ${f(127 + i * 6.2)} 388`;
  const dress =
    el(DRESS, `fill="url(#${P}-vestido)" filter="url(#${P}-corpo)"`) +
    `<clipPath id="${P}-veste"><path d="${DRESS}"/></clipPath><g clip-path="url(#${P}-veste)">` +
    el(net, 'fill="none" stroke="#02302e" stroke-width=".8" stroke-opacity=".55"') +
    el(net, 'fill="none" stroke="#ffe8a0" stroke-width="1.3" stroke-opacity=".75" stroke-linecap="round" stroke-dasharray=".1 7.6"') +
    el(pleats, 'fill="none" stroke="#02302e" stroke-width="1" stroke-opacity=".4"') +
    el(DRESS, `fill="none" stroke="#01181a" stroke-width="9" stroke-opacity=".55" filter="url(#${P}-b3)"`) +
    '</g>' +
    // A barra de baixo.
    el('M131 361.6Q152 370 173 361.6L176.6 369.4Q152 379 127.4 369.4Z', `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`);
  // Os pés, de perfil como a cabeça, com as tornozeleiras, na base de pedra que sai da água.
  const FOOT = 'M146 366C147 375 145 380 138 383.4C133 385.6 128.6 386.6 127.6 389C127.4 391 129 391.8 132 391.8H161C165 391 166 386.6 164.6 382C163.4 378 163 373 163 366Z';
  const base =
    el('M100 391.4H192L198 398H94Z', `fill="#2a8a84" filter="url(#${P}-ouro-c)"`) +
    el('M94 397.6H198V405.6H94Z', `fill="#0c4a4c" filter="url(#${P}-pedra)"`) +
    el('M94 398H198', 'fill="none" stroke="#c8ffee" stroke-width="1" stroke-opacity=".7"') +
    el('M100 401.8H192', `fill="none" stroke="url(#${P}-ouro)" stroke-width="2" stroke-dasharray="5 2.4"`);
  const feet = [-13, 0]
    .map((dx) => {
      const k = place(dx, dx ? -0.6 : 0);
      return el(move(FOOT, k), `fill="${dx ? '#3a2012' : '#63361c'}" filter="url(#${P}-corpo)"`) + el(move('M131 388.6C133 387.4 134.6 387 136 387M130.4 390.4H135M139 384.6C141 386 142 388 142 390.6', k), 'fill="none" stroke="#1c0e0a" stroke-width=".7" stroke-opacity=".7" stroke-linecap="round"') + el(move('M146.4 373.4C152 375 158 375 163.2 373.4L163.8 378.4C158 380 151 380 146 378.6Z', k), `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`);
    })
    .join('');
  const T = place(152, 244, 0, 0.6);
  const belt =
    el('M137.6 234Q152 240 166.4 234L167.4 243Q152 250.4 136.6 243Z', `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`) +
    el('M137.8 237.4Q152 243.6 166.2 237.4L166.6 240Q152 246.6 137.4 240Z', 'fill="none" stroke="#a8341e" stroke-width="2" stroke-dasharray="2.6 1.4"') +
    // A faixa de linho que cai do cinto, e sobre ela o nó de Ísis (tyet), de cornalina.
    el('M147 246H157L160 350Q152 354 144 350Z', `fill="#c8a24a" filter="url(#${P}-ouro-c)"`) +
    el('M148.6 280H155.6M148 292H156.2M147.8 304H156.6M147.4 316H157M147 328H157.4M146.6 340H157.8', 'stroke="#1c4a9a" stroke-width="3.4" stroke-opacity=".85"') +
    el('M148.4 286H155.8M148 298H156.4M147.6 310H156.8M147.2 322H157.2M146.8 334H157.6', 'stroke="#a8341e" stroke-width="2" stroke-opacity=".85"') +
    el(move('M0 -8C-10 -8 -13 4 -8 12C-5 16 5 16 8 12C13 4 10 -8 0 -8ZM0 -2C4 -2 6 4 3 9H-3C-6 4 -4 -2 0 -2Z', T), `fill="#b8341e" fill-rule="evenodd" filter="url(#${P}-ouro-c)"`) +
    el(move('M-5 14H5L8 58Q0 62 -8 58ZM-6 15C-16 18 -17 34 -12 48C-8 46 -5 38 -5 26ZM6 15C16 18 17 34 12 48C8 46 5 38 5 26Z', T), `fill="#b8341e" filter="url(#${P}-ouro-c)"`) +
    el(move('M-8 21H8', T), 'stroke="#ffe08a" stroke-width="2"');
  const ring = (R: number, w: number, c: string, dash?: string): string => `<path d="M${f(152 - R)} 184A${R} ${f(R * 0.82)} 0 0 0 ${f(152 + R)} 184" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  let drops = '';
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.05 + (i / 16) * 0.9);
    const [x, y] = [152 + Math.cos(a) * 34.5, 184 + Math.sin(a) * 28.4];
    drops += move('M-1.5 0C-2.4 2.4 -1.4 5 0 6C1.4 5 2.4 2.4 1.5 0Z', place(x, y, (a * 180) / Math.PI - 90));
  }
  const collar =
    el(drops, `fill="#e8b84a" filter="url(#${P}-ouro-c)"`) +
    `<g filter="url(#${P}-ouro-c)">` +
    el('M117.4 184A34.6 28.6 0 0 0 186.6 184L164 180Q152 188 140 180Z', `fill="#c8903a"`) +
    ring(31, 4.4, '#1a9a90', '2.6 .9') + ring(26, 3.6, '#a8341e', '2.2 .9') + ring(21.4, 3.6, '#1c4a9a', '2.4 .9') + ring(17, 3, '#4ae0c8', '1.8 .8') +
    '</g>';

  // ---- a cabeça, em contraluz, com a peruca, o abutre de ouro, os chifres e o disco
  let braids = '';
  for (let i = 0; i < 8; i++) braids += `M${f(146 + i * 4.6)} ${f(120 - Math.sin(i * 0.42) * 6)}C${f(152 + i * 3.6)} ${f(146 + i)} ${f(160 + i * 2.6)} 176 ${f(162 + i * 2.5)} 216`;
  for (let i = 0; i < 4; i++) braids += `M${f(148.6 + i * 1.6)} ${156 + i * 4}C${f(150 + i * 1.6)} 176 ${f(145 + i * 2)} 200 ${f(138 + i * 3)} 216`;
  let beads = '';
  for (let y = 154; y < 214; y += 7) beads += `M162 ${y}Q172 ${y + 2} 181 ${y - 1}`;
  let studs = '';
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6 - (row === 2 ? 1 : 0); i++) {
      const [x, y] = [153 + i * 4.6 + row * 1.4, 126 + row * 8 + (i - 2) * (i - 2) * 0.45];
      studs += `M${f2(x - 1.3)} ${f2(y)}A1.3 1.3 0 1 1 ${f2(x + 1.3)} ${f2(y)}A1.3 1.3 0 1 1 ${f2(x - 1.3)} ${f2(y)}Z`;
    }
  }
  const horns = 'M144 110C128 108 120 92 126 72C128 66 131 64 133 61C132 70 130 78 133 88C136 98 143 103 152 103.6C161 103 168 98 171 88C174 78 172 70 171 61C173 64 176 66 178 72C184 92 176 108 160 110Z';
  const head =
    el(FACE, `fill="url(#${P}-pele)" filter="url(#${P}-corpo)"`) +
    el(WIG, `fill="url(#${P}-peruca)" filter="url(#${P}-corpo)"`) +
    el(LAPPET, `fill="url(#${P}-peruca)" filter="url(#${P}-corpo)"`) +
    `<g clip-path="url(#${P}-cabelo)">` +
    el(braids, 'fill="none" stroke="#01060a" stroke-width="1.5" stroke-opacity=".8"') +
    el(braids, 'fill="none" stroke="#5ab8b8" stroke-width=".5" stroke-opacity=".6" stroke-dasharray="2 1.2" transform="translate(-.9 0)"') +
    el(beads, 'fill="none" stroke="#e8b84a" stroke-width="1.9" stroke-opacity=".8" stroke-dasharray=".1 4.6" stroke-linecap="round"') +
    '</g>' +
    // As contas de ouro, em arcos, no alto da peruca.
    el(studs, `fill="#e8b84a" filter="url(#${P}-ouro-c)"`) +
    // A faixa da testa e a naja erguida na frente.
    el('M135 134C136 128 138 124 141 121C150 114 164 114 172 121L170 126C162 120 150 120 143 126C141 129 140 132 139.6 135.4Z', `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`) +
    el('M141 128C136 126 131 123 130.4 117.6C129.8 113 131.6 108.6 134.6 107.4C137 106.6 139 108.4 138.2 110.6C137.4 112.4 136.2 113.6 136.8 116.2C137.8 120 141 121.6 143.6 123.4Z', `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`) +
    el('M132 114.6Q134 116 136.2 114.8M131.8 118Q134.4 120 137.2 118.4', 'fill="none" stroke="#1c4a9a" stroke-width="1.3"') +
    `<circle cx="134.2" cy="109.6" r=".8" fill="#c8241a"/>` +
    // O apoio dos chifres, com uma fileira de najas.
    el('M141 118L139 109H165L163 118Q152 113 141 118Z', `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`) +
    el('M143 112V116M147 111V114.4M151 110.6V114M155 111V114M159 111.6V115M162 112V116', 'stroke="#1c4a9a" stroke-width="1.6"') +
    // O brinco e o brilho do olho.
    `<circle cx="147.6" cy="162" r="3" fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"/>` +
    el('M134.4 142.6C136.4 140.8 140 140.8 142.6 142.8C140 144.4 136.6 144.6 134.4 142.6Z', `fill="#c8fff0" filter="url(#${P}-b05)"`) +
    el('M134.4 142.6C136.4 140.8 140 140.8 142.6 142.8C140 144.4 136.6 144.6 134.4 142.6Z', `fill="#5affe0" filter="url(#${P}-b2)" opacity=".8"`);
  const crown =
    `<circle cx="${DISC[0]}" cy="${DISC[1]}" r="74" fill="url(#${P}-aura)" style="mix-blend-mode:screen"/>` +
    `<circle cx="${DISC[0]}" cy="${DISC[1] - 5}" r="17.4" fill="url(#${P}-disco)"/><circle cx="${DISC[0]}" cy="${DISC[1] - 5}" r="17.4" fill="none" stroke="#fff6d0" stroke-width="1.2" stroke-opacity=".8"/>` +
    el(horns, `fill="url(#${P}-ouro)" filter="url(#${P}-ouro-c)"`);

  const rim =
    el('M139 124C134 129 132.4 134 132 139C131.4 142 130 145 127.6 148.6C126.4 150.6 126.6 152 128.8 152.6L130 153C129 154.4 128 155.6 128.4 156.8C129 157.8 130 158 130.2 158.6C129.6 159.6 129 160.6 129.6 161.8C130.2 163 131 163.4 130.8 165C130.4 167.4 130.6 169.6 133 171.4C137 174 142 173.4 146 172', `fill="none" stroke="#b8ffe8" stroke-width="1.3" stroke-linejoin="round" stroke-opacity=".95" filter="url(#${P}-b05)"`) +
    el('M142.8 173C143.2 177 142.4 181 140.4 184.6', 'fill="none" stroke="#b8ffe8" stroke-width="1.1" stroke-opacity=".8"');
  const all = `<ellipse cx="146" cy="404" rx="66" ry="9" fill="#010a0c" fill-opacity=".7" filter="url(#${P}-b3)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, all) +
    group(`${P}-criatura-corpo`, `<g transform="translate(-1 0)">${wing('e')}${wing('d')}${el('M140.6 164C143.6 172 143 181 137 191H172V158Z', `fill="url(#${P}-pele)" filter="url(#${P}-corpo)"`)}${base}${feet}${dress}${belt}${crown}${head}${collar}</g>`) +
    group(`${P}-criatura-luz`, `<g transform="translate(-1 0)">${rim}</g>`) +
    group(`${P}-criatura-detalhe`, '');

  // ---- os lótus na água e a névoa rasa
  const lotus = (x: number, y: number, s: number, o: number): string => {
    let out = '';
    for (const [deg, c] of [[-74, '#1a7a80'], [74, '#1a7a80'], [-50, '#3ab0a8'], [50, '#3ab0a8'], [-26, '#8ae8d8'], [26, '#8ae8d8'], [0, '#e8fff4']] as const) out += el(move('M0 0C-6 -7 -6 -17 0 -26C6 -17 6 -7 0 0Z', place(x, y, deg, s)), `fill="${c}" filter="url(#${P}-pena-c)"`);
    return `<g opacity="${o}"><ellipse cx="${x}" cy="${y + 2}" rx="${22 * s}" ry="${5 * s}" fill="#04302e"/>${out}<circle cx="${x}" cy="${y - 6 * s}" r="${7 * s}" fill="#d8fff0" fill-opacity=".5" filter="url(#${P}-b2)"/></g>`;
  };
  const primeiroPlano =
    `<ellipse cx="150" cy="380" rx="110" ry="16" fill="#8affe0" fill-opacity=".22" filter="url(#${P}-b6)"/>` + lotus(62, 384, 1.15, 1) + lotus(96, 398, 0.7, 0.95) + lotus(34, 366, 0.6, 0.8) + lotus(236, 392, 0.8, 0.45);
  const glow = `<g fill="#d8fff0">${motes(61, 80, 150, 230, 120, 130, 0.3, 1.1)}</g><g fill="#5af0d0" filter="url(#${P}-b1)">${motes(62, 26, 150, 250, 110, 110, 0.8, 2)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: glow + grain.body };
}

export const isis: CardSpec = {
  deck: 'egito',
  file: '06-isis',
  key: '06',
  tier: 3,
  prefix: P,
  figure: 'criatura',
  about: 'A deusa Ísis: de pé no templo alagado, cabeça de perfil na contraluz, chifres com o disco aceso, braços abertos com as asas em três fileiras de penas.',
  draw,
};
