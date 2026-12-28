// O campo do apelido das telas de jogar online: o convidado usa o que digitar; o de quem está na conta é só dele, e se reserva antes de jogar.
import { normalizeNickname } from '@coringa/protocol';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { RoomApi } from '../app/room-api.ts';
import { loadNickname, type KeyValueStore } from '../model/storage.ts';
import { useAccount } from './account-context.ts';
import { useMail } from './mail-context.ts';
import { useProgress } from './progress-context.ts';
import { keptText, NICKNAME_ERROR, refusalText } from './text.ts';

export interface NicknameState {
  value: string;
  change: (text: string) => void;
  error: string | null;
  /** O banco não respondeu, e a conta segue com o apelido de antes. */
  missed: string | null;
  /** O apelido do campo foi reservado nesta visita. */
  mine: boolean;
  /** O campo tem outro apelido que não o da conta: jogar com ele é trocar. */
  changing: boolean;
  field: RefObject<HTMLInputElement | null>;
  /** O erro no campo, com o foco nele, que pode estar fora da tela. */
  refuse: (text: string) => void;
  /** O apelido com que jogar, ou `null`: a tela já diz por quê, ou a pessoa saiu dela durante a espera (no máximo 2 s). */
  settle: () => Promise<string | null>;
  /** O servidor disse, nesta visita, que a conta está bloqueada: a tela troca os formulários pelo aviso. */
  blocked: boolean;
  /** O servidor acabou de dizer isso. */
  block: () => void;
}

export function useNickname(api: RoomApi, store: KeyValueStore): NicknameState {
  const { store: own } = useProgress();
  const { account, controller } = useAccount();
  const { store: mail } = useMail();
  /** A conta recusada. Quem entra com outra na mesma tela volta aos formulários. */
  const [refused, setRefused] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [saved] = useState(() => loadNickname(store));
  const [error, setError] = useState<string | null>(null);
  /** O apelido com que a conta ficou porque o banco não respondeu. */
  const [kept, setKept] = useState<string | null>(null);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const confirmed = own?.confirmedNickname() ?? null;
  const value = typed ?? confirmed ?? saved;
  const valid = normalizeNickname(value);

  function refuse(text: string) {
    setError(text);
    field.current?.focus();
  }

  function block() {
    // Trocou de conta com o pedido no ar: a recusa não é da que está aqui agora.
    if (account === null || controller?.getSnapshot()?.id !== account.id) return;
    setRefused(account.id);
    mail?.noteBlock(true);
  }

  async function settle(): Promise<string | null> {
    setError(null);
    setKept(null);
    if (valid === null) {
      refuse(NICKNAME_ERROR);
      return null;
    }
    if (own === null || api.claim === undefined) return valid;
    const claim = await own.claimNickname(valid, api.claim, typed !== null);
    if (!live.current) return null;
    if (claim.kind === 'blocked') {
      block();
      return null;
    }
    if (claim.kind === 'refused') {
      refuse(refusalText(claim));
      return null;
    }
    if (claim.kind === 'kept') {
      // O campo volta a seguir o apelido da conta: se a resposta boa ainda chegar, é o novo que vale, e o aviso sai.
      setTyped(null);
      setKept(claim.nickname);
      return null;
    }
    return claim.nickname;
  }

  return {
    value,
    change: (text) => {
      setTyped(text);
      setKept(null);
    },
    error,
    missed: kept !== null && kept === confirmed ? keptText(kept) : null,
    mine: own !== null && valid !== null && own.claimedNickname() === valid,
    changing: confirmed !== null && valid !== null && valid !== confirmed,
    field,
    refuse,
    settle,
    blocked: account !== null && refused === account.id,
    block,
  };
}
