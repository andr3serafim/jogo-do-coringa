// A carta que cruza a mesa no golpe das fileiras (spec 2026-12-23-cinco-melhorias §2): a primeira da fileira de Ataque, a que o golpe gasta,
// sai da fila, bate no campo dele e volta. Aqui, quem bate e em que batida, e os quadros do voo; os instantes são de `blow-motion.ts`. Puro:
// sem React nem DOM.
import type { NumCard, PlayerId, PlayerView } from '@coringa/engine';
import { contactMs, STRIKE_MS } from './blow-motion.ts';
import { SCENE_MOMENTS } from './scene-moments.ts';
import type { Beat } from './timeline.ts';

export interface Strike {
  attacker: PlayerId;
  defender: PlayerId;
  /** A carta que cruza. */
  card: NumCard;
  /** O K que segura o golpe: ela vai até ele, e ele quebra no contato. `null` quando ela bate no campo. */
  guard: string | null;
  /** Do começo da batida, em ms: quando ela bate, quando solta e quando está de volta. */
  hitMs: number;
  releaseMs: number;
  backMs: number;
  /** Quando ela assenta: a carta de verdade volta a aparecer. */
  endMs: number;
}

type Damage = Extract<Beat['event'], { type: 'DamageDealt' }>;

/** O golpe das fileiras da batida `beat`, ou `null`: o que a cena do Ataque Absoluto absorveu é dela. */
const blowIn = (beat: Beat | undefined): Damage | null => (beat?.event.type === 'DamageDealt' && !beat.absorbed ? beat.event : null);

const loud = (beat: Beat): boolean => beat.kind !== 'quiet';

/**
 * A travessia da batida `index`. O golpe que um K segura cruza na batida em que o K quebra, que vem logo antes da do golpe: nesta, a carta já
 * voltou. `before` é a mesa de antes da linha do tempo, onde a carta ainda está na frente da fileira.
 */
export function strikeOf(beats: readonly Beat[], index: number, before: PlayerView | null): Strike | null {
  const beat = beats[index];
  if (beat === undefined || before === null) return null;
  const held = beat.event.type === 'GuardBroken' ? beat.event : null;
  const blow = held ? blowIn(beats.slice(index + 1).find(loud)) : blowIn(beat);
  if (blow === null || (held !== null && held.player !== blow.defender)) return null;
  if (held === null) {
    const previous = beats.slice(0, index).findLast(loud);
    if (previous?.event.type === 'GuardBroken' && previous.event.player === blow.defender) return null;
  }
  const card = (before.self.id === blow.attacker ? before.self : before.opponent).attackRow[0];
  if (card === undefined) return null;
  const { hold, back, settle } = STRIKE_MS;
  const final = beat.scene === 'FINAL_BLOW' ? SCENE_MOMENTS.FINAL_BLOW : null;
  const hitMs = final ? final.contactAt : contactMs(beat.durationMs);
  // O que vem depois do contato encolhe junto para caber na batida (a do K que quebra é mais curta).
  const rest = Math.min(1, (beat.durationMs - hitMs) / (hold + back + settle));
  const releaseMs = final ? final.hitAt : hitMs + hold * rest;
  const backMs = releaseMs + back * rest;
  return {
    attacker: blow.attacker,
    defender: blow.defender,
    card,
    guard: held?.cards[0]?.id ?? null,
    hitMs,
    releaseMs,
    backMs,
    endMs: backMs + settle * rest,
  };
}

/** As travessias de uma linha do tempo, por batida. */
export function strikesOf(beats: readonly Beat[], before: PlayerView | null): ReadonlyMap<Beat, Strike> {
  return new Map(beats.flatMap((beat, index) => {
    const strike = strikeOf(beats, index, before);
    return strike ? [[beat, strike] as const] : [];
  }));
}

/** Quando a carta que cruza está mais perto de quem olha: um pouco antes de partir. */
const LIFT = 0.31;

/**
 * Os quadros do voo, de onde a carta está até (`dx`, `dy`), em px: recua, acelera, bate com o tamanho `scale`, achata, fica parada e volta. Os
 * instantes são frações de `strike.endMs`.
 */
export function strikeFrames(strike: Strike, dx: number, dy: number, scale: number): Keyframe[] {
  const { hitMs, releaseMs, backMs, endMs } = strike;
  const push = Math.sign(dy) * 6;
  const at = (ms: number, x: number, y: number, size: string, turn: number, easing?: string): Keyframe => ({
    offset: ms / endMs,
    transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg) scale(${size})`,
    ...(easing ? { easing } : {}),
  });
  return [
    at(0, 0, 0, '1', 0),
    at(hitMs * LIFT, dx * -0.04, dy * -0.1, '1.18', -6, 'cubic-bezier(.7,0,1,.6)'),
    at(hitMs, dx, dy, scale.toFixed(3), 13),
    at(hitMs + (releaseMs - hitMs) * 0.25, dx, dy + push, `${(scale * 1.06).toFixed(3)}, ${(scale * 0.92).toFixed(3)}`, 13),
    at(releaseMs, dx, dy, scale.toFixed(3), 11, 'cubic-bezier(.4,0,.2,1)'),
    at(backMs, 0, 0, '1.05', 0),
    at(endMs, 0, 0, '1', 0),
  ];
}
