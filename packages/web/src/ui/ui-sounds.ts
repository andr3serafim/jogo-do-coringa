// Os sons da interface (spec dos sons premium §5.4 e §5.5): o foco numa carta da mão ou num botão de jogada (`ui-foco`) e o clique num
// botão (`ui-clique`). Um ouvinte só, no `document`, em vez de um em cada componente: a interface não sabe que soa.
//
// Contra a fadiga, o foco é contido: só o mouse (o toque não tem foco a anunciar) e o Tab (o foco que o código move, como o foco automático
// depois de uma jogada, é mudo); no máximo um a cada 80 ms (o cursor varrendo a mão é um toque só); e o mesmo elemento só soa de novo
// depois de o ponteiro sair dele.
import type { SoundApi } from './sound-context.ts';

/** O que pode receber foco com som: a carta da mão e o botão de jogada (`TileButton`). */
const FOCUSABLE = '[data-mao] [data-card-id], .carimbo-botao';
/** O intervalo mínimo entre dois sons de foco, em ms. */
const FOCUS_GAP_MS = 80;
/** Até quanto depois do Tab o foco conta como dele, em ms. */
const TAB_WINDOW_MS = 100;

const enabled = (element: Element): boolean =>
  !(element as HTMLButtonElement).disabled && element.getAttribute('aria-disabled') !== 'true';

const focusTarget = (node: EventTarget | null): Element | null => {
  const element = node instanceof Element ? node.closest(FOCUSABLE) : null;
  return element !== null && enabled(element) ? element : null;
};

/** Passa a tocar os sons da interface em `target`; devolve a função que tira os ouvintes. */
export function attachUiSounds(target: Document, sound: Pick<SoundApi, 'play'>, now: () => number = () => performance.now()): () => void {
  let lastFocusAt = -Infinity;
  let lastTabAt = -Infinity;
  /** O elemento sob o ponteiro: enquanto ele não sai, não soa de novo. */
  let hovered: Element | null = null;

  const focusSound = () => {
    const at = now();
    if (at - lastFocusAt < FOCUS_GAP_MS) return;
    lastFocusAt = at;
    sound.play('ui-foco');
  };
  const onPointerOver = (event: Event) => {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    const element = focusTarget(event.target);
    if (element === hovered) return;
    hovered = element;
    if (element !== null) focusSound();
  };
  const onPointerOut = (event: Event) => {
    const next = (event as PointerEvent).relatedTarget;
    if (hovered !== null && !(next instanceof Node && hovered.contains(next))) hovered = null;
  };
  const onKeyDown = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Tab') lastTabAt = now();
  };
  const onFocusIn = (event: Event) => {
    if (now() - lastTabAt > TAB_WINDOW_MS) return;
    if (focusTarget(event.target) !== null) focusSound();
  };
  const onClick = (event: Event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    // A carta da mão já tem o som da jogada (`carta`).
    if (button === null || !enabled(button) || button.closest('[data-mao]') !== null) return;
    sound.play('ui-clique');
  };

  const listeners: Array<[string, (event: Event) => void]> = [
    ['pointerover', onPointerOver],
    ['pointerout', onPointerOut],
    ['keydown', onKeyDown],
    ['focusin', onFocusIn],
    ['click', onClick],
  ];
  for (const [type, listener] of listeners) target.addEventListener(type, listener, { passive: true });
  return () => {
    for (const [type, listener] of listeners) target.removeEventListener(type, listener);
  };
}
