// O visualizador do replay (`/partidas/<id>`, spec do polimento §4.3): a mesa só de vista, os controles, o "Tocar" que espera as
// batidas, o aviso de versão, a parada no passo que o motor recusa e os casos sem partida ou sem replay. A partida de teste é uma
// de verdade (greedy × greedy, semente fixa); a cena de Ataque Absoluto em passos seguidos vem de uma trilha montada à mão.
import { makeConfig, RULES_VERSION, type PlayerId } from '@coringa/engine';
import { act, cleanup as unmountAll, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { urls as bestiarioUrls } from '../../src/looks/bestiario/index.ts';
import { urls as celestialUrls } from '../../src/looks/celestial/index.ts';
import { portrait, urls as egipcioUrls } from '../../src/looks/egipcio/index.ts';
import { loadPack, resetPacks } from '../../src/looks/load.ts';
import { GRAVEYARD_EMPTY_TEXT } from '../../src/model/copy.ts';
import { EMPTY_HISTORY, roomNames } from '../../src/model/history.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import { buildTrack, type ReplayTrack } from '../../src/model/replay-track.ts';
import { DEFAULT_PREFS, savePrefs } from '../../src/model/storage.ts';
import { buildTimeline, timelineMs } from '../../src/model/timeline.ts';
import ReplayScreen from '../../src/ui/screens/ReplayScreen.tsx';
import { ReplayViewer } from '../../src/ui/screens/ReplayViewer.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { realReplay, scenarioAt, stateMessage, withStep } from '../fixtures.ts';
import {
  ABSOLUTE,
  advance,
  banner,
  busy,
  cleanup,
  curtainUp,
  expectFlashSafe,
  inverted,
  stage,
  THEIRS,
  watchMany,
} from './anim-harness.tsx';
import { fakeAccount } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

beforeEach(() => {
  window.history.replaceState(null, '', '/partidas');
});

afterEach(cleanup);

const NAMES = roomNames('p1', [
  { playerId: 'p1', nickname: 'Ana' },
  { playerId: 'p2', nickname: 'Duda' },
]);
const REPLAY = realReplay('ui-1');
const TOTAL = REPLAY.steps.length;
const TRACK = buildTrack(REPLAY, 'p1', NAMES);

/** A duração das batidas de um quadro, pelo mesmo cálculo do palco (ao vivo, sem decisão esperando). */
const beatMs = (frame: number) =>
  timelineMs(buildTimeline(TRACK.frames[frame]!.state.events, { mode: 'live', reducedMotion: false, decisionPending: false, viewer: TRACK.frames[frame]!.state.view.me }));

/** O resultado de verdade da partida de teste: o que a entrada guarda por padrão (guardar outro é divergir, regra 4). */
const FINAL = (() => {
  const { phase } = TRACK.frames[TOTAL]!.state.view;
  if (phase.kind !== 'GAME_OVER') throw new Error('a partida de teste termina');
  return phase.result;
})();

type Entry = Omit<PastGame, 'id'>;

const entry = (extra: Partial<Entry> = {}): Entry => ({
  date: Date.now(),
  mode: { kind: 'training', level: 'medio' },
  seat: 'p1',
  names: { me: 'Ana', opponent: 'Duda' },
  outcome: { gameNo: 1, cause: 'NORMAL', result: FINAL },
  rounds: 19,
  score: { p1: 1, p2: 0 },
  rulesVersion: RULES_VERSION,
  replay: REPLAY,
  ...extra,
});

/** Timers falsos (a Testing Library só avança os de um `jest` global) e o `user-event` que os avança dentro do `act`. */
function fakeUi() {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  const advanceInAct = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };
  vi.stubGlobal('jest', { advanceTimersByTime: advanceInAct });
  return userEvent.setup({ advanceTimers: advanceInAct });
}

/**
 * Grava a partida e abre a tela dela, como a rota `/partidas/<id>`. O axe usa timers: os testes dele abrem com os timers de
 * verdade (`fake: false`).
 */
function open(extra: Partial<Entry> = {}, { fake = true }: { fake?: boolean } = {}) {
  const user = fake ? fakeUi() : userEvent.setup();
  const { store, history, wrapper } = fakeAccount();
  const game = history.record({ ...entry(extra), id: 'aberta' })!;
  const view = render(<ReplayScreen store={store} id={game.id} />, { wrapper });
  return { user, store, game, ...view };
}

const control = (name: string) => screen.getByRole('button', { name });
const next = () => control('Próximo passo');
const counter = () => screen.getByText(/^Passo \d+ de \d+$/).textContent;
/** Desligado de modo que o foco continue no botão: `aria-disabled`, e não o atributo `disabled`. */
const isOff = (el: HTMLElement) => el.getAttribute('aria-disabled') === 'true';
const lines = () =>
  within(screen.getByRole('region', { name: 'Linhas do histórico' }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);
const frameLines = (frame: number) => TRACK.frames[frame]!.history.lines.map((line) => line.text);

type User = ReturnType<typeof userEvent.setup>;

/** Do começo até o quadro `to`, um clique por passo; depois deixa as batidas acabarem. */
async function walk(user: User, to: number) {
  for (let i = 0; i < to; i++) await user.click(next());
  advance(5_000);
}

/**
 * Deixa o tempo correr, em fatias, até a condição valer. Cada fatia é um `act`: o timer do passo seguinte só nasce depois de o
 * React desenhar o passo, então um `advance` único e longo não toca a partida.
 */
function playUntil(done: () => boolean, maxMs: number) {
  for (let elapsed = 0; elapsed < maxMs && !done(); elapsed += 50) advance(50);
}

describe('a partida de teste', () => {
  it('tem passos sem batida nenhuma (o Equipar de quem vê) e passos com batidas', () => {
    expect(TOTAL).toBeGreaterThan(40);
    expect(TRACK.stoppedAt).toBeNull();
    expect(TRACK.frames[1]!.state.events.length).toBeGreaterThan(0);
    expect(beatMs(1)).toBe(0);
    // Desde 2026-12-14 com o ritmo de leitura de quem vê (a revelação do Equipar do outro e as faixas).
    expect(beatMs(2)).toBe(2_750);
    expect(beatMs(3)).toBe(0);
    expect(beatMs(7)).toBeGreaterThan(0);
    expect(TRACK.frames[12]!.history.lines.length).toBeGreaterThan(TRACK.frames[3]!.history.lines.length);
  });
});

const balloon = () => document.querySelector('[data-dica-marca][data-tipo="balao"]');

describe('<ReplayScreen />: os botões apagados nas pontas explicam', () => {
  it('no começo, Início e Anterior dizem que é o início; o foco fica no botão', async () => {
    const m = open();
    for (const name of ['Início', 'Passo anterior']) {
      const button = control(name);
      expect(isOff(button)).toBe(true);
      expect(button).toHaveAccessibleDescription('Você está no início.');
      await m.user.click(button);
      expect(balloon()).toHaveTextContent('Você está no início.');
      expect(button).toHaveFocus();
      expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    }
  });

  it('no fim, Próximo e Tocar dizem que acabou; saindo da ponta, o cartão some', async () => {
    const m = open();
    await walk(m.user, TOTAL);
    await m.user.click(next());
    expect(balloon()).toHaveTextContent('O replay chegou ao fim.');
    expect(next()).toHaveFocus();
    await m.user.click(control('Tocar'));
    expect(balloon()).toHaveTextContent('O replay chegou ao fim.');
    // Sai da ponta sem tocar fora (o seletor de rodada).
    fireEvent.change(screen.getByRole('combobox'), { target: { value: String(TRACK.rounds[0]!.round) } });
    expect(balloon()).toBeNull();
  });
});

describe('<ReplayScreen />: a mesa de vista e os controles', () => {
  it('o replay mostra o placar sem relógio, com a rodada grande e a espada no dono da iniciativa', () => {
    open();
    const placar = screen.getByRole('region', { name: 'Placar' });
    expect(within(placar).queryByRole('timer')).toBeNull();
    expect(placar.querySelector('[data-rodada-grande]')).not.toBeNull();
    const owner = placar.querySelectorAll('[data-retrato][data-dono]');
    expect(owner).toHaveLength(1);
    expect(within(placar).getAllByRole('meter')).toHaveLength(2);
    // A espada está no dono.
    expect(placar.querySelector('[data-espada]')).toHaveAttribute('data-iniciativa', owner[0]!.getAttribute('data-retrato')!);
  });

  it('abre no começo: "Revendo a partida", sem barra de jogadas, menu nem relógio', () => {
    const { container } = open();
    expect(screen.getByRole('main', { name: 'Mesa' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Situação da rodada' })).getByText('Revendo a partida')).toBeInTheDocument();
    expect(screen.queryByText(/sem relógio/)).not.toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ações' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu da partida' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Consultar ataques especiais' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Campo de Duda' })).toBeInTheDocument();
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    expect(isOff(control('Início'))).toBe(true);
    expect(isOff(control('Passo anterior'))).toBe(true);
    expect(isOff(next())).toBe(false);
    expect(control('Tocar')).toBeInTheDocument();
    expect(busy(container)).toBe(false);
    expect(lines()).toEqual(frameLines(0));
  });

  it('o contador usa a fonte de texto com algarismos tabulares', () => {
    open();
    expect(screen.getByText(/^Passo \d+ de \d+$/)).toHaveClass('tabular-nums');
  });

  it('vê a mesa do assento de quem guardou a partida', () => {
    open({ seat: 'p2', names: { me: 'Duda', opponent: 'Ana' } });
    expect(screen.getByRole('region', { name: 'Campo de Ana' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Campo de Duda' })).not.toBeInTheDocument();
  });

  it('"Próximo passo" traz os eventos do passo e toca as batidas como ao vivo; o contador anda', async () => {
    const { user, container } = open();
    await user.click(next());
    expect(counter()).toBe(`Passo 1 de ${TOTAL}`);
    expect(busy(container)).toBe(false); // o Equipar de quem vê: eventos, mas nenhuma batida
    expect(lines()).toEqual(frameLines(1));

    await user.click(next());
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    expect(busy(container)).toBe(true);
    expect(lines()).toEqual(frameLines(2));
    advance(beatMs(2));
    expect(busy(container)).toBe(false);
    expect(isOff(control('Início'))).toBe(false);
    expect(isOff(control('Passo anterior'))).toBe(false);
  });

  it('"Passo anterior" troca a mesa de uma vez, sem batidas, e o histórico encolhe', async () => {
    const { user, container } = open();
    await walk(user, 12);
    expect(lines()).toEqual(frameLines(12));

    await user.click(control('Passo anterior'));
    expect(counter()).toBe(`Passo 11 de ${TOTAL}`);
    expect(busy(container)).toBe(false);
    expect(lines()).toEqual(frameLines(11));
  });

  it('"Início" volta ao começo, sem batidas', async () => {
    const { user, container } = open();
    await walk(user, 12);
    await user.click(control('Início'));
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    expect(busy(container)).toBe(false);
    expect(lines()).toEqual(frameLines(0));
    expect(isOff(control('Início'))).toBe(true);
    expect(control('Início')).toHaveFocus();
  });

  it('o seletor "Rodada" pula para a primeira jogada da rodada, em resync, e acompanha o passo', async () => {
    const { user, container } = open();
    const select = screen.getByLabelText('Rodada');
    expect(select).toHaveValue('1');
    expect(within(select).getAllByRole('option')).toHaveLength(TRACK.rounds.length);

    const third = TRACK.rounds.find((entryRound) => entryRound.round === 3)!;
    await user.selectOptions(select, '3');
    expect(counter()).toBe(`Passo ${third.frame} de ${TOTAL}`);
    expect(busy(container)).toBe(false);
    expect(select).toHaveValue('3');
    expect(lines()).toEqual(frameLines(third.frame));

    // Andar passo a passo para a rodada seguinte também troca a rodada mostrada.
    const fourth = TRACK.rounds.find((entryRound) => entryRound.round === 4)!;
    for (let frame = third.frame; frame < fourth.frame; frame++) await user.click(next());
    expect(select).toHaveValue('4');
  });

  it('a rodada e o "Início" são saltos, sem batidas, mesmo quando o destino é o passo seguinte', async () => {
    const { user, container } = open();
    const second = TRACK.rounds[1]!; // a rodada 2 começa no passo 2, que tem 1600 ms de batidas
    expect(beatMs(second.frame)).toBeGreaterThan(0);
    await walk(user, second.frame - 1);
    await user.selectOptions(screen.getByLabelText('Rodada'), String(second.round));
    expect(counter()).toBe(`Passo ${second.frame} de ${TOTAL}`);
    expect(busy(container)).toBe(false);
    expect(lines()).toEqual(frameLines(second.frame));

    // Um passo à frente, de verdade, toca as batidas do mesmo passo.
    await user.click(control('Início'));
    await user.click(next());
    await user.click(next());
    expect(counter()).toBe(`Passo ${second.frame} de ${TOTAL}`);
    expect(busy(container)).toBe(true);
  });

  it('a mesma sequência 5 → 6, 6 → 5, 5 → 6 toca as batidas do passo 6 de novo', async () => {
    const { user, container } = open();
    await walk(user, 5);
    expect(beatMs(6)).toBeGreaterThan(0);

    await user.click(next());
    expect(counter()).toBe(`Passo 6 de ${TOTAL}`);
    expect(busy(container)).toBe(true);
    advance(5_000);
    expect(busy(container)).toBe(false);

    await user.click(control('Passo anterior'));
    expect(counter()).toBe(`Passo 5 de ${TOTAL}`);
    expect(busy(container)).toBe(false);

    await user.click(next());
    expect(counter()).toBe(`Passo 6 de ${TOTAL}`);
    expect(busy(container)).toBe(true);
    expect(lines()).toEqual(frameLines(6));
  });

  it('o palco (e a trava de flash dele) fica montado entre os passos e os saltos', async () => {
    const { user, container } = open();
    const palco = stage(container);
    await walk(user, 6);
    await user.click(control('Passo anterior'));
    await user.click(control('Início'));
    await user.selectOptions(screen.getByLabelText('Rodada'), '5');
    await user.click(next());
    expect(stage(container)).toBe(palco);
  });

  it('cliques rápidos durante as batidas passam um passo por clique, sem erro, e o foco fica no botão', async () => {
    const { user, container } = open();
    const button = next();
    expect(beatMs(7)).toBeGreaterThan(0);
    for (let i = 0; i < 7; i++) await user.click(button);
    expect(counter()).toBe(`Passo 7 de ${TOTAL}`);
    expect(busy(container)).toBe(true);
    expect(button).toHaveFocus();

    const back = control('Passo anterior');
    for (let i = 0; i < 3; i++) await user.click(back);
    expect(counter()).toBe(`Passo 4 de ${TOTAL}`);
    expect(busy(container)).toBe(false);
    expect(back).toHaveFocus();

    advance(10_000);
    expect(counter()).toBe(`Passo 4 de ${TOTAL}`);
    expect(lines()).toEqual(frameLines(4));
  });

  it('o teclado também anda e volta, e o foco não sai do botão', async () => {
    const { user } = open();
    next().focus();
    await user.keyboard('{Enter}{Enter}{Enter}');
    expect(counter()).toBe(`Passo 3 de ${TOTAL}`);
    await user.keyboard(' ');
    expect(counter()).toBe(`Passo 4 de ${TOTAL}`);
    expect(next()).toHaveFocus();
  });

  it('no fim da partida, "Próximo passo" e "Tocar" ficam desligados e o foco não sai do botão apertado', async () => {
    const { user } = open({ replay: { ...REPLAY, steps: REPLAY.steps.slice(0, 3) } });
    const button = next();
    for (let i = 0; i < 3; i++) await user.click(button);
    expect(counter()).toBe('Passo 3 de 3');
    expect(isOff(button)).toBe(true);
    expect(button).toHaveFocus();
    await user.click(button);
    expect(counter()).toBe('Passo 3 de 3');
    expect(isOff(control('Tocar'))).toBe(true);
    expect(isOff(control('Passo anterior'))).toBe(false);
  });

  it('o último quadro da partida inteira é o fim de jogo, na mesa de vista (nunca o painel de fim)', async () => {
    const { user } = open();
    const lastRound = TRACK.rounds[TRACK.rounds.length - 1]!;
    await user.selectOptions(screen.getByLabelText('Rodada'), String(lastRound.round));
    for (let frame = lastRound.frame; frame < TOTAL; frame++) await user.click(next());
    expect(counter()).toBe(`Passo ${TOTAL} de ${TOTAL}`);
    expect(isOff(next())).toBe(true);
    expect(screen.getAllByText(/Fim de jogo/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Fim da partida')).not.toBeInTheDocument();
    expect(lines()).toEqual(frameLines(TOTAL));
  });

  it('não mostra marca "novo" no histórico, nem velha nem negativa, ao voltar e avançar de novo', async () => {
    // O snapshot do replay tem `marksBaseSeq: null` (`replaySnapshot`): por contrato nenhuma linha é "novo" na mesa do replay, e o
    // contador do botão "Histórico" nunca anda. O teste confere que isso vale em qualquer vai-e-vem, com a gaveta aberta ou fechada.
    const { user } = open();
    const historyButton = () => screen.getByRole('button', { name: /^Histórico/ });
    const checkFrame = (frame: number) => {
      expect(screen.queryByText('novo')).not.toBeInTheDocument();
      expect(historyButton()).toHaveAccessibleName('Histórico');
      expect(lines()).toEqual(frameLines(frame));
    };

    // Gaveta fechada: a contagem não anda.
    await walk(user, 8);
    checkFrame(8);
    await user.click(control('Início'));
    checkFrame(0);
    await user.click(next());
    await user.click(next());
    checkFrame(2);

    // Gaveta aberta: as linhas vistas encolhem com o histórico e voltam a crescer. (Um toque durante as batidas só as pula.)
    advance(5_000);
    await user.click(historyButton());
    expect(historyButton()).toHaveAttribute('aria-expanded', 'true');
    await user.click(control('Início'));
    await walk(user, 9);
    checkFrame(9);
    await user.click(control('Passo anterior'));
    await user.click(control('Passo anterior'));
    checkFrame(7);
    await user.click(next());
    await user.click(next());
    await user.click(next());
    checkFrame(10);
    await user.click(control('Início'));
    checkFrame(0);
    await user.click(historyButton());
    expect(historyButton()).toHaveAttribute('aria-expanded', 'false');
    await user.click(next());
    checkFrame(1);
  });
});

describe('<ReplayScreen />: tocar e pausar', () => {
  it('"Tocar" avança um passo depois de 700 ms e de as batidas acabarem; um passo sem batida não trava', async () => {
    const { user, container } = open();
    await user.click(control('Tocar'));
    expect(control('Pausar')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Tocar' })).not.toBeInTheDocument();

    advance(699);
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    advance(1); // 700 ms: o passo 1 (o Equipar de quem vê) não tem batida
    expect(counter()).toBe(`Passo 1 de ${TOTAL}`);
    expect(busy(container)).toBe(false);

    advance(700); // 1400 ms: o passo 2 tem `beatMs(2)` de batidas
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    expect(busy(container)).toBe(true);

    advance(700); // passaram os 700 ms, mas o palco ainda não assentou
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    advance(beatMs(2) - 700 - 1);
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    advance(1); // 1400 ms + `beatMs(2)`: as batidas acabaram
    expect(counter()).toBe(`Passo 3 de ${TOTAL}`);

    advance(700); // o passo 3 também é sem batida
    expect(counter()).toBe(`Passo 4 de ${TOTAL}`);
    expect(control('Pausar')).toHaveFocus();
  });

  it('"Pausar" para na hora e cancela o timer que estava correndo', async () => {
    const { user } = open();
    await user.click(control('Tocar'));
    advance(500);
    await user.click(control('Pausar'));
    expect(control('Tocar')).toHaveFocus();
    advance(10_000);
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);

    // Tocar de novo conta 700 ms do zero.
    await user.click(control('Tocar'));
    advance(699);
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    advance(1);
    expect(counter()).toBe(`Passo 1 de ${TOTAL}`);
  });

  it('pausar durante as batidas não deixa o passo seguinte sair quando elas acabam', async () => {
    const { user } = open();
    await user.click(next());
    await user.click(control('Tocar'));
    advance(700); // passo 2 (1600 ms de batidas)
    advance(700); // o timer já passou: espera o palco assentar
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    await user.click(control('Pausar'));
    advance(10_000);
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
  });

  it('navegar na mão enquanto toca pausa', async () => {
    const { user } = open();
    await user.click(control('Tocar'));
    advance(700);
    await user.click(next());
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    expect(control('Tocar')).toBeInTheDocument();
    advance(10_000);
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);

    await user.click(control('Tocar'));
    await user.click(control('Início'));
    expect(control('Tocar')).toBeInTheDocument();
    await user.click(control('Tocar'));
    await user.selectOptions(screen.getByLabelText('Rodada'), '2');
    expect(control('Tocar')).toBeInTheDocument();
  });

  it('desmontar a tela enquanto espera o palco assentar cancela os timers (nenhum fica para trás)', async () => {
    const user = fakeUi();
    const baseline = vi.getTimerCount();
    const { store, history, wrapper } = fakeAccount();
    const game = history.record({ ...entry(), id: 'aberta' })!;
    const view = render(<ReplayScreen store={store} id={game.id} />, { wrapper });

    await user.click(next());
    await user.click(control('Tocar'));
    advance(700); // passo 2 (1600 ms de batidas)
    advance(700); // os 700 ms do "Tocar" passaram: a tela espera o palco assentar
    expect(counter()).toBe(`Passo 2 de ${TOTAL}`);
    expect(busy(view.container)).toBe(true);
    expect(vi.getTimerCount()).toBeGreaterThan(baseline);

    view.unmount();
    expect(vi.getTimerCount()).toBe(baseline);
    advance(10_000); // nada sobrou para disparar
  });

  it('para no último quadro: o botão volta a "Tocar" (desligado) e nada mais anda', async () => {
    const { user } = open({ replay: { ...REPLAY, steps: REPLAY.steps.slice(0, 4) } });
    await user.click(control('Tocar'));
    playUntil(() => counter() === 'Passo 4 de 4', 20_000);
    expect(counter()).toBe('Passo 4 de 4');
    expect(isOff(control('Tocar'))).toBe(true);
    expect(isOff(next())).toBe(true);
    advance(20_000);
    expect(counter()).toBe('Passo 4 de 4');
  });

  it('toca vários passos seguidos, com e sem batidas, até o último', async () => {
    const steps = 14;
    const { user } = open({ replay: { ...REPLAY, steps: REPLAY.steps.slice(0, steps) } });
    await user.click(control('Tocar'));
    playUntil(() => counter() === `Passo ${steps} de ${steps}`, 5 * 60_000);
    expect(counter()).toBe(`Passo ${steps} de ${steps}`);
    expect(control('Tocar')).toBeInTheDocument();
    expect(screen.getByRole('main', { name: 'Mesa' })).toBeInTheDocument();
    expect(lines()).toEqual(frameLines(steps));
  });

  it('um toque na mesa durante as batidas as pula, e o "Tocar" segue sem esperar o fim delas', async () => {
    const { user, container } = open();
    await user.click(next());
    await user.click(control('Tocar'));
    advance(700); // passo 2: batidas por 1600 ms
    advance(700);
    expect(busy(container)).toBe(true);
    await user.click(screen.getByRole('region', { name: 'Campo de Duda' }));
    expect(busy(container)).toBe(false);
    expect(counter()).toBe(`Passo 3 de ${TOTAL}`);
  });
});

describe('<ReplayScreen />: avisos', () => {
  const WARNING = 'Esta partida foi gravada com outra versão das regras. Ela pode não se repetir igual.';

  it('uma partida de outra versão das regras abre com o aviso, e a da versão atual, sem ele', () => {
    open({ rulesVersion: RULES_VERSION + 1 });
    expect(screen.getByText(WARNING)).toBeInTheDocument();
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    unmountAll();
    open();
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  it('um passo que o motor recusa para o replay ali e diz o motivo; os passos de antes seguem navegáveis', async () => {
    const bad = withStep(REPLAY, 6, { ...REPLAY.steps[6]!, player: 'p9' as PlayerId });
    const stopped = buildTrack(bad, 'p1', NAMES).stoppedAt!;
    expect(stopped.step).toBe(7);
    const { user } = open({ replay: bad });

    expect(screen.getByText(/^O replay parou no passo 7: /)).toHaveTextContent(`O replay parou no passo 7: ${stopped.message}`);
    expect(counter()).toBe('Passo 0 de 6');
    expect(screen.getByRole('option', { name: '1' })).toBeInTheDocument();
    for (let i = 0; i < 6; i++) await user.click(next());
    expect(counter()).toBe('Passo 6 de 6');
    expect(isOff(next())).toBe(true);
    expect(lines()).toEqual(frameLines(6));
    // Tocar chega ao último quadro que existe e para.
    await user.click(control('Início'));
    await user.click(control('Tocar'));
    playUntil(() => counter() === 'Passo 6 de 6', 60_000);
    expect(counter()).toBe('Passo 6 de 6');
    expect(isOff(control('Tocar'))).toBe(true);
  });

  it('um replay da regra 9 com o corte na rodada 1 (a partida corte-1: Duda perde uma Q) mostra a linha do corte no histórico', async () => {
    // A config gravada na regra 9: o corte ao receber ligado e sem a chave da regra 10.
    const config = makeConfig({ initiativeFaceCap: true, initiativeBuffCap: undefined });
    const { user } = open({ rulesVersion: 9, replay: { ...REPLAY, config, seed: 'corte-1', steps: [] } });
    const CUT = 'Duda tem a iniciativa: só 1 J e 1 Q por Equipar;';
    await user.click(screen.getAllByRole('button', { name: 'Histórico' })[0]!);
    expect(document.body.textContent).toContain(CUT);
  });

  it('uma partida que o motor nem cria mostra o motivo, sem mesa, e o caminho de volta', async () => {
    const broken = { ...REPLAY, config: { ...REPLAY.config, hp: -5 } };
    const stopped = buildTrack(broken, 'p1', NAMES).stoppedAt!;
    expect(stopped.step).toBe(0);
    const { user, container } = open({ replay: broken }, { fake: false });

    expect(screen.getByText(/^O replay não pôde começar: /)).toHaveTextContent(stopped.message);
    expect(screen.queryByRole('main', { name: 'Mesa' })).not.toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole('link', { name: 'Voltar à lista' }));
    expect(window.location.pathname).toBe('/partidas');
  });

  it('um id que não está na conta: "Esta partida não está mais na sua conta."', async () => {
    const user = userEvent.setup();
    const { store, wrapper } = fakeAccount();
    const { container } = render(<ReplayScreen store={store} id="zzz" />, { wrapper });
    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');
    expect(await screen.findByText('Esta partida não está mais na sua conta.')).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole('link', { name: 'Voltar à lista' }));
    expect(window.location.pathname).toBe('/partidas');
  });

  it('a partida que só está na conta abre quando a lista chega; sem conexão, o aviso e "Tentar de novo"', async () => {
    const { store, auth, wrapper } = fakeAccount({ games: [{ ...entry(), id: 'da-conta' }] });
    auth.listGames.mockRejectedValueOnce(new Error('sem rede'));
    const { container } = render(<ReplayScreen store={store} id="da-conta" />, { wrapper });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para carregar suas partidas. Verifique a conexão.');
    expect(await seriousViolations(container)).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('main', { name: 'Mesa' })).toBeInTheDocument();
  });

  it('o convidado vê o convite, sem pedir nada ao banco', () => {
    const { store, load, wrapper } = fakeAccount({ signedIn: false });
    render(<ReplayScreen store={store} id="da-conta" />, { wrapper });
    expect(screen.getByText('Entre para guardar e rever suas próximas partidas.')).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });

  it('uma partida sem replay: "Esta partida não tem replay."', async () => {
    const { container } = open({ replay: undefined }, { fake: false });
    expect(screen.getByText('Esta partida não tem replay.')).toBeInTheDocument();
    expect(screen.queryByRole('main', { name: 'Mesa' })).not.toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('uma entrada estragada, com o assento fora do replay, também é "sem replay", sem quebrar', () => {
    open({ seat: 'p3' as PlayerId });
    expect(screen.getByText('Esta partida não tem replay.')).toBeInTheDocument();
  });

  it('"Voltar à lista" volta à lista', async () => {
    const { user } = open();
    await user.click(screen.getByRole('link', { name: 'Voltar à lista' }));
    expect(window.location.pathname).toBe('/partidas');
  });
});

describe('<ReplayScreen />: acessibilidade', () => {
  it('sem violações sérias do axe: no começo, andando, com a gaveta do histórico, com o aviso de versão e com a parada', async () => {
    const { user, container } = open({ rulesVersion: RULES_VERSION + 1 }, { fake: false });
    expect(await seriousViolations(container)).toEqual([]);
    for (let i = 0; i < 6; i++) await user.click(next());
    await user.click(screen.getByRole('button', { name: /^Histórico/ }));
    expect(await seriousViolations(container)).toEqual([]);
    unmountAll();

    const bad = withStep(REPLAY, 6, { ...REPLAY.steps[6]!, player: 'p9' as PlayerId });
    const stopped = open({ replay: bad }, { fake: false });
    expect(await seriousViolations(stopped.container)).toEqual([]);
  });

  it('o aviso de versão e a parada ficam à vista dentro da mesa, não fora dela', () => {
    open({ rulesVersion: RULES_VERSION + 1 });
    const mesa = screen.getByRole('main', { name: 'Mesa' });
    expect(within(mesa).getByText(/outra versão das regras/)).toBeInTheDocument();
    expect(within(mesa).getByRole('link', { name: 'Voltar à lista' })).toBeInTheDocument();
  });
});

describe('<ReplayScreen />: o Equipar', () => {
  const EQUIP_LABEL = 'Numéricas que você recebeu';
  const block = () => screen.getByRole('region', { name: EQUIP_LABEL });
  const ids = (el: HTMLElement) => within(el).getAllByRole('img').map((card) => card.getAttribute('data-card-id'));
  const pendingOf = (frame: number) => TRACK.frames[frame]!.state.view.self.pending;
  /** O primeiro quadro fora do Equipar (a rodada de ataque que vem depois). */
  const FIRST_ATTACK = TRACK.frames.findIndex((frame) => frame.state.view.phase.kind !== 'EQUIP');

  it('a partida de teste começa com numéricas para o assento de quem vê, e depois sai do Equipar', () => {
    expect(pendingOf(0).length).toBeGreaterThan(0);
    expect(FIRST_ATTACK).toBeGreaterThan(1);
  });

  it('no Equipar mostra as numéricas recebidas, na ordem, no desenho de carta da mão e sem botão nenhum', () => {
    open();
    expect(ids(block())).toEqual(pendingOf(0).map((card) => card.id));
    for (const card of within(block()).getAllByRole('img')) {
      expect(card).toHaveClass('w-(--hand-w)', 'h-(--hand-h)');
    }
    expect(within(block()).queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('region', { name: 'Equipar' })).not.toBeInTheDocument();
  });

  it('o bloco fica fora do `data-sem-pulo` (só os controles do replay o usam) e dentro da mesa', () => {
    open();
    expect(block().closest('[data-sem-pulo]')).toBeNull();
    expect(screen.getByRole('main', { name: 'Mesa' })).toContainElement(block());
  });

  it('acompanha o passo: segue à vista até a revelação e some quando a rodada de ataque começa', async () => {
    const { user } = open();
    for (let frame = 0; frame < FIRST_ATTACK; frame++) {
      expect(ids(block())).toEqual(pendingOf(frame).map((card) => card.id));
      await user.click(next());
      advance(5_000);
    }
    expect(counter()).toBe(`Passo ${FIRST_ATTACK} de ${TOTAL}`);
    expect(screen.queryByRole('region', { name: EQUIP_LABEL })).not.toBeInTheDocument();
    // Voltar ao Equipar traz o bloco de novo.
    await user.click(control('Início'));
    expect(ids(block())).toEqual(pendingOf(0).map((card) => card.id));
  });

  it('o Equipar sem numéricas diz que nenhuma chegou (como o painel ao vivo), sem carta', () => {
    const view = scenarioAt({ phase: { kind: 'EQUIP' } }).view;
    expect(view.self.pending).toEqual([]);
    const track: ReplayTrack = {
      frames: [{ state: stateMessage(view, { seq: 1, epoch: 0 }), round: view.round, history: EMPTY_HISTORY }],
      stoppedAt: null,
      rounds: [{ round: view.round, frame: 0 }],
    };
    fakeUi();
    render(<ReplayViewer game={{ id: 'x', ...entry({ replay: undefined }) }} track={track} prefs={DEFAULT_PREFS} />);
    expect(within(block()).getByText('Você não recebeu numéricas nesta rodada')).toBeInTheDocument();
    expect(within(block()).queryAllByRole('img')).toEqual([]);
  });
});

describe('<ReplayScreen />: o cemitério', () => {
  const GRAVE_FRAME = TRACK.frames.findIndex((frame) => frame.state.view.graveyard.length > 0);
  const graveyardButton = () => screen.getByRole('button', { name: /^Cemitério/ });

  it('a partida de teste tem cemitério depois de alguns passos', () => {
    expect(GRAVE_FRAME).toBeGreaterThan(0);
  });

  it('o botão da faixa abre o cemitério só para ver: as cartas na ordem do cemitério, a de cima primeiro, sem escolher nada', async () => {
    const { user } = open();
    await walk(user, GRAVE_FRAME);
    const graveyard = TRACK.frames[GRAVE_FRAME]!.state.view.graveyard;
    await user.click(graveyardButton());

    const dialog = screen.getByRole('dialog', { name: 'Cemitério' });
    const list = within(dialog).getByRole('list', { name: 'Cartas do cemitério' });
    expect(within(list).getAllByRole('img').map((card) => card.getAttribute('data-card-id'))).toEqual(
      [...graveyard].reverse().map((card) => card.id),
    );
    expect(within(dialog).getAllByRole('button').map((button) => button.textContent)).toEqual(['Fechar']);
    expect(within(dialog).queryByText(/Ressuscitar|volt/i)).not.toBeInTheDocument();
  });

  it('"Fechar" e Esc fecham o diálogo e devolvem o foco ao botão do cemitério', async () => {
    const { user } = open();
    await walk(user, GRAVE_FRAME);
    await user.click(graveyardButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(graveyardButton()).toHaveFocus();

    await user.click(graveyardButton());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(graveyardButton()).toHaveFocus();
  });

  it('no começo o cemitério está vazio, e o diálogo diz isso', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Cemitério vazio' }));
    expect(within(screen.getByRole('dialog', { name: 'Cemitério' })).getByText(GRAVEYARD_EMPTY_TEXT)).toBeInTheDocument();
  });

  it('o diálogo aberto pausa o "Tocar": a mesa de trás não anda enquanto se olha o cemitério', async () => {
    const { user } = open();
    await user.click(control('Tocar'));
    expect(control('Pausar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cemitério vazio' }));
    advance(10_000);
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }));
    expect(control('Tocar')).toBeInTheDocument();
    advance(10_000);
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
  });

  it('sem violações sérias do axe, com o cemitério aberto', async () => {
    const { user, container } = open({}, { fake: false });
    await user.click(screen.getByRole('button', { name: 'Cemitério vazio' }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('<ReplayScreen />: o foco', () => {
  it('abre com o foco no título da mesa', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Mesa da partida' })).toHaveFocus();
  });

  it('uma tela sem mesa abre com o foco no título dela', async () => {
    const { store, wrapper } = fakeAccount();
    render(<ReplayScreen store={store} id="zzz" />, { wrapper });
    await screen.findByText('Esta partida não está mais na sua conta.');
    // O foco vem num efeito do React, que pode rodar um instante depois de o texto entrar.
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Partidas anteriores' })).toHaveFocus());
    unmountAll();
    open({ replay: undefined });
    expect(screen.getByRole('heading', { name: 'Partidas anteriores' })).toHaveFocus();
  });

  it('o foco do título não rola a página', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    open();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
  });

  it('navegar e redesenhar a tela não devolvem o foco ao título', async () => {
    const { user, store, game, rerender } = open();
    await user.click(next());
    expect(next()).toHaveFocus();
    rerender(<ReplayScreen store={store} id={game.id} />);
    expect(next()).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Mesa da partida' })).not.toHaveFocus();
  });

  it('o título da mesa só é focável por código (fora da ordem do Tab)', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Mesa da partida' })).toHaveAttribute('tabindex', '-1');
  });
});

describe('<ReplayScreen />: a partida que diverge', () => {
  const DIVERGED = 'Esta partida terminou diferente quando foi reexecutada: as regras mudaram desde que ela foi gravada.';
  const WIN = (winner: PlayerId): Entry['outcome'] => ({ gameNo: 1, cause: 'NORMAL', result: { kind: 'WIN', winner, reason: 'HP' } });
  const OTHER_WINNER: PlayerId = FINAL.kind === 'WIN' && FINAL.winner === 'p1' ? 'p2' : 'p1';

  it('o resultado guardado que não bate com o do último quadro avisa já ao abrir, mesmo com a versão atual das regras', () => {
    open({ outcome: WIN(OTHER_WINNER) });
    const mesa = screen.getByRole('main', { name: 'Mesa' });
    expect(within(mesa).getByText(DIVERGED)).toBeInTheDocument();
    expect(counter()).toBe(`Passo 0 de ${TOTAL}`);
    expect(screen.queryByText(/outra versão das regras/)).not.toBeInTheDocument();
  });

  it('um empate guardado numa partida que teve vencedor também avisa', () => {
    open({ outcome: { gameNo: 1, cause: 'NORMAL', result: { kind: 'DRAW', reason: 'ANTI_STALL' } } });
    expect(screen.getByText(DIVERGED)).toBeInTheDocument();
  });

  it('o resultado que bate não avisa, nem a partida de outra versão das regras que terminou igual', () => {
    open();
    expect(screen.queryByText(DIVERGED)).not.toBeInTheDocument();
    unmountAll();
    open({ rulesVersion: RULES_VERSION + 1 });
    expect(screen.getByText(/outra versão das regras/)).toBeInTheDocument();
    expect(screen.queryByText(DIVERGED)).not.toBeInTheDocument();
  });

  it('o aviso de versão e o de divergência convivem', () => {
    open({ rulesVersion: RULES_VERSION + 1, outcome: WIN(OTHER_WINNER) });
    expect(screen.getByText(/outra versão das regras/)).toBeInTheDocument();
    expect(screen.getByText(DIVERGED)).toBeInTheDocument();
  });

  it('sem resultado guardado (abandono) não confere', () => {
    open({ outcome: { gameNo: 1, cause: 'ABANDONED', result: null } });
    expect(screen.queryByText(DIVERGED)).not.toBeInTheDocument();
  });

  it('uma trilha que parou num passo recusado só diz onde parou, sem o aviso de divergência', () => {
    const bad = withStep(REPLAY, 6, { ...REPLAY.steps[6]!, player: 'p9' as PlayerId });
    open({ replay: bad, outcome: WIN(OTHER_WINNER) });
    expect(screen.getByText(/^O replay parou no passo 7: /)).toBeInTheDocument();
    expect(screen.queryByText(DIVERGED)).not.toBeInTheDocument();
  });

  it('o aviso fica em todos os passos, e não só no último', async () => {
    const { user } = open({ outcome: WIN(OTHER_WINNER) });
    await walk(user, 3);
    expect(screen.getByText(DIVERGED)).toBeInTheDocument();
    await user.click(control('Início'));
    expect(screen.getByText(DIVERGED)).toBeInTheDocument();
  });

  it('sem violações sérias do axe, com o aviso', async () => {
    const { container } = open({ outcome: WIN(OTHER_WINNER) }, { fake: false });
    expect(await seriousViolations(container)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// A trilha montada à mão: passos seguidos de Ataque Absoluto (uma cena que inverte a tela inteira)

const GAME: PastGame = { id: 'x', ...entry({ replay: undefined }) };

/** Uma trilha de `steps` passos, todos com a cena do Ataque Absoluto, vista do p1. */
function absoluteTrack(steps: number): ReplayTrack {
  const view = scenarioAt(THEIRS).view;
  const frames = Array.from({ length: steps + 1 }, (_, i) => ({
    state: stateMessage(view, { seq: i + 1, epoch: i, events: i === 0 ? [] : [ABSOLUTE] }),
    round: view.round,
    history: EMPTY_HISTORY,
  }));
  return { frames, stoppedAt: null, rounds: [{ round: view.round, frame: 0 }] };
}

describe('<ReplayViewer />: cenas de Ataque Absoluto em passos seguidos', () => {
  it('os controles no meio de uma cena cortam o som dela (o mesmo do pulo); o "Tocar" não corta', async () => {
    const user = fakeUi();
    const cuts: string[] = [];
    const sound: SoundApi = { play() {}, setEnabled() {}, cut: () => void cuts.push('cut'), music() {}, setMusicEnabled() {}, setMusicVolume() {} };
    render(
      <SoundContext value={sound}>
        <ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />
      </SoundContext>,
    );
    await user.click(next());
    expect(cuts).toHaveLength(1);
    await user.click(control('Próximo passo'));
    await user.click(control('Passo anterior'));
    await user.click(control('Início'));
    expect(cuts).toHaveLength(4);
    await user.click(control('Tocar'));
    expect(cuts).toHaveLength(4);
  });

  it('cliques rápidos em "Próximo passo" por três passos não passam do limite da FlashLock (≤ 3 trocas em 1 s)', async () => {
    const user = fakeUi();
    const { container } = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    const trace = watchMany([() => inverted(container), () => curtainUp(container), () => banner(container) !== null]);
    for (let i = 0; i < 3; i++) {
      await user.click(next());
      trace.sample();
      trace.run(100);
    }
    expect(counter()).toBe('Passo 3 de 3');
    // A inversão do Ataque Absoluto é no impacto do feixe (3,2 s, sub-projeto 6 fatia 2): a conta vai até o fim da cena.
    trace.run(4_500);
    expect(trace.all.length).toBeGreaterThan(0);
    expectFlashSafe(trace.all);
    // A inversão em si: uma só (liga e desliga), as outras cenas cedem.
    expect(trace.flips[0]).toHaveLength(2);
  });

  it('o mesmo, indo e voltando entre os passos', async () => {
    const user = fakeUi();
    const { container } = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    const trace = watchMany([() => inverted(container), () => curtainUp(container), () => banner(container) !== null]);
    for (const name of ['Próximo passo', 'Próximo passo', 'Passo anterior', 'Próximo passo', 'Passo anterior', 'Próximo passo']) {
      await user.click(control(name));
      trace.sample();
      trace.run(100);
    }
    trace.run(4_000);
    expectFlashSafe(trace.all);
    expect(counter()).toBe('Passo 2 de 3');
  });

  it('com movimento reduzido, nenhum passo inverte a tela', async () => {
    const user = fakeUi();
    const { container } = render(
      <ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={{ ...DEFAULT_PREFS, reduceMotion: true }} />,
    );
    const trace = watchMany([() => inverted(container)]);
    for (let i = 0; i < 3; i++) {
      await user.click(next());
      trace.sample();
      trace.run(100);
    }
    trace.run(4_000);
    expect(trace.all).toEqual([]);
  });

  it('o sistema que pede menos movimento também vale no replay', async () => {
    const user = fakeUi();
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const { container } = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    const trace = watchMany([() => inverted(container)]);
    await user.click(next());
    trace.sample();
    trace.run(3_000);
    expect(trace.all).toEqual([]);
  });

  it('um clique de mouse em "Pausar" no meio da cena pausa na hora: o palco não o engole', async () => {
    const user = fakeUi();
    const { container } = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    await user.click(control('Tocar'));
    advance(700); // passo 1: a cena do Ataque Absoluto (1500 ms)
    advance(300);
    expect(counter()).toBe('Passo 1 de 3');
    expect(busy(container)).toBe(true);

    await user.click(control('Pausar'));
    expect(control('Tocar')).toBeInTheDocument();
    expect(busy(container)).toBe(true); // o clique era do botão: as batidas seguem
    advance(10_000);
    expect(counter()).toBe('Passo 1 de 3');
  });

  it('um clique de mouse em "Próximo passo" no meio da cena anda um passo na hora: um clique, um passo', async () => {
    const user = fakeUi();
    const { container } = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    await user.click(next());
    advance(300);
    expect(busy(container)).toBe(true);
    await user.click(next());
    expect(counter()).toBe('Passo 2 de 3');
    expect(busy(container)).toBe(true);
  });

  it('desmontar a tela tocando, com a cena no ar (inversão e cortina agendadas), cancela os timers', async () => {
    const user = fakeUi();
    const baseline = vi.getTimerCount();
    const view = render(<ReplayViewer game={GAME} track={absoluteTrack(3)} prefs={DEFAULT_PREFS} />);
    await user.click(control('Tocar'));
    advance(700); // passo 1: a cena do Ataque Absoluto (1500 ms)
    advance(300);
    expect(counter()).toBe('Passo 1 de 3');
    expect(busy(view.container)).toBe(true);
    expect(vi.getTimerCount()).toBeGreaterThan(baseline);

    view.unmount();
    expect(vi.getTimerCount()).toBe(baseline);
    advance(10_000);
  });

  it('um replay sem nenhum quadro de passo é só o começo: sem erro, com tudo desligado', async () => {
    fakeUi();
    render(<ReplayViewer game={GAME} track={absoluteTrack(0)} prefs={DEFAULT_PREFS} />);
    expect(counter()).toBe('Passo 0 de 0');
    for (const name of ['Início', 'Passo anterior', 'Próximo passo', 'Tocar']) expect(isOff(control(name))).toBe(true);
  });
});

describe('o replay e a aparência (decks e raças, fatia 1)', () => {
  // A F4 da fatia 1 (a aparência de agora) saiu com a G3 da fatia 2: o replay veste as aparências gravadas com a partida.
  it('com as aparências gravadas na partida, o replay mostra as cartas com arte', async () => {
    fakeUi();
    const { store, history, wrapper } = fakeAccount();
    const fantasy = { deck: 'bestiario', race: 'egipcio' } as const;
    const game = history.record({ ...entry({ looks: { me: fantasy, opponent: fantasy } }), id: 'aberta' })!;
    render(<ReplayScreen store={store} id={game.id} />, { wrapper });
    await act(async () => vi.dynamicImportSettled());
    await act(async () => vi.dynamicImportSettled());
    const images = [...document.querySelectorAll('[data-card-id] img')].map((img) => img.getAttribute('src') ?? '');
    expect(images.length).toBeGreaterThan(0);
    for (const src of images) expect(src).toMatch(/\/looks\/(bestiario|egipcio)\//);
  });
});

describe('o replay com as aparências gravadas (decks e raças, fatia 2, G3)', () => {
  const MINE = { deck: 'bestiario', race: 'egipcio' } as const;
  const THEIRS = { deck: 'celestial', race: 'bufao' } as const;
  const LOOKS = { me: MINE, opponent: THEIRS };
  const ofPack = (urls: Record<string, string | undefined>) => new Set(Object.values(urls).filter((url): url is string => url !== undefined));
  const BESTIARIO = ofPack(bestiarioUrls);
  const CELESTIAL = ofPack(celestialUrls);
  const EGIPCIO = ofPack(egipcioUrls);
  const srcs = (root: ParentNode, selector = '[data-card-id] img'): string[] =>
    [...root.querySelectorAll(selector)].map((img) => img.getAttribute('src') ?? '');
  const theirs = () => screen.getByRole('region', { name: 'Campo de Duda' });
  const mine = () => screen.getByRole('region', { name: 'Seu campo' });
  const portraitImage = (side: 'voce' | 'oponente') => document.querySelector(`[data-retrato="${side}"] img`);

  // O cache dos pacotes é do módulo; os três ficam prontos antes da tela, e o primeiro desenho já tem a arte.
  beforeEach(async () => {
    resetPacks();
    await Promise.all([loadPack('bestiario'), loadPack('celestial'), loadPack('egipcio')]);
  });
  afterEach(() => resetPacks());

  /** Abre a partida gravada e vai à rodada 3, com cartas nos dois campos. */
  async function openAtRound3(extra: Partial<Entry>, prefsLook?: { deck: 'bestiario' | 'celestial'; race: 'bufao' | 'egipcio' }) {
    const user = fakeUi();
    const { store, history, wrapper } = fakeAccount();
    if (prefsLook) savePrefs(store, { ...DEFAULT_PREFS, look: prefsLook });
    const game = history.record({ ...entry(extra), id: 'aberta' })!;
    const view = render(<ReplayScreen store={store} id={game.id} />, { wrapper });
    const equip = srcs(document);
    await user.selectOptions(screen.getByLabelText('Rodada'), '3');
    return { ...view, equip, user };
  }

  it('o seu lado e o seu Equipar com a sua; o lado do oponente com a dele; o retrato dele, o Coringa', async () => {
    const { equip, user } = await openAtRound3({ looks: LOOKS });
    // O começo (o Equipar): o que aparece com arte é o seu.
    expect(equip.length).toBeGreaterThan(0);
    for (const src of equip) expect(BESTIARIO.has(src) || EGIPCIO.has(src), src).toBe(true);
    const own = srcs(mine());
    expect(own.some((src) => BESTIARIO.has(src))).toBe(true);
    for (const src of own) expect(BESTIARIO.has(src) || EGIPCIO.has(src), src).toBe(true);
    const other = srcs(theirs());
    expect(other.some((src) => CELESTIAL.has(src))).toBe(true);
    // O Bufão dele: as especiais dele são de cordel.
    for (const src of other) expect(CELESTIAL.has(src), src).toBe(true);
    expect(portraitImage('voce')).toHaveAttribute('src', portrait);
    expect(portraitImage('oponente')).toBeNull();
    // O cemitério é de quem olha: numa rodada em que ele tem cartas.
    const withGrave = TRACK.rounds.find((round) => TRACK.frames[round.frame]!.state.view.graveyard.length > 0)!;
    await user.selectOptions(screen.getByLabelText('Rodada'), String(withGrave.round));
    const grave = srcs(document.querySelector('[data-cemiterio]')!.parentElement!, 'img');
    expect(grave.length).toBeGreaterThan(0);
    for (const src of grave) expect(BESTIARIO.has(src) || EGIPCIO.has(src), src).toBe(true);
  });

  it('a preferência de agora não entra: com ela em Celestial, a partida gravada em Bestiário segue em Bestiário', async () => {
    await openAtRound3({ looks: LOOKS }, { deck: 'celestial', race: 'egipcio' });
    const own = srcs(mine());
    expect(own.some((src) => BESTIARIO.has(src))).toBe(true);
    expect(own.some((src) => CELESTIAL.has(src))).toBe(false);
  });

  it('a partida sem aparências (de antes da fatia 2, online, tutorial) fica em Cordel, mesmo com a preferência fantasy', async () => {
    const { container, equip } = await openAtRound3({}, { deck: 'bestiario', race: 'egipcio' });
    expect(equip).toEqual([]);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(document.querySelectorAll('[data-verso-deck]')).toHaveLength(0);
  });
});
