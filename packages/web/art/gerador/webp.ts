/// <reference types="node" />
/// <reference lib="dom" />
/** O WebP do jogo a partir do PNG grande: `side` × `side`, qualidade 0,85, com transparência. */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

export async function saveWebps(jobs: readonly { png: string; webp: string }[], side = 384): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const { png, webp } of jobs) {
    const encoded = await page.evaluate(
      async ({ src, side }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = side;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, side, side);
        return canvas.toDataURL('image/webp', 0.85).split(',')[1]!;
      },
      { src: `data:image/png;base64,${readFileSync(png).toString('base64')}`, side },
    );
    const bytes = Buffer.from(encoded, 'base64');
    mkdirSync(dirname(webp), { recursive: true });
    writeFileSync(webp, bytes);
    console.log(`gravado: ${basename(dirname(webp))}/${basename(webp)} (${Math.round(bytes.length / 1024)} KB)`);
  }
  await browser.close();
}
