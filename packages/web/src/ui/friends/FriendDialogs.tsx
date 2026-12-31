// As janelas das telas de amigos, uma por gesto que a pessoa pode querer pensar duas vezes.
import {
  BAR_LABEL,
  barText,
  barTitle,
  NEW_CODE_CONFIRM,
  NEW_CODE_TEXT,
  NEW_CODE_TITLE,
  REMOVE_LABEL,
  removeText,
  removeTitle,
} from '../../model/friends-copy.ts';
import { ConfirmDialog } from '../table/ConfirmDialog.tsx';

export interface PersonDialogProps {
  /** De quem se fala. Nulo: fechada. */
  nickname: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** `friend`: a amizade também acaba. */
export function BarDialog({ nickname, friend, onCancel, onConfirm }: PersonDialogProps & { friend: boolean }) {
  return (
    <ConfirmDialog
      open={nickname !== null}
      title={barTitle(nickname ?? '')}
      text={barText(nickname ?? '', friend)}
      confirmLabel={BAR_LABEL}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

/** Nada se perde além do código: o botão é o de ouro. */
export function NewCodeDialog({ open, onCancel, onConfirm }: { open: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <ConfirmDialog open={open} title={NEW_CODE_TITLE} text={NEW_CODE_TEXT} confirmLabel={NEW_CODE_CONFIRM} tone="gold" onCancel={onCancel} onConfirm={onConfirm} />;
}

export function RemoveDialog({ nickname, onCancel, onConfirm }: PersonDialogProps) {
  return (
    <ConfirmDialog
      open={nickname !== null}
      title={removeTitle(nickname ?? '')}
      text={removeText(nickname ?? '')}
      confirmLabel={REMOVE_LABEL}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
