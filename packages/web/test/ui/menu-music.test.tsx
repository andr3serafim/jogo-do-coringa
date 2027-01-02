// O tema das telas fora da partida no App (spec 2026-12-29-som-fora-da-partida §6): em que rotas ele toca, e que espera a abertura do jogo.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { navigate, showFarewell } from '../../src/app/router.ts';
import { INTRO_REDUCED } from '../../src/model/intro.ts';
import { SoundController } from '../../src/sound/controller.ts';
import { forgetIntro, loadIntro } from '../../src/ui/intro/intro-loader.ts';
import { fakeApi } from './support.tsx';

let asked: boolean[] = [];

beforeEach(() => {
  asked = [];
  vi.spyOn(SoundController.prototype, 'menuMusic').mockImplementation((on) => void asked.push(on));
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('o tema do menu', () => {
  it('toca ao abrir o Início, e segue de tela em tela sem ser pedido de novo', () => {
    render(<App api={fakeApi()} />);
    expect(asked).toEqual([true]);
    for (const path of ['/jogar', '/treinar', '/opcoes', '/jornada', '/partidas', '/']) act(() => navigate(path));
    expect(asked).toEqual([true]);
  });

  it('o replay não tem música, e ao sair dele o tema volta', () => {
    window.history.replaceState(null, '', '/partidas/abc123');
    render(<App api={fakeApi()} />);
    expect(asked).toEqual([false]);
    act(() => navigate('/partidas'));
    expect(asked).toEqual([false, true]);
  });

  it('para na despedida do "Sair do jogo", e volta com o jogo', () => {
    render(<App api={fakeApi()} />);
    act(showFarewell);
    expect(asked).toEqual([true, false]);
    act(() => navigate('/'));
    expect(asked).toEqual([true, false, true]);
  });

  it('espera a abertura do jogo acabar', async () => {
    await loadIntro();
    vi.useFakeTimers();
    render(<App api={fakeApi()} intro />);
    expect(asked).toEqual([false]);
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    act(() => void vi.advanceTimersByTime(INTRO_REDUCED.total + 5_000));
    expect(asked).toEqual([false, true]);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    forgetIntro();
  });
});
