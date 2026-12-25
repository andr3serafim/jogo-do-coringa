/**
 * Egito 10, Rá (faixa 5). O sol em pessoa, na barca de milhões de anos: de frente e simétrico, o gancho e o mangual cruzados no peito, a
 * cabeça de falcão de perfil dentro do disco, que é a luz do deck inteiro. A naja de ouro dá a volta no disco e se ergue no alto; os raios
 * descem até a água. Dois obeliscos e os devotos minúsculos no convés dão a escala. Hórus (o 9) é a ave; Rá é o deus
 * com corpo de homem.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { GLYPHS } from '../egipcio/tumba.ts';
import { abdomen, at, calm, el, f2, film, knuckles, linear, mirror, move, place, radial, ramp, relief, ribbon, round, scales, spine, type Matrix } from './comum.ts';
import { falconHead } from './falcao.ts';

const P = 'g10';
const SUN: Pt = [150, 204];
const R = 76;

function draw() {
  const r = rng(1010);
  const zones = calm(P, '#140602', 0.9, true);
  const grain = film(`${P}-grao`, 25, 0.12);
  const lit = (id: string, from: number, o: Partial<Parameters<typeof relief>[1]> = {}): string =>
    relief(`${P}-${id}`, { soft: 1.5, height: 5, from, elevation: 38, light: '#fff4dc', diffuse: 1.55, ambient: 0.24, spec: 1.1, shine: 17, specColor: '#ffeeb8', ...o });
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-ceu`, SUN, 270, [[0, '#fff6c8'], [0.28, '#ffd868'], [0.31, '#e88a2a'], [0.37, '#a84416'], [0.5, '#5a1e10'], [0.7, '#260c08'], [1, '#0e0403']])}
${radial(`${P}-disco`, [SUN[0], SUN[1]], R, [[0, '#ffffff'], [0.55, '#fffbe4'], [0.8, '#ffeb9a'], [0.95, '#ffcc50'], [1, '#ffa52a']])}
${radial(`${P}-feixe`, SUN, 200, [[0, '#fff6d0', 0.9], [0.42, '#ffe89a', 0.8], [0.7, '#ffc050', 0.35], [1, '#ff9a30', 0]])}
${radial(`${P}-halo`, SUN, 128, [[0, '#fff8d8', 1], [0.58, '#ffe07a', 0.9], [0.72, '#ffa838', 0.42], [1, '#f07020', 0]])}
${linear(`${P}-ouro`, [0, 120], [0, 410], [[0, '#fff6cc'], [0.4, '#f0bc50'], [1, '#8a5414']])}
${linear(`${P}-pele`, [90, 0], [240, 0], [[0, '#c8783a'], [0.28, '#a85a2a'], [0.56, '#8a4420'], [0.78, '#5a280e'], [1, '#30140a']])}
${radial(`${P}-queda`, [246, 366], 104, [[0, '#120503', 0.74], [0.45, '#140604', 0.6], [0.75, '#180804', 0.3], [1, '#180804', 0]], 0.8)}
${radial(`${P}-aurora`, [150, 226], 196, [[0, '#ffd060', 0.9], [0.45, '#f8942c', 0.74], [0.75, '#c8501a', 0.4], [1, '#8a2a10', 0]], 0.46)}
${radial(`${P}-conves`, [96, 342], 96, [[0, '#ffc860', 0.85], [0.5, '#e8802a', 0.5], [1, '#a03c14', 0]], 0.34)}
${linear(`${P}-lapis-t`, [36, 0], [264, 0], [[0, '#1c3a9a'], [0.6, '#1c3a9a'], [0.76, '#101f52'], [1, '#0a1230']])}
${linear(`${P}-cornalina-t`, [36, 0], [264, 0], [[0, '#d8462a'], [0.6, '#d8462a'], [0.76, '#6e2212'], [1, '#3a120a']])}
${linear(`${P}-saio`, [100, 0], [200, 0], [[0, '#d89a38'], [0.35, '#f0bc50'], [0.6, '#a86c22'], [0.84, '#4e2a0e'], [1, '#2e1608']])}
${linear(`${P}-cabeca`, [180, 140], [120, 196], [[0, '#ffe6a0'], [0.45, '#d8952e'], [1, '#6a3408']])}
${linear(`${P}-bico`, [128, 152], [108, 184], [[0, '#8a5a34'], [0.5, '#4a2814'], [1, '#1a0c06']])}
${linear(`${P}-lapis`, [0, 140], [0, 260], [[0, '#2f58c8'], [1, '#12236a']])}
${linear(`${P}-casco`, [20, 0], [280, 0], [[0, '#5a2a10'], [0.28, '#8a4a1c'], [0.5, '#54260f'], [0.68, '#2c1208'], [1, '#120704']])}
${linear(`${P}-agua`, [0, 352], [0, 420], [[0, '#9a4a18'], [0.35, '#4a1c0c'], [1, '#180806']])}
${linear(`${P}-ouro-t`, [40, 0], [260, 0], [[0, '#fff0b8'], [0.42, '#e8b04a'], [0.62, '#8a5418'], [0.78, '#4a280c'], [1, '#241206']])}
<radialGradient id="${P}-olho"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#fff0a0"/><stop offset=".8" stop-color="#ffa820"/><stop offset="1" stop-color="#a84a08"/></radialGradient>
${lit('aurea', 266)}${lit('fina', 268, { soft: 1, height: 3, spec: 0.5 })}
${lit('volume', 264, { soft: 5, height: 13, spec: 0.5, shine: 10 })}
${lit('corpo', 262, { soft: 4.4, height: 12, diffuse: 1.7, spec: 0.6, shine: 12, specColor: '#ffd890' })}
${relief(`${P}-lado-e`, { soft: 2.4, height: 8, from: 200, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1.3, shine: 18, specColor: '#ffe8a0' })}
${relief(`${P}-lado-d`, { soft: 2.4, height: 8, from: 340, elevation: 14, light: '#000000', diffuse: 0, ambient: 0, spec: 1.3, shine: 18, specColor: '#ffd880' })}
${relief(`${P}-pedra`, { soft: 1.6, height: 5, from: 0, elevation: 44, light: '#ffffff', diffuse: 1.3, ambient: 0.1, spec: 0, shine: 8, grain: { freq: '.05 .07', amount: 0.7, seed: 6 } })}
<filter id="${P}-chama" filterUnits="userSpaceOnUse" x="0" y="60" width="300" height="300"><feTurbulence type="fractalNoise" baseFrequency=".03 .035" numOctaves="3" seed="14"/><feDisplacementMap in="SourceGraphic" scale="26" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1"/></filter>
<filter id="${P}-plasma" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency=".035" numOctaves="4" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .55  0 0 0 0 .1  2.4 0 0 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="${P}-nuvem" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .03" numOctaves="5" seed="37"/><feColorMatrix type="matrix" values="0 0 0 0 .24  0 0 0 0 .07  0 0 0 0 .03  0 3.6 0 0 -1.6"/></filter>
<filter id="${P}-ondas" filterUnits="userSpaceOnUse" x="0" y="350" width="300" height="70" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".016 .19" numOctaves="3" seed="16" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.3" result="h"/><feSpecularLighting in="h" surfaceScale="5" specularConstant="1.2" specularExponent="13" lighting-color="#ffe08a"><fePointLight x="128" y="340" z="60"/></feSpecularLighting></filter>
<mask id="${P}-alto" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-alto-g" gradientUnits="userSpaceOnUse" x1="0" y1="114" x2="0" y2="172"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff"/></linearGradient><rect width="300" height="420" fill="url(#${P}-alto-g)"/></mask>
<clipPath id="${P}-abas"><path d="M80 262V214L118 206L134 222V262ZM220 262V214L182 206L166 222V262Z"/></clipPath>
<clipPath id="${P}-peruca"><path d="M150 142C126 142 112 156 110 176C108 200 106 222 100 246H132C136 226 138 206 137 186H163C162 206 164 226 168 246H200C194 222 192 200 190 176C188 156 174 142 150 142Z"/></clipPath>`;

  const both = (fn: (flip: boolean) => string): string => fn(false) + fn(true);
  const X = (d: string, flip: boolean): string => (flip ? mirror(d, 150) : d);
  const gold = (d: string): string => el(d, `fill="url(#${P}-ouro)" filter="url(#${P}-aurea)"`);
  const skin = (d: string, filter = 'corpo'): string => el(d, `fill="url(#${P}-pele)" filter="url(#${P}-${filter})"`);
  const lapis = (d: string): string => el(d, `fill="url(#${P}-lapis)" filter="url(#${P}-fina)"`);

  // ---- o céu em brasa, o disco com a coroa de fogo, os obeliscos
  let flames = '';
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + between(r, -0.03, 0.03);
    const l = R + between(r, 24, i % 4 ? 38 : 62);
    const w = between(r, 0.035, 0.075);
    flames += `M${f(SUN[0] + Math.cos(a - w) * (R - 4))} ${f(SUN[1] + Math.sin(a - w) * (R - 4))}L${f(SUN[0] + Math.cos(a) * l)} ${f(SUN[1] + Math.sin(a) * l)}L${f(SUN[0] + Math.cos(a + w) * (R - 4))} ${f(SUN[1] + Math.sin(a + w) * (R - 4))}Z`;
  }
  let shafts = '';
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.07;
    const w = i % 2 ? 0.03 : 0.055;
    const l = i % 2 ? 190 : 260;
    shafts += `M${f(SUN[0])} ${SUN[1]}L${f(SUN[0] + Math.cos(a - w) * l)} ${f(SUN[1] + Math.sin(a - w) * l)}L${f(SUN[0] + Math.cos(a + w) * l)} ${f(SUN[1] + Math.sin(a + w) * l)}Z`;
  }
  const obelisk = (flip: boolean): string => {
    const o = X('M26 356L31 168L38 152L45 168L50 356Z', flip);
    let signs = '';
    for (let y = 182; y < 342; y += 17) signs += `<path d="${GLYPHS[Math.floor(r() * GLYPHS.length)]}" transform="translate(${flip ? 256 : 32} ${y}) scale(1.2)"/>`;
    return (
      el(o, `fill="${flip ? '#4a1c0c' : '#7a3414'}" filter="url(#${P}-pedra)"`) +
      gold(X('M31 168L38 152L45 168Z', flip)) +
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1c0804" stroke-width="1.3" stroke-opacity=".8">${signs}</g><g stroke="#ffd070" stroke-width=".55" stroke-opacity="${flip ? 0.35 : 0.6}" transform="translate(.7 .7)">${signs}</g></g>` +
      el(X('M45 168L50 356', flip), 'fill="none" stroke="#ffe08a" stroke-width="1.4" stroke-opacity=".85"')
    );
  };
  // Os feixes que saem do disco para os lados e para a água.
  let rays = '';
  for (const [deg, len, w] of [[197, 210, 3], [184, 170, 5], [171, 230, 3], [158, 200, 5]] as const) {
    for (const flip of [false, true]) {
      const a = (deg * Math.PI) / 180;
      const dir: Pt = [Math.cos(a) * (flip ? -1 : 1), Math.sin(a)];
      const n: Pt = [-dir[1], dir[0]];
      const p = (l: number, side: number): string => `${f2(SUN[0] + dir[0] * l + n[0] * side)} ${f2(SUN[1] + dir[1] * l + n[1] * side)}`;
      rays += `M${p(R + 6, -1.4)}L${p(len, -w * 1.8)}L${p(len, w * 1.8)}L${p(R + 6, 1.4)}Z`;
    }
  }
  const disc = `M${SUN[0] - R} ${SUN[1]}A${R} ${R} 0 1 1 ${SUN[0] + R} ${SUN[1]}A${R} ${R} 0 1 1 ${SUN[0] - R} ${SUN[1]}Z`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".7"/>` +
    zones.body +
    // O ouro do céu fica na altura do disco, dos lados: em cima e embaixo é noite, para o número e o naipe.
    `<rect width="300" height="420" fill="url(#${P}-aurora)"/><rect width="300" height="420" filter="url(#${P}-nuvem)" opacity=".45"/>` +
    `<g mask="url(#${P}-alto)"><rect width="300" height="420" fill="url(#${P}-halo)" style="mix-blend-mode:screen"/>${el(shafts, `fill="#ffe08a" fill-opacity=".34" filter="url(#${P}-b3)"`)}${el(flames, `fill="#ffc040" filter="url(#${P}-chama)"`)}</g>`;

  // A naja que dá a volta no disco: corpo escamado de ouro, a cabeça erguida no alto.
  const loop: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI / 2 + 0.07 + (i / 40) * (Math.PI * 2 - 0.14);
    loop.push([SUN[0] + Math.cos(a) * (R + 4), SUN[1] + Math.sin(a) * (R + 4)]);
  }
  const ks = spine(loop, 300);
  const bw = ramp([[0, 2.6], [0.14, 4.6], [0.8, 5.6], [1, 5.6]]);
  // A cabeça da naja é pequena e recebe a luz de frente: ouro mais fechado, senão o brilho a deixa branca.
  const cobra = (d: string): string => el(d, `fill="#b8740e" filter="url(#${P}-aurea)"`);
  const snake =
    el(ribbon(ks, bw), `fill="#6a3a0c" filter="url(#${P}-aurea)"`) +
    `<g filter="url(#${P}-fina)">${el(scales(ks, bw, { size: 5.4, cols: 4, seed: 3, gap: 0.1 })[0]!, `fill="#ffd868"`)}</g>` +
    // O capuz e a cabeça.
    `<g transform="translate(150 136) scale(.84) translate(-150 -136)">` +
    cobra('M146 134C139 130 135 122 137 115C139 109 144 106 150 106C156 106 161 109 163 115C165 122 161 130 154 134C152 136 148 136 146 134Z') +
    lapis('M147 131C142 127 139.6 121 141 116C142.6 112 146 110 150 110C154 110 157.4 112 159 116C160.4 121 158 127 153 131Z') +
    el('M141.4 116H158.6M141.6 120.6H158.4M143.6 125H156.4', `stroke="url(#${P}-ouro)" stroke-width="1.5"`) +
    cobra('M150 113C147.4 113 145.4 111 144.6 108C143.4 104 144.4 100.4 147 98.8C148.8 97.8 151.2 97.8 153 98.8C155.6 100.4 156.6 104 155.4 108C154.6 111 152.6 113 150 113Z') +
    el('M145.6 102L148.2 103.8L145.8 104.8ZM154.4 102L151.8 103.8L154.2 104.8Z', 'fill="#d8301a"') +
    '</g>';
  const sol =
    el(disc, `fill="url(#${P}-disco)"`) + el(disc, `fill="#fff" filter="url(#${P}-plasma)" opacity=".2"`) + snake;
  const meio =
    both(obelisk) +
    `<rect y="352" width="300" height="68" fill="url(#${P}-agua)"/><rect y="352" width="300" height="68" filter="url(#${P}-ondas)" style="mix-blend-mode:screen"/><path d="M0 352Q150 346 300 352V357Q150 351 0 357Z" fill="#ffe08a" fill-opacity=".8" filter="url(#${P}-b1)"/>` +
    el(rays, `fill="url(#${P}-feixe)" filter="url(#${P}-b1)" style="mix-blend-mode:screen"`) +
    // O clarão do horizonte atrás do convés, que recorta os devotos.
    `<rect width="300" height="356" fill="url(#${P}-conves)" style="mix-blend-mode:screen"/>`;

  // ---- o corpo, do convés para cima, com os braços cruzados
  const TORSO = 'M96 238C92 262 102 288 110 312C113 324 114 336 113 348H187C186 336 187 324 190 312C198 288 208 262 204 238C180 226 120 226 96 238Z';
  const PEC = 'M149 250C135 242 112 243 101 255C100 271 111 282 129 282C142 282 148.6 275 149.4 265Z';
  const DELT = 'M110 234C90 229 72 239 65 256C62 272 67 286 77 293C93 288 104 270 109 251Z';
  const limb = (pts: readonly Pt[], stops: readonly (readonly [number, number])[]): string => ribbon(spine(pts, 40), ramp(stops));
  const UPPER = limb([[82, 262], [72, 288], [76, 314]], [[0, 16], [0.45, 16.6], [1, 12.6]]);
  const FORE = limb([[76, 310], [110, 294], [150, 269], [180, 253]], [[0, 13.4], [0.3, 13.4], [0.72, 8.6], [1, 7.4]]);
  const ELBOW = round(77, 311, 13.4);
  const abs = abdomen(P, 150, 280, 50, '#3a1404', '#ffd8a0');
  // As insígnias: o gancho (à esquerda de quem olha) e o mangual, com as três fieiras de contas.
  const swing = (from: Pt, to: Pt, deg: number): Matrix => {
    const m = place(0, 0, deg);
    const [x, y] = at(m, from);
    return [m[0], m[1], m[2], m[3], to[0] - x, to[1] - y];
  };
  // As duas nascem na mão do braço que passou para o outro lado e abrem para fora.
  const [HL, HR] = [swing([93.3, 191], [88, 189], 6.4), swing([206.7, 191], [212, 189], -6.4)];
  const stick = (flip: boolean): string => X('M136.6 282L140.4 279.6L95.6 190L91 192.4Z', flip);
  const bandsOf = (flip: boolean): string => {
    let d = '';
    for (let i = 0; i < 9; i++) {
      const t = 0.08 + i * 0.105;
      const [x, y] = [138.5 + (93.3 - 138.5) * t, 281 + (191 - 281) * t];
      d += `M${f2(x - 2.6)} ${f2(y + 1.4)}L${f2(x + 2.2)} ${f2(y - 1.2)}`;
    }
    return X(d, flip);
  };
  let beads = '';
  const strands: readonly (readonly Pt[])[] = [
    [[207, 190], [222, 190], [232, 204], [236, 224]],
    [[207, 190], [218, 196], [225, 212], [226, 232]],
    [[207, 190], [213, 202], [217, 218], [215, 236]],
  ];
  for (const line of strands) {
    for (const k of spine(line, 12).slice(1)) {
      const w = 1.5 + k.u * 1.1;
      beads += round(k.p[0], k.p[1], w, w * 1.25);
    }
  }
  const regalia =
    gold(move(stick(false), HL)) + gold(move(stick(true), HR)) +
    el(move(bandsOf(false), HL) + move(bandsOf(true), HR), 'stroke="#1c3a9a" stroke-width="4"') +
    gold(move('M96 194C90 182 80 174 72 178C64 182 64 194 71.6 197.6C75 199 78.6 197 78.4 193.6C78 190.6 74.4 190.6 73.6 192.4C71 190 72 184.6 75.6 183.4C81 182 87 188 91.4 196.6Z', HL)) +
    gold(move(beads, HR)) +
    gold(move('M203 187.6L209.6 186L211.6 192L205 194Z', HR));
  // O antebraço inteiro, do cotovelo à mão: a pulseira e o punho ficam depois do cruzamento, do outro lado do peito.
  const forearm = (flip: boolean): string => {
    const AX = -29;
    const c = place(166, 260.4, AX);
    const cuff =
      gold(X(move('M-8 -9.4C-3 -10.4 3 -10 8 -9C9.6 -3 9.6 3 8 9C3 10 -3 10.4 -8 9.4C-6.4 3 -6.4 -3 -8 -9.4Z', c), flip)) +
      el(X(move('M-4.6 -9.2C-3 -3 -3 3 -4.6 9.2M5 -8.8C6.6 -3 6.6 3 5 8.8', c), flip), 'fill="none" stroke="#1c3a9a" stroke-width="2.6"') +
      el(X(move('M0.2 -9.2C1.8 -3 1.8 3 0.2 9.2', c), flip), 'fill="none" stroke="#d8462a" stroke-width="3"');
    return (
      `<g transform="translate(0 5)">${el(X(FORE, flip), `fill="#2a0c04" fill-opacity=".6" filter="url(#${P}-b2)"`)}</g>` +
      skin(X(FORE + ELBOW, flip)) +
      knuckles(place(186, 249, AX, 1.08), (d) => skin(X(d, flip), 'fina')) +
      cuff
    );
  };
  const corpo =
    skin(TORSO, 'corpo') + abs +
    both((flip) => skin(X(PEC, flip))) +
    both((flip) => skin(X(UPPER + ELBOW, flip)) + skin(X(DELT, flip))) +
    both((flip) => gold(X('M58 285C65 293 80 297 91 292L89 304C78 308 63 304 55 297Z', flip)) + el(X('M57.4 292C65 299 79 302 90 298.4', flip), 'fill="none" stroke="#1c3a9a" stroke-width="2.8" stroke-dasharray="3.6 1.6"')) +
    gold('M108 322C126 330 174 330 192 322L194 334C174 342 126 342 106 334Z') +
    el('M112 329.6C128 336 172 336 188 329.6', 'fill="none" stroke="#1c3a9a" stroke-width="3.4" stroke-dasharray="4.4 1.8"') +
    el('M106 333C126 342 174 342 194 333L200 366H100Z', `fill="url(#${P}-saio)" filter="url(#${P}-volume)"`);
  // O braço de lá, e o de cá por cima dele.
  const arms = regalia + forearm(true) + forearm(false);

  // ---- a barca: o casco de papiro e ouro, os dois remates em flor e os devotos no convés
  const HULL = 'M20 300C28 336 62 372 150 374C238 372 272 336 280 300C284 318 280 338 266 354C244 380 206 396 150 397C94 396 56 380 34 354C20 338 16 318 20 300Z';
  const BODY = 'M34 334C64 350 104 355 150 355C196 355 236 350 266 334C258 366 216 392 150 394C84 392 42 366 34 334Z';
  let planks = '';
  for (let i = 1; i < 4; i++) planks += `M${40 + i * 7} ${342 + i * 9}C${80 + i * 6} ${358 + i * 9} ${116} ${358 + i * 9.6} 150 ${358 + i * 9.6}C184 ${358 + i * 9.6} ${220 - i * 6} ${358 + i * 9} ${260 - i * 7} ${342 + i * 9}`;
  let lashings = '';
  for (const x of [66, 92, 118, 150, 182, 208, 234]) {
    const d = Math.abs(x - 150) / 116;
    lashings += `M${x} ${f(356 - d * d * 16)}Q${f(x + (150 - x) * 0.06)} ${f(376 - d * 14)} ${f(x + (150 - x) * 0.12)} ${f(393 - d * d * 26)}`;
  }
  const finial = both((flip) => {
    const petals = [-52, -30, -8, 14, 36].map((deg, i) => gold(X(move('M-1.6 0C-6 -8 -5 -17 0 -23C5 -17 6 -8 1.6 0Z', place(24, 306, deg - 14, i === 2 ? 1.12 : 1)), flip))).join('');
    return petals + gold(X('M16 312C20 306 30 305 34 310L33 317C28 313 22 313 18 318Z', flip)) + el(X('M18.6 312.6C22 309.6 28 309.4 32 312.6', flip), 'fill="none" stroke="#1c3a9a" stroke-width="2"');
  });
  // Um devoto: ajoelhado, de perfil, os braços erguidos para o sol.
  const devotee = (x: number, y: number, k: number, flip: boolean): string => {
    const m = place(x, y, 0, k, flip);
    return el(move('M-1 -15C1.4 -15 2.4 -13 2 -11C1.8 -9.8 1 -9.2 1.2 -8.4L7 -13.6L9.6 -18L11 -17.2L9.6 -12L3.4 -5.6C3.6 -3 4 -1 4.6 0H8.4C9.4 0.6 9.4 2.4 8.4 3H-7C-8.6 1 -6.6 -1.6 -4.6 -3C-4.6 -5.4 -4 -7.4 -2.6 -8.6C-3.2 -9.6 -3.8 -11 -3.4 -12.8C-3.2 -14.2 -2.2 -15 -1 -15Z', m), 'fill="#2a0e06"') + el(move('M2 -13C2.4 -11 1.4 -9.6 1.2 -8.4L7 -13.6L9.6 -18M3.4 -5.6C3.6 -3 4 -1 4.6 0', m), `fill="none" stroke="${flip ? '#8a5626' : '#ffd870'}" stroke-width="1" stroke-linecap="round"`);
  };
  const crew = both((flip) => ([[54, 338, 1.02], [72, 345, 1.12], [92, 349, 1.04]] as const).map(([x, y, k]) => devotee(flip ? 300 - x : x, y, k, flip)).join(''));
  const barca =
    `<ellipse cx="150" cy="398" rx="118" ry="9" fill="#180604" fill-opacity=".75" filter="url(#${P}-b3)"/>` +
    finial +
    el(HULL, `fill="url(#${P}-casco)" filter="url(#${P}-volume)"`) +
    el(BODY, `fill="url(#${P}-casco)" filter="url(#${P}-volume)"`) +
    el(planks, 'fill="none" stroke="#1c0a04" stroke-width="1.5" stroke-opacity=".8"') +
    el(planks, 'fill="none" stroke="#ffd078" stroke-width=".5" stroke-opacity=".45" transform="translate(0 1.3)"') +
    // A quilha e a linha d'água, em filete de ouro.
    `<g filter="url(#${P}-aurea)">${el('M41 347C66 380 106 390.6 150 390.6C194 390.6 234 380 259 347M36.6 340C62 361.6 104 365.4 150 365.4C196 365.4 238 361.6 263.4 340', `fill="none" stroke="url(#${P}-ouro-t)" stroke-width="2.6"`)}</g>` +
    `<g filter="url(#${P}-aurea)">${el(lashings, `fill="none" stroke="url(#${P}-ouro-t)" stroke-width="5"`)}</g>` + el(lashings, 'fill="none" stroke="#1c3a9a" stroke-width="2"') +
    // A amurada, em ouro, lápis e cornalina.
    `<g filter="url(#${P}-aurea)">${el('M32 334C62 351 104 356 150 356C196 356 238 351 268 334', `fill="none" stroke="url(#${P}-ouro-t)" stroke-width="7.6"`)}</g>` +
    el('M36 336.4C66 351.4 106 356 150 356C194 356 234 351.4 264 336.4', `fill="none" stroke="url(#${P}-lapis-t)" stroke-width="3.4" stroke-dasharray="6 6"`) +
    el('M36 336.4C66 351.4 106 356 150 356C194 356 234 351.4 264 336.4', `fill="none" stroke="url(#${P}-cornalina-t)" stroke-width="3.4" stroke-dasharray="4 8" stroke-dashoffset="-7"`) +
    // O sol alado no meio do casco.
    gold('M150 364C156 364 160.6 368.4 160.6 374C160.6 379.6 156 384 150 384C144 384 139.4 379.6 139.4 374C139.4 368.4 144 364 150 364Z') +
    el('M150 367.4C154 367.4 157 370.4 157 374C157 377.6 154 380.6 150 380.6C146 380.6 143 377.6 143 374C143 370.4 146 367.4 150 367.4Z', `fill="#e04a24" filter="url(#${P}-aurea)"`);

  // ---- a peruca listrada, a cabeça de falcão (virada para a esquerda, Hórus olha para a direita) e o colar
  let stripes = '';
  for (let i = 0; i < 24; i++) stripes += `M96 ${f(150 + i * 5 + 12)}Q124 ${f(150 + i * 5 + 2)} 150 ${f(150 + i * 5 - 7)}Q176 ${f(150 + i * 5 + 2)} 204 ${f(150 + i * 5 + 12)}`;
  const WIG = 'M150 142C126 142 112 156 110 176C108 200 106 222 100 246H132C136 226 138 206 137 186H163C162 206 164 226 168 246H200C194 222 192 200 190 176C188 156 174 142 150 142Z';
  const BIG: Matrix = [1.08, 0, 0, 1.08, -12, -19.6];
  const wig =
    lapis(move(WIG, BIG)).replace(`${P}-fina`, `${P}-volume`) +
    `<g transform="matrix(${BIG.join(' ')})"><g clip-path="url(#${P}-peruca)"><g filter="url(#${P}-aurea)">${el(stripes, `fill="none" stroke="url(#${P}-ouro)" stroke-width="2.4"`)}</g></g></g>` +
    both((flip) => gold(X(move('M101 240H132.6L131 249H99Z', BIG), flip)));
  const head = falconHead(P, [-1.02, 0, 0, 1.02, 305, 8], 101, { nape: '#fff0c0', face: '#fff2cc', malar: '#5a2208', brow: '#a86a1c', glow: '#fff0a0' });
  const ring = (rr: number, w: number, c: string, dash?: string): string => `<path d="M${f(150 - rr)} 224A${rr} ${f(rr * 0.76)} 0 0 0 ${f(150 + rr)} 224" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  let drops = '';
  // Sem as gotas das pontas: elas sobravam soltas atrás dos ombros.
  for (let i = 4; i < 19; i++) {
    const a = Math.PI * (0.04 + (i / 22) * 0.92);
    drops += move('M-2 0C-3.2 3.2 -1.8 7 0 8.4C1.8 7 3.2 3.2 2 0Z', place(150 + Math.cos(a) * 50, 224 + Math.sin(a) * 38, (a * 180) / Math.PI - 90));
  }
  const collar =
    gold(drops) +
    `<g filter="url(#${P}-aurea)">${el('M99 224A51 38.6 0 0 0 201 224L174 212C164 224 136 224 126 212Z', `fill="#c4862a"`)}${ring(46, 5.2, '#1c3a9a', '3.2 1.1')}${ring(39.4, 4.6, '#d8462a', '3 1.1')}${ring(33.4, 4.2, '#2ab8b0', '2.8 1')}${ring(27.8, 3.8, '#1c3a9a', '2.6 1')}${ring(22.8, 3.6, '#d8462a', '2.4 0.9')}${ring(18, 3.4, '#2ab8b0', '2.2 0.9')}${ring(13.4, 3, '#ffe2a0')}</g>` +
    // A sombra do bico e do queixo no colar.
    `<ellipse cx="148" cy="223" rx="24" ry="9" fill="#3a1404" fill-opacity=".75" filter="url(#${P}-b3)"/>`;

  const rims = `<g style="mix-blend-mode:screen" opacity=".4">${[UPPER].map((d) => el(d, `fill="#000" filter="url(#${P}-lado-e)"`) + el(mirror(d, 150), `fill="#000" filter="url(#${P}-lado-d)"`)).join('')}</g>`;

  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="404" rx="110" ry="9" fill="#140602" fill-opacity=".7" filter="url(#${P}-b3)"/>`) +
    group(`${P}-criatura-corpo`, sol + corpo + wig + head + collar + `<g clip-path="url(#${P}-abas)">${wig}</g>` + arms) +
    group(`${P}-criatura-detalhe`, '') +
    group(`${P}-criatura-luz`, rims);

  // O sol está atrás dele: a proa de cá pega o reflexo da água, e a popa entra na sombra do próprio casco. É ali que o naipe pousa no campo.
  const primeiroPlano = crew + barca + `<rect y="270" width="300" height="150" fill="url(#${P}-queda)"/><ellipse cx="112" cy="404" rx="70" ry="6" fill="#ffd870" fill-opacity=".35" filter="url(#${P}-b3)"/>`;
  const glow = `<g fill="#fff8d8">${motes(101, 90, 150, 230, 140, 140, 0.3, 1.2)}</g><g fill="#ffd860" filter="url(#${P}-b1)">${motes(102, 30, 150, 220, 120, 120, 0.9, 2.2)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: glow + grain.body };
}

export const ra: CardSpec = {
  deck: 'egito',
  file: '10-ra',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'Rá, o sol: de pé na barca solar, de frente, gancho e mangual cruzados, cabeça de falcão de perfil dentro do disco aceso cercado pela naja de ouro, raios que descem até a água.',
  draw,
};
