// A confirmação de uma ação sem volta: desistir da partida (o menu), apagar partidas guardadas (`/partidas`) e excluir a conta. Um `Modal`
// com o título, o texto do que se perde e dois botões. O "Cancelar" vem primeiro: é nele que o foco cai ao abrir (o gesto seguro), e o
// de confirmar é o vermelho, ou o ouro (`tone`) quando nada se perde. Com `felt` (o menu da partida, 2026-12-16) ela veste o feltro do menu (`FeltDialog`) e os carimbos dele.
import { useId, type ReactNode } from 'react';
import { CANCEL_LABEL } from '../../model/copy.ts';
import { FeltDialog } from './FeltDialog.tsx';
import { Modal } from './Modal.tsx';

const BASE = 'min-h-11 border-2 px-4 py-1.5 text-left font-bold disabled:opacity-60';
const CANCEL = `${BASE} border-tinta bg-papel text-tinta`;
const CONFIRM = `${BASE} border-vermelho bg-vermelho text-papel`;
const GOLD = `${BASE} border-tinta bg-ouro text-tinta`;
const FELT_CANCEL = 'carimbo carimbo-papel min-h-11 px-4 py-1.5 font-bold';
const FELT_CONFIRM = `${FELT_CANCEL} border-vermelho text-vermelho`;

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** O que se perde ao confirmar; lido junto com o título ao abrir. */
  text: ReactNode;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  /** A moldura de feltro do menu da partida; sem ela, o papel (a tela das partidas guardadas). */
  felt?: boolean;
  /** O que some, à vista entre o título e o texto (a conta); lido antes do texto ao abrir. */
  children?: ReactNode;
  /** `gold`: o de confirmar em ouro, para o que devolve em vez de tirar. */
  tone?: 'danger' | 'gold';
  /** Um campo a preencher, entre o texto e os botões: fica fora do que se lê ao abrir, e é nele que o foco cai. */
  field?: ReactNode;
}

export function ConfirmDialog({ open, title, text, confirmLabel, onCancel, onConfirm, felt = false, children = null, tone = 'danger', field = null }: ConfirmDialogProps) {
  const titleId = useId();
  const textId = useId();
  const subjectId = useId();
  const describedBy = children === null ? textId : `${subjectId} ${textId}`;
  const subject = children === null ? null : <div id={subjectId}>{children}</div>;
  const buttons = (
    <div className="flex flex-wrap justify-end gap-3">
      <button type="button" className={felt ? FELT_CANCEL : CANCEL} onClick={onCancel}>
        {CANCEL_LABEL}
      </button>
      <button type="button" className={felt ? FELT_CONFIRM : tone === 'gold' ? GOLD : CONFIRM} onClick={onConfirm}>
        {confirmLabel}
      </button>
    </div>
  );
  if (felt) {
    return (
      <FeltDialog
        open={open}
        onClose={onCancel}
        title={title}
        titleId={titleId}
        describedBy={describedBy}
        width="w-[min(94vw,26rem)]"
        closeButton={false}
      >
        {subject}
        <p id={textId}>{text}</p>
        {field}
        {buttons}
      </FeltDialog>
    );
  }
  return (
    <Modal open={open} onClose={onCancel} labelledBy={titleId} describedBy={describedBy} className="w-[min(92vw,26rem)]">
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="textura font-madeira text-2xl uppercase leading-tight wrap-anywhere">
          {title}
        </h2>
        {subject}
        <p id={textId}>{text}</p>
        {field}
        {buttons}
      </div>
    </Modal>
  );
}
