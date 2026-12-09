// Converte as amostras escolhidas: recorta do ataque (5% do pico, menos 5 ms), corta no comprimento, fade de entrada de 3 ms e de saída,
// normaliza o pico a −1 dBFS e grava WAV 16 bits mono 44,1 kHz. Uso (em packages/web): node scripts/sons/converter-amostras.ts <pasta dos zips extraídos> src/sound/samples
import { execFileSync } from 'node:child_process';
const [src, out] = process.argv.slice(2);
if (src === undefined || out === undefined) throw new Error('uso: converter-amostras.ts <origem> <destino>');
const sr = 44100;
// [banco, pacote/arquivo, deslocamento extra (s), comprimento (s), fade de saída (s)]
const PICKS: ReadonlyArray<readonly [bank: string, file: string, extra: number, length: number, fade: number]> = [
  ['voo', 'casino-audio/Audio/card-slide-1.ogg', 0, 0.34, 0.08],
  ['voo', 'casino-audio/Audio/card-slide-2.ogg', 0, 0.4, 0.1],
  ['voo', 'casino-audio/Audio/card-slide-3.ogg', 0, 0.4, 0.1],
  ['voo', 'casino-audio/Audio/card-slide-5.ogg', 0, 0.4, 0.1],
  ['assenta', 'casino-audio/Audio/card-shove-1.ogg', 0, 0.35, 0.1],
  ['assenta', 'casino-audio/Audio/card-shove-2.ogg', 0, 0.35, 0.1],
  ['assenta', 'casino-audio/Audio/card-shove-3.ogg', 0, 0.35, 0.1],
  ['assenta', 'casino-audio/Audio/card-shove-4.ogg', 0, 0.35, 0.1],
  ['assenta', 'casino-audio/Audio/card-place-1.ogg', 0, 0.35, 0.1],
  ['leque', 'casino-audio/Audio/card-slide-4.ogg', 0, 0.2, 0.06],
  ['leque', 'casino-audio/Audio/card-slide-6.ogg', 0, 0.2, 0.06],
  ['leque', 'casino-audio/Audio/card-slide-8.ogg', 0, 0.2, 0.06],
  ['vira', 'rpg-audio/Audio/bookFlip2.ogg', 0, 0.3, 0.08],
  ['vira', 'rpg-audio/Audio/bookFlip3.ogg', 0, 0.2, 0.05],
  ['embaralha', 'casino-audio/Audio/card-shuffle.ogg', 0, 0.6, 0.15],
  ['embaralha', 'casino-audio/Audio/card-shuffle.ogg', 1.2, 0.6, 0.15],
  ['racha', 'impact-sounds/Audio/impactPlank_medium_000.ogg', 0, 0.35, 0.1],
  ['racha', 'impact-sounds/Audio/impactPlank_medium_002.ogg', 0, 0.35, 0.1],
  ['racha', 'impact-sounds/Audio/impactPlank_medium_004.ogg', 0, 0.35, 0.1],
  ['pano', 'rpg-audio/Audio/cloth1.ogg', 0, 0.35, 0.1],
  ['pano', 'rpg-audio/Audio/cloth2.ogg', 0, 0.3, 0.08],
  ['pano', 'rpg-audio/Audio/cloth4.ogg', 0, 0.3, 0.08],
  ['pano', 'rpg-audio/Audio/clothBelt2.ogg', 0, 0.35, 0.1],
  ['baque-leve', 'impact-sounds/Audio/impactSoft_medium_001.ogg', 0, 0.18, 0.05],
  ['baque-leve', 'impact-sounds/Audio/impactSoft_medium_002.ogg', 0, 0.14, 0.04],
  ['baque-leve', 'impact-sounds/Audio/impactSoft_medium_004.ogg', 0, 0.14, 0.04],
  ['baque-medio', 'impact-sounds/Audio/impactPunch_medium_000.ogg', 0, 0.28, 0.08],
  ['baque-medio', 'impact-sounds/Audio/impactPunch_medium_001.ogg', 0, 0.26, 0.08],
  ['baque-medio', 'impact-sounds/Audio/impactPunch_medium_003.ogg', 0, 0.29, 0.08],
  ['baque-forte', 'impact-sounds/Audio/impactPunch_heavy_001.ogg', 0, 0.41, 0.1],
  ['baque-forte', 'impact-sounds/Audio/impactPunch_heavy_002.ogg', 0, 0.36, 0.1],
  ['baque-forte', 'impact-sounds/Audio/impactPunch_heavy_003.ogg', 0, 0.36, 0.1],
  ['toque', 'impact-sounds/Audio/impactWood_light_000.ogg', 0, 0.12, 0.04],
  ['toque', 'impact-sounds/Audio/impactWood_light_001.ogg', 0, 0.12, 0.04],
  ['toque', 'impact-sounds/Audio/impactWood_light_002.ogg', 0, 0.12, 0.04],
  ['toque', 'impact-sounds/Audio/impactWood_light_003.ogg', 0, 0.12, 0.04],
  ['roca', 'casino-audio/Audio/card-slide-2.ogg', 0, 0.09, 0.04],
  ['roca', 'casino-audio/Audio/card-slide-3.ogg', 0, 0.09, 0.04],
  ['roca', 'casino-audio/Audio/card-slide-5.ogg', 0, 0.09, 0.04],
];
const decode = (file: string): Float32Array => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
};
const count: Record<string, number> = {};
const rows: string[] = [];
for (const [bank, rel, extra, length, fade] of PICKS) {
  const x = decode(`${src}/${rel}`);
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const onset = Math.max(0, x.findIndex((v) => Math.abs(v) > peak * 0.05) / sr - 0.005) + extra;
  const n = (count[bank] = (count[bank] ?? 0) + 1);
  const name = `${bank}-${String(n).padStart(2, '0')}.wav`;
  // Pico do trecho recortado, para normalizar a −1 dBFS.
  const seg = x.subarray(Math.round(onset * sr), Math.round((onset + length) * sr));
  let segPeak = 0;
  for (const v of seg) segPeak = Math.max(segPeak, Math.abs(v));
  const gainDb = -1 - 20 * Math.log10(segPeak);
  const af = `afade=t=in:d=0.003,afade=t=out:st=${(length - fade).toFixed(3)}:d=${fade},volume=${gainDb.toFixed(2)}dB`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', onset.toFixed(4), '-t', String(length), '-i', `${src}/${rel}`, '-af', af, '-ac', '1', '-ar', String(sr), '-c:a', 'pcm_s16le', '-map_metadata', '-1', '-fflags', '+bitexact', `${out}/${name}`]);
  rows.push(`| \`${name}\` | ${rel.split('/')[0]} | \`${rel.split('/').pop()}\` | ${onset.toFixed(3)} s | ${length} s |`);
}
console.log(rows.join('\n'));
