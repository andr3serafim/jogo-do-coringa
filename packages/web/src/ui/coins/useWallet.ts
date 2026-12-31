// A carteira de quem está na conta, para a Jornada, a coleção e a loja: pede quando a tela abre e quando o dia vira, vira a Carta e compra. O saldo e o
// ponto do Início se acertam assim que a resposta chega; a tela também, menos na Carta: aí, só quando ela acaba de girar (`keep`).
import { useCallback, useEffect, useRef, useState } from 'react';
import { askBuy, type Bought } from '../../app/shop.ts';
import { askTurn, askWallet } from '../../app/wallet.ts';
import type { Turn, Wallet } from '../../model/wallet.ts';
import { useAccount } from '../account-context.ts';
import { useProgress } from '../progress-context.ts';

/** O máximo do `setTimeout`: acima disso, ele dispara na hora. */
const TIMER_LIMIT_MS = 2 ** 31 - 1;
/** Uma folga, para o banco já estar no dia novo. */
const NEXT_DAY_DELAY_MS = 1_000;

export interface WalletState {
  status: 'loading' | 'ready' | 'failed';
  wallet: Wallet | null;
  /** Pergunta de novo. Sem resposta, a carteira que havia fica. */
  ask: () => Promise<void>;
  /** Vira a carta deste número; `null`: sem resposta. A tela segue como está até o `keep`. */
  turn: (card: number) => Promise<Turn | null>;
  keep: (wallet: Wallet) => void;
  /** Compra o item pelo preço que a pessoa viu; `null`: sem resposta, e não se sabe se a compra entrou. */
  buy: (item: string, price: number) => Promise<Bought | null>;
}

/** `on`: os guizos estão ligados; desligados, ninguém pergunta nada. */
export function useWallet(on: boolean): WalletState {
  const { controller } = useAccount();
  const { store } = useProgress();
  const [state, setState] = useState<Pick<WalletState, 'status' | 'wallet'>>({ status: 'loading', wallet: null });
  /** O pedido que vale: a resposta de um mais velho não desfaz a de um mais novo. */
  const latest = useRef(0);

  const ask = useCallback(async () => {
    if (controller === null) return;
    const mine = ++latest.current;
    const wallet = await askWallet(controller);
    if (mine !== latest.current) return;
    if (wallet !== null) store?.noteWallet(wallet);
    setState((before) => (wallet !== null ? { status: 'ready', wallet } : before.wallet === null ? { status: 'failed', wallet: null } : before));
  }, [controller, store]);

  const turn = useCallback(
    async (card: number) => {
      if (controller === null) return null;
      latest.current++;
      const turned = await askTurn(controller, card);
      // Já aqui: a pessoa pode sair da tela com a carta ainda girando.
      if (turned !== null) store?.noteWallet(turned.wallet);
      return turned;
    },
    [controller, store],
  );

  const keep = useCallback((wallet: Wallet) => {
    latest.current++;
    setState({ status: 'ready', wallet });
  }, []);

  const buy = useCallback(
    async (item: string, price: number) => {
      if (controller === null) return null;
      latest.current++;
      const bought = await askBuy(controller, item, price);
      if (bought === null) {
        // Também é assim que se descobre que os guizos foram desligados.
        void store?.refresh();
      } else {
        store?.noteWallet(bought.wallet);
        keep(bought.wallet);
      }
      return bought;
    },
    [controller, store, keep],
  );

  useEffect(() => {
    if (on) void ask();
  }, [on, ask]);

  // Quando o dia vira com a tela aberta. Uma vez por dia do banco: com o relógio do aparelho adiantado, `next` já passou e volta igual.
  const next = state.wallet?.card?.next;
  useEffect(() => {
    if (next === undefined) return;
    const wait = Math.max(Date.parse(next) - Date.now(), 0) + NEXT_DAY_DELAY_MS;
    if (wait > TIMER_LIMIT_MS) return;
    const timer = setTimeout(() => void ask(), wait);
    return () => clearTimeout(timer);
  }, [next, ask]);

  return { ...state, ask, turn, keep, buy };
}
