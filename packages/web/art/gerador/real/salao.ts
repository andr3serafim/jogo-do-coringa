/**
 * O salão comum da Corte Real: a parede escura cor de vinho com o damasco de flores-de-lis em ouro apagado, o lambril de madeira, um feixe
 * de luz que desce pela fresta entre o valor (x < 135) e o naipe da mão (x > 204), o piso de mármore em xadrez e, opcional, a coluna de
 * mármore com a almofada de veludo onde a relíquia repousa. As zonas calmas escurecem por cima da parede; o Coringa pode dispensá-las.
 */
import { f } from '../lib.ts';
import { calmMask } from '../celestial/ceu.ts';
import { bokeh } from '../humano/comum.ts';

export const ROYAL_GOLD = '#f6d47e';
export const RUBY = '#b0102a';
export const SAPPHIRE = '#1a3a9a';

/** Uma flor-de-lis pequena (para o damasco), centrada em `x, y`, na escala `s`. */
export function fleur(x: number, y: number, s: number): string {
  const t = (px: number, py: number): string => `${f(x + px * s)} ${f(y + py * s)}`;
  return (
    `M${t(0, -10)}C${t(4, -6)} ${t(4, -1)} ${t(0, 3)}C${t(-4, -1)} ${t(-4, -6)} ${t(0, -10)}Z` +
    `M${t(-1, 2)}C${t(-6, -4)} ${t(-12, 0)} ${t(-8, 5)}C${t(-6, 3)} ${t(-4, 3)} ${t(-1, 5)}Z` +
    `M${t(1, 2)}C${t(6, -4)} ${t(12, 0)} ${t(8, 5)}C${t(6, 3)} ${t(4, 3)} ${t(1, 5)}Z` +
    `M${t(-5, 5)}L${t(5, 5)}L${t(5, 7)}L${t(-5, 7)}Z` +
    `M${t(-1, 7)}L${t(0, 11)}L${t(1, 7)}Z`
  );
}

export interface HallOptions {
  seed: number;
  /** A cor do feixe (ouro-pálido por padrão) e a força dele, de 0 a 1. */
  beamColor?: string;
  beamStrength?: number;
  /** As bordas do feixe no alto e no chão. */
  beam?: { top: readonly [number, number]; bottom: readonly [number, number] };
  /** A cor da parede no centro (vinho por padrão). */
  wall?: string;
  /** Onde o chão começa (padrão 330). */
  floor?: number;
  /** A coluna com a almofada: centro, topo da almofada e meia-largura. */
  cushion?: { cx: number; top: number; half: number };
  /** O quanto as zonas calmas escurecem (padrão .84). */
  calm?: number;
}

/** Os `defs`, o fundo-longe (parede, damasco, feixe), o fundo-meio (chão e coluna) e a almofada (vai na frente da relíquia, se quiser). */
export function hall(P: string, o: HallOptions): { defs: string; longe: string; meio: string; almofada: string } {
  const floor = o.floor ?? 330;
  const beamColor = o.beamColor ?? '#ffe6a8';
  const bs = o.beamStrength ?? 1;
  const beam = o.beam ?? { top: [156, 188], bottom: [92, 212] };
  const wall = o.wall ?? '#3a0c16';
  const calm = o.calm ?? 0.84;

  const defs =
    `<radialGradient id="${P}-parede" gradientUnits="userSpaceOnUse" cx="150" cy="220" r="280"><stop offset="0" stop-color="${wall}"/><stop offset=".5" stop-color="#16050a"/><stop offset="1" stop-color="#050103"/></radialGradient>` +
    `<pattern id="${P}-damasco" patternUnits="userSpaceOnUse" width="46" height="56"><path d="${fleur(23, 24, 1)}${fleur(0, 52, 0.66)}${fleur(46, 52, 0.66)}${fleur(0, -4, 0.66)}${fleur(46, -4, 0.66)}" fill="${ROYAL_GOLD}"/><path d="M23 40Q12 48 23 56Q34 48 23 40ZM0 24Q-8 30 0 36Q8 30 0 24ZM46 24Q38 30 46 36Q54 30 46 24Z" fill="none" stroke="${ROYAL_GOLD}" stroke-width=".6"/></pattern>` +
    `<radialGradient id="${P}-damasco-g" gradientUnits="userSpaceOnUse" cx="150" cy="200" r="190"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<mask id="${P}-damasco-m" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="url(#${P}-damasco-g)"/></mask>` +
    `<linearGradient id="${P}-feixe" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${floor}"><stop offset="0" stop-color="${beamColor}" stop-opacity="${f(0.08 * bs)}"/><stop offset=".5" stop-color="${beamColor}" stop-opacity="${f(0.4 * bs)}"/><stop offset="1" stop-color="${beamColor}" stop-opacity="${f(0.2 * bs)}"/></linearGradient>` +
    `<filter id="${P}-feixe-b" filterUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="540"><feGaussianBlur stdDeviation="7"/></filter>` +
    `<linearGradient id="${P}-lambril" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1208"/><stop offset="1" stop-color="#0c0502"/></linearGradient>` +
    `<linearGradient id="${P}-marmore" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a5058"/><stop offset=".3" stop-color="#d8d0d4"/><stop offset=".55" stop-color="#9a9096"/><stop offset="1" stop-color="#1e1a1e"/></linearGradient>` +
    `<linearGradient id="${P}-chao" gradientUnits="userSpaceOnUse" x1="0" y1="${floor}" x2="0" y2="420"><stop offset="0" stop-color="#241418"/><stop offset="1" stop-color="#060204"/></linearGradient>` +
    `<linearGradient id="${P}-veludo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d02a40"/><stop offset=".35" stop-color="#8a0e22"/><stop offset="1" stop-color="#2a0208"/></linearGradient>` +
    `<linearGradient id="${P}-fio-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c0"/><stop offset=".5" stop-color="${ROYAL_GOLD}"/><stop offset="1" stop-color="#7a5010"/></linearGradient>` +
    `<radialGradient id="${P}-vinheta" gradientUnits="userSpaceOnUse" cx="150" cy="230" r="270"><stop offset=".5" stop-color="#030102" stop-opacity="0"/><stop offset="1" stop-color="#030102" stop-opacity=".88"/></radialGradient>` +
    (calm ? calmMask(`${P}-calmo`) : '');

  const masked = (body: string): string => (calm ? `<g mask="url(#${P}-calmo)">${body}</g>` : body);
  const darken = calm ? `<rect width="300" height="420" fill="#050103" fill-opacity="${calm}" mask="url(#${P}-calmo-zonas)"/>` : '';
  const [bt0, bt1] = beam.top;
  const [bb0, bb1] = beam.bottom;

  // O lambril: a faixa de madeira na base da parede, em painéis, com o friso de ouro em cima.
  const wains = floor - 44;
  let panels = '';
  for (let x = 6; x < 300; x += 42) panels += `<rect x="${x}" y="${wains + 8}" width="34" height="28" rx="1.4" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1.2"/><rect x="${x + 0.8}" y="${wains + 8.8}" width="34" height="28" rx="1.4" fill="none" stroke="${ROYAL_GOLD}" stroke-opacity=".12" stroke-width=".6"/>`;
  const longe =
    `<rect width="300" height="420" fill="url(#${P}-parede)"/>` +
    `<rect width="300" height="${wains}" fill="url(#${P}-damasco)" opacity=".1" mask="url(#${P}-damasco-m)"/>` +
    `<rect y="${wains}" width="300" height="${floor - wains}" fill="url(#${P}-lambril)"/>` +
    panels +
    `<path d="M0 ${wains}H300" stroke="#c8a050" stroke-width="2.2"/><path d="M0 ${wains - 0.6}H300" stroke="#fff0c0" stroke-opacity=".5" stroke-width=".6"/><path d="M0 ${wains + 3}H300" stroke="#000" stroke-opacity=".6" stroke-width="1.2"/>` +
    darken +
    masked(`<path d="M${bt0} -10L${bt1} -10L${bb1} ${floor}L${bb0} ${floor}Z" fill="url(#${P}-feixe)" filter="url(#${P}-feixe-b)"/>`) +
    masked(`<g filter="url(#${P}-b3)">${bokeh(o.seed + 7, 26, 20, 60, 280, 320, [ROYAL_GOLD, '#ffb070', '#fff0c8'], 2, 9, 0.18 * Math.max(bs, 0.5))}</g>`) +
    `<rect width="300" height="420" fill="url(#${P}-vinheta)"/>`;

  // O piso de mármore em xadrez, em perspectiva, com o reflexo do feixe.
  let tiles = '';
  const rows = 6;
  for (let k = 0; k < rows; k++) {
    const y0 = floor + (420 - floor) * (k / rows) ** 1.3;
    const y1 = floor + (420 - floor) * ((k + 1) / rows) ** 1.3;
    for (let i = -8; i < 8; i++) {
      if ((i + k) % 2) continue;
      const x = (j: number, y: number): number => 150 + j * (16 + (y - floor) * 0.9);
      tiles += `M${f(x(i, y0))} ${f(y0)}L${f(x(i + 1, y0))} ${f(y0)}L${f(x(i + 1, y1))} ${f(y1)}L${f(x(i, y1))} ${f(y1)}Z`;
    }
  }
  let meio =
    `<rect y="${floor}" width="300" height="${420 - floor}" fill="url(#${P}-chao)"/>` +
    `<path d="${tiles}" fill="#000" fill-opacity=".45"/>` +
    `<path d="M0 ${floor}H300" stroke="#000" stroke-width="1.4"/>` +
    masked(`<ellipse cx="${f((bb0 + bb1) / 2)}" cy="${floor + 18}" rx="${f((bb1 - bb0) / 2 + 10)}" ry="12" fill="${beamColor}" fill-opacity="${f(0.18 * bs)}" filter="url(#${P}-b6)"/>`);

  // A coluna de mármore com a almofada de veludo (borla de ouro nos cantos).
  let almofada = '';
  if (o.cushion) {
    const { cx, top, half } = o.cushion;
    const colTop = top + 22;
    const colHalf = half * 0.62;
    meio +=
      `<ellipse cx="${cx}" cy="${floor + 8}" rx="${f(colHalf + 16)}" ry="6" fill="#000" fill-opacity=".6" filter="url(#${P}-b3)"/>` +
      `<path d="M${f(cx - colHalf - 8)} ${colTop}H${f(cx + colHalf + 8)}V${colTop + 7}H${f(cx - colHalf - 8)}Z" fill="url(#${P}-marmore)"/>` +
      `<path d="M${f(cx - colHalf)} ${colTop + 7}H${f(cx + colHalf)}V${floor - 8}H${f(cx - colHalf)}Z" fill="url(#${P}-marmore)"/>` +
      `<path d="M${f(cx - colHalf - 10)} ${floor - 8}H${f(cx + colHalf + 10)}V${floor + 4}H${f(cx - colHalf - 10)}Z" fill="url(#${P}-marmore)"/>` +
      // As caneluras e os veios do mármore.
      [-0.6, -0.2, 0.2, 0.6].map((t) => `<path d="M${f(cx + t * colHalf)} ${colTop + 10}V${floor - 11}" stroke="#000" stroke-opacity=".3" stroke-width="2"/>`).join('') +
      `<path d="M${f(cx - colHalf + 4)} ${colTop + 30}Q${f(cx - 4)} ${f(colTop + (floor - colTop) * 0.45)} ${f(cx + colHalf - 8)} ${f(floor - 14)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".7"/>` +
      `<path d="M${f(cx - colHalf - 8)} ${colTop}H${f(cx + colHalf + 8)}M${f(cx - colHalf - 10)} ${floor - 8}H${f(cx + colHalf + 10)}" stroke="#c8a050" stroke-width="1.4"/>`;
    // A almofada: o volume de veludo, o vinco do meio, o cordão de ouro na borda e as borlas.
    const l = cx - half;
    const rr = cx + half;
    const b = top + 24;
    const cushionD = `M${f(l + 4)} ${top + 8}Q${cx} ${top - 4} ${f(rr - 4)} ${top + 8}Q${f(rr + 6)} ${top + 14} ${f(rr - 2)} ${b}Q${cx} ${b + 6} ${f(l + 2)} ${b}Q${f(l - 6)} ${top + 14} ${f(l + 4)} ${top + 8}Z`;
    const tassel = (x: number, y: number, dir: number): string =>
      `<path d="M${f(x)} ${f(y)}q${f(dir * 3)} 2 ${f(dir * 2)} 6" stroke="url(#${P}-fio-ouro)" stroke-width="1.2" fill="none"/>` +
      `<circle cx="${f(x + dir * 2)}" cy="${f(y + 7)}" r="2.2" fill="url(#${P}-fio-ouro)"/>` +
      `<path d="M${f(x + dir * 2 - 2.4)} ${f(y + 8)}L${f(x + dir * 2 - 3)} ${f(y + 20)}H${f(x + dir * 2 + 3)}L${f(x + dir * 2 + 2.4)} ${f(y + 8)}Z" fill="url(#${P}-fio-ouro)"/>` +
      `<path d="M${f(x + dir * 2 - 1.6)} ${f(y + 10)}V${f(y + 19)}M${f(x + dir * 2)} ${f(y + 10)}V${f(y + 19.6)}M${f(x + dir * 2 + 1.6)} ${f(y + 10)}V${f(y + 19)}" stroke="#7a5010" stroke-width=".4"/>`;
    almofada =
      `<path d="${cushionD}" fill="url(#${P}-veludo)"/>` +
      `<path d="M${f(l + 10)} ${top + 9}Q${cx} ${top + 1} ${f(rr - 10)} ${top + 9}" fill="none" stroke="#ff8090" stroke-opacity=".5" stroke-width="2.4" filter="url(#${P}-b1)"/>` +
      `<path d="M${f(l + 6)} ${top + 16}Q${cx} ${top + 22} ${f(rr - 6)} ${top + 16}" fill="none" stroke="#2a0208" stroke-opacity=".7" stroke-width="1.6"/>` +
      `<path d="${cushionD}" fill="none" stroke="url(#${P}-fio-ouro)" stroke-width="1.2" stroke-dasharray="2 1"/>` +
      tassel(l + 2, top + 8, -1) +
      tassel(rr - 2, top + 8, 1) +
      tassel(l + 2, b - 2, -1) +
      tassel(rr - 2, b - 2, 1);
  }
  return { defs, longe, meio, almofada };
}
