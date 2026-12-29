// A ficha do painel (painel, §3.4 e §3.6): os números, bloquear e desbloquear, e o que acontece quando não dá.
import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PlayersPage } from '../../src/model/admin.ts';
import { bankOf, BLOCKED, crowd, NAMELESS, pageOf, player, ZE } from '../admin-fixtures.ts';
import { flush } from './account-harness.tsx';
import { block, button, nowhere, openPanel, pending, refusal, row, sheet, turnTo, watchLineFocus } from './admin-harness.tsx';
import { seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/painel'));

const BANNED = { ...ZE, blocked: { reason: 'Ofendeu gente', at: '2026-12-29T12:00:00+00:00' } };
const dialog = () => screen.queryByRole('dialog');
const reason = () => screen.getByRole('textbox', { name: 'Motivo' });
type Panel = Awaited<ReturnType<typeof openPanel>>;

/** Abre a ficha de Zé Trinca e a janela de bloquear. */
async function askToBlock(options: Parameters<typeof openPanel>[0] = {}, prepare?: Parameters<typeof openPanel>[1]): Promise<Panel> {
  const panel = await openPanel({ players: pageOf(), changed: BANNED, ...options }, prepare);
  await panel.user.click(row(/^Zé Trinca/));
  await panel.user.click(button('Bloquear conta'));
  return panel;
}
async function confirmBlock({ user }: Panel, text = 'Ofendeu gente') {
  await user.type(reason(), text);
  await user.click(button('Bloquear'));
  await act(flush);
}

describe('a ficha', () => {
  it('traz os números, a criação da conta e o motivo do bloqueio', async () => {
    const { user, container } = await openPanel({ players: pageOf() });
    expect(row(/^Zé Trinca/)).toHaveAttribute('aria-expanded', 'false');
    await user.click(row(/^Zé Trinca/));
    expect(row(/^Zé Trinca/)).toHaveAttribute('aria-expanded', 'true');
    expect(within(sheet()!).getAllByRole('definition').map((each) => each.textContent)).toEqual(['41', '22', '8 h 18', '6']);
    expect(within(sheet()!).getAllByRole('term').map((each) => each.textContent)).toEqual(['Partidas', 'Vitórias', 'Tempo online', 'Treinos vencidos']);
    expect(sheet()).toHaveTextContent('Nível 9. Conta criada em 26/12/2026.');
    expect(sheet()).not.toHaveTextContent('Bloqueada');
    await user.click(row(/^Rei do Blefe/));
    expect(document.querySelectorAll('.pn-ficha')).toHaveLength(1);
    expect(sheet()).toHaveTextContent('Bloqueada: Ofendeu gente na busca');
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(row(/^Rei do Blefe/));
    expect(sheet()).toBeNull();
  });

  it('trocar de página a fecha', async () => {
    const { user } = await openPanel({}, (auth) => auth.adminPlayers.mockImplementation(bankOf(crowd(43))));
    await user.click(row(/Pessoa 2 da Feira/));
    await user.click(turnTo('Próxima'));
    await act(flush);
    await user.click(turnTo('Anterior'));
    await act(flush);
    expect(row(/Pessoa 2 da Feira/)).toBeInTheDocument();
    expect(sheet()).toBeNull();
  });
});

describe('bloquear', () => {
  it('sem motivo, ou só com espaços, não vai', async () => {
    const { user, auth } = await askToBlock();
    expect(screen.getByRole('dialog', { name: 'Bloquear Zé Trinca?' })).toHaveAccessibleDescription(
      'A conta deixa de jogar online, de ganhar XP e guizos e de abrir o correio. O progresso fica guardado, e você pode desbloquear quando quiser.',
    );
    expect(reason()).toHaveFocus();
    await user.type(reason(), '   ');
    await user.click(button('Bloquear'));
    expect(within(dialog()!).getByRole('alert')).toHaveTextContent('Escreva o motivo.');
    expect(reason()).toHaveFocus();
    expect(auth.adminBlock).not.toHaveBeenCalled();
  });

  it.each<[string, (panel: Panel) => unknown]>([
    ['o Cancelar', ({ user }) => user.click(button('Cancelar'))],
    ['o Esc', () => fireEvent.keyDown(reason(), { key: 'Escape' })],
    ['o Voltar do Android', () => act(() => (dialog() as HTMLDialogElement).close())],
  ])('%s fecha sem mandar nada, e reabrir vem com o campo vazio', async (_name, close) => {
    const panel = await askToBlock();
    await panel.user.type(reason(), 'Ofendeu');
    await close(panel);
    expect(dialog()).toBeNull();
    await panel.user.click(button('Bloquear conta'));
    expect(reason()).toHaveValue('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(panel.auth.adminBlock).not.toHaveBeenCalled();
  });

  it('confirmar fecha a janela, a ficha mostra a espera e depois o acerto, sempre com o foco', async () => {
    const answer = pending();
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockReturnValue(answer.promise));
    await confirmBlock(panel, '  Ofendeu gente  ');
    expect(dialog()).toBeNull();
    expect(screen.getByText('Bloqueando…')).toHaveFocus();
    expect(panel.auth.adminBlock).toHaveBeenCalledExactlyOnceWith('p1', 'Ofendeu gente');
    await answer.resolve(BANNED);
    expect(screen.getByText('Conta bloqueada.')).toHaveFocus();
    expect(row(/^Zé TrincaBloqueada/)).toBeInTheDocument();
    expect(sheet()).toHaveTextContent('Bloqueada: Ofendeu gente');
    expect(button('Desbloquear conta')).toBeEnabled();
  });

  it('o recado só recebe o foco com a janela já fechada', async () => {
    const answer = pending();
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockReturnValue(answer.promise));
    const focused = watchLineFocus();
    await confirmBlock(panel, 'Ofendeu gente');
    expect(focused).toEqual([null]);
  });

  it('na própria conta, o botão não existe', async () => {
    const { user } = await openPanel({ players: pageOf() });
    await user.click(row(/^Dona do Baralho/));
    expect(screen.queryByRole('button', { name: 'Bloquear conta' })).toBeNull();
  });

  it('quem não tem apelido é "esta conta"', async () => {
    const { user } = await openPanel({ players: pageOf([NAMELESS]) });
    await user.click(row(/^Sem apelido/));
    await user.click(button('Bloquear conta'));
    expect(screen.getByRole('dialog', { name: 'Bloquear esta conta?' })).toBeInTheDocument();
  });
});

describe('desbloquear', () => {
  const FREE = { ...BLOCKED, blocked: null };
  async function askToUnblock() {
    const panel = await openPanel({ players: pageOf(), changed: FREE });
    await panel.user.click(row(/^Rei do Blefe/));
    await panel.user.click(button('Desbloquear conta'));
    return panel;
  }

  it('pergunta sem campo nenhum, com o botão em ouro, e desbloqueia', async () => {
    const { user, auth } = await askToUnblock();
    expect(screen.getByRole('dialog', { name: 'Desbloquear Rei do Blefe?' })).toHaveAccessibleDescription(
      'A conta volta a jogar online, a ganhar XP e guizos e a abrir o correio, com tudo o que tinha.',
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(button('Desbloquear')).toHaveClass('bg-ouro');
    await user.click(button('Desbloquear'));
    await act(flush);
    expect(auth.adminUnblock).toHaveBeenCalledExactlyOnceWith('p2');
    expect(screen.getByText('Conta desbloqueada.')).toHaveFocus();
    expect(row(/^Rei do Blefe\S.*, \d+h/)).toBeInTheDocument();
    expect(sheet()).not.toHaveTextContent('Bloqueada');
  });

  it('Cancelar não manda nada', async () => {
    const { user, auth } = await askToUnblock();
    await user.click(button('Cancelar'));
    expect(auth.adminUnblock).not.toHaveBeenCalled();
    expect(sheet()).toHaveTextContent('Bloqueada:');
  });
});

describe('quando não dá', () => {
  const SILENT = 'Sem resposta. Tentar de novo não faz duas vezes.';
  const mute = (auth: Panel['auth']) => auth.adminBlock.mockRejectedValueOnce(refusal(''));

  it('sem resposta, tentar de novo manda o mesmo motivo', async () => {
    const panel = await askToBlock({}, mute);
    await confirmBlock(panel);
    expect(screen.getByText(SILENT)).toHaveFocus();
    await panel.user.click(button('Tentar de novo'));
    await act(flush);
    expect(panel.auth.adminBlock.mock.calls).toEqual(Array(2).fill(['p1', 'Ofendeu gente']));
    expect(screen.getByText('Conta bloqueada.')).toHaveFocus();
    expect(panel.auth.adminPlayers).toHaveBeenCalledTimes(1);
  });

  it.each<[string, RegExp]>([
    ['fechar a ficha', /^Zé Trinca/],
    ['abrir outra', /^Sem apelido/],
  ])('sem resposta, %s larga o pedido e busca a lista de novo', async (_name, target) => {
    const panel = await askToBlock({}, mute);
    await confirmBlock(panel);
    panel.auth.adminPlayers.mockResolvedValueOnce(pageOf([BANNED, NAMELESS]));
    await panel.user.click(row(target));
    await act(flush);
    expect(panel.auth.adminPlayers.mock.calls).toEqual([[1], [1]]);
    expect(row(/^Zé TrincaBloqueada/)).toBeInTheDocument();
    expect(screen.queryByText(SILENT)).toBeNull();
    expect(panel.auth.adminBlock).toHaveBeenCalledTimes(1);
  });

  it('sem resposta, trocar de página larga o pedido', async () => {
    const people = [ZE, ...crowd(42)];
    const panel = await askToBlock({}, (auth) => (auth.adminPlayers.mockImplementation(bankOf(people)), mute(auth)));
    await confirmBlock(panel);
    await panel.user.click(turnTo('Próxima'));
    await act(flush);
    await panel.user.click(turnTo('Anterior'));
    await act(flush);
    await panel.user.click(row(/^Zé Trinca/));
    expect(sheet()).not.toHaveTextContent('Sem resposta');
  });

  it('a conta foi excluída: ela sai da lista, com o aviso no alto, e a lista é buscada de novo', async () => {
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockRejectedValue(refusal('P0002')));
    const list = pending();
    panel.auth.adminPlayers.mockReturnValueOnce(list.promise);
    await confirmBlock(panel);
    expect(screen.getByRole('alert')).toHaveTextContent('Esta conta não existe mais.');
    expect(screen.queryByRole('button', { name: /^Zé Trinca/ })).toBeNull();
    expect(sheet()).toBeNull();
    expect(block(4)).toHaveFocus();
    await list.resolve(pageOf([NAMELESS]));
    expect(block(1)).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Esta conta não existe mais.');
    await panel.user.click(row(/^Sem apelido/));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('outra recusa: o texto geral, e a ficha fica, mesmo que a conta tenha mudado de página', async () => {
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockRejectedValue(refusal('22023')));
    panel.auth.adminPlayers.mockResolvedValueOnce(pageOf([NAMELESS]));
    await confirmBlock(panel);
    expect(panel.auth.adminPlayers).toHaveBeenCalledTimes(2);
    expect(within(sheet()!).getByText('O banco recusou o pedido. Nada mudou.')).toHaveFocus();
    expect(row(/^Zé Trinca/)).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('a lista que não chega depois de uma recusa: tentar de novo não fecha a ficha', async () => {
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockRejectedValue(refusal('22023')));
    panel.auth.adminPlayers.mockRejectedValueOnce(refusal(''));
    await confirmBlock(panel);
    expect(screen.getByRole('alert')).toHaveTextContent('Não deu para buscar os jogadores agora.');
    await panel.user.click(button('Tentar de novo'));
    await act(flush);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sheet()).not.toBeNull();
  });

  it('quem deixou de administrar perde a tela', async () => {
    const panel = await askToBlock({}, (auth) => auth.adminBlock.mockRejectedValue(refusal('42501')));
    await confirmBlock(panel);
    expect(panel.container.innerHTML).toBe(nowhere());
  });

  it('com o pedido no ar, as linhas, as páginas e a ficha esperam, e nada vai duas vezes', async () => {
    const answer = pending();
    const people = [ZE, ...crowd(42)];
    const panel = await askToBlock({}, (auth) => {
      auth.adminPlayers.mockImplementation(bankOf(people));
      auth.adminBlock.mockReturnValue(answer.promise);
    });
    await confirmBlock(panel);
    for (const each of [row(/^Zé Trinca/), row(/Pessoa 1 da Feira/), turnTo('Próxima'), button('Bloquear conta')]) expect(each).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Início' })).toBeVisible();
    await answer.resolve(BANNED);
    for (const each of [row(/^Zé Trinca/), row(/Pessoa 1 da Feira/), turnTo('Próxima'), button('Desbloquear conta')]) expect(each).toBeEnabled();
    expect(panel.auth.adminBlock).toHaveBeenCalledTimes(1);
  });

  it('a lista pedida antes da ação não desfaz o que ela mudou', async () => {
    const panel = await askToBlock({}, mute);
    await confirmBlock(panel);
    const old = pending();
    panel.auth.adminPlayers.mockReturnValueOnce(old.promise);
    await panel.user.click(row(/^Zé Trinca/));
    await panel.user.click(row(/^Zé Trinca/));
    await panel.user.click(button('Bloquear conta'));
    await confirmBlock(panel);
    await old.resolve(pageOf() satisfies PlayersPage);
    expect(row(/^Zé TrincaBloqueada/)).toBeInTheDocument();
    expect(sheet()).toHaveTextContent('Conta bloqueada.');
  });
});

it('a conta que mudou só some da lista se não está mais nela: a resposta não a põe de volta', async () => {
  const panel = await askToBlock({ changed: player({ id: 'outra', nickname: 'De outra página' }) });
  await confirmBlock(panel);
  expect(screen.queryByRole('button', { name: /De outra página/ })).toBeNull();
});
