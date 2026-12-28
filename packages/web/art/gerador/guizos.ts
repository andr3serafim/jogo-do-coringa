/// <reference types="node" />
/**
 * O guizo, o ovo surpresa e a Moldura do Almanaque (E3 da progressão). Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/guizos.ts                    # as três peças: o PNG de 1200 px em art/_render/guizos/
 *   node art/gerador/guizos.ts ovo                # só esta
 *   node art/gerador/guizos.ts --rascunho ovo     # metade da resolução, para ver depressa
 *
 * Só o PNG, por enquanto: as imagens do jogo saem daqui depois do protótipo aprovado.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { forgePiece, PIECES, type Piece } from './guizos/pecas.ts';
import { Forge, png, WORLD } from './insignias/forja.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Piece => a in PIECES);
const out = join(import.meta.dirname, '..', '_render', 'guizos');
mkdirSync(out, { recursive: true });
for (const piece of asked.length ? asked : (Object.keys(PIECES) as Piece[])) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `${piece}.png`), png(forgePiece(new Forge(draft ? 4 : 8), piece).export(side), side));
  console.log(`gravado: art/_render/guizos/${piece}.png`);
}
