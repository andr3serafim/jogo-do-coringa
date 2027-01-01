// O jogador do E2E contra o bot do treino, sem navegador: joga a sala local como o `playOnce` (`e2e/helpers.ts`) joga a tela, para achar e
// conferir as sementes de `e2e/seeds.ts`.
import { equipIsAutomatic, legalActions, nextEquipDestinations, type Action, type Destination, type PlayerView } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { LocalRoom, type LocalRoomOptions } from '../../src/model/local-room.ts';

/** Timers e relógio de mentira: `runNext` dispara o timer mais cedo. */
class FakeTimers {
  now = 1_000;
  readonly pending = new Map<number, { at: number; fn: () => void }>();
  #id = 0;
  readonly setTimer = (fn: () => void, ms: number): unknown => {
    const id = ++this.#id;
    this.pending.set(id, { at: this.now + ms, fn });
    return id;
  };
  readonly clearTimer = (handle: unknown): void => {
    this.pending.delete(handle as number);
  };
  runNext(): boolean {
    let best: [number, { at: number; fn: () => void }] | null = null;
    for (const entry of this.pending) if (best === null || entry[1].at < best[1].at) best = entry;
    if (best === null) return false;
    this.pending.delete(best[0]);
    this.now = Math.max(this.now, best[1].at);
    best[1].fn();
    return true;
  }
}

/** A jogada do `playOnce` do E2E na vez do jogador; `null` fora dela (ou no Equipar vazio, que a sala manda sozinha). */
function e2eMove(view: PlayerView): Action | null {
  const legal = legalActions(view);
  if (legal.length === 0) return null;
  switch (view.phase.kind) {
    case 'EQUIP': {
      // Sem numéricas, o Equipar sai sozinho; no começo, com especiais na mão (regras 19), o `playOnce` confirma sem equipá-las.
      if (view.self.pending.length === 0) return equipIsAutomatic(view.config, view.round, view.self) ? null : { type: 'EQUIP', destinations: [] };
      const chosen: Destination[] = [];
      for (let i = 0; i < view.self.pending.length; i += 1) chosen.push(nextEquipDestinations(view, chosen)[0]!);
      return { type: 'EQUIP', destinations: chosen };
    }
    case 'ORDER_CHOICE':
      return { type: 'CHOOSE_ORDER', first: true };
    case 'ATTACK_MAIN':
      return legal.find((a) => a.type === 'DECLARE_ATTACK' || a.type === 'END_TURN') ?? null;
    case 'REACTION':
    case 'RESURRECTION':
    case 'EXTRA_DRAW':
      return { type: 'PASS' };
    default:
      return null;
  }
}

/** Joga a semente no Médio até `look` devolver algo (a `view` de cada estado) ou a partida acabar. */
export async function playTraining<T>(seed: string, look: (view: PlayerView, room: LocalRoom) => T | null | Promise<T | null>, options: Pick<LocalRoomOptions, 'effects'> = {}): Promise<T | null> {
  const timers = new FakeTimers();
  const room = new LocalRoom({ ...options, seed, setTimer: timers.setTimer, clearTimer: timers.clearTimer, now: () => timers.now });
  room.connect();
  for (let i = 0; i < 6000 && room.room?.status !== 'FINISHED'; i += 1) {
    const view = room.state!.view;
    const found = await look(view, room);
    if (found !== null) return found;
    const move = e2eMove(view);
    if (move === null) {
      if (!timers.runNext()) break;
      continue;
    }
    // O jogador espera a mesa (5 s) antes de jogar, se o bot não jogar antes.
    const next = Math.min(...[...timers.pending.values()].map((entry) => entry.at));
    if (next < timers.now + 5_000) {
      timers.runNext();
      continue;
    }
    timers.now += 5_000;
    await room.act(move as PlayerAction);
  }
  return null;
}
