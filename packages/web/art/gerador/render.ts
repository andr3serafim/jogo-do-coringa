/// <reference types="node" />
/// <reference lib="dom" />
/**
 * Exporta as cartas a partir do SVG, no Chromium do Playwright (já é dependência da web): sem rsvg nem ImageMagick. Fora do `pnpm check`.
 *
 *   node art/gerador/render.ts bestiario/02-morcego bestiario/10-dragao   # cartas
 *   node art/gerador/render.ts bestiario                                  # um deck inteiro
 *   node art/gerador/render.ts --folha bestiario                          # só a folha de contato
 *
 * Para cada carta: o WebP do jogo (416 × 582, qualidade 0,82) em `src/looks/<deck>/` e o PNG grande (1248 × 1746) em `art/_render/<deck>/`
 * (fora do git). O Coringa Egípcio grava também o retrato do placar (`src/looks/egipcio/retrato-anubis.webp`, 256 × 256), recortado da
 * cabeça do busto (`PORTRAIT`). No fim, a folha de contato de cada deck tocado (`art/_render/folha-<deck>.png`): cada carta montada como o `ArtFace` a
 * monta (Cinzel 900, cor de metal, contorno, aura da faixa) na mão, no campo, na mini, a 44 px e ampliada.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ART_META } from '../../src/looks/catalog.ts';
import { AURA, type ArtKey, type PackId, type Tier } from '../../src/model/looks.ts';

const WEB = join(import.meta.dirname, '..', '..');
const ART = join(WEB, 'art');
const OUT = join(ART, '_render');
const LOOKS = join(WEB, 'src', 'looks');
const DECKS = ['bestial', 'bestiario', 'celeste', 'celestial', 'egipcio', 'egito', 'humano', 'real'] as const;

const args = process.argv.slice(2);
const sheetOnly = args.includes('--folha');
const targets = args.filter((a) => !a.startsWith('--'));

/** As cartas pedidas, como `deck/arquivo`. */
function resolve(list: readonly string[]): string[] {
  const out: string[] = [];
  for (const item of list) {
    if ((DECKS as readonly string[]).includes(item)) {
      for (const file of readdirSync(join(ART, item)).filter((x) => x.endsWith('.svg')).sort()) out.push(`${item}/${file.slice(0, -4)}`);
    } else out.push(item.replace(/\.svg$/, ''));
  }
  return out;
}

const cards = resolve(targets);
if (!cards.length) {
  console.error('Diga que cartas exportar (ex.: bestiario/02-morcego, ou bestiario).');
  process.exit(1);
}

/** A chave do catálogo a partir do nome do arquivo (`02-morcego` → `02`, `k-mascara` → `K`, `coringa-anubis` → `WILD`). */
function keyOf(file: string): ArtKey {
  const head = file.split('-')[0]!;
  if (head === 'coringa') return 'WILD';
  return (/^\d+$/.test(head) ? head : head.toUpperCase()) as ArtKey;
}

/** O recorte quadrado do retrato, em unidades da carta (viewBox 300 × 420): a cabeça do Anúbis, sem a moldura nem o escaravelho. */
const PORTRAIT: Record<string, { out: string; x: number; y: number; size: number }> = {
  'egipcio/coringa-anubis': { out: 'retrato-anubis.webp', x: 62, y: 44, size: 160 },
  'real/coringa-bufao-real': { out: 'retrato-bufao-real.webp', x: 48, y: 52, size: 204 },
  'bestial/coringa-bode': { out: 'retrato-bode.webp', x: 26, y: 74, size: 248 },
  'celeste/coringa-lua': { out: 'retrato-lua.webp', x: 36, y: 42, size: 250 },
};

const tierOf = (key: ArtKey): Tier => (/^\d+$/.test(key) ? (Math.min(5, Math.floor(Number(key) / 2)) as Tier) : 3);

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });

if (!sheetOnly) {
  for (const card of cards) {
    const [deck, file] = card.split('/') as [string, string];
    const svg = readFileSync(join(ART, deck, `${file}.svg`), 'utf8');
    const crop = PORTRAIT[card];
    const out = await page.evaluate(async ([text, crop]) => {
      const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
      const img = new Image();
      img.src = url;
      await img.decode();
      const draw = (w: number, h: number, type: string, q?: number): string => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        return canvas.toDataURL(type, q);
      };
      const result = { webp: draw(416, 582, 'image/webp', 0.82), png: draw(1248, 1746, 'image/png'), portrait: '' };
      if (crop) {
        // O recorte sai da carta grande, não do SVG no tamanho natural, para não perder nitidez.
        const big = document.createElement('canvas');
        big.width = 1248;
        big.height = 1746;
        big.getContext('2d')!.drawImage(img, 0, 0, 1248, 1746);
        const k = 1248 / 300;
        const square = document.createElement('canvas');
        square.width = 256;
        square.height = 256;
        const ctx = square.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(big, crop.x * k, crop.y * k, crop.size * k, crop.size * k, 0, 0, 256, 256);
        result.portrait = square.toDataURL('image/webp', 0.85);
      }
      URL.revokeObjectURL(url);
      return result;
    }, [svg, crop] as const);
    mkdirSync(join(OUT, deck), { recursive: true });
    writeFileSync(join(LOOKS, deck, `${file}.webp`), Buffer.from(out.webp.split(',')[1]!, 'base64'));
    writeFileSync(join(OUT, deck, `${file}.png`), Buffer.from(out.png.split(',')[1]!, 'base64'));
    if (crop && out.portrait) {
      writeFileSync(join(LOOKS, deck, crop.out), Buffer.from(out.portrait.split(',')[1]!, 'base64'));
      console.log(`retrato: src/looks/${deck}/${crop.out}`);
    }
    console.log(`exportado: ${card}`);
  }
}

// A folha de contato, por deck tocado.
const FONT = pathToFileURL(join(WEB, 'node_modules', '@fontsource', 'cinzel', 'files', 'cinzel-latin-900-normal.woff2')).href;
const SPADE =
  'M12 2s-8 6.2-8 11.2C4 16 6 18 8.5 18c1.4 0 2.6-.6 3.1-1.4-.3 2-1.2 3.6-2.6 4.9h6c-1.4-1.3-2.3-2.9-2.6-4.9.5.8 1.7 1.4 3.1 1.4C18 18 20 16 20 13.2 20 8.2 12 2 12 2z';
const HEART =
  'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.1 5.4 3.1 1.8-2 3.3-3.1 5.4-3.1 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z';
const rgba = (hex: string, a: number): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
/** Lugar do valor e do naipe por tamanho, como em `ArtFace.ART_SIZE`. */
const PLACE = {
  field: { v: [6, 1, 0.4], s: 'right:5%;bottom:5%', ss: 0.34 },
  mini: { v: [8, 0, 0.4], s: 'right:6%;bottom:6%', ss: 0.34 },
  hand: { v: [7, 3, 0.31], s: 'right:7%;top:8%', ss: 0.21 },
} as const;

function face(src: string, key: ArtKey, metal: string, size: keyof typeof PLACE, w: number, suit: string): string {
  const h = Math.round(w / 0.72);
  const p = PLACE[size];
  const aura = AURA[tierOf(key)];
  const value = key === 'WILD' ? '' : String(Number(key) || key);
  const mark = value
    ? `<span class="v" style="left:${p.v[0]}%;top:${p.v[1]}%;font-size:${w * p.v[2]}px;color:${metal}">${value}</span><svg class="s" viewBox="0 0 24 24" style="${p.s};width:${w * p.ss}px;height:${w * p.ss}px;color:${metal}"><path d="${suit}"/></svg>`
    : '';
  return `<div class="c" style="width:${w}px;height:${h}px;${aura ? `box-shadow:0 0 ${aura.blur}px ${aura.spread}px ${rgba(metal, aura.alpha)}` : ''}"><img src="${src}"><span class="ring" style="border-color:${metal}"></span>${mark}</div>`;
}

const touched = [...new Set(cards.map((c) => c.split('/')[0]!))];
for (const deck of touched) {
  const list = resolve([deck]);
  const rows = list.map((card) => {
    const file = card.split('/')[1]!;
    const key = keyOf(file);
    const metal = ART_META[deck as PackId]?.[key]?.metal ?? '#ffffff';
    const webp = pathToFileURL(join(LOOKS, deck, `${file}.webp`)).href;
    return { key, metal, webp, file };
  });
  const cell = (fn: (r: (typeof rows)[number], i: number) => string): string => rows.map(fn).join('');
  const body = `
<h3>${deck}: mão (81 px)</h3><div class="row">${cell((r, i) => face(r.webp, r.key, r.metal, 'hand', 81, i % 2 ? HEART : SPADE))}</div>
<h3>campo (48 px), mini (34 px), 44 px sem marca</h3><div class="row">${cell((r, i) => face(r.webp, r.key, r.metal, 'field', 48, i % 2 ? HEART : SPADE))}</div>
<div class="row">${cell((r, i) => face(r.webp, r.key, r.metal, 'mini', 34, i % 2 ? SPADE : HEART))}</div>
<div class="row">${cell((r) => `<img class="bare" src="${r.webp}" width="44">`)}</div>`;
  const html = `<!doctype html><html><head><style>
@font-face{font-family:Cinzel;font-weight:900;src:url(${FONT})}
body{margin:0;padding:16px;background:#2a2320;font-family:sans-serif;color:#ddd}
.row{display:flex;gap:14px;align-items:flex-end;margin-bottom:14px;flex-wrap:wrap}
.c{position:relative;border-radius:6px;flex:none}
.c img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.ring{position:absolute;inset:0;border:1.5px solid;border-radius:inherit}
.v{position:absolute;font-family:Cinzel;font-weight:900;line-height:1;text-shadow:-1px 0 0 rgb(23 18 15/.9),1px 0 0 rgb(23 18 15/.9),0 -1px 0 rgb(23 18 15/.9),0 1px 0 rgb(23 18 15/.9),0 0 4px rgb(23 18 15/.75)}
.s{position:absolute;fill:currentColor}.s path{stroke:#17120f;stroke-width:2.5px;stroke-linejoin:round;paint-order:stroke}
.bare{border-radius:3px}
h3{margin:4px 0;font-size:12px;font-weight:normal}
</style></head><body>${body}</body></html>`;
  const htmlPath = join(OUT, `folha-${deck}.html`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(htmlPath, html);
  await page.setViewportSize({ width: 1000, height: 400 });
  await page.goto(pathToFileURL(htmlPath).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, `folha-${deck}.png`), fullPage: true });
  console.log(`folha: art/_render/folha-${deck}.png`);
}

await browser.close();
