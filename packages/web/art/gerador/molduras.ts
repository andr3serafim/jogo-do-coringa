/// <reference types="node" />
/**
 * As molduras que a loja vende (E5 da progressão). Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/molduras.ts                             # as três: o PNG de 1200 px em art/_render/molduras/ e o WebP do jogo
 *   node art/gerador/molduras.ts moldura-casa                # só esta
 *   node art/gerador/molduras.ts --rascunho moldura-casa     # metade da resolução e só o PNG, para ver depressa
 *
 * O WebP (384 × 384, qualidade 0,85, com transparência) vai para `src/assets/guizos/`, com os outros itens. A do Almanaque é do `guizos.ts`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Forge, png, WORLD } from './insignias/forja.ts';
import { forgeFrame, FRAMES, type Frame } from './molduras/pecas.ts';
import { saveWebps } from './webp.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Frame => a in FRAMES);
const frames = asked.length ? asked : (Object.keys(FRAMES) as Frame[]);
const out = join(import.meta.dirname, '..', '_render', 'molduras');
const game = join(import.meta.dirname, '..', '..', 'src', 'assets', 'guizos');
mkdirSync(out, { recursive: true });
for (const frame of frames) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `${frame}.png`), png(forgeFrame(new Forge(draft ? 4 : 8), frame).export(side), side));
  console.log(`gravado: art/_render/molduras/${frame}.png`);
}

if (!draft) await saveWebps(frames.map((frame) => ({ png: join(out, `${frame}.png`), webp: join(game, `${frame}.webp`) })));
