// Os arquivos versionados da cinemática do Juízo Final (spec 2026-12-09 §6.3): os 2 MP4 e os 2 quadros parados em WebP, que a CI
// usa sem o `ffmpeg`. Confere a duração (pela caixa `mvhd` do MP4), o perfil e o nível do H.264 (pela `avcC`) e os tetos de peso.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CUTS,
  FINAL_JUDGMENT_CODEC,
  FINAL_JUDGMENT_FPS,
  FINAL_JUDGMENT_MAX_POSTER_BYTES,
  FINAL_JUDGMENT_MAX_VIDEO_BYTES,
  FINAL_JUDGMENT_VIDEO_MS,
  type Cut,
} from '../../src/model/final-judgment.ts';

const asset = (name: string) => fileURLToPath(new URL(`../../src/assets/juizo-final/${name}`, import.meta.url));

/** Acha a caixa `type` entre `from` e `to` (sem descer nas filhas) e devolve onde o conteúdo dela começa e acaba. */
function findBox(bytes: Buffer, type: string, from: number, to: number): { start: number; end: number } {
  let at = from;
  while (at + 8 <= to) {
    let size = bytes.readUInt32BE(at);
    let header = 8;
    if (size === 1) {
      size = Number(bytes.readBigUInt64BE(at + 8));
      header = 16;
    } else if (size === 0) {
      size = to - at;
    }
    if (bytes.toString('latin1', at + 4, at + 8) === type) return { start: at + header, end: at + size };
    at += size;
  }
  throw new Error(`caixa ${type} não encontrada`);
}

/** A duração do MP4 em ms, pela caixa `mvhd` (versão 0 ou 1) dentro da `moov`. */
function durationMs(bytes: Buffer): number {
  const moov = findBox(bytes, 'moov', 0, bytes.length);
  const { start } = findBox(bytes, 'mvhd', moov.start, moov.end);
  const version = bytes.readUInt8(start);
  const timescale = version === 1 ? bytes.readUInt32BE(start + 20) : bytes.readUInt32BE(start + 12);
  const duration = version === 1 ? Number(bytes.readBigUInt64BE(start + 24)) : bytes.readUInt32BE(start + 16);
  return (duration / timescale) * 1000;
}

/** O perfil e o nível do H.264, pela caixa `avcC` (dentro da `moov`): os bytes 1 e 3 do conteúdo dela. */
function h264Of(bytes: Buffer): { profile: number; level: number } {
  const moov = findBox(bytes, 'moov', 0, bytes.length);
  const at = bytes.indexOf('avcC', moov.start, 'latin1');
  if (at < 0 || at >= moov.end) throw new Error('caixa avcC não encontrada');
  return { profile: bytes.readUInt8(at + 5), level: bytes.readUInt8(at + 7) };
}

describe.each(Object.keys(CUTS) as Cut[])('a cinemática do Juízo Final, corte %s', (cut) => {
  const mp4 = asset(`juizo-final-${cut}.mp4`);
  const webp = asset(`juizo-final-${cut}.webp`);

  it('cada MP4 dura o vídeo', () => {
    expect(existsSync(mp4), mp4).toBe(true);
    expect(Math.abs(durationMs(readFileSync(mp4)) - FINAL_JUDGMENT_VIDEO_MS)).toBeLessThanOrEqual(1000 / FINAL_JUDGMENT_FPS);
  });

  it('cada MP4 tem o perfil e o nível que a cena pergunta ao navegador', () => {
    expect(existsSync(mp4), mp4).toBe(true);
    // `avc1.PPCCLL`: o perfil (PP) e o nível (LL) em hexadecimal. Um nível acima do perguntado faria o navegador dizer que toca e falhar.
    const profile = parseInt(FINAL_JUDGMENT_CODEC.slice(5, 7), 16);
    const level = parseInt(FINAL_JUDGMENT_CODEC.slice(9, 11), 16);
    const h264 = h264Of(readFileSync(mp4));
    expect(h264.profile).toBe(profile);
    expect(h264.level).toBeLessThanOrEqual(level);
  });

  it('cada MP4 pesa até 1.200.000 bytes', () => {
    expect(existsSync(mp4), mp4).toBe(true);
    expect(statSync(mp4).size).toBeLessThanOrEqual(FINAL_JUDGMENT_MAX_VIDEO_BYTES);
  });

  it('cada WebP existe e pesa até 120.000 bytes', () => {
    expect(existsSync(webp), webp).toBe(true);
    expect(statSync(webp).size).toBeLessThanOrEqual(FINAL_JUDGMENT_MAX_POSTER_BYTES);
  });
});
