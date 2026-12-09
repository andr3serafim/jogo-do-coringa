/**
 * Celestial 8, a Águia Gigante (faixa 4: recorte de ouro, a moldura de bronze). Retrato de perfil, virada para a esquerda, a cabeça e o
 * pescoço enchendo a carta: o bico em gancho, o olho âmbar sob a sobrancelha de osso, as penas do pescoço em escamas que vão do ouro
 * da nuca ao bronze escuro do peito. Ela encara o sol baixo do poente, que acende o bico e a frente do peito por baixo. Família de cor:
 * cobre e bronze.
 */
import { between, blurs, f, group, leaf, motes, rimMaskPieces, rng, smooth, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c08';
const SUN: Pt = [70, 318];
const GOLD = '#ffcf7a';

const HEAD =
  'M132 140C142 126 160 118 182 116C202 114 220 118 234 128C244 136 250 146 252 156Q258 150 262 158Q256 161 254 166Q265 167 270 174Q265 177 260 180Q271 185 274 194Q268 196 262 198' +
  'Q272 205 276 214Q270 216 264 218C270 260 280 340 288 430L96 430' +
  'C108 380 126 330 136 290C142 262 144 236 146 214C138 206 132 190 128 176C126 164 128 150 132 140Z';
const BEAK = 'M134 142C116 136 96 144 84 160C76 172 72 186 75 198C77 205 82 202 84 195C88 186 96 181 106 179L128 175C136 170 138 156 134 142Z';
const JAW = 'M106 180C98 184 92 190 90 195C102 195 116 190 130 182Z';
const CERE = 'M134 142C128 140 122 142 118 148C122 156 128 162 134 164Z';

function draw() {
  const r = rng(808);

  // ---- as penas do pescoço: fileiras de baixo para cima (as de cima cobrem as de baixo)
  const rows: { d: string; lit: string; y: number }[] = [];
  for (let y = 424; y >= 150; y -= 9) {
    const t = (y - 150) / 274;
    const left = 146 - t * 52;
    const right = 266 + t * 22;
    const size = 6.5 + t * 8;
    let d = '';
    let lit = '';
    const n = Math.ceil((right - left) / (size * 1.1));
    for (let i = 0; i <= n; i++) {
      const x = left + (i / n) * (right - left) + (Math.floor((424 - y) / 9) % 2 ? size * 0.55 : 0) + between(r, -1.5, 1.5);
      const one = leaf([x - 2, y - size * 0.4], [x + size * 0.3 + between(r, -1, 1), y + size * 1.35], size * 0.5, 0.15);
      if (r() < 0.3) lit += one;
      else d += one;
    }
    rows.push({ d, lit, y });
  }
  // As penas da nuca: compridas, levantadas para trás.
  let hackles = '';
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const base: Pt = [226 + t * 26, 132 + t * 70];
    hackles += leaf(base, [base[0] + 22 - t * 4 + between(r, -3, 3), base[1] + 16 + t * 6], 5.4, 0.3);
  }

  const pieces = [HEAD, BEAK];
  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`)}
<linearGradient id="${P}-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12081a"/><stop offset=".3" stop-color="#3a1424"/><stop offset=".55" stop-color="#8a2e22"/><stop offset=".72" stop-color="#d8662a"/><stop offset=".8" stop-color="#ffb05a"/><stop offset="1" stop-color="#2a0e10"/></linearGradient>
<radialGradient id="${P}-sol-luz" gradientUnits="userSpaceOnUse" cx="${SUN[0]}" cy="${SUN[1]}" r="220"><stop offset="0" stop-color="#fff2c8" stop-opacity=".95"/><stop offset=".15" stop-color="#ffc060" stop-opacity=".7"/><stop offset=".45" stop-color="#e0602a" stop-opacity=".3"/><stop offset="1" stop-color="#e0602a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="430"><stop offset="0" stop-color="#f4c070"/><stop offset=".25" stop-color="#c47a3a"/><stop offset=".55" stop-color="#6a3418"/><stop offset=".85" stop-color="#2a120a"/><stop offset="1" stop-color="#120604"/></linearGradient>
<linearGradient id="${P}-pena-clara" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="430"><stop offset="0" stop-color="#ffd890"/><stop offset=".25" stop-color="#dc9450"/><stop offset=".55" stop-color="#84441e"/><stop offset=".85" stop-color="#3a180c"/><stop offset="1" stop-color="#160806"/></linearGradient>
<linearGradient id="${P}-cabeca" gradientUnits="userSpaceOnUse" x1="130" y1="110" x2="250" y2="260"><stop offset="0" stop-color="#e8a858"/><stop offset=".5" stop-color="#a05a28"/><stop offset="1" stop-color="#3a1a0c"/></linearGradient>
<linearGradient id="${P}-bico" gradientUnits="userSpaceOnUse" x1="134" y1="142" x2="76" y2="200"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#d8a040"/><stop offset=".85" stop-color="#3a2a22"/><stop offset="1" stop-color="#1a1210"/></linearGradient>
<radialGradient id="${P}-olho" cx=".4" cy=".4" r=".6"><stop offset="0" stop-color="#ffe070"/><stop offset=".7" stop-color="#e88a18"/><stop offset="1" stop-color="#7a3a08"/></radialGradient>
<linearGradient id="${P}-nuvem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1018"/><stop offset="1" stop-color="#1a0810"/></linearGradient>
${rimMaskPieces(`${P}-recorte`, pieces, 2.6, -1.8)}
<clipPath id="${P}-cabeca-c"><path d="${HEAD}"/></clipPath>`;

  // ---- fundo: o poente, o sol baixo, faixas de nuvem acesas por baixo, a serra
  const wisp = (x0: number, x1: number, y: number, h: number): string =>
    `M${f(x0)} ${f(y)}Q${f(x0 + (x1 - x0) * 0.3)} ${f(y - h)} ${f((x0 + x1) / 2)} ${f(y - h * 0.8)}Q${f(x0 + (x1 - x0) * 0.75)} ${f(y - h * 1.1)} ${f(x1)} ${f(y)}Q${f((x0 + x1) / 2)} ${f(y + h * 0.35)} ${f(x0)} ${f(y)}Z`;
  const bands = [wisp(-30, 150, 236, 7), wisp(20, 230, 256, 5), wisp(-20, 120, 280, 4), wisp(130, 320, 300, 6), wisp(-30, 70, 302, 3)];
  const ridge: Pt[] = [];
  for (let x = -10; x <= 310; x += 20) ridge.push([x, 352 + Math.sin(x / 24) * 6 + between(r, -6, 4) + (x < 120 ? 6 : -4)]);
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<rect width="300" height="420" fill="url(#${P}-sol-luz)"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="30" fill="#fff6dc"/>` +
    `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="36" fill="#fff0c0" fill-opacity=".6" filter="url(#${P}-b3)"/>`;
  const fundoMeio =
    `<g filter="url(#${P}-b1)">${bands.map((d) => `<path d="${d}" fill="#ffb860" fill-opacity=".7" transform="translate(0 1.6)"/><path d="${d}" fill="#3a1220"/>`).join('')}</g>` +
    `<path d="${smooth(ridge)}L310 430L-10 430Z" fill="#14060a"/>` +
    `<path d="${smooth(ridge)}" fill="none" stroke="#ff9a50" stroke-opacity=".5" stroke-width=".8"/>` +
    `<rect width="300" height="420" fill="#0e060c" fill-opacity=".86" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- a águia
  const sombra = `<g filter="url(#${P}-b6)"><path d="${HEAD}" fill="#000" fill-opacity=".45" transform="translate(8 4)"/></g>`;
  const corpo =
    `<path d="${HEAD}" fill="url(#${P}-cabeca)"/>` +
    `<g clip-path="url(#${P}-cabeca-c)">${rows.map((row) => `<path d="${row.d}" fill="url(#${P}-pena)" stroke="#1a0804" stroke-opacity=".4" stroke-width=".5"/><path d="${row.lit}" fill="url(#${P}-pena-clara)" stroke="#1a0804" stroke-opacity=".4" stroke-width=".5"/>`).join('')}</g>` +
    `<path d="${hackles}" fill="#b8723a" stroke="#3a1a0a" stroke-opacity=".45" stroke-width=".5"/>` +
    `<path d="${JAW}" fill="#8a6a3a"/>` +
    `<path d="${BEAK}" fill="url(#${P}-bico)"/>` +
    `<path d="${CERE}" fill="#f0c048"/>`;
  // O rosto: a cabeça sem escamas na frente (penas finas), a sobrancelha de osso, o olho, a narina, a boca.
  const detalhe =
    `<path d="M132 142C140 126 160 118 182 118C196 120 206 128 210 140C196 150 176 156 156 170C146 176 138 182 132 176C128 166 128 152 132 142Z" fill="#c88a48"/>` +
    `<path d="M132 142C140 126 160 118 182 118C196 120 206 128 210 140" fill="none" stroke="#f8d090" stroke-opacity=".6" stroke-width="1.2"/>` +
    `<path d="M140 166Q160 158 184 160M146 176Q166 170 190 174M152 186Q170 182 196 188" fill="none" stroke="#6a3a18" stroke-opacity=".5" stroke-width=".7"/>` +
    `<circle cx="156" cy="150" r="8.6" fill="#1a0c06"/>` +
    `<circle cx="156" cy="150" r="7.4" fill="url(#${P}-olho)"/>` +
    `<circle cx="155" cy="150" r="3.8" fill="#0a0402"/>` +
    `<circle cx="152.4" cy="147.6" r="1.6" fill="#fff"/>` +
    `<path d="M140 142Q156 132 174 142Q160 140 146 148Z" fill="#3a1a0a"/>` +
    `<path d="M138 140Q156 128 178 140" fill="none" stroke="#f0b868" stroke-width="1.1" stroke-opacity=".7"/>` +
    `<path d="M164 152Q170 158 176 156" fill="none" stroke="#3a1a0a" stroke-width="1" stroke-opacity=".6"/>` +
    `<path d="M122 150Q124 148 126 151" fill="none" stroke="#3a2a10" stroke-width="1.3"/>` +
    `<path d="M128 176Q112 180 96 188" fill="none" stroke="#1a0c06" stroke-width="1.2" stroke-opacity=".8"/>` +
    `<path d="M120 150C108 154 96 162 88 174" fill="none" stroke="#fff4c8" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>`;
  const luz =
    `<g mask="url(#${P}-recorte)">${pieces.map((d) => `<path d="${d}" fill="${GOLD}"/>`).join('')}</g>` +
    `<path d="M146 214C144 236 142 262 136 290C126 330 108 380 96 430" fill="none" stroke="#ffd890" stroke-width="5" stroke-opacity=".35" filter="url(#${P}-b3)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, sombra) + group(`${P}-criatura-corpo`, corpo) + group(`${P}-criatura-detalhe`, detalhe) + group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o escuro sobe pelo pé do pescoço
  const primeiroPlano =
    `<path d="M80 430Q190 360 310 340V430Z" fill="#0e060c" fill-opacity=".85" filter="url(#${P}-b12)"/>`;

  // ---- efeitos: brasas no ar do poente
  const efeitos = `<g mask="url(#${P}-calmo)"><g fill="#ffd08a" filter="url(#${P}-b05)">${motes(8081, 34, 110, 280, 110, 120, 0.4, 1.3)}</g></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const aguia: CardSpec = {
  deck: 'celestial',
  file: '08-aguia-gigante',
  key: '08',
  tier: 4,
  prefix: P,
  figure: 'criatura',
  about: 'A águia gigante de perfil, cabeça e pescoço de escamas de cobre e bronze, encarando o sol baixo do poente que acende o bico.',
  draw,
};
