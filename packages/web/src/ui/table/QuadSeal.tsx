// O selo da quadra ao lado do total (pedido do autor, 2026-12-11, Q3): no lugar do "QUADRA +3" em texto, um disco de ouro com as quatro
// cartas e o "+3" em ouro. É um botão com a dica e o balão das marcas da mesa (`useMarkTip`, `TipCard`): o nome diz o bônus e a fileira, e o
// texto explica a regra com as cartas que a fileira tem. A quadra que acabou de se formar leva o "novo" até o jogador olhar.
import { useRef } from 'react';
import { quadSealName, quadSealText } from '../../model/copy.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { QuadIcon } from './icons.tsx';
import { NovoChip } from './NovoChip.tsx';
import { useMarkTip } from './useMarkTip.ts';

export interface QuadSealProps {
  /** A chave da dica, única na mesa: `p1:ATK:quadra:3`. */
  id: string;
  value: number;
  /** Quantas cartas daquele valor a fileira tem (4 ou mais). */
  count: number;
  row: 'ATK' | 'DEF';
  /** A quadra acabou de se formar e o jogador ainda não olhou para ela. */
  fresh: boolean;
  onSeen: (value: number) => void;
}

export function QuadSeal({ id, value, count, row, fresh, onSeen }: QuadSealProps) {
  const button = useRef<HTMLButtonElement>(null);
  const { open, kind, handlers } = useMarkTip(id, button);
  const name = quadSealName(value, row);
  const text = quadSealText(value, count);
  // Olhar é o mouse que entra, o toque e o foco: qualquer um apaga o "novo".
  const look = () => {
    if (fresh) onSeen(value);
  };

  // O "novo" fica ao lado do botão, por cima dele: dentro, o texto à vista viraria "+3novo", fora do nome (axe, label-content-name-mismatch).
  return (
    <span className="relative mt-1 inline-flex">
      <button
        ref={button}
        type="button"
        data-quadra={value}
        aria-label={`${name}: ${text}${fresh ? ', novo' : ''}`}
        aria-expanded={open}
        className="inline-flex cursor-help items-center gap-1"
        {...handlers}
        onPointerEnter={(event) => {
          look();
          handlers.onPointerEnter(event);
        }}
        onPointerDown={() => {
          look();
          handlers.onPointerDown();
        }}
        onFocus={(event) => {
          look();
          handlers.onFocus(event);
        }}
      >
        <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border-2 border-tinta bg-ouro pc:size-7">
          <QuadIcon className="size-[18px] pc:size-5" />
        </span>
        <span aria-hidden="true" className="selo-quadra-valor font-texto text-[13px] font-extrabold leading-none tabular-nums pc:text-base">
          +{value}
        </span>
        {open ? <TipCard anchor={button} kind={kind} name={name} text={text} /> : null}
      </button>
      {fresh ? (
        <span className="pointer-events-none absolute -top-2.5 left-4">
          <NovoChip />
        </span>
      ) : null}
    </span>
  );
}
