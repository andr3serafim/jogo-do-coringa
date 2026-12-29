// O histórico do painel (painel, §3.2): os quatro períodos num pedido só, e a janela que os mostra.
import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { History } from '../../src/model/admin.ts';
import { fourPeriods, pageOf, period } from '../admin-fixtures.ts';
import { flush } from './account-harness.tsx';
import { block, button, nowhere, openPanel, pending, refusal } from './admin-harness.tsx';
import { seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/painel'));

type Panel = Awaited<ReturnType<typeof openPanel>>;
async function openHistory(history: unknown = fourPeriods(), prepare?: (auth: Panel['auth']) => void): Promise<Panel> {
  const panel = await openPanel({ players: pageOf(), history }, prepare);
  await panel.user.click(button('Histórico'));
  await act(flush);
  return panel;
}
const dialog = () => screen.queryByRole('dialog', { name: 'Histórico' });
const periods = () => within(screen.getByRole('group', { name: 'Período' })).getAllByRole('button');
const pick = ({ user }: Panel, name: string) => user.click(within(dialog()!).getByRole('button', { name: new RegExp(`${name}$`) }));
const lines = () => within(dialog()!).getAllByRole('listitem').map((each) => each.textContent);
const line = (name: string) => within(dialog()!).getAllByRole('listitem').find((each) => each.textContent.startsWith(name))!;
const red = () => line('Acabaram').querySelector('[data-alerta]') !== null;

describe('o histórico', () => {
  it('abre em 7 dias, com os acessos nos quatro botões e as seis linhas', async () => {
    const { container } = await openHistory();
    expect(periods().map((each) => each.textContent)).toEqual(['38Hoje', '2147 dias', '1.80330 dias', '1.921Tudo']);
    expect(periods().map((each) => each.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);
    expect(lines()).toEqual([
      'Acessos com conta71 de 214',
      'Contas novas8',
      'JogaramOnline ou no treino19',
      'VoltaramDe quem jogou nos 7 dias anteriores11 de 16',
      'Partidas online87',
      'Acabaram com alguém saindoPassou de 1 em cada 1011 de 87',
    ]);
    expect(dialog()).toHaveTextContent('Contados desde 28/12/2026. Toque num período para ver os números dele.');
    expect(dialog()).toHaveTextContent('Os acessos contam também quem joga sem conta. O resto, só quem tem.');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('trocar de período muda as linhas, sem outro pedido', async () => {
    const panel = await openHistory();
    const notes: string[] = [];
    for (const name of ['Hoje', '7 dias', '30 dias', 'Tudo']) {
      await pick(panel, name);
      notes.push(line('Voltaram').textContent);
      expect(dialog()).toHaveTextContent('Contados desde 28/12/2026.');
    }
    expect(notes).toEqual([
      'VoltaramDe quem jogou ontem3 de 5',
      'VoltaramDe quem jogou nos 7 dias anteriores11 de 16',
      'VoltaramDe quem jogou nos 30 dias anteriores9 de 14',
      'VoltaramJogaram em mais de um dia27 de 40',
    ]);
    expect(lines()[0]).toBe('Acessos com conta301 de 1.921');
    expect(panel.auth.adminHistory).toHaveBeenCalledTimes(1);
  });

  it.each([
    [87, 11, true],
    [10, 1, false],
    [10, 2, true],
    [0, 0, false],
  ])('de %i partidas, %i com alguém saindo: em vermelho? %s', async (games, left, alert) => {
    await openHistory({ ...fourPeriods(), week: period({ games, left }) } satisfies History);
    expect(red()).toBe(alert);
    expect(line('Acabaram').textContent.includes('Passou de 1 em cada 10')).toBe(alert);
  });

  it('sem nenhum acesso contado, não diz desde quando', async () => {
    await openHistory(fourPeriods({ visitsSince: null }));
    expect(dialog()).not.toHaveTextContent('Contados desde');
    expect(dialog()).toHaveTextContent('Toque num período para ver os números dele.');
  });

  it('enquanto os números não chegam, diz que os busca; cada abertura pergunta de novo e volta aos 7 dias', async () => {
    const answer = pending();
    const panel = await openHistory(undefined, (auth) => auth.adminHistory.mockReturnValueOnce(answer.promise).mockResolvedValue(fourPeriods()));
    expect(within(dialog()!).getByRole('status')).toHaveTextContent('Buscando os números…');
    await answer.resolve(fourPeriods());
    expect(screen.queryByText('Buscando os números…')).toBeNull();
    await pick(panel, 'Tudo');
    await panel.user.click(button('Fechar'));
    await panel.user.click(button('Histórico'));
    await act(flush);
    expect(panel.auth.adminHistory).toHaveBeenCalledTimes(2);
    expect(periods()[1]).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('quando não dá', () => {
  it('sem resposta, diz isso dentro da janela, e tentar de novo busca; a lista de trás fica', async () => {
    const panel = await openHistory(fourPeriods(), (auth) => auth.adminHistory.mockRejectedValueOnce(refusal('')));
    expect(within(dialog()!).getByRole('alert')).toHaveTextContent('Não deu para buscar os números agora.');
    expect(document.querySelector('.pn-lista')).not.toBeNull();
    await panel.user.click(button('Tentar de novo'));
    await act(flush);
    expect(within(dialog()!).queryByRole('alert')).toBeNull();
    expect(periods()[1]).toHaveFocus();
  });

  it('enquanto tenta de novo, o botão espera', async () => {
    const answer = pending();
    const panel = await openHistory(undefined, (auth) => auth.adminHistory.mockRejectedValueOnce(refusal('')).mockReturnValueOnce(answer.promise));
    await panel.user.click(button('Tentar de novo'));
    expect(button('Tentar de novo')).toBeDisabled();
    await answer.reject(refusal(''));
    expect(button('Tentar de novo')).toBeEnabled();
    expect(panel.auth.adminHistory).toHaveBeenCalledTimes(2);
  });

  it('quem deixou de administrar perde a tela', async () => {
    const { container } = await openHistory(undefined, (auth) => auth.adminHistory.mockRejectedValue(refusal('42501')));
    expect(container.innerHTML).toBe(nowhere());
  });
});

describe('fechar', () => {
  it.each<[string, (panel: Panel) => unknown]>([
    ['o ×', ({ user }) => user.click(button('Fechar'))],
    ['o Esc', () => fireEvent.keyDown(dialog()!, { key: 'Escape' })],
    [
      'o toque fora',
      () => {
        fireEvent.pointerDown(dialog()!, { clientX: 5, clientY: 5 });
        fireEvent.click(dialog()!, { clientX: 5, clientY: 5 });
      },
    ],
  ])('%s fecha, e o foco volta ao botão', async (_name, close) => {
    const panel = await openHistory();
    await close(panel);
    expect(dialog()).toBeNull();
    expect(button('Histórico')).toHaveFocus();
    expect(block(4)).toBeInTheDocument();
  });
});
