// A ficha de uma conta (painel, §3.4 e §3.6): os números, e o que se faz com ela.
import { useState } from 'react';
import type { Deed } from '../../app/admin.ts';
import { BLOCK_ACCOUNT_LABEL, BLOCKED_NOTE_LABEL, factsText, numbersOf, UNBLOCK_ACCOUNT_LABEL } from '../../model/admin-copy.ts';
import type { Player } from '../../model/admin.ts';
import { StampButton } from '../menu/parts.tsx';
import { BlockDialog } from './BlockDialog.tsx';
import { DeedLine } from './DeedLine.tsx';
import type { DeedState } from './useAdmin.ts';

function Lock({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M5 11h14v9H5z" />
      <path d={open ? 'M8 11V7a4 4 0 0 1 7.6-1.7' : 'M8 11V8a4 4 0 0 1 8 0v3'} />
    </svg>
  );
}

export interface PlayerSheetProps {
  player: Player;
  deed: DeedState | null;
  onAct: (deed: Deed) => void;
  onAgain: () => void;
  /** O próximo passo é outro: o recado do último sai. */
  onLeave: () => void;
}

export function PlayerSheet({ player, deed, onAct, onAgain, onLeave }: PlayerSheetProps) {
  const [blocking, setBlocking] = useState(false);
  const busy = deed?.state === 'sending';
  const blocked = player.blocked !== null;
  return (
    <div className="pn-ficha">
      <dl className="pn-numeros">
        {numbersOf(player).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="menu-dica">{factsText(player)}</p>
      {player.blocked === null ? null : (
        <p className="pn-aviso-bloqueio">
          <b>{BLOCKED_NOTE_LABEL}</b> {player.blocked.reason}
        </p>
      )}
      {deed === null ? null : <DeedLine state={deed} player={player} onAgain={onAgain} />}
      {player.me ? null : (
        <>
          <StampButton
            tone={blocked ? 'paper' : 'danger'}
            disabled={busy}
            onClick={() => {
              onLeave();
              setBlocking(true);
            }}
          >
            <Lock open={blocked} />
            {blocked ? UNBLOCK_ACCOUNT_LABEL : BLOCK_ACCOUNT_LABEL}
          </StampButton>
          <BlockDialog
            player={player}
            open={blocking}
            onClose={() => setBlocking(false)}
            onConfirm={(reason) => {
              setBlocking(false);
              onAct(reason === null ? { kind: 'unblock', player: player.id } : { kind: 'block', player: player.id, reason });
            }}
          />
        </>
      )}
    </div>
  );
}
