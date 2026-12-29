// O painel (`/painel`; painel, §3.1, §3.3 e §3.7): quem o vê, a lista e as páginas.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { PlayersPage } from '../../src/model/admin.ts';
import type { KeyValueStore } from '../../src/model/storage.ts';
import AdminPanel from '../../src/ui/screens/AdminPanel.tsx';
import { NotFound } from '../../src/ui/screens/NotFound.tsx';
import { bankOf, BOSS, crowd, pageOf, player, ZE } from '../admin-fixtures.ts';
import { fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

const LOST = 'Não deu para buscar os jogadores agora.';

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/painel');
});

async function setup(options: AccountOptions = {}, prepare: (auth: ReturnType<typeof fakeAccount>['auth']) => void = () => undefined) {
  const fake = fakeAccount(options);
  prepare(fake.auth);
  const view = render(<AdminPanel />, { wrapper: fake.wrapper });
  await act(flush);
  return { ...fake, ...view, user: userEvent.setup() };
}

/** Uma resposta nas mãos do teste. */
const pending = () => {
  let resolve!: (value: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => ([resolve, reject] = [yes, no]));
  return { promise, resolve: (value: unknown) => act(async () => void (resolve(value), await flush())), reject: (error: unknown) => act(async () => void (reject(error), await flush())) };
};
const refusal = (code?: string) => Object.assign(new Error('não'), code === undefined ? {} : { code });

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

const nowhere = (): string => {
  const { container, unmount } = render(<NotFound />);
  const html = container.innerHTML;
  unmount();
  return html;
};
const rows = () => screen.getAllByRole('listitem');
const row = (name: RegExp | string) => screen.getByRole('button', { name });
const block = (total: number) => screen.getByRole('region', { name: `Jogadores (${total})` });
const turnTo = (name: 'Anterior' | 'Próxima') => screen.getByRole('button', { name });

describe('quem vê o painel', () => {
  it('o convidado encontra um endereço que não existe, e nada é perguntado', async () => {
    const { container, load } = await setup({ signedIn: false, players: pageOf() });
    expect(container.innerHTML).toBe(nowhere());
    expect(load).not.toHaveBeenCalled();
  });

  it.each<[string, AccountOptions]>([
    ['não administra', {}],
    ['administra, mas está com a conta bloqueada', { players: pageOf(), blocked: true }],
  ])('quem %s, também', async (_name, options) => {
    const { container, auth } = await setup(options);
    expect(auth.adminPlayers).toHaveBeenCalled();
    expect(container.innerHTML).toBe(nowhere());
  });

  it('antes da resposta, nada diz que há um painel', async () => {
    const answer = pending();
    const { container } = await setup({}, (auth) => auth.adminPlayers.mockReturnValue(answer.promise));
    expect(container).toHaveTextContent(/^Carregando…$/);
    await answer.resolve(pageOf());
    expect(screen.getByRole('heading', { level: 1, name: 'Painel' })).toHaveFocus();
    expect(screen.getByText('Só a sua conta abre esta tela.')).toBeVisible();
  });

  it('sem resposta, diz que não deu, e tentar de novo mostra a lista', async () => {
    const { auth, user } = await setup({ players: pageOf() }, (port) => port.adminPlayers.mockRejectedValueOnce(refusal('')));
    expect(screen.getByRole('region', { name: 'Sem resposta' })).toHaveTextContent(LOST);
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(auth.adminPlayers.mock.calls).toEqual([[1], [1]]);
    expect(rows()).toHaveLength(4);
    expect(screen.queryByText(LOST)).toBeNull();
    expect(block(4)).toHaveFocus();
  });

  it('quem deixa de administrar com a tela aberta perde a lista na hora', async () => {
    const { container, auth, user } = await setup({}, (port) => port.adminPlayers.mockImplementation(bankOf(crowd(43))));
    auth.adminPlayers.mockRejectedValue(refusal('42501'));
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(container.innerHTML).toBe(nowhere());
  });

  it('quem sai da conta em outra aba, também', async () => {
    const { container, store, controller } = await setup({ players: pageOf() });
    await switchTo(store, controller, null);
    expect(container.innerHTML).toBe(nowhere());
  });

  it('a resposta pedida por uma conta não aparece para a outra', async () => {
    const answer = pending();
    const { container, store, controller } = await setup({}, (auth) => auth.adminPlayers.mockReturnValueOnce(answer.promise));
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
    const { container } = await setup({ players: pageOf([boss, ...pageOf().players.slice(1)]) });
    expect(block(4)).toBeInTheDocument();
    const [first, second, third, fourth] = rows();
    expect(first).toHaveTextContent(/^D12Dona do BaralhoVocê · hoje, 0h05385 guizos$/);
    expect(second).toHaveTextContent(/^Z9Zé Trinca\S.*, \d+h\d\d210 guizos$/);
    expect(third).toHaveTextContent(/^R2Rei do BlefeBloqueada12 guizos$/);
    expect(fourth).toHaveTextContent(/^\?1Sem apelidoSem partida registrada0 guizos$/);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com os guizos desligados, ninguém tem saldo', async () => {
    await setup({ players: pageOf([{ ...ZE, coins: null }]) });
    expect(rows()[0]).not.toHaveTextContent('guizo');
  });

  it('um guizo só é "1 guizo", e a inicial não parte uma figurinha ao meio', async () => {
    await setup({ players: pageOf([player({ nickname: '🃏 Bufão', coins: 1 })]) });
    expect(rows()[0]).toHaveTextContent(/^🃏9.*1 guizo$/);
  });

  it('uma página só não tem o pé', async () => {
    await setup({ players: pageOf() });
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });
});

describe('as páginas', () => {
  const many = (auth: ReturnType<typeof fakeAccount>['auth']) => auth.adminPlayers.mockImplementation(bankOf(crowd(43)));

  it('de 20 em 20, com as pontas apagadas, e o foco vai ao alto da lista', async () => {
    const { auth, user } = await setup({}, many);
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
    const { auth, user } = await setup({}, many);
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
    const { auth, user } = await setup({}, many);
    auth.adminPlayers.mockImplementation(bankOf(crowd(15)));
    await user.click(turnTo('Próxima'));
    await act(flush);
    expect(block(15)).toBeInTheDocument();
    expect(rows()).toHaveLength(15);
    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });

  it('a que não chega: fica a de agora, com o aviso, e tentar de novo pede a mesma', async () => {
    const { auth, user } = await setup({}, many);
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
    const { auth, user } = await setup({}, many);
    const answer = pending();
    auth.adminPlayers.mockReturnValueOnce(answer.promise);
    await user.click(turnTo('Próxima'));
    expect(row(/Pessoa 1 da Feira/)).toBeDisabled();
    await answer.resolve((await bankOf(crowd(43))(2)) as PlayersPage);
    expect(row(/Pessoa 21 da Feira/)).toBeEnabled();
  });
});

