// O portão de fotossensibilidade da cinemática (spec 2026-12-09 §7): sequências sintéticas a 24 quadros por segundo.
import { describe, expect, it } from 'vitest';
import { checkFlashes, CURTAIN, type FrameLuma, type GateInput } from '../../art/juizo-final/flash-gate.ts';

const FPS = 24;
const msAt = (frame: number) => (frame * 1000) / FPS;

/** Um quadro com a tela toda em `whole` e as 9 células iguais, salvo as que `cells` trocar. */
function luma(whole: number, cells: Record<number, number> = {}): FrameLuma {
  return { whole, cells: Array.from({ length: 9 }, (_, i) => cells[i] ?? whole) };
}

/** O quadro como a tela mostra e o negativo dele (o `invert(1)` do palco). */
function frame(whole: number, cells: Record<number, number> = {}) {
  const inverted: Record<number, number> = {};
  for (const [i, v] of Object.entries(cells)) inverted[Number(i)] = 1 - v;
  return { plain: luma(whole, cells), inverted: luma(1 - whole, inverted) };
}

/** Sem `curtain`, o vídeo fica sem bordas: os testes que isolam outra regra não dependem de como ele abre e fecha. */
function input(frames: GateInput['frames'], extra: Partial<GateInput> = {}): GateInput {
  return { fps: FPS, frames, inversion: null, outsideSwitchesMs: [], curtain: null, ...extra };
}

/** Vai e volta entre `lo` e `hi` em rampas de `step` quadros (sem salto), por `count` quadros. */
function zigzag(lo: number, hi: number, step: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const phase = (i % (2 * step)) / step;
    return phase <= 1 ? lo + (hi - lo) * phase : hi - (hi - lo) * (phase - 1);
  });
}

describe('checkFlashes', () => {
  it('escuro parado passa', () => {
    const report = checkFlashes(input(Array.from({ length: 48 }, () => frame(0.05))));
    expect(report.ok).toBe(true);
    expect(report.problems).toEqual([]);
    expect(report.transitionsMs).toEqual([]);
  });

  it('uma subida lenta é uma troca', () => {
    const report = checkFlashes(input(Array.from({ length: 24 }, (_, i) => frame(0.05 + (0.65 * i) / 23))));
    expect(report.ok).toBe(true);
    expect(report.transitionsMs).toHaveLength(1);
  });

  it('pisca-pisca reprova', () => {
    const report = checkFlashes(input(zigzag(0.05, 0.3, 3, 24).map((v) => frame(v))));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/tela: \d+ trocas em 1 s/);
  });

  it('pisca-pisca numa célula só reprova', () => {
    const report = checkFlashes(input(zigzag(0.05, 0.3, 3, 24).map((v) => frame(0.1, { 4: v }))));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/célula 5: \d+ trocas em 1 s/);
    expect(report.problems.join('\n')).not.toMatch(/tela:/);
  });

  it('salto brusco fora da inversão reprova', () => {
    const report = checkFlashes(input(Array.from({ length: 24 }, (_, i) => frame(i < 12 ? 0.05 : 0.5))));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/salto/);
  });

  // A inversão: do quadro 12 (500 ms) até antes de 1.100 ms (quadro 27).
  const inversion = { atMs: msAt(12), holdMs: 600 };

  it('o mesmo salto na borda da inversão passa (é o liga e o desliga, contados à parte)', () => {
    const report = checkFlashes(input(Array.from({ length: 48 }, () => frame(0.7)), { inversion }));
    expect(report.ok).toBe(true);
    expect(report.transitionsMs).toEqual([msAt(12), msAt(12) + 600]);
  });

  it('chama apagada na inversão reprova', () => {
    const report = checkFlashes(input(Array.from({ length: 48 }, () => frame(0.1)), { inversion }));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/chama/);
  });

  it('a chama acesa só no quadro exato da inversão reprova (o vídeo pode estar até 3 quadros atrasado)', () => {
    // Inversão no quadro 30; a chama acende devagar e só passa de 0,25 no próprio quadro 30.
    const at = { atMs: msAt(30), holdMs: 600 };
    const ramp = (from: number) => Array.from({ length: 60 }, (_, i) => frame(Math.min(0.3, 0.06 + 0.02 * Math.max(0, i - from))));
    const frames = ramp(20);
    expect(frames[29]!.plain.whole).toBeLessThan(0.25);
    expect(frames[30]!.plain.whole).toBeGreaterThanOrEqual(0.25);
    const report = checkFlashes(input(frames, { inversion: at }));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/chama/);
    // Acesa desde 3 quadros antes, passa.
    const early = ramp(17);
    expect(early[26]!.plain.whole).toBeLessThan(0.25);
    expect(early[27]!.plain.whole).toBeGreaterThanOrEqual(0.25);
    expect(checkFlashes(input(early, { inversion: at })).ok).toBe(true);
  });

  it('a chama que apaga logo depois da inversão reprova (o timer da inversão pode atrasar)', () => {
    // Inversão do quadro 12 até antes do 27 (500 a 1.100 ms); a chama apaga devagar a partir do quadro 27 e fica abaixo de 0,25
    // no quadro 29, a menos de 125 ms do fim.
    const fading = Array.from({ length: 60 }, (_, i) => frame(Math.max(0.05, 0.3 - 0.02 * Math.max(0, i - 26))));
    expect(fading[28]!.plain.whole).toBeGreaterThanOrEqual(0.25);
    expect(fading[29]!.plain.whole).toBeLessThan(0.25);
    const report = checkFlashes(input(fading, { inversion }));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/chama/);
    // Acesa até 125 ms depois do fim (quadro 29), passa.
    const later = Array.from({ length: 60 }, (_, i) => frame(Math.max(0.05, 0.3 - 0.02 * Math.max(0, i - 28))));
    expect(later[29]!.plain.whole).toBeGreaterThanOrEqual(0.25);
    expect(checkFlashes(input(later, { inversion })).ok).toBe(true);
  });

  it('sem a inversão (a trava pode pulá-la), o vídeo também tem que passar', () => {
    // O salto do vídeo cai bem na borda da inversão: com ela, a borda o esconde; sem ela, ele aparece.
    const frames = Array.from({ length: 48 }, (_, i) => frame(i < 12 ? 0.05 : 0.6));
    const report = checkFlashes(input(frames, { inversion }));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/sem inversão.*salto/);
  });

  it('as trocas de fora contam', () => {
    // Uma subida lenta de 0,3 a 0,5 nos 11 primeiros quadros: 1 troca do vídeo, por volta de 200 ms.
    const frames = Array.from({ length: 48 }, (_, i) => frame(0.3 + 0.02 * Math.min(i, 10)));
    expect(checkFlashes(input(frames, { inversion })).ok).toBe(true);
    // Com uma troca de fora em 300 ms, a janela de 1 s tem 4: a do vídeo, a de fora, o liga e o desliga.
    const report = checkFlashes(input(frames, { inversion, outsideSwitchesMs: [300] }));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/tela: 4 trocas em 1 s/);
  });

  // A cortina cheia (a tinta) está na tela antes do quadro 0 e depois do último: o vídeo abre e fecha contra ela.
  const black = { curtain: CURTAIN };

  it('o vídeo que começa aceso reprova (salto na entrada, da cortina ao quadro 0)', () => {
    const report = checkFlashes(input(Array.from({ length: 48 }, () => frame(0.05, { 4: 0.6 })), black));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/célula 5: salto de [\d.]+ na entrada do vídeo/);
  });

  it('o vídeo que acaba aceso reprova (salto na saída, do último quadro à cortina)', () => {
    const rising = Array.from({ length: 48 }, (_, i) => frame(Math.min(0.6, 0.0065 + 0.02 * i)));
    const report = checkFlashes(input(rising, black));
    expect(report.ok).toBe(false);
    expect(report.problems.join('\n')).toMatch(/tela: salto de [\d.]+ na saída do vídeo/);
  });

  it('o vídeo que abre e fecha no preto passa, e a subida e a descida são trocas', () => {
    // Do preto a 0,4 em 20 quadros, parado, e de volta ao preto em 20 quadros: duas trocas, a mais de 1 s uma da outra.
    const shape = (i: number) => (i < 20 ? 0.02 * i : i < 60 ? 0.4 : Math.max(0.0065, 0.4 - 0.02 * (i - 60)));
    const report = checkFlashes(input(Array.from({ length: 84 }, (_, i) => frame(shape(i))), black));
    expect(report.problems).toEqual([]);
    expect(report.transitionsMs).toHaveLength(2);
  });

  it('variação no claro (lado escuro acima de 0,8) não é troca', () => {
    const report = checkFlashes(input(zigzag(0.82, 0.98, 3, 24).map((v) => frame(v))));
    expect(report.ok).toBe(true);
    expect(report.transitionsMs).toEqual([]);
  });
});
