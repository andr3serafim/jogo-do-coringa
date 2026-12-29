// A confirmação de bloquear, que pede o motivo, e a de desbloquear.
import { useRef, useState } from 'react';
import {
  BLOCK_LABEL,
  BLOCK_TEXT,
  blockTitle,
  NO_REASON_TEXT,
  REASON_HINT,
  REASON_LABEL,
  UNBLOCK_LABEL,
  UNBLOCK_TEXT,
  unblockTitle,
} from '../../model/admin-copy.ts';
import type { Player } from '../../model/admin.ts';
import { MenuField } from '../menu/parts.tsx';
import { ConfirmDialog } from '../table/ConfirmDialog.tsx';

export interface BlockDialogProps {
  player: Player;
  open: boolean;
  onClose: () => void;
  /** Com o motivo sem os espaços das pontas; `null`: desbloquear. */
  onConfirm: (reason: string | null) => void;
}

export function BlockDialog({ player, open, onClose, onConfirm }: BlockDialogProps) {
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // Também no fechamento que não foi nosso (o Voltar do Android): reabrir vem sempre vazio.
  function reset() {
    setReason('');
    setMissing(false);
  }
  function cancel() {
    reset();
    onClose();
  }
  function confirm() {
    const text = reason.trim();
    if (text === '') {
      setMissing(true);
      field.current?.focus();
      return;
    }
    reset();
    onConfirm(text);
  }
  if (player.blocked !== null) {
    return <ConfirmDialog open={open} title={unblockTitle(player)} text={UNBLOCK_TEXT} confirmLabel={UNBLOCK_LABEL} tone="gold" onCancel={cancel} onConfirm={() => onConfirm(null)} />;
  }
  return (
    <ConfirmDialog
      open={open}
      title={blockTitle(player)}
      text={BLOCK_TEXT}
      confirmLabel={BLOCK_LABEL}
      onCancel={cancel}
      onConfirm={confirm}
      field={
        <MenuField
          ref={field}
          label={REASON_LABEL}
          hint={REASON_HINT}
          error={missing ? NO_REASON_TEXT : null}
          maxLength={100}
          autoComplete="off"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setMissing(false);
          }}
        />
      }
    />
  );
}
