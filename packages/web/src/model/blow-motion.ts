// Os instantes do golpe (spec 2026-12-14-impacto-no-combate §5; spec 2026-12-23-cinco-melhorias §2): em ms contados do contato, o instante em
// que a carta que cruza a mesa bate no campo dele (no Roubo, que não tem carta cruzando, é o começo da batida). Moram aqui, e não no CSS: o CSS guarda só a forma. As luzes (a vinheta, a piscada e o brilho) nunca encolhem: espremida,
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
  tear: { startMs: 60, durationMs: 420 },
  flash: { startMs: 10, durationMs: 110 },
  // O escudo-fantasma dura além da batida (autor, 2026-12-21): não encolhe com ela e não atrasa o jogo nem o relógio.
  ghost: { startMs: 0, durationMs: 1800 },
  glow: { startMs: 0, durationMs: 760 },
  // As outras cartas da fileira, desde o começo da batida: não esperam o contato.
  ricochet: { startMs: 0, durationMs: 620 },
  zero: { startMs: 0, durationMs: 810 },
};

/** Quando o campo de quem perdeu vida no Roubo treme, do começo da batida; no golpe das fileiras ele treme no contato. A duração e o deslocamento são `SHAKE_MS` e `SHAKE_PX`. */
export const SHAKE_START_MS = 140;

/** A carta que cruza a mesa: bate em `contact`, fica parada por `hold`, volta em `back` e assenta em `settle`. Cabe na batida do golpe (1,1 s). */
export const STRIKE_MS = { contact: 290, hold: 180, back: 330, settle: 200 } as const;

/** O contato numa batida de `beatMs`: sempre o mesmo ao vivo (a do golpe, de 1,1 s, e a do K que quebra, de 0,7 s); mais cedo numa mais curta. */
export const contactMs = (beatMs: number): number => Math.min(STRIKE_MS.contact, Math.round(beatMs * 0.42));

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

/** A luz do golpe com o contato em `contact` cabe inteira numa batida de `beatMs`? Sem caber, ela não toca (§5). */
export function lightFits(light: BlowLight, beatMs: number, contact = 0): boolean {
  return contact + endOf(light) <= beatMs;
}

/** O início e a duração de uma peça local, do começo de uma batida de `beatMs` com o contato em `contact`, encolhidos para terminar nela. */
export function fitPiece(piece: Exclude<BlowPiece, BlowLight | 'shake' | 'ghost'>, beatMs: number, contact = 0): { startMs: number; durationMs: number } {
  const { startMs, durationMs } = BLOW_MS[piece];
  return fitTiming({ startMs: contact + startMs, durationMs }, beatMs);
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
