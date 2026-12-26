/// <reference types="node" />
/// <reference lib="dom" />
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
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Forge, png, WORLD } from './insignias/forja.ts';
import { forge, RANKS, type Rank } from './insignias/patentes.ts';

const args = process.argv.slice(2);
const draft = args.includes('--rascunho');
const asked = args.filter((a): a is Rank => a in RANKS);
const ranks = asked.length ? asked : (Object.keys(RANKS) as Rank[]);
const out = join(import.meta.dirname, '..', '_render', 'insignias');
const game = join(import.meta.dirname, '..', '..', 'src', 'assets', 'patentes');
mkdirSync(out, { recursive: true });
mkdirSync(game, { recursive: true });

for (const rank of ranks) {
  const side = draft ? WORLD * 2 : WORLD * 4;
  writeFileSync(join(out, `${rank}.png`), png(forge(new Forge(draft ? 4 : 8), rank).export(side), side));
  console.log(`gravado: art/_render/insignias/${rank}.png`);
}

if (!draft) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const rank of ranks) {
    const webp = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 384;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, 384, 384);
      return canvas.toDataURL('image/webp', 0.85).split(',')[1]!;
    }, `data:image/png;base64,${readFileSync(join(out, `${rank}.png`)).toString('base64')}`);
    const bytes = Buffer.from(webp, 'base64');
    writeFileSync(join(game, `${rank}.webp`), bytes);
    console.log(`gravado: src/assets/patentes/${rank}.webp (${Math.round(bytes.length / 1024)} KB)`);
  }
  await browser.close();
}
