/// <reference types="node" />
/**
 * Renderiza a cinemática do Juízo Final (spec 2026-12-09 §6.3, §7): `pnpm --filter @coringa/web cinematica`.
 *
 * Sobe o Vite da web, abre a página do ateliê (`art/juizo-final/index.html`) no Chromium do Playwright e fotografa a cena quadro a
 * quadro (ela é uma função pura do tempo: nada é gravado em tempo real). Depois, para cada corte:
 * 1. monta um MP4 provisório em `art/juizo-final/saida/` com o `ffmpeg` (que só existe na máquina de quem renderiza);
 * 2. mede os quadros DESSE MP4 (o que vai ser entregue, já com a compressão), em 48 × 48, e passa pelo portão de flash;
 * 3. grava o relatório em `art/juizo-final/relatorio-flash.md`;
 * 4. só se os dois cortes passam, move os MP4 para `src/assets/juizo-final/` e grava os quadros parados em WebP.
 *
 * Opções: `--quadro <n>` (ou uma lista, `--quadro 48,60,72`) fotografa só esses quadros dos dois cortes
 * (`saida/quadro-<n>-<corte>.png`) e para; `--crf <n>` muda a
 * compressão (padrão 26); `--corte 16x9|9x16` faz um corte só (sem mover nada para `src/assets`).
 *
 * O Chromium desenha pelo SwiftShader (WebGL na CPU): mais lento, mas os mesmos bytes em qualquer máquina.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { checkFlashes, CURTAIN, type GateReport } from '../art/juizo-final/flash-gate.ts';
import { frameLuma, LUMA_SIZE } from '../art/juizo-final/luma.ts';
import {
  CUTS,
  FINAL_JUDGMENT,
  FINAL_JUDGMENT_FPS,
  FINAL_JUDGMENT_FRAMES,
  FINAL_JUDGMENT_MAX_POSTER_BYTES,
  FINAL_JUDGMENT_MAX_VIDEO_BYTES,
  FINAL_JUDGMENT_POSTER_FRAME,
  type Cut,
} from '../src/model/final-judgment.ts';
import { RARE_SCENE_MS, SCENE_INVERT_HOLD_MS } from '../src/model/timeline.ts';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(WEB, 'art', 'juizo-final');
const OUT = join(ART, 'saida');
const ASSETS = join(WEB, 'src', 'assets', 'juizo-final');

// `pnpm … cinematica -- --quadro 20` repassa o `--`.
const argv = process.argv.slice(2);
if (argv[0] === '--') argv.shift();
const { values } = parseArgs({
  args: argv,
  options: {
    quadro: { type: 'string' },
    crf: { type: 'string', default: '26' },
    corte: { type: 'string' },
  },
});
const cuts = (values.corte ? [values.corte] : Object.keys(CUTS)) as Cut[];
for (const cut of cuts) if (!(cut in CUTS)) throw new Error(`corte desconhecido: ${cut}`);
const crf = Number(values.crf);

/** Roda um programa e devolve a saída padrão inteira; falha com a saída de erro se o código não for 0. */
function run(command: string, args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new Error(`${command} saiu com ${code}:\n${Buffer.concat(err).toString().slice(-2000)}`));
    });
  });
}

const pad = (n: number) => String(n).padStart(4, '0');
const kb = (bytes: number) => `${(bytes / 1000).toFixed(0)} KB`;

async function photograph(cut: Cut, frames: number[], fileOf: (frame: number) => string) {
  const page = await browser.newPage({ viewport: { width: CUTS[cut].w, height: CUTS[cut].h } });
  page.on('pageerror', (error) => console.error(`[${cut}] ${error.message}`));
  await page.goto(`${base}art/juizo-final/index.html?corte=${cut}`);
  await page.waitForFunction(() => window.cinematica !== undefined, undefined, { timeout: 120_000 });
  for (const frame of frames) {
    const data = await page.evaluate((i) => {
      const api = window.cinematica!;
      api.render(i);
      return api.png();
    }, frame);
    writeFileSync(fileOf(frame), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    if (frames.length > 1 && frame % 24 === 0) console.log(`[${cut}] quadro ${frame}/${FINAL_JUDGMENT_FRAMES - 1}`);
  }
  await page.close();
}

/** Mede o MP4 provisório quadro a quadro e passa pelo portão, com a inversão e as trocas da cortina no relógio do vídeo. */
async function gate(mp4: string): Promise<GateReport> {
  const raw = await run('ffmpeg', ['-v', 'error', '-i', mp4, '-vf', `scale=${LUMA_SIZE}:${LUMA_SIZE},format=rgb24`, '-f', 'rawvideo', '-']);
  const size = LUMA_SIZE * LUMA_SIZE * 3;
  if (raw.length !== size * FINAL_JUDGMENT_FRAMES) {
    throw new Error(`${mp4}: ${raw.length / size} quadros; esperava ${FINAL_JUDGMENT_FRAMES}`);
  }
  const frames = Array.from({ length: FINAL_JUDGMENT_FRAMES }, (_, i) => frameLuma(raw.subarray(i * size, (i + 1) * size)));
  const { videoAt, hitAt, videoEnd } = FINAL_JUDGMENT;
  return checkFlashes({
    fps: FINAL_JUDGMENT_FPS,
    frames,
    inversion: { atMs: hitAt - videoAt, holdMs: SCENE_INVERT_HOLD_MS },
    outsideSwitchesMs: [-videoAt, videoEnd - videoAt, RARE_SCENE_MS.EXODIA - videoAt],
    curtain: CURTAIN,
  });
}

function reportOf(results: Array<{ cut: Cut; report: GateReport; bytes: number }>): string {
  const lines = [
    '# Portão de flash do Juízo Final',
    '',
    `Gerado por \`pnpm --filter @coringa/web cinematica\` (CRF ${crf}), medindo os quadros do MP4 entregue (spec 2026-12-09 §7).`,
    '',
  ];
  for (const { cut, report, bytes } of results) {
    lines.push(`## ${cut}`, '', `- Resultado: ${report.ok ? 'aprovado' : 'REPROVADO'}`, `- Tamanho: ${kb(bytes)}`);
    lines.push(`- Trocas da tela toda (ms desde o começo do vídeo): ${report.transitionsMs.map(Math.round).join(', ') || 'nenhuma'}`);
    for (const problem of report.problems) lines.push(`- Problema: ${problem}`);
    lines.push('');
  }
  return lines.join('\n');
}

const server = await createServer({ root: WEB, logLevel: 'warn', server: { port: 5190, strictPort: false } });
await server.listen();
const base = server.resolvedUrls?.local[0];
if (!base) throw new Error('o Vite não disse em que endereço subiu');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

try {
  mkdirSync(OUT, { recursive: true });
  if (values.quadro !== undefined) {
    const frames = values.quadro.split(',').map(Number);
    for (const cut of cuts) await photograph(cut, frames, (frame) => join(OUT, `quadro-${frame}-${cut}.png`));
    console.log(`quadros ${frames.join(', ')} gravados em ${OUT}`);
  } else {
    const results: Array<{ cut: Cut; report: GateReport; bytes: number }> = [];
    for (const cut of cuts) {
      const dir = join(OUT, cut);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      const all = Array.from({ length: FINAL_JUDGMENT_FRAMES }, (_, i) => i);
      await photograph(cut, all, (frame) => join(dir, `${pad(frame)}.png`));
      const mp4 = join(OUT, `${cut}.mp4`);
      await run('ffmpeg', [
        '-v', 'error', '-y', '-framerate', String(FINAL_JUDGMENT_FPS), '-i', join(dir, '%04d.png'),
        // O nível 4.0 é o que a cena pergunta ao navegador (`FINAL_JUDGMENT_CODEC`): o x264 limita as referências para caber nele.
        '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', String(crf), '-level:v', '4.0',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4,
      ]);
      results.push({ cut, report: await gate(mp4), bytes: statSync(mp4).size });
    }
    writeFileSync(join(ART, 'relatorio-flash.md'), reportOf(results));
    let failed = false;
    for (const { cut, report, bytes } of results) {
      console.log(`[${cut}] ${report.ok ? 'aprovado' : 'REPROVADO'}, ${kb(bytes)}`);
      for (const problem of report.problems) console.log(`  - ${problem}`);
      if (!report.ok || bytes > FINAL_JUDGMENT_MAX_VIDEO_BYTES) failed = true;
    }
    if (failed) {
      console.error('o portão ou o peso reprovou: nada foi para src/assets');
      process.exitCode = 1;
    } else if (values.corte !== undefined) {
      console.log('um corte só: nada foi para src/assets');
    } else {
      mkdirSync(ASSETS, { recursive: true });
      for (const { cut } of results) {
        renameSync(join(OUT, `${cut}.mp4`), join(ASSETS, `juizo-final-${cut}.mp4`));
        const poster = join(ASSETS, `juizo-final-${cut}.webp`);
        await run('ffmpeg', ['-v', 'error', '-y', '-i', join(OUT, cut, `${pad(FINAL_JUDGMENT_POSTER_FRAME)}.png`), '-c:v', 'libwebp', '-quality', '80', poster]);
        const posterBytes = statSync(poster).size;
        console.log(`[${cut}] quadro parado: ${kb(posterBytes)}`);
        if (posterBytes > FINAL_JUDGMENT_MAX_POSTER_BYTES) process.exitCode = 1;
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
