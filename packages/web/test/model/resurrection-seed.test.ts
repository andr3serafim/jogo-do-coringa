// A semente do E2E da janela da Ressurreição (ponto 16, plano do bloco E, Tarefa 7). Com o jogador jogando como o `playOnce` do E2E
// (`e2e/helpers.ts`: o primeiro destino de cada numérica, atacar primeiro, passar a reação, atacar), a partida de treino contra o
// Médio abre a janela para ele cedo: é o que o `resurrection.spec.ts` mostra. O teste confere a semente; se uma regra ou o bot mudar e
// ela deixar de valer, procure outra com `findResurrectionSeed`.
//
// A troca da última carta não aparece no E2E: o jogador do `playOnce` põe toda numérica no Ataque e ataca em todo turno, então o
// Ataque perde a carta da frente a cada rodada e nunca fica cheio junto com a Defesa (em 200 sementes, nenhuma janela com as duas
// fileiras cheias). A troca e a fileira protegida ficam nos testes da mesa (`test/ui/resurrection-window.test.tsx`).
import { legalActions } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { RESURRECTION_E2E_ROUND, RESURRECTION_E2E_SEED } from '../../e2e/seeds.ts';
import { LOCAL_ME } from '../../src/model/local-room.ts';
import { tablePlays } from '../../src/model/plays.ts';
import { playTraining } from './e2e-player.ts';

interface WindowFound {
  round: number;
  /** As duas fileiras cheias e ao menos uma fileira que troca a última. */
  swap: boolean;
}

/** Joga a semente até a janela da Ressurreição abrir para o jogador (ou a partida acabar): onde ela abriu. */
const firstWindow = (seed: string): Promise<WindowFound | null> =>
  playTraining(seed, (view) => {
    if (view.phase.kind !== 'RESURRECTION' || view.phase.player !== LOCAL_ME) return null;
    const plays = tablePlays(view, legalActions(view) as PlayerAction[]);
    const full = view.self.attackRow.length >= view.config.rowLimit && view.self.defenseRow.length >= view.config.rowLimit;
    return { round: view.round, swap: full && plays.resurrect.some((item) => item.rows.some((row) => row.leaving !== null)) };
  });

/** A procura que achou a semente (rodada à mão): a `e2e-quadra-<n>` em que a janela abre mais cedo, entre as `tries` primeiras. */
export async function findResurrectionSeed(tries: number): Promise<string | null> {
  let best: { seed: string; round: number } | null = null;
  for (let n = 0; n < tries; n += 1) {
    const found = await firstWindow(`e2e-quadra-${n}`);
    if (found && (best === null || found.round < best.round)) best = { seed: `e2e-quadra-${n}`, round: found.round };
  }
  return best?.seed ?? null;
}

describe('a semente do E2E da janela da Ressurreição', () => {

  it(`${RESURRECTION_E2E_SEED}: a janela abre para o jogador na rodada ${RESURRECTION_E2E_ROUND}`, async () => {
    expect(await firstWindow(RESURRECTION_E2E_SEED)).toEqual({ round: RESURRECTION_E2E_ROUND, swap: false });
  });
});

