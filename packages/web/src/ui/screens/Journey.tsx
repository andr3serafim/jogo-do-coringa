// A Jornada (`/jornada`; progressão, §3.6 e §4 a §6): a Carta do dia, o nível de quem está na conta, as portas da loja e da coleção, as conquistas, a mochila, as oito patentes, as
// últimas partidas com o que cada uma deu e quanto cada fim vale. Os números são todos do banco e do servidor. Com os guizos desligados, ou num banco que ainda não os
// manda, ficam só o nível e o XP. Entra sob demanda (`app/App.tsx`).
import type { XpTable } from '@coringa/protocol';
import { useEffect, useState } from 'react';
import { initialOf } from '../../model/account.ts';
import {
  gameNote,
  gameTitle,
  JOURNEY_GUEST_TEXT,
  JOURNEY_LABEL,
  journeyLine,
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
  whenText,
  TRAINING_WORTH_TEXT,
  WORTH_TEXT,
  WORTH_TITLE,
  signedText,
  worthRows,
} from '../../model/progress-copy.ts';
import { ownedItems } from '../../model/items.ts';
import type { Progress, XpGame } from '../../model/progress.ts';
import { rankOf, RANKS } from '../../model/ranks.ts';
import { BAG_TITLE, CARD_TITLE, nextLevelText, NO_WALLET_TEXT, worthNote } from '../../model/wallet-copy.ts';
import type { Wallet } from '../../model/wallet.ts';
import { useAccount } from '../account-context.ts';
import { AchievementsPanel } from '../achievements/AchievementsPanel.tsx';
import { useAchievements } from '../achievements/useAchievements.ts';
import { pieceUrl } from '../coins/art.ts';
import { Backpack } from '../coins/Backpack.tsx';
import { Doors } from '../collection/Doors.tsx';
import { Coins } from '../coins/Coin.tsx';
import { DailyCard, WaitingCard } from '../coins/DailyCard.tsx';
import { TopBar } from '../coins/TopBar.tsx';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { useCountUp, type CountUp } from '../coins/useCountUp.ts';
import { useWallet, type WalletState } from '../coins/useWallet.ts';
import { LevelBar } from '../level/LevelBar.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { MenuPanel, MenuTitle } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { useProgress } from '../progress-context.ts';
import '../menu/account.css';
import '../level/journey.css';

interface ValueProps {
  xp: number;
  /** Os guizos junto do XP; `null`: desligados, e só o número do XP aparece. */
  coins: number | null;
}

function Value({ xp, coins }: ValueProps) {
  const value = (
    <span className="jornada-valor" data-perda={xp < 0 ? '' : undefined} data-zero={xp === 0 ? '' : undefined}>
      {signedText(xp)}
      <span className={coins === null ? 'sr-only' : undefined}> XP</span>
    </span>
  );
  if (coins === null) return value;
  return (
    <span className="gz-par">
      {value}
      {coins === 0 ? null : <Coins amount={coins} />}
    </span>
  );
}

/** O que o próximo nível dá. Enquanto a carteira não chega, a linha já ocupa o lugar dela. */
function NextLevel({ next }: { next: Wallet['nextLevel'] | null }) {
  if (next === null) {
    return (
      <p className="gz-proximo">
        <span className="gz-valor">&nbsp;</span>
      </p>
    );
  }
  const items = ownedItems(next.items);
  if (next.coins === 0 && items.length === 0) return null;
  return (
    <p className="gz-proximo">
      <span>{nextLevelText(next.level)}</span>
      <span className="gz-premio">
        {next.coins === 0 ? null : <Coins amount={next.coins} />}
        {items.map(({ item }) => (
          <span key={item.id} className="gz-mais">
            <img src={pieceUrl(item.art)} alt="" draggable={false} />
            {item.name}
          </span>
        ))}
      </span>
    </p>
  );
}

function MyLevel({ progress: { level, xp, have, need, worn }, wallet }: { progress: Progress; wallet: WalletState | null }) {
  const { account } = useAccount();
  return (
    <section aria-label={MY_LEVEL_TITLE} className="menu-painel">
      <div className="jornada-topo">
        <LevelFrame level={level} size="large" plate frame={worn.frame}>
          {account === null ? initialOf(null) : <AccountPhoto account={account} />}
        </LevelFrame>
        <div className="min-w-0">
          <p className="jornada-patente textura">{rankOf(level).name}</p>
          <p className="jornada-nivel">{levelText(level)}</p>
          <TitleRibbon title={worn.title} />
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
      {wallet === null || wallet.status === 'failed' ? null : <NextLevel next={wallet.wallet?.nextLevel ?? null} />}
    </section>
  );
}

function Ranks({ level, order }: { level: number; order: number }) {
  const mine = rankOf(level);
  return (
    <MenuPanel title={RANKS_TITLE} order={order}>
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

function LastGames({ games, table, coins, order }: { games: readonly XpGame[]; table: XpTable | null; coins: boolean; order: number }) {
  const [now] = useState(() => Date.now());
  return (
    <MenuPanel title={LAST_GAMES_TITLE} order={order}>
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
                <Value xp={game.xp} coins={coins ? game.coins : null} />
              </li>
            );
          })}
        </ul>
      )}
    </MenuPanel>
  );
}

interface WorthProps {
  table: XpTable | null;
  /** Os guizos estão ligados. */
  on: boolean;
  /** Quanto cada fim paga; `null`: a carteira não chegou. */
  coins: Wallet['worth'] | null;
  order: number;
}

function Worth({ table, on, coins, order }: WorthProps) {
  return (
    <MenuPanel title={WORTH_TITLE} order={order}>
      {table === null ? null : (
        <ul className="jornada-linhas">
          {worthRows(table).map(([name, xp, won]) => (
            <li key={name}>
              <span>{name}</span>
              <Value xp={xp} coins={!on ? null : coins === null ? 0 : won ? coins.win : coins.loss} />
            </li>
          ))}
        </ul>
      )}
      {coins === null ? null : <p className="menu-dica">{worthNote(coins)}</p>}
      <p className="menu-dica">{WORTH_TEXT}</p>
      <p className="menu-dica">{TRAINING_WORTH_TEXT}</p>
    </MenuPanel>
  );
}

/** O alto da tela: o caminho de volta, o saldo e o título. */
function Top({ line, balance }: { line: string; balance: CountUp | null }) {
  return (
    <>
      <TopBar balance={balance} />
      <MenuTitle card="journey" line={line} focusOnMount>
        {JOURNEY_LABEL}
      </MenuTitle>
    </>
  );
}

/** A Jornada de uma conta. Trocou a conta, é outra (`key`): nenhum número passa de uma para a outra. */
function MyJourney({ loadTable }: JourneyProps) {
  const { store, status, progress } = useProgress();
  const { blocked } = useMail();
  const { reduced } = useMenuMotion();
  const [table, setTable] = useState<XpTable | null>(null);
  const on = !blocked && progress !== null && progress.coins !== null;
  const state = useWallet(on);
  const medalsOn = !blocked && progress?.achievements === true;
  const medals = useAchievements(medalsOn);
  const wallet = on ? state.wallet : null;
  const balance = useCountUp(wallet?.coins ?? null, reduced);

  useEffect(() => void store?.refresh(), [store]);

  useEffect(() => {
    if (loadTable === undefined) return;
    let live = true;
    void loadTable().then((found) => {
      if (live) setTable(found);
    });
    return () => {
      live = false;
    };
  }, [loadTable]);

  // Sem os guizos nem as conquistas, os painéis entram no tempo de sempre.
  const bag = medalsOn ? 2 : 1;
  const after = on ? bag : bag - 1;
  return (
    <>
      <Top line={journeyLine(progress)} balance={balance} />
      {blocked ? (
        <BlockedPanel />
      ) : progress !== null ? (
        <>
          {!on ? null : state.status === 'failed' ? (
            <RetryPanel title={progress.card === null ? BAG_TITLE : CARD_TITLE} text={NO_WALLET_TEXT} ask={state.ask} order={0} />
          ) : wallet === null ? (
            progress.card === null ? null : <WaitingCard open={progress.card.open} />
          ) : wallet.card === null ? null : (
            <DailyCard
              card={wallet.card}
              onTurn={state.turn}
              onTurned={(now, won) => {
                state.keep(now);
                // O extrato novo já traz a medalha: o painel pergunta de novo, para dizer o mesmo.
                if (medalsOn && won.length > 0) void medals.ask();
              }}
            />
          )}
          <MyLevel progress={progress} wallet={on ? state : null} />
          {on ? <Doors shop={progress.shop} /> : null}
          {medalsOn ? <AchievementsPanel state={medals} order={1} /> : null}
          {wallet === null ? null : <Backpack wallet={wallet} coins={balance.shown ?? wallet.coins} worn={progress.worn} order={bag} />}
          <Ranks level={progress.level} order={after + 1} />
          <LastGames games={progress.games} table={table} coins={on} order={after + 2} />
          <Worth table={table} on={on} coins={wallet?.worth ?? null} order={after + 3} />
        </>
      ) : status === 'loading' ? (
        <p role="status">{JOURNEY_LOADING_TEXT}</p>
      ) : (
        <RetryPanel title={NO_ANSWER_TITLE} text={NO_ANSWER_TEXT} ask={async () => void (await store?.refresh())} order={1} />
      )}
    </>
  );
}

export interface JourneyProps {
  /** Quanto vale cada fim (`RoomApi.xpTable`). Tem que ser estável. */
  loadTable?: () => Promise<XpTable | null>;
}

export default function Journey({ loadTable }: JourneyProps) {
  const { account } = useAccount();
  return (
    <MenuScreen>
      {account === null ? (
        <>
          <Top line={journeyLine(null)} balance={null} />
          <p>{JOURNEY_GUEST_TEXT}</p>
          <SignInButton />
        </>
      ) : (
        <MyJourney key={account.id} loadTable={loadTable} />
      )}
    </MenuScreen>
  );
}
