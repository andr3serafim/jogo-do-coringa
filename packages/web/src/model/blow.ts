// O momento do golpe (spec 2026-12-14-impacto-no-combate §0), do ponto de vista de quem olha a mesa (`view.me`): o dano em você
// (`hurt`), o seu dano nele (`hit`), a sua Defesa que zerou o golpe dele (`guarded`) e a Defesa dele que zerou o seu (`blocked`). Puro: lê
// o evento, sem regra de jogo nem DOM.
import type { GameEvent, PlayerId } from '@coringa/engine';
import { impactForce, type ImpactForce } from './impact.ts';

export type BlowKind = 'hurt' | 'hit' | 'guarded' | 'blocked';

export interface Blow {
  kind: BlowKind;
  attacker: PlayerId;
  /** Quem apanhou ou quem defendeu. */
  defender: PlayerId;
  /** O peso do dano; `null` só no golpe zerado (`guarded`, `blocked`). */
  force: ImpactForce | null;
  /** O ataque das fileiras (`DamageDealt`): o golpe de espada. O Roubo não é. */
  sword: boolean;
}

/** O momento de `event` para quem olha (`me`), ou `null` se ele não é golpe. Defesa é só o ataque das fileiras zerado (autor). */
export function blowOf(event: GameEvent, me: PlayerId): Blow | null {
  switch (event.type) {
    case 'DamageDealt': {
      const force = impactForce(event.damage);
      const mine = event.defender === me;
      const kind: BlowKind = force === null ? (mine ? 'guarded' : 'blocked') : mine ? 'hurt' : 'hit';
      return { kind, attacker: event.attacker, defender: event.defender, force, sword: true };
    }
    case 'StealDamage': {
      const force = impactForce(event.damage);
      if (force === null) return null;
      return { kind: event.victim === me ? 'hurt' : 'hit', attacker: event.player, defender: event.victim, force, sword: false };
    }
    default:
      return null;
  }
}
