// A ficha de uma conta (painel, §3.4 a §3.6): os números, a carta nova, as cartas enviadas e o bloqueio.
import { useState } from 'react';
import type { Deed } from '../../app/admin.ts';
import {
  BLOCK_ACCOUNT_LABEL,
  BLOCKED_NOTE_LABEL,
  factsText,
  giftText,
  LETTERS_TITLE,
  letterStateText,
  numbersOf,
  UNBLOCK_ACCOUNT_LABEL,
  UNDO_LABEL,
  UNDO_TITLE,
  undoText,
  WRITE_LABEL,
} from '../../model/admin-copy.ts';
import type { Player } from '../../model/admin.ts';
import { whenText } from '../../model/progress-copy.ts';
import { StampButton } from '../menu/parts.tsx';
import { ConfirmDialog } from '../table/ConfirmDialog.tsx';
import { BlockDialog } from './BlockDialog.tsx';
import { DeedLine } from './DeedLine.tsx';
import { LetterForm } from './LetterForm.tsx';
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
  letterItems: string[];
  now: number;
  deed: DeedState | null;
  onAct: (deed: Deed) => void;
  onAgain: () => void;
  /** O próximo passo é outro: o recado do último sai. */
  onLeave: () => void;
  onDrop: () => Promise<void>;
}

export function PlayerSheet({ player, letterItems, now, deed, onAct, onAgain, onLeave, onDrop }: PlayerSheetProps) {
  const [form, setForm] = useState<'letter' | 'block' | { undo: string } | null>(null);
  /** O foco volta ao "Escrever carta" de quem desistiu dela. */
  const [gaveUp, setGaveUp] = useState(false);
  const busy = deed?.state === 'sending';
  const blocked = player.blocked !== null;
  const sending = deed?.deed.kind === 'send' ? deed : null;
  // A carta que foi, e a que não pode ir porque a conta está bloqueada, fecham o formulário.
  const finished = sending?.state === 'done' || (sending?.state === 'refused' && sending.code === 'NMAIL');
  const writing = form === 'letter' && !finished;
  const undoing = typeof form === 'object' && form !== null ? player.letters.find(({ id }) => id === form.undo) : undefined;
  function start(next: typeof form) {
    onLeave();
    setGaveUp(false);
    setForm(next);
  }
  return (
    <div className="pn-ficha">
      {/* Antes do recado: a janela se fecha primeiro, e só então ele pode receber o foco. Atrás dela, a página é inerte. */}
      <ConfirmDialog
        open={undoing !== undefined}
        title={UNDO_TITLE}
        text={undoing === undefined ? '' : undoText(undoing)}
        confirmLabel={UNDO_LABEL}
        onCancel={() => setForm(null)}
        onConfirm={() => {
          setForm(null);
          if (undoing !== undefined) onAct({ kind: 'undo', player: player.id, letter: undoing.id });
        }}
      />
      <BlockDialog
        player={player}
        open={form === 'block'}
        onClose={() => setForm(null)}
        onConfirm={(reason) => {
          setForm(null);
          onAct(reason === null ? { kind: 'unblock', player: player.id } : { kind: 'block', player: player.id, reason });
        }}
      />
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
      {writing ? (
        <LetterForm
          player={player}
          letterItems={letterItems}
          deed={sending}
          onAct={onAct}
          onAgain={onAgain}
          onLeave={onLeave}
          onDrop={onDrop}
          onClose={() => {
            onLeave();
            setGaveUp(true);
            setForm(null);
          }}
        />
      ) : (
        <>
          {deed === null ? null : <DeedLine state={deed} player={player} onAgain={onAgain} />}
          {blocked ? null : (
            <StampButton tone="gold" disabled={busy} autoFocus={gaveUp} onClick={() => start('letter')}>
              {WRITE_LABEL}
            </StampButton>
          )}
          {player.letters.length === 0 ? null : (
            <section aria-label={LETTERS_TITLE}>
              <h3 className="pn-sub">{LETTERS_TITLE}</h3>
              <ul className="jornada-linhas">
                {player.letters.map((letter) => (
                  <li key={letter.id} className="pn-carta">
                    <span>
                      <b>{giftText(letter)}</b>
                      <small>
                        {whenText(letter.sentAt, now)} · {letterStateText(letter)}
                      </small>
                      <small className="pn-corpo">{letter.body}</small>
                    </span>
                    <StampButton size="small" disabled={busy} onClick={() => start({ undo: letter.id })}>
                      {UNDO_LABEL}
                    </StampButton>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {player.me ? null : (
            <StampButton tone={blocked ? 'paper' : 'danger'} disabled={busy} onClick={() => start('block')}>
              <Lock open={blocked} />
              {blocked ? UNBLOCK_ACCOUNT_LABEL : BLOCK_ACCOUNT_LABEL}
            </StampButton>
          )}
        </>
      )}
    </div>
  );
}
