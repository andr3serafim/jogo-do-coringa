// O painel (`/painel`; painel, §3): as contas, as cartas e o bloqueio, para quem administra. Entra sob demanda (`app/App.tsx`).
//
// Quem decide quem o vê é o banco, que recusa as funções `admin_*` a qualquer outra conta. Para ela, para o convidado e para quem administra e
// foi bloqueado, este endereço é um que não existe, e por isso a bloqueada não vê o `BlockedPanel`.
import { useEffect, useRef, useState } from 'react';
import { SCREEN_LOADING_TEXT } from '../../model/copy.ts';
import { initialOf } from '../../model/account.ts';
import {
  ADMIN_LINE,
  ADMIN_TITLE,
  BLOCKED_LABEL,
  HISTORY_LABEL,
  lastPlayedText,
  NAMELESS_LABEL,
  NEXT_LABEL,
  NO_PLAYERS_TEXT,
  PAGES_LABEL,
  playersTitle,
  PREVIOUS_LABEL,
  rangeText,
} from '../../model/admin-copy.ts';
import type { Player } from '../../model/admin.ts';
import { NO_ANSWER_TITLE, numberText, TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import { useAccount } from '../account-context.ts';
import { HistoryDialog } from '../admin/HistoryDialog.tsx';
import { PlayerSheet } from '../admin/PlayerSheet.tsx';
import { useAdmin } from '../admin/useAdmin.ts';
import { pieceUrl } from '../coins/art.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle, StampButton } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { Screen } from '../parts.tsx';
import { NotFound } from './NotFound.tsx';
import '../coins/top-bar.css';
import '../level/journey.css';
import '../admin/admin.css';

interface PlayerRowProps {
  player: Player;
  now: number;
  open: boolean;
  disabled: boolean;
  onToggle: () => void;
}

function PlayerRow({ player, now, open, disabled, onToggle }: PlayerRowProps) {
  return (
    <button type="button" className="pn-linha" aria-expanded={open} disabled={disabled} onClick={onToggle}>
      <LevelFrame level={player.level} size="medium" plate>
        {initialOf(player.nickname)}
      </LevelFrame>
      <span className="pn-nome">
        <b>{player.nickname ?? NAMELESS_LABEL}</b>
        <small>{player.blocked === null ? lastPlayedText(player, now) : <em className="pn-selo">{BLOCKED_LABEL}</em>}</small>
      </span>
      {player.coins === null ? (
        <span />
      ) : (
        <span className="gz-valor">
          {numberText(player.coins)}
          <span className="sr-only"> {player.coins === 1 ? 'guizo' : 'guizos'}</span>
          <img src={pieceUrl('guizo')} alt="" width={26} height={26} draggable={false} />
        </span>
      )}
      <span className="pn-seta" aria-hidden="true" />
    </button>
  );
}

function Chart() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M5 20v-6M12 20V5M19 20v-10" />
    </svg>
  );
}

function MyPanel() {
  const { page, now, hidden, failed, asking, notice, arrivals, open, deed, turn, retry, toggle, act, again, leave, drop, hide } = useAdmin();
  const [history, setHistory] = useState(false);
  const busy = deed?.state === 'sending';
  const block = useRef<HTMLElement>(null);
  useEffect(() => {
    if (arrivals === 0) return;
    block.current?.scrollIntoView?.({ block: 'start' });
    block.current?.focus({ preventScroll: true });
  }, [arrivals]);
  if (hidden) return <NotFound />;
  // Até o banco dizer quem é, nada aqui conta que há um painel.
  if (page === null && !failed) {
    return (
      <Screen>
        <p role="status">{SCREEN_LOADING_TEXT}</p>
      </Screen>
    );
  }
  return (
    <MenuScreen>
      <div className="gz-alto">
        <BackHome />
        {page === null ? null : (
          <StampButton size="small" onClick={() => setHistory(true)}>
            <Chart />
            {HISTORY_LABEL}
          </StampButton>
        )}
      </div>
      <MenuTitle line={ADMIN_LINE} focusOnMount>
        {ADMIN_TITLE}
      </MenuTitle>
      {page === null ? (
        <RetryPanel title={NO_ANSWER_TITLE} text={NO_PLAYERS_TEXT} ask={retry} order={1} />
      ) : (
        <MenuPanel ref={block} title={playersTitle(page.total)} order={1}>
          {notice === null ? null : (
            <p role="alert" className="menu-erro">
              {notice}
            </p>
          )}
          <ul className="pn-lista">
            {page.players.map((player) => (
              <li key={player.id} data-bloqueada={player.blocked === null ? undefined : ''}>
                <PlayerRow player={player} now={now} open={open === player.id} disabled={asking || busy} onToggle={() => toggle(player.id)} />
                {open === player.id ? (
                  <PlayerSheet
                    player={player}
                    letterItems={page.letterItems}
                    now={now}
                    deed={deed}
                    onAct={(next) => void act(next)}
                    onAgain={() => void again()}
                    onLeave={leave}
                    onDrop={drop}
                  />
                ) : null}
              </li>
            ))}
          </ul>
          {failed ? (
            <div className="pn-falha">
              <p role="alert" className="menu-erro">
                {NO_PLAYERS_TEXT}
              </p>
              <StampButton size="small" onClick={() => void retry()}>
                {TRY_AGAIN_LABEL}
              </StampButton>
            </div>
          ) : null}
          {page.pages === 1 ? null : (
            <nav aria-label={PAGES_LABEL} className="pn-paginas">
              <span role="status">{rangeText(page)}</span>
              <StampButton size="small" disabled={busy || page.page === 1} onClick={() => void turn(page.page - 1)}>
                {PREVIOUS_LABEL}
              </StampButton>
              <StampButton size="small" disabled={busy || page.page === page.pages} onClick={() => void turn(page.page + 1)}>
                {NEXT_LABEL}
              </StampButton>
            </nav>
          )}
        </MenuPanel>
      )}
      <HistoryDialog open={history} onClose={() => setHistory(false)} onHidden={hide} />
    </MenuScreen>
  );
}

export default function AdminPanel() {
  const { account } = useAccount();
  return account === null ? <NotFound /> : <MyPanel key={account.id} />;
}
