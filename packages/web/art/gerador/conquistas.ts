/// <reference types="node" />
/**
 * As medalhas das conquistas (E4 da progressão): os três fundos e as figuras. Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/conquistas.ts                         # todas: o PNG em art/_render/conquistas/
 *   node art/gerador/conquistas.ts muralha ouro            # só estas
 *   node art/gerador/conquistas.ts --rascunho muralha      # metade da resolução, para ver depressa
 *
 * A figura e o fundo têm o mesmo quadro (`WORLD`): uma sobre a outra, no mesmo tamanho, já ficam no lugar.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIGURES, forgeFigure, type Figure } from './conquistas/figuras.ts';
import { forgeMedal, MEDALS, type Medal } from './conquistas/medalhas.ts';
import { Forge, png, WORLD } from './insignias/forja.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const names = [...Object.keys(MEDALS), ...Object.keys(FIGURES)] as (Medal | Figure)[];
const asked = args.filter((a) => (names as string[]).includes(a)) as (Medal | Figure)[];
const out = join(import.meta.dirname, '..', '_render', 'conquistas');
mkdirSync(out, { recursive: true });
for (const name of asked.length ? asked : names) {
  const side = WORLD * 2;
  const g = new Forge(draft ? 4 : 8);
  if (name in MEDALS) forgeMedal(g, name as Medal);
  else forgeFigure(g, name as Figure);
  writeFileSync(join(out, `${name}.png`), png(g.export(side), side));
}
console.log(`gravado em art/_render/conquistas/: ${(asked.length ? asked : names).join(', ')}`);
