// "Compra extra +1" (pedido do autor, 2026-12-22): o aviso de quem ganhou a compra, aberto sobre o monte quando o fio de luz da trinca chega nele.
// Só para o dono. Ele passa do fim da batida e segue por cima das seguintes (o dano do Roubo, a cura) e da jogada do oponente logo depois
// do Equipar (regras 23); o pulo o mostra na hora, e usar ou perder a compra o tira. Com movimento reduzido, só aparece e some. O leitor de tela lê o ganho no histórico.
import type { PlayerId } from '@coringa/engine';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EXTRA_NOTE_MS, extraAt } from '../../model/extra-motion.ts';
import { EXTRA_DRAW_LABEL } from '../../model/resurrection-copy.ts';
import type { Beat } from '../../model/timeline.ts';
import type { Run } from './useBeatPlayer.ts';

export interface ExtraDrawNoteProps {
  run: Run;
  beat: Beat | null;
  me: PlayerId;
  cut: boolean;
}

interface Noted {
  run: Run;
  beat: Beat;
  /** Um número por aviso: dois seguidos são dois textos, cada um com a animação dele. */
  id: number;
}

const EDGE_PX = 8;

/** A linha do tempo `run`, que veio depois do ganho, ainda o deixa no ar: ao vivo, sem usar a compra e com ela de pé. */
function outlives(run: Run, me: PlayerId): boolean {
  if (run.catchUp || run.state === null || run.state.resync) return false;
  return (run.state.view.self.extraDraws ?? []).length > 0 && !run.beats.some(({ event }) => event.type === 'ExtraDrawn' && event.player === me);
}

export function ExtraDrawNote({ run, beat, me, cut }: ExtraDrawNoteProps) {
  const earned = (b: Beat | null | undefined): b is Beat => b?.event.type === 'ExtraDrawEarned' && b.event.player === me;
  const now = run.catchUp ? null : earned(beat) ? beat : cut ? (run.beats.findLast(earned) ?? null) : null;
  const [queued, setQueued] = useState<Noted | null>(null);
  const [shown, setShown] = useState<Noted | null>(null);
  const over = (noted: Noted | null) => noted !== null && noted.run !== run && !outlives(run, me);
  if (now !== null && queued?.beat !== now) setQueued({ run, beat: now, id: (queued?.id ?? 0) + 1 });
  else if (over(queued)) setQueued(null);
  if (over(shown)) setShown(null);
  const seen = useRef<Noted | null>(null);
  const waitMs = cut || queued === null ? 0 : extraAt(queued.beat.durationMs).deck;
  useEffect(() => {
    if (queued === null || seen.current === queued) return;
    const timer = window.setTimeout(() => {
      seen.current = queued;
      setShown(queued);
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [queued, waitMs]);
  useEffect(() => {
    if (shown === null) return;
    const timer = window.setTimeout(() => setShown(null), EXTRA_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);
  return shown !== null ? <Note key={shown.id} /> : null;
}

/** O texto, centrado no monte e sem sair da mesa. */
function Note() {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.closest('[data-palco]');
    const pile = stage?.querySelector('[data-monte] .monte-pilha')?.getBoundingClientRect();
    if (!el || !stage || !pile) return;
    const area = stage.getBoundingClientRect();
    const half = el.offsetWidth / 2 + EDGE_PX;
    const x = pile.left + pile.width / 2 - area.left;
    el.style.left = `${Math.max(half, Math.min(area.width - half, x))}px`;
    el.style.top = `${pile.top - area.top}px`;
  }, []);
  return (
    <p ref={ref} aria-hidden="true" data-ganho-compra className="ganho-compra" style={{ animationDuration: `${EXTRA_NOTE_MS}ms` }}>
      {EXTRA_DRAW_LABEL} <strong>+1</strong>
    </p>
  );
}
