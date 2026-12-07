// As marcas do Coringa só com a figura (decisoes.md 2026-11-23 (8) a (10); spec `2026-11-23-cura-placas-historico-design.md` §5): no lugar
// da placa com o nome e a linha, o medalhão (36 px; 44 px no PC) com a figura e os gestos lentos de antes (a cruz da cura que bate, a alma
// da Ressurreição; o selo com o número). Ele é um botão: o nome acessível diz o nome e o que a marca faz ("Cura passiva: a sua Defesa que
// cai vira vida"; na Ressurreição, o número visível do selo vai no nome, WCAG 2.5.3). A dica (o mesmo texto, num cartão de papel com
// contorno de tinta e sombra dura) abre ao passar o mouse e ao focar pelo teclado, e vira balão ao clicar ou tocar (`useMarkTip`,
// `ui/tip/TipCard.tsx`); uma por vez (`mark-tip.ts`). Fica escondida do leitor de tela: o nome do botão já diz tudo.
import { useRef, type ReactNode } from 'react';
import type { PlateKind } from '../../model/copy.ts';
import { useAnim } from '../anim/context.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { useMarkTip } from './useMarkTip.ts';

export type MarkKind = PlateKind | 'mausoleu';

/**
 * O disco do medalhão, na cor da marca: as fortes (os Absolutos) no ouro. Do tamanho do disco de ouro do ataque de quem lidera
 * (`decisoes.md` 2026-11-23 (11); 24 px no celular, o mínimo de alvo de toque, e 32 px no PC); a cura leva o acabamento dele em verde
 * (`.marca-cura`, no `styles.css`).
 */
const DISK: Record<MarkKind, string> = {
  cura: 'marca-cura',
  res: 'bg-tinta',
  defesa: 'bg-ouro',
  fortaleza: 'bg-tinta',
  ataque: 'bg-ouro',
  reflect: 'bg-tinta',
  mausoleu: 'bg-tinta',
};

export interface MarkFigureProps {
  kind: MarkKind;
  /** Único na mesa (o dono e a marca): a dica aberta é uma só. */
  id: string;
  /** O nome que a dica mostra e o começo do nome acessível ("Cura passiva"; na Ressurreição, com o número: "2 Ressurreições disponíveis"). */
  name: string;
  /** A linha do que a marca faz, do lado de quem a vê (`plateLine`). */
  does: string;
  icon: ReactNode;
  /** O número do selo (só na Ressurreição). */
  count?: number;
}

export function MarkFigure({ kind, id, name, does, icon, count }: MarkFigureProps) {
  const { reduced } = useAnim();
  const button = useRef<HTMLButtonElement>(null);
  const { open, kind: tip, handlers } = useMarkTip(id, button);

  return (
    <button
      ref={button}
      type="button"
      data-marca={kind}
      aria-label={`${name}: ${does}`}
      aria-expanded={open}
      className={`marca-medalhao relative grid size-6 shrink-0 cursor-help place-items-center rounded-full border-2 border-tinta pc:size-8 ${DISK[kind]}`}
      {...handlers}
    >
      <span aria-hidden="true" data-gesto={!reduced && kind === 'cura' ? 'cura' : undefined} className="grid place-items-center">
        {icon}
      </span>
      {!reduced && kind === 'cura' ? (
        <span aria-hidden="true" data-gesto-mais className="absolute -top-1.5 right-0 font-texto text-[11px] font-extrabold leading-none text-cura">
          +
        </span>
      ) : null}
      {!reduced && kind === 'res' ? (
        <span aria-hidden="true" data-gesto="alma" className="absolute left-1/2 top-0.5 h-2.5 w-2 -translate-x-1/2 rounded-[1px] border border-tinta bg-papel" />
      ) : null}
      {count !== undefined ? (
        <span
          aria-hidden="true"
          data-selo
          className="absolute -bottom-1.5 -right-2 grid size-[15px] place-items-center rounded-full border-[1.5px] border-tinta bg-ouro font-texto text-[10px] font-extrabold leading-none tabular-nums text-tinta"
        >
          {count}
        </span>
      ) : null}
      {open ? <TipCard anchor={button} kind={tip} name={name} text={does} /> : null}
    </button>
  );
}
