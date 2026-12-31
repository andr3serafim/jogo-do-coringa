// A coleção (`/colecao`; progressão, E5): o que a pessoa usa e como ela aparece, a troca que vale na hora e o que acontece quando ela não se guarda.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { Worn } from '../../src/model/progress.ts';
import { loadPrefs } from '../../src/model/storage.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { requestWear } from '../../src/ui/collection/wear-intent.ts';
import Collection from '../../src/ui/screens/Collection.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { SHOP, walletOf } from '../wallet-fixtures.ts';
import { fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

const NOT_KEPT = 'Não deu para guardar a troca agora. Você continua com a de antes.';
const FIVE = { ovo: 1, 'moldura-borboleta': 1, 'moldura-almanaque': 1, 'titulo-cara-de-pau': 1, 'titulo-carta-na-manga': 1, 'titulo-cem-risos': 1 };
const on = (extra: Parameters<typeof progressOfLevel9>[0] = {}) => progressOfLevel9({ level: 11, coins: 467, ...extra });
const using = (frame: string | null, title: string | null = null) => on({ worn: { frame, title } });

beforeEach(() => window.history.replaceState(null, '', '/colecao'));

async function setup(options: AccountOptions = {}) {
  const fake = fakeAccount({ data: { apelido: 'Bia' }, progress: on(), wallet: walletOf({ items: FIVE }), ...options });
  const { wrapper: Account } = fake;
  const view = render(
    <Account>
      <MenuThemeProvider store={fake.store}>
        <Collection store={fake.store} />
      </MenuThemeProvider>
    </Account>,
  );
  await act(flush);
  return { ...fake, ...view, user: userEvent.setup() };
}

const group = (name: 'Moldura' | 'Título') => screen.getByRole('radiogroup', { name });
const options = (name: 'Moldura' | 'Título') => [...group(name).querySelectorAll('label')].map((label) => [...label.querySelectorAll(':scope > b, :scope > .lj-titulo, :scope > span:last-child')].map((part) => part.textContent));
const pick = (name: RegExp) => screen.getByRole('radio', { name });
const chosen = () => screen.getAllByRole('radio', { checked: true }).slice(0, 2).map((radio) => radio.closest('label')!.dataset.item);
const stage = () => screen.getByRole('region', { name: 'Como você aparece na abertura' });
const stageFrame = () => stage().querySelector<HTMLElement>('.nivel-retrato')!.dataset;

/** As respostas de `wear` nas mãos do teste, na ordem em que os pedidos saíram. */
function held(auth: Awaited<ReturnType<typeof setup>>['auth']) {
  const answers: ((worn: Worn | null) => void)[] = [];
  auth.wear.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  return (i: number, worn: Worn | null) => act(async () => void (answers[i]!(worn), await flush()));
}

describe('a tela', () => {
  it('conta nova: só a insígnia e "Sem título", com o ovo de fora', async () => {
    const { container } = await setup({ wallet: walletOf() });
    expect(screen.getByRole('heading', { level: 1, name: 'Coleção' })).toHaveFocus();
    expect(screen.getByText('O que você usa')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jornada' })).toHaveAttribute('href', '/jornada');
    expect(options('Moldura')).toEqual([['Insígnia', 'Em uso']]);
    expect(options('Título')).toEqual([['Sem título', 'Em uso']]);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com cinco itens, só eles, com o lugar de onde vieram, e a em uso marcada', async () => {
    const { container } = await setup({ progress: using('moldura-borboleta', 'titulo-carta-na-manga') });
    expect(options('Moldura')).toEqual([['Insígnia', 'Da sua patente'], ['Borboleta', 'Em uso'], ['Almanaque', 'Da Carta do dia']]);
    expect(options('Título')).toEqual([
      ['Sem título', 'Só a patente'],
      ['Cara de Pau', 'Da loja'],
      ['Carta na Manga', 'Em uso'],
      ['Cem Risos', 'De conquista'],
    ]);
    expect(chosen()).toEqual(['moldura-borboleta', 'titulo-carta-na-manga']);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o palco diz como a pessoa aparece na abertura', async () => {
    await setup({ progress: using('moldura-borboleta', 'titulo-carta-na-manga') });
    expect(stage()).toHaveTextContent('Bia11Carta na MangaCavaleiro, nível 11Cordel · Coringa Bufão');
    expect(stageFrame().moldura).toBe('moldura-borboleta');
  });

  it('o apelido do palco é o que o banco confirmou, que é o que o oponente vê; sem ele, a cópia da conta', async () => {
    const { unmount } = await setup({ progress: on({ nickname: 'Beatriz' }) });
    expect(stage()).toHaveTextContent('Beatriz11');
    unmount();
    await setup({ progress: on({ nickname: null }) });
    expect(stage()).toHaveTextContent('Bia11');
  });

  it('o que a web não conhece fica fora, e em uso é como se não fosse nada', async () => {
    await setup({ progress: using('moldura-nova', 'titulo-novo'), wallet: walletOf({ items: { ...FIVE, 'moldura-nova': 1 } }) });
    expect(options('Moldura').map(([name]) => name)).toEqual(['Insígnia', 'Borboleta', 'Almanaque']);
    expect(chosen()).toEqual(['', '']);
    expect(stageFrame().patente).toBe('cavaleiro');
  });

  it('"Ir à loja" só com ela aberta', async () => {
    const { unmount } = await setup();
    expect(screen.queryByRole('link', { name: 'Ir à loja' })).toBeNull();
    unmount();
    await setup({ progress: on({ shop: true }), wallet: walletOf({ shop: SHOP }) });
    expect(screen.getByRole('link', { name: 'Ir à loja' })).toHaveAttribute('href', '/loja');
  });

  it('o deck e o Coringa são os de Opções, e valem a partir da próxima sala', async () => {
    const { user, store } = await setup();
    const panel = screen.getByRole('region', { name: 'Deck e Coringa' });
    expect(panel).toHaveTextContent('O que você trocar aqui vale a partir da próxima sala.');
    await user.click(within(panel).getByRole('radio', { name: 'Humano' }));
    await act(flush);
    expect(loadPrefs(store).look?.deck).toBe('humano');
    expect(stage()).toHaveTextContent('Humano · Coringa');
  });
});

describe('trocar', () => {
  it('muda na hora, pede uma vez, e o resto do jogo já sabe', async () => {
    const { user, auth, controller } = await setup();
    const answer = held(auth);
    await user.click(pick(/^Borboleta/));
    expect(chosen()[0]).toBe('moldura-borboleta');
    expect(stageFrame().moldura).toBe('moldura-borboleta');
    expect(options('Moldura')[1]).toEqual(['Borboleta', 'Em uso']);
    await answer(0, { frame: 'moldura-borboleta', title: null });
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
    expect(progressOf(controller).getSnapshot().progress?.worn).toEqual({ frame: 'moldura-borboleta', title: null });
    expect(auth.progress).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('tirar o título volta à patente sozinha', async () => {
    const { user, auth } = await setup({ progress: using(null, 'titulo-cem-risos') });
    await user.click(pick(/^Sem título/));
    await act(flush);
    expect(auth.wear.mock.calls).toEqual([['title', null]]);
    expect(stage().querySelector('.lj-titulo')).toBeNull();
  });

  it('com um pedido no ar, o toque seguinte espera, e só o último vale', async () => {
    const { user, auth } = await setup();
    const answer = held(auth);
    await user.click(pick(/^Borboleta/));
    await user.click(pick(/^Insígnia/));
    await user.click(pick(/^Almanaque/));
    await act(flush);
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
    await answer(0, { frame: 'moldura-borboleta', title: null });
    // A tela nunca volta à Borboleta.
    expect(chosen()[0]).toBe('moldura-almanaque');
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta'], ['frame', 'moldura-almanaque']]);
    await answer(1, { frame: 'moldura-almanaque', title: null });
    expect(chosen()[0]).toBe('moldura-almanaque');
    expect(auth.wear).toHaveBeenCalledTimes(2);
  });

  it('a moldura e o título andam cada um no seu: a resposta de um não desfaz o outro', async () => {
    const { user, auth, controller } = await setup();
    const answer = held(auth);
    await user.click(pick(/^Borboleta/));
    await user.click(pick(/^Cem Risos/));
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta'], ['title', 'titulo-cem-risos']]);
    await answer(1, { frame: 'moldura-borboleta', title: 'titulo-cem-risos' });
    // A do primeiro pedido foi escrita antes de o título entrar.
    await answer(0, { frame: 'moldura-borboleta', title: null });
    expect(chosen()).toEqual(['moldura-borboleta', 'titulo-cem-risos']);
    expect(progressOf(controller).getSnapshot().progress?.worn).toEqual({ frame: 'moldura-borboleta', title: 'titulo-cem-risos' });
  });

  it.each<[string, Worn | null]>([
    ['sem resposta', null],
    ['com uma resposta que não é a pedida', { frame: 'moldura-almanaque', title: null }],
  ])('%s, volta à de antes e diz; a troca seguinte cala o aviso', async (_, reply) => {
    const { user, auth, container } = await setup({ progress: using('moldura-almanaque') });
    const answer = held(auth);
    await user.click(pick(/^Borboleta/));
    await answer(0, reply);
    expect(chosen()[0]).toBe('moldura-almanaque');
    expect(stageFrame().moldura).toBe('moldura-almanaque');
    expect(screen.getByRole('alert')).toHaveTextContent(NOT_KEPT);
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(pick(/^Insígnia/));
    expect(screen.queryByRole('alert')).toBeNull();
    await answer(1, { frame: null, title: null });
    expect(chosen()[0]).toBe('');
  });

  it('o primeiro pedido falhou, mas o último deu certo: não há o que avisar', async () => {
    const { user, auth } = await setup();
    const answer = held(auth);
    await user.click(pick(/^Borboleta/));
    await user.click(pick(/^Almanaque/));
    await answer(0, null);
    await answer(1, { frame: 'moldura-almanaque', title: null });
    expect(chosen()[0]).toBe('moldura-almanaque');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('trocou a conta com um toque à espera: ele não vai para a outra', async () => {
    const m = await setup();
    const answer = held(m.auth);
    await m.user.click(pick(/^Borboleta/));
    await m.user.click(pick(/^Almanaque/));
    m.store.set(ACCOUNT_KEY, sessionOf('u2'));
    await act(async () => void (await m.controller.sync(), await flush()));
    await answer(0, { frame: 'moldura-borboleta', title: null });
    expect(m.auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
  });

  describe('quem vem da loja, do "Usar agora"', () => {
    const now = { owner: 'u1', slot: 'frame', item: 'moldura-borboleta' } as const;

    it('já a vê em uso, e o pedido sai uma vez só', async () => {
      requestWear(now);
      const { auth, unmount } = await setup();
      expect(chosen()[0]).toBe('moldura-borboleta');
      expect(stageFrame().moldura).toBe('moldura-borboleta');
      unmount();
      await setup();
      expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
      expect(chosen()[0]).toBe('');
    });

    it('se ela não se guardou, volta à de antes e diz', async () => {
      requestWear(now);
      await setup({ progress: using('moldura-almanaque'), wear: { frame: 'moldura-almanaque', title: null } });
      expect(chosen()[0]).toBe('moldura-almanaque');
      expect(screen.getByRole('alert')).toHaveTextContent(NOT_KEPT);
    });

    it('o que outra conta pediu não vale', async () => {
      requestWear({ ...now, owner: 'u2' });
      const { auth } = await setup();
      expect(chosen()[0]).toBe('');
      expect(auth.wear).not.toHaveBeenCalled();
    });
  });

  it('o teclado anda nas opções', async () => {
    const { user, auth } = await setup();
    act(() => pick(/^Insígnia/).focus());
    await user.keyboard('{ArrowRight}');
    await act(flush);
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
    expect(pick(/^Borboleta/)).toHaveFocus();
  });
});

describe('os estados', () => {
  it('enquanto a resposta não vem, diz que está abrindo', async () => {
    const fake = fakeAccount({ progress: on() });
    fake.auth.wallet.mockReturnValue(new Promise(() => undefined));
    render(<Collection store={fake.store} />, { wrapper: fake.wrapper });
    await act(flush);
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo a coleção…');
    expect(window.location.pathname).toBe('/colecao');
  });

  it.each<[string, AccountOptions]>([
    ['a mochila', { wallet: null }],
    ['o nível', { progress: null }],
  ])('sem %s, diz que nada se perdeu e pergunta de novo', async (_, options) => {
    const { auth, user, container } = await setup(options);
    expect(screen.getByRole('region', { name: 'Sem resposta' })).toHaveTextContent('Não deu para abrir a coleção agora. O que é seu está guardado.');
    expect(await seriousViolations(container)).toEqual([]);
    auth.progress.mockResolvedValue(on());
    auth.wallet.mockResolvedValue(walletOf({ items: FIVE }));
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(group('Moldura').querySelectorAll('label')).toHaveLength(3);
  });

  it('o convidado lê onde trocar o deck e pode entrar', async () => {
    const { load, container } = await setup({ signedIn: false });
    expect(container).toHaveTextContent('A coleção é de quem tem conta. Sem conta, você troca o deck e o Coringa em Opções.');
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('bloqueada, mostra o aviso da conta, e nada se troca', async () => {
    const { auth } = await setup({ blocked: true });
    expect(screen.getByRole('region', { name: 'Sua conta está bloqueada' })).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(auth.wallet).not.toHaveBeenCalled();
  });

  it.each<[string, AccountOptions]>([
    ['com os guizos desligados', { progress: on({ coins: null }) }],
    ['com o XP desligado', { progress: on({ on: false }) }],
  ])('%s, leva à Jornada, sem deixar rastro no histórico', async (_, options) => {
    const push = vi.spyOn(window.history, 'pushState');
    await setup(options);
    expect(window.location.pathname).toBe('/jornada');
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });

  it('trocar de conta não mostra a coleção da outra', async () => {
    const m = await setup({ progress: using('moldura-borboleta') });
    m.auth.progress.mockResolvedValue(on());
    m.auth.wallet.mockReturnValue(new Promise(() => undefined));
    await act(async () => {
      const detach = m.controller.attach(window);
      m.store.set(ACCOUNT_KEY, sessionOf('u2'));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
      await flush();
    });
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo a coleção…');
  });
});
