// A moldura de feltro dos diálogos da partida (pedido do autor, 2026-12-16): a da consulta de ataques especiais, levada também ao menu da
// partida, ao resumo das regras e à confirmação de desistir. O pano é o feltro do campo na cor do tema (rosa ou verde), com o grão; o diálogo
// entra com a gelatina contida do balão (`consulta-entra`) e o toque no fundo escuro, fora dele, fecha. O título fica no topo, e o Fechar ao
// lado dele quando o diálogo tem um (a confirmação não tem: quem fecha é o Cancelar).
import type { ReactNode } from 'react';
import { CLOSE_LABEL } from '../../model/copy.ts';
import { useMenuMotion, useMenuTheme } from '../menu/menu-theme.tsx';
import { Modal } from './Modal.tsx';

export interface FeltDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** O id do título (o `aria-labelledby` do diálogo). */
  titleId: string;
  /** O id do texto que descreve o diálogo. */
  describedBy?: string;
  /** A largura do diálogo (classe do Tailwind). */
  width?: string;
  /** O Fechar ao lado do título; sem ele, quem fecha são os botões do conteúdo. */
  closeButton?: boolean;
  /** O toque no fundo escuro fecha; sem isso, só os botões, o Esc e o voltar do celular. */
  closeOnBackdrop?: boolean;
  children: ReactNode;
}

/** Os títulos de seção dentro do feltro: em ouro, como na consulta. */
export const FELT_SECTION_TITLE = 'font-madeira text-base uppercase tracking-wide text-ouro';

export function FeltDialog({
  open,
  onClose,
  title,
  titleId,
  describedBy,
  width = 'w-[min(94vw,34rem)]',
  closeButton = true,
  closeOnBackdrop = true,
  children,
}: FeltDialogProps) {
  const { theme } = useMenuTheme();
  const { reduced } = useMenuMotion();
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      describedBy={describedBy}
      framed={false}
      closeOnBackdrop={closeOnBackdrop}
      className={`${reduced ? 'consulta-entra-parada' : 'consulta-entra'} consulta-rolagem ${width} overflow-x-hidden rounded-[28px]`}
    >
      <div
        data-moldura
        className={`feltro relative isolate flex flex-col gap-3 rounded-[28px] p-6 text-papel tablet:px-8 ${theme === 'pink' ? 'feltro-voce' : 'feltro-oponente'}`}
      >
        <span aria-hidden="true" data-grao className="grao pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-30 mix-blend-multiply" />
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="textura font-madeira text-2xl uppercase leading-tight">
            {title}
          </h2>
          {closeButton ? (
            <button type="button" onClick={onClose} className="carimbo carimbo-papel min-h-11 shrink-0 px-4 py-1.5 font-bold">
              {CLOSE_LABEL}
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </Modal>
  );
}
