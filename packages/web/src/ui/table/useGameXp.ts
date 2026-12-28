// O XP da partida que acabou (progressão, §3.6). A pergunta começa quando a sala vira `FINISHED`, e não quando o painel aparece: a cena do último
// golpe dá o tempo de o banco responder. A mesa nunca espera por ele. Só online: o do treino é do `useTrainingXp`.
import type { PlayerId } from '@coringa/engine';
import { worthOf, type Outcome, type RoomMessage, type XpTable } from '@coringa/protocol';
import { useEffect, useMemo, useState } from 'react';
import { ownershipOf, type GameXp, type SeatOwnership } from '../../model/game-xp.ts';
import type { SessionSnapshot } from '../../model/session.ts';
import { loadSeat, type KeyValueStore } from '../../model/storage.ts';
import { levelBeforeGame } from '../../model/xp-growth.ts';
import { useAccount } from '../account-context.ts';
import { useProgress } from '../progress-context.ts';

interface SeatOwner {
  /** De quem é o assento, para quem está na conta agora; `null` para quem não está em nenhuma. */
  ownership: SeatOwnership | null;
  /** A conta que sentou; `null`: um convidado; `undefined`: o assento não diz. */
  owner: string | null | undefined;
}

/** De quem é o meu assento nesta sala. */
export function useSeatOwner(room: RoomMessage | null, me: PlayerId, store: KeyValueStore | undefined): SeatOwner {
  const { account } = useAccount();
  const code = room?.code;
  const owner = useMemo(() => (store === undefined || code === undefined ? undefined : loadSeat(store, code)?.owner), [store, code]);
  const level = room?.seats.find((seat) => seat.playerId === me)?.level;
  return { ownership: account === null ? null : ownershipOf(account.id, owner, level), owner };
}

export interface GameXpOptions {
  me: PlayerId;
  store: KeyValueStore | undefined;
  /** Quanto vale cada fim, para o convidado. Tem que ser estável. */
  loadTable: (() => Promise<XpTable | null>) | undefined;
  /** O treino não passa por aqui (`useTrainingXp`). */
  training: boolean;
}

const won = ({ result }: Outcome, me: PlayerId): boolean => result?.winner === me;

export function useGameXp({ room }: SessionSnapshot, { me, store, loadTable, training }: GameXpOptions): GameXp | null {
  const { store: levels, off } = useProgress();
  const { ownership, owner } = useSeatOwner(room, me, store);
  const outcome = !training && room?.status === 'FINISHED' ? room.outcome : undefined;
  const code = room?.code;
  const gameNo = outcome?.gameNo;
  /** Diz de que partida é o que se achou: o da 1 não aparece no fim da 2. */
  const key = code === undefined || gameNo === undefined ? null : `${code}-${gameNo}`;
  const asks = ownership !== null && ownership !== 'other';

  const [found, setFound] = useState<{ key: string; xp: GameXp | null } | null>(null);
  useEffect(() => {
    if (key === null || code === undefined || gameNo === undefined || !asks || levels === null) return;
    let live = true;
    const known = levels.getSnapshot().progress;
    void levels.waitForGame(code, gameNo, () => live).then((line) => {
      if (!live) return;
      const progress = levels.getSnapshot().progress;
      if (line === null || progress === null) return setFound({ key, xp: null });
      const { level, have, need } = progress;
      setFound({ key, xp: { kind: 'line', line, level, have, need, before: levelBeforeGame(line, progress, known) } });
    });
    return () => {
      live = false;
    };
  }, [key, code, gameNo, asks, levels]);

  // O convidado de verdade: quem saiu da conta com a sala aberta ainda ganha o XP dela, e aqui não se diz nada.
  const guest = ownership === null && owner === null;
  useEffect(() => {
    // Só vale a que acabou no jogo (`worthOf`): nas outras não há o que perguntar.
    if (key === null || outcome?.cause !== 'NORMAL' || !guest || loadTable === undefined) return;
    let live = true;
    void loadTable().then((table) => {
      const worth = table === null ? null : worthOf(table, outcome, me);
      if (live) setFound({ key, xp: worth === null ? null : { kind: 'guest', worth, won: won(outcome, me) } });
    });
    return () => {
      live = false;
    };
    // `outcome` é um objeto novo a cada `room` da mesma partida: quem muda de partida é a `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, guest, loadTable, me]);

  return useMemo(() => {
    if (key === null) return null;
    const mine = found?.key === key ? found : null;
    if (ownership === null) return guest && mine?.xp?.kind === 'guest' ? mine.xp : null;
    if (off) return null;
    if (ownership === 'other') return { kind: 'midway' };
    if (mine === null) return { kind: 'waiting' };
    if (mine.xp?.kind === 'line') return mine.xp;
    return ownership === 'mine' ? { kind: 'late' } : null;
  }, [key, found, ownership, guest, off]);
}
