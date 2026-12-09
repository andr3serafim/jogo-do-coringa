/**
 * Egípcio Coringa, o Ídolo de Anúbis (faixa 3, escaravelho no topo da moldura). Um busto de basalto e ouro sobre o pedestal: a cabeça de
 * chacal de perfil, olhando para a esquerda, sobre ombros de frente, como na arte egípcia. Orelhas altas e pontudas, curvas, com o ouro
 * por dentro; focinho longo e fino; o olho de ouro aceso. A peruca listrada cai sobre o ombro, o colar largo cobre o peito. Aos lados, dois
 * vasos canópicos de alabastro. A parede atrás da cabeça é acesa, para o basalto se recortar contra ela. Sem marcas nos cantos: o
 * Coringa não tem valor nem naipe, só o escaravelho no topo.
 */
import { between, blurs, f, group, motes, rng, type CardSpec } from '../lib.ts';
import { CARNELIAN, GLYPHS, GOLD, LAPIS, tomb, TURQUOISE } from './tumba.ts';

const P = 'ew';

const HEAD =
  'M198 132C192 116 172 110 156 118C142 124 126 138 110 150C100 157 92 160 86 164Q82 170 88 173C100 176 116 178 130 182C140 186 148 194 154 206H202C208 180 206 152 198 132Z';
const EAR_NEAR = 'M166 124Q166 86 178 50Q186 62 192 82Q198 104 196 132Z';
const EAR_NEAR_IN = 'M172 120Q172 90 179 64Q186 80 189 98Q192 112 190 126Z';
const EAR_FAR = 'M152 126Q150 92 160 58Q168 72 172 92Q176 108 172 122Z';
const LAPPET = 'M174 138Q188 134 202 140Q208 190 206 236Q190 242 172 236Q168 186 174 138Z';
const BUST = 'M150 200Q120 206 100 232Q94 260 96 300H226Q228 260 222 232Q206 206 178 200Z';

function draw() {
  const t = tomb(P, { seed: 15, calm: 0, pedestal: { cx: 160, top: 300, half: 72, height: 48 }, beam: { top: [132, 172], bottom: [92, 226], floor: 300 }, beamStrength: 0.42 });
  const r = rng(1501);

  const defs = `
${blurs(P)}
${t.defs}
<radialGradient id="${P}-aureola" gradientUnits="userSpaceOnUse" cx="164" cy="140" r="110"><stop offset="0" stop-color="#ffd890" stop-opacity=".22"/><stop offset=".5" stop-color="#c88a3a" stop-opacity=".09"/><stop offset="1" stop-color="#c88a3a" stop-opacity="0"/></radialGradient>
<linearGradient id="${P}-basalto" gradientUnits="userSpaceOnUse" x1="90" y1="110" x2="210" y2="220"><stop offset="0" stop-color="#3a4446"/><stop offset=".45" stop-color="#1a2022"/><stop offset="1" stop-color="#0a0c0e"/></linearGradient>
<linearGradient id="${P}-busto" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a3234"/><stop offset=".4" stop-color="#161c1e"/><stop offset="1" stop-color="#070909"/></linearGradient>
<pattern id="${P}-listras" patternUnits="userSpaceOnUse" width="300" height="7"><rect width="300" height="3.8" fill="${GOLD}"/><rect y="3.8" width="300" height="3.2" fill="#14191b"/></pattern>
<radialGradient id="${P}-olho" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d0"/><stop offset=".5" stop-color="#ffc840"/><stop offset="1" stop-color="#c87a10"/></radialGradient>
<linearGradient id="${P}-alabastro" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a7a62"/><stop offset=".35" stop-color="#efe2c6"/><stop offset=".7" stop-color="#c8b494"/><stop offset="1" stop-color="#4a3e30"/></linearGradient>`;

  // ---- os vasos canópicos: tampas de cabeça humana (esquerda) e de falcão (direita)
  const jar = (x: number, y: number, s: number, lid: 'humano' | 'falcao'): string => {
    const body =
      `<path d="M-13 0Q-18 -28 -12 -44H12Q18 -28 13 0Z" fill="url(#${P}-alabastro)"/>` +
      `<path d="M-3.4 -40V-6" stroke="${GOLD}" stroke-width="5" stroke-opacity=".35"/>` +
      `<g fill="none" stroke="#5a3a10" stroke-width="1.1" stroke-opacity=".75" stroke-linecap="round">` +
      [0, 1, 2]
        .map((i) => `<path d="${GLYPHS[(i * 3 + 1 + (lid === 'falcao' ? 1 : 0)) % GLYPHS.length]}" transform="translate(-6.4 ${-38 + i * 11}) scale(.62)"/>`)
        .join('') +
      '</g>';
    const head =
      lid === 'humano'
        ? `<path d="M-12 -44Q-14 -62 0 -66Q14 -62 12 -44Z" fill="url(#${P}-listras)"/><path d="M-7 -46Q-8 -60 0 -61Q8 -60 7 -46Q0 -42 -7 -46Z" fill="#c8a070"/><path d="M-4 -54H-1.4M1.4 -54H4" stroke="#1a1008" stroke-width="1"/>`
        : `<path d="M-12 -44Q-14 -64 2 -66Q12 -64 12 -44Z" fill="#8a6a3a"/><path d="M-6 -60Q-14 -60 -15 -54Q-14 -51 -10 -52Q-8 -56 -4 -56Z" fill="#3a2a10"/><circle cx="-3" cy="-58" r="1.4" fill="#0a0602"/><path d="M-3 -56Q-4 -52 -7 -50" stroke="#0a0602" stroke-width=".9" fill="none"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="1" rx="16" ry="3" fill="#020308" fill-opacity=".6"/>${body}${head}</g>`;
  };
  const jars = jar(44, 336, 1.05, 'humano') + jar(266, 336, 1.05, 'falcao');
  const fundo =
    group(`${P}-fundo-longe`, t.longe + `<rect width="300" height="420" fill="url(#${P}-aureola)"/>`) + group(`${P}-fundo-meio`, t.meio + jars);

  // ---- o busto
  const ring = (rx: number, ry: number, w: number, color: string, dash: string): string =>
    `<path d="M${161 - rx} 216A${rx} ${ry} 0 0 0 ${161 + rx} 216" fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
  const collar =
    `<path d="M104 216A57 62 0 0 0 218 216Z" fill="url(#${P}-ouro)"/>` +
    ring(52, 57, 6, TURQUOISE, '2.4 1.2') +
    ring(44, 49, 5, CARNELIAN, '2 1.4') +
    ring(36.5, 41, 5, LAPIS, '2.4 1.2') +
    ring(29, 33, 4, TURQUOISE, '1.6 1.2') +
    `<path d="M104 216A57 62 0 0 0 218 216" fill="none" stroke="#5a3c10" stroke-width="1"/>`;
  const corpo =
    `<path d="${BUST}" fill="url(#${P}-busto)"/>` +
    `<path d="M222 232Q228 262 226 300" fill="none" stroke="#5a6a6a" stroke-width="1.4" stroke-opacity=".5"/>` +
    `<path d="${EAR_FAR}" fill="#0e1214"/>` +
    `<path d="M156 120Q156 96 161 76Q166 92 168 118Z" fill="#8a6418" fill-opacity=".6"/>` +
    `<path d="${HEAD}" fill="url(#${P}-basalto)"/>` +
    `<path d="${EAR_NEAR}" fill="url(#${P}-basalto)"/>` +
    `<path d="${EAR_NEAR_IN}" fill="url(#${P}-ouro)"/>` +
    `<path d="${LAPPET}" fill="url(#${P}-listras)"/>` +
    `<path d="${LAPPET}" fill="none" stroke="#5a3c10" stroke-width=".8"/>` +
    `<path d="M176 140Q172 188 174 234" fill="none" stroke="#ffe8b0" stroke-width=".8" stroke-opacity=".5"/>` +
    collar;
  const detalhe =
    // O focinho: o nariz negro, a boca, a faixa de ouro do focinho; o olho de ouro com o traço de kohl.
    `<ellipse cx="87.6" cy="166.4" rx="4" ry="3" fill="#050607"/>` +
    `<path d="M90 172.6Q110 176 132 180" fill="none" stroke="#050607" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M108 150Q126 144 144 132" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.4" stroke-opacity=".7"/>` +
    `<path d="M130 146Q140 136 152 140Q142 148 130 146Z" fill="url(#${P}-olho)"/>` +
    `<circle cx="142" cy="142" r="2.2" fill="#2a1404"/><circle cx="141.4" cy="141.4" r=".7" fill="#fff"/>` +
    `<path d="M128 147Q140 134 154 139L166 136M130 146Q142 151 152 141" fill="none" stroke="#050607" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M132 133Q142 127 154 129" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.6" stroke-linecap="round"/>` +
    // A dobra da bochecha e do queixo.
    `<path d="M150 160Q160 174 156 192" fill="none" stroke="#3a4446" stroke-width="1" stroke-opacity=".8"/>`;
  const luz =
    // O contorno de luz que recorta o basalto contra a parede.
    `<path d="M86 163C96 158 112 148 126 138C140 126 156 116 166 116" fill="none" stroke="#ffe8b0" stroke-width="2.2" stroke-opacity=".8" filter="url(#${P}-b1)"/>` +
    `<path d="M86 163C96 158 112 148 126 138C140 126 156 116 166 116" fill="none" stroke="#fffbe8" stroke-width=".7"/>` +
    `<path d="M166 122Q166 86 178 50" fill="none" stroke="#ffe8b0" stroke-width="1.6" stroke-opacity=".8"/>` +
    `<path d="M152 124Q150 92 160 58" fill="none" stroke="#ffe8b0" stroke-width="1" stroke-opacity=".5"/>` +
    `<path d="M100 232Q120 206 150 200" fill="none" stroke="#ffe8b0" stroke-width="1.4" stroke-opacity=".55" filter="url(#${P}-b05)"/>` +
    // O olho aceso.
    `<ellipse cx="141" cy="142" rx="12" ry="7" fill="#ffc840" fill-opacity=".45" filter="url(#${P}-b3)"/>` +
    `<path d="M178 46.4L178.6 49.4L181.6 50L178.6 50.6L178 53.6L177.4 50.6L174.4 50L177.4 49.4Z" fill="#fff4d8" fill-opacity=".8"/>`;
  const artefato =
    group(`${P}-artefato-sombra`, `<ellipse cx="162" cy="300" rx="70" ry="6" fill="#020308" fill-opacity=".6" filter="url(#${P}-b2)"/>`) +
    group(`${P}-artefato-corpo`, corpo) +
    group(`${P}-artefato-detalhe`, detalhe) +
    group(`${P}-artefato-luz`, luz);

  let dust = '';
  for (let i = 0; i < 24; i++) {
    const y = between(r, 40, 300);
    const x = 150 - (y / 300) * 52 + between(r, -22, 22);
    dust += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 0.3, 0.9))}"/>`;
  }
  const efeitos = `<g fill="#fff0c8" fill-opacity=".5">${dust}</g><g fill="#ffd890">${motes(1502, 18, 160, 180, 110, 90, 0.3, 0.8)}</g>`;

  return { defs, fundo, figura: artefato, primeiroPlano: '', efeitos };
}

export const anubis: CardSpec = {
  deck: 'egipcio',
  file: 'coringa-anubis',
  key: 'WILD',
  tier: 3,
  prefix: P,
  figure: 'artefato',
  crest: 'escaravelho',
  about: 'O ídolo de Anúbis: busto de basalto e ouro com cabeça de chacal de perfil e olho de ouro aceso, sobre o pedestal, entre dois vasos canópicos.',
  draw,
};
