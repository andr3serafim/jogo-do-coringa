// A Jornada (`/jornada`; progressão, §3.6, §4 e §5): a Carta do dia, o nível de quem está na conta, a mochila, as oito patentes, as últimas partidas
// com o que cada uma deu e quanto cada fim vale. Os números são todos do banco e do servidor. Com os guizos desligados, ou num banco que ainda não os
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
  TRY_AGAIN_LABEL,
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
import { pieceUrl } from '../coins/art.ts';
import { Backpack } from '../coins/Backpack.tsx';
import { Coins } from '../coins/Coin.tsx';
import { DailyCard, WaitingCard } from '../coins/DailyCard.tsx';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { useCountUp, type CountUp } from '../coins/useCountUp.ts';
import { useWallet, type WalletState } from '../coins/useWallet.ts';
import { LevelBar } from '../level/LevelBar.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuPanel, MenuTitle, StampButton } from '../menu/parts.tsx';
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
            <img src={pieceUrl(item.id)} alt="" draggable={false} />
            {item.name}
          </span>
        ))}
      </span>
    </p>
  );
}

function MyLevel({ progress: { level, xp, have, need }, wallet }: { progress: Progress; wallet: WalletState | null }) {
  const { account } = useAccount();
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

/** Um pedido que não deu certo, com o botão de tentar de novo. */
function Retry({ title, text, ask, order }: { title: string; text: string; ask: () => Promise<void>; order: number }) {
  const [asking, setAsking] = useState(false);
  async function retry() {
    setAsking(true);
    await ask();
    setAsking(false);
  }
  return (
    <MenuPanel title={title} order={order}>
      <p>{text}</p>
      <StampButton tone="gold" disabled={asking} onClick={() => void retry()}>
        {TRY_AGAIN_LABEL}
      </StampButton>
    </MenuPanel>
  );
}

/** O alto da tela: o caminho de volta, o saldo e o título. */
function Top({ line, balance }: { line: string; balance: CountUp | null }) {
  return (
    <>
      <div className="gz-alto">
        <BackHome />
        {balance === null || balance.shown === null ? null : (
          <p className="gz-saldo" data-tine={balance.rang ? '' : undefined}>
            <img src={pieceUrl('guizo')} alt="" draggable={false} />
            <b>{numberText(balance.shown)}</b>
            <span className="sr-only"> {balance.shown === 1 ? 'guizo' : 'guizos'}</span>
          </p>
        )}
      </div>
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

  // Sem os guizos, os painéis entram no tempo de sempre.
  const after = on ? 1 : 0;
  return (
    <>
      <Top line={journeyLine(progress)} balance={balance} />
      {blocked ? (
        <BlockedPanel />
      ) : progress !== null ? (
        <>
          {!on ? null : state.status === 'failed' ? (
            <Retry title={progress.card === null ? BAG_TITLE : CARD_TITLE} text={NO_WALLET_TEXT} ask={state.ask} order={0} />
          ) : wallet === null ? (
            progress.card === null ? null : <WaitingCard open={progress.card.open} />
          ) : wallet.card === null ? null : (
            <DailyCard card={wallet.card} onTurn={state.turn} onTurned={state.keep} />
          )}
          <MyLevel progress={progress} wallet={on ? state : null} />
          {wallet === null ? null : <Backpack wallet={wallet} coins={balance.shown ?? wallet.coins} order={1} />}
          <Ranks level={progress.level} order={after + 1} />
          <LastGames games={progress.games} table={table} coins={on} order={after + 2} />
          <Worth table={table} on={on} coins={wallet?.worth ?? null} order={after + 3} />
        </>
      ) : status === 'loading' ? (
        <p role="status">{JOURNEY_LOADING_TEXT}</p>
      ) : (
        <Retry title={NO_ANSWER_TITLE} text={NO_ANSWER_TEXT} ask={async () => void (await store?.refresh())} order={1} />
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
