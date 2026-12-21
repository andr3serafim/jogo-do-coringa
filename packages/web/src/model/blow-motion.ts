// Os instantes do golpe (spec 2026-12-14-impacto-no-combate §5): os valores do protótipo aprovado pelo autor, em ms contados do começo da
// batida do golpe. Moram aqui, e não no CSS: o CSS guarda só a forma. As luzes (a vinheta, a piscada e o brilho) nunca encolhem: espremida,
// uma luz viraria um pulso curto de cor saturada; ela não toca. As peças locais encolhem para caber, como os respingos.
import type { PlayerId } from '@coringa/engine';
import type { Blow } from './blow.ts';
import type { ImpactForce } from './impact.ts';

/** As peças do golpe. `edge` é o fio do corte; `tear`, o rasgo; `shake`, o tremor do campo (os quadros de hoje). */
export type BlowPiece = 'vignette' | 'edge' | 'tear' | 'flash' | 'shake' | 'ghost' | 'glow' | 'ricochet' | 'zero';

/** As luzes da tela: passam pela trava de flash (§7). */
export type BlowLight = 'vignette' | 'flash' | 'glow';

export const BLOW_MS: Record<Exclude<BlowPiece, 'shake'>, { startMs: number; durationMs: number }> = {
  vignette: { startMs: 0, durationMs: 620 },
  edge: { startMs: 0, durationMs: 170 },
  tear: { startMs: 90, durationMs: 420 },
  flash: { startMs: 70, durationMs: 110 },
  // O escudo-fantasma dura além da batida (autor, 2026-12-21): não encolhe com ela e não atrasa o jogo nem o relógio.
  ghost: { startMs: 100, durationMs: 1800 },
  glow: { startMs: 0, durationMs: 760 },
  ricochet: { startMs: 0, durationMs: 620 },
  zero: { startMs: 200, durationMs: 900 },
};

/** Quando o campo de quem apanhou começa a tremer (a duração e o deslocamento são os de hoje, `SHAKE_MS` e `SHAKE_PX`). */
export const SHAKE_START_MS = 140;

/** O pico da vinheta vermelha pelo peso do dano (§1). */
export const VIGNETTE_PEAK: Record<ImpactForce, number> = { leve: 0.45, medio: 0.75, forte: 1 };
/** O pico da piscada do campo dele (§2), do escudo-fantasma (§3) e do brilho azul (§3). */
export const FLASH_PEAK = 0.38;
/** O escudo-fantasma, menos transparente (autor, 2026-12-21: era 0,55). */
export const GHOST_PEAK = 0.85;
export const GLOW_PEAK = 0.7;

/** A luz do momento: a vinheta no dano em você, a piscada no seu golpe de espada, o brilho na sua defesa; nenhuma nos outros. */
export function lightOf(blow: Blow): BlowLight | null {
  switch (blow.kind) {
    case 'hurt':
      return 'vignette';
    case 'hit':
      return blow.sword ? 'flash' : null;
    case 'guarded':
      return 'glow';
    case 'blocked':
      return null;
  }
}

const endOf = (piece: Exclude<BlowPiece, 'shake'>): number => BLOW_MS[piece].startMs + BLOW_MS[piece].durationMs;

/** A luz cabe inteira numa batida de `beatMs`? Sem caber, ela não toca (§5). */
export function lightFits(light: BlowLight, beatMs: number): boolean {
  return endOf(light) <= beatMs;
}

/** O início e a duração de uma peça local numa batida de `beatMs`: os da tabela, ou encolhidos na mesma razão para terminar nela. */
export function fitPiece(piece: Exclude<BlowPiece, BlowLight | 'shake' | 'ghost'>, beatMs: number): { startMs: number; durationMs: number } {
  return fitTiming(BLOW_MS[piece], beatMs);
}

/** Encolhe um instante (começo e duração) na proporção para caber em `beatMs`; o que já cabe fica igual. O tremor usa com os tempos dele. */
export function fitTiming({ startMs, durationMs }: { startMs: number; durationMs: number }, beatMs: number): { startMs: number; durationMs: number } {
  const end = startMs + durationMs;
  if (end <= beatMs) return { startMs, durationMs };
  const ratio = Math.max(0, beatMs) / end;
  return { startMs: startMs * ratio, durationMs: durationMs * ratio };
}

/** A luz concedida de um golpe, e para quem (`useBeatPlayer`): a camada das luzes e o campo que pisca a leem até o fim dela. */
export interface Shining {
  serial: number;
  /** Quando a luz acende (no relógio `performance.now`), o mesmo instante que a trava gravou: a camada anima a partir dele. */
  onAt: number;
  light: BlowLight;
  force: ImpactForce | null;
  defender: PlayerId;
}
