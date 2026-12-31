import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { navigate, parseRoute, useRoute } from '../../src/app/router.ts';

describe('parseRoute', () => {
  it.each([
    ['/', { name: 'home' }],
    ['', { name: 'home' }],
    ['/treino', { name: 'training' }],
    ['/treino/', { name: 'training' }],
    ['/tutorial', { name: 'tutorial' }],
    ['/tutorial/', { name: 'tutorial' }],
    ['/tutorial/mais', { name: 'notFound' }],
    ['/tutoriais', { name: 'notFound' }],
    ['/s/7kq2md', { name: 'room', code: '7KQ2MD' }],
    ['/s/7KQ2MD/', { name: 'room', code: '7KQ2MD' }],
    ['/s/%37KQ2MD', { name: 'room', code: '7KQ2MD' }],
    ['/s/7KQ2M0', { name: 'room', code: null }],
    ['/s/oi', { name: 'room', code: null }],
    ['/s/%E0%A4%A', { name: 'room', code: null }],
    ['/s', { name: 'notFound' }],
    ['/s/', { name: 'notFound' }],
    ['/s/ABC234/mais', { name: 'notFound' }],
    ['/outra', { name: 'notFound' }],
    ['/partidas', { name: 'pastGames' }],
    ['/partidas/', { name: 'pastGames' }],
    ['/partidas/lz3k9a', { name: 'pastGame', id: 'lz3k9a' }],
    ['/partidas/lz3k9a/', { name: 'pastGame', id: 'lz3k9a' }],
    ['/partidas/lz3k9a-1', { name: 'pastGame', id: 'lz3k9a-1' }],
    // O id tem o formato de `useRecordPastGame` (minúsculas e números, com `-` no meio): o resto não é uma partida.
    ['/partidas/LZ3K9A', { name: 'notFound' }],
    ['/partidas/a_b', { name: 'notFound' }],
    ['/partidas/a.b', { name: 'notFound' }],
    ['/partidas/a%20b', { name: 'notFound' }],
    ['/partidas/%E0%A4%A', { name: 'notFound' }],
    ['/partidas/-1', { name: 'notFound' }],
    ['/partidas/lz3k9a-', { name: 'notFound' }],
    ['/partidas/lz3k9a/mais', { name: 'notFound' }],
    ['/partidas//', { name: 'pastGames' }],
    ['/partida', { name: 'notFound' }],
    // As entradas do menu (decisoes.md 2026-11-18 (2) e (5)).
    ['/jogar', { name: 'play' }],
    ['/jogar/', { name: 'play' }],
    ['/jogar/x', { name: 'notFound' }],
    ['/treinar', { name: 'practice' }],
    ['/treinar/', { name: 'practice' }],
    ['/buscar', { name: 'search' }],
    ['/buscar/', { name: 'search' }],
    ['/opcoes', { name: 'options' }],
    ['/opcoes/', { name: 'options' }],
    ['/opções', { name: 'notFound' }],
    ['/entrar', { name: 'signIn' }],
    ['/entrar/', { name: 'signIn' }],
    ['/privacidade', { name: 'privacy' }],
    ['/jornada', { name: 'journey' }],
    ['/jornada/', { name: 'journey' }],
    ['/conquistas', { name: 'achievements' }],
    ['/conquistas/', { name: 'achievements' }],
    ['/conquistas/x', { name: 'notFound' }],
    ['/colecao', { name: 'collection' }],
    ['/colecao/', { name: 'collection' }],
    ['/colecao/x', { name: 'notFound' }],
    ['/loja', { name: 'shop' }],
    ['/loja/', { name: 'shop' }],
    ['/loja/x', { name: 'notFound' }],
    ['/amigos', { name: 'friends' }],
    ['/amigos/', { name: 'friends' }],
    ['/amigos/adicionar', { name: 'addFriend' }],
    ['/amigos/adicionar/', { name: 'addFriend' }],
    ['/amigos/eu', { name: 'friend', id: null }],
    ['/amigos/00000000-0000-4000-8000-000000000001', { name: 'friend', id: '00000000-0000-4000-8000-000000000001' }],
    ['/amigos/00000000-0000-4000-8000-000000000001/', { name: 'friend', id: '00000000-0000-4000-8000-000000000001' }],
    ['/amigos/caio', { name: 'notFound' }],
    ['/amigos/00000000-0000-4000-8000-000000000001/x', { name: 'notFound' }],
    ['/amigo/K7QX2MPA', { name: 'friendLink', code: 'K7QX2MPA' }],
    ['/amigo/k7qx-2mpa', { name: 'friendLink', code: 'K7QX2MPA' }],
    ['/amigo/k7qx%202mpa/', { name: 'friendLink', code: 'K7QX2MPA' }],
    ['/amigo/K7QX2M', { name: 'friendLink', code: null }],
    ['/amigo/%E0%A4%A', { name: 'friendLink', code: null }],
    ['/amigo', { name: 'notFound' }],
    ['/amigo/K7QX2MPA/x', { name: 'notFound' }],
    ['/correio', { name: 'mail' }],
    ['/painel', { name: 'panel' }],
  ])('%s', (path, route) => {
    expect(parseRoute(path)).toEqual(route);
  });
});

function Probe() {
  const route = useRoute();
  return <p>{JSON.stringify(route)}</p>;
}

describe('useRoute e navigate', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('segue o navigate e o popstate, sem redesenhar em laço', () => {
    render(<Probe />);
    expect(screen.getByText('{"name":"home"}')).toBeInTheDocument();
    act(() => navigate('/s/abc234'));
    expect(window.location.pathname).toBe('/s/abc234');
    expect(screen.getByText('{"name":"room","code":"ABC234"}')).toBeInTheDocument();
    act(() => {
      window.history.replaceState(null, '', '/treino');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByText('{"name":"training"}')).toBeInTheDocument();
  });

  it('navigate empilha uma entrada no histórico; com `replace` troca a de agora (o Voltar não passa por ela)', () => {
    render(<Probe />);
    const length = window.history.length;
    act(() => navigate('/treino'));
    expect(window.history.length).toBe(length + 1);

    act(() => navigate('/partidas/abc', { replace: true }));
    expect(window.history.length).toBe(length + 1);
    expect(window.location.pathname).toBe('/partidas/abc');
    expect(screen.getByText('{"name":"pastGame","id":"abc"}')).toBeInTheDocument();
  });
});
