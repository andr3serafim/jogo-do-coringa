/// <reference types="node" />
/**
 * O medalhão dos amigos (E6 da progressão), na forja das insígnias: dois Coringas lado a lado, no metal e no esmalte da moldura, como o do correio.
 * Rascunho do protótipo: na Entrega 2, o desenho aprovado vira a quarta peça de `packages/web/art/gerador/placas/pecas.ts`.
 *
 *   node docs/superpowers/specs/2026-12-31-amigos-direcoes/medalhao.ts [--rascunho] [famílias]
 *
 * Grava os PNG em `_render/`, ao lado (fora do Git).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  enamel, flat, flatten, Forge, GOLD, hex, paper, png, rays, turn, velvet, WORLD, type Material, type Pt,
} from '../../../../packages/web/art/gerador/insignias/forja.ts';
import { ball } from '../../../../packages/web/art/gerador/insignias/patentes.ts';
import { FAMILIES } from '../../../../packages/web/art/gerador/placas/pecas.ts';

const INK = hex('#17120f');
const FACE = paper('#a98a5a', '#f3e6c8', '#fffaf0');
const LINE = flat('#17120f');
const BLUSH = flat('#c62b24');
/** O Coringa do jogo (`ui/cards/Coringa.tsx`), no quadro de 64 × 64: o chapéu, a gola e o rosto. */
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

const RED = velvet('#3c0208', '#b3121f', '#ff6a66');
const BLUE = velvet('#04103c', '#1f4fc4', '#86b8ff');

function medallion(g: Forge, family: string): Forge {
  const { metal, glaze } = FAMILIES[family as keyof typeof FAMILIES];
  g.put(g.disc(120, 120, 114), { form: 'tube', width: 11, height: 10 }, metal);
  g.put(g.disc(120, 120, 95), { form: 'chamfer', width: 3, height: -3 }, metal, 0);
  g.put(g.disc(120, 120, 92), { form: 'tube', width: 30, height: 7, soft: 1 }, enamel(...glaze, rays(28)), 0.4);
  jester(g, 154, 116, 1.86, BLUE);
  jester(g, 91, 141, 2.2, RED);
  return g.outline(7, INK);
}

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((name) => name in FAMILIES);
const out = join(import.meta.dirname, '_render');
mkdirSync(out, { recursive: true });
for (const family of asked.length ? asked : Object.keys(FAMILIES)) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `amigos-${family}.png`), png(medallion(new Forge(draft ? 4 : 8), family).export(side), side));
  console.log(`gravado: _render/amigos-${family}.png`);
}
