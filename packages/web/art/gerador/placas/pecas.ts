/**
 * As duas peças do canto do Início, na forja das insígnias: a placa do nível e o medalhão do correio, com o contador das cartas. Cada família é feita no
 * metal e no esmalte da moldura que acompanha: as oito patentes (`insignias/patentes.ts`) e as molduras de vestir (`molduras/pecas.ts` e `guizos/pecas.ts`).
 * O meio da placa e do contador é liso: ali a tela escreve o número, em fonte de texto.
 */
import {
  AMETHYST, BRONZE, DIAMOND, EMERALD, enamel, flatten, GOLD, hex, paper, rays, ROSE_GOLD, RUBY, SAPPHIRE, SILVER, STEEL, type Forge, type Material,
} from '../insignias/forja.ts';
import { jewel, type Rank } from '../insignias/patentes.ts';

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

/** O medalhão do correio: o aro da moldura, o esmalte raiado e o envelope com o rubi. */
function medallion(g: Forge, { metal, glaze }: Family): Forge {
  g.put(g.disc(120, 120, 114), { form: 'tube', width: 11, height: 10 }, metal);
  g.put(g.disc(120, 120, 95), { form: 'chamfer', width: 3, height: -3 }, metal, 0);
  g.put(g.disc(120, 120, 92), { form: 'tube', width: 30, height: 7, soft: 1 }, enamel(...glaze, rays(28)), 0.4);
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

/** O contador: um rubi liso no engaste. */
function counter(g: Forge, { metal }: Family): Forge {
  g.put(g.disc(120, 120, 112), { form: 'tube', width: 13, height: 12 }, metal);
  g.put(g.disc(120, 120, 88), { form: 'tube', width: 40, height: 20, soft: 1.5 }, enamel('#4a0208', '#b3121f', '#f0525a'), 0.6);
  return g.outline(17, INK);
}

/** Cada peça, o recorte dela no mundo da forja (`x0, y0, x1, y1`) e a largura da imagem do jogo. */
export const PIECES = {
  placa: { draw: plate, box: [-10, 45, 250, 195], width: 320 },
  correio: { draw: medallion, box: [-4, -4, 244, 244], width: 192 },
  conta: { draw: counter, box: [-12, -12, 252, 252], width: 96 },
} as const;
