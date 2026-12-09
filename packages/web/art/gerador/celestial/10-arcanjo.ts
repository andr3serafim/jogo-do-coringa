/**
 * Celestial 10, o Arcanjo (faixa 5: raios divinos a partir do centro). Figura inteira, pairando sobre o mar de nuvens, vista um pouco de
 * baixo. Atrás dele as nuvens se rasgam num corte de luz dourada que domina a carta; os raios saem do rasgo. Ele fica na contraluz: a
 * armadura de bronze e ouro escurece no meio e acende nas bordas, a capa azul-real se abre ao vento, as asas brancas têm o lado de dentro
 * em sombra azul. As mãos no punho da espada, de ponta para baixo, acesa. O halo fica a ~35% da altura, abaixo do "10". Família de cor:
 * ouro intenso, com o azul-real só nos cantos e nas sombras.
 */
import { between, blurs, f, group, inCalmZone, leaf, motes, rng, star8, type CardSpec, type Pt } from '../lib.ts';
import { calmMask } from './ceu.ts';

const P = 'c10';
const HALO: Pt = [150, 148];
const RIFT: Pt = [150, 226];

/** Uma asa aberta para o lado (`side` = −1 esquerda, 1 direita), as pontas no máximo até y 132. */
function wing(side: number, r: () => number): { feathers: string; coverts: string; hanging: string; edge: string } {
  const sx = (x: number): number => 150 + side * (x - 150);
  let feathers = '';
  let hanging = '';
  let coverts = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const b: Pt = [172 + t * 78, 190 - t * 36];
    const a = ((86 - t * 44 + between(r, -2, 2)) * Math.PI) / 180;
    const len = 66 + t * 52;
    hanging += leaf([sx(b[0]), b[1]], [sx(b[0] + Math.cos(a) * len), b[1] + Math.sin(a) * len], 8.4, 0.25 * side);
  }
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const b: Pt = [168 + t * 84, 190 - t * 40];
    const a = ((-44 + t * 84) * Math.PI) / 180;
    const len = 48 + t * 34 - Math.max(0, t - 0.85) * 60;
    const tip: Pt = [b[0] + Math.cos(a) * len, Math.max(134, b[1] + Math.sin(a) * len)];
    feathers += leaf([sx(b[0]), b[1]], [sx(tip[0]), tip[1]], 7.2, -0.25 * side);
    if (i % 2 === 0) coverts += leaf([sx(b[0] - 2), b[1] + 2], [sx(b[0] + Math.cos(a + 0.3) * len * 0.45), b[1] + Math.sin(a + 0.3) * len * 0.45], 8, -0.2 * side);
  }
  const edge = `M${f(sx(168))} ${f(186)}Q${f(sx(212))} ${f(160)} ${f(sx(254))} ${f(146)}`;
  return { feathers, coverts, hanging, edge };
}

/** Um maço de nuvem: círculos que se somam. */
function cloud(r: () => number, cx: number, cy: number, w: number, h: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = cx + between(r, -w / 2, w / 2);
    const y = cy + between(r, -h / 2, h / 2);
    d += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, h * 0.3, h * 0.6))}"/>`;
  }
  return d;
}

function draw() {
  const r = rng(1010);
  const L = wing(-1, r);
  const R = wing(1, r);
  const rays = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2 + 0.05;
    const w = i % 2 ? 0.03 : 0.055;
    return `M${RIFT[0]} ${RIFT[1]}L${f(RIFT[0] + Math.cos(a - w) * 400)} ${f(RIFT[1] + Math.sin(a - w) * 400)}L${f(RIFT[0] + Math.cos(a + w) * 400)} ${f(RIFT[1] + Math.sin(a + w) * 400)}Z`;
  }).join('');

  const defs = `
${blurs(P)}
${calmMask(`${P}-calmo`, true)}
<radialGradient id="${P}-ceu" gradientUnits="userSpaceOnUse" cx="${RIFT[0]}" cy="${RIFT[1]}" r="300"><stop offset="0" stop-color="#fffbe8"/><stop offset=".2" stop-color="#ffe08a"/><stop offset=".4" stop-color="#f0a040"/><stop offset=".6" stop-color="#a04a3a"/><stop offset=".82" stop-color="#2a1e5a"/><stop offset="1" stop-color="#060a2c"/></radialGradient>
<radialGradient id="${P}-rasgo" gradientUnits="userSpaceOnUse" cx="${RIFT[0]}" cy="${RIFT[1]}" r="120"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#fff2b8"/><stop offset=".7" stop-color="#ffd264"/><stop offset="1" stop-color="#ffb43a"/></radialGradient>
<radialGradient id="${P}-raios-m-g" gradientUnits="userSpaceOnUse" cx="${RIFT[0]}" cy="${RIFT[1]}" r="250"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="${P}-raios-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-raios-m-g)"/></mask>
<linearGradient id="${P}-nuvem-e" gradientUnits="userSpaceOnUse" x1="140" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffe8b0"/><stop offset=".3" stop-color="#e89a52"/><stop offset=".65" stop-color="#7a3a5a"/><stop offset="1" stop-color="#1e1a52"/></linearGradient>
<linearGradient id="${P}-nuvem-d" gradientUnits="userSpaceOnUse" x1="160" y1="0" x2="300" y2="0"><stop offset="0" stop-color="#ffe8b0"/><stop offset=".3" stop-color="#e89a52"/><stop offset=".65" stop-color="#7a3a5a"/><stop offset="1" stop-color="#1e1a52"/></linearGradient>
<linearGradient id="${P}-nuvem-baixo" gradientUnits="userSpaceOnUse" x1="0" y1="350" x2="0" y2="430"><stop offset="0" stop-color="#ffd890"/><stop offset=".3" stop-color="#b8684a"/><stop offset="1" stop-color="#1a1648"/></linearGradient>
<linearGradient id="${P}-bronze" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe6a0"/><stop offset=".18" stop-color="#c8862e"/><stop offset=".5" stop-color="#6a3e14"/><stop offset=".82" stop-color="#c8862e"/><stop offset="1" stop-color="#ffe6a0"/></linearGradient>
<linearGradient id="${P}-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c0"/><stop offset=".5" stop-color="#e8b850"/><stop offset="1" stop-color="#8a5a1a"/></linearGradient>
<linearGradient id="${P}-pena" gradientUnits="userSpaceOnUse" x1="0" y1="130" x2="0" y2="320"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e4e6f6"/><stop offset="1" stop-color="#5a62b0"/></linearGradient>
<radialGradient id="${P}-pena-dentro" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="120"><stop offset=".25" stop-color="#3a3e8a" stop-opacity=".75"/><stop offset="1" stop-color="#3a3e8a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a9a"/><stop offset=".6" stop-color="#16206a"/><stop offset="1" stop-color="#0a0e3a"/></linearGradient>
<linearGradient id="${P}-capa-dentro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0e3a"/><stop offset=".5" stop-color="#1e2a7a"/><stop offset="1" stop-color="#0a0e3a"/></linearGradient>
<linearGradient id="${P}-lamina" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff2c0"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe08a"/></linearGradient>
<radialGradient id="${P}-rosto" cx=".5" cy=".35" r=".65"><stop offset="0" stop-color="#e8c0a0"/><stop offset="1" stop-color="#9a6a5a"/></radialGradient>
<linearGradient id="${P}-cabelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#e0a848"/><stop offset="1" stop-color="#8a5a1e"/></linearGradient>`;

  // ---- fundo: o céu em ouro, o rasgo de luz, os raios, as nuvens dos lados
  const leftClouds = cloud(r, 40, 230, 90, 70, 12) + cloud(r, 26, 300, 70, 80, 10) + cloud(r, 56, 170, 70, 46, 8);
  const rightClouds = cloud(r, 260, 230, 90, 70, 12) + cloud(r, 274, 296, 70, 80, 10) + cloud(r, 246, 170, 70, 46, 8);
  const rift = `M${RIFT[0]} 118C214 170 230 280 150 360C70 280 86 170 ${RIFT[0]} 118Z`;
  const fundoLonge =
    `<rect width="300" height="420" fill="url(#${P}-ceu)"/>` +
    `<g mask="url(#${P}-calmo)"><g mask="url(#${P}-raios-m)"><path d="${rays}" fill="#fff2c0" opacity=".3"/></g></g>`;
  const fundoMeio =
    `<g filter="url(#${P}-b2)"><g fill="url(#${P}-nuvem-e)">${leftClouds}</g><g fill="url(#${P}-nuvem-d)">${rightClouds}</g></g>` +
    `<path d="${rift}" fill="#ffe8a0" fill-opacity=".8" filter="url(#${P}-b12)"/>` +
    `<path d="${rift}" fill="url(#${P}-rasgo)" fill-opacity=".85" filter="url(#${P}-b6)"/>` +
    `<rect width="300" height="420" fill="#060a2c" fill-opacity=".88" mask="url(#${P}-calmo-zonas)"/>`;
  const fundo = group(`${P}-fundo-longe`, fundoLonge) + group(`${P}-fundo-meio`, fundoMeio);

  // ---- o arcanjo
  const halo =
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="22" fill="none" stroke="#fff6d0" stroke-width="6" stroke-opacity=".6" filter="url(#${P}-b3)"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="22" fill="none" stroke="#fffdf0" stroke-width="1.8"/>` +
    `<circle cx="${HALO[0]}" cy="${HALO[1]}" r="19.4" fill="none" stroke="#ffd264" stroke-width=".7"/>`;
  const wings =
    `<path d="${L.hanging}${R.hanging}" fill="url(#${P}-pena)" stroke="#3a3e8a" stroke-opacity=".35" stroke-width=".4"/>` +
    `<path d="${L.feathers}${R.feathers}" fill="url(#${P}-pena)" stroke="#5a5ea8" stroke-opacity=".3" stroke-width=".4"/>` +
    `<path d="${L.coverts}${R.coverts}" fill="url(#${P}-pena)" stroke="#8a8ec8" stroke-opacity=".3" stroke-width=".35"/>` +
    // O lado de dentro das asas, na frente do rasgo, em sombra.
    `<path d="${L.hanging}${R.hanging}${L.feathers}${R.feathers}${L.coverts}${R.coverts}" fill="url(#${P}-pena-dentro)"/>`;
  // A capa por trás, aberta ao vento: o forro escuro e o azul-real, com a orla de ouro.
  const cloakHem = 'M66 356Q90 340 112 352Q132 366 150 356Q172 368 196 354Q218 342 240 360';
  const cloak =
    `<path d="M120 184Q96 232 82 290Q72 330 66 356Q90 340 112 352Q132 366 150 356Q172 368 196 354Q218 342 240 360Q230 320 218 288Q204 232 180 184Z" fill="url(#${P}-capa)"/>` +
    `<path d="M124 196Q112 260 112 340M176 196Q188 260 192 340" fill="none" stroke="url(#${P}-capa-dentro)" stroke-width="10" stroke-opacity=".7" filter="url(#${P}-b3)"/>` +
    `<path d="M100 250Q92 300 90 344M204 250Q212 300 216 344M150 300V350" fill="none" stroke="#060a2c" stroke-width="2.4" stroke-opacity=".55" filter="url(#${P}-b1)"/>` +
    `<path d="${cloakHem}" fill="none" stroke="url(#${P}-ouro)" stroke-width="2.2"/>`;
  // As pernas, de grevas, os pés apontando para baixo (ele paira).
  const legs =
    `<path d="M134 296L148 296L146 344L144 362L138 374L134 362L134 344Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M152 296L166 296L166 344L166 362L162 374L156 362L154 344Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M134 330H148M152 330H166" stroke="#ffe6a0" stroke-width="1.2"/>`;
  // A saia de malha azul com orla de ouro, as faldas de bronze por cima.
  const skirt =
    `<path d="M130 244L170 244L180 304Q166 310 150 306Q134 310 120 304Z" fill="#1e2a7a"/>` +
    `<path d="M120 304Q134 310 150 306Q166 310 180 304" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.8"/>` +
    `<path d="M130 244L170 244L174 276L162 280L150 274L138 280L126 276Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M138 246L136 278M150 246V274M162 246L164 278" stroke="#4a2a0c" stroke-width=".8"/>`;
  // O tronco: o peitoral de bronze com o sol gravado, a cintura, as ombreiras.
  const torso =
    `<path d="M124 182Q150 172 176 182L180 228L168 246L132 246L120 228Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M136 188Q150 202 164 188M134 214Q150 222 166 214M136 230Q150 236 164 230" fill="none" stroke="#ffe6a0" stroke-width=".9"/>` +
    `<path d="${star8(150, 206, 8, 2.6)}" fill="#fff2c0"/>` +
    `<rect x="128" y="242" width="44" height="4" rx="1" fill="url(#${P}-ouro)"/>` +
    `<path d="M104 198Q104 176 126 172Q138 180 134 198Q120 208 104 198Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M196 198Q196 176 174 172Q162 180 166 198Q180 208 196 198Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M106 196Q120 202 132 194M194 196Q180 202 168 194" fill="none" stroke="#ffe6a0" stroke-width="1.3"/>` +
    `<circle cx="120" cy="186" r="2.4" fill="#4a8ae8"/><circle cx="180" cy="186" r="2.4" fill="#4a8ae8"/>` +
    // Os braços em braçadeiras, descendo às mãos no punho.
    `<path d="M112 200Q110 216 118 226Q128 233 142 232L142 226Q131 225 125 217Q122 209 125 200Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M188 200Q190 216 182 226Q172 233 158 232L158 226Q169 225 175 217Q178 209 175 200Z" fill="url(#${P}-bronze)"/>` +
    `<path d="M113 212Q114 220 120 225M187 212Q186 220 180 225" fill="none" stroke="#ffe6a0" stroke-width="1.1"/>` +
    `<path d="M118 226Q128 233 142 232M182 226Q172 233 158 232" fill="none" stroke="#3a2410" stroke-width="1" stroke-opacity=".6"/>`;
  const sword =
    `<path d="M147 248L153 248L152.6 352L150 368L147.4 352Z" fill="url(#${P}-lamina)"/>` +
    `<path d="M150 250V354" stroke="#d8a848" stroke-width=".5"/>` +
    // A guarda em asas, o punho, o pomo.
    `<path d="M128 240Q140 236 150 240Q160 236 172 240L168 246Q160 243 150 246Q140 243 132 246Z" fill="url(#${P}-ouro)"/>` +
    `<rect x="147.4" y="222" width="5.2" height="18" rx="1" fill="#3a2414"/>` +
    `<circle cx="150" cy="220" r="4.2" fill="url(#${P}-ouro)"/><circle cx="150" cy="220" r="1.6" fill="#4a8ae8"/>` +
    `<ellipse cx="146" cy="232" rx="6" ry="5" fill="#c89478"/><ellipse cx="154" cy="234" rx="6" ry="5" fill="#b8846a"/>`;
  // A cabeça: o cabelo ao vento por trás, o pescoço, o rosto na contraluz, o cabelo por cima.
  const head =
    `<path d="M134 150Q132 132 150 129Q168 132 168 150Q172 164 184 176Q192 182 198 180Q186 190 170 184Q162 180 156 176L144 176Q138 182 132 186Q128 170 134 150Z" fill="url(#${P}-cabelo)"/>` +
    `<path d="M144 164H156V180H144Z" fill="#8a5a4a"/>` +
    `<path d="M139.6 147Q139.6 135.4 150 134.6Q160.4 135.4 160.4 147Q160.4 161 150 168.4Q139.6 161 139.6 147Z" fill="url(#${P}-rosto)"/>` +
    `<path d="M139 145Q141 133 150 133Q160 133 162 145Q160 139 154 138Q148 141 142 140Q140 142 139 145Z" fill="url(#${P}-cabelo)"/>` +
    // Sobrancelhas retas, olhos calmos, o nariz, a boca fechada.
    `<path d="M142.6 146.4Q145 145.4 147.4 146.2M152.6 146.2Q155 145.4 157.4 146.4" fill="none" stroke="#5a3a1e" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M142.8 149.2Q145 147.8 147.2 149.2Q145 150.2 142.8 149.2ZM152.8 149.2Q155 147.8 157.2 149.2Q155 150.2 152.8 149.2Z" fill="#1e1830"/>` +
    `<circle cx="145.4" cy="148.9" r=".45" fill="#fff"/><circle cx="155.4" cy="148.9" r=".45" fill="#fff"/>` +
    `<path d="M150 150Q151 154 150.8 157.4Q150 158.2 148.8 157.6" fill="none" stroke="#6a4034" stroke-width=".6"/>` +
    `<path d="M147.4 161.6Q150 162.6 152.6 161.6" fill="none" stroke="#6a3434" stroke-width=".8" stroke-linecap="round"/>`;
  const strands = `<g transform="rotate(-3 150 168)"><path d="M140 140Q136 160 138 182M160 140Q166 160 172 180M164 150Q176 170 192 180M136 150Q132 168 134 184" fill="none" stroke="#8a5a1e" stroke-width=".7" stroke-opacity=".6"/></g>`;
  const corpo = halo + wings + cloak + legs + skirt + torso + sword;
  const detalhe =
    `<g transform="rotate(-3 150 168)">${head}</g>` + strands +
    `<path d="M104 198Q104 176 126 172M196 198Q196 176 174 172M124 182Q150 172 176 182" fill="none" stroke="#fff6d0" stroke-width="1" stroke-opacity=".9"/>`;
  const luz =
    // O recorte de luz da contraluz: o rosto, o cabelo, as bordas das asas e da capa; a lâmina acesa.
    `<g transform="rotate(-3 150 168)"><path d="M139.6 147Q139.6 161 150 168.4Q160.4 161 160.4 147" fill="none" stroke="#fff2c0" stroke-width=".8" stroke-opacity=".8"/></g>` +
    `<path d="M120 184Q96 232 82 290Q72 330 66 356M180 184Q204 232 218 288Q230 320 240 360" fill="none" stroke="#ffd890" stroke-width="1.2" stroke-opacity=".7"/>` +
    `<path d="M150 250V364" stroke="#fff" stroke-width="7" stroke-opacity=".5" filter="url(#${P}-b3)"/>` +
    `<path d="M147 248L153 248L152.6 352L150 368L147.4 352Z" fill="#fff" filter="url(#${P}-b1)" opacity=".7"/>` +
    `<path d="${star8(150, 368, 12, 1.4)}" fill="#fff"/>` +
    `<circle cx="150" cy="368" r="10" fill="#fff6d0" fill-opacity=".6" filter="url(#${P}-b6)"/>`;
  const figura =
    group(`${P}-criatura-sombra`, `<ellipse cx="150" cy="250" rx="70" ry="110" fill="#060a2c" fill-opacity=".25" filter="url(#${P}-b12)"/>`) +
    group(`${P}-criatura-corpo`, corpo) +
    group(`${P}-criatura-detalhe`, detalhe) +
    group(`${P}-criatura-luz`, luz);

  // ---- primeiro plano: o mar de nuvens embaixo, aceso no meio e escuro no canto do naipe
  const sea = cloud(r, 70, 404, 150, 40, 16) + cloud(r, 150, 410, 120, 30, 12) + cloud(r, 250, 404, 140, 44, 16);
  const primeiroPlano =
    `<g fill="url(#${P}-nuvem-baixo)">${sea}</g>` +
    `<ellipse cx="150" cy="384" rx="60" ry="10" fill="#fff2c0" fill-opacity=".4" filter="url(#${P}-b6)"/>` +
    `<path d="M200 430Q230 390 300 384V430Z" fill="#0c0e36" fill-opacity=".8" filter="url(#${P}-b6)"/>`;

  // ---- efeitos: centelhas de ouro e plumas soltas
  let plumes = '';
  for (let i = 0; i < 7; i++) {
    const x = between(r, 30, 270);
    const y = between(r, 230, 350);
    if (inCalmZone(x, y) || Math.abs(x - 150) < 46) continue;
    const a = between(r, 0, Math.PI * 2);
    plumes += leaf([x, y], [x + Math.cos(a) * 9, y + Math.sin(a) * 9], 2.6, 0.3);
  }
  const efeitos =
    `<g mask="url(#${P}-calmo)"><g fill="#fff2c0">${motes(10101, 110, 150, 240, 140, 170, 0.3, 1.2)}</g>` +
    `<path d="${plumes}" fill="#f6f4ff" fill-opacity=".85"/></g>`;

  return { defs, fundo, figura, primeiroPlano, efeitos };
}

export const arcanjo: CardSpec = {
  deck: 'celestial',
  file: '10-arcanjo',
  key: '10',
  tier: 5,
  prefix: P,
  figure: 'criatura',
  about: 'O arcanjo paira diante de um rasgo de luz dourada nas nuvens, de armadura de bronze e ouro, capa azul ao vento e espada acesa de ponta para baixo.',
  draw,
};
