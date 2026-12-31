/// <reference types="node" />
/**
 * A placa do nível, os medalhões do correio e dos amigos e o contador, nas doze famílias (as patentes e as molduras de vestir). Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/placas.ts                     # tudo: o PNG grande em art/_render/placas/ e o WebP do jogo
 *   node art/gerador/placas.ts rei moldura-casa    # só estas famílias
 *   node art/gerador/placas.ts --rascunho rei      # metade da resolução e só o PNG, para ver depressa
 *
 * O WebP (qualidade 0,85, com transparência) vai recortado para `src/assets/placas/<peça>-<família>.webp`: a placa com 320 × 185, que é o que a
 * comemoração do nível pede, os medalhões com 192 × 192 e o contador com 96 × 96.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Forge, MARGIN, png, WORLD } from './insignias/forja.ts';
import { FAMILIES, PIECES } from './placas/pecas.ts';
import { saveWebps } from './webp.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = Object.entries(FAMILIES).filter(([family]) => args.includes(family));
const families = asked.length ? asked : Object.entries(FAMILIES);
const out = join(import.meta.dirname, '..', '_render', 'placas');
const game = join(import.meta.dirname, '..', '..', 'src', 'assets', 'placas');
mkdirSync(out, { recursive: true });

const jobs = [];
for (const [family, look] of families) {
  for (const [piece, { draw, box, width }] of Object.entries(PIECES)) {
    const side = draft ? WORLD * 2 : WORLD * 4;
    const file = join(out, `${piece}-${family}.png`);
    writeFileSync(file, png(draw(new Forge(draft ? 4 : 8), look).export(side), side));
    console.log(`gravado: art/_render/placas/${piece}-${family}.png`);
    const [x0, y0, x1, y1] = box.map((v) => (v + MARGIN) / WORLD) as [number, number, number, number];
    jobs.push({ png: file, webp: join(game, `${piece}-${family}.webp`), crop: [x0, y0, x1, y1] as const, side: width });
  }
}

if (!draft) await saveWebps(jobs);
