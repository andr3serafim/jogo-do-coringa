/// <reference types="node" />
/**
 * As peças do pódio da semana (E7 da progressão), na forja das insígnias: a coroa de ouro do 1º, o chapéu de prata do 2º, o leque de bronze do 3º e a
 * Coleira de guizo que os três ganham. Uma figura por peça: ao lado do apelido elas têm 26 px, e é a silhueta que se reconhece.
 * Rascunho do protótipo: o desenho aprovado vai para `packages/web/art/gerador/`.
 *
 *   node docs/superpowers/specs/2027-01-01-ranking-direcoes/premios.ts [--rascunho] [peças]
 *
 * Grava os PNG em `_render/`, ao lado (fora do Git).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BRONZE, DIAMOND, EMERALD, enamel, flatten, flip, Forge, GOLD, hex, JET, leather, noise, OLD_GOLD, PEARL, png, RUBY, SAPPHIRE, SILVER, STEEL, stone, turn, velvet, WORLD,
  type Material, type Pt,
} from '../../../../packages/web/art/gerador/insignias/forja.ts';
import { at, ball, jewel } from '../../../../packages/web/art/gerador/insignias/patentes.ts';

const INK = hex('#17120f');
type Colors = readonly [string, string, string, string];
const curve = (d: string): Pt[] => flatten(d)[0]!;
const mirror = (d: string): Pt[][][] => [flatten(d), flip(flatten(d))];

/** Uma pedra de qualquer forma no engaste. */
function gem(g: Forge, shape: Pt[][], cx: number, cy: number, size: number, c: Colors, m: Material, rim = 3, facets = 10): void {
  const s = g.fill(shape);
  g.put(g.grow(s, rim), { form: 'tube', width: rim * 0.8, height: rim * 0.9 }, m);
  g.put(s, { form: 'chamfer', width: size * 0.5, height: size * 0.3, soft: 0.3 }, stone(cx, cy, size, c, facets), 0.5);
}

/** Um guizo: a esfera, o friso e a fenda. */
function bell(g: Forge, x: number, y: number, r: number, m: Material, band: Material): void {
  ball(g, x, y, r, m);
  const t = (d: string): Pt[][] => at(d, x, y, r);
  g.put(g.fill(t('M-0.98 -0.14C-0.5 0.08 0.5 0.08 0.98 -0.14L0.98 0.12C0.5 0.34 -0.5 0.34 -0.98 0.12Z')), { form: 'tube', width: Math.max(1, r * 0.12), height: Math.max(0.8, r * 0.1) }, band, 0.3);
  g.put(g.mix('or', g.fill(t('M-0.1 0.42L0.1 0.42L0.1 0.78L-0.1 0.78Z')), g.disc(x, y + r * 0.78, r * 0.15)), { form: 'chamfer', width: r * 0.06, height: -r * 0.05 }, JET, 0);
}

const HEART = 'M0 32C-9 25 -34 9 -34 -10C-34 -24 -24 -31 -15 -31C-7 -31 -2 -26 0 -20C2 -26 7 -31 15 -31C24 -31 34 -24 34 -10C34 9 9 25 0 32Z';

/** A coroa do 1º: cinco pontas que abrem, um guizo em cada uma, o coração de rubi no meio e o veludo por dentro. */
function coroa(g: Forge): void {
  // O lado de trás: o aro e as pontas que se veem por cima do veludo.
  g.put(g.fill('M40 128L44 74C58 88 72 96 86 98C90 82 92 68 90 54C104 66 114 78 120 90C126 78 136 66 150 54C148 68 150 82 154 98C168 96 182 88 196 74L200 128Z'), { form: 'chamfer', width: 5, height: 3 }, OLD_GOLD);
  g.put(g.fill('M30 176C28 118 66 92 120 92C174 92 212 118 210 176Z'), { form: 'tube', width: 40, height: 20, bump: (x) => 1.5 * Math.cos((x - 120) * 0.2) }, velvet('#3a020a', '#b81430', '#ff8a92'));
  const points = 'M33 186L2 74C22 94 42 106 60 108C66 84 64 62 54 38C76 54 92 74 102 96C110 68 116 42 120 12C124 42 130 68 138 96C148 74 164 54 186 38C176 62 174 84 180 108C198 106 218 94 238 74L207 186C162 206 78 206 33 186Z';
  const body = g.fill(points);
  g.put(body, { form: 'chamfer', width: 8, height: 6 }, GOLD);
  const field = g.grow(body, -8);
  g.put(field, { form: 'chamfer', width: 2, height: -1.8 }, OLD_GOLD, 0);
  // O fundo é lavrado em raios que sobem do meio do aro, e cada ponta tem a sua nervura.
  g.put(g.grow(field, -1.6), { form: 'tube', width: 16, height: 9, soft: 0.5, bump: (x, y) => 0.9 * Math.cos(Math.atan2(x - 120, 290 - y) * 74) }, GOLD, 0);
  // O aro: a faixa de veludo escuro entre dois cordões, com as pedras.
  g.put(g.fill('M28 164C76 188 164 188 212 164L204 212C158 232 82 232 36 212Z'), { form: 'tube', width: 9, height: 8 }, GOLD);
  g.put(g.fill('M36 178C82 198 158 198 204 178L199.500 201C156 219 84 219 40.500 201Z'), { form: 'chamfer', width: 2, height: -1.6 }, enamel('#26020a', '#8c1226', '#e0525e'), 0);
  const arc = (x: number): number => 190 + 17.5 * (1 - ((x - 120) / 84) ** 2);
  for (const [x, r, c] of [[54, 7.5, SAPPHIRE], [86, 9, EMERALD], [154, 9, EMERALD], [186, 7.5, SAPPHIRE]] as const) jewel(g, x, arc(x), r, c, GOLD);
  gem(g, [[[120, arc(120) - 14], [133, arc(120)], [120, arc(120) + 14], [107, arc(120)]]], 120, arc(120), 13, DIAMOND, GOLD, 3, 8);
  for (const x of [70, 102.5, 137.5, 170]) ball(g, x, arc(x), 3.6, PEARL, 0.4);
  // As pedras das pontas.
  gem(g, at(HEART, 120, 126, 0.72), 120, 124, 23, RUBY, GOLD, 4.4, 12);
  for (const [x, y, s] of [[72, 128, 1], [168, 128, 1]] as const) gem(g, [[[x, y - 17 * s], [x + 9 * s, y], [x, y + 17 * s], [x - 9 * s, y]]], x, y, 14, SAPPHIRE, GOLD, 2.6, 6);
  for (const x of [32, 208]) jewel(g, x, 136, 6, DIAMOND, GOLD);
  for (const [x, y, r] of [[2, 68, 12], [54, 31, 13.5], [120, 4, 17], [186, 31, 13.5], [238, 68, 12]] as const) bell(g, x, y, r, GOLD, OLD_GOLD);
  g.glint(112, -3, 20).glint(108, 113, 17, 0.9).glint(48, 26, 14, 0.8).glint(44, 173, 14, 0.7);
}

/** O chapéu do 2º: o do Coringa, em prata lavrada, com a ponta do meio em esmalte de safira. */
function chapeu(g: Forge): void {
  const etch = (x: number, y: number): number => -0.9 * Math.max(0, Math.abs(Math.cos((x + y) * 0.1)) - 0.93) * 14 - 0.9 * Math.max(0, Math.abs(Math.cos((x - y) * 0.1)) - 0.93) * 14;
  const horn = 'M128 168C122 104 98 50 54 38C22 30 -4 50 -12 92C8 78 28 84 38 106C46 126 46 152 46 184C70 170 98 164 128 168Z';
  for (const m of mirror(horn)) {
    const s = g.fill(m);
    g.put(s, { form: 'tube', width: 5, height: 5 }, SILVER);
    g.put(g.grow(s, -6), { form: 'chamfer', width: 1.6, height: -1.4 }, STEEL, 0);
    g.put(g.grow(s, -8), { form: 'tube', width: 26, height: 12, bump: etch, soft: 0.8 }, SILVER, 0);
  }
  const mid = g.fill('M66 176C70 118 92 66 120 16C148 66 170 118 174 176C142 158 98 158 66 176Z');
  g.put(mid, { form: 'tube', width: 5, height: 5 }, SILVER);
  const field = g.grow(mid, -6.5);
  const net = (x: number, y: number): number => 0.5 + 0.3 * Math.cos((x - 120 + (y - 40) * 0.62) * 0.3) + 0.3 * Math.cos((x - 120 - (y - 40) * 0.62) * 0.3);
  g.put(field, { form: 'tube', width: 26, height: 15, soft: 0.6 }, enamel('#020a30', '#1444b4', '#7cb8ff', net), 0.4);
  gem(g, [[[120, 78], [133, 104], [120, 130], [107, 104]]], 120, 104, 22, DIAMOND, SILVER, 3.6, 8);
  // A testeira.
  g.put(g.fill('M34 174C78 142 162 142 206 174L199 208C156 180 84 180 41 208Z'), { form: 'tube', width: 8, height: 7.4 }, SILVER);
  g.put(g.fill('M42.500 180C84 153 156 153 197.500 180L194 196C154 171 86 171 46 196Z'), { form: 'chamfer', width: 1.8, height: -1.5 }, enamel('#020a30', '#123a9c', '#5c96f0'), 0);
  const arc = (x: number): number => 167.5 + 21 * ((x - 120) / 78) ** 2;
  for (const [x, r, c] of [[62, 6.2, DIAMOND], [88, 7.4, SAPPHIRE], [120, 9.6, DIAMOND], [152, 7.4, SAPPHIRE], [178, 6.2, DIAMOND]] as const) jewel(g, x, arc(x), r, c, SILVER);
  for (const [x, y, r] of [[-9, 98, 15], [249, 98, 15], [120, 12, 18]] as const) bell(g, x, y, r, SILVER, STEEL);
  g.glint(112, 4, 20).glint(38, 58, 20, 0.9).glint(196, 52, 14, 0.7);
}

const CLUB = 'M0 -30C10 -30 17 -22 17 -13C17 -9 15.500 -6 13 -3C23 -6 32 2 32 11C32 20 24 27 15 26C10 25 6 22 4 18C4 26 7 32 11 36L-11 36C-7 32 -4 26 -4 18C-6 22 -10 25 -15 26C-24 27 -32 20 -32 11C-32 2 -23 -6 -13 -3C-15.500 -6 -17 -9 -17 -13C-17 -22 -10 -30 0 -30Z';

/** O leque do 3º: três cartas de bronze lavrado, com o naipe de paus em esmeralda e esmalte, presas num fecho com um guizo. */
function leque(g: Forge): void {
  const card = 'M86 18L154 18Q166 18 166 30L166 168L74 168L74 30Q74 18 86 18Z';
  const pivot = 232;
  for (const deg of [-29, 29, 0]) {
    const body = g.fill(turn(flatten(card), deg, 120, pivot));
    g.put(body, { form: 'tube', width: 5.5, height: 5.5 }, BRONZE, 0.75);
    const field = g.grow(body, -9);
    // Um filete de esmalte verde entre a moldura e o campo.
    g.put(field, { form: 'chamfer', width: 1.4, height: -1.4 }, enamel('#02180b', '#0c6a38', '#62d692'), 0);
    g.put(g.grow(field, -3.4), { form: 'tube', width: 24, height: 9, soft: 0.6, bump: (x, y) => 0.8 * Math.cos(Math.atan2(x - 120, pivot - y) * 90) }, BRONZE, 0.3);
    if (deg === 0) {
      gem(g, at(CLUB, 120, 84, 1.06), 120, 84, 34, EMERALD, GOLD, 4, 12);
    } else {
      const [x, y] = turn([[[120 + Math.sign(deg) * 18, 52]]], deg, 120, pivot)[0]![0]!;
      const club = g.fill(at(CLUB, x, y, 0.74, deg));
      g.put(g.grow(club, 2.6), { form: 'tube', width: 2.2, height: 2.4 }, BRONZE, 0.5);
      g.put(club, { form: 'tube', width: 9, height: 5 }, enamel('#02180b', '#0c7a40', '#66e09a'), 0.2);
    }
  }
  // O fecho: uma concha de bronze com a esmeralda, e o guizo pendurado.
  const clasp = g.fill('M58 168C74 142 98 148 120 138C142 148 166 142 182 168C176 190 156 208 120 212C84 208 64 190 58 168Z');
  g.put(clasp, { form: 'tube', width: 7, height: 7 }, BRONZE, 0.8);
  g.put(g.grow(clasp, -7), { form: 'tube', width: 18, height: 8, bump: (x, y) => 1.3 * Math.cos(Math.atan2(x - 120, 226 - y) * 15) }, BRONZE, 0);
  jewel(g, 120, 174, 13, EMERALD, GOLD, 10);
  bell(g, 120, 226, 18, BRONZE, OLD_GOLD);
  g.glint(112, 64, 17, 0.9).glint(78, 26, 13, 0.8).glint(112, 220, 12, 0.8);
}

/** A Coleira de guizo: o couro vermelho pespontado, as tachas, a fivela e o guizo de ouro. */
function coleira(g: Forge): void {
  const ell = (from: number, to: number, rx: number, ry: number, cy = 88): Pt[] => Array.from({ length: 61 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 60) * Math.PI) / 180;
    return [120 + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });
  const hide = leather('#2c0306', '#9a1420', '#ee5a58');
  const grain = (x: number, y: number): number => (noise(x * 0.5, y * 0.5) - 0.5) * 0.8;
  g.put(g.stroke(ell(172, 368, 106, 56), 26), { form: 'tube', width: 5, height: 4, bump: grain }, leather('#1a0204', '#5c0c14', '#a83038'));
  const width = (i: number): number => 30 + 14 * Math.sin((Math.PI * i) / 60);
  const front = ell(-8, 188, 110, 62);
  const strap = g.stroke(front, front.map((_, i) => width(i)));
  g.put(strap, { form: 'tube', width: 7, height: 6.5, bump: grain }, hide);
  // O pesponto, nas duas bordas.
  for (const side of [-1, 1]) {
    for (let i = 3; i < 58; i += 2) {
      const [a, b] = [front[i]!, front[i + 1]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = (side * (width(i) / 2 - 7)) / len;
      const [dx, dy] = [-(b[1] - a[1]) * k, (b[0] - a[0]) * k];
      g.put(g.stroke([[a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy]], 2.4), { form: 'tube', width: 1.2, height: 1.3 }, leather('#7a5a2c', '#f0d8a0', '#fff6dc'), 0.4);
    }
  }
  for (const i of [8, 15, 22, 38, 45]) {
    const [x, y] = front[i]!;
    g.put(g.fill([[[x, y - 10], [x + 8.5, y], [x, y + 10], [x - 8.5, y]]]), { form: 'chamfer', width: 8, height: 6 }, GOLD);
  }
  // A fivela.
  const [bx, by] = front[52]!;
  const tilt = (d: string): Pt[][] => turn(flatten(d), 32, 0, 0, 1, 1, bx, by);
  g.put(g.fill([...tilt('M-16 -29L16 -29Q21 -29 21 -24L21 24Q21 29 16 29L-16 29Q-21 29 -21 24L-21 -24Q-21 -29 -16 -29Z'), ...tilt('M-11 -19L11 -19L11 19L-11 19Z')], true), { form: 'tube', width: 5, height: 5 }, GOLD);
  g.put(g.fill(tilt('M-20 -3.600L17 -3.600L17 3.600L-20 3.600Z')), { form: 'tube', width: 3.6, height: 3.4 }, GOLD);
  // A argola e o guizo.
  g.put(g.ring(9, 17, 120, 158), { form: 'tube', width: 4, height: 4 }, GOLD);
  const [x, y, r] = [120, 205, 41];
  ball(g, x, y, r, GOLD);
  g.put(g.mix('and', g.fill(at('M-1.02 -0.14C-0.5 0.14 0.5 0.14 1.02 -0.14L1.02 0.14C0.5 0.42 -0.5 0.42 -1.02 0.14Z', x, y, r)), g.disc(x, y, r + 1)), { form: 'tube', width: 4.5, height: 4 }, GOLD, 0.5);
  for (const u of [-0.7, -0.36, 0, 0.36, 0.7]) {
    const [cx, cy, w] = [x + u * r, y + r * 0.2 * (1 - u * u), 5.5 * Math.sqrt(1 - u * u * 0.8)];
    g.put(g.fill([[[cx - w, cy], [cx, cy - 4.4], [cx + w, cy], [cx, cy + 4.4]]]), { form: 'chamfer', width: 2, height: -1.4 }, enamel('#2a0206', '#b0162a', '#ff8f94'), 0);
  }
  const slit = g.mix('or', g.stroke([[x, y + r * 0.5], [x, y + r * 0.8]], 6.4), g.disc(x, y + r * 0.8, 5.6));
  g.put(g.grow(slit, 2), { form: 'tube', width: 1.4, height: 1.4 }, GOLD, 0.4);
  g.put(slit, { form: 'chamfer', width: 2, height: -2 }, JET, 0);
  g.glint(103, 186, 17, 0.9).glint(bx - 8, by - 22, 12, 0.8);
}

export const PRIZES = { coroa, chapeu, leque, coleira } as const;
type Prize = keyof typeof PRIZES;

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((name): name is Prize => name in PRIZES);
const out = join(import.meta.dirname, '_render');
mkdirSync(out, { recursive: true });
for (const prize of asked.length ? asked : (Object.keys(PRIZES) as Prize[])) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  const g = new Forge(draft ? 4 : 8);
  PRIZES[prize](g);
  writeFileSync(join(out, `${prize}.png`), png(g.outline(5, INK).export(side), side));
  console.log(`gravado: _render/${prize}.png`);
}
