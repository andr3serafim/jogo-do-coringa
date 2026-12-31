// O cartão único da dica e do balão (spec `2026-12-02-botao-barrado-balao-design.md` §6.2 e §7): as marcas do Coringa, o cadeado da carta
// que fica, a jogada recusada no Equipar, o balão da mão e os botões barrados usam este desenho. A dica (mouse e foco) é o cartão menor,
// sem bico e parado; o balão (clique, toque, Enter) tem o bico no lado do botão e entra com a gelatina (`styles.css`, `tip-gelatina`).
// Fica preso à tela pela caixa da âncora, embaixo ou em cima dela, sem sair pelos lados, e escondido do leitor de tela: quem o abre já diz
// o texto no nome ou na descrição. Desenha no `body` (os campos rolam por dentro e o cortariam); dentro de um `<dialog>` modal, no próprio
// diálogo, porque no `body` ficaria atrás dele.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useAnim } from '../anim/context.ts';
import { useMenuMotion } from '../menu/menu-theme.tsx';

export type TipKind = 'dica' | 'balao';
type TipSide = 'acima' | 'abaixo';

export interface TipCardProps {
  /** O elemento a que o cartão se prende. */
  anchor: RefObject<HTMLElement | null>;
  kind: TipKind;
  text: string;
  /** O título em caixa alta (o nome da marca). */
  name?: string;
  /** O que vem embaixo do texto (as cartas da combinação, no balão da jogada). Com ele, o cartão é mais largo. */
  foot?: ReactNode;
  /** O lado preferido; sem espaço nele, o cartão vai para o outro. */
  prefer?: TipSide;
}

/** A distância do cartão à âncora e à borda da tela. */
const GAP = 8;
/** O mínimo entre a ponta do bico e a quina do cartão. */
const BEAK_MARGIN = 12;

interface Place {
  left: number;
  top: number;
  side: TipSide;
  /** Onde fica o centro da âncora, medido da esquerda do cartão. */
  beak: number;
}

const LOOK: Record<TipKind, string> = {
  dica: 'px-2.5 py-1.5 text-xs',
  balao: 'px-3 py-2 text-sm font-bold',
};

export function TipCard({ anchor: anchorRef, kind, text, name, foot, prefer = 'abaixo' }: TipCardProps): ReactNode {
  const anim = useAnim();
  const motion = useMenuMotion();
  const still = anim.reduced || motion.reduced;
  const card = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<Element | null>(null);
  const [place, setPlace] = useState<Place | null>(null);

  useLayoutEffect(() => {
    const el = anchorRef.current;
    if (el) setHost(el.closest('dialog') ?? el.ownerDocument.body);
  }, [anchorRef]);

  useLayoutEffect(() => {
    const at = anchorRef.current?.getBoundingClientRect();
    const el = card.current;
    if (!at || !el) return;
    // A caixa do layout, sem a escala da animação.
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const below = at.bottom + GAP;
    const above = at.top - GAP - height;
    const fitsBelow = below + height <= window.innerHeight - GAP;
    const side: TipSide = prefer === 'abaixo' ? (fitsBelow ? 'abaixo' : 'acima') : above >= GAP ? 'acima' : 'abaixo';
    const center = at.left + at.width / 2;
    const left = Math.min(Math.max(GAP, center - width / 2), Math.max(GAP, window.innerWidth - GAP - width));
    const beak = Math.min(Math.max(BEAK_MARGIN, center - left), Math.max(BEAK_MARGIN, width - BEAK_MARGIN));
    setPlace({ left, top: side === 'abaixo' ? below : Math.max(GAP, above), side, beak });
  }, [anchorRef, host, kind, text, name, prefer]);

  if (host === null) return null;
  const side = place?.side ?? prefer;
  const style: CSSProperties = place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: 'hidden' };
  if (place) (style as Record<string, string>)['--bico-x'] = `${place.beak}px`;

  return createPortal(
    <div
      ref={card}
      data-dica-marca=""
      data-tipo={kind}
      data-lado={side}
      data-parado={still ? '' : undefined}
      aria-hidden="true"
      className={`marca-dica pointer-events-none fixed z-50 w-max ${foot ? 'tip-ajuda max-w-[264px]' : 'max-w-[230px]'} rounded-[4px] border-2 border-tinta bg-papel text-center font-texto leading-snug text-tinta shadow-[3px_3px_0_var(--color-tinta)] ${LOOK[kind]} ${kind === 'balao' && place ? 'tip-balao' : ''}`}
      style={style}
    >
      {name ? <span className="block font-bold uppercase tracking-[0.04em]">{name}</span> : null}
      <span className={`${name ? 'mt-0.5 ' : ''}block`}>{text}</span>
      {foot}
      {kind === 'balao' ? (
        <span
          data-bico=""
          className={`absolute left-[calc(var(--bico-x,50%)-7px)] size-2.5 rotate-45 border-tinta bg-papel ${side === 'abaixo' ? '-top-[7px] border-l-2 border-t-2' : '-bottom-[7px] border-b-2 border-r-2'}`}
        />
      ) : null}
    </div>,
    host,
  );
}
