// As cartas de quem está na conta, para a tela do correio: pede quando ela abre e pega um presente por vez. O número do envelope se acerta assim
// que a resposta chega, também com a tela já fechada.
import { useCallback, useEffect, useRef, useState } from 'react';
import { askGift, askLetters, type MailAnswer } from '../../app/letters.ts';
import { giftWaits, type Mail } from '../../model/mail.ts';
import { useAccount } from '../account-context.ts';
import { useMail } from '../mail-context.ts';

export interface LettersState {
  /** `null`: ainda não chegou, ou não houve resposta (`failed`). */
  mail: Mail | null;
  failed: boolean;
  /** As que eram novas nesta visita. */
  fresh: ReadonlySet<string>;
  /** A carta cujo presente se está pegando. */
  taking: string | null;
  /** A última que se tentou pegar, e se deu certo. */
  last: { id: string; ok: boolean } | null;
  ask: () => Promise<void>;
  take: (id: string) => Promise<void>;
}

export function useLetters(): LettersState {
  const { controller } = useAccount();
  const { store } = useMail();
  const [state, setState] = useState<Pick<LettersState, 'mail' | 'failed' | 'fresh'>>({ mail: null, failed: false, fresh: new Set() });
  const [taking, setTaking] = useState<string | null>(null);
  const [last, setLast] = useState<LettersState['last']>(null);
  /** O pedido que vale: a resposta de um mais velho não desfaz a de um mais novo. */
  const latest = useRef(0);
  const busy = useRef(false);

  const receive = useCallback(
    (answer: MailAnswer, turn: number) => {
      if (answer.kind === 'blocked') store?.noteBlock(true);
      if (answer.kind !== 'mail') {
        if (turn === latest.current) setState((before) => ({ ...before, failed: before.mail === null }));
        return;
      }
      const { mail } = answer;
      // A primeira resposta é a única que diz o que era novo: ela soma também quando chega atrasada (a tela montada duas vezes pede duas).
      const news = mail.letters.filter(({ read }) => !read).map(({ id }) => id);
      const current = turn === latest.current;
      // As que ela trouxe já estão lidas: só esperam as que ainda têm presente.
      if (current) store?.noteCount(mail.letters.filter(giftWaits).length);
      setState((before) => ({
        mail: current ? mail : before.mail,
        failed: current ? false : before.failed,
        fresh: new Set([...before.fresh, ...news]),
      }));
    },
    [store],
  );

  const ask = useCallback(async () => {
    if (controller === null) return;
    const turn = ++latest.current;
    receive(await askLetters(controller), turn);
  }, [controller, receive]);

  useEffect(() => void ask(), [ask]);

  const take = useCallback(
    async (id: string) => {
      if (controller === null || busy.current) return;
      busy.current = true;
      setTaking(id);
      setLast(null);
      const turn = ++latest.current;
      const answer = await askGift(controller, id);
      busy.current = false;
      receive(answer, turn);
      setTaking(null);
      setLast({ id, ok: answer.kind === 'mail' });
    },
    [controller, receive],
  );

  return { ...state, taking, last, ask, take };
}
