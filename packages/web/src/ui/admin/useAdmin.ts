// O que o painel mostra: a página de agora e a ficha aberta. Um por conta (`key`, na tela): nada de uma passa para a outra.
import { useCallback, useEffect, useRef, useState } from 'react';
import { askPlayers, type Answer } from '../../app/admin.ts';
import type { PlayersPage } from '../../model/admin.ts';
import { useAccount } from '../account-context.ts';

export interface AdminState {
  /** `null`: a primeira ainda não chegou. */
  page: PlayersPage | null;
  /** O relógio de quando ela chegou, para "hoje" e "ontem". */
  now: number;
  /** Para esta conta, o painel não existe. */
  hidden: boolean;
  /** A última página pedida não chegou. */
  failed: boolean;
  /** Outra página está a caminho. */
  asking: boolean;
  /** Quantas vezes a lista mudou debaixo de quem a lia: a cada uma, o foco vai ao alto dela. */
  arrivals: number;
  /** A conta com a ficha aberta. */
  open: string | null;
  turn: (page: number) => Promise<void>;
  /** Pede de novo o que não chegou. */
  retry: () => Promise<void>;
  toggle: (player: string) => void;
}

export function useAdmin(): AdminState {
  const { controller } = useAccount();
  const [page, setPage] = useState<PlayersPage | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [arrivals, setArrivals] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  /** O pedido que vale: a resposta de um mais velho não desfaz a de um mais novo. */
  const latest = useRef(0);
  const wanted = useRef(1);

  /** `true`: ela está na tela. */
  const receive = useCallback((answer: Answer<PlayersPage>, mine: number): boolean => {
    if (answer.kind === 'hidden') setHidden(true);
    if (mine !== latest.current) return false;
    setAsking(false);
    setFailed(answer.kind !== 'done');
    if (answer.kind !== 'done') return false;
    setPage(answer.value);
    setNow(Date.now());
    return true;
  }, []);

  const ask = useCallback(
    async (number: number): Promise<boolean> => {
      if (controller === null) return false;
      const mine = ++latest.current;
      wanted.current = number;
      return receive(await askPlayers(controller, number), mine);
    },
    [controller, receive],
  );

  useEffect(() => void ask(1), [ask]);

  const turn = useCallback(
    async (number: number) => {
      setAsking(true);
      setOpen(null);
      if (await ask(number)) setArrivals((count) => count + 1);
    },
    [ask],
  );
  const retry = useCallback(() => turn(wanted.current), [turn]);
  const toggle = useCallback((player: string) => setOpen((before) => (before === player ? null : player)), []);

  return { page, now, hidden, failed, asking, arrivals, open, turn, retry, toggle };
}
