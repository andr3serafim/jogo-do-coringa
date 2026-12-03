// O `<dialog>` modal nativo que o menu, o resumo das regras, a confirmação de desistir e o painel de fim usam (spec §7):
// o navegador prende o foco dentro, deixa o resto da página inerte e devolve o foco a quem o tinha ao fechar.
//
// Fica sempre montado, e `showModal()`/`close()` seguem `open`. O conteúdo só existe aberto (como no cemitério), para a
// árvore de acessibilidade e os testes não verem diálogo fechado. O Esc também é tratado aqui (`preventDefault` + `onClose`),
// para valer igual onde o diálogo nativo não fecha sozinho, e marca o evento como tratado para o Esc da escolha da mão não
// agir junto. Vários diálogos empilhados (menu → regras) são irmãos na árvore, nunca filhos: o Esc de um não chega ao outro.
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';

export interface ModalProps {
  open: boolean;
  /** Quem usa quer fechar: o Esc, ou um fechamento que não foi nosso (o voltar do Android, o navegador). Os botões do conteúdo chamam o próprio. */
  onClose: () => void;
  /** O id do título. */
  labelledBy: string;
  /** O id do texto que descreve o diálogo (lido junto com o título ao abrir). */
  describedBy?: string;
  className?: string;
  /** Sem a moldura de papel (a borda, o fundo e o respiro): quem usa desenha a própria (a Faixa de feira do fim de partida). */
  framed?: boolean;
  /**
   * O clique ou toque no fundo escuro, fora da moldura, fecha (o menu da partida, decisoes.md 2026-11-30 (4), como a gaveta do histórico).
   * O `::backdrop` entrega o clique ao próprio `<dialog>`; o respiro de papel da moldura também é dele, então só conta o clique fora da
   * caixa. O clique do teclado (Enter, espaço) cai num botão de dentro, nunca no `<dialog>`. O toque também tem de **começar** no fundo:
   * o clique que desce num item e sobe no fundo (arrastar para desistir, selecionar texto) cai no `<dialog>` e não fecha.
   */
  closeOnBackdrop?: boolean;
  children: ReactNode;
}

const BASE = 'm-auto max-h-[85dvh] select-text overflow-y-auto backdrop:bg-tinta/70';
const FRAME = 'border-4 border-tinta bg-papel p-5 text-tinta';

export function Modal({
  open,
  onClose,
  labelledBy,
  describedBy,
  className = 'w-[min(92vw,34rem)]',
  framed = true,
  closeOnBackdrop = false,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  /**
   * Quantos `close()` nossos ainda esperam o evento `close` correspondente. No navegador esse evento vem numa tarefa
   * depois de `close()`. Sob o `<StrictMode>` (o `pnpm dev`) o React monta, desmonta e monta de novo os efeitos: o
   * diálogo fecha na limpeza simulada e reabre logo em seguida, e o `close` atrasado chegaria com ele aberto de novo e
   * o fecharia pela mão do pai (o painel de fim se recolheria sozinho). O `close` que nós mesmos pedimos não é um
   * pedido de quem usa: só os que vêm de fora (o voltar do Android, o navegador) chamam `onClose`.
   */
  const ownCloses = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      ownCloses.current += 1;
      el.close();
    }
  }, [open]);

  // Desmontar com o diálogo aberto o fecha, para o navegador soltar o fundo. O elemento é guardado aqui: na limpeza
  // o React já soltou a `ref`.
  useEffect(() => {
    const el = ref.current;
    const own = ownCloses;
    return () => {
      if (el?.open) {
        own.current += 1;
        el.close();
      }
    };
  }, []);

  const onNativeClose = () => {
    if (ownCloses.current > 0) {
      ownCloses.current -= 1;
      return;
    }
    // Reaberto desde então (outro `showModal` antes de o evento chegar): não há o que fechar.
    if (ref.current?.open) return;
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Já tratado antes de chegar aqui (a dica ou o balão aberto dentro do diálogo): o primeiro Esc fecha só o cartão.
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    onClose();
  };

  /** O toque começou no fundo, fora da moldura. */
  const downOnBackdrop = useRef(false);
  const onBackdrop = (event: MouseEvent<HTMLDialogElement>): boolean => {
    if (event.target !== event.currentTarget) return false;
    const box = event.currentTarget.getBoundingClientRect();
    return !(event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom);
  };
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    downOnBackdrop.current = onBackdrop(event);
  };
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    const started = downOnBackdrop.current;
    downOnBackdrop.current = false;
    if (started && onBackdrop(event)) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClose={onNativeClose}
      onKeyDown={onKeyDown}
      onPointerDown={closeOnBackdrop ? onPointerDown : undefined}
      onClick={closeOnBackdrop ? onClick : undefined}
      className={`${BASE} ${framed ? FRAME : 'border-0 bg-transparent p-0'} ${className}`}
    >
      {open ? children : null}
    </dialog>
  );
}
