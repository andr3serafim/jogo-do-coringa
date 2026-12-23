// Guarda na conta a partida terminada (desenho das contas, 2026-12-23), no instante em que a sala vira `FINISHED` com `outcome`, sem esperar a
// mesa ficar quieta: quem sai durante a cena do último golpe não perde a partida. Vale quem está na conta nesse instante; o convidado não
// guarda nada. A mesa não espera o banco: o `GameHistory` responde na hora e grava por trás.
//
// Uma vez por partida: a guarda é desta instância (um `ref` com o último `gameNo`), nunca do módulo, porque o treino recomeça no `gameNo` 1:
// /treino → início → /treino na mesma página é outra partida. O `ref` também segura o efeito duplo do `<StrictMode>` e os `room` reemitidos
// da mesma partida (revanche pedida, oponente que sai).
//
// O treino entrega o replay antes do `room` em FINISHED, e ele vai na própria gravação. Online o servidor manda o `room` primeiro e o
// `replay` depois: o segundo efeito o acrescenta, uma vez e só se o `gameNo` for o da partida. Ele aprende a partida guardada por um `ref`, e
// não pelo estado: os dois que chegam na mesma renderização se juntam no mesmo desenho.
import { RULES_VERSION, type PlayerView } from '@coringa/engine';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { historyOf } from '../../app/history.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import type { PastGame, PastLooks } from '../../model/past-games.ts';
import type { SessionSnapshot } from '../../model/session.ts';
import { useAccount } from '../account-context.ts';
import type { TableNames } from './labels.ts';

interface Recorded {
  gameNo: number;
  game: PastGame | null;
  guest: boolean;
}

export interface PastGameState {
  /** A partida que acabou, como foi guardada; `null` em curso, como convidado ou se a forma dela não vale. */
  game: PastGame | null;
  /** Acabou sem ninguém na conta. */
  guest: boolean;
  /** O banco recusou todas as tentativas. */
  failed: boolean;
}

const silent = () => () => undefined;

/** Online, a sala e o número da partida: voltar à sala terminada acha a mesma linha. No treino, a hora e um sorteio. */
function gameId(code: string, gameNo: number, training: boolean, now: number): string {
  if (!training) return `${code.toLowerCase()}-${gameNo}`;
  return `${now.toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`;
}

export function useRecordPastGame(
  snapshot: SessionSnapshot,
  view: PlayerView,
  names: TableNames,
  training: TrainingLevel | undefined,
  /**
   * As aparências da mesa (decks e raças, G3 e H5): a linha só as leva quando vêm (o treino fora do tutorial e a sala online, com alguma fora
   * do padrão). Estável entre desenhos.
   */
  looks?: PastLooks,
): PastGameState {
  const { controller } = useAccount();
  const history = controller === null ? null : historyOf(controller);
  const { room, replay } = snapshot;
  const outcome = room?.status === 'FINISHED' ? room.outcome : undefined;
  const lastGameNo = useRef<number | null>(null);
  const recordedRef = useRef<Recorded | null>(null);
  const [recorded, setRecorded] = useState<Recorded | null>(null);
  const { me, round } = view;
  const { self, opponent } = names;

  useEffect(() => {
    if (room === null || outcome === undefined || lastGameNo.current === outcome.gameNo) return;
    lastGameNo.current = outcome.gameNo;
    const now = Date.now();
    const entry: PastGame = {
      id: gameId(room.code, outcome.gameNo, training !== undefined, now),
      date: now,
      mode: training === undefined ? { kind: 'online', code: room.code } : { kind: 'training', level: training },
      seat: me,
      names: { me: self, opponent },
      outcome,
      rounds: round,
      score: room.score,
      rulesVersion: RULES_VERSION,
    };
    if (replay !== null && replay.gameNo === outcome.gameNo) entry.replay = replay.replay;
    if (looks !== undefined) entry.looks = looks;
    const next: Recorded = {
      gameNo: outcome.gameNo,
      game: history?.record(entry) ?? null,
      guest: (controller?.getSnapshot() ?? null) === null,
    };
    recordedRef.current = next;
    setRecorded(next);
  }, [controller, history, room, outcome, replay, training, me, round, self, opponent, looks]);

  useEffect(() => {
    const current = recordedRef.current;
    if (history === null || outcome === undefined || current === null || current.gameNo !== outcome.gameNo) return;
    const { game } = current;
    if (game === null || game.replay !== undefined) return;
    if (replay === null || replay.gameNo !== outcome.gameNo) return;
    const attached = history.attach(game.id, replay.replay);
    // `null`: a conta trocou. O mesmo objeto: o replay veio com a forma errada.
    if (attached === null || attached.replay === undefined) return;
    const next: Recorded = { ...current, game: attached };
    recordedRef.current = next;
    setRecorded(next);
  }, [history, outcome, replay]);

  const shown = recorded !== null && outcome !== undefined && recorded.gameNo === outcome.gameNo ? recorded : null;
  const id = shown?.game?.id ?? null;
  const isFailed = useCallback(() => history !== null && id !== null && history.failed(id), [history, id]);
  const failed = useSyncExternalStore(history?.subscribe ?? silent, isFailed);
  return { game: shown?.game ?? null, guest: shown?.guest ?? false, failed };
}
