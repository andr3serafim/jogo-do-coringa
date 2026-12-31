// A troca da moldura e do título: vale na tela na hora, e o banco a guarda. Um pedido por vez em cada lugar: soltos, poderiam chegar a ele fora de
// ordem. O toque que vem com um no ar espera, e só o último sai.
import { useCallback, useRef, useState } from 'react';
import type { WearSlot } from '../../app/account.ts';
import { askWear } from '../../app/wear.ts';
import type { Worn } from '../../model/progress.ts';
import { useAccount } from '../account-context.ts';
import { useProgress } from '../progress-context.ts';

export interface WearState {
  /** O que a tela mostra: o que o banco disse por último, com as trocas que ainda não voltaram dele. */
  shown: Worn;
  /** A última troca não se guardou, e a tela voltou à de antes. */
  failed: boolean;
  wear: (slot: WearSlot, item: string | null) => void;
}

/** `worn`: o que o banco disse por último. */
export function useWear(worn: Worn): WearState {
  const { controller } = useAccount();
  const { store } = useProgress();
  const [ahead, setAhead] = useState<Partial<Worn>>({});
  const [failed, setFailed] = useState(false);
  /** Os lugares com um pedido no ar, e o toque que espera por ele, se houver. */
  const flying = useRef(new Map<WearSlot, { item: string | null } | null>());

  const send = useCallback(
    async (slot: WearSlot, first: string | null) => {
      if (controller === null) return;
      const owner = controller.getSnapshot()?.id;
      let next: { item: string | null } | null = { item: first };
      let kept = false;
      while (next !== null) {
        const { item }: { item: string | null } = next;
        flying.current.set(slot, null);
        const answer = await askWear(controller, slot, item);
        kept = answer?.[slot] === item;
        // Só o lugar pedido: o outro pode ter um pedido no ar, e o que esta resposta diz dele já ser velho.
        const now = store?.getSnapshot().progress?.worn;
        if (answer !== null && now !== undefined) store?.noteWorn({ ...now, [slot]: answer[slot] });
        // Trocou a conta no caminho: o toque que esperava era da outra.
        next = controller.getSnapshot()?.id === owner ? (flying.current.get(slot) ?? null) : null;
      }
      flying.current.delete(slot);
      setAhead((before) => {
        const after = { ...before };
        delete after[slot];
        return after;
      });
      if (!kept) setFailed(true);
    },
    [controller, store],
  );

  const wear = useCallback(
    (slot: WearSlot, item: string | null) => {
      setFailed(false);
      setAhead((before) => ({ ...before, [slot]: item }));
      if (flying.current.has(slot)) flying.current.set(slot, { item });
      else void send(slot, item);
    },
    [send],
  );

  return { shown: { ...worn, ...ahead }, failed, wear };
}
