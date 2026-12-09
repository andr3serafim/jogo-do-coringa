/**
 * A tumba comum do Egípcio: parede de lápis-lazúli em fiadas de pedra, registros de hieróglifos apagados (só traço, nada escrito), um
 * feixe de luz que desce pela fresta entre o valor (x < 135) e o naipe da mão (x > 204) e só abre abaixo deles, o chão de lajes e o
 * pedestal. As zonas calmas escurecem por cima da parede e do pedestal; o Coringa (sem marcas nos cantos) pode dispensá-las.
 */
import { between, f, rng } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';

export const LAPIS = '#1b2a6b';
export const TURQUOISE = '#2bb3a6';
export const GOLD = '#e2b04a';
export const CARNELIAN = '#b3362b';
export const OBSIDIAN = '#15121a';

/** Os hieróglifos, em traço, numa caixa de 10 × 10 com origem no canto de cima à esquerda. Desenho genérico, sem frase. */
export const GLYPHS: readonly string[] = [
  // Ankh.
  'M5 0.6C3 0.6 2.6 3.6 5 4.6C7.4 3.6 7 0.6 5 0.6ZM1.6 5H8.4M5 4.6V10',
  // Junco.
  'M5 10V2M5 2C3.4 3 3.4 5.4 5 6.4C6.6 5.4 6.6 3 5 2Z',
  // Água.
  'M0.4 4.4L1.8 3.2L3.2 4.4L4.6 3.2L6 4.4L7.4 3.2L8.8 4.4M0.4 7L1.8 5.8L3.2 7L4.6 5.8L6 7L7.4 5.8L8.8 7',
  // Olho.
  'M1 4.6Q5 1.4 9 4.6Q5 7 1 4.6ZM5 3.4V5.6M3.4 6.2L2.8 9.4',
  // Pássaro.
  'M2 9.6L3 6Q1.4 4 3 2.4Q4.4 1.4 5.4 2.8L8.8 7.4L5 7.6L5.4 9.6',
  // Djed.
  'M3.6 10V1M6.4 10V1M2 2.4H8M2 4H8M2 5.6H8M2.6 10H7.4',
  // Disco solar.
  'M5 1.6A3.4 3.4 0 1 1 4.99 1.6ZM5 4.6V5.4',
  // Naja.
  'M3 10H8M4 10Q2 7.4 4.4 6Q6.4 4.8 5 2.6Q4.4 1.2 6 1.2Q7.4 1.6 6.8 3',
  // Pão.
  'M1 8Q1 3.6 5 3.6Q9 3.6 9 8Z',
  // Pena.
  'M4.4 10Q3.6 5 5 0.6Q7 4 6 8.6M5 2.6L6.4 4',
  // Cesto.
  'M1 4H9Q8.4 8 5 8Q1.6 8 1 4Z',
  // Braço.
  'M0.6 6H7.4Q9 6 9 4.4M0.6 6Q0.6 4.6 2 4.6H6',
];

export interface TombOptions {
  seed: number;
  /** O centro do feixe embaixo, e as bordas dele no alto e no chão. */
  beam?: { top: readonly [number, number]; bottom: readonly [number, number]; floor: number };
  /** A cor do feixe (ouro-pálido por padrão; vermelho na Adaga de Set). */
  beamColor?: string;
  /** A força do feixe, de 0 a 1 (padrão 1). */
  beamStrength?: number;
  /** O pedestal: centro, topo, meia-largura e altura. Sem ele, só o chão. */
  pedestal?: { cx: number; top: number; half: number; height: number };
  /** Onde o chão começa (padrão 330). */
  floor?: number;
  /** O quanto as zonas calmas escurecem (padrão .82); 0 = sem zonas (o Coringa). */
  calm?: number;
}

/** Os `defs`, o fundo-longe (parede, hieróglifos, feixe) e o fundo-meio (chão e pedestal) da tumba. */
export function tomb(P: string, o: TombOptions): { defs: string; longe: string; meio: string; calmed: (body: string) => string } {
  const r = rng(o.seed);
  const floor = o.floor ?? 330;
  const beam = o.beam ?? { top: [160, 184], bottom: [100, 208], floor };
  const beamColor = o.beamColor ?? '#ffe7a8';
  const bs = o.beamStrength ?? 1;
  const op = (v: string): string => (bs === 1 ? f(Number(v)) : (Number(v) * bs).toFixed(3));
  const calm = o.calm ?? 0.82;
  const defs =
    `<radialGradient id="${P}-parede" gradientUnits="userSpaceOnUse" cx="150" cy="230" r="260"><stop offset="0" stop-color="#2e3f8e"/><stop offset=".45" stop-color="${LAPIS}"/><stop offset="1" stop-color="#070a1e"/></radialGradient>` +
    `<radialGradient id="${P}-glifo-m-g" gradientUnits="userSpaceOnUse" cx="150" cy="220" r="200"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<mask id="${P}-glifo-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-glifo-m-g)"/></mask>` +
    `<linearGradient id="${P}-feixe" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${beam.floor}"><stop offset="0" stop-color="${beamColor}" stop-opacity="${op('.1')}"/><stop offset=".45" stop-color="${beamColor}" stop-opacity="${op('.42')}"/><stop offset="1" stop-color="${beamColor}" stop-opacity="${op('.22')}"/></linearGradient>` +
    `<filter id="${P}-feixe-b" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="540"><feGaussianBlur stdDeviation="6"/></filter>` +
    `<linearGradient id="${P}-chao" gradientUnits="userSpaceOnUse" x1="0" y1="${floor}" x2="0" y2="420"><stop offset="0" stop-color="#1a2050"/><stop offset="1" stop-color="#05060f"/></linearGradient>` +
    `<linearGradient id="${P}-pedra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3350"/><stop offset=".35" stop-color="#5a5070"/><stop offset=".7" stop-color="#2a2540"/><stop offset="1" stop-color="#120f1e"/></linearGradient>` +
    `<linearGradient id="${P}-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="${GOLD}"/><stop offset="1" stop-color="#6a4a12"/></linearGradient>` +
    `<radialGradient id="${P}-vinheta" gradientUnits="userSpaceOnUse" cx="150" cy="230" r="270"><stop offset=".55" stop-color="#03040c" stop-opacity="0"/><stop offset="1" stop-color="#03040c" stop-opacity=".85"/></radialGradient>` +
    (calm ? calmMask(`${P}-calmo`) : '');

  // A parede em fiadas, com as juntas desencontradas.
  let joints = '';
  for (let y = 18, row = 0; y < floor; y += 30, row++) {
    joints += `M0 ${y}H300`;
    for (let x = row % 2 ? 22 : 52; x < 300; x += 62) joints += `M${x} ${y}V${Math.min(floor, y + 30)}`;
  }
  // Os registros de hieróglifos: colunas separadas por fios, apagadas.
  let glyphs = '';
  let rules = '';
  for (let cx = 18; cx < 290; cx += 17) {
    rules += `M${cx - 3.5} 40V${floor - 10}`;
    for (let y = 46; y < floor - 20; y += 14) {
      const g = GLYPHS[Math.floor(r() * GLYPHS.length)]!;
      const s = between(r, 0.95, 1.1);
      glyphs += `<path d="${g}" transform="translate(${f(cx + 1)} ${f(y)}) scale(${f(s)})"/>`;
    }
  }
  const [bt0, bt1] = beam.top;
  const [bb0, bb1] = beam.bottom;
  const beamPath = `M${bt0} -10L${bt1} -10L${bb1} ${beam.floor}L${bb0} ${beam.floor}Z`;
  const masked = (body: string): string => (calm ? `<g mask="url(#${P}-calmo)">${body}</g>` : body);
  const darken = calm ? `<rect width="300" height="420" fill="#04050f" fill-opacity="${calm}" mask="url(#${P}-calmo-zonas)"/>` : '';

  const longe =
    `<rect width="300" height="420" fill="url(#${P}-parede)"/>` +
    `<path d="${joints}" fill="none" stroke="#070a1e" stroke-width="1.2" stroke-opacity=".55"/>` +
    `<path d="${joints}" fill="none" stroke="#5a6ab8" stroke-width=".4" stroke-opacity=".18" transform="translate(0 1.2)"/>` +
    masked(
      `<g mask="url(#${P}-glifo-m)"><path d="${rules}" fill="none" stroke="${GOLD}" stroke-width=".5" stroke-opacity=".22"/>` +
        `<g fill="none" stroke="${GOLD}" stroke-width=".7" stroke-opacity=".22" stroke-linecap="round" stroke-linejoin="round">${glyphs}</g></g>`,
    ) +
    darken +
    masked(`<path d="${beamPath}" fill="url(#${P}-feixe)" filter="url(#${P}-feixe-b)"/>`) +
    `<rect width="300" height="420" fill="url(#${P}-vinheta)"/>`;

  // O chão de lajes em perspectiva, e o pedestal.
  let slabs = '';
  for (let i = -6; i <= 6; i++) slabs += `M${f(150 + i * 14)} ${floor}L${f(150 + i * 70)} 430`;
  for (let k = 1; k < 5; k++) {
    const y = floor + (420 - floor) * (k / 5) ** 1.4;
    slabs += `M0 ${f(y)}H300`;
  }
  let pedestal = '';
  if (o.pedestal) {
    const { cx, top, half, height } = o.pedestal;
    const x0 = cx - half;
    const x1 = cx + half;
    const band = top + 9;
    pedestal =
      `<ellipse cx="${cx}" cy="${top + height + 2}" rx="${half + 20}" ry="7" fill="#020308" fill-opacity=".7"/>` +
      // A base larga, o corpo, a laje do topo.
      `<path d="M${x0 - 10} ${top + height}L${x0 - 6} ${top + height - 10}H${x1 + 6}L${x1 + 10} ${top + height}Z" fill="url(#${P}-pedra)"/>` +
      `<path d="M${x0} ${top + 8}H${x1}V${top + height - 10}H${x0}Z" fill="url(#${P}-pedra)"/>` +
      `<path d="M${x0 - 6} ${top}H${x1 + 6}L${x1 + 4} ${top + 8}H${x0 - 4}Z" fill="url(#${P}-pedra)"/>` +
      `<path d="M${x0 - 6} ${top}H${x1 + 6}" stroke="#d8c8a8" stroke-width=".8" stroke-opacity=".6"/>` +
      // A faixa de ouro com as contas de turquesa e cornalina.
      `<rect x="${x0}" y="${band}" width="${half * 2}" height="5" fill="url(#${P}-ouro)"/>` +
      Array.from({ length: Math.floor(half / 5) }, (_, i) => `<rect x="${f(x0 + 3 + i * 10)}" y="${band + 1.2}" width="4" height="2.6" fill="${i % 2 ? CARNELIAN : TURQUOISE}"/>`).join('') +
      // Um cartucho vazio no corpo.
      `<rect x="${cx - 9}" y="${band + 10}" width="18" height="${Math.max(10, height - 32)}" rx="7" fill="none" stroke="url(#${P}-ouro)" stroke-width="1.1" stroke-opacity=".75"/>` +
      `<path d="M${cx - 7} ${band + 10 + Math.max(10, height - 32) + 2}H${cx + 7}" stroke="${GOLD}" stroke-width="1.1" stroke-opacity=".75"/>`;
  }
  const meio = `<rect y="${floor}" width="300" height="${420 - floor}" fill="url(#${P}-chao)"/>` + `<path d="${slabs}" fill="none" stroke="#3a4a9a" stroke-width=".5" stroke-opacity=".35"/>` + pedestal + darken;
  // Para escurecer as zonas por cima de outra peça (um vaso, um suporte) que fique nelas.
  const calmed = (body: string): string => body + darken;
  return { defs, longe, meio, calmed };
}
