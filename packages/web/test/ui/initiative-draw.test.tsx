// O sorteio da iniciativa (spec 2026-12-29-sorteio-iniciativa): a cena, o que a pula, o som, e a mesa por baixo dela. O relógio é o falso do
// Vitest; o jsdom não anima, então os instantes são conferidos pelas variáveis entregues ao CSS e pelos temporizadores.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW, DRAW_REDUCED_MS, drawCues, drawSpin, type DrawSide } from '../../src/model/initiative-draw.ts';
import { Session } from '../../src/model/session.ts';
import type { Cue } from '../../src/model/sound.ts';
import { InitiativeDraw } from '../../src/ui/draw/InitiativeDraw.tsx';
import * as loader from '../../src/ui/draw/draw-loader.ts';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, stateMessage, viewAt } from '../fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { memoryStore, roomMessage, seriousViolations } from './support.tsx';

const CSS = readFileSync(resolve(import.meta.dirname, '../../src/ui/draw/draw.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const viewOf = (winner: DrawSide) => ({ ...viewAt(), initiative: winner === 'voce' ? ('p1' as const) : ('p2' as const) });

function mount({ winner = 'voce' as DrawSide, reduced = false, strict = false, wrapper = undefined as ReturnType<typeof fakeAccount>['wrapper'] | undefined } = {}) {
  const played: Cue[] = [];
  const sound: SoundApi = { play: (cue) => void played.push(cue), setEnabled: () => {}, cut: () => {}, music: () => {}, setMusicEnabled: () => {}, setMusicVolume: () => {} };
  const onDone = vi.fn();
  const scene = (
    <SoundContext value={sound}>
      <InitiativeDraw view={viewOf(winner)} names={{ self: 'André', opponent: 'Duda' }} seed="ABC234/1" reduced={reduced} onDone={onDone} />
    </SoundContext>
  );
  const view = render(strict ? <StrictMode>{scene}</StrictMode> : scene, { wrapper });
  return { ...view, played, onDone, root: view.container.querySelector<HTMLElement>('[data-sorteio]')! };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a cena', () => {
  it.each([
    ['voce', 'A iniciativa é sua!'],
    ['oponente', 'Duda leva a iniciativa'],
  ] as const)('mostra quem o motor sorteou (%s)', (winner, title) => {
    const { root } = mount({ winner });
    expect(root).toHaveAttribute('data-vencedor', winner);
    expect(root.querySelector('.sorteio-fita--resultado')).toHaveTextContent(title);
    expect(root.querySelector(`.sorteio-metade[data-lado='${winner}']`)).toHaveAttribute('data-ganhou');
    expect(root.querySelectorAll('.sorteio-metade[data-ganhou]')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent(`Sorteio da iniciativa. ${title}`);
  });

  it('o seu retrato é o do placar, com a moldura em uso; o do outro não muda', async () => {
    const { wrapper } = fakeAccount({ progress: progressOfLevel9({ worn: { frame: 'moldura-borboleta', title: null } }) });
    const { root } = mount({ wrapper });
    await act(flush);
    const face = (side: DrawSide) => root.querySelector(`.sorteio-rosto[data-lado='${side}']`)!;
    expect(face('voce').querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-borboleta');
    expect(face('oponente').querySelector('.nivel-retrato')).toBeNull();
  });

  it('o foco vai ao botão de pular, o resto é só para os olhos, e o axe não reclama', async () => {
    const { container, root } = mount();
    expect(screen.getByRole('button', { name: 'Toque para pular' })).toHaveFocus();
    expect(root.querySelector('.sorteio-cena')).toHaveAttribute('aria-hidden', 'true');
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('entrega ao CSS os instantes do modelo, e o CSS não lê nenhum que não exista', () => {
    const { root } = mount();
    expect(root.style.getPropertyValue('--sorteio-verdict-at')).toBe(`${DRAW.verdictAt}ms`);
    const used = new Set([...CSS.matchAll(/var\((--sorteio-[\w-]+-(?:ms|at))/g)].map((match) => match[1]!));
    expect(used.size).toBeGreaterThan(8);
    for (const name of used) expect(root.style.getPropertyValue(name), name).toMatch(/^\d+ms$/);
  });

  it('nada pisca em laço nem inverte cor, e nenhum filtro pesa no quadro', () => {
    expect(CSS).not.toMatch(/invert\(|infinite|filter:/);
  });
});

describe('o fim e o pulo', () => {
  it('acaba sozinha no tempo do protocolo, uma vez, também no modo estrito, com as pistas nos instantes delas', async () => {
    const { onDone, played } = mount({ strict: true });
    await wait(DRAW.stopAt - 1);
    expect(played).not.toContain('sorteio-seu');
    await wait(1);
    expect(played.at(-1)).toBe('sorteio-seu');
    await wait(DRAW.total - DRAW.stopAt - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(played).toEqual(drawCues('voce', drawSpin('voce', 'ABC234/1')).map(({ cue }) => cue));
    await wait(5_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each<[string, (root: HTMLElement) => void]>([
    ['um toque em qualquer lugar', (root) => fireEvent.click(root, { detail: 1 })],
    ['o botão', () => fireEvent.click(screen.getByRole('button'))],
    ['o Esc', (root) => fireEvent.keyDown(root, { key: 'Escape' })],
  ])('%s pula na hora, uma vez só', async (_name, skip) => {
    const { root, onDone } = mount();
    await wait(1_000);
    skip(root);
    skip(root);
    expect(onDone).toHaveBeenCalledTimes(1);
    await wait(10_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('o segundo clique de um duplo clique na cena anterior não pula esta', async () => {
    const { root, onDone } = mount();
    fireEvent.click(root, { detail: 2 });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('com movimento reduzido, um quadro parado, mudo e mais curto, já no resultado', async () => {
    const { root, onDone, played } = mount({ reduced: true, winner: 'oponente' });
    expect(root).toHaveAttribute('data-sorteio', 'still');
    expect(root.querySelector('.sorteio-fita--pergunta')).toBeNull();
    await wait(DRAW_REDUCED_MS - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(played).toEqual([]);
  });
});

describe('sobre a mesa', () => {
  function table({ drawing = true, store = memoryStore() } = {}) {
    const connection = new FakeConnection({ room: roomMessage({ status: 'PLAYING', gameNo: 1 }), state: stateMessage(viewOf('voce'), { seq: 1, ...(drawing ? { drawing: true } : {}) }) });
    const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
    const view = render(<PlayTable session={session} store={store} />);
    return { ...view, connection, session, store };
  }
  const scene = () => document.querySelector('[data-sorteio]');
  const sheet = () => document.querySelector<HTMLElement>('main')!;

  it('trava a mesa e esconde a espada do placar; quando ela crava, a mesa solta e o foco volta', async () => {
    const { session } = table();
    expect(scene()).toBeInTheDocument();
    expect(document.querySelector('[inert]')).not.toBeNull();
    expect(document.querySelector('.espada')).toBeNull();
    await wait(DRAW.total);
    expect(scene()).toBeNull();
    expect(session.snapshot().drawing).toBe(false);
    expect(document.querySelector('[inert]')).toBeNull();
    expect(document.querySelector('.espada')).toBeInTheDocument();
    expect(sheet().contains(document.activeElement)).toBe(true);
  });

  it('a mesa já pede a faixa calma com o sorteio no ar, e nada a troca até o fim dele', async () => {
    const moods: unknown[] = [];
    const sound: SoundApi = { play: () => {}, setEnabled: () => {}, cut: () => {}, music: (mood) => void moods.push(mood), setMusicEnabled: () => {}, setMusicVolume: () => {} };
    const connection = new FakeConnection({ room: roomMessage({ status: 'PLAYING', gameNo: 1 }), state: stateMessage(viewOf('voce'), { seq: 1, drawing: true }) });
    const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
    render(
      <SoundContext value={sound}>
        <PlayTable session={session} store={memoryStore()} />
      </SoundContext>,
    );
    expect(scene()).toBeInTheDocument();
    expect(moods).toEqual(['calma']);
    await wait(DRAW.total);
    expect(scene()).toBeNull();
    expect(moods).toEqual(['calma']);
  });

  it('sem a marca, a mesa abre direto', () => {
    table({ drawing: false });
    expect(scene()).toBeNull();
    expect(document.querySelector('[inert]')).toBeNull();
  });

  it.each<[string, () => ReturnType<typeof memoryStore>]>([
    [
      'o pedaço ainda não chegou',
      () => {
        vi.spyOn(loader, 'loadedDraw').mockReturnValue(null);
        return memoryStore();
      },
    ],
    [
      'a aba está escondida',
      () => {
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        return memoryStore();
      },
    ],
    [
      'os testes de ponta a ponta a desligam',
      () => {
        const store = memoryStore();
        store.set('coringa:abertura', 'pular');
        return store;
      },
    ],
  ])('%s: a mesa abre direto, e a cena não entra depois por cima', (_name, prepare) => {
    const { session, connection } = table({ store: prepare() });
    expect(scene()).toBeNull();
    expect(session.snapshot().drawing).toBe(false);
    vi.mocked(loader.loadedDraw).mockRestore?.();
    act(() => connection.emitState(stateMessage(viewOf('voce'), { seq: 2 })));
    expect(scene()).toBeNull();
  });

  it('a conexão cai no meio: a mesa, sem recomeçar na volta', () => {
    const { connection } = table();
    act(() => connection.emitClosed(1006));
    expect(scene()).toBeNull();
    act(() => connection.emitState(stateMessage(viewOf('voce'), { seq: 1, resync: true })));
    expect(scene()).toBeNull();
  });

  it('o outro joga durante a cena daqui: ela segue; a revanche a toca de novo', async () => {
    const { connection } = table();
    act(() => connection.emitState(stateMessage(viewOf('voce'), { seq: 2 })));
    expect(scene()).toBeInTheDocument();
    await wait(DRAW.total);
    act(() => {
      connection.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 2 }));
      connection.emitState(stateMessage(viewOf('oponente'), { seq: 9, epoch: 9, drawing: true }));
    });
    expect(scene()).toHaveAttribute('data-vencedor', 'oponente');
  });

  it('a cena que quebra ao desenhar não derruba a mesa', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(loader, 'loadedDraw').mockReturnValue(() => {
      throw new Error('quebrou');
    });
    const { session } = table();
    expect(session.snapshot().drawing).toBe(false);
    expect(sheet()).toBeInTheDocument();
    expect(document.querySelector('[inert]')).toBeNull();
  });
});
