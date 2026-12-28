/// <reference types="node" />
/**
 * O guizo, o ovo surpresa e a Moldura do Almanaque (E3 da progressão). Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/guizos.ts                    # as três peças: o PNG de 1200 px em art/_render/guizos/ e o WebP do jogo
 *   node art/gerador/guizos.ts ovo                # só esta
 *   node art/gerador/guizos.ts --rascunho ovo     # metade da resolução e só o PNG, para ver depressa
 *
 * O WebP (384 × 384, qualidade 0,85, com transparência) vai para `src/assets/guizos/`. Até 24 px, o guizo é vetor (`src/ui/coins/Coin.tsx`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { forgePiece, PIECES, type Piece } from './guizos/pecas.ts';
import { Forge, png, WORLD } from './insignias/forja.ts';
import { saveWebps } from './webp.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Piece => a in PIECES);
const out = join(import.meta.dirname, '..', '_render', 'guizos');
const game = join(import.meta.dirname, '..', '..', 'src', 'assets', 'guizos');
mkdirSync(out, { recursive: true });
const pieces = asked.length ? asked : (Object.keys(PIECES) as Piece[]);
for (const piece of pieces) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `${piece}.png`), png(forgePiece(new Forge(draft ? 4 : 8), piece).export(side), side));
  console.log(`gravado: art/_render/guizos/${piece}.png`);
}

if (!draft) await saveWebps(pieces.map((piece) => ({ png: join(out, `${piece}.png`), webp: join(game, `${piece}.webp`) })));
