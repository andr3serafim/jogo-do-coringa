// Mandar o link da sala a um amigo: pela folha do aparelho, ou copiado. Se nenhum dos dois dá certo, o link aparece para copiar à mão.
import { useState } from 'react';
import { COPY_BY_HAND, SHARE_BY_HAND, SHARE_TITLE } from '../../model/invite-copy.ts';
import { copyText } from '../clipboard.ts';

function isAbort(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

export const canShare = (): boolean => 'share' in navigator;

interface Outcome {
  text: string;
  failed: boolean;
}

export interface Send {
  outcome: Outcome | null;
  link: string;
  /** Copia `content` e, se deu, mostra `done`. */
  copy: (content: string, done: string) => Promise<void>;
  /** Só na resposta a um toque: o navegador recusa fora dela. */
  share: (text: string) => Promise<void>;
}

export function useSend(link: string): Send {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  return {
    outcome,
    link,
    async copy(content, done) {
      setOutcome((await copyText(content)) ? { text: done, failed: false } : { text: COPY_BY_HAND, failed: true });
    },
    async share(text) {
      try {
        await navigator.share({ title: SHARE_TITLE, text, url: link });
        setOutcome(null);
      } catch (error) {
        // Fechar a folha sem escolher ninguém não é erro.
        if (!isAbort(error)) setOutcome({ text: SHARE_BY_HAND, failed: true });
      }
    },
  };
}

/** Como foi. A região fica sempre montada: criada já cheia, pode não ser lida. */
export function SendOutcome({ send: { outcome, link } }: { send: Send }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {outcome === null ? null : <p className="font-bold">{outcome.text}</p>}
      {outcome?.failed ? <p className="mt-1 select-all break-all">{link}</p> : null}
    </div>
  );
}
