/**
 * Egito 4, a Múmia (faixa 2). De frente, saindo do sarcófago: as duas mãos agarradas à borda, os ombros curvados, a cabeça baixa. As faixas
 * de linho dão a volta em cada volume, uma por uma, com fiapos e pontas soltas; no rosto, a fresta escura entre elas guarda só dois olhos
 * acesos em ciano. Luz de tocha, fraca, do alto à esquerda; de dentro do sarcófago sobe a luz fria da maldição, que acende o linho por baixo.
 */
import { between, blurs, f, group, motes, rng, type CardSpec, type Pt } from '../lib.ts';
import { GLYPHS } from '../egipcio/tumba.ts';
import { at, calm, el, f2, film, linear, mix, move, off, place, radial, ramp, relief, ribbon, spine, type Knot } from './comum.ts';

const P = 'g04';
/** O crânio, baixo e largo, com as têmporas fundas, as maçãs altas e o queixo caído; o tronco, de ombros erguidos. */
const HEAD = 'M150 118C128 118 113 132 111 154C110 163 113 169 113 176C110 183 113 190 120 194C122 204 124 212 130 221C136 229 143 232 150 232C157 232 164 229 170 221C176 212 178 204 180 194C187 190 190 183 187 176C187 169 190 163 189 154C187 132 172 118 150 118Z';
const TORSO = 'M132 206C116 212 96 214 82 228C80 250 92 268 97 290C101 312 102 330 101 350H199C198 330 199 312 203 290C208 268 220 250 218 228C204 214 184 212 168 206Z';
const HT = place(30.6, 1, 4, 0.86);

function draw() {
  const r = rng(404);
  const zones = calm(P, '#060403', 0.88);
  const grain = film(`${P}-grao`, 13, 0.13);
  const defs = `
${blurs(P)}
${zones.defs}${grain.defs}
${radial(`${P}-fundo`, [138, 196], 250, [[0, '#d8a868'], [0.22, '#94663a'], [0.5, '#4a2e1c'], [0.78, '#1c110b'], [1, '#080504']])}
${radial(`${P}-frio`, [150, 330], 150, [[0, '#8af6ff', 0.75], [0.25, '#2ab8d0', 0.42], [0.6, '#0a5a78', 0.16], [1, '#04202c', 0]], 0.7)}
${radial(`${P}-olho`, [0, 0], 9, [[0, '#ffffff'], [0.22, '#c8fbff'], [0.5, '#2ad8f0', 0.75], [1, '#0a7a9a', 0]])}
${linear(`${P}-ouro`, [30, 330], [270, 330], [[0, '#8a6424'], [0.2, '#f0cc78'], [0.36, '#b8862e'], [0.52, '#6a4816'], [0.7, '#34220c'], [1, '#140c05']])}
${linear(`${P}-resina`, [20, 0], [280, 0], [[0, '#4a3626'], [0.3, '#5c4430'], [0.62, '#32241a'], [1, '#17100c']])}
${radial(`${P}-queda`, [262, 372], 170, [[0, '#0a0606', 0.66], [0.42, '#0c0706', 0.54], [0.72, '#120a08', 0.28], [1, '#120a08', 0]], 0.92)}
${linear(`${P}-tinta`, [20, 0], [280, 0], [[0, '#fff', 0.85], [0.45, '#fff', 0.75], [0.75, '#fff', 0.42], [1, '#fff', 0.24]])}
<mask id="${P}-tinta-m" maskUnits="userSpaceOnUse" x="0" y="300" width="300" height="120"><rect y="300" width="300" height="120" fill="url(#${P}-tinta)"/></mask>
${relief(`${P}-volume`, { soft: 9, height: 24, from: 222, elevation: 38, light: '#ffe4b8', diffuse: 1.55, ambient: 0.1, spec: 0.12, shine: 6, specColor: '#ffd8a0' })}
${radial(`${P}-torax`, [128, 256], 104, [[0, '#fff', 0], [0.42, '#8a5a30', 0.12], [0.75, '#2a1408', 0.62], [1, '#0a0402', 0.9]], 1.2)}
${relief(`${P}-osso`, { soft: 2.2, height: 7, from: 222, elevation: 40, light: '#ffe4b8', diffuse: 1.6, ambient: 0.1, spec: 0.22, shine: 9, specColor: '#ffd8a0', grain: { freq: '.12 .2', amount: 0.32, seed: 14 } })}
${relief(`${P}-dedo`, { soft: 3, height: 8, from: 222, elevation: 38, light: '#ffe4b8', diffuse: 1.6, ambient: 0.12, spec: 0.14, shine: 6, specColor: '#ffd8a0' })}
${relief(`${P}-faixa`, { soft: 0.8, height: 1.9, from: 250, elevation: 46, light: '#ffffff', diffuse: 1.35, ambient: 0.06, spec: 0, shine: 6, grain: { freq: '.42 .5', amount: 0.32, seed: 9 } })}
${relief(`${P}-debaixo`, { soft: 7, height: 20, from: 92, elevation: 20, light: '#000000', diffuse: 0, ambient: 0, spec: 1, shine: 7, specColor: '#3ad0e8' })}
${relief(`${P}-parede`, { soft: 1.8, height: 7, from: 225, elevation: 48, light: '#ffffff', diffuse: 1.35, ambient: 0.05, spec: 0, shine: 8, grain: { freq: '.04 .05', amount: 0.9, seed: 31 } })}
${relief(`${P}-joia`, { soft: 1.6, height: 5, from: 240, elevation: 38, light: '#fff0c8', diffuse: 1.4, ambient: 0.2, spec: 0.9, shine: 16, specColor: '#ffe8b0' })}
<clipPath id="${P}-cabeca"><path d="${move(HEAD, HT)}"/></clipPath>
<clipPath id="${P}-tronco"><path d="${TORSO}"/></clipPath>
<clipPath id="${P}-gola"><path d="M134 190H167C168 200 174 207 186 212L198 226H102L116 212C128 207 133 200 134 190Z"/></clipPath><clipPath id="${P}-ombros"><path d="${TORSO}M122 214C96 212 72 226 56 250L44 280L80 290L104 262L196 262L220 290L256 280L244 250C228 226 204 212 178 214Z"/></clipPath>`;

  // ---- a parede da câmara: blocos, um nicho com colunas de hieróglifos e a luz da tocha atrás da figura
  let blocks = '';
  for (let y = -6, row = 0; y < 330; y += 42, row++) {
    for (let x = row % 2 ? -46 : -8; x < 310; x += 76) {
      const c = mix('#a88a66', '#8a6e50', r());
      blocks += el(`M${x + 1.2} ${y + 1.2}H${x + 74.8}V${y + 40.8}H${x + 1.2}Z`, `fill="${c}" filter="url(#${P}-parede)"`);
    }
  }
  let glyphs = '';
  for (const x of [28, 45, 238, 255]) for (let y = 142; y < 318; y += 16) glyphs += `<path d="${GLYPHS[Math.floor(r() * GLYPHS.length)]}" transform="translate(${x} ${y}) scale(1.25)"/>`;
  const rules = 'M24 134V322M42 134V322M60 134V322M234 134V322M252 134V322M270 134V322';
  const longe =
    blocks +
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#140a04" stroke-width="1.3" stroke-opacity=".85">${glyphs}<path d="${rules}"/></g><g stroke="#ffd8a0" stroke-width=".5" stroke-opacity=".4" transform="translate(.7 .8)">${glyphs}<path d="${rules}"/></g></g>` +
    `<rect width="300" height="420" fill="url(#${P}-fundo)" style="mix-blend-mode:multiply"/>`;
  const meio = zones.body + `<rect width="300" height="420" fill="url(#${P}-frio)" style="mix-blend-mode:screen" opacity=".55"/>`;

  // ---- o linho: faixas que dão a volta num volume, da ponta para a base, cada uma com a barra gasta
  const LINEN = ['#e8d6b0', '#dcc698', '#cfb788', '#efe0c0', '#c4a878', '#d8c49c'];
  interface Wrap {
    step: number;
    thick: number;
    bulge: number;
    tilt: number;
    skip?: (u: number) => boolean;
    tone?: number;
  }
  const wrap = (ks: readonly Knot[], w: (u: number) => number, o: Wrap): string => {
    const len = ks.reduce((s, k, i) => (i ? s + Math.hypot(k.p[0] - ks[i - 1]!.p[0], k.p[1] - ks[i - 1]!.p[1]) : 0), 0);
    const count = Math.round(len / o.step);
    const out: string[] = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      if (o.skip?.(u)) continue;
      const k = ks[Math.round(u * (ks.length - 1))]!;
      const L = w(u) + 2;
      const tilt = (i % 2 ? 1 : -0.7) * o.tilt + between(r, -0.07, 0.07);
      const pts = [-1, -0.5, 0, 0.5, 1].map((s): Pt => off(k, s * L, o.bulge * L * (1 - s * s) + tilt * s * L));
      const line = spine(pts, 14);
      const d = ribbon(line, (v) => o.thick * (0.92 + 0.12 * Math.sin(v * 9 + i * 2)));
      const c = mix(LINEN[Math.floor(r() * LINEN.length)]!, '#5a4028', (o.tone ?? 0) + between(r, 0, 0.16));
      out.push(el(d, `fill="${c}" filter="url(#${P}-faixa)"`));
      // Fiapos na barra de baixo.
      let threads = '';
      for (let t = 0; t < 4; t++) {
        const q = line[Math.floor(between(r, 1, 13))]!;
        const e = off(q, o.thick * 0.95);
        threads += `M${f2(e[0])} ${f2(e[1])}q${f(between(r, -1.4, 1.4))} ${f(between(r, 0.8, 2.4))} ${f(between(r, -2, 2))} ${f(between(r, 1.6, 4))}`;
      }
      out.push(el(threads, 'fill="none" stroke="#c8ae80" stroke-width=".35" stroke-opacity=".8"'));
    }
    return out.reverse().join('');
  };

  // Um membro: o volume escuro por baixo, as faixas por cima, tudo com a luz do volume.
  const limb = (id: string, pts: readonly Pt[], stops: readonly (readonly [number, number])[], o: Wrap): string => {
    const ks = spine(pts, 60);
    const w = ramp(stops);
    const d = ribbon(ks, w);
    return `<clipPath id="${P}-${id}"><path d="${d}"/></clipPath><g clip-path="url(#${P}-${id})">${el(d, 'fill="#4a3420"')}${wrap(ks, w, o)}</g>`;
  };

  const armW = { step: 8.6, thick: 5.6, bulge: 0.24, tilt: 0.2 };
  const armPts: readonly Pt[] = [[122, 222], [94, 230], [70, 252], [51, 284]];
  const armStops = [[0, 6], [0.12, 14], [0.3, 20], [0.55, 18], [1, 14]] as const;
  const uppers = limb('bracoe', armPts, armStops, armW) + limb('bracod', [[178, 222], [207, 230], [231, 252], [250, 282]], armStops, { ...armW, tone: 0.05 });
  const lowers = [
    limb('antee', [[49, 276], [58, 298], [77, 326]], [[0, 12], [0.12, 15.4], [0.4, 14], [1, 9.4]], { ...armW, step: 7.4, thick: 4.8 }),
    limb('anted', [[252, 274], [243, 298], [224, 326]], [[0, 12], [0.12, 15.4], [0.4, 14], [1, 9.4]], { ...armW, step: 7.4, thick: 4.8, tone: 0.1 }),
  ].map((d) => `<g filter="url(#${P}-volume)">${d}</g>`).join('');

  const chest = spine([[150, 206], [150, 346]], 60);

  // O pescoço, e as faixas que se cruzam no peito e passam para o braço por cima do ombro: braço e tronco dividem o mesmo volume, sem emenda à vista.
  const neck = limb('pescoco', [[151, 196], [150, 236]], [[0, 15], [0.5, 15.5], [1, 24]], { step: 7.6, thick: 4.8, bulge: 0.34, tilt: 0.12, tone: 0.12 });
  const over = [
    [[148, 274], [124, 248], [102, 238], [82, 247], [64, 272]],
    [[152, 274], [176, 248], [198, 239], [219, 248], [236, 273]],
    [[192, 334], [146, 286], [112, 260], [84, 262], [56, 286]],
    [[108, 336], [156, 284], [190, 260], [217, 262], [246, 286]],
    [[206, 314], [150, 262], [112, 231], [86, 225], [58, 243]],
    [[96, 318], [150, 266], [189, 232], [214, 226], [243, 245]],
  ].map((pts, i) => el(ribbon(spine(pts as unknown as Pt[], 34), (v) => 6 + 0.5 * Math.sin(v * 8 + i * 2)), `fill="${mix(LINEN[(i * 2 + 1) % 6]!, '#5a4028', 0.06 + (i % 3) * 0.05)}" filter="url(#${P}-faixa)"`)).join('');
  // As voltas do pescoço, que descem para o trapézio e escondem a emenda com o peito.
  const throat = [
    [[122, 196], [136, 203], [150, 205], [164, 203], [178, 196]],
    [[119, 203], [134, 210], [150, 212], [166, 210], [181, 203]],
    [[106, 213], [128, 216], [150, 219.6], [172, 216], [194, 213]],
  ].map((pts, i) => el(ribbon(spine(pts as unknown as Pt[], 24), (v) => 4.5 + i * 0.5 + 0.4 * Math.sin(v * 9 + i * 3)), `fill="${mix(LINEN[(i * 2) % 6]!, '#5a4028', 0.12)}" filter="url(#${P}-faixa)"`)).join('');
  const torso =
    `<g filter="url(#${P}-volume)">${neck}</g><g filter="url(#${P}-volume)"><g clip-path="url(#${P}-tronco)">${el(TORSO, 'fill="#4a3420"')}${wrap(chest, () => 72, { step: 9.4, thick: 6.2, bulge: 0.2, tilt: 0.09 })}</g>${uppers}` +
    `<g clip-path="url(#${P}-ombros)">${over}</g><g clip-path="url(#${P}-gola)">${throat}</g></g>` +
    // Esfumada, e não recortada no tronco: o recorte riscava uma linha reta na junta com o braço.
    el(TORSO, `fill="url(#${P}-torax)" filter="url(#${P}-b6)"`) +
    // A dobra da axila, para o braço se soltar do peito.
    el('M97 256C94 262 93 266 92 272M203 256C206 262 207 266 208 272', `fill="none" stroke="#0a0402" stroke-width="7" stroke-opacity=".75" stroke-linecap="round" filter="url(#${P}-b2)"`);

  // ---- a cabeça: a pele seca e as órbitas por baixo; as faixas, com a fresta dos olhos e a da boca
  const h = (d: string): string => move(d, HT);
  const h2 = (q: Pt): Pt => at(HT, q);
  // A caveira de pele seca: a testa, as órbitas fundas, a cavidade do nariz e os dentes cerrados.
  const skin =
    el(h(HEAD), `fill="#8a6a46" filter="url(#${P}-osso)"`) +
    // As maçãs do rosto, altas, e a testa que avança sobre os olhos.
    el(h('M113 178C120 184 128 187 138 187C136 193 131 197 125 197C118 193 114 187 113 178ZM187 178C180 184 172 187 162 187C164 193 169 197 175 197C182 193 186 187 187 178Z'), `fill="#b8925f" filter="url(#${P}-osso)"`) +
    // As órbitas: angulosas, mais baixas para o lado do nariz, sob o osso.
    el(h('M119 169C124 162 134 162 142 169C145 172 144.6 177 140 180C134 183.4 126 182.4 121.6 178.6C118.4 175.6 117.4 172 119 169ZM181 169C176 162 166 162 158 169C155 172 155.4 177 160 180C166 183.4 174 182.4 178.4 178.6C181.6 175.6 182.6 172 181 169Z'), `fill="#050201" stroke="#2a1608" stroke-width="2"`) +
    // O nariz, duas fendas estreitas.
    el(h('M148.6 184C145.6 187 144 192 145 196C147 197.4 148.6 195.6 149 192ZM151.4 184C154.4 187 156 192 155 196C153 197.4 151.4 195.6 151 192Z'), 'fill="#080302"') +
    // As covas da face, entre a maçã e o maxilar.
    el(h('M122 197C126 200 129 206 131 214C125 210 122 204 122 197ZM178 197C174 200 171 206 169 214C175 210 178 204 178 197Z'), `fill="#1a0c06" fill-opacity=".8" filter="url(#${P}-b1)"`) +
    el(h('M132 205C142 201 158 201 168 205C169 212 167 218 164 221C155 225 145 225 136 221C133 218 131 212 132 205Z'), 'fill="#080302"');
  const teeth = [-14, -10.2, -6.2, -2.1, 2.1, 6.2, 10.2, 14]
    .map((x, i) => {
      const w = 1.85 - Math.abs(x) * 0.03;
      const top = 202.4 + Math.abs(x) * 0.12;
      const gap = 212.6 + (i % 3) * 0.5;
      return (
        el(h(`M${f2(150 + x - w)} ${f2(top)}Q${f2(150 + x)} ${f2(top - 1.4)} ${f2(150 + x + w)} ${f2(top)}L${f2(150 + x + w * 0.8)} ${f2(gap)}Q${f2(150 + x)} ${f2(gap + 1.2)} ${f2(150 + x - w * 0.8)} ${f2(gap)}Z`), `fill="#d8c08c" filter="url(#${P}-faixa)"`) +
        (i === 5 ? '' : el(h(`M${f2(150 + x * 0.94 - w * 0.8)} ${f2(gap + 2.4)}H${f2(150 + x * 0.94 + w * 0.8)}L${f2(150 + x * 0.92 + w * 0.7)} ${f2(222 - Math.abs(x) * 0.1)}H${f2(150 + x * 0.92 - w * 0.7)}Z`), `fill="#c4a874" filter="url(#${P}-faixa)"`))
      );
    })
    .join('');
  const face = spine([h2([150, 116]), h2([150, 232])], 80);
  const band = (pts: readonly Pt[], t: number, c: string): string => el(ribbon(spine(pts, 22), (v) => t * (0.94 + 0.1 * Math.sin(v * 7))), `fill="${c}" filter="url(#${P}-faixa)"`);
  const hb = (pts: readonly Pt[], t: number, c: string): string => band(pts.map(h2), t, c);
  const headWraps =
    // A calota: as faixas sobem pelo meio, porque a cabeça está baixa.
    wrap(face, () => 42, { step: 8.4, thick: 5.6, bulge: -0.3, tilt: 0.1, skip: (u) => u > 0.24 }) +
    hb([[106, 142], [130, 141], [160, 147], [196, 160]], 5, '#dcc698') +
    hb([[106, 159], [124, 154], [150, 156], [196, 149]], 5.6, '#efe0c0') +
    // A que atravessa o rosto, da têmpora ao queixo, e tapa meia órbita; as da maçã e do queixo.
    hb([[196, 158], [184, 176], [168, 194], [146, 212], [122, 224]], 5.6, '#e4d2aa') +
    hb([[196, 172], [186, 190], [174, 206], [158, 226]], 5, '#c9b184') +
    hb([[106, 176], [116, 192], [124, 208], [140, 228]], 4.6, '#d4be92') +
    hb([[120, 218], [136, 227], [150, 230], [166, 227], [182, 212]], 5, '#dcc698');
  // As sombras do crânio por cima do linho: têmpora, a cova da face e por baixo da faixa da testa.
  const bone =
    el(h('M110 162C114 176 112 188 122 204C126 194 122 176 118 166ZM190 162C186 176 188 188 178 204C174 194 178 176 182 166Z'), `fill="#120804" fill-opacity=".55" filter="url(#${P}-b2)"`) +
    el(h('M112 158C126 157 140 163 150 172C160 163 174 157 188 158C180 162 166 168 158 171C155 172 152 175 150 178C148 175 145 172 142 171C134 168 120 162 112 158Z'), `fill="#050201" fill-opacity=".8" filter="url(#${P}-b1)"`);
  // O olho: uma brasa ciano no fundo da órbita, com a luz que lambe a borda do osso.
  const eye = (q: Pt, s: number, flip = false): string => {
    const [ex, ey] = h2(q);
    return (
      `<g transform="translate(${f2(ex)} ${f2(ey)}) scale(${s})"><circle r="17" fill="#1ab8d8" fill-opacity=".42" filter="url(#${P}-b6)"/><circle r="9" fill="url(#${P}-olho)"/>` +
      `<ellipse rx="3" ry="2.4" fill="#ffffff" filter="url(#${P}-b05)"/><path d="M-3 -1C-6 -8 -13 -9 -17 -17C-11 -13 -4 -12 1 -3Z" fill="#7af0ff" fill-opacity=".5" filter="url(#${P}-b1)" transform="scale(${flip ? -1 : 1} 1)"/></g>`
    );
  };
  const cabeca = `<g filter="url(#${P}-volume)"><g clip-path="url(#${P}-cabeca)">${skin}${teeth}${headWraps}${bone}</g></g>`;

  // ---- as mãos na borda: cinco dedos ossudos, enfaixados até a segunda junta, com a unha escura
  const hand = (x: number, y: number, flip: boolean, tone: number): string => {
    const X = (v: number): number => (flip ? x - v : x + v);
    let out = '';
    const back = `M${X(-17)} ${y - 8}C${X(-12)} ${y - 18} ${X(12)} ${y - 18} ${X(18)} ${y - 7}C${X(21)} ${y + 2} ${X(17)} ${y + 8} ${X(12)} ${y + 8}H${X(-15)}C${X(-20)} ${y + 6} ${X(-20)} ${y} ${X(-17)} ${y - 8}Z`;
    out += el(back, `fill="${mix('#d8c49c', '#3a2614', tone)}" filter="url(#${P}-dedo)"`);
    for (let b = 0; b < 3; b++) out += band([[X(-20), y - 11 + b * 6.4], [X(0), y - 15 + b * 6.4], [X(20), y - 9 + b * 6.4]], 3.4, mix(LINEN[(b * 2 + 1) % 6]!, '#3a2614', tone));
    // O polegar, deitado por cima da borda, para dentro.
    const th = spine([[X(12), y - 6], [X(22), y - 5], [X(31), y + 1.5]], 16);
    out = el(ribbon(th, ramp([[0, 6], [0.5, 5], [0.8, 4.6], [1, 1.8]])), `fill="${mix('#8a6844', '#2a1a0e', tone)}" filter="url(#${P}-dedo)"`) + band([off(th[6]!, -6), off(th[6]!, 0, 1), off(th[6]!, 6)], 2.6, mix(LINEN[4]!, '#3a2614', tone)) + out;
    // As duas mãos não são a mesma espelhada: a de cá agarra, a de lá abre os dedos.
    const pose = flip
      ? [[-17, 22, -6, 3], [-6.4, 31, -2.6, 1], [4.4, 34, 1.4, 4], [14.6, 27, 6, 2]]
      : [[-14.4, 25, -4, 1], [-5, 34, 0.6, 3], [4.6, 31, 0, 2], [13.4, 23, 4.6, 4]];
    pose.forEach(([dx, len, slant, from], i) => {
      const fx = X(dx!);
      const lean = (flip ? -1 : 1) * slant!;
      const ks = spine([[fx, y - 3], [fx + lean * 0.4, y + len! * 0.4], [fx + lean, y + len!]], 24);
      const w = ramp([[0, 4.8], [0.3, 4.6], [0.42, 5.2], [0.6, 4.1], [0.72, 4.7], [0.9, 3.4], [1, 1.6]]);
      out += el(ribbon(ks, w), `fill="${mix('#8a6844', '#2a1a0e', tone)}" filter="url(#${P}-dedo)"`);
      for (let b = 0; b < 2 + (from! % 3); b++) {
        const k = ks[from! + b * 5]!;
        out += band([off(k, -5.8, 0.6), off(k, 0, 1.8), off(k, 5.8, i % 2 ? -1.4 : 2.2)], b % 2 ? 1.8 : 2.5, mix(LINEN[(i + b * 2) % 6]!, '#3a2614', tone + 0.04));
      }
      const t = ks.at(-1)!;
      out += el(`M${f2(t.p[0] - 2.4)} ${f2(t.p[1] - 5)}Q${f2(t.p[0])} ${f2(t.p[1] - 6.6)} ${f2(t.p[0] + 2.4)} ${f2(t.p[1] - 5)}L${f2(t.p[0] + lean * 0.3)} ${f2(t.p[1] + 3)}Z`, 'fill="#1c120a" stroke="#6a5030" stroke-width=".4"');
    });
    return out;
  };

  // ---- as pontas soltas: tiras chatas que caem, com a ponta rasgada e uma dobra
  const strip = (pts: readonly Pt[], w: number, c: string): string => {
    const ks = spine(pts, 40);
    const d = ribbon(ks, (u) => w * (1 - 0.25 * u));
    const e = ks.at(-1)!;
    const rag = [-1, -0.6, -0.1, 0.3, 0.7, 1].map((v, i) => { const q = off(e, v * w * 0.75, i % 2 ? 0.5 : 4.5 + i * 0.6); return `L${f2(q[0])} ${f2(q[1])}`; }).join('');
    const a = off(e, -w * 0.75);
    return el(ribbon(ks, (u) => w * (1 - 0.25 * u) + 0.8), `fill="#0a0502" fill-opacity=".55" filter="url(#${P}-b1)" transform="translate(1.6 1.8)"`) + el(d + `M${f2(a[0])} ${f2(a[1])}${rag}Z`, `fill="${c}" filter="url(#${P}-faixa)"`);
  };
  const tails = strip([[249, 288], [258, 300], [256, 318], [262, 334]], 3.6, '#8a7048');
  const silhouette = [TORSO, h(HEAD)].join('');
  const under = `<g style="mix-blend-mode:screen" opacity=".95">${el(TORSO, `fill="#000" filter="url(#${P}-debaixo)"`)}${el(h(HEAD), `fill="#000" filter="url(#${P}-debaixo)" opacity=".7"`)}</g>`;
  const amulet =
    `<circle cx="150" cy="276" r="24" fill="#2ac8e0" fill-opacity=".4" filter="url(#${P}-b6)"/>` +
    el(move('M0 -13C7 -13 10 -8 10 -3C13 3 12 12 0 17C-12 12 -13 3 -10 -3C-10 -8 -7 -13 0 -13Z', place(150, 276)), `fill="#e2b45a" filter="url(#${P}-joia)"`) +
    el(move('M0 -9.6C5 -9.6 7.4 -6 7.4 -2.4C9.6 3 9 9.6 0 13.4C-9 9.6 -9.6 3 -7.4 -2.4C-7.4 -6 -5 -9.6 0 -9.6Z', place(150, 276)), `fill="#1ab0c8" filter="url(#${P}-joia)"`) +
    el(move('M0 -1V12M-7.4 -2Q0 1.4 7.4 -2M-4 -8L-6 -11M4 -8L6 -11', place(150, 276)), 'fill="none" stroke="#04303c" stroke-width="1"') +
    `<ellipse cx="148" cy="271" rx="3" ry="2" fill="#e8ffff" fill-opacity=".9" filter="url(#${P}-b05)"/>`;

  // ---- o sarcófago: a borda por onde as mãos passam, a frente pintada
  const RIM = 'M-8 328C60 319 240 319 308 328V346C240 337 60 337 -8 346Z';
  const FRONT = 'M-8 343C60 335 240 335 308 343V430H-8Z';
  let fluting = '';
  for (let x = -2; x < 308; x += 13) fluting += `M${x} 352V372`;
  const wings: string[] = [];
  for (const s of [-1, 1]) {
    for (const [row, len, y] of [[0, 104, 398], [1, 78, 394], [2, 52, 391]] as const) {
      for (let k = 0; k < 11 - row * 2; k++) {
        const a = (k / (11 - row * 2)) * 0.62 - 0.05;
        const x0 = 150 + s * (12 + k * 1.6);
        wings.push(el(`M${f(x0)} ${y - 6}Q${f(x0 + s * len * 0.5)} ${f(y - 16 + a * 40)} ${f(150 + s * (len - k * 4.4))} ${f(y - 8 + a * 48)}Q${f(x0 + s * len * 0.4)} ${f(y + 4 + a * 34)} ${f(x0)} ${y + 3}Z`, `fill="${[['#2a5a9a', '#2aa098'], ['#b0442e', '#e2b45a'], ['#2aa098', '#2a5a9a']][row]![k % 2]}" stroke="#2a1a08" stroke-width=".5"`));
      }
    }
  }
  const coffin =
    el(FRONT, `fill="url(#${P}-resina)" filter="url(#${P}-parede)"`) +
    `<g mask="url(#${P}-tinta-m)">` +
    el('M-8 350H308M-8 374H308', `fill="none" stroke="url(#${P}-ouro)" stroke-width="2.4"`) +
    el(fluting, 'fill="none" stroke="#2a6a8a" stroke-width="7"') +
    el(fluting, 'fill="none" stroke="#b0442e" stroke-width="2.2"') +
    wings.join('') +
    `<circle cx="150" cy="396" r="11" fill="#c8482a" stroke="#e8c070" stroke-width="2"/>` +
    '</g>' +
    `<path d="M-8 346C60 337 240 337 308 346V364C240 354 60 354 -8 364Z" fill="#0a0604" fill-opacity=".55" filter="url(#${P}-b2)"/>` +
    el(RIM, `fill="url(#${P}-ouro)" filter="url(#${P}-joia)"`) +
    el('M-8 337C60 328 240 328 308 337', 'fill="none" stroke="#3a2408" stroke-width="1" stroke-opacity=".7"');

  const inside = el('M20 330C60 320 240 320 280 330L276 316C240 306 60 306 24 316Z', 'fill="#04161c"') + `<ellipse cx="150" cy="326" rx="122" ry="10" fill="#4ae8ff" fill-opacity=".5" filter="url(#${P}-b6)"/>`;
  const corpo =
    tails +
    torso +
    lowers +
    amulet +
    // A sombra da cabeça no peito.
    el('M116 200C124 236 180 240 196 200C194 232 178 252 154 252C130 250 116 230 116 200Z', `fill="#0c0603" fill-opacity=".85" filter="url(#${P}-b6)"`) +
    cabeca;
  const eyes = eye([132, 173], 0.72) + eye([167, 173.6], 0.6, true);

  const figura =
    group(`${P}-criatura-sombra`, `<g transform="translate(14 8)">${el(silhouette, `fill="#040201" fill-opacity=".7" filter="url(#${P}-b6)"`)}</g>` + inside) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, eyes) +
    group(`${P}-criatura-luz`, under);
  const primeiroPlano = coffin + strip([[60, 306], [50, 324], [54, 344], [46, 368]], 3.8, '#c8b080') + hand(70, 326, false, 0) + hand(231, 326, true, 0.5) +
    // A tocha está à esquerda: a luz cai pelo caixão, e a mão de lá entra na sombra do corpo. É ali que o naipe pousa no campo.
    `<rect y="200" width="300" height="220" fill="url(#${P}-queda)"/>`;
  const dust = `<g fill="#ffe0b0">${motes(41, 60, 150, 220, 130, 120, 0.3, 0.9)}</g><g fill="#7af0ff">${motes(42, 34, 150, 280, 110, 70, 0.4, 1.1)}</g><g fill="#4ae0f8" filter="url(#${P}-b1)">${motes(43, 14, 150, 270, 100, 60, 0.8, 1.8)}</g>`;
  return { defs, fundo: group(`${P}-fundo-longe`, longe) + group(`${P}-fundo-meio`, meio), figura, primeiroPlano, efeitos: dust + grain.body };
}

export const mumia: CardSpec = {
  deck: 'egito',
  file: '04-mumia',
  key: '04',
  tier: 2,
  prefix: P,
  figure: 'criatura',
  about: 'A múmia: de frente, saindo do sarcófago com as mãos agarradas à borda, enfaixada em linho, só dois olhos acesos em ciano na fresta do rosto.',
  draw,
};
