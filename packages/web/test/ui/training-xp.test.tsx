// O XP no fim do treino (progressão, §3.1 e §3.2): só a vitória até o fim vale, e o navegador é quem a declara. A mesa inteira sobre uma sessão
// de verdade, com o banco de mentira. As tentativas e a conta certa são de `test/model/progress-store.test.ts`.
import type { GameResult, PlayerId } from '@coringa/engine';
import type { Outcome } from '@coringa/protocol';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRAINING_WAITS_MS } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { TrainingLevel } from '../../src/model/local-room.ts';
import type { Progress, XpGame } from '../../src/model/progress.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { won } from '../achievements-fixtures.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { prize } from '../wallet-fixtures.ts';
import { blockedError, fakeAccount, flush, sessionOf } from './account-harness.tsx';
import { cleanup, connect, emit, SCENE, seatOf, THEIRS } from './anim-harness.tsx';
import { roomMessage, seriousViolations } from './support.tsx';

const win = (winner: PlayerId): GameResult => ({ kind: 'WIN', winner, reason: 'HP' });
const line = (extra: Partial<XpGame> = {}) => xpGame({ code: null, reason: 'TRAINING', pool: 'TRAINING', xp: 40, fullXp: 40, ...extra });

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

interface Options {
  signedIn?: boolean;
  level?: TrainingLevel;
  tutorial?: true;
  strict?: boolean;
  /** O que o banco dá pela vitória. */
  xp?: number;
  /** O que ele diz do nível depois dela. */
  progress?: Partial<Progress>;
}

function mount({ signedIn = true, level = 'dificil', tutorial, strict = false, xp = 40, progress = { games: [line()] } }: Options = {}) {
  const m = connect(THEIRS, {});
  const account = fakeAccount({ signedIn, training: { xp }, progress: progressOfLevel9(progress) });
  const loadXpTable = vi.fn(() => Promise.resolve(null));
  const table = (
    <PlayTable session={m.session} store={account.store} training={level} tutorial={tutorial} loadXpTable={loadXpTable} onNewRoom={() => undefined} />
  );
  const view = render(strict ? <StrictMode>{table}</StrictMode> : table, { wrapper: account.wrapper });
  const finish = async (extra: Partial<Outcome> = {}) => {
    const outcome: Outcome = { gameNo: 1, result: win('p1'), cause: 'NORMAL', finalBlow: 'ATTACK', ...extra };
    await act(async () => {
      m.connection.emitRoom(roomMessage({ code: 'TREINO', status: 'FINISHED', seats: [seatOf('p1', 'Você'), seatOf('p2', 'Bot')], gameNo: outcome.gameNo, outcome }));
      await flush();
    });
  };
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
      await flush();
    });
  };
  /** Outra aba entrou com outra conta. */
  const enter = async (id: string) => {
    await act(async () => {
      const detach = account.controller.attach(window);
      account.store.set(ACCOUNT_KEY, sessionOf(id));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
      await flush();
    });
  };
  return { ...m, ...account, ...view, finish, wait, enter, loadXpTable };
}

const box = () => document.querySelector<HTMLElement>('[data-xp-fim]');

describe('a vitória no treino', () => {
  it('mostra que o XP vem, e depois quanto entrou, com o nível', async () => {
    const m = mount();
    let pay: (value: unknown) => void = () => undefined;
    m.auth.recordTraining.mockReturnValueOnce(new Promise((resolve) => (pay = resolve)));
    await m.finish();
    expect(box()).toHaveTextContent('XP a caminho');
    expect(screen.getByRole('button', { name: 'Revanche' })).toBeEnabled();
    pay({ xp: 40 });
    await m.wait(0);
    expect(box()).toHaveTextContent('+40 XP');
    expect(box()).toHaveTextContent('Nível 9320 de 400');
    expect(box()?.querySelector('.xp-nota')).toBeNull();
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('é registrada assim que a partida acaba, antes do painel, com o id da partida guardada e o nível do bot', async () => {
    const m = mount({ level: 'medio' });
    emit(m, THEIRS, [SCENE]);
    await m.finish();
    expect(screen.queryByRole('button', { name: 'Revanche' })).toBeNull();
    expect(m.auth.recordTraining).toHaveBeenCalledExactlyOnceWith(m.saved()[0]!.id, 'medio');
  });

  it('subiu de nível; e a patente nova', async () => {
    const first = mount({ progress: { games: [line({ levelBefore: 8, levelAfter: 9 })], have: 30 } });
    await first.finish();
    expect(box()).toHaveTextContent('Nível 9!');
    expect(box()).toHaveTextContent('+40 XP30 de 400');
    first.unmount();

    const second = mount({ progress: { games: [line({ levelBefore: 9, levelAfter: 10 })], level: 10, have: 20, need: 600 } });
    await second.finish();
    expect(box()).toHaveTextContent('Você virou Cavaleiro!');
  });

  it('com os guizos ligados, só os do nível: o treino não os dá', async () => {
    const wallet = { coins: 487, card: { open: false, turned: 10 } };
    const first = mount({ progress: { ...wallet, games: [line()] } });
    await first.finish();
    expect(box()).toHaveTextContent('+40 XP');
    expect(box()).not.toHaveTextContent('guizo');
    first.unmount();

    const second = mount({ progress: { ...wallet, games: [line({ levelBefore: 8, levelAfter: 9, prize: prize(20) })], have: 30 } });
    await second.finish();
    expect(box()?.querySelector('.gz-dupla')).toHaveTextContent(/^\+40 XP$/);
    expect(box()?.querySelector('.gz-nivel')).toHaveTextContent('Pelo nível: +20 guizos');
  });

  it('a que alcança o limite do dia paga o que falta, e diz por quê', async () => {
    const m = mount({ xp: 30, progress: { games: [line({ xp: 30 })] } });
    await m.finish();
    expect(box()).toHaveTextContent('+30 XP');
    expect(box()).toHaveTextContent('Você chegou ao limite de hoje no treino');
  });

  it('com o limite já gasto, zero, o nível e o porquê', async () => {
    const m = mount({ xp: 0, progress: { games: [line()] } });
    await m.finish();
    expect(box()).toHaveTextContent('0 XP');
    expect(box()).not.toHaveTextContent('+');
    expect(box()).toHaveTextContent('Nível 9320 de 400');
    expect(box()).toHaveTextContent('Você chegou ao limite de hoje no treino');
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('com as conquistas ligadas, a medalha do treino aparece igual, e com o limite gasto a frase diz que ela não conta', async () => {
    const first = mount({ progress: { achievements: true, games: [line({ achievements: [won('domador-de-robos', 20)] })] } });
    await first.finish();
    expect(box()?.querySelector('.cq-aviso')).toHaveTextContent(/^Domador de robôs\+20 guizosNova medalha de bronze$/);
    first.unmount();

    const second = mount({ xp: 30, progress: { achievements: true, games: [line({ xp: 30 })] } });
    await second.finish();
    expect(box()?.querySelector('.xp-nota')).toHaveTextContent(/^Você chegou ao limite de hoje no treino$/);
    second.unmount();

    const third = mount({ xp: 0, progress: { achievements: true, games: [line()] } });
    await third.finish();
    expect(box()?.querySelector('.xp-nota')).toHaveTextContent(/^Você chegou ao limite de hoje no treino: esta vitória não vale XP nem conquista$/);
  });

  it('quem entra com outra conta com a lista das medalhas aberta não as vê', async () => {
    const m = mount({ progress: { achievements: true, games: [line({ achievements: [won('aquecimento', 5), won('domador-de-robos', 20)] })] } });
    await m.finish();
    fireEvent.click(screen.getByRole('button', { name: 'e mais 1' }));
    expect(screen.getByRole('dialog', { name: '2 medalhas nesta partida' })).toBeInTheDocument();
    await m.enter('u2');
    expect(screen.queryByRole('dialog', { name: /medalhas/ })).toBeNull();
    expect(document.body).not.toHaveTextContent('Domador de robôs');
  });

  it('se não der para registrar, diz isso, e não promete a Jornada', async () => {
    const m = mount();
    m.auth.recordTraining.mockRejectedValue(new Error('sem rede'));
    await m.finish();
    expect(box()).toHaveTextContent('XP a caminho');
    for (const ms of TRAINING_WAITS_MS) await m.wait(ms);
    expect(box()).toHaveTextContent('Não deu para registrar o XP deste treino.');
    expect(box()).not.toHaveTextContent('Jornada');
  });

  it('se entrou e o nível não veio, vai aparecer na Jornada', async () => {
    const m = mount();
    m.auth.progress.mockRejectedValue(new Error('sem rede'));
    await m.finish();
    expect(box()).toHaveTextContent('O XP desta partida vai aparecer na sua Jornada.');
  });

  it('com o XP desligado no banco, não mostra nada', async () => {
    const m = mount({ xp: 0, progress: { on: false } });
    await m.finish();
    expect(box()).toBeNull();
  });

  it('com a conta bloqueada, um pedido só, e nada na faixa do fim', async () => {
    const m = mount();
    m.auth.recordTraining.mockRejectedValue(blockedError());
    await m.finish();
    for (const ms of TRAINING_WAITS_MS) await m.wait(ms);
    expect(m.auth.recordTraining).toHaveBeenCalledOnce();
    expect(box()).toBeNull();
  });

  it('o XP da partida 1 não aparece no fim da 2, que tem o seu pedido', async () => {
    const m = mount();
    await m.finish();
    expect(box()).toHaveTextContent('+40 XP');
    m.auth.recordTraining.mockReturnValueOnce(new Promise(() => undefined));
    await m.finish({ gameNo: 2 });
    expect(box()).toHaveTextContent('XP a caminho');
    const ids = m.auth.recordTraining.mock.calls.map(([id]) => id);
    expect(new Set(ids).size).toBe(2);
  });

  it('no modo estrito, e com a sala repetida pela revanche pedida, um pedido só', async () => {
    const m = mount({ strict: true });
    await m.finish();
    await m.finish();
    expect(m.auth.recordTraining).toHaveBeenCalledOnce();
    expect(box()).toHaveTextContent('+40 XP');
  });

  it('quem entra com outra conta no painel aberto não vê nem ganha o XP dela; a primeira, de volta, vê', async () => {
    const m = mount();
    await m.finish();
    await m.enter('u2');
    expect(box()).toBeNull();
    await m.enter('u1');
    expect(box()).toHaveTextContent('+40 XP');
    expect(m.auth.recordTraining).toHaveBeenCalledOnce();
  });
});

describe('quando o treino não vale XP', () => {
  it.each([
    ['a derrota', {}, { result: win('p2') }],
    ['a desistência do bot', {}, { cause: 'CONCEDE' }],
    ['a sua desistência', {}, { cause: 'CONCEDE', result: win('p2') }],
    ['o empate', {}, { result: null }],
    ['o tutorial', { level: 'facil', tutorial: true }, {}],
    ['o convidado', { signedIn: false }, {}],
  ] as [string, Options, Partial<Outcome>][])('%s não pede nem mostra nada', async (_, options, end) => {
    const m = mount(options);
    // A mesa pergunta o nível uma vez ao abrir, para o retrato; o que conta aqui é o que vem depois.
    await act(flush);
    m.auth.progress.mockClear();
    await m.finish(end);
    expect(screen.getByRole('button', { name: 'Revanche' })).toBeEnabled();
    expect(box()).toBeNull();
    expect(m.auth.recordTraining).not.toHaveBeenCalled();
    expect(m.auth.progress).not.toHaveBeenCalled();
    expect(m.loadXpTable).not.toHaveBeenCalled();
  });

  it('o convidado segue com o convite de hoje, sem número', async () => {
    const m = mount({ signedIn: false });
    await m.finish();
    expect(screen.getByText('Entre pelo Início para guardar e rever as próximas partidas.')).toBeInTheDocument();
  });
});
