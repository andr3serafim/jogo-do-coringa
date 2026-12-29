// O que o painel mostra: a página de agora, a ficha aberta e o pedido que escreve. Um por conta (`key`, na tela): nada de uma passa para a outra.
import { useCallback, useEffect, useRef, useState } from 'react';
import { askDeed, askPlayers, type Answer, type Deed, type Refusal } from '../../app/admin.ts';
import { GONE_TEXT } from '../../model/admin-copy.ts';
import type { Player, PlayersPage } from '../../model/admin.ts';
import { useAccount } from '../account-context.ts';

/** O pedido que escreve, em curso ou o último. `silent`: sem resposta, e o banco pode tê-lo feito. */
export type DeedState = { deed: Deed; state: 'sending' | 'done' | 'silent' } | { deed: Deed; state: 'refused'; code: Refusal };

export interface AdminState {
  /** `null`: a primeira ainda não chegou. */
  page: PlayersPage | null;
  /** O relógio da última resposta, para "hoje" e "ontem". */
  now: number;
  /** Para esta conta, o painel não existe. */
  hidden: boolean;
  /** A última lista pedida não chegou. */
  failed: boolean;
  /** Outra página está a caminho. */
  asking: boolean;
  /** O que dizer no alto da lista. */
  notice: string | null;
  /** Quantas vezes a lista mudou debaixo de quem a lia: a cada uma, o foco vai ao alto dela. */
  arrivals: number;
  /** A conta com a ficha aberta. */
  open: string | null;
  deed: DeedState | null;
  turn: (page: number) => Promise<void>;
  /** Pede de novo a lista que não chegou. */
  retry: () => Promise<void>;
  /** Abre a ficha da conta, ou a fecha. */
  toggle: (player: string) => void;
  /** Um por vez: com um no ar, não faz nada. */
  act: (deed: Deed) => Promise<void>;
  /** Repete o mesmo pedido, que ficou sem resposta. */
  again: () => Promise<void>;
  /** Tira da ficha o último pedido. Se ele ficou sem resposta, busca a lista, para mostrar o que o banco fez. */
  leave: () => void;
  /** Larga o pedido que ficou sem resposta, e só responde com a lista: se a carta já tinha chegado, ele vira feito. */
  drop: () => Promise<void>;
  /** O banco disse, noutro pedido, que para esta conta o painel não existe. */
  hide: () => void;
}

/** A página nova, sem perder a conta da ficha aberta: quem joga nesse meio-tempo muda de página, e levaria junto o que se escreve para ela. */
function keepOpen(before: PlayersPage | null, next: PlayersPage, open: string | null): PlayersPage {
  const at = before?.players.findIndex(({ id }) => id === open) ?? -1;
  if (before === null || at === -1 || next.players.some(({ id }) => id === open)) return next;
  return { ...next, players: [...next.players.slice(0, at), before.players[at]!, ...next.players.slice(at)] };
}

export function useAdmin(): AdminState {
  const { controller } = useAccount();
  const [page, setPage] = useState<PlayersPage | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [arrivals, setArrivals] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [deed, setDeed] = useState<DeedState | null>(null);
  /** O pedido de lista que vale: a resposta de um mais velho não desfaz a de um mais novo, nem a de uma ação. */
  const latest = useRef(0);
  /** O que `retry` pede de novo: a página, e se era para trocar de página ou só para refrescar a de agora. */
  const wanted = useRef({ page: 1, turning: true });
  const shown = useRef(1);
  // Os mesmos `open` e `deed`, para quem os lê depois de uma espera.
  const opened = useRef<string | null>(null);
  const current = useRef<DeedState | null>(null);

  const showSheet = useCallback((player: string | null) => {
    opened.current = player;
    setOpen(player);
  }, []);
  const showDeed = useCallback((next: DeedState | null) => {
    current.current = next;
    setDeed(next);
  }, []);
  const goTop = useCallback(() => setArrivals((count) => count + 1), []);

  /** A página como veio, se ela está na tela. */
  const receive = useCallback((answer: Answer<PlayersPage>, mine: number): PlayersPage | null => {
    if (answer.kind === 'hidden') setHidden(true);
    if (mine !== latest.current) return null;
    setAsking(false);
    setFailed(answer.kind !== 'done');
    if (answer.kind !== 'done') return null;
    const next = answer.value;
    shown.current = next.page;
    setPage((before) => keepOpen(before, next, opened.current));
    setNow(Date.now());
    return next;
  }, []);

  const ask = useCallback(
    async (number: number, turning: boolean): Promise<PlayersPage | null> => {
      if (controller === null) return null;
      const mine = ++latest.current;
      wanted.current = { page: number, turning };
      return receive(await askPlayers(controller, number), mine);
    },
    [controller, receive],
  );
  const reload = useCallback(() => ask(shown.current, false), [ask]);

  useEffect(() => void ask(1, true), [ask]);

  const turn = useCallback(
    async (number: number) => {
      if (current.current?.state === 'sending') return;
      setAsking(true);
      setNotice(null);
      showSheet(null);
      showDeed(null);
      if ((await ask(number, true)) !== null) goTop();
    },
    [ask, goTop, showDeed, showSheet],
  );

  const retry = useCallback(async () => {
    const { page: number, turning } = wanted.current;
    if (turning) await turn(number);
    else if ((await reload()) !== null) goTop();
  }, [goTop, reload, turn]);

  const leave = useCallback(() => {
    const before = current.current;
    if (before?.state === 'sending') return;
    showDeed(null);
    if (before?.state === 'silent') void reload();
  }, [reload, showDeed]);

  const toggle = useCallback(
    (player: string) => {
      if (current.current?.state === 'sending') return;
      setNotice(null);
      showSheet(opened.current === player ? null : player);
      leave();
    },
    [leave, showSheet],
  );

  const receiveDeed = useCallback(
    (asked: Deed, answer: Answer<Player>) => {
      switch (answer.kind) {
        case 'hidden':
          setHidden(true);
          return;
        case 'silent':
          showDeed({ deed: asked, state: 'silent' });
          return;
        case 'done': {
          const { value } = answer;
          setPage((before) => before && { ...before, players: before.players.map((each) => (each.id === value.id ? value : each)) });
          setNow(Date.now());
          showDeed({ deed: asked, state: 'done' });
          return;
        }
        case 'refused':
          // A tela estava velha: a lista de agora mostra por quê.
          if (answer.code === 'P0002') {
            setPage((before) => before && { ...before, players: before.players.filter(({ id }) => id !== asked.player) });
            setNotice(GONE_TEXT);
            showSheet(null);
            showDeed(null);
            goTop();
          } else {
            showDeed({ deed: asked, state: 'refused', code: answer.code });
          }
          void reload();
      }
    },
    [goTop, reload, showDeed, showSheet],
  );

  const act = useCallback(
    async (next: Deed) => {
      if (controller === null || current.current?.state === 'sending') return;
      // A lista pedida antes já nasce velha.
      latest.current += 1;
      setAsking(false);
      setNotice(null);
      showDeed({ deed: next, state: 'sending' });
      receiveDeed(next, await askDeed(controller, next));
    },
    [controller, receiveDeed, showDeed],
  );

  const again = useCallback(async () => {
    const before = current.current;
    if (before?.state === 'silent') await act(before.deed);
  }, [act]);

  const drop = useCallback(async () => {
    const before = current.current;
    if (before?.state !== 'silent') return;
    const { deed: asked } = before;
    const account = (await reload())?.players.find(({ id }) => id === asked.player);
    // Enquanto a lista vinha, a pessoa já foi para outra coisa.
    if (current.current !== before) return;
    const arrived = asked.kind === 'send' && account?.letters.some(({ id }) => id === asked.letter.id) === true;
    showDeed(arrived ? { deed: asked, state: 'done' } : null);
  }, [reload, showDeed]);

  const hide = useCallback(() => setHidden(true), []);

  return { page, now, hidden, failed, asking, notice, arrivals, open, deed, turn, retry, toggle, act, again, leave, drop, hide };
}
