/**
 * Humano 10, O Imortal (faixa 5: o humano que venceu a morte). De frente e de pé sobre um monte de crânios, coroas caídas e espadas
 * quebradas: ele sobreviveu a todos os reis. Armadura negra rachada, com ouro derretido brilhando nas fendas (o corpo que se refez); a
 * máscara mortuária de ouro com os olhos acesos; a coroa de espinhos de ouro; no peito, uma ampulheta acesa. A capa esfarrapada se abre
 * como asas, negra por fora e carmim por dentro. As almas dos mortos sobem do monte, em fios de ouro pálido, até as palmas abertas.
 * Atrás, o arco gótico de uma catedral em ruínas contra o céu de brasa e fumaça; cinza caindo. Família de cor: ouro derretido e carmim
 * sobre o negro.
 */
import { between, blurs, f, group, motes, piecesFill, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { ash, bokeh, calmShade, glints, grain, silhouette, smokeFilter, sparkLayer, sparks } from './comum.ts';

const P = 'h10';

const CLOAK = 'M108 194Q64 186 30 206Q20 214 26 226Q34 262 22 300Q16 352 14 404L286 404Q284 352 278 300Q266 262 274 226Q280 214 270 206Q236 186 192 194Z';
const LINING = 'M114 216Q96 280 92 340Q90 372 96 400H204Q210 372 208 340Q204 280 186 216Z';
const LEG_L = 'M127 330L124 394H148L149 332Z';
const LEG_R = 'M151 332L152 394H176L173 330Z';
const TASSETS = 'M116 272H184L194 338Q150 350 106 338Z';
const BREAST = 'M108 204Q150 190 192 204Q200 236 184 272Q150 284 116 272Q100 236 108 204Z';
const GORGET = 'M130 186H170L176 208Q150 216 124 208Z';
const PAULDRON_L = 'M82 214Q84 190 110 185Q132 187 137 204Q131 222 109 228Q87 228 82 214Z';
const PAULDRON_R = 'M218 214Q216 190 190 185Q168 187 163 204Q169 222 191 228Q213 228 218 214Z';
const ARM_L = 'M96 222Q84 250 76 280L91 286Q103 258 114 228Z';
const ARM_R = 'M204 222Q216 250 224 280L209 286Q197 258 186 228Z';
const HAND_L = 'M76 278Q66 286 64 300L68 312L72 302L74 314L78 304L81 314L84 302L88 308L90 292Q92 284 91 284Z';
const HAND_R = 'M224 278Q234 286 236 300L232 312L228 302L226 314L222 304L219 314L216 302L212 308L210 292Q208 284 209 284Z';
const HELM = 'M128 168Q126 138 150 133Q174 138 172 168Q174 188 166 198H134Q126 188 128 168Z';
const MASK = 'M137 166Q137 148 150 146Q163 148 163 166Q163 183 156 191Q150 195 144 191Q137 183 137 166Z';

const PIECES = [CLOAK, LINING, LEG_L, LEG_R, TASSETS, BREAST, GORGET, PAULDRON_L, PAULDRON_R, ARM_L, ARM_R, HAND_L, HAND_R, HELM, MASK];

/** Uma fenda de ouro derretido: caminho quebrado de `a` na direção `deg`, com galhos curtos. */
function crack(r: () => number, a: Pt, deg: number, len: number, segs = 5): string {
  let [x, y] = a;
  let d = `M${f(x)} ${f(y)}`;
  let branches = '';
  for (let i = 0; i < segs; i++) {
    const ang = ((deg + between(r, -35, 35)) * Math.PI) / 180;
    const l = len / segs;
    x += Math.cos(ang) * l;
    y += Math.sin(ang) * l;
    d += `L${f(x)} ${f(y)}`;
    if (r() < 0.35) {
      const b = ((deg + (r() < 0.5 ? -70 : 70)) * Math.PI) / 180;
      branches += `M${f(x)} ${f(y)}l${f(Math.cos(b) * l * 0.7)} ${f(Math.sin(b) * l * 0.7)}`;
    }
  }
  return d + branches;
}

/** Um crânio humano visto de frente (no monte), no centro `x, y`, escala `s` e inclinação `rot`. */
function skull(x: number, y: number, s: number, rot: number, p: string): string {
  const g = (body: string): string => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">${body}</g>`;
  return g(
    `<path d="M-7 0Q-8 -9 0 -10Q8 -9 7 0Q7 4 4 5V8H-4V5Q-7 4 -7 0Z" fill="url(#${p}-osso)"/>` +
      `<path d="M-5 -1Q-3 -4 -1 -1Q-3 2 -5 -1ZM5 -1Q3 -4 1 -1Q3 2 5 -1Z" fill="#0a0404"/>` +
      `<path d="M0 1L-1 3.4H1Z" fill="#0a0404"/><path d="M-3 6.4V8M-1 6.4V8M1 6.4V8M3 6.4V8" stroke="#3a2a1a" stroke-width=".5"/>`,
  );
}

/** Uma coroa caída, inclinada (aro e pontas), opaca de pó. */
function fallenCrown(x: number, y: number, s: number, rot: number, p: string): string {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})"><path d="M-9 3L-10 -5L-5 -1L-2 -8L1 -1L5 -7L7 -1L10 -5L9 3Z" fill="url(#${p}-ouro-velho)" stroke="#1a0e04" stroke-width=".5"/><path d="M-9 1H9" stroke="#2a1604" stroke-width=".6"/><circle cx="0" cy="0.6" r="1.2" fill="#6a0a14"/></g>`;
}

function draw() {
  const r = rng(1010);

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`, true)}
${silhouette(`${P}-silhueta`, PIECES)}
${grain(`${P}-metal-tex`, 1.6, 0.25, 101, 1.2)}
${grain(`${P}-pano-tex`, 0.08, 0.9, 102, 1.3)}
${grain(`${P}-pedra-tex`, 0.05, 0.08, 103, 1.4)}
${smokeFilter(`${P}-fumaca`, 104, [0.3, 0.08, 0.06], 0.01, 0.03)}
<clipPath id="${P}-placas-clip"><path d="${LEG_L}${LEG_R}${TASSETS}${BREAST}${PAULDRON_L}${PAULDRON_R}${ARM_L}${ARM_R}"/></clipPath>
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050203"/><stop offset=".35" stop-color="#1e0507"/><stop offset=".7" stop-color="#5a120c"/><stop offset="1" stop-color="#0a0304"/></linearGradient>
<radialGradient id="${P}-contraluz" gradientUnits="userSpaceOnUse" cx="150" cy="250" r="190"><stop offset="0" stop-color="#ffcf70" stop-opacity=".75"/><stop offset=".2" stop-color="#e0661c" stop-opacity=".5"/><stop offset=".5" stop-color="#7a1810" stop-opacity=".25"/><stop offset="1" stop-color="#7a1810" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pedra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0708"/><stop offset=".5" stop-color="#1e1416"/><stop offset="1" stop-color="#0a0708"/></linearGradient>
<linearGradient id="${P}-negro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4048"/><stop offset=".35" stop-color="#1a1418"/><stop offset=".7" stop-color="#0a080a"/><stop offset="1" stop-color="#020102"/></linearGradient>
<linearGradient id="${P}-negro-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3038"/><stop offset=".5" stop-color="#141014"/><stop offset="1" stop-color="#040304"/></linearGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1014"/><stop offset=".6" stop-color="#0a0608"/><stop offset="1" stop-color="#020102"/></linearGradient>
<linearGradient id="${P}-carmim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a1020"/><stop offset=".6" stop-color="#4a060e"/><stop offset="1" stop-color="#1a0204"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".3" stop-color="#ffcc50"/><stop offset=".65" stop-color="#b87a14"/><stop offset="1" stop-color="#4a2a04"/></linearGradient>
<linearGradient id="${P}-ouro-velho" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8a060"/><stop offset=".5" stop-color="#7a5420"/><stop offset="1" stop-color="#2a1806"/></linearGradient>
<radialGradient id="${P}-mascara" cx=".42" cy=".35" r=".75"><stop offset="0" stop-color="#fff6d0"/><stop offset=".35" stop-color="#f0c050"/><stop offset=".75" stop-color="#9a6a14"/><stop offset="1" stop-color="#3a2206"/></radialGradient>
<linearGradient id="${P}-osso" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8d8b8"/><stop offset=".5" stop-color="#8a7a60"/><stop offset="1" stop-color="#2a2218"/></linearGradient>
<radialGradient id="${P}-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#fff0a0"/><stop offset="1" stop-color="#ffb030" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-alma" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe9a0" stop-opacity="0"/><stop offset=".4" stop-color="#ffe9a0" stop-opacity=".7"/><stop offset="1" stop-color="#fff8e0" stop-opacity=".9"/></linearGradient>
<linearGradient id="${P}-fumaca-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${P}-fumaca-m" maskUnits="userSpaceOnUse" x="0" y="60" width="300" height="320"><rect y="60" width="300" height="320" fill="url(#${P}-fumaca-g)"/></mask>`;

  // ---- fundo: o céu de brasa e fumaça, o arco gótico em ruínas e a contraluz atrás da figura
  const arch = 'M24 430V252Q24 116 150 22Q276 116 276 252V430H248V254Q248 146 150 54Q52 146 52 254V430Z';
  let stones = '';
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const a = Math.PI * (1 - t);
    const cx = 150 + Math.cos(a) * 112;
    const cy = 252 - Math.sin(a) * 200 * (t < 0.5 ? t * 2 : (1 - t) * 2) * 0.98;
    stones += `M${f(cx)} ${f(cy)}l${f(Math.cos(a) * 14)} ${f(-Math.abs(Math.sin(a)) * 6)}`;
  }
  let tracery = '';
  for (const x of [100, 150, 200]) tracery += `M${x} 430V${x === 150 ? 120 : 170}`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect x="0" y="60" width="300" height="320" fill="#fff" filter="url(#${P}-fumaca)" mask="url(#${P}-fumaca-m)" opacity=".5"/>` +
    `<rect width="300" height="420" fill="url(#${P}-contraluz)"/>` +
    `<g filter="url(#${P}-b3)">${bokeh(1011, 30, 20, 130, 280, 360, ['#ff9a4a', '#ffd070', '#ff5a3a'], 2, 9, 0.22)}</g>`;
  const fundoMeio =
    // As colunas finas da janela, quebradas, e o arco de pedra.
    `<path d="${tracery}" stroke="#0c0808" stroke-width="5" stroke-opacity=".85"/>` +
    `<path d="M100 170Q100 120 150 96Q200 120 200 170" fill="none" stroke="#0c0808" stroke-width="4" stroke-opacity=".85"/>` +
    `<path d="${arch}" fill="url(#${P}-pedra)"/>` +
    `<path d="${arch}" fill="#fff" filter="url(#${P}-pedra-tex)" opacity=".3"/>` +
    `<path d="${stones}" stroke="#000" stroke-width="1.4" stroke-opacity=".7"/>` +
    `<path d="M52 254Q52 146 150 54Q248 146 248 254" fill="none" stroke="#ff8a3a" stroke-width="1" stroke-opacity=".45"/>` +
    // Um pedaço do arco que caiu (o lado direito quebrado).
    `<path d="M236 200L262 186L270 214L248 222Z" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="#030102" fill-opacity=".88" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o Imortal
  const halo =
    `<g filter="url(#${P}-b6)" fill="#ffb050" fill-opacity=".6">${piecesFill([BREAST, GORGET, PAULDRON_L, PAULDRON_R, HELM, MASK], '#ffb050')}</g>`;
  // A capa: a borda de baixo esfarrapada, rasgos, as dobras, o forro carmim.
  let tatters = '';
  for (let x = 14; x < 286; x += 10) tatters += `M${f(x)} 405L${f(x + 5)} ${f(between(r, 380, 420))}L${f(x + 10)} 405Z`;
  let holes = '';
  for (let i = 0; i < 6; i++) {
    const x = between(r, 30, 270);
    if (x > 100 && x < 200) continue;
    const y = between(r, 300, 380);
    holes += `M${f(x)} ${f(y)}l${f(between(r, 3, 6))} ${f(between(r, 4, 10))}l${f(between(r, -6, -3))} ${f(between(r, 2, 6))}Z`;
  }
  // A borda de cima da capa, aberta como asas: pontas esfarrapadas nas laterais.
  let wingTips = '';
  for (let y = 214; y < 400; y += 16) {
    const dl = between(r, 6, 14);
    const dr = between(r, 6, 14);
    const xl = 22 + (y - 214) * -0.04;
    const xr = 278 + (y - 214) * 0.04;
    wingTips += `M${f(xl + 4)} ${y}L${f(xl - dl)} ${f(y + 6)}L${f(xl + 4)} ${y + 12}ZM${f(xr - 4)} ${y}L${f(xr + dr)} ${f(y + 6)}L${f(xr - 4)} ${y + 12}Z`;
  }
  const capa =
    `<path d="${CLOAK}" fill="url(#${P}-capa)"/>` +
    `<path d="${wingTips}" fill="url(#${P}-capa)"/>` +
    `<path d="M30 206Q64 186 108 194M270 206Q236 186 192 194" fill="none" stroke="#ff9a4a" stroke-width="1.4" stroke-opacity=".55"/>` +
    `<path d="M40 216Q48 300 30 400M260 216Q252 300 270 400M60 206Q72 300 50 400M240 206Q228 300 250 400" fill="none" stroke="#000" stroke-width="4" stroke-opacity=".5"/>` +
    `<path d="${tatters}" fill="url(#${P}-capa)"/>` +
    `<path d="${CLOAK}" fill="#fff" filter="url(#${P}-pano-tex)" opacity=".25"/>` +
    `<path d="M100 210Q74 280 60 400M96 230Q86 300 84 400M200 210Q226 280 240 400M204 230Q214 300 216 400M70 270Q50 330 34 400M230 270Q250 330 266 400" fill="none" stroke="#000" stroke-width="3" stroke-opacity=".6"/>` +
    `<path d="M104 210Q78 280 64 400M196 210Q222 280 236 400" fill="none" stroke="#ff8a4a" stroke-width=".8" stroke-opacity=".35"/>` +
    `<path d="${holes}" fill="#5a120c"/>` +
    `<path d="${LINING}" fill="url(#${P}-carmim)"/>` +
    `<path d="M120 230Q106 300 104 396M180 230Q194 300 196 396" fill="none" stroke="#1a0204" stroke-width="2" stroke-opacity=".7"/>`;

  // A armadura negra: as peças, a textura do metal, as bordas de ouro e a gravura.
  const plates = [LEG_L, LEG_R, TASSETS, BREAST, GORGET, ARM_L, ARM_R, PAULDRON_L, PAULDRON_R];
  const armadura =
    `<path d="${LEG_L}" fill="url(#${P}-negro-v)"/><path d="${LEG_R}" fill="url(#${P}-negro-v)"/>` +
    `<path d="M124 366H148M152 366H176M125 350H148M152 350H175" stroke="#000" stroke-width="1.4"/>` +
    `<path d="${TASSETS}" fill="url(#${P}-negro)"/>` +
    `<path d="M114 290H186M112 306H188M110 322H190M150 274V346" fill="none" stroke="#000" stroke-width="1.4"/>` +
    `<path d="M114 289H186M112 305H188M110 321H190" stroke="#c8902c" stroke-width=".5" stroke-opacity=".7"/>` +
    `<path d="${ARM_L}" fill="url(#${P}-negro)"/><path d="${ARM_R}" fill="url(#${P}-negro)"/>` +
    `<path d="M86 252L104 256M84 262L101 266M214 252L196 256M216 262L199 266" stroke="#c8902c" stroke-width=".7" stroke-opacity=".8"/>` +
    `<path d="${BREAST}" fill="url(#${P}-negro)"/>` +
    `<path d="M150 198V276M118 214Q150 224 182 214M122 262Q150 272 178 262" fill="none" stroke="#000" stroke-width="1.2" stroke-opacity=".8"/>` +
    `<path d="${BREAST}" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    `<path d="${GORGET}" fill="url(#${P}-negro-v)" stroke="url(#${P}-ouro)" stroke-width="1"/>` +
    `<path d="${PAULDRON_L}" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width="1.2"/><path d="${PAULDRON_R}" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width="1.2"/>` +
    // Os espigões das ombreiras.
    `<path d="M92 198L80 176L98 192ZM104 190L100 166L112 188ZM208 198L220 176L202 192ZM196 190L200 166L188 188Z" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width=".6"/>` +
    `<path d="M86 214Q108 222 132 206M214 214Q192 222 168 206" fill="none" stroke="#c8902c" stroke-width=".6" stroke-opacity=".8"/>` +
    `<g fill="#fff" filter="url(#${P}-metal-tex)" opacity=".3">${piecesFill(plates, '#fff')}</g>` +
    // O brilho do metal negro: reflexos frios em cima das peças, quentes embaixo (da brasa do monte).
    `<g clip-path="url(#${P}-placas-clip)">` +
    `<ellipse cx="104" cy="198" rx="16" ry="7" fill="#d8d0e0" fill-opacity=".35" filter="url(#${P}-b3)"/><ellipse cx="196" cy="198" rx="16" ry="7" fill="#d8d0e0" fill-opacity=".25" filter="url(#${P}-b3)"/>` +
    `<path d="M124 212Q130 240 126 266" stroke="#d8d0e0" stroke-width="5" stroke-opacity=".22" fill="none" filter="url(#${P}-b2)"/><path d="M176 212Q170 240 174 266" stroke="#d8d0e0" stroke-width="4" stroke-opacity=".14" fill="none" filter="url(#${P}-b2)"/>` +
    `<path d="M110 334Q150 348 190 334M124 390H148M152 390H176" stroke="#ff8a3a" stroke-width="5" stroke-opacity=".35" fill="none" filter="url(#${P}-b2)"/>` +
    `<path d="M131 300V340M169 300V340" stroke="#d8d0e0" stroke-width="3" stroke-opacity=".14" filter="url(#${P}-b2)"/>` +
    `</g>` +
    `<path d="${HAND_L}" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width=".6"/><path d="${HAND_R}" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width=".6"/>`;

  // As fendas de ouro derretido, que saem do peito e das ombreiras.
  let cracks = '';
  for (const [x, y, deg, len] of [
    [150, 236, 210, 40],
    [150, 236, -30, 38],
    [150, 236, 100, 36],
    [150, 236, -100, 30],
    [112, 206, 160, 24],
    [188, 206, 20, 24],
    [130, 300, 120, 30],
    [168, 300, 60, 30],
    [138, 360, 95, 26],
    [162, 344, 80, 30],
    [92, 256, 110, 20],
    [208, 256, 70, 20],
  ] as const) {
    cracks += crack(r, [x, y], deg, len);
  }
  const fendas =
    `<g mask="url(#${P}-silhueta)">` +
    `<path d="${cracks}" fill="none" stroke="#ff9a2a" stroke-width="3.4" stroke-opacity=".55" filter="url(#${P}-b2)"/>` +
    `<path d="${cracks}" fill="none" stroke="#ffd060" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="${cracks}" fill="none" stroke="#fffbe0" stroke-width=".4" stroke-linecap="round"/>` +
    `</g>`;

  // A ampulheta acesa no peito.
  const ampulheta =
    `<circle cx="150" cy="236" r="16" fill="#ffb040" fill-opacity=".5" filter="url(#${P}-b6)"/>` +
    `<path d="M141 222H159M141 250H159" stroke="url(#${P}-ouro)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M143 223Q143 232 150 236Q143 240 143 249M157 223Q157 232 150 236Q157 240 157 249" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4"/>` +
    `<path d="M144.6 227Q150 233 155.4 227ZM144.6 248Q150 241 155.4 248Z" fill="#fff0a0"/>` +
    `<path d="M150 235V246" stroke="#fff6d0" stroke-width=".7"/>`;

  // A cabeça: o elmo negro, a máscara de ouro com os olhos acesos e a coroa de espinhos.
  let spikes = '';
  for (const [dx, h] of [
    [-16, 10],
    [-11, 15],
    [-5.5, 19],
    [0, 22],
    [5.5, 19],
    [11, 15],
    [16, 10],
  ] as const) {
    const x = 150 + dx;
    const base = 147 - Math.abs(dx) * 0.08;
    spikes += `M${f(x - 2.4)} ${f(base)}L${f(x + dx * 0.12)} ${f(base - h)}L${f(x + 2.4)} ${f(base)}Z`;
  }
  const cabeca =
    `<path d="${HELM}" fill="url(#${P}-negro)" stroke="url(#${P}-ouro)" stroke-width=".8"/>` +
    `<path d="${MASK}" fill="url(#${P}-mascara)"/>` +
    // O rosto da máscara: sobrancelhas retas, o nariz, a boca fechada e calma; as fendas dos olhos acesas.
    `<path d="M141 160H147.6M152.4 160H159" stroke="#5a3608" stroke-width="1"/>` +
    `<path d="M150 162L148.6 176H151.4Z" fill="#9a6a14"/><path d="M150 162L148.6 176" stroke="#fff6d0" stroke-width=".5"/>` +
    `<path d="M144.6 182.6H155.4" stroke="#5a3608" stroke-width="1.1"/><path d="M146 184.4H154" stroke="#fff0b0" stroke-width=".4"/>` +
    // As maçãs do rosto, em bisel: uma face escura e uma clara de cada lado.
    `<path d="M138.4 170L144 174L143 182L139.6 178Z" fill="#5a3608" fill-opacity=".55"/><path d="M161.6 170L156 174L157 182L160.4 178Z" fill="#5a3608" fill-opacity=".7"/>` +
    `<path d="M144 174L148 176L147 184L143 182Z" fill="#fff6d0" fill-opacity=".35"/>` +
    `<path d="M141.4 164.6Q144.4 162.6 147.4 164.6Q144.4 166.4 141.4 164.6ZM152.6 164.6Q155.6 162.6 158.6 164.6Q155.6 166.4 152.6 164.6Z" fill="#fffbe6"/>` +
    `<circle cx="144.4" cy="164.6" r="6" fill="url(#${P}-olho)"/><circle cx="155.6" cy="164.6" r="6" fill="url(#${P}-olho)"/>` +
    `<path d="M144 170L142 186M156 170L158 188" stroke="#ffe080" stroke-width=".7" stroke-opacity=".7"/>` +
    `<path d="M134 149Q150 141 166 149L165 153Q150 146 135 153Z" fill="url(#${P}-ouro)" stroke="#3a2206" stroke-width=".5"/>` +
    `<path d="${spikes}" fill="url(#${P}-ouro)" stroke="#3a2206" stroke-width=".5"/>` +
    `<circle cx="150" cy="149" r="1.8" fill="#c8102a"/>`;

  // As almas: fios de ouro pálido que sobem do monte até as palmas.
  const souls: string[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x0 = 150 + side * between(r, 20, 110);
      const hand: Pt = [150 + side * 72, 304];
      souls.push(
        smooth([
          [x0, 404],
          [x0 + side * between(r, -16, 10), 372],
          [hand[0] + side * between(r, -18, 6), 340],
          [hand[0] + between(r, -4, 4), 314],
        ]),
      );
    }
  }
  const almas =
    `<path d="${souls.join('')}" fill="none" stroke="#ffe9a0" stroke-width="4" stroke-opacity=".3" filter="url(#${P}-b3)"/>` +
    `<path d="${souls.join('')}" fill="none" stroke="url(#${P}-alma)" stroke-width=".9"/>` +
    `<circle cx="78" cy="306" r="12" fill="#fff0b0" fill-opacity=".5" filter="url(#${P}-b6)"/><circle cx="222" cy="306" r="12" fill="#fff0b0" fill-opacity=".5" filter="url(#${P}-b6)"/>`;

  const corpo = capa + armadura + fendas + ampulheta + cabeca;
  const luz =
    `<g mask="url(#${P}-silhueta)"><rect width="300" height="420" fill="url(#${P}-contraluz)" opacity=".25"/></g>` +
    `<path d="${HELM}" fill="none" stroke="#ffcf70" stroke-width="1.2" stroke-opacity=".7" filter="url(#${P}-b05)"/>` +
    `<path d="${PAULDRON_L}${PAULDRON_R}" fill="none" stroke="#ffcf70" stroke-width="1" stroke-opacity=".6" filter="url(#${P}-b05)"/>`;
  const figura = group(`${P}-criatura-sombra`, halo) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-luz`, almas + luz);

  // ---- primeiro plano: o monte de crânios, coroas caídas e espadas quebradas
  let mound = `<path d="M-10 430Q20 392 80 388Q150 380 220 388Q280 392 310 430Z" fill="#0e0809"/>`;
  for (const [x, y, rot] of [
    [70, 404, -20],
    [214, 402, 24],
    [250, 418, 40],
    [46, 420, -40],
  ] as const) {
    mound += `<path d="M${x} ${y}l${f(Math.cos(((rot - 90) * Math.PI) / 180) * 40)} ${f(Math.sin(((rot - 90) * Math.PI) / 180) * 40)}" stroke="#4a4448" stroke-width="2.6"/><path d="M${x - 5} ${y}h10" stroke="#2a2428" stroke-width="2"/>`;
  }
  for (let i = 0; i < 22; i++) {
    const x = between(r, 10, 290);
    const y = 396 + Math.abs(x - 150) * 0.12 + between(r, -4, 16);
    mound += skull(x, y, between(r, 0.9, 1.4), between(r, -30, 30), P);
  }
  mound += fallenCrown(104, 398, 1.1, -14, P) + fallenCrown(196, 402, 1, 18, P) + fallenCrown(36, 410, 0.9, -30, P);
  mound += `<path d="M60 394Q150 378 240 394" fill="none" stroke="#ff9a4a" stroke-width="1" stroke-opacity=".5"/>`;
  const primeiroPlano = mound + calmShade(`${P}-calmo`, '#030102', 0.55);

  // ---- efeitos: brasas subindo, cinza caindo, centelhas de ouro nas mãos
  const sp = sparks(1012, 60, 150, 300, 130, 120, -90, [3, 10], 40);
  const efeitos =
    `<g mask="url(#${P}-calmo)">` +
    sparkLayer(sp, '#ffa040', '#fff0c0', `${P}-b2`, 0.55) +
    `<g fill="#ffcf80">${motes(1013, 50, 150, 280, 140, 140, 0.3, 1)}</g>` +
    `<g fill="#9a8a80">${ash(1014, 50, 10, 120, 290, 400)}</g>` +
    `<path d="${glints(1015, 8, 150, 300, 90, 30, 2, 4)}" fill="#fff6d0"/>` +
    `</g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const imortal: CardSpec = {
  deck: 'humano',
  file: '10-imortal',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'Um rei de armadura negra rachada de ouro e máscara mortuária de ouro, de pé sobre um monte de crânios e coroas caídas, com as almas subindo às mãos.',
  draw,
};
