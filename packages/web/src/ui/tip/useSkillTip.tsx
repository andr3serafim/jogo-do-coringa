// O balão do botão de jogada especial (pedido do autor, 2026-12-31): o que ela faz e as cartas que pede. No celular, segurar o botão o abre, e
// soltar não lança a jogada; no PC, parar o mouse em cima ou chegar pelo teclado. Ele fica até o próximo toque fora, para dar tempo de ler. Um
// por vez com as outras dicas da mesa (`mark-tip.ts`); o id começa em `barrado-` para a mesa o fechar quando chega um `state` de época nova.
import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { asksLabel, type SkillHelp } from '../../model/skill-help.ts';
import { Card } from '../cards/Card.tsx';
import { LockIcon } from '../table/icons.tsx';
import { currentTip, openTip } from '../table/mark-tip.ts';
import { useMarkTip } from '../table/useMarkTip.ts';
import { TipCard } from './TipCard.tsx';

type ButtonEvent = MouseEvent<HTMLButtonElement>;
type ButtonPointer = PointerEvent<HTMLButtonElement>;

/** Quanto segurar até o balão abrir: mais que um toque, menos que o menu do sistema (~500 ms). */
export const SKILL_HOLD_MS = 380;
/** O mouse que só passa por cima não abre nada. */
export const SKILL_HOVER_MS = 180;
/** Andou mais que isto: é rolagem, não é segurar. */
const MOVE_PX = 10;

interface SkillTipOptions {
  /** `undefined`: o botão não tem balão. */
  help: SkillHelp | undefined;
  /** O motivo da regra que barra o botão agora; `null` com ele aceso. */
  reason: string | null;
  /** A trava curta (`disabled`): fecha o balão, porque o botão não recebe mais a saída do mouse. */
  locked: boolean;
  anchorRef: RefObject<HTMLButtonElement | null>;
  onClick: ((event: ButtonEvent) => void) | undefined;
}

export function useSkillTip({ help, reason, locked, anchorRef, onClick }: SkillTipOptions) {
  const id = `barrado-${useId()}`;
  // Escolher a carta pelo teclado leva o foco à primeira jogada, e a dica abre sozinha: um Esc só ainda desfaz a escolha.
  const { open, kind, handlers } = useMarkTip(id, anchorRef, true);
  const wait = useRef<{ timer: number; x: number; y: number } | null>(null);
  /** O toque virou segurar: o clique que vem ao soltar não lança a jogada. */
  const held = useRef(false);
  /** O toque curto num barrado mostra só o motivo; segurar, o mouse e o teclado, tudo. */
  const [brief, setBrief] = useState(false);

  const stop = () => {
    if (wait.current) window.clearTimeout(wait.current.timer);
    wait.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (!locked) return;
    stop();
    if (currentTip() === id) openTip(null);
  }, [locked, id]);

  if (!help) return { open: false, handlers: null, tip: null };

  const after = (ms: number, event: ButtonPointer, run: () => void) => {
    stop();
    const timer = window.setTimeout(() => {
      wait.current = null;
      setBrief(false);
      run();
    }, ms);
    wait.current = { timer, x: event.clientX, y: event.clientY };
  };

  const on = {
    onPointerEnter: (event: ButtonPointer) => {
      if (event.pointerType === 'mouse') after(SKILL_HOVER_MS, event, () => handlers.onPointerEnter(event));
    },
    onPointerLeave: (event: ButtonPointer) => {
      stop();
      handlers.onPointerLeave(event);
    },
    onPointerDown: (event: ButtonPointer) => {
      held.current = false;
      stop();
      if (event.pointerType === 'mouse') return;
      after(SKILL_HOLD_MS, event, () => {
        held.current = true;
        // Já aberto (o motivo, no barrado), ele só cresce.
        if (currentTip() !== id) handlers.onClick();
      });
    },
    onPointerMove: (event: ButtonPointer) => {
      const from = wait.current;
      if (from && event.pointerType !== 'mouse' && Math.hypot(event.clientX - from.x, event.clientY - from.y) > MOVE_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    // O menu do sistema no toque longo (Android) tomaria o lugar do balão.
    onContextMenu: (event: ButtonEvent) => {
      if (wait.current || held.current) event.preventDefault();
    },
    // Só o foco do teclado: o do toque e do clique é do gesto.
    onFocus: (event: FocusEvent<HTMLButtonElement>) => {
      if (!event.target.matches(':focus-visible')) return;
      setBrief(false);
      handlers.onFocus(event);
    },
    onBlur: handlers.onBlur,
    onClick: (event: ButtonEvent) => {
      stop();
      // `detail` 0 é o Enter e o espaço: o teclado nunca vem de segurar o dedo.
      const fromHold = held.current && event.detail !== 0;
      held.current = false;
      if (fromHold) return;
      if (reason !== null) {
        setBrief(true);
        handlers.onClick();
        return;
      }
      if (currentTip() === id) openTip(null);
      onClick?.(event);
    },
  };

  const card = { anchor: anchorRef, kind, prefer: 'acima' } as const;
  let tip: ReactNode = null;
  if (open) {
    tip =
      brief && reason !== null ? (
        <TipCard {...card} text={reason} />
      ) : (
        <TipCard {...card} name={help.name} text={help.effect} foot={<SkillAsks help={help} reason={reason} />} />
      );
  }
  return { open, handlers: on, tip };
}

/** O pé do balão: as cartas pedidas, desenhadas, e o motivo quando a jogada está barrada. */
function SkillAsks({ help, reason }: { help: SkillHelp; reason: string | null }) {
  return (
    <>
      <span className="ajuda-pede">
        <span className="ajuda-rotulo">{asksLabel(help)}</span>
        {help.cards ? (
          <span className="ajuda-cartas">
            {help.cards.map((kind, i) => (
              <span key={i} data-ajuda-carta={kind} className="ajuda-carta">
                {i > 0 ? <b>+</b> : null}
                <Card card={{ id: `ajuda-${i}`, kind, suit: i % 2 === 0 ? 'espadas' : 'copas' }} size="mini" animated={false} ghost />
              </span>
            ))}
          </span>
        ) : (
          <span className="font-bold">{help.asks}</span>
        )}
      </span>
      {reason !== null ? (
        <span data-ajuda-motivo="" className="ajuda-motivo">
          <LockIcon className="size-3.5" />
          {reason}
        </span>
      ) : null}
    </>
  );
}
