// A loja (`/loja`): vende o que o banco diz, pelo preço que ele diz, e cada item mostra se é da pessoa, se está em uso ou quanto falta.
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { Worn } from '../../src/model/progress.ts';
import Shop from '../../src/ui/screens/Shop.tsx';
import { SHOP } from '../wallet-fixtures.ts';
import { fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { balance, button, foot, on, openShop, rows, shelf, shopWallet } from './shop-harness.tsx';
import { seriousViolations } from './support.tsx';

const ALL = Object.fromEntries(SHOP.map(({ id }) => [id, 1]));
const FOREVER = 'O que você compra é seu para sempre.';
const SOLD_OUT = 'Tudo o que está à venda já é seu.';

beforeEach(() => window.history.replaceState(null, '', '/loja'));

describe('a vitrine', () => {
  it('na primeira visita: o saldo, os seis itens na ordem do banco e o preço de cada um', async () => {
    const { container } = await openShop();
    expect(screen.getByRole('heading', { level: 1, name: 'Loja' })).toHaveFocus();
    expect(screen.getByText('Molduras e títulos, por guizos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jornada' })).toHaveAttribute('href', '/jornada');
    expect(balance()).toHaveTextContent('1.287 guizos');
    expect(rows('Molduras').map((row) => [row.querySelector('b')!.textContent, row.querySelector('.lj-frase')!.textContent])).toEqual([
      ['Moldura da Borboleta', 'Pousou em você e ficou.'],
      ['Moldura do Eclipse', 'O sol e a lua brigam por você.'],
      ['Moldura da Casa', 'A casa sempre ganha.'],
    ]);
    expect(rows('Títulos').map((row) => [row.querySelector('.lj-titulo')!.textContent, row.querySelector('.lj-frase')!.textContent])).toEqual([
      ['Cara de Pau', 'Blefa e nem pisca.'],
      ['Carta na Manga', 'Sempre tem mais uma.'],
      ['Lenda de Cordel', 'Já virou folheto na feira.'],
    ]);
    const prices = screen.getAllByRole('button').map((each) => [each.getAttribute('aria-label'), each.textContent, each.dataset.tom]);
    expect(prices).toEqual([
      ['Comprar a Moldura da Borboleta por 200 guizos', '200', 'gold'],
      ['Comprar a Moldura do Eclipse por 300 guizos', '300', 'gold'],
      ['Comprar a Moldura da Casa por 400 guizos', '400', 'gold'],
      ['Comprar o título “Cara de Pau” por 100 guizos', '100', 'gold'],
      ['Comprar o título “Carta na Manga” por 150 guizos', '150', 'gold'],
      ['Comprar o título “Lenda de Cordel” por 200 guizos', '200', 'gold'],
    ]);
    expect(rows('Molduras')[2]!.querySelector<HTMLElement>('.nivel-retrato')!.dataset.moldura).toBe('moldura-casa');
    expect(screen.getByText(FOREVER)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver a coleção' })).toHaveAttribute('href', '/colecao');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com algumas compradas: "É sua" e "É seu", com "Usar", e "Em uso" na que a pessoa usa', async () => {
    const { container } = await openShop({
      progress: on({ worn: { frame: 'moldura-borboleta', title: null } }),
      wallet: shopWallet({ items: { 'moldura-borboleta': 1, 'moldura-eclipse': 1, 'titulo-cara-de-pau': 1 } }),
    });
    expect(foot('moldura-borboleta')).toHaveTextContent(/^Em uso$/);
    expect(foot('moldura-eclipse')).toHaveTextContent(/^É suaUsar$/);
    expect(foot('titulo-cara-de-pau')).toHaveTextContent(/^É seuUsar$/);
    expect(button('Usar a Moldura do Eclipse')).toBeInTheDocument();
    expect(button('Usar o título “Cara de Pau”')).toBeInTheDocument();
    expect(foot('moldura-casa')).toHaveTextContent('400');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com pouco guizo, o que não cabe fica em papel e diz quanto falta', async () => {
    const { container } = await openShop({ wallet: shopWallet({ coins: 299 }) });
    expect(within(foot('moldura-borboleta')).getByRole('button').dataset.tom).toBe('gold');
    expect(foot('moldura-borboleta')).not.toHaveTextContent('Falta');
    expect(within(foot('moldura-casa')).getByRole('button').dataset.tom).toBe('paper');
    expect(foot('moldura-casa')).toHaveTextContent('Faltam 101');
    expect(foot('moldura-eclipse')).toHaveTextContent(/Falta 1$/);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com tudo comprado, diz isso', async () => {
    await openShop({ wallet: shopWallet({ coins: 37, items: ALL }) });
    expect(screen.getByText(SOLD_OUT)).toBeInTheDocument();
    expect(screen.queryByText(FOREVER)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Comprar/ })).toBeNull();
  });

  it('o item que a web não conhece não aparece, nem deixa dizer que tudo já é da pessoa', async () => {
    const shop = [{ id: 'moldura-serpente', price: 500 }, ...SHOP.filter(({ id }) => id.startsWith('moldura'))].reverse();
    await openShop({ wallet: shopWallet({ items: ALL, shop }) });
    expect(rows('Molduras').map((row) => row.querySelector('b')!.textContent)).toEqual(['Moldura da Casa', 'Moldura do Eclipse', 'Moldura da Borboleta']);
    // Nada daquele tipo à venda: o painel dele não aparece vazio.
    expect(screen.queryByRole('region', { name: 'Títulos' })).toBeNull();
    expect(screen.getByText(FOREVER)).toBeInTheDocument();
  });
});

describe('usar', () => {
  const mine = { wallet: shopWallet({ items: ALL }), progress: on({ worn: { frame: 'moldura-borboleta', title: null } }) };

  it('equipa na hora, sem janela, e o resto do jogo já sabe', async () => {
    const { user, auth, controller } = await openShop(mine);
    let answer: (worn: Worn) => void = () => undefined;
    auth.wear.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await user.click(button('Usar a Moldura da Casa'));
    expect(foot('moldura-casa')).toHaveTextContent(/^Em uso$/);
    expect(foot('moldura-borboleta')).toHaveTextContent(/^É suaUsar$/);
    expect(screen.queryByRole('dialog')).toBeNull();
    // O botão saiu: quem está no teclado segue no mesmo lugar.
    expect(foot('moldura-casa')).toContainElement(document.activeElement as HTMLElement);
    await act(async () => void (answer({ frame: 'moldura-casa', title: null }), await flush()));
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-casa']]);
    expect(progressOf(controller).getSnapshot().progress?.worn.frame).toBe('moldura-casa');
  });

  it('sem resposta, volta à de antes e diz', async () => {
    const { user, auth, container } = await openShop(mine);
    auth.wear.mockRejectedValueOnce(new Error('sem rede'));
    await user.click(button('Usar o título “Lenda de Cordel”'));
    await act(flush);
    expect(screen.getByRole('alert')).toHaveTextContent('Não deu para guardar a troca agora. Você continua com a de antes.');
    expect(button('Usar o título “Lenda de Cordel”')).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('os estados', () => {
  it('enquanto a resposta não vem, diz que está abrindo', async () => {
    const fake = fakeAccount({ progress: on() });
    fake.auth.wallet.mockReturnValue(new Promise(() => undefined));
    render(<Shop store={fake.store} />, { wrapper: fake.wrapper });
    await act(flush);
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo a loja…');
    expect(balance()).toBeNull();
    expect(window.location.pathname).toBe('/loja');
  });

  it.each<[string, AccountOptions]>([
    ['a carteira', { wallet: null }],
    ['o nível', { progress: null }],
  ])('sem %s, diz que os guizos estão guardados e pergunta de novo', async (_, options) => {
    const { auth, user, container } = await openShop(options);
    expect(screen.getByRole('region', { name: 'Sem resposta' })).toHaveTextContent('Não deu para abrir a loja agora. Os seus guizos estão guardados.');
    expect(await seriousViolations(container)).toEqual([]);
    auth.progress.mockResolvedValue(on());
    auth.wallet.mockResolvedValue(shopWallet());
    await user.click(button('Tentar de novo'));
    await act(flush);
    expect(shelf('Molduras')).toBeInTheDocument();
  });

  it('o convidado lê por que ela pede conta, e pode entrar', async () => {
    const { load, container } = await openShop({ signedIn: false });
    expect(container).toHaveTextContent('A loja é de quem tem conta: é nela que ficam os guizos e o que você compra. Sem conta, todos os decks e Coringas de hoje continuam seus.');
    expect(button('Entrar com Google')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('region', { name: 'Molduras' })).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('bloqueada, mostra o aviso da conta, e nada se vende', async () => {
    const { auth } = await openShop({ blocked: true });
    expect(screen.getByRole('region', { name: 'Sua conta está bloqueada' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Molduras' })).toBeNull();
    expect(auth.wallet).not.toHaveBeenCalled();
  });

  it.each<[string, AccountOptions]>([
    ['com a loja desligada', { progress: on({ shop: false }), wallet: shopWallet({ shop: null }) }],
    ['com os guizos desligados', { progress: on({ coins: null }) }],
    ['com o XP desligado', { progress: on({ on: false }) }],
  ])('%s, leva à Jornada, sem deixar rastro no histórico', async (_, options) => {
    const push = vi.spyOn(window.history, 'pushState');
    await openShop(options);
    expect(window.location.pathname).toBe('/jornada');
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });

  it('trocar de conta não mostra o saldo da outra', async () => {
    const m = await openShop();
    m.auth.progress.mockResolvedValue(on());
    m.auth.wallet.mockReturnValue(new Promise(() => undefined));
    await act(async () => {
      const detach = m.controller.attach(window);
      m.store.set(ACCOUNT_KEY, sessionOf('u2'));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
      await flush();
    });
    expect(balance()).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo a loja…');
  });
});
