// A primeira partida por link de quem nunca jogou (spec 2026-12-28-convite-amigo §3.5): a mesa online de sempre, com as dicas do tutorial. O que
// cada dica diz é do modelo (`test/model/tutorial.test.ts`), e o painel, do tutorial (`tutorial.test.tsx`).
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSeat, loadTutorialState, saveSeat, saveTutorialState } from '../../src/model/storage.ts';
import { loadGuide } from '../../src/ui/invite/guide-loader.ts';
import { PlayOnline } from '../../src/ui/screens/PlayOnline.tsx';
import { RoomGate } from '../../src/ui/screens/RoomGate.tsx';
import { scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { CODE, fakeApi, memoryStore, roomMessage, seat, seriousViolations } from './support.tsx';

vi.mock('../../src/ui/invite/guide-loader.ts', async (original) => {
  const module = await original<typeof import('../../src/ui/invite/guide-loader.ts')>();
  return { loadGuide: vi.fn(module.loadGuide) };
});

const NOTE = 'Primeira vez? A mesa mostra o que tocar.';
const EQUIP_HINT = /^Ponha o \d+ no Ataque: toque na espada\.$/;
const SEATS = (['p1', 'p2'] as const).map((playerId) => ({
  playerId,
  nickname: playerId === 'p1' ? 'Duda' : 'Ana',
  connected: true,
  ready: false,
  wantsRematch: false,
}));
const EQUIP: ViewSpec = { me: 'p1', round: 1, phase: { kind: 'EQUIP' }, self: { pending: [7, 4] }, opponent: { pending: [5, 3] } };

const user = userEvent.setup();
const panel = () => screen.queryByRole('region', { name: 'Dica' });
const table = () => screen.findByRole('main', { name: 'Mesa' });

beforeEach(() => {
  window.history.replaceState(null, '', `/s/${CODE}`);
  // A marca que desliga as cenas do começo não importa aqui: sem `opening` nem `drawing` no `state`, a mesa abre direto.
  vi.mocked(loadGuide).mockClear();
});

/** A mesa de quem está sentado, na partida 1. */
function seated({ guided = true, prepare }: { guided?: boolean; prepare?: (store: ReturnType<typeof memoryStore>) => void } = {}) {
  const api = fakeApi();
  const store = memoryStore();
  saveSeat(store, CODE, seat(guided ? { guided: true } : {}));
  store.set('coringa:apelido', 'Duda');
  prepare?.(store);
  const view = render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
  const connection = api.connections[0]!;
  const start = (extra: { gameNo?: number; drawing?: true } = {}, seq = 1) =>
    act(async () => {
      connection.emitRoom(roomMessage({ status: 'PLAYING', seats: SEATS, gameNo: extra.gameNo ?? 1 }));
      connection.emitState(stateMessage(scenarioAt(EQUIP).view, { seq, epoch: seq, ...(extra.drawing ? { drawing: true } : {}) }));
      await vi.dynamicImportSettled();
    });
  const finish = () =>
    act(() => {
      const result = { kind: 'WIN', winner: 'p1', reason: 'HP' } as const;
      connection.emitRoom(roomMessage({ status: 'FINISHED', seats: SEATS, outcome: { gameNo: 1, result, cause: 'NORMAL' } }));
      connection.emitState(stateMessage(scenarioAt({ me: 'p1', phase: { kind: 'GAME_OVER', result } }).view, { seq: 2, epoch: 2 }));
    });
  return { api, store, connection, start, finish, ...view };
}

describe('quem recebe as dicas', () => {
  async function accept(prepare?: (store: ReturnType<typeof memoryStore>) => void) {
    const api = fakeApi();
    const store = memoryStore();
    prepare?.(store);
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    const field = await screen.findByLabelText('Seu apelido');
    const note = screen.queryByText(NOTE);
    await user.clear(field);
    await user.type(field, 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    await vi.waitFor(() => expect(loadSeat(store, CODE)).not.toBeNull());
    return { note, guided: loadSeat(store, CODE)!.guided };
  }

  it('quem nunca jogou é avisado de que a mesa mostra o que tocar, e o assento guarda isso', async () => {
    const { note, guided } = await accept();
    expect(note).not.toBeNull();
    expect(guided).toBe(true);
    // Pedidas já na entrada: na largada, a mesa não espera por elas.
    expect(loadGuide).toHaveBeenCalled();
  });

  it.each<[string, (store: ReturnType<typeof memoryStore>) => void]>([
    ['fez o tutorial', (store) => saveTutorialState(store, 'done')],
    ['pulou o tutorial', (store) => saveTutorialState(store, 'skipped')],
    ['já salvou um apelido', (store) => store.set('coringa:apelido', 'Bia')],
  ])('quem %s joga sem elas', async (_who, prepare) => {
    const { note, guided } = await accept(prepare);
    expect(note).toBeNull();
    expect(guided).toBeUndefined();
    expect(loadGuide).not.toHaveBeenCalled();
  });

  it('quem cria a sala sem nunca ter jogado também as recebe', async () => {
    const store = memoryStore();
    render(<PlayOnline api={fakeApi()} store={store} />);
    await user.type(screen.getByLabelText('Seu apelido'), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(loadSeat(store, CODE)!.guided).toBe(true);
  });
});

describe('a mesa com as dicas', () => {
  it('no Equipar, a frase pede a jogada e a carta acende; segue sendo a mesa online', async () => {
    const { start, container } = seated();
    await start();
    expect(await within(panel()!).findByText(EQUIP_HINT)).toBeInTheDocument();
    expect(container.querySelector('li[data-acesa]')).not.toBeNull();
    expect(screen.queryByText(/Tutorial, sem relógio/)).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('"Pular" some com elas, guarda a escolha e não troca a mesa', async () => {
    const { store, start } = seated();
    await start();
    const before = await table();
    await user.click(screen.getByRole('button', { name: 'Pular o tutorial' }));
    expect(panel()).toBeNull();
    expect(loadTutorialState(store)).toBe('skipped');
    expect(await table()).toBe(before);
  });

  it('a partida acabou: o tutorial conta como feito, o painel de fim é o de sempre, e a revanche vem sem dicas', async () => {
    const { store, start, finish } = seated();
    await start();
    finish();
    const end = await screen.findByRole('dialog', { name: 'Você venceu' });
    expect(within(end).queryByText(/4 K na Guarda/)).toBeNull();
    expect(within(end).getByRole('button', { name: 'Desafiar outro amigo' })).toBeInTheDocument();
    expect(loadTutorialState(store)).toBe('done');
    await start({ gameNo: 2 }, 3);
    await table();
    expect(panel()).toBeNull();
  });

  it('quem recarrega no meio da partida as reencontra; depois de pular, não', async () => {
    const first = seated();
    await first.start();
    expect(panel()).not.toBeNull();
    first.unmount();
    const again = seated({ prepare: (store) => saveTutorialState(store, 'skipped') });
    await again.start();
    await table();
    expect(panel()).toBeNull();
  });

  it('quem já jogou tem a mesa de sempre, e não baixa as dicas', async () => {
    const { start } = seated({ guided: false });
    await start();
    await table();
    expect(panel()).toBeNull();
    expect(loadGuide).not.toHaveBeenCalled();
  });

  it('se o pedaço das dicas não chega, joga-se sem elas', async () => {
    vi.mocked(loadGuide).mockRejectedValueOnce(new Error('sem rede'));
    const { start } = seated();
    await start();
    await table();
    expect(panel()).toBeNull();
  });
});
