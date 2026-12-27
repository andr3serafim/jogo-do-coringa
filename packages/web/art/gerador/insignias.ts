/// <reference types="node" />
/**
 * As insígnias das patentes (progressão, spec §3.5). Roda no Node puro, fora do `pnpm check`:
 *
 *   node art/gerador/insignias.ts                 # as oito: o PNG de 1200 px em art/_render/insignias/ e o WebP do jogo
 *   node art/gerador/insignias.ts dama rei        # só estas
 *   node art/gerador/insignias.ts --rascunho dama # metade da resolução e só o PNG, para ver depressa
 *
 * O WebP (384 × 384, qualidade 0,85, com transparência) vai para `src/assets/patentes/`. O desenho passa 12,5% para fora do quadrado do
 * retrato em cada lado, e a foto cobre o círculo do meio (raio de 29,6% do lado do retrato).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Forge, png, WORLD } from './insignias/forja.ts';
import { forge, RANKS, type Rank } from './insignias/patentes.ts';
import { saveWebps } from './webp.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Rank => a in RANKS);
const ranks = asked.length ? asked : (Object.keys(RANKS) as Rank[]);
const out = join(import.meta.dirname, '..', '_render', 'insignias');
const game = join(import.meta.dirname, '..', '..', 'src', 'assets', 'patentes');
mkdirSync(out, { recursive: true });

for (const rank of ranks) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `${rank}.png`), png(forge(new Forge(draft ? 4 : 8), rank).export(side), side));
  console.log(`gravado: art/_render/insignias/${rank}.png`);
}

if (!draft) await saveWebps(ranks.map((rank) => ({ png: join(out, `${rank}.png`), webp: join(game, `${rank}.webp`) })));
