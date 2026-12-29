/**
 * As três medalhas das conquistas (E4 da progressão), na forja das insígnias: bronze, prata e ouro. A silhueta também muda, e não só a cor, porque na
 * tela elas aparecem com 60 px: a de bronze é redonda, a de prata tem gomos e a de ouro tem raios. A figura cobre o campo, de raio `FIELD`.
 */
import { BRONZE, enamel, flatten, GOLD, hex, OLD_GOLD, polar, rays, RUBY, SAPPHIRE, SILVER, STEEL, turn, type Forge, type Material, type Pt } from '../insignias/forja.ts';
import { ball, beads, jewel, tube } from '../insignias/patentes.ts';

export const INK = hex('#17120f');
export const FIELD = 82;

const circle = (n: number, r: (deg: number) => number): Pt[] => Array.from({ length: n }, (_, i) => polar((i * 360) / n, r((i * 360) / n)));

/** `plain`: o campo do próprio metal, com o losango do Coringa. É a que aparece miúda, sem figura, onde a cor precisa ser a do metal. */
function field(g: Forge, material: Material, rim: Material, plain: boolean): void {
  tube(g, FIELD - 2, FIELD + 5, rim);
  if (plain) {
    g.put(g.disc(120, 120, FIELD), { form: 'tube', width: 30, height: 9, soft: 1.2 }, rim, 0);
    g.put(g.fill([[[120, 58], [164, 120], [120, 182], [76, 120]]]), { form: 'chamfer', width: 26, height: 15 }, rim, 0.75);
    return;
  }
  g.put(g.disc(120, 120, FIELD), { form: 'tube', width: 26, height: -7, soft: 1.2 }, material, 0);
}

/** Bronze: a moeda de corda. */
function bronze(g: Forge, plain = false): void {
  g.put(g.disc(120, 120, 112), { form: 'tube', width: 6, height: 5.6 }, BRONZE);
  g.put(g.ring(91, 105), { form: 'tube', width: 7, height: 4.4 }, BRONZE);
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    g.put(g.stroke([polar(a - 3.6, 92.5), polar(a + 3.6, 103.5)], [5.4, 6.4]), { form: 'tube', width: 3, height: 3, soft: 0.3 }, BRONZE, 0.45);
  }
  field(g, enamel('#0a1f16', '#1c5a3e', '#54a97c', rays(40)), BRONZE, plain);
}

/** Prata: dezesseis gomos, com uma conta em cada encontro. */
function silver(g: Forge, plain = false): void {
  const lobes = circle(360, (deg) => 111 + 6.5 * Math.abs(Math.cos((deg * Math.PI * 16) / 360)) ** 0.7);
  g.put(g.fill([lobes]), { form: 'tube', width: 7, height: 6 }, SILVER);
  g.put(g.ring(91, 103), { form: 'chamfer', width: 2, height: -1.6 }, enamel('#0c1220', '#3a4a66', '#9fb4d6', rays(96)), 0);
  beads(g, 32, 97, 3.4, SILVER);
  for (let i = 0; i < 16; i++) ball(g, ...polar(i * 22.5, 109.5), 3.2, STEEL, 0.4);
  field(g, enamel('#050d2e', '#173a8c', '#6d9cf0', rays(40)), SILVER, plain);
}

/** Ouro: os raios, o aro lavrado e quatro rubis. */
function gold(g: Forge, plain = false): void {
  for (const long of [false, true]) {
    for (let i = 0; i < 32; i++) {
      if ((i % 2 === 0) !== long) continue;
      const a = i * 11.25;
      const [w, r] = long ? [5.4, i % 8 === 0 ? 143 : 134] : [4.4, 126];
      g.put(g.fill([[polar(a - w, 100), polar(a, r), polar(a + w, 100)]]), { form: 'chamfer', width: 8, height: long ? 5 : 3.6 }, long ? GOLD : OLD_GOLD, 0.45);
    }
  }
  g.put(g.disc(120, 120, 111), { form: 'tube', width: 6, height: 6 }, GOLD);
  g.put(g.ring(91, 103.5), { form: 'chamfer', width: 2, height: -1.6 }, enamel('#2a0206', '#8e1020', '#ff7d7d', rays(96)), 0);
  const leaf = flatten('M120 14C125 17 127 22 126 28C121 27 116 24 114 19Z');
  for (let i = 0; i < 32; i++) g.put(g.fill(turn(leaf, i * 11.25 + 2, 120, 120, 1, 1, 0, 0)), { form: 'chamfer', width: 4, height: 2.8 }, GOLD, 0.4);
  for (const a of [0, 90, 180, 270]) jewel(g, ...polar(a, 97), 6.2, a % 180 ? SAPPHIRE : RUBY, GOLD);
  field(g, enamel('#1c0410', '#6b1030', '#d8557c', rays(40)), GOLD, plain);
}

export const MEDALS = {
  bronze: (g: Forge) => bronze(g),
  prata: (g: Forge) => silver(g),
  ouro: (g: Forge) => gold(g),
  'bronze-lisa': (g: Forge) => bronze(g, true),
  'prata-lisa': (g: Forge) => silver(g, true),
  'ouro-lisa': (g: Forge) => gold(g, true),
} as const;
export type Medal = keyof typeof MEDALS;
export const forgeMedal = (g: Forge, medal: Medal): Forge => {
  MEDALS[medal](g);
  return g.outline(3.4, INK);
};
