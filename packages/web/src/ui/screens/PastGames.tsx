// As partidas anteriores da conta (`/partidas`, spec do polimento §4.3; desenho das contas, 2026-12-23, §3.4): as 10 últimas, da mais nova para
// a mais velha, cada uma com a data, contra quem foi, o resultado do ponto de vista do seu assento, o modo e, quando a partida
// ficou guardada com replay, o botão "Rever". O convidado vê o convite para entrar.
//
// Apagar (F1 do sub-projeto 5): cada linha tem "Apagar", e "Apagar o histórico" tira a lista inteira; os dois pedem confirmação. A linha só
// sai depois que o banco apagou. A tela diz o que houve num `role="status"` e leva o foco a um lugar que ainda existe: o botão que abriu a
// confirmação pode ter saído com a linha.
//
// Entra por `React.lazy` (`App.tsx`): fica fora do JavaScript inicial, e por isso a exportação é a `default`. Os textos moram em
// `past-games-copy.ts`, que só as telas carregadas sob demanda importam.
import { useEffect, useId, useRef, useState } from 'react';
import { historyOf, type GameHistory } from '../../app/history.ts';
import { navigate } from '../../app/router.ts';
import { BACK_HOME_LABEL, PAST_GAMES_LABEL, SCREEN_LOADING_TEXT } from '../../model/copy.ts';
import type { PastGame } from '../../model/past-games.ts';
import {
  againstText,
  CLEAR_PAST_GAMES_LABEL,
  CLEAR_PAST_GAMES_TITLE,
  clearPastGamesText,
  DELETE_FAILED_TEXT,
  DELETE_LABEL,
  DELETE_PAST_GAME_TITLE,
  deletePastGameText,
  DELETING_TEXT,
  PAST_GAME_DELETED_TEXT,
  PAST_GAMES_CLEARED_TEXT,
  PAST_GAMES_EMPTY_TEXT,
  PAST_GAMES_OFFLINE_TEXT,
  pastGameDateText,
  pastGameModeText,
  pastGameResultKind,
  pastGameResultText,
  RETRY_LABEL,
  REVIEW_LABEL,
} from '../../model/past-games-copy.ts';
import { useAccount } from '../account-context.ts';
import { ConfirmDialog } from '../table/ConfirmDialog.tsx';
import { Button, Panel, Screen, Title } from '../parts.tsx';
import { GuestGames } from './GuestGames.tsx';

/** O que a confirmação aberta vai apagar. */
type Target = { kind: 'all' } | { kind: 'one'; game: PastGame };

/** Para onde o foco vai depois de apagar: o "Apagar" da linha nesta posição, ou o título (lista vazia). */
type FocusAfter = { kind: 'row'; index: number } | { kind: 'title' };

export default function PastGames() {
  const { account, controller } = useAccount();
  if (account === null || controller === null) return <GuestGames />;
  // Outra pessoa na conta é outra lista.
  return <AccountGames key={account.id} history={historyOf(controller)} />;
}

function AccountGames({ history }: { history: GameHistory }) {
  const [list, setList] = useState<PastGame[] | 'loading' | 'offline'>('loading');
  const games = Array.isArray(list) ? list : [];
  const busy = useRef(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusAfter = useRef<FocusAfter | null>(null);

  useEffect(() => {
    if (list !== 'loading') return;
    let live = true;
    history.list().then(
      (loaded) => {
        if (live) setList(loaded);
      },
      () => {
        if (live) setList('offline');
      },
    );
    return () => {
      live = false;
    };
  }, [history, list]);

  // Roda depois do efeito do `Modal` (o do filho vem antes), que fecha o diálogo e devolveria o foco ao botão que o abriu, se ele
  // ainda estivesse na página.
  useEffect(() => {
    const next = focusAfter.current;
    if (next === null) return;
    focusAfter.current = null;
    const row = next.kind === 'row' ? listRef.current?.querySelectorAll<HTMLElement>('[data-apagar]')[next.index] : undefined;
    (row ?? titleRef.current)?.focus();
  });

  function retry() {
    setList('loading');
    // O botão some com o aviso.
    focusAfter.current = { kind: 'title' };
  }

  function ask(next: Target) {
    // Um apagar por vez: o que está em curso ainda vai mudar a lista e o foco.
    if (busy.current) return;
    setNotice(null);
    setTarget(next);
  }

  async function confirm() {
    if (target === null || busy.current) return;
    busy.current = true;
    // O diálogo fecha e devolve o foco ao botão que o abriu, que segue na página até o banco responder.
    setTarget(null);
    setNotice(DELETING_TEXT);
    try {
      if (target.kind === 'one') await history.remove(target.game.id);
      else await history.clear();
      const index = target.kind === 'one' ? games.findIndex((game) => game.id === target.game.id) : 0;
      const left = target.kind === 'one' ? games.filter((game) => game.id !== target.game.id) : [];
      setList(left);
      setNotice(target.kind === 'one' ? PAST_GAME_DELETED_TEXT : PAST_GAMES_CLEARED_TEXT);
      focusAfter.current = left.length > 0 ? { kind: 'row', index: Math.min(index, left.length - 1) } : { kind: 'title' };
    } catch {
      setNotice(DELETE_FAILED_TEXT);
    } finally {
      busy.current = false;
    }
  }

  return (
    <Screen>
      <div>
        <Title focusOnMount ref={titleRef}>
          {PAST_GAMES_LABEL}
        </Title>
        <div role="status" className="mt-3 font-bold empty:mt-0">
          {list === 'loading' ? SCREEN_LOADING_TEXT : notice}
        </div>
      </div>
      {list === 'loading' ? null : list === 'offline' ? (
        <Panel>
          <p role="alert">{PAST_GAMES_OFFLINE_TEXT}</p>
          <Button onClick={retry}>{RETRY_LABEL}</Button>
        </Panel>
      ) : games.length === 0 ? (
        <Panel>
          <p>{PAST_GAMES_EMPTY_TEXT}</p>
        </Panel>
      ) : (
        <>
          <ul ref={listRef} role="list" className="partidas-lista flex list-none flex-col gap-3 p-0">
            {games.map((game) => (
              <Row key={game.id} game={game} onDelete={() => ask({ kind: 'one', game })} />
            ))}
          </ul>
          <Button variant="danger" onClick={() => ask({ kind: 'all' })}>
            {CLEAR_PAST_GAMES_LABEL}
          </Button>
        </>
      )}
      <Button variant="secondary" onClick={() => navigate('/')}>
        {BACK_HOME_LABEL}
      </Button>
      <ConfirmDialog
        open={target !== null}
        title={target?.kind === 'all' ? CLEAR_PAST_GAMES_TITLE : DELETE_PAST_GAME_TITLE}
        text={
          target === null
            ? ''
            : target.kind === 'all'
              ? clearPastGamesText(games.length)
              : deletePastGameText(target.game, target.game.replay !== undefined)
        }
        confirmLabel={DELETE_LABEL}
        onCancel={() => setTarget(null)}
        onConfirm={() => void confirm()}
      />
    </Screen>
  );
}

function Row({ game, onDelete }: { game: PastGame; onDelete: () => void }) {
  const infoId = useId();
  const date = new Date(game.date);
  const result = pastGameResultText(game.outcome, game.seat);
  return (
    // A cor do texto é a da tinta: dentro do menu verde a linha herdaria o papel, e o texto sumia no papel (decisoes.md 2026-11-23 (7)).
    // O resultado dá o tom (a faixa e o degradê, no `menu.css`).
    <li
      data-resultado={pastGameResultKind(game.outcome, game.seat)}
      className="partida-linha flex items-center justify-between gap-3 border-4 border-tinta bg-papel p-3 text-tinta"
    >
      {/* O nome dos botões é só o texto visível ("Rever", "Apagar"); a linha inteira os descreve, para o leitor de tela saber de
          qual partida são. */}
      {/* O resultado à vista é o carimbo (pedido do autor 2026-12-11), desenho no espaço entre as informações e os botões; o texto dele fica
          para o leitor de tela, dentro da descrição dos botões. */}
      <div id={infoId} className="partida-info flex min-w-0 flex-col gap-0.5">
        <p className="sr-only">{result}</p>
        <p className="font-texto text-sm tabular-nums">
          <time dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}>{pastGameDateText(game.date)}</time>
        </p>
        <p>{againstText(game.names.opponent)}</p>
        <p className="text-sm font-semibold">{pastGameModeText(game.mode)}</p>
      </div>
      {/* O carimbo ocupa o vão do meio sem pedir largura: centrado nele, grande, passa por cima das informações (tinta carimbada no papel). */}
      <div aria-hidden="true" className="partida-carimbo-vao">
        <span data-carimbo-partida="" data-longo={result.length > 8 ? '' : undefined} className="partida-carimbo textura">
          {result}
        </span>
      </div>
      {/* Um sobre o outro ao lado das informações; numa lista estreita (o celular), lado a lado numa linha só deles, embaixo (`menu.css`). */}
      <div className="partida-botoes relative z-20 flex shrink-0 flex-col gap-2">
        {game.replay !== undefined ? (
          <Button aria-describedby={infoId} onClick={() => navigate(`/partidas/${game.id}`)}>
            {REVIEW_LABEL}
          </Button>
        ) : null}
        <Button variant="danger" data-apagar="" aria-describedby={infoId} onClick={onDelete}>
          {DELETE_LABEL}
        </Button>
      </div>
    </li>
  );
}
