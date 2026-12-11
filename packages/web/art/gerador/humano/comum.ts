/**
 * O que as cartas do Humano e da Corte Real dividem: as texturas de material (couro, tecido, metal, pele, pelo), as partículas (faíscas com
 * rastro, brasas, cinza, bokeh, brilhos de quatro pontas), a fumaça e a sombra que cobre as zonas calmas por cima da figura. As figuras
 * humanas enchem a carta, então a sombra das zonas vem por cima delas (no primeiro plano), e não só no fundo como no Celestial.
 */
import { between, f, inCalmZone, rng, star8 } from '../lib.ts';

/**
 * Uma textura por ruído, para pintar por cima de um material: `<path d=… fill="#fff" filter="url(#id)"/>`. `fx, fy` são a frequência
 * (alta e fina: couro e pele; esticada num eixo: tecido e metal escovado), `k` o contraste e `rgb` a cor das manchas (escuro por padrão).
 */
export function grain(id: string, fx: number, fy: number, seed: number, k = 1.2, rgb: readonly [number, number, number] = [0, 0, 0], octaves = 3): string {
  const [r, g, b] = rgb;
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="${octaves}" seed="${seed}"/><feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 ${k} ${f(-k * 0.52)}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
}

/** A fumaça (ou névoa) por ruído, na cor dada, para um retângulo com máscara de bordas suaves. */
export function smokeFilter(id: string, seed: number, rgb: readonly [number, number, number], fx = 0.012, fy = 0.04, k = 2.2): string {
  const [r, g, b] = rgb;
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="4" seed="${seed}"/><feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 ${k} ${f(-k * 0.52)}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
}

/** A máscara de uma figura feita de peças (branco nelas), para pintar luz ou textura só dentro dela. */
export function silhouette(id: string, ds: readonly string[]): string {
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="460">${ds.map((d) => `<path d="${d}" fill="#fff"/>`).join('')}</mask>`;
}

/**
 * Faíscas com rastro: segmentos curtos numa direção (`deg`, -90 = para cima), espalhados numa elipse, fora das zonas calmas. Devolve dois
 * caminhos: o rastro (fino) e a cabeça (pontos), para o chamador pintar com brilho.
 */
export function sparks(seed: number, n: number, cx: number, cy: number, rx: number, ry: number, deg = -90, len: readonly [number, number] = [3, 9], spread = 24): { trail: string; head: string } {
  const r = rng(seed);
  let trail = '';
  let head = '';
  for (let i = 0; i < n; i++) {
    const a = between(r, 0, Math.PI * 2);
    const k = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * k;
    const y = cy + Math.sin(a) * ry * k;
    if (inCalmZone(x, y)) continue;
    const d = ((deg + between(r, -spread, spread)) * Math.PI) / 180;
    const l = between(r, len[0], len[1]);
    // A faísca sobe com uma curva leve (o vento).
    const bend = between(r, -2, 2);
    trail += `M${f(x)} ${f(y)}q${f(Math.cos(d) * l * 0.5 + bend)} ${f(Math.sin(d) * l * 0.5)} ${f(Math.cos(d) * l)} ${f(Math.sin(d) * l)}`;
    head += `M${f(x + Math.cos(d) * l + 0.5)} ${f(y + Math.sin(d) * l)}a.5 .5 0 1 0 -1 0a.5 .5 0 1 0 1 0`;
  }
  return { trail, head };
}

/** Faíscas prontas: o rastro e a cabeça, com um brilho desfocado por baixo (`blur` é o id do filtro de desfoque). */
export function sparkLayer(s: { trail: string; head: string }, color: string, core: string, blur: string, width = 0.7): string {
  return (
    `<path d="${s.trail}" fill="none" stroke="${color}" stroke-width="${f(width * 3)}" stroke-opacity=".5" stroke-linecap="round" filter="url(#${blur})"/>` +
    `<path d="${s.trail}" fill="none" stroke="${color}" stroke-width="${f(width)}" stroke-linecap="round"/>` +
    `<path d="${s.head}" fill="${core}"/>`
  );
}

/** Bokeh: discos claros e desfocados numa faixa, fora das zonas calmas. */
export function bokeh(seed: number, n: number, x0: number, y0: number, x1: number, y1: number, colors: readonly string[], rmin = 3, rmax = 11, amax = 0.22): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = between(r, x0, x1);
    const y = between(r, y0, y1);
    if (inCalmZone(x, y)) continue;
    const c = colors[Math.floor(r() * colors.length)]!;
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, rmin, rmax))}" fill="${c}" fill-opacity="${f(between(r, 0.05, amax))}"/>`;
  }
  return out;
}

/** Brilhos de quatro pontas (o reflexo no metal ou a centelha mágica), fora das zonas calmas. */
export function glints(seed: number, n: number, cx: number, cy: number, rx: number, ry: number, smin: number, smax: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = between(r, 0, Math.PI * 2);
    const k = Math.sqrt(r());
    const x = cx + Math.cos(a) * rx * k;
    const y = cy + Math.sin(a) * ry * k;
    if (inCalmZone(x, y)) continue;
    const s = between(r, smin, smax);
    d += star8(x, y, s, s * 0.18, 4);
  }
  return d;
}

/** Cinza caindo: flocos pequenos e irregulares (losangos tortos), fora das zonas calmas. */
export function ash(seed: number, n: number, x0: number, y0: number, x1: number, y1: number): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = between(r, x0, x1);
    const y = between(r, y0, y1);
    if (inCalmZone(x, y)) continue;
    const s = between(r, 0.6, 1.6);
    const a = between(r, 0, 180);
    out += `<path d="M${f(-s)} 0L0 ${f(-s * 0.5)}L${f(s)} 0L0 ${f(s * 0.6)}Z" transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" fill-opacity="${f(between(r, 0.3, 0.8))}"/>`;
  }
  return out;
}

/** Um tufo de pelo: uma mecha curva de `base` na direção `deg` (0 = para baixo), com comprimento e largura. */
export function tuft(base: readonly [number, number], deg: number, len: number, w: number): string {
  const a = (deg * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = Math.cos(a);
  const nx = -uy;
  const ny = ux;
  const p = (t: number, o: number): string => `${f(base[0] + ux * len * t + nx * o)} ${f(base[1] + uy * len * t + ny * o)}`;
  return `M${p(0, -w)}Q${p(0.55, -w * 0.9)} ${p(1, w * 0.3)}Q${p(0.5, w * 0.6)} ${p(0, w)}Z`;
}

/** Fios de mecha (cabelo, barba, pelo): curvas finas de `n` pontos de partida ao longo de um segmento, todas para o mesmo lado. */
export function strands(seed: number, n: number, a: readonly [number, number], b: readonly [number, number], dx: number, dy: number, jitter = 3): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = (i + r()) / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const ex = x + dx + between(r, -jitter, jitter);
    const ey = y + dy + between(r, -jitter, jitter);
    d += `M${f(x)} ${f(y)}Q${f((x + ex) / 2 + between(r, -jitter, jitter))} ${f((y + ey) / 2)} ${f(ex)} ${f(ey)}`;
  }
  return d;
}

/**
 * A sombra por cima das zonas calmas (as figuras humanas entram nelas): um retângulo escuro com a máscara das zonas (`<calmo>-zonas`, do
 * `calmMask`), na força dada.
 */
export function calmShade(maskId: string, color: string, opacity: number): string {
  return `<rect width="300" height="420" fill="${color}" fill-opacity="${f(opacity)}" mask="url(#${maskId}-zonas)"/>`;
}
