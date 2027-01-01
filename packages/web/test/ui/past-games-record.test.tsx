// A mesa guarda na conta a partida terminada (desenho das contas, 2026-12-23): uma linha por partida, no instante em que a sala vira
// FINISHED, com o replay quando a conexão o entregou antes (o treino) ou, quando ele chega depois (online: o servidor manda o `room` e só
// então o `replay`), acrescentado à mesma linha. A mesa é a `PlayTable` sobre uma `Session` de verdade com uma `FakeConnection`; o banco é
// o de mentira. A conta falhar nunca pode quebrar o painel de fim.
import { RULES_VERSION, makeConfig, type GameResult, type PlayerId, type Replay } from '@coringa/engine';
import type { Look, RoomMessage, Score } from '@coringa/protocol';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TrainingLevel } from '../../src/model/local-room.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import { saveSeat } from '../../src/model/storage.ts';
import { RoomGate } from '../../src/ui/screens/RoomGate.tsx';
import { PlayTable, type PlayTableProps } from '../../src/ui/table/PlayTable.tsx';
import { useRecordPastGame } from '../../src/ui/table/useRecordPastGame.ts';
import { realReplay, stateMessage, viewAt } from '../fixtures.ts';
import { advance, cleanup, connect, emit, EXODIA, EXODIA_OVER, seatOf, THEIRS } from './anim-harness.tsx';
import { fakeAccount, flush } from './account-harness.tsx';
import { CODE, fakeApi, memoryStore, roomMessage, seat } from './support.tsx';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const win = (winner: PlayerId, reason: Extract<GameResult, { kind: 'WIN' }>['reason'] = 'HP'): GameResult => ({
  kind: 'WIN',
  winner,
  reason,
});

/** Um replay de forma válida (o que o motor julga é problema da tela de replay, não da gravação). */
function replayOf(name: string): Replay {
  return {
    name,
    config: makeConfig(),
    seed: name,
    players: ['p1', 'p2'],
    steps: [
      { player: 'p1', action: { type: 'EQUIP', destinations: [] } },
      { player: 'p2', action: { type: 'EQUIP', destinations: [] } },
    ],
  };
}

const SEATS: RoomMessage['seats'] = [seatOf('p1', 'André'), seatOf('p2', 'Duda')];

interface MountOptions {
  /** Treino contra o bot, e o nível. Sem ele a mesa é online (sala `ABC234`). */
  training?: TrainingLevel;
  /** `false`: convidado. */
  signedIn?: boolean;
  /** As partidas que já estão na conta (uma página de antes as gravou). */
  games?: PastGame[];
  strict?: boolean;
  /** A sala já abre em FINISHED (a página recarregou depois do fim). */
  finished?: boolean;
}

/** A sala que abre já em FINISHED: a partida 1, ganha por p1. */
const FINISHED_ROOM: Parameters<typeof roomMessage>[0] = {
  status: 'FINISHED',
  seats: SEATS,
  score: { p1: 1, p2: 0 },
  outcome: { gameNo: 1, result: win('p1'), cause: 'NORMAL' },
};

function mount(options: MountOptions = {}) {
  const m = connect(THEIRS, options.finished ? { room: FINISHED_ROOM } : {});
  const account = fakeAccount({ signedIn: options.signedIn, games: options.games });
  const table: ReactNode = <PlayTable session={m.session} store={account.store} training={options.training} onNewRoom={() => undefined} />;
  const rendered = render(options.strict ? <StrictMode>{table}</StrictMode> : table, { wrapper: account.wrapper });
  return { ...m, account, ...rendered };
}

type Mounted = ReturnType<typeof mount>;

interface FinishOptions {
  gameNo?: number;
  result?: GameResult | null;
  score?: Score;
  /** O replay que a conexão entrega antes do `room` em FINISHED (o treino; o servidor, online, o manda depois: `deliverReplay`). */
  replay?: Replay;
  /** O assento de quem joga recebe revanche pedida (a sala reemite o `room` com o mesmo `gameNo`). */
  mineWants?: boolean;
}

/** Como a `LocalRoom`: o `replay` primeiro, o `room` em FINISHED depois, cada um no seu `act`. Sem `replay`, só o `room`. */
function finish(m: Pick<Mounted, 'connection'>, options: FinishOptions = {}) {
  const gameNo = options.gameNo ?? 1;
  if (options.replay) {
    const replay = options.replay;
    act(() => m.connection.emit({ type: 'replay', replay: { t: 'replay', gameNo, replay } }));
  }
  act(() =>
    m.connection.emitRoom(
      roomMessage({
        status: 'FINISHED',
        gameNo,
        seats: SEATS.map((seat) => ({ ...seat, wantsRematch: seat.playerId === 'p1' && (options.mineWants ?? false) })),
        score: options.score ?? { p1: 1, p2: 0 },
        outcome: { gameNo, result: options.result === undefined ? win('p1') : options.result, cause: 'NORMAL' },
      }),
    ),
  );
}

/** A sala volta a PLAYING numa partida nova (a revanche): o replay da anterior sai da sessão. */
function startGame(m: Pick<Mounted, 'connection'>, gameNo: number) {
  act(() => m.connection.emitRoom(roomMessage({ status: 'PLAYING', gameNo, seats: SEATS })));
}

/** Como o servidor online: o `replay` da partida chega depois do `room` em FINISHED, numa mensagem só dele. */
function deliverReplay(m: Pick<Mounted, 'connection'>, gameNo: number, replay: Replay) {
  act(() => m.connection.emit({ type: 'replay', replay: { t: 'replay', gameNo, replay } }));
}

/** O que está na conta, depois de a gravação em curso acabar. */
async function rows({ account }: Pick<Mounted, 'account'>): Promise<PastGame[]> {
  await act(flush);
  return account.saved();
}
const INVITE = 'Entre pelo Início para guardar e rever as próximas partidas.';
const NOT_SAVED = 'Não deu para guardar esta partida.';
const reviewButton = () => screen.queryByRole('button', { name: 'Rever a partida' });

describe('a história da partida no painel de fim (spec 2026-12-23-cinco-melhorias §5)', () => {
  it('vem do replay que a conexão entrega, também para quem não entrou na conta', async () => {
    const m = mount();
    finish(m, { replay: realReplay('historia-1'), result: win('p1') });
    await waitFor(() => expect(document.querySelector('[data-historia] [data-virada]')).toHaveTextContent(/passou à frente\.|Sem virada|O Juízo Final decidiu\./));
    expect(document.querySelector('[data-historia] [data-maior-golpe]')).toHaveTextContent(/^Maior golpe\d+(seu|dele), rodada \d+$/);
  });
});

describe('a mesa grava a partida terminada', () => {
  it('no treino: uma linha com o replay, o nível, o assento, os apelidos, o placar e a versão das regras', async () => {
    const m = mount({ training: 'medio' });
    expect(await rows(m)).toEqual([]);

    const replay = replayOf('treino-t1');
    finish(m, { replay, score: { p1: 1, p2: 0 } });

    const [row, ...others] = await rows(m);
    expect(others).toEqual([]);
    expect(row).toEqual({
      id: expect.stringMatching(/^[0-9a-z]+-[0-9a-z]+$/),
      date: 10_000,
      mode: { kind: 'training', level: 'medio' },
      seat: 'p1',
      names: { me: 'André', opponent: 'Duda' },
      outcome: { gameNo: 1, result: win('p1'), cause: 'NORMAL' },
      rounds: 7,
      score: { p1: 1, p2: 0 },
      rulesVersion: RULES_VERSION,
      replay,
    });
  });

  it('online: sem replay, com o código da sala, e o id da sala e do número da partida', async () => {
    const m = mount();
    finish(m, { gameNo: 3, result: win('p2', 'EXODIA'), score: { p1: 1, p2: 2 } });

    expect(await rows(m)).toEqual([
      {
        id: 'abc234-3',
        date: 10_000,
        mode: { kind: 'online', code: CODE },
        seat: 'p1',
        names: { me: 'André', opponent: 'Duda' },
        outcome: { gameNo: 3, result: win('p2', 'EXODIA'), cause: 'NORMAL' },
        rounds: 7,
        score: { p1: 1, p2: 2 },
        rulesVersion: RULES_VERSION,
      },
    ]);
  });

  it('a partida sem resultado (os dois saíram) também fica na lista', async () => {
    const m = mount();
    finish(m, { result: null });
    expect((await rows(m)).map((row) => row.outcome.result)).toEqual([null]);
  });

  it('só uma vez, mesmo sob <StrictMode> (o efeito roda duas vezes) e com a sala reemitida', async () => {
    const m = mount({ training: 'facil', strict: true });
    finish(m, { replay: replayOf('treino-s') });
    expect(await rows(m)).toHaveLength(1);

    // O servidor reemite o `room` da mesma partida (revanche pedida, oponente que sai): não é outra partida.
    finish(m, { mineWants: true });
    finish(m, { mineWants: false });
    expect(await rows(m)).toHaveLength(1);
    expect((await rows(m))[0]!.replay).toEqual(replayOf('treino-s'));
  });

  it('sob <StrictMode>, a mesa que já abre com a sala em FINISHED grava uma vez', async () => {
    const m = mount({ training: 'medio', strict: true, finished: true });
    expect(await rows(m)).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
  });

  it('online, voltar a uma sala já terminada (recarregar a página) não repete a partida: o id é o mesmo', async () => {
    const first = mount({ strict: true, finished: true });
    const saved = await rows(first);
    expect(saved).toMatchObject([{ id: 'abc234-1', mode: { kind: 'online', code: CODE } }]);
    first.unmount();

    const again = mount({ games: saved, finished: true });
    expect(await rows(again)).toEqual(saved);
  });

  it('uma partida em curso não grava nada', async () => {
    const m = mount({ training: 'medio' });
    startGame(m, 1);
    expect(m.account.auth.saveGame).not.toHaveBeenCalled();
    expect(await rows(m)).toEqual([]);
  });

  it('a revanche é outra partida: a segunda linha tem o seu `gameNo` e o seu replay, e não herda o da primeira', async () => {
    const m = mount({ training: 'medio' });
    finish(m, { replay: replayOf('treino-a'), score: { p1: 1, p2: 0 } });
    startGame(m, 2);
    finish(m, { gameNo: 2, replay: replayOf('treino-a-2'), result: win('p2'), score: { p1: 1, p2: 1 } });
    startGame(m, 3);
    // A terceira não recebe replay: a linha dela fica sem, e o da segunda não passa para ela.
    finish(m, { gameNo: 3, result: win('p1'), score: { p1: 2, p2: 1 } });

    const saved = await rows(m);
    expect(saved.map((row) => row.outcome.gameNo)).toEqual([3, 2, 1]);
    expect(saved.map((row) => row.replay?.name)).toEqual([undefined, 'treino-a-2', 'treino-a']);
    expect(saved.map((row) => row.score)).toEqual([
      { p1: 2, p2: 1 },
      { p1: 1, p2: 1 },
      { p1: 1, p2: 0 },
    ]);
  });

  it('grava na hora em que a sala vira FINISHED, mesmo com a cena do último golpe ainda tocando (o painel espera, a linha não)', async () => {
    const m = mount({ training: 'dificil' });
    emit(m, EXODIA_OVER, [EXODIA]);
    finish(m, { result: win('p2', 'EXODIA'), replay: replayOf('treino-exodia') });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await rows(m)).toHaveLength(1);
    // A cena da Exódia é longa (sub-projeto 6 §7.3): 5,8 s.
    advance(6_000);
    expect(screen.getByRole('dialog', { name: 'Duda venceu' })).toBeInTheDocument();
    expect(await rows(m)).toHaveLength(1);
  });

  it('como convidado não grava nada, e o fim traz o convite no lugar do "Rever a partida"', async () => {
    const m = mount({ training: 'medio', signedIn: false });
    finish(m, { replay: replayOf('treino-convidado') });
    expect(await rows(m)).toEqual([]);
    expect(m.account.load).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
    expect(screen.getByText(INVITE)).toBeInTheDocument();
    expect(reviewButton()).not.toBeInTheDocument();
  });

  it('quem entra na conta depois do fim não leva a partida de convidado', async () => {
    const m = mount({ signedIn: false });
    finish(m, {});
    await act(() => m.account.controller.finish('abc'));
    deliverReplay(m, 1, replayOf('tarde'));
    expect(await rows(m)).toEqual([]);
    expect(reviewButton()).not.toBeInTheDocument();
  });
});

describe('o banco que recusa', () => {
  it('três tentativas; depois o fim avisa, e o "Rever a partida" segue valendo nesta página', async () => {
    const m = mount({ training: 'medio' });
    m.account.auth.saveGame.mockRejectedValue(new Error('fora do ar'));
    finish(m, { replay: replayOf('treino-sem-rede') });
    await act(flush);
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    for (const ms of [2_000, 5_000]) {
      advance(ms);
      await act(flush);
    }
    expect(m.account.auth.saveGame).toHaveBeenCalledTimes(3);
    expect(screen.getByText(NOT_SAVED)).toBeInTheDocument();
    expect(reviewButton()).toBeInTheDocument();

    // Uma leva de tentativas por partida: a sala reemitida não grava de novo.
    finish(m, { mineWants: true });
    await act(flush);
    expect(m.account.auth.saveGame).toHaveBeenCalledTimes(3);
  });
});

describe('"Rever a partida" no painel de fim', () => {
  it('aparece com o replay gravado e leva a /partidas/<id> da linha', async () => {
    const m = mount({ training: 'medio' });
    finish(m, { replay: replayOf('treino-rever') });

    const id = (await rows(m))[0]!.id;
    await m.user.click(screen.getByRole('button', { name: 'Rever a partida' }));
    expect(window.location.pathname).toBe(`/partidas/${id}`);
  });

  it('no treino troca a entrada do histórico (o Voltar do replay vai ao início); online empilha uma (o Voltar volta à sala)', async () => {
    const training = mount({ training: 'medio' });
    finish(training, { replay: replayOf('treino-voltar') });
    const trainingLength = window.history.length;
    await training.user.click(screen.getByRole('button', { name: 'Rever a partida' }));
    expect(window.location.pathname).toBe(`/partidas/${(await rows(training))[0]!.id}`);
    expect(window.history.length).toBe(trainingLength);
    training.unmount();

    const online = mount();
    finish(online, { replay: replayOf('online-voltar') });
    const onlineLength = window.history.length;
    await online.user.click(screen.getByRole('button', { name: 'Rever a partida' }));
    expect(window.location.pathname).toBe(`/partidas/${(await rows(online))[0]!.id}`);
    expect(window.history.length).toBe(onlineLength + 1);
  });

  it('não aparece enquanto a partida não tem replay: online que ainda não o recebeu, nem o treino sem ele', async () => {
    const online = mount();
    finish(online, {});
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
    expect(reviewButton()).not.toBeInTheDocument();
    online.unmount();

    const training = mount({ training: 'medio' });
    finish(training, {});
    expect(await rows(training)).toHaveLength(1);
    expect(reviewButton()).not.toBeInTheDocument();
  });

  it('o da revanche não herda o botão da partida anterior', async () => {
    const m = mount({ training: 'medio' });
    finish(m, { replay: replayOf('treino-1') });
    expect(reviewButton()).toBeInTheDocument();

    startGame(m, 2);
    finish(m, { gameNo: 2 });
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
    expect(reviewButton()).not.toBeInTheDocument();
  });
});

describe('online: o replay chega depois do FINISHED', () => {
  it('online, o replay que chega depois do FINISHED entra na linha e o "Rever" aparece', async () => {
    const m = mount();
    finish(m, {});

    // O servidor manda o `room` em FINISHED e só então o `replay`: a linha já existe, sem ele.
    const [before] = await rows(m);
    expect(before).toMatchObject({ id: 'abc234-1', mode: { kind: 'online', code: CODE } });
    expect(before).not.toHaveProperty('replay');
    expect(reviewButton()).not.toBeInTheDocument();

    const replay = replayOf('online-1');
    deliverReplay(m, 1, replay);

    // A mesma linha (o mesmo id, no mesmo lugar), agora com o replay.
    const saved = await rows(m);
    expect(saved).toEqual([{ ...before, replay }]);
    expect(screen.getByRole('dialog', { name: 'Você venceu' })).toBeInTheDocument();
    await m.user.click(screen.getByRole('button', { name: 'Rever a partida' }));
    expect(window.location.pathname).toBe(`/partidas/${before!.id}`);
  });

  it('o replay que já está no snapshot no FINISHED entra na gravação direto', async () => {
    // O treino emite o replay antes do `room` em FINISHED; online a ordem também é aceita, se chegar assim.
    for (const options of [{ training: 'medio' }, {}] satisfies MountOptions[]) {
      const m = mount(options);
      const replay = replayOf('antes-do-room');
      finish(m, { replay });

      // Uma gravação só, já com ele.
      expect(await rows(m)).toHaveLength(1);
      expect(m.account.auth.saveGame).toHaveBeenCalledOnce();
      expect((await rows(m))[0]!.replay).toEqual(replay);
      expect(reviewButton()).toBeInTheDocument();
      m.unmount();
    }
  });

  it('as duas ordens de chegada dão a mesma linha', async () => {
    const replay = replayOf('ordem');
    const first = mount({ strict: true });
    finish(first, { replay });
    const direct = (await rows(first))[0]!;
    first.unmount();

    const second = mount({ strict: true });
    finish(second, {});
    deliverReplay(second, 1, replay);
    expect((await rows(second))[0]).toEqual(direct);
  });

  it('recarregar com a sala FINISHED não duplica e anexa o replay que faltava', async () => {
    // A primeira página: a sala já terminada e nenhum replay antes de a página fechar.
    const first = mount({ finished: true });
    const saved = await rows(first);
    expect(saved).toHaveLength(1);
    expect(saved[0]).not.toHaveProperty('replay');
    first.unmount();

    // A página recarregada: o `hello` devolve o `room`, depois o `state` e o `replay`.
    const again = mount({ games: saved, finished: true, strict: true });
    expect(await rows(again)).toEqual(saved);
    expect(reviewButton()).not.toBeInTheDocument();

    const replay = replayOf('recarregou');
    deliverReplay(again, 1, replay);
    expect(await rows(again)).toMatchObject([{ id: 'abc234-1', replay }]);
    await again.user.click(screen.getByRole('button', { name: 'Rever a partida' }));
    expect(window.location.pathname).toBe('/partidas/abc234-1');
  });

  it('o `room` em FINISHED e o `replay` no mesmo `act` (a mesma renderização) dão uma gravação só, já com ele', async () => {
    const m = mount();
    const replay = replayOf('mesmo-act');
    act(() => {
      m.connection.emitRoom(roomMessage(FINISHED_ROOM));
      m.connection.emit({ type: 'replay', replay: { t: 'replay', gameNo: 1, replay } });
    });
    expect(await rows(m)).toMatchObject([{ id: 'abc234-1', replay }]);
    expect(m.account.auth.saveGame).toHaveBeenCalledOnce();
    expect(reviewButton()).toBeInTheDocument();
  });

  it('a linha que já tem o replay não muda quando ele chega de novo (recarregar)', async () => {
    const replay = replayOf('ja-tinha');
    const first = mount();
    finish(first, { replay });
    const saved = await rows(first);
    first.unmount();

    const again = mount({ games: saved, finished: true });
    deliverReplay(again, 1, replayOf('outro-conteudo'));
    expect((await rows(again))[0]!.replay).toEqual(replay);
    expect(reviewButton()).toBeInTheDocument();
  });

  it('anexa uma vez só: sob <StrictMode> e com o replay e o `room` reenviados', async () => {
    const m = mount({ strict: true });
    finish(m, {});
    await act(flush);
    const replay = replayOf('uma-vez');
    deliverReplay(m, 1, replay);
    await act(flush);
    expect(m.account.auth.saveGame).toHaveBeenCalledTimes(2);

    // O servidor reenvia o replay (a volta do `hello`) e o `room` da mesma partida: nada mais é gravado.
    deliverReplay(m, 1, replay);
    finish(m, { mineWants: true });
    deliverReplay(m, 1, replay);
    expect(await rows(m)).toMatchObject([{ replay }]);
    expect(m.account.auth.saveGame).toHaveBeenCalledTimes(2);
  });

  it('um replay de outra partida é ignorado', async () => {
    const m = mount();
    finish(m, {});

    // O replay da partida 2 chega com a sala ainda na 1: não entra na linha da 1.
    deliverReplay(m, 2, replayOf('outra'));
    expect(await rows(m)).toHaveLength(1);
    expect((await rows(m))[0]).not.toHaveProperty('replay');
    expect(reviewButton()).not.toBeInTheDocument();

    // A revanche: a partida 2 acaba e recebe o seu; a linha da 1 continua sem.
    startGame(m, 2);
    finish(m, { gameNo: 2, result: win('p2'), score: { p1: 1, p2: 1 } });
    deliverReplay(m, 2, replayOf('dois'));
    // Um replay atrasado da partida 1 também não entra, nem na linha da 1 nem na da 2.
    deliverReplay(m, 1, replayOf('um-atrasado'));

    const saved = await rows(m);
    expect(saved.map((row) => row.outcome.gameNo)).toEqual([2, 1]);
    expect(saved.map((row) => row.replay?.name)).toEqual(['dois', undefined]);
  });

  it('o hook também confere o `gameNo`: um replay de outra partida, mesmo que chegasse a ele, não entra', async () => {
    const m = connect(THEIRS, { room: FINISHED_ROOM });
    const account = fakeAccount();
    const snapshot = m.session.snapshot();
    const names = { self: 'André', opponent: 'Duda' };
    const { result, rerender } = renderHook(
      ({ snap }) => useRecordPastGame(snap, m.view, names, undefined),
      { initialProps: { snap: snapshot }, wrapper: account.wrapper },
    );
    expect(result.current.game).not.toBeNull();
    expect(result.current.game).not.toHaveProperty('replay');

    rerender({ snap: { ...snapshot, replay: { t: 'replay', gameNo: 2, replay: replayOf('outra') } } });
    expect((await rows({ account }))[0]).not.toHaveProperty('replay');
    expect(result.current.game).not.toHaveProperty('replay');

    // Com o `gameNo` da partida gravada, entra.
    rerender({ snap: { ...snapshot, replay: { t: 'replay', gameNo: 1, replay: replayOf('certa') } } });
    expect((await rows({ account }))[0]!.replay?.name).toBe('certa');
    expect(result.current.game?.replay?.name).toBe('certa');
  });
});

describe('a sala que termina e fecha em seguida (4000)', () => {
  /** A mesa de verdade: `RoomGate` com a `Session` sobre uma `FakeConnection`, e a sala já em partida. */
  function openGate() {
    window.history.replaceState(null, '', `/s/${CODE}`);
    const api = fakeApi();
    const account = fakeAccount();
    saveSeat(account.store, CODE, seat());
    render(<RoomGate code={CODE} api={api} store={account.store} marks={memoryStore()} />, { wrapper: account.wrapper });
    const connection = api.connections[0]!;
    act(() => {
      connection.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1, seats: SEATS }));
      connection.emitState(stateMessage(viewAt(), { seq: 2 }));
    });
    expect(screen.getByRole('main', { name: 'Mesa' })).toBeInTheDocument();
    return { connection, account };
  }

  /** A sala que expirou no meio da partida: `ABANDONED`, sem resultado. */
  const abandoned = () =>
    roomMessage({
      status: 'FINISHED',
      gameNo: 1,
      seats: SEATS,
      outcome: { gameNo: 1, result: null, cause: 'ABANDONED' },
    });

  it('room FINISHED → replay → closed 4000: o replay entra na linha antes de a tela de parada desmontar a mesa', async () => {
    const gate = openGate();
    const { connection } = gate;
    const replay = replayOf('expirou');

    act(() => connection.emitRoom(abandoned()));
    expect(await rows(gate)).toHaveLength(1);
    expect((await rows(gate))[0]).not.toHaveProperty('replay');

    act(() => connection.emit({ type: 'replay', replay: { t: 'replay', gameNo: 1, replay } }));
    expect((await rows(gate))[0]!.replay).toEqual(replay);

    act(() => connection.emitClosed(4000, true));
    // A mesa saiu e a tela de parada entrou; a partida continua na lista, com o replay, para o "Rever".
    expect(screen.getByRole('heading', { name: 'Essa sala não existe mais' })).toBeInTheDocument();
    expect(screen.queryByRole('main', { name: 'Mesa' })).not.toBeInTheDocument();
    expect(await rows(gate)).toHaveLength(1);
    expect((await rows(gate))[0]).toMatchObject({
      id: 'abc234-1',
      outcome: { gameNo: 1, result: null, cause: 'ABANDONED' },
      replay,
    });
  });
});

describe('as aparências gravadas com a partida (decks e raças, fatia 2, G3 e G4)', () => {
  const FANTASY: Look = { deck: 'bestiario', race: 'egipcio' };
  const CORDEL: Look = { deck: 'cordel', race: 'bufao' };

  /** A mesa com as preferências dadas e as props do modo (o treino, o tutorial ou o online). */
  function mountWith(props: Partial<PlayTableProps>, look?: Look) {
    const m = connect(THEIRS, look === undefined ? {} : { prefs: { look } });
    const account = fakeAccount();
    render(<PlayTable session={m.session} store={account.store} onNewRoom={() => undefined} {...props} />, { wrapper: account.wrapper });
    return { ...m, account };
  }

  it('o treino grava a sua aparência e a do bot (G1)', async () => {
    const m = mountWith({ training: 'medio' }, FANTASY);
    finish(m);
    expect((await rows(m))[0]!.looks).toEqual({ me: FANTASY, opponent: { deck: 'celestial', race: 'egipcio' } });
  });

  it('o treino padrão não grava aparências: a linha fica como a de hoje, e sem elas o replay já é Cordel', async () => {
    const m = mountWith({ training: 'medio' }, CORDEL);
    finish(m);
    expect(await rows(m)).toHaveLength(1);
    expect((await rows(m))[0]).not.toHaveProperty('looks');
  });

  it.each([
    ['o tutorial', { training: 'facil', tutorial: true } as const],
    ['a partida online', {} as const],
  ])('%s não grava aparências, nem com a preferência fantasy (G4)', async (_, props) => {
    const m = mountWith(props, FANTASY);
    finish(m);
    expect(await rows(m)).toHaveLength(1);
    expect((await rows(m))[0]).not.toHaveProperty('looks');
  });
});
