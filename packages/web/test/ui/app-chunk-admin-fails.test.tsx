// O pedaço do painel que não chega: o aviso não pode dizer "Partidas anteriores" (o título padrão), nem que ali há um painel.
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { fakeApi } from './support.tsx';

vi.mock('../../src/ui/screens/AdminPanel.tsx', () => {
  throw new Error('Failed to fetch dynamically imported module: AdminPanel');
});

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/painel');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => void vi.restoreAllMocks());

it('o título é "Sem resposta"', async () => {
  const { container } = render(<App api={fakeApi()} />);
  expect(await screen.findByText('Não deu para abrir esta tela. Atualize a página.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sem resposta');
  expect(container).not.toHaveTextContent(/painel|jogadores/i);
});
