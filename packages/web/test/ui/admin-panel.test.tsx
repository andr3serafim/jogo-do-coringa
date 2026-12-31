// O painel (`/painel`; painel, §3.1, §3.3 e §3.7): quem o vê, a lista e as páginas.
import { act, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { PlayersPage } from '../../src/model/admin.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import { bankOf, BOSS, crowd, pageOf, player, ZE } from '../admin-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { flush, sessionOf, type AccountOptions, type FakeAuth } from './account-harness.tsx';
import { block, nowhere, openPanel, pending, refusal, row, turnTo } from './admin-harness.tsx';
import { seriousViolations } from './support.tsx';

const LOST = 'Não deu para buscar os jogadores agora.';

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/painel');
});

/** Outra aba mudou a sessão: saiu (`null`) ou entrou com outra conta. */
const switchTo = (store: KeyValueStore, controller: AccountController, id: string | null) =>
  act(async () => {
    const detach = controller.attach(window);
    if (id === null) store.remove(ACCOUNT_KEY);
    else store.set(ACCOUNT_KEY, sessionOf(id));
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    detach();
    await flush();
  });

const rows = () => screen.getAllByRole('listitem');

describe('quem vê o painel', () => {
  it('o convidado encontra um endereço que não existe, e nada é perguntado', async () => {
    const { container, load } = await openPanel({ signedIn: false, players: pageOf() });
    expect(container.innerHTML).toBe(nowhere());
    expect(load).not.toHaveBeenCalled();
  });

  it.each<[string, AccountOptions]>([
    ['não administra', {}],
    ['administra, mas está com a conta bloqueada', { players: pageOf(), blocked: true }],
  ])('quem %s, também', async (_name, options) => {
    const { container, auth } = await openPanel(options);
    expect(auth.adminPlayers).toHaveBeenCalled();
    expect(container.innerHTML).toBe(nowhere());
  });

  it('antes da resposta, nada diz que há um painel', async () => {
    const answer = pending();
    const { container } = await openPanel({}, (auth) => auth.adminPlayers.mockReturnValue(answer.promise));
    expect(container).toHaveTextContent(/^Carregando…$/);
    await answer.resolve(pageOf());
    expect(screen.getByRole('heading', { level: 1, name: 'Painel' })).toHaveFocus();
    expect(screen.getByText('Só a sua conta abre esta tela.')).toBeVisible();
  });

  it('os retratos da lista são os das patentes, mesmo com uma moldura em uso por quem administra', async () => {
    await openPanel({ players: pageOf(), progress: progressOfLevel9({ worn: { frame: 'moldura-casa', title: null } }) });
    expect(document.querySelectorAll('.nivel-retrato[data-patente]').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-moldura]')).toBeNull();
  });

  it('sem resposta, diz que não deu, e tentar de novo mostra a lista', async () => {
    const { auth, user } = await openPanel({ players: pageOf() }, (port) => port.adminPlayers.mockRejectedValueOnce(refusal('')));
    expect(screen.getByRole('region', { name: 'Sem resposta' })).toHaveTextContent(LOST);
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(auth.adminPlayers.mock.calls).toEqual([[1], [1]]);
    expect(rows()).toHaveLength(4);
    expect(screen.queryByText(LOST)).toBeNull();
    expect(block(4)).toHaveFocus();
  });

  it('quem deixa de administrar com a tela aberta perde a lista na hora', async () => {
    const { container, auth, user } = await openPanel({}, (port) => port.adminPlayers.mockImplementation(bankOf(crowd(43))));
    auth.adminPlayers.mockRejectedValue(refusal('42501'));
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(container.innerHTML).toBe(nowhere());
  });

  it('quem sai da conta em outra aba, também', async () => {
    const { container, store, controller } = await openPanel({ players: pageOf() });
    await switchTo(store, controller, null);
    expect(container.innerHTML).toBe(nowhere());
  });

  it('a resposta pedida por uma conta não aparece para a outra', async () => {
    const answer = pending();
    const { container, store, controller } = await openPanel({}, (auth) => auth.adminPlayers.mockReturnValueOnce(answer.promise));
    await switchTo(store, controller, 'u2');
    await answer.resolve(pageOf());
    expect(container.innerHTML).toBe(nowhere());
  });
});

describe('a lista', () => {
  it('na ordem do banco, com o nível, o saldo e a última partida', async () => {
    const at = new Date();
    at.setHours(0, 5, 0, 0);
    const boss = { ...BOSS, lastPlayed: at.toISOString() };
    const { container } = await openPanel({ players: pageOf([boss, ...pageOf().players.slice(1)]) });
    expect(block(4)).toBeInTheDocument();
    const [first, second, third, fourth] = rows();
    expect(first).toHaveTextContent(/^D12Dona do BaralhoVocê · hoje, 0h05385 guizos$/);
    expect(second).toHaveTextContent(/^Z9Zé Trinca\S.*, \d+h\d\d210 guizos$/);
    expect(third).toHaveTextContent(/^R2Rei do BlefeBloqueada12 guizos$/);
    expect(fourth).toHaveTextContent(/^\?1Sem apelidoSem partida registrada0 guizos$/);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com os guizos desligados, ninguém tem saldo', async () => {
    await openPanel({ players: pageOf([{ ...ZE, coins: null }]) });
    expect(rows()[0]).not.toHaveTextContent('guizo');
  });

  it('um guizo só é "1 guizo", e a inicial não parte uma figurinha ao meio', async () => {
    await openPanel({ players: pageOf([player({ nickname: '🃏 Bufão', coins: 1 })]) });
    expect(rows()[0]).toHaveTextContent(/^🃏9.*1 guizo$/);
  });

  it('uma página só não tem o pé', async () => {
    await openPanel({ players: pageOf() });
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });
});

describe('as páginas', () => {
  const many = (auth: FakeAuth) => auth.adminPlayers.mockImplementation(bankOf(crowd(43)));

  it('de 20 em 20, com as pontas apagadas, e o foco vai ao alto da lista', async () => {
    const { auth, user } = await openPanel({}, many);
    const foot = within(screen.getByRole('navigation', { name: 'Páginas' }));
    expect(foot.getByRole('status')).toHaveTextContent('1 a 20 de 43');
    expect([turnTo('Anterior'), turnTo('Próxima')].map((button) => (button as HTMLButtonElement).disabled)).toEqual([true, false]);
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(foot.getByRole('status')).toHaveTextContent('21 a 40 de 43');
    expect(row(/Pessoa 21 da Feira/)).toBeInTheDocument();
    expect(block(43)).toHaveFocus();
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(foot.getByRole('status')).toHaveTextContent('41 a 43 de 43');
    expect(rows()).toHaveLength(3);
    expect([turnTo('Anterior'), turnTo('Próxima')].map((button) => (button as HTMLButtonElement).disabled)).toEqual([false, true]);
    expect(auth.adminPlayers.mock.calls).toEqual([[1], [2], [3]]);
  });

  it('de duas trocas seguidas, vale a última resposta', async () => {
    const { auth, user } = await openPanel({}, many);
    await user.click(turnTo('Próxima'));
    await act(flush);
    const [slow, quick] = [pending(), pending()];
    auth.adminPlayers.mockReturnValueOnce(slow.promise).mockReturnValueOnce(quick.promise);
    await user.click(turnTo('Próxima'));
    await user.click(turnTo('Anterior'));
    const bank = bankOf(crowd(43));
    await quick.resolve(await bank(1));
    await slow.resolve(await bank(3));
    expect(row(/Pessoa 1 da Feira/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pessoa 41 da Feira/ })).toBeNull();
  });

  it('a página que deixou de existir: vale a que o banco mandou', async () => {
    const { auth, user } = await openPanel({}, many);
    auth.adminPlayers.mockImplementation(bankOf(crowd(15)));
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(block(15)).toBeInTheDocument();
    expect(rows()).toHaveLength(15);
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });

  it('a que não chega: fica a de agora, com o aviso, e tentar de novo pede a mesma', async () => {
    const { auth, user } = await openPanel({}, many);
    auth.adminPlayers.mockRejectedValueOnce(refusal(''));
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(row(/Pessoa 1 da Feira/)).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(LOST);
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(auth.adminPlayers.mock.calls).toEqual([[1], [2], [2]]);
    expect(row(/Pessoa 21 da Feira/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(block(43)).toHaveFocus();
    await user.click(turnTo('Anterior'));
    await act(flush);
    expect(row(/Pessoa 1 da Feira/)).toBeInTheDocument();
  });

  it('enquanto a página vem, as linhas esperam', async () => {
    const { auth, user } = await openPanel({}, many);
    const answer = pending();
    auth.adminPlayers.mockReturnValueOnce(answer.promise);
    await user.click(turnTo('Próxima'));
    expect(row(/Pessoa 1 da Feira/)).toBeDisabled();
    await answer.resolve((await bankOf(crowd(43))(2)) as PlayersPage);
    expect(row(/Pessoa 21 da Feira/)).toBeEnabled();
  });
});

