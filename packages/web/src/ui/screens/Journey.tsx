// A Jornada (`/jornada`; progressão, §3.6): o nível de quem está na conta, as oito patentes, as últimas partidas com o XP de cada uma e quanto cada
// fim vale. Os números são todos do banco e do servidor. Entra sob demanda (`app/App.tsx`).
import type { XpTable } from '@coringa/protocol';
import { useEffect, useState } from 'react';
import { initialOf } from '../../model/account.ts';
import {
  gameNote,
  gameTitle,
  JOURNEY_GUEST_TEXT,
  JOURNEY_LABEL,
  JOURNEY_LINE,
  JOURNEY_LOADING_TEXT,
  LAST_GAMES_TITLE,
  levelText,
  MY_LEVEL_TITLE,
  MY_RANK_LABEL,
  NO_ANSWER_TEXT,
  NO_ANSWER_TITLE,
  NO_GAMES_TEXT,
  numberText,
  RANKS_TITLE,
  TRY_AGAIN_LABEL,
  whenText,
  TRAINING_WORTH_TEXT,
  WORTH_TEXT,
  WORTH_TITLE,
  signedText,
  worthRows,
} from '../../model/progress-copy.ts';
import type { Progress, XpGame } from '../../model/progress.ts';
import { nextRank, rankOf, RANKS } from '../../model/ranks.ts';
import { useAccount } from '../account-context.ts';
import { LevelBar } from '../level/LevelBar.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle, StampButton } from '../menu/parts.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { useProgress } from '../progress-context.ts';
import '../menu/account.css';
import '../level/journey.css';

function Value({ xp }: { xp: number }) {
  return (
    <span className="jornada-valor" data-perda={xp < 0 ? '' : undefined} data-zero={xp === 0 ? '' : undefined}>
      {signedText(xp)}
      <span className="sr-only"> XP</span>
    </span>
  );
}

function MyLevel({ progress: { level, xp, have, need } }: { progress: Progress }) {
  const { account } = useAccount();
  const next = nextRank(level);
  return (
    <section aria-label={MY_LEVEL_TITLE} className="menu-painel">
      <div className="jornada-topo">
        <LevelFrame level={level} size="large" plate>
          {account === null ? initialOf(null) : <AccountPhoto account={account} />}
        </LevelFrame>
        <div className="min-w-0">
          <p className="jornada-patente textura">{rankOf(level).name}</p>
          <p className="jornada-nivel">{levelText(level)}</p>
        </div>
      </div>
      <div>
        <LevelBar have={have} need={need} />
        <p className="jornada-conta">
          <span>
            <b>{numberText(have)}</b> de {numberText(need)} XP
          </span>
          <span>{numberText(xp)} no total</span>
        </p>
      </div>
      <p>
        {need - have === 1 ? 'Falta' : 'Faltam'} <b>{numberText(need - have)} XP</b> para o nível {level + 1}
        {next?.from === level + 1 ? (
          <>
            , e você vira <b>{next.name}</b>
          </>
        ) : null}
        .
      </p>
    </section>
  );
}

function Ranks({ level }: { level: number }) {
  const mine = rankOf(level);
  return (
    <MenuPanel title={RANKS_TITLE} order={1}>
      <ul className="jornada-patentes">
        {RANKS.map((rank) => (
          <li key={rank.id} data-estado={rank === mine ? 'atual' : rank.from <= level ? 'feita' : 'falta'}>
            <LevelFrame level={rank.from} size="sample" />
            <b>{rank.name}</b>
            <span>{rank === mine ? MY_RANK_LABEL : levelText(rank.from)}</span>
          </li>
        ))}
      </ul>
    </MenuPanel>
  );
}

function LastGames({ games, table }: { games: readonly XpGame[]; table: XpTable | null }) {
  const [now] = useState(() => Date.now());
  return (
    <MenuPanel title={LAST_GAMES_TITLE} order={2}>
      {games.length === 0 ? (
        <p>{NO_GAMES_TEXT}</p>
      ) : (
        <ul className="jornada-linhas">
          {games.map((game) => {
            const note = gameNote(game);
            return (
              <li key={game.appliedAt + game.gameNo}>
                <span>
                  <b>{gameTitle(game, table)}</b>
                  <small>
                    {whenText(game.endedAt, now)}
                    {note === null ? '' : ` · ${note}`}
                  </small>
                </span>
                <Value xp={game.xp} />
              </li>
            );
          })}
        </ul>
      )}
    </MenuPanel>
  );
}

function Worth({ table }: { table: XpTable | null }) {
  return (
    <MenuPanel title={WORTH_TITLE} order={3}>
      {table === null ? null : (
        <ul className="jornada-linhas">
          {worthRows(table).map(([name, xp]) => (
            <li key={name}>
              <span>{name}</span>
              <Value xp={xp} />
            </li>
          ))}
        </ul>
      )}
      <p className="menu-dica">{WORTH_TEXT}</p>
      <p className="menu-dica">{TRAINING_WORTH_TEXT}</p>
    </MenuPanel>
  );
}

export interface JourneyProps {
  /** Quanto vale cada fim (`RoomApi.xpTable`). Tem que ser estável. */
  loadTable?: () => Promise<XpTable | null>;
}

export default function Journey({ loadTable }: JourneyProps) {
  const { account } = useAccount();
  const { store, status, progress } = useProgress();
  const [table, setTable] = useState<XpTable | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => void store?.refresh(), [store]);

  const signedIn = account !== null;
  useEffect(() => {
    if (!signedIn || loadTable === undefined) return;
    let live = true;
    void loadTable().then((found) => {
      if (live) setTable(found);
    });
    return () => {
      live = false;
    };
  }, [signedIn, loadTable]);

  async function retry() {
    setAsking(true);
    await store?.refresh();
    setAsking(false);
  }

  return (
    <MenuScreen>
      <BackHome />
      <MenuTitle card="journey" line={JOURNEY_LINE} focusOnMount>
        {JOURNEY_LABEL}
      </MenuTitle>
      {!signedIn ? (
        <>
          <p>{JOURNEY_GUEST_TEXT}</p>
          <SignInButton />
        </>
      ) : progress !== null ? (
        <>
          <MyLevel progress={progress} />
          <Ranks level={progress.level} />
          <LastGames games={progress.games} table={table} />
          <Worth table={table} />
        </>
      ) : status === 'loading' ? (
        <p role="status">{JOURNEY_LOADING_TEXT}</p>
      ) : (
        <MenuPanel title={NO_ANSWER_TITLE} order={1}>
          <p>{NO_ANSWER_TEXT}</p>
          <StampButton tone="gold" disabled={asking} onClick={() => void retry()}>
            {TRY_AGAIN_LABEL}
          </StampButton>
        </MenuPanel>
      )}
    </MenuScreen>
  );
}
