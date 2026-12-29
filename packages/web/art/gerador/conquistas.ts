/// <reference types="node" />
/**
 * As medalhas das conquistas (E4 da progressão): os três fundos e as figuras. Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/conquistas.ts                         # todas: o PNG de 600 px em art/_render/conquistas/ e o WebP do jogo
 *   node art/gerador/conquistas.ts muralha ouro            # só estas
 *   node art/gerador/conquistas.ts --rascunho muralha      # metade da resolução e só o PNG, para ver depressa
 *
 * A figura e o fundo têm o mesmo quadro (`WORLD`): uma sobre a outra, no mesmo tamanho, já ficam no lugar.
 *
 * O WebP (240 × 240, qualidade 0,85, com transparência) vai para `src/assets/conquistas/`. A fita do título é item da mochila: vai para
 * `src/assets/guizos/`, recortada para encher o quadro, porque só aparece miúda.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIGURES, forgeFigure, type Figure } from './conquistas/figuras.ts';
import { forgeMedal, MEDALS, type Medal } from './conquistas/medalhas.ts';
import { Forge, png, WORLD } from './insignias/forja.ts';
import { saveWebps } from './webp.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const names = [...Object.keys(MEDALS), ...Object.keys(FIGURES)] as (Medal | Figure)[];
const asked = args.filter((a) => (names as string[]).includes(a)) as (Medal | Figure)[];
const pieces = asked.length ? asked : names;
const out = join(import.meta.dirname, '..', '_render', 'conquistas');
const assets = join(import.meta.dirname, '..', '..', 'src', 'assets');
mkdirSync(out, { recursive: true });
for (const name of pieces) {
  const side = WORLD * 2;
  const g = new Forge(draft ? 4 : 8);
  if (name in MEDALS) forgeMedal(g, name as Medal);
  else forgeFigure(g, name as Figure);
  writeFileSync(join(out, `${name}.png`), png(g.export(side), side));
}
console.log(`gravado em art/_render/conquistas/: ${pieces.join(', ')}`);

if (!draft) {
  const jobs = pieces.map((name) =>
    name === 'titulo'
      ? { png: join(out, `${name}.png`), webp: join(assets, 'guizos', `${name}.webp`), zoom: 1.4 }
      : { png: join(out, `${name}.png`), webp: join(assets, 'conquistas', `${name}.webp`) },
  );
  await saveWebps(jobs, 240);
}
