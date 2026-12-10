// Quando a mesa e o replay pedem o vídeo do Juízo Final (spec 2026-12-09 §6.2): quando uma Guarda chega a 2 K, de qualquer lado, no
// corte da janela (e de novo quando a orientação muda); e o replay de uma partida que acabou no Juízo Final, ao montar. Arquivo à
// parte: o `vi.mock` do carregador das cenas vale para o arquivo inteiro.
import { RULES_VERSION } from '@coringa/engine';
import type { Deadline } from '@coringa/protocol';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EMPTY_HISTORY } from '../../src/model/history.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import type { ReplayTrack } from '../../src/model/replay-track.ts';
import { Session } from '../../src/model/session.ts';
import { DEFAULT_PREFS } from '../../src/model/storage.ts';
import { prefetchFinalJudgmentVideo } from '../../src/ui/anim/scenes-loader.ts';
import { ReplayViewer } from '../../src/ui/screens/ReplayViewer.tsx';
import { Table } from '../../src/ui/table/Table.tsx';
import { FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { roomMessage } from './support.tsx';

vi.mock('../../src/ui/anim/scenes-loader.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/ui/anim/scenes-loader.ts')>()),
  prefetchFinalJudgmentVideo: vi.fn(),
}));

const LANDSCAPE = '(min-aspect-ratio: 1/1)';
/** A janela falsa: deitada ou em pé, e quem escuta a troca. */
let landscape = true;
const listeners = new Set<() => void>();

beforeEach(() => {
  landscape = true;
  listeners.clear();
  vi.mocked(prefetchFinalJudgmentVideo).mockClear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return query === LANDSCAPE && landscape;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

function table(spec: ViewSpec) {
  const { view } = scenarioAt(spec);
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')] });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  return <Table snapshot={session.snapshot()} remainingMs={(deadline: Deadline) => session.remainingMs(deadline)} />;
}

it('pede o vídeo quando uma Guarda chega ao limite', () => {
  const { rerender } = render(table({ self: { guard: ['K'] }, opponent: { guard: ['K'] } }));
  expect(prefetchFinalJudgmentVideo).not.toHaveBeenCalled();
  rerender(table({ self: { guard: ['K'] }, opponent: { guard: ['K', 'K'] } }));
  expect(prefetchFinalJudgmentVideo).toHaveBeenCalledWith('16x9', false);
});

it('pede o outro corte quando a orientação muda', () => {
  render(table({ self: { guard: ['K', 'K'] } }));
  expect(prefetchFinalJudgmentVideo).toHaveBeenLastCalledWith('16x9', false);
  act(() => {
    landscape = false;
    for (const listener of listeners) listener();
  });
  expect(prefetchFinalJudgmentVideo).toHaveBeenLastCalledWith('9x16', false);
});

it('o replay de partida que acabou no Juízo Final pede ao montar', () => {
  const view = scenarioAt({ self: { guard: [] }, opponent: { guard: [] } }).view;
  const track: ReplayTrack = {
    frames: [{ state: stateMessage(view, { seq: 1, epoch: 0 }), round: view.round, history: EMPTY_HISTORY }],
    stoppedAt: null,
    rounds: [{ round: view.round, frame: 0 }],
  };
  const game = (result: PastGame['outcome']['result']): PastGame => ({
    id: 'x',
    date: Date.now(),
    mode: { kind: 'training', level: 'medio' },
    seat: 'p1',
    names: { me: 'Ana', opponent: 'Duda' },
    outcome: { gameNo: 1, cause: 'NORMAL', result },
    rounds: 3,
    score: { p1: 0, p2: 1 },
    rulesVersion: RULES_VERSION,
  });
  render(<ReplayViewer game={game({ kind: 'WIN', winner: 'p2', reason: 'HP' })} track={track} prefs={DEFAULT_PREFS} />);
  expect(prefetchFinalJudgmentVideo).not.toHaveBeenCalled();
  cleanup();
  render(<ReplayViewer game={game({ kind: 'WIN', winner: 'p2', reason: 'EXODIA' })} track={track} prefs={DEFAULT_PREFS} />);
  expect(prefetchFinalJudgmentVideo).toHaveBeenCalledWith('16x9', false);
});
