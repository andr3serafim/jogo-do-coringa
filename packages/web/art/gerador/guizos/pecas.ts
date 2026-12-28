/**
 * As peças da E3 da progressão, na forja das insígnias: o guizo (a moeda), o ovo surpresa fechado e a Moldura do Almanaque. O guizo é o mesmo
 * que pende da insígnia do Coringa. A moldura segue a geometria das insígnias (a foto cobre o raio 71 e a placa do nível fica embaixo).
 */
import { enamel, GOLD, hash, hex, JET, noise, OLD_GOLD, PEARL, polar, ramp, step, type Forge, type Material, type Pt } from '../insignias/forja.ts';
import { at, tube } from '../insignias/patentes.ts';

const INK = hex('#17120f');
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** O ouro da moeda: a sombra fica quente, e não preta, para o guizo não virar um borrão pequeno. */
const COIN = ((): Material => {
  const c = ramp([[0, '#5c2f04'], [0.2, '#a8660e'], [0.4, '#e2a023'], [0.6, '#fbcf52'], [0.82, '#ffeda6'], [1.05, '#fffdf2']]);
  return (h) => c(h.env * 0.84 + 0.12 - h.ny * 0.06 + (noise(h.x * 2.2, h.y * 2.2) - 0.5) * 0.025);
})();

/** O guizo, que é a moeda: a argola, a esfera, o friso e a fenda. De 24 px para baixo o jogo usa o mesmo desenho em vetor. */
function bell(g: Forge): void {
  const [x, y, r] = [120, 139, 100];
  g.put(g.ring(11, 25, 120, 25), { form: 'tube', width: 7, height: 6.4 }, COIN);
  g.put(g.fill([[[94, 55], [100, 38], [140, 38], [146, 55]]]), { form: 'tube', width: 8, height: 7 }, OLD_GOLD);
  g.put(g.disc(x, y, r), { form: 'tube', width: r, height: r * 0.8, soft: 0.6 }, COIN);
  const t = (d: string): Pt[][] => at(d, x, y, r);
  const [a, b] = [-0.12, 0.13];
  g.put(g.mix('and', g.fill(t(`M-1.02 ${a}C-0.5 ${a + 0.26} 0.5 ${a + 0.26} 1.02 ${a}L1.02 ${b}C0.5 ${b + 0.26} -0.5 ${b + 0.26} -1.02 ${b}Z`)), g.disc(x, y, r + 1.5)), { form: 'tube', width: 10, height: 8 }, COIN, 0.55);
  // Os losangos do Coringa gravados no friso, que acompanham a volta.
  for (let i = -4; i <= 4; i++) {
    const u = Math.sin((i * 19 * Math.PI) / 180);
    const cy = y + r * ((a + b) / 2 + 0.195 * (1 - u * u));
    const w = 9.5 * Math.cos((i * 19 * Math.PI) / 180);
    g.put(g.fill([[[x + u * r - w, cy], [x + u * r, cy - 8], [x + u * r + w, cy], [x + u * r, cy + 8]]]), { form: 'chamfer', width: 3, height: -2.4, soft: 0.3 }, enamel('#2a0206', '#b0162a', '#ff8f94'), 0);
  }
  const y1 = y + r * 0.74;
  const cut = g.mix('or', g.stroke([[x, y + r * 0.42], [x, y1]], 15), g.disc(x, y1, 13.5));
  g.put(g.grow(cut, 4.4), { form: 'tube', width: 2.6, height: 2.6 }, COIN, 0.45);
  g.put(cut, { form: 'chamfer', width: 4, height: -4 }, JET, 0);
  g.glint(78, 92, 30, 0.9);
}

const SHELL = ramp([[0, '#5f4a35'], [0.3, '#b79a72'], [0.55, '#ead9b6'], [0.8, '#fbf3df'], [1, '#ffffff']]);
const RED = ramp([[0, '#3a0207'], [0.35, '#8d0f1c'], [0.65, '#d0283a'], [1, '#ff9a9c']]);
const PURPLE = ramp([[0, '#10042a'], [0.35, '#38177c'], [0.65, '#6a3cc4'], [1, '#cdb0ff']]);

/** O ovo surpresa: a casca pintada com a faixa de losangos do Coringa, no ninho de palha. Igual para todos: nada nele diz que pet vem. */
function egg(g: Forge): void {
  const W = 78;
  const straw = (front: boolean): void => {
    for (let i = 0; i < (front ? 46 : 30); i++) {
      const u = hash(i, front ? 3 : 9);
      const v = hash(i, front ? 5 : 11);
      const side = (hash(i, 17) - 0.5) * 2;
      const cx = 120 + (u - 0.5) * (front ? 168 : 176);
      const dip = Math.sqrt(Math.max(0, 1 - ((cx - 120) / 108) ** 2));
      const cy = (front ? 186 : 172) + dip * 34 * v + (front ? 6 : 0);
      const len = 28 + 26 * hash(i, 23);
      const p: Pt[] = Array.from({ length: 12 }, (_, k) => {
        const s = k / 11 - 0.5;
        return [cx + s * len * 1.5, cy + side * s * 26 + (s * s - 0.12) * -30] as const;
      });
      const tone = hash(i, 29);
      const c = ramp([[0, '#4a2c0a'], [0.35, tone > 0.5 ? '#a87527' : '#c08f36'], [0.65, tone > 0.5 ? '#e0b154' : '#f3d07c'], [1, '#fff3cc']]);
      g.put(g.stroke(p, p.map((_, k) => 5.4 * (0.45 + 0.55 * Math.sin((Math.PI * (k + 1)) / 13)))), { form: 'tube', width: 2.6, height: 2.6, soft: 0.3 }, (h) => c(clamp(0.5 - h.ny * 0.5 - h.nx * 0.3)), 0.6);
    }
  };
  straw(false);
  const body = g.fill('M120 -6C166 -6 198 66 198 120C198 176 164 208 120 208C76 208 42 176 42 120C42 66 74 -6 120 -6Z');
  // A longitude: a faixa acompanha a volta do ovo.
  const half = (y: number): number => (y < 120 ? W * Math.sqrt(Math.max(0.02, 1 - ((120 - y) / 128) ** 2.15)) : W * Math.sqrt(Math.max(0.02, 1 - ((y - 120) / 90) ** 2.2)));
  const lon = (x: number, y: number): number => Math.asin(clamp((x - 120) / half(y), -1, 1));
  const bow = (x: number): number => 20 * Math.sqrt(Math.max(0, 1 - ((x - 120) / 82) ** 2));
  const [top, low] = [82, 134];
  const paint: Material = (h) => {
    const lit = 0.5 - h.ny * 0.46 - h.nx * 0.3 + (h.nz - 0.7) * 0.32;
    const gloss = 0.62 * step(26, 6, Math.hypot((h.x - 88) * 1.25, (h.y - 50) * 0.72)) + 0.1 * step(0.8, 1.1, h.env);
    const v = (h.y - bow(h.x) - top) / (low - top);
    let c = SHELL(clamp(lit + (noise(h.x * 0.5, h.y * 0.5) - 0.5) * 0.05));
    if (v > 0 && v < 1) {
      const a = (lon(h.x, h.y) / Math.PI) * 9 + 0.5;
      const d = Math.abs(a - Math.floor(a) - 0.5) + Math.abs(v - 0.5);
      const k = Math.floor(a) % 2 === 0;
      if (d < 0.43) c = (k ? RED : PURPLE)(clamp(lit * 0.9 + 0.08));
      else if (d < 0.5) c = SHELL(clamp(lit * 0.55));
    } else {
      // As pintas da casca, só onde não há faixa.
      const [i, j] = [Math.floor(h.x / 9), Math.floor(h.y / 9)];
      const [px, py] = [(i + 0.25 + hash(i, j) * 0.5) * 9, (j + 0.25 + hash(j, i + 40) * 0.5) * 9];
      const size = 0.7 + 1.7 * hash(i + 7, j + 3) ** 2;
      if (hash(i + 90, j) > 0.42) {
        const s = step(size + 0.45, size - 0.25, Math.hypot(h.x - px, h.y - py)) * 0.62;
        c = [c[0] * (1 - s * 0.45), c[1] * (1 - s * 0.62), c[2] * (1 - s * 0.72)];
      }
    }
    return [c[0] + (255 - c[0]) * gloss, c[1] + (255 - c[1]) * gloss, c[2] + (255 - c[2]) * gloss];
  };
  g.put(body, { form: 'tube', width: 78, height: 62, soft: 1.2 }, paint);
  for (const y of [top, low]) {
    const band = Array.from({ length: 60 }, (_, i) => { const x = 36 + (i * 168) / 59; return [x, y + bow(x)] as const; });
    g.put(g.mix('and', g.stroke(band, 6.4), body), { form: 'tube', width: 3.2, height: 3 }, GOLD, 0.45);
  }
  straw(true);
}

/** A Moldura do Almanaque: um sol de 28 raios, um por carta, com as fases da lua no aro. A cheia fica no alto; a nova, atrás da placa. */
function almanac(g: Forge): void {
  const n = 28;
  for (const straight of [false, true]) {
    for (let i = 0; i < n; i++) {
      if ((i % 2 === 0) !== straight) continue;
      const a = (i * 360) / n;
      // Os quatro cantos são maiores; o de baixo fica curto, atrás da placa do nível.
      const R = i === n / 2 ? 116 : straight ? (i % 7 === 0 ? 141 : 134) : 128;
      const w = straight ? 7.2 : 5.4;
      const edge = (side: 1 | -1): Pt[] => Array.from({ length: 15 }, (_, q) => {
        const f = q / 14;
        return polar(a + (straight ? 0 : 2.6 * Math.sin(f * Math.PI * 1.7)) + side * w * (straight ? 1 - f : (1 - f) ** 0.72), 96 + (R - 96) * f);
      });
      g.put(g.fill([[...edge(-1), ...edge(1).reverse()]]), { form: straight ? 'chamfer' : 'tube', width: 8, height: straight ? 4.6 : 4 }, straight ? GOLD : OLD_GOLD, 0.45);
    }
  }
  g.put(g.ring(68, 106), { form: 'tube', width: 5, height: 5.2 }, GOLD);
  g.put(g.ring(75.5, 99), { form: 'chamfer', width: 1.6, height: -1.2 }, enamel('#071038', '#1f45ae', '#86b0ff', (x, y) => 0.5 + 0.35 * Math.cos(Math.hypot(x - 120, y - 120) * 1.1)), 0);
  tube(g, 67, 75, GOLD);
  const night = enamel('#02040f', '#0a1238', '#33509c');
  for (let i = 0; i < n; i++) {
    if (i === n / 2) continue;
    const phase = (i / n) * Math.PI * 2;
    const [x, y] = polar(180 + (i * 360) / n, 87.2);
    const r = 7.2;
    g.put(g.disc(x, y, r + 1.5), { form: 'tube', width: 1.5, height: 1.4 }, OLD_GOLD, 0.4);
    g.put(g.disc(x, y, r), { form: 'tube', width: r, height: 3 }, night, 0);
    // Cresce pela esquerda, como se vê do hemisfério sul.
    const lit = g.where(x - r, y - r, x + r, y + r, (px, py) => {
      const [u, v] = [(px - x) / r, (py - y) / r];
      const w = 1 - v * v;
      if (w <= 0 || u * u + v * v > 1) return false;
      const edge = Math.cos(phase) * Math.sqrt(w);
      return i < n / 2 ? -u > edge : u > edge;
    });
    if (i > 0) g.put(lit, { form: 'tube', width: r, height: 3.4, soft: 0.3 }, PEARL, 0);
  }
  // A lua cheia, no alto, num engaste de ouro.
  const [x, y] = polar(0, 91);
  g.put(g.fill([Array.from({ length: 24 }, (_, i) => polar(i * 15, i % 2 ? 19 : 24, x, y))]), { form: 'chamfer', width: 4, height: 3 }, GOLD);
  g.put(g.disc(x, y, 17.4), { form: 'tube', width: 2.6, height: 2.4 }, OLD_GOLD);
  g.put(g.disc(x, y, 14.6), { form: 'tube', width: 14.6, height: 9, bump: (u, v) => -0.42 * [[-5, -4, 5], [5, 2, 4], [-2, 7, 3], [7, -7, 2.4]].reduce((s, [cx, cy, cr]) => s + step(cr! + 1.8, cr! - 1.6, Math.hypot(u - x - cx!, v - y - cy!)), 0), soft: 0.4 }, PEARL, 0.5);
}

export const PIECES = {
  guizo: bell,
  ovo: egg,
  'moldura-almanaque': almanac,
} as const;
export type Piece = keyof typeof PIECES;

export function forgePiece(g: Forge, piece: Piece): Forge {
  PIECES[piece](g);
  return g.outline(piece === 'moldura-almanaque' ? 2.6 : 5, INK);
}
