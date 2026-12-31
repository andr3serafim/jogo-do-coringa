import type { GameEvent, Phase } from '@coringa/engine';
import { MOMENT_TAIL_MS, stepAllowanceMs } from '@coringa/protocol';
import { withItem, withoutKinds } from './agenda.ts';
import { phaseKey } from './epoch.ts';
import { TIMERS } from './timers.ts';
import type { RoomRecord } from './types.ts';

/** O que a fase era antes do passo: a chave (para saber se a época muda), a fase e o prazo que ela tinha. */
export interface PhaseSnapshot {
  key: string;
  phase: Phase;
  deadlineAt: number | null;
}

/**
 * Prazos de fase (spec §6.2 e §6.4). Chamado depois de cada passo e na largada da partida, com o retrato de
 * antes do passo. Época sem mudança (a confirmação de um dos dois no Equipar, J seguido de Q, um Ás na reação)
 * mantém o prazo. Época nova: `phaseStartedAt = now`, o PASS guardado e os itens `phase`/`reactionMin` velhos
 * saem da agenda e o prazo da fase nova entra, junto com a `epoch` em que nasceu.
 *
 * - `EQUIP` 40 s; `RESURRECTION` 15 s (fila do Equipar ou especial após fusão); `EXTRA_DRAW` 15 s; `ORDER_CHOICE` 10 s; `REACTION` 8 s.
 * - `ATTACK_MAIN` com `TurnStarted` começa com 30 s cheios; sem ele, é a volta de uma janela de K ou de Reflect e
 *   o turno retoma o que sobrou (`pausedTurnMs`), sem piso. Sem nenhum dos dois (cenário montado de fora), 30 s.
 * - Na partida 1 da sala por link, o Equipar, a ordem e o turno são os de `TIMERS.firstGame`.
 * - A janela aberta por K ou Reflect no turno do oponente guarda o que sobrou do turno; a de um ataque, não
 *   (o turno acaba junto com ela).
 * - A coleta posterior à fusão também guarda o saldo do Ataque, inclusive se o K coletado abrir reação.
 * - `GAME_OVER` não tem prazo.
 *
 * Folga de cena (sub-projeto 6 §9): o passo com cena rara soma a cena ao prazo, e o relógio fica parado até `clockRunsFrom`. Desde o
 * bloco A dos pontos do playtest, a especial também dá a folga do momento que o oponente vê (`stepAllowanceMs`). Ela vale para os dois
 * lados (`decisoes.md` 2026-11-03 (5), A9a): quem jogou espera o momento do outro, e o relógio dele para junto. A conta do turno não é
 * guardada aqui: a folga é sempre a do momento inteiro (A1). Na mesma época (a Defesa Absoluta no próprio turno), o prazo que já existia cresce e o
 * alarme o acompanha; numa época nova, a folga entra na duração da fase. `extraMs` é a folga que não vem de evento: a abertura com os decks,
 * na largada da partida 1.
 */
export function schedulePhase(record: RoomRecord, prev: PhaseSnapshot, events: GameEvent[], now: number, extraMs = 0): void {
  const game = record.game;
  if (!game) throw new Error('schedulePhase sem partida');
  const allowance = stepAllowanceMs(events, null) + extraMs;
  if (phaseKey(game.state) === prev.key) {
    if (allowance > 0 && game.phaseDeadlineAt !== null) {
      game.phaseDeadlineAt += allowance;
      game.clockRunsFrom = Math.max(now, game.clockRunsFrom ?? now) + allowance;
      // O Ás do respondente na janela: o atacante vê o momento dele a partir de agora, e o PASS que vier logo depois espera o impacto.
      if (game.state.phase.kind === 'REACTION') game.passHeldUntil = Math.max(game.passHeldUntil ?? 0, now + allowance + MOMENT_TAIL_MS);
      armPhaseAlarm(record, game.phaseDeadlineAt);
    }
    return;
  }

  const phase = game.state.phase;
  game.phaseStartedAt = now;
  game.heldPass = null;
  game.passHeldUntil = null;
  record.agenda = withoutKinds(record.agenda, ['phase', 'reactionMin']);

  const limits = record.origin !== 'QUEUE' && game.gameNo === 1 ? TIMERS.firstGame : TIMERS;
  let durationMs: number | null = null;
  switch (phase.kind) {
    case 'EQUIP':
      durationMs = limits.equipMs;
      break;
    case 'RESURRECTION':
      durationMs = TIMERS.resurrectionMs;
      if (phase.source === 'FUSION' && prev.phase.kind === 'ATTACK_MAIN') {
        // A folga de uma cena anterior não vira tempo extra de decisão ao abrir a coleta.
        game.pausedTurnMs = prev.deadlineAt === null ? null : Math.max(0, prev.deadlineAt - Math.max(now, game.clockRunsFrom ?? now));
      }
      break;
    case 'EXTRA_DRAW':
      durationMs = TIMERS.resurrectionMs;
      break;
    case 'LUCK_SLOT':
      durationMs = TIMERS.luckSlotMs;
      // Aberto no turno de Ataque, guarda o que sobrou dele (sem a folga de cena anterior); o retorno a `ATTACK_MAIN` o retoma.
      // De outra fase (Equipar, ordem, Ressurreição, outro Slot), não há turno a guardar e o que já estava guardado fica (sem `else null`).
      if (prev.phase.kind === 'ATTACK_MAIN') {
        game.pausedTurnMs = prev.deadlineAt === null ? null : Math.max(0, prev.deadlineAt - Math.max(now, game.clockRunsFrom ?? now));
      }
      break;
    case 'ORDER_CHOICE':
      durationMs = limits.orderMs;
      break;
    case 'ATTACK_MAIN': {
      const newTurn = events.some((event) => event.type === 'TurnStarted');
      durationMs = !newTurn && game.pausedTurnMs !== null ? game.pausedTurnMs : limits.turnMs;
      game.pausedTurnMs = null;
      break;
    }
    case 'REACTION':
      durationMs = TIMERS.reactionMs;
      // De uma reação para outra (a Devastação respondida com Reflect, F3), o tempo guardado do turno fica para quando ele voltar.
      // O mesmo vale para o K sorteado por um Slot aberto do turno (`LUCK_SLOT` guarda o saldo): ele segue guardado.
      if (prev.phase.kind !== 'REACTION' && prev.phase.kind !== 'LUCK_SLOT' && !(prev.phase.kind === 'RESURRECTION' && prev.phase.source === 'FUSION')) {
        game.pausedTurnMs =
          prev.phase.kind === 'ATTACK_MAIN' && phase.trigger !== 'ATTACK' && prev.deadlineAt !== null
            ? Math.max(0, prev.deadlineAt - now)
            : null;
      }
      break;
    case 'GAME_OVER':
      game.pausedTurnMs = null;
      break;
  }

  if (durationMs === null) {
    game.phaseDeadlineAt = null;
    game.clockRunsFrom = null;
    return;
  }
  game.phaseDeadlineAt = now + durationMs + allowance;
  game.clockRunsFrom = allowance > 0 ? now + allowance : null;
  if (
    phase.kind === 'REACTION' &&
    events.some((event) => event.type === 'MausoleumActivated' || event.type === 'SpecialResurrected' || event.type === 'LuckSpecialUsed')
  ) {
    game.passHeldUntil = now + allowance + TIMERS.reactionMinMs;
  }
  armPhaseAlarm(record, game.phaseDeadlineAt);
}

/** O prazo mostrado é `deadlineAt`; o `TIMEOUT` só vale depois da margem de rede (spec §6.6). Troca o item `phase` que houver. */
export function armPhaseAlarm(record: RoomRecord, deadlineAt: number): void {
  record.agenda = withItem(withoutKinds(record.agenda, ['phase']), {
    kind: 'phase',
    at: deadlineAt + TIMERS.graceMs,
    epoch: record.epoch,
  });
}
