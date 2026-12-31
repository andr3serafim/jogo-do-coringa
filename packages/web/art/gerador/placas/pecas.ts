/**
 * As peças do canto do Início, na forja das insígnias: a placa do nível, os medalhões do correio e dos amigos e o contador deles. Cada família é feita no
 * metal e no esmalte da moldura que acompanha: as oito patentes (`insignias/patentes.ts`) e as molduras de vestir (`molduras/pecas.ts` e `guizos/pecas.ts`).
 * O meio da placa e do contador é liso: ali a tela escreve o número, em fonte de texto.
 */
import {
  AMETHYST, BRONZE, DIAMOND, EMERALD, enamel, flat, flatten, GOLD, hex, paper, rays, ROSE_GOLD, RUBY, SAPPHIRE, SILVER, STEEL, turn, velvet, type Forge, type Material, type Pt,
} from '../insignias/forja.ts';
import { ball, jewel, type Rank } from '../insignias/patentes.ts';

const INK = hex('#17120f');

interface Family {
  metal: Material;
  /** O esmalte: na sombra, no meio e na luz. */
  glaze: readonly [string, string, string];
  gem: readonly [string, string, string, string];
}

/** Moldura nova pede a família dela aqui: o `level.test.tsx` reprova a que falta. */
export const FAMILIES: Readonly<Record<Rank | `moldura-${string}`, Family>> = {
  aprendiz: { metal: BRONZE, glaze: ['#120603', '#3d1c0a', '#7d451f'], gem: EMERALD },
  escudeiro: { metal: STEEL, glaze: ['#02130a', '#0b4a2a', '#2f9a63'], gem: EMERALD },
  cavaleiro: { metal: STEEL, glaze: ['#030a28', '#103488', '#4a86e8'], gem: RUBY },
  barao: { metal: SILVER, glaze: ['#130424', '#4a1878', '#9a58d4'], gem: AMETHYST },
  dama: { metal: ROSE_GOLD, glaze: ['#26020b', '#7e1234', '#dc5a7e'], gem: RUBY },
  rei: { metal: GOLD, glaze: ['#240307', '#7a0e1c', '#d84a50'], gem: SAPPHIRE },
  as: { metal: GOLD, glaze: ['#040406', '#17171e', '#4c4c5c'], gem: DIAMOND },
  coringa: { metal: GOLD, glaze: ['#0d0420', '#3a1a78', '#8a5ae0'], gem: RUBY },
  'moldura-almanaque': { metal: GOLD, glaze: ['#040a24', '#142f7c', '#5078d8'], gem: DIAMOND },
  'moldura-borboleta': { metal: SILVER, glaze: ['#030a2c', '#0f3aa8', '#4a9cf4'], gem: SAPPHIRE },
  'moldura-casa': { metal: GOLD, glaze: ['#1c0405', '#7c1216', '#d8443e'], gem: RUBY },
  'moldura-eclipse': { metal: GOLD, glaze: ['#04061c', '#1c2470', '#5c68cc'], gem: DIAMOND },
};

/** A placa do nível: um letreiro de cantos vazados, com uma pedra em cada ponta. */
function plate(g: Forge, { metal, glaze, gem }: Family): Forge {
  const body = g.fill('M42 56L198 56C200 71 211 81 227 83L239 120L227 157C211 159 200 169 198 184L42 184C40 169 29 159 13 157L1 120L13 83C29 81 40 71 42 56Z');
  g.put(body, { form: 'tube', width: 8, height: 8 }, metal);
  const field = g.grow(body, -15);
  g.put(field, { form: 'chamfer', width: 3.4, height: -3.4 }, metal, 0);
  g.put(g.grow(field, -2.4), { form: 'tube', width: 26, height: 5, soft: 1.4 }, enamel(...glaze), 0.5);
  for (const x of [19, 221]) jewel(g, x, 120, 8.5, gem, metal, 6);
  return g.outline(8.5, INK);
}

const SHEET = paper('#8d6f42', '#efe0bd', '#fdf6e2');
const FOLD = paper('#6f532c', '#d6c193', '#f3e6c4');

/** O fundo dos medalhões: o aro da moldura e o esmalte raiado. */
function medallion(g: Forge, { metal, glaze }: Family): void {
  g.put(g.disc(120, 120, 114), { form: 'tube', width: 11, height: 10 }, metal);
  g.put(g.disc(120, 120, 95), { form: 'chamfer', width: 3, height: -3 }, metal, 0);
  g.put(g.disc(120, 120, 92), { form: 'tube', width: 30, height: 7, soft: 1 }, enamel(...glaze, rays(28)), 0.4);
}

/** O do correio: o envelope com o rubi. */
function mail(g: Forge, family: Family): Forge {
  const { metal } = family;
  medallion(g, family);
  const body = g.fill('M51 70L189 70Q195 70 195 76L195 168Q195 174 189 174L51 174Q45 174 45 168L45 76Q45 70 51 70Z');
  g.put(body, { form: 'tube', width: 6.5, height: 6.5 }, metal);
  // As dobras dos lados são o fundo; por cima, a de baixo e a aba.
  const inner = g.grow(body, -7.1);
  g.put(inner, { form: 'chamfer', width: 2, height: 1 }, FOLD, 0.3);
  g.put(g.mix('and', g.fill([flatten('M45 176L120 119L195 176Z')[0]!]), inner), { form: 'tube', width: 5, height: 3 }, SHEET, 0.5);
  g.put(g.mix('and', g.fill('M43 68L197 68L130 135.5Q120 142.8 110 135.5Z'), inner), { form: 'tube', width: 6, height: 4 }, SHEET, 0.8);
  jewel(g, 120, 130, 14, RUBY, metal);
  return g.outline(7, INK);
}

const FACE = paper('#a98a5a', '#f3e6c8', '#fffaf0');
const LINE = flat('#17120f');
const BLUSH = flat('#c62b24');
const RED = velvet('#3c0208', '#b3121f', '#ff6a66');
const BLUE = velvet('#04103c', '#1f4fc4', '#86b8ff');
/** O Coringa do jogo (`ui/cards/Coringa.tsx`), no quadro de 64 × 64: o chapéu, a gola e os guizos. */
const HAT = 'M14 31C10 23 6 17 4 10C12 12 18 16 22 22C24 14 28 8 32 4C36 8 40 14 42 22C46 16 52 12 60 10C58 17 54 23 50 31Z';
const COLLAR = 'M14 55L21 48.5L27 54L32 48L37 54L43 48.5L50 55L47 64L17 64Z';
const BELLS = [[4, 10], [32, 4], [60, 10]] as const;

/** `x, y`: o meio do rosto; `s`: a escala. */
function jester(g: Forge, x: number, y: number, s: number, cloth: Material): void {
  const place = (d: string): Pt[][] => turn(flatten(d), 0, 0, 0, s, s, x - 32 * s, y - 40 * s);
  const [px, py] = [(v: number) => x + (v - 32) * s, (v: number) => y + (v - 40) * s];
  g.put(g.grow(g.mix('or', g.fill(place(HAT)), g.disc(x, y, 12 * s), g.fill(place(COLLAR))), 3.2), { form: 'chamfer', width: 1.4, height: 0.6 }, LINE, 0.8);
  g.put(g.fill(place(COLLAR)), { form: 'tube', width: 4, height: 3.4 }, GOLD, 0);
  g.put(g.fill(place(HAT)), { form: 'tube', width: 9, height: 7 }, cloth, 0);
  g.put(g.disc(x, y, 14.2 * s), { form: 'chamfer', width: 1, height: 0.4 }, LINE, 0.3);
  g.put(g.disc(x, y, 12.8 * s), { form: 'tube', width: 12 * s, height: 6 * s, soft: 1 }, FACE, 0);
  for (const [bx, by] of BELLS) ball(g, px(bx), py(by), 4.4 * s, GOLD, 0.5);
  const thin = 1.35 * s;
  for (const side of [-1, 1]) {
    g.put(g.stroke([[x + side * 6.4 * s, y - 2.4 * s], [x + side * 4.4 * s, y - 4.6 * s], [x + side * 2.4 * s, y - 2.4 * s]], thin), { form: 'chamfer', width: 0.5, height: 0.1 }, LINE, 0);
    g.put(g.disc(x + side * 7.4 * s, y + 1.4 * s, 1.8 * s), { form: 'chamfer', width: 0.5, height: 0.1 }, BLUSH, 0);
  }
  g.put(g.stroke([[x - 5.6 * s, y + 3 * s], [x - 3 * s, y + 6 * s], [x, y + 7 * s], [x + 3 * s, y + 6 * s], [x + 5.6 * s, y + 3 * s]], thin * 1.15), { form: 'chamfer', width: 0.5, height: 0.1 }, LINE, 0);
}

/** O dos amigos: dois Coringas lado a lado. */
function friends(g: Forge, family: Family): Forge {
  medallion(g, family);
  jester(g, 154, 116, 1.86, BLUE);
  jester(g, 91, 141, 2.2, RED);
  return g.outline(7, INK);
}

/** O contador: um rubi liso no engaste. */
function counter(g: Forge, { metal }: Family): Forge {
  g.put(g.disc(120, 120, 112), { form: 'tube', width: 13, height: 12 }, metal);
  g.put(g.disc(120, 120, 88), { form: 'tube', width: 40, height: 20, soft: 1.5 }, enamel('#4a0208', '#b3121f', '#f0525a'), 0.6);
  return g.outline(17, INK);
}

/** Cada peça, o recorte dela no mundo da forja (`x0, y0, x1, y1`) e a largura da imagem do jogo. */
export const PIECES = {
  placa: { draw: plate, box: [-10, 45, 250, 195], width: 320 },
  correio: { draw: mail, box: [-4, -4, 244, 244], width: 192 },
  amigos: { draw: friends, box: [-4, -4, 244, 244], width: 192 },
  conta: { draw: counter, box: [-12, -12, 252, 252], width: 96 },
} as const;
