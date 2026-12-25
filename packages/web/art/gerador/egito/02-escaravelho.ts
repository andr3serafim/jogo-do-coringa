/**
 * Egito 2, o Escaravelho amaldiçoado (faixa 1). Visto de cima, em diagonal, rolando no lugar do sol uma esfera morta que queima em verde. A
 * carapaça é de quitina negra com brilho de esmeralda, rachada pela maldição; a luz da esfera acende as placas pela frente e risca, na laje, o
 * selo de hieróglifos em volta. Escaravelhos menores saem da areia nos cantos.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { GLYPHS } from '../egipcio/tumba.ts';
import { at, calm, crack, el, f2, film, fissure, linear, mirror, move, place, radial, ramp, relief, ribbon, spine, type Matrix } from './comum.ts';

const P = 'g02';
/** O centro da esfera e o do corpo (a junção do tórax com os élitros). */
const ORB: Pt = [170, 160];
const M: Matrix = place(146, 262, 14, 0.96);


// O corpo em coordenadas próprias (cabeça para cima, a junção do tórax com os élitros na origem), levado por `M`.
const m = (d: string): string => move(d, M);
const both = (d: string): string => m(d) + m(mirror(d, 0));
const ELYTRON = 'M-0.6 3C-14 -3 -33 -3 -45 8C-57 28 -55 60 -40 83C-30 97 -12 106 -0.6 107Z';
const PRONOTUM = 'M0 1C-18 3 -36 3 -45 -3C-54 -14 -53 -30 -42 -41C-35 -48 -30 -53 -27 -55C-16 -51 16 -51 27 -55C30 -53 35 -48 42 -41C53 -30 54 -14 45 -3C36 3 18 3 0 1Z';
const HEAD = 'M-26 -48C-34 -54 -37 -62 -33 -69L-27 -68C-28 -73 -27 -77 -24 -80L-18 -76C-17 -81 -14 -85 -11 -86L-6 -81C-4 -83 -2 -84 0 -84C2 -84 4 -83 6 -81L11 -86C14 -85 17 -81 18 -76L24 -80C27 -77 28 -73 27 -68L33 -69C37 -62 34 -54 26 -48C12 -44 -12 -44 -26 -48Z';

function draw() {
  const r = rng(202);
  const zones = calm(P, '#050403', 0.88);
  const grain = film(`${P}-grao`, 7, 0.16);

  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-laje`, [168, 190], 250, [[0, '#b8c08a'], [0.26, '#6c6c48'], [0.6, '#2c261c'], [1, '#0a0806']])}
${radial(`${P}-luz`, ORB, 190, [[0, '#c8ff8a', 0.75], [0.2, '#6ed840', 0.4], [0.5, '#2a7a20', 0.12], [0.8, '#0a3010', 0]])}
${radial(`${P}-coroa`, ORB, 74, [[0, '#f4ffd0'], [0.42, '#d8ff8a'], [0.55, '#7ce83e', 0.9], [0.78, '#2f9a2a', 0.35], [1, '#0a3a10', 0]])}
${radial(`${P}-esfera`, [ORB[0] - 8, ORB[1] + 10], 46, [[0, '#2c3a22'], [0.5, '#121a10'], [1, '#020402']])}
${linear(`${P}-elitro`, at(M, [0, -6]), at(M, [0, 104]), [[0, '#1c6a42'], [0.28, '#0f4a3c'], [0.62, '#0a2a36'], [1, '#16122e']])}
${linear(`${P}-torax`, at(M, [0, -56]), at(M, [0, 6]), [[0, '#2c7a36'], [0.4, '#125038'], [1, '#08262a']])}
${linear(`${P}-cabeca`, at(M, [0, -88]), at(M, [0, -48]), [[0, '#2a6a2a'], [1, '#0c3226']])}
${linear(`${P}-perna`, at(M, [0, -100]), at(M, [0, 120]), [[0, '#24522a'], [0.4, '#143028'], [1, '#0e1620']])}
${linear(`${P}-iris`, at(M, [-52, 0]), at(M, [52, 0]), [[0, '#6a2aa0', 0.75], [0.2, '#1a6ab0', 0.5], [0.42, '#c8b030', 0.35], [0.5, '#d8d040', 0.1], [0.58, '#c8b030', 0.35], [0.8, '#1a6ab0', 0.5], [1, '#6a2aa0', 0.75]])}
${radial(`${P}-brilho`, at(M, [-4, -46]), 40, [[0, '#f4ffd8', 0.95], [0.35, '#b8ff8a', 0.4], [1, '#4ae05a', 0]], 0.42)}
${relief(`${P}-quitina`, { soft: 4.2, height: 9, from: 284, elevation: 34, light: '#f2ffd8', diffuse: 1.55, ambient: 0.16, spec: 1.15, shine: 26, specColor: '#e8ffc0' })}
${relief(`${P}-fina`, { soft: 1.5, height: 3.6, from: 284, elevation: 34, light: '#f2ffd8', diffuse: 1.5, ambient: 0.16, spec: 1, shine: 18, specColor: '#d8ffa8' })}
${relief(`${P}-pedra`, { soft: 1.6, height: 7, from: 285, elevation: 48, light: '#ffffff', diffuse: 1.35, ambient: 0.05, spec: 0, shine: 8, grain: { freq: '.035 .05', amount: 0.9, seed: 21 } })}
${relief(`${P}-crosta`, { soft: 5, height: 9, from: 90, elevation: 34, light: '#d8ff9a', diffuse: 1.5, ambient: 0.16, spec: 0.3, shine: 9, specColor: '#baff6a', grain: { freq: '.12', amount: 0.8, seed: 5 } })}
<filter id="${P}-chama" filterUnits="userSpaceOnUse" x="60" y="40" width="240" height="240"><feTurbulence type="fractalNoise" baseFrequency=".045 .06" numOctaves="3" seed="11"/><feDisplacementMap in="SourceGraphic" scale="26" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="${P}-areia" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="420" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 .74  0 0 0 0 .62  0 0 0 0 .42  0 3 0 0 -1.5"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="${P}-orbe"><circle cx="${ORB[0]}" cy="${ORB[1]}" r="35.4"/></clipPath>
<clipPath id="${P}-casco"><path d="${m(ELYTRON)}${m(mirror(ELYTRON, 0))}${m(PRONOTUM)}"/></clipPath>
<mask id="${P}-sobe" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><linearGradient id="${P}-sobe-g" gradientUnits="userSpaceOnUse" x1="0" y1="96" x2="0" y2="140"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff"/></linearGradient><rect width="300" height="420" fill="url(#${P}-sobe-g)"/></mask>`;

  // ---- a laje: placas de pedra com juntas fundas, o selo gravado em volta do bicho e a areia por cima
  const slabs = ['M-10 -10H118L111 92L-10 103Z', 'M122 -10H310V85L115 92Z', 'M-10 107L111 96L104 214L-10 226Z', 'M115 96L310 89V209L108 214Z', 'M-10 230L104 218L111 330L-10 340Z', 'M108 218L310 213V326L115 330Z', 'M-10 344L111 334L106 430H-10Z', 'M115 334L310 330V430H110Z']
    .map((d, i) => el(d, `fill="${['#a08868', '#94805e', '#a89070', '#988464', '#8e7a5c', '#a48c6a', '#887454', '#927e60'][i]}" filter="url(#${P}-pedra)"`))
    .join('');
  const C: Pt = [152, 238];
  let seal = '';
  let marks = '';
  for (const [R, w] of [[132, 1.6], [128, 0.7], [104, 1.2]] as const) seal += `<circle cx="${C[0]}" cy="${C[1]}" r="${R}" stroke-width="${w}"/>`;
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    const rad = (a * Math.PI) / 180;
    const [x, y] = [C[0] + Math.sin(rad) * 116, C[1] - Math.cos(rad) * 116];
    marks += `<path d="${GLYPHS[(i * 5 + 2) % GLYPHS.length]}" transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(1.45) translate(-5 -5)"/>`;
    const b = ((a + 180 / n) * Math.PI) / 180;
    seal += `<path d="M${f(C[0] + Math.sin(b) * 106)} ${f(C[1] - Math.cos(b) * 106)}L${f(C[0] + Math.sin(b) * 126)} ${f(C[1] - Math.cos(b) * 126)}" stroke-width=".6"/>`;
  }
  const carved = (color: string, o: number, extra = ''): string => `<g fill="none" stroke="${color}" stroke-opacity="${o}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"${extra}>${seal}${marks}</g>`;
  const floorCracks = crack(31, [96, 300], 160, 90, 2) + crack(32, [214, 214], -8, 80, 2) + crack(33, [120, 340], 100, 70, 2);
  const longe =
    `<rect width="300" height="420" fill="#0a0d08"/>${slabs}` +
    el(floorCracks, 'fill="none" stroke="#020302" stroke-width="1.6" stroke-opacity=".85"') +
    el(floorCracks, 'fill="none" stroke="#9ab06a" stroke-width=".5" stroke-opacity=".35" transform="translate(.6 .9)"') +
    carved('#020402', 0.9) +
    carved('#c8b888', 0.4, ' transform="translate(.5 .8)"') +
    `<rect width="300" height="420" fill="url(#${P}-laje)" style="mix-blend-mode:multiply"/>` +
    // As marcas acesas perto da esfera, apagadas longe.
    `<mask id="${P}-perto" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><radialGradient id="${P}-perto-g" gradientUnits="userSpaceOnUse" cx="${ORB[0]}" cy="${ORB[1]}" r="220"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect width="300" height="420" fill="url(#${P}-perto-g)"/></mask>` +
    `<g mask="url(#${P}-perto)">${carved('#6ee03a', 0.75, ` filter="url(#${P}-b1)"`)}${carved('#d8ff9a', 0.8)}</g>` +
    `<rect width="300" height="420" fill="url(#${P}-luz)" style="mix-blend-mode:screen"/>`;
  // A areia soprada por cima da laje: montes baixos e esfumados, com o grão.
  const drift = (x: number, y: number, rx: number, ry: number, deg: number): string => `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" transform="translate(${x} ${y}) rotate(${deg})"/>`;
  const drifts = drift(20, 404, 130, 34, 8) + drift(210, 418, 120, 26, -4) + drift(6, 262, 30, 80, 4) + drift(304, 250, 26, 90, -3);
  const meio =
    `<g fill="#54462c" filter="url(#${P}-b12)" opacity=".8">${drifts}</g>` +
    `<g filter="url(#${P}-areia)" opacity=".5"><g fill="#fff" filter="url(#${P}-b6)">${drifts}</g></g>` +
    zones.body;

  // ---- o corpo

  // As pernas: fêmur, tíbia (denteada na da frente, com esporas nas outras) e tarso com garras.
  const limb = (pts: readonly Pt[], w: readonly (readonly [number, number])[]): string => ribbon(spine(pts, 22), ramp(w));
  const spikes = (pts: readonly Pt[], from: number, to: number, count: number, len: number, side: number): string => {
    const ks = spine(pts, 60);
    let d = '';
    for (let i = 0; i < count; i++) {
      const k = ks[Math.round((from + ((to - from) * i) / Math.max(1, count - 1)) * 59)]!;
      const b: Pt = k.p;
      const tip: Pt = [b[0] + k.n[0] * side * len + k.t[0] * len * 0.7, b[1] + k.n[1] * side * len + k.t[1] * len * 0.7];
      d += `M${f2(b[0] - k.t[0] * 2)} ${f2(b[1] - k.t[1] * 2)}L${f2(tip[0])} ${f2(tip[1])}L${f2(b[0] + k.t[0] * 2)} ${f2(b[1] + k.t[1] * 2)}Z`;
    }
    return d;
  };
  const legs: { femur: string; tibia: string; tarso: string }[] = [
    {
      femur: limb([[-30, -38], [-46, -48], [-57, -58]], [[0, 7], [0.5, 8.4], [1, 5.4]]),
      tibia: limb([[-55, -56], [-58, -76], [-47, -96], [-36, -108]], [[0, 4.6], [0.5, 7.4], [0.85, 8], [1, 3.4]]) + spikes([[-55, -56], [-58, -76], [-47, -96], [-36, -108]], 0.25, 0.92, 4, 15, -1),
      tarso: limb([[-40, -106], [-33, -112], [-26, -113]], [[0, 1.8], [1, 0.9]]),
    },
    {
      femur: limb([[-34, 4], [-56, 0], [-72, -8]], [[0, 6], [0.5, 7.4], [1, 4.6]]),
      tibia: limb([[-71, -9], [-84, 8], [-92, 30]], [[0, 3.8], [0.6, 5], [1, 4.8]]) + spikes([[-71, -9], [-84, 8], [-92, 30]], 0.35, 0.98, 4, 10, 1) + spikes([[-71, -9], [-84, 8], [-92, 30]], 0.9, 0.98, 1, 9, -1),
      tarso: limb([[-92, 29], [-97, 42], [-94, 54], [-98, 64]], [[0, 2], [1, 0.8]]),
    },
    {
      femur: limb([[-36, 44], [-56, 50], [-68, 60]], [[0, 6], [0.5, 7.6], [1, 4.6]]),
      tibia: limb([[-67, 58], [-72, 80], [-70, 104]], [[0, 3.8], [0.6, 5.2], [1, 5]]) + spikes([[-67, 58], [-72, 80], [-70, 104]], 0.35, 0.98, 4, 10, 1) + spikes([[-67, 58], [-72, 80], [-70, 104]], 0.9, 0.98, 1, 9, -1),
      tarso: limb([[-70, 103], [-72, 116], [-66, 126], [-67, 136]], [[0, 2], [1, 0.8]]),
    },
  ];
  const legPaths = legs.flatMap((l) => [l.tarso, l.femur, l.tibia]);
  const pernas = [false, true]
    .flatMap((flip) => legPaths.map((d) => el(m(flip ? mirror(d, 0) : d), `fill="url(#${P}-perna)" filter="url(#${P}-fina)"`)))
    .join('');

  // As estrias dos élitros: curvas entre a sutura e a borda, com pontos.
  const edge = spine([[-22, 0], [-45, 10], [-53, 34], [-49, 62], [-36, 86], [-14, 102]], 40);
  let striae = '';
  let pits = '';
  for (let k = 1; k <= 6; k++) {
    const t = k / 7;
    const pts = edge.map((e) => [-1.5 + (e.p[0] + 1.5) * t, 4 + (e.p[1] - 4) * (0.35 + 0.65 * t) + (1 - t) * (e.u * 62)] as Pt);
    striae += pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f2(x)} ${f2(y)}`).join('');
    for (let i = 3; i < 38; i += 3) pits += `M${f2(pts[i]![0] - 0.5)} ${f2(pts[i]![1])}L${f2(pts[i]![0] + 0.5)} ${f2(pts[i]![1])}`;
  }
  // Os pontos miúdos da quitina no tórax e na cabeça.
  let pores = '';
  for (let i = 0; i < 260; i++) {
    const x = between(r, -48, 48);
    const y = between(r, -80, -2);
    if (y > -46 ? Math.hypot(x / 50, (y + 24) / 25) > 0.94 : Math.hypot(x / 30, (y + 62) / 18) > 0.9) continue;
    const [a, b] = at(M, [x, y]);
    pores += `M${f2(a)} ${f2(b)}h.01`;
  }
  const casco = el(m(ELYTRON), `fill="url(#${P}-elitro)" filter="url(#${P}-quitina)"`) + el(m(mirror(ELYTRON, 0)), `fill="url(#${P}-elitro)" filter="url(#${P}-quitina)"`);
  const corpo =
    pernas +
    // O brilho que vaza por baixo do casco.
    el(both('M0 4C-30 0 -48 22 -44 58C-38 88 -16 104 0 106Z'), 'fill="#b8ff5a"') +
    casco +
    el(m('M-8 1L0 17L8 1Z'), `fill="url(#${P}-torax)" filter="url(#${P}-fina)"`) +
    el(m(HEAD), `fill="url(#${P}-cabeca)" filter="url(#${P}-fina)"`) +
    el(m(PRONOTUM), `fill="url(#${P}-torax)" filter="url(#${P}-quitina)"`) +
    el(m(ELYTRON) + m(mirror(ELYTRON, 0)) + m(PRONOTUM), `fill="url(#${P}-iris)" style="mix-blend-mode:color-dodge" opacity=".55"`);

  // ---- a maldição: a carapaça partida, com a luz verde saindo pelas fendas
  const cracks = [fissure(41, [-4, 20], 122, 66, 5, 2), fissure(48, [-22, 47], 250, 30, 2.6, 1), fissure(45, [5, 46], 50, 44, 3.6, 2), fissure(52, [14, -50], 104, 48, 4.4, 2)].map(m).join('');
  const line = (d: string, side = 1): string => el(d, 'fill="none" stroke="#010806" stroke-width="1.2" stroke-opacity=".8"') + el(d, `fill="none" stroke="#8affb0" stroke-width=".5" stroke-opacity=".45" transform="translate(${0.8 * side} .5)"`);
  const detalhe =
    line(m(striae)) +
    line(m(mirror(striae, 0))) +
    el(both(pits), 'fill="none" stroke="#010604" stroke-width="1.5" stroke-linecap="round" stroke-opacity=".8"') +
    el(pores, 'fill="none" stroke="#010604" stroke-width="1" stroke-linecap="round" stroke-opacity=".6"') +
    // O sulco do meio e as bordas do tórax; a quilha da cabeça.
    line(m('M0 -48V-6')) +
    line(both('M-43 -8C-49 -17 -48 -29 -39 -38C-34 -43 -29 -47 -26 -50')) +
    line(m('M-26 -56C-16 -62 -8 -58 0 -64C8 -58 16 -62 26 -56')) +
    el(m('M-30 -44C-14 -49 14 -49 32 -44C16 -36 -14 -36 -30 -44Z'), `fill="url(#${P}-brilho)" style="mix-blend-mode:screen"`) +
    `<g clip-path="url(#${P}-casco)">` +
    el(cracks, `fill="#5ae02a" stroke="#5ae02a" stroke-width="4" stroke-opacity=".7" filter="url(#${P}-b3)"`) +
    // A quina escura da casca, só do lado da luz; e as estrias, por cima, quebram a fenda.
    el(cracks, 'fill="#010604" transform="translate(-.9 -1.3)"') +
    el(cracks, 'fill="#8af03a" stroke="#3a9a1a" stroke-width=".5" stroke-linejoin="round"') +
    el(cracks, `fill="#fbffe0" filter="url(#${P}-b05)" opacity=".85"`) +
    el(m(striae) + m(mirror(striae, 0)), 'fill="none" stroke="#04140c" stroke-width=".9" stroke-opacity=".7"') +
    '</g>' +
    // Os olhos: duas brasas verdes, dos lados da cabeça.
    el(both('M-31 -55C-36 -57 -36 -62 -33 -64C-30 -62 -29 -57 -31 -55Z'), `fill="#8aff3a" filter="url(#${P}-b1)"`) +
    el(both('M-31 -56C-35 -58 -35 -61 -33 -63C-31 -61 -30 -58 -31 -56Z'), 'fill="#f4ffc8"');

  // ---- a esfera morta: crosta negra com fendas verdes, coroa de fogo
  // Uma fenda só, atravessada, e uma lasca: várias iguais em volta do centro desenhavam uma caveira.
  const orbCracks = fissure(63, [ORB[0] - 27, ORB[1] + 3], -34, 62, 7, 2, 20) + fissure(66, [ORB[0] + 8, ORB[1] - 4], 38, 24, 2.6, 1, 20);
  let rays = '';
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + between(r, -0.05, 0.05);
    const l = between(r, 44, i % 3 ? 54 : 66);
    const w = between(r, 0.05, 0.1);
    rays += `M${f(ORB[0] + Math.cos(a - w) * 34)} ${f(ORB[1] + Math.sin(a - w) * 34)}L${f(ORB[0] + Math.cos(a) * l)} ${f(ORB[1] + Math.sin(a) * l)}L${f(ORB[0] + Math.cos(a + w) * 34)} ${f(ORB[1] + Math.sin(a + w) * 34)}Z`;
  }
  const disc = `M${ORB[0] - 36} ${ORB[1]}A36 36 0 1 1 ${ORB[0] + 36} ${ORB[1]}A36 36 0 1 1 ${ORB[0] - 36} ${ORB[1]}Z`;
  const esfera =
    `<g mask="url(#${P}-sobe)"><circle cx="${ORB[0]}" cy="${ORB[1]}" r="74" fill="url(#${P}-coroa)"/>` +
    el(rays, `fill="#b8ff5a" filter="url(#${P}-chama)"`) +
    el(rays, `fill="#f4ffd0" filter="url(#${P}-chama)" opacity=".55" transform="translate(${f(ORB[0] * 0.12)} ${f(ORB[1] * 0.12)}) scale(.88)"`) +
    '</g>' +
    el(disc, `fill="url(#${P}-esfera)" filter="url(#${P}-crosta)"`) +
    `<g clip-path="url(#${P}-orbe)">` +
    el(orbCracks, `fill="#6aff2a" stroke="#6aff2a" stroke-width="3" filter="url(#${P}-b2)" opacity=".8"`) +
    el(orbCracks, 'fill="#c8ff6a"') +
    el(orbCracks, `fill="#ffffee" filter="url(#${P}-b05)" opacity=".8"`) +
    '</g>' +
    el(disc, 'fill="none" stroke="#d8ff8a" stroke-width="1.6" stroke-opacity=".9"') +
    el(disc, `fill="none" stroke="#9aff4a" stroke-width="4" stroke-opacity=".6" filter="url(#${P}-b2)"`);

  const shadowBody = both(ELYTRON) + m(PRONOTUM) + m(HEAD) + [false, true].flatMap((x) => legPaths.map((d) => m(x ? mirror(d, 0) : d))).join('');
  const figura =
    group(`${P}-criatura-sombra`, `<g transform="translate(-7 13)">${el(shadowBody, `fill="#010301" fill-opacity=".85" filter="url(#${P}-b3)"`)}</g>`) +
    group(`${P}-criatura-corpo`, esfera + corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, el(m('M-26 -51C-16 -47.4 16 -47.4 26 -51'), `fill="none" stroke="#f0ffc0" stroke-width="1.2" stroke-opacity=".9" stroke-linecap="round" filter="url(#${P}-b05)"`));

  // ---- os escaravelhos menores, saindo da areia
  const small = (x: number, y: number, deg: number, s: number, o: number): string => {
    const k = place(x, y, deg, s);
    const body = move('M0 -12C5 -12 7 -8 7 -4C9 0 9 10 0 14C-9 10 -9 0 -7 -4C-7 -8 -5 -12 0 -12Z', k);
    const legsS = move('M-6 -5L-13 -10L-14 -15M6 -5L13 -10L14 -15M-8 2L-15 2L-18 7M8 2L15 2L18 7M-7 8L-13 13L-13 19M7 8L13 13L13 19', k);
    // A sombra foge da esfera, e a borda virada para ela acende.
    const [dx, dy] = [x - ORB[0], y - ORB[1]];
    const l = Math.hypot(dx, dy);
    const shift = (t: number): string => ` transform="translate(${f2((dx / l) * t)} ${f2((dy / l) * t)})"`;
    return `<g opacity="${o}">${el(legsS + body, `fill="#010301" fill-opacity=".8" stroke="#010301" stroke-width="1.4" stroke-opacity=".6" filter="url(#${P}-b1)"${shift(4)}`)}${el(body, `fill="#8aff4a"${shift(-0.9)}`)}${el(legsS, `fill="none" stroke="#10261a" stroke-width="${f(1.8 * s)}" stroke-linecap="round" stroke-linejoin="round"`)}${el(body, `fill="#0c2a1e" filter="url(#${P}-fina)"`)}${el(move('M0 -4V13M-7 -4Q0 -1 7 -4', k), 'fill="none" stroke="#010604" stroke-width=".8"')}</g>`;
  };
  const primeiroPlano = small(52, 214, 58, 0.72, 0.95) + small(40, 318, 32, 0.95, 0.95) + small(86, 386, 14, 0.8, 0.85) + small(256, 232, -48, 0.7, 0.9) + small(268, 170, -70, 0.55, 0.75);

  const sparks = `<g fill="#d8ff8a">${motes(71, 60, 168, 190, 110, 120, 0.3, 1)}</g><g fill="#8aff3a" filter="url(#${P}-b1)">${motes(72, 22, 168, 180, 90, 90, 0.8, 2)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: sparks + grain.body };
}

export const escaravelho: CardSpec = {
  deck: 'egito',
  file: '02-escaravelho',
  key: '02',
  tier: 1,
  prefix: P,
  figure: 'criatura',
  about: 'O escaravelho amaldiçoado: visto de cima, em diagonal, de carapaça esmeralda rachada, rolando uma esfera morta que queima em verde sobre um selo de hieróglifos.',
  draw,
};
