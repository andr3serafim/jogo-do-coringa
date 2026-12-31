/// <reference types="node" />
/// <reference lib="dom" />
/**
 * O WebP do jogo a partir do PNG grande: `side` × `side`, qualidade 0,85, com transparência. `zoom` recorta o meio: 1,4 tira a sobra em volta. Com
 * `crop` (`x0, y0, x1, y1`, de 0 a 1), só aquele pedaço, com `side` de largura e a altura na proporção dele.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

export interface WebpJob {
  png: string;
  webp: string;
  zoom?: number;
  crop?: readonly [number, number, number, number];
  side?: number;
}

export async function saveWebps(jobs: readonly WebpJob[], common = 384): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const { png, webp, zoom = 1, side = common, crop } of jobs) {
    const edge = (1 - 1 / zoom) / 2;
    const encoded = await page.evaluate(
      async ({ src, side, box: [x0, y0, x1, y1] }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = side;
        canvas.height = Math.round((side * (y1 - y0)) / (x1 - x0));
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, x0 * img.width, y0 * img.height, (x1 - x0) * img.width, (y1 - y0) * img.height, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.85).split(',')[1]!;
      },
      { src: `data:image/png;base64,${readFileSync(png).toString('base64')}`, side, box: crop ?? ([edge, edge, 1 - edge, 1 - edge] as const) },
    );
    const bytes = Buffer.from(encoded, 'base64');
    mkdirSync(dirname(webp), { recursive: true });
    writeFileSync(webp, bytes);
    console.log(`gravado: ${basename(dirname(webp))}/${basename(webp)} (${Math.round(bytes.length / 1024)} KB)`);
  }
  await browser.close();
}
