// A janela de compra: cobra uma vez só, nunca por um preço que a pessoa não viu, e diz o que aconteceu em cada resposta do banco. Os textos são os do
// protótipo aprovado; o do item que saiu da loja, o que o autor aprovou em 31/12/2026.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import type { Progress } from '../../src/model/progress.ts';
import type { Wallet } from '../../src/model/wallet.ts';
import Collection from '../../src/ui/screens/Collection.tsx';
import { won } from '../achievements-fixtures.ts';
import { SHOP } from '../wallet-fixtures.ts';
import { flush, type AccountOptions } from './account-harness.tsx';
import { balance, button, foot, on, openShop, shopWallet } from './shop-harness.tsx';
import { seriousViolations } from './support.tsx';

const UNSURE = 'Não deu para saber se a compra entrou. Tente de novo: ela nunca é cobrada duas vezes.';
const CHANGED = 'O preço mudou. Nada foi cobrado: veja o novo e decida.';
const GONE = 'Este item saiu da loja. Nada foi cobrado.';

const answer = (result: string, wallet: Wallet | null, price: number | null = null, achievements: object[] = []) => ({ result, price, achievements, wallet });
const withEclipse = shopWallet({ coins: 987, items: { 'moldura-eclipse': 1 } });
const at = (id: string, price: number) => SHOP.map((offer) => (offer.id === id ? { id, price } : offer));

beforeEach(() => window.history.replaceState(null, '', '/loja'));
afterEach(() => void vi.useRealTimers());

const dialog = () => screen.getByRole('dialog');
const lines = () => [...dialog().querySelectorAll('.lj-conta > div')].map((line) => line.textContent);
const labels = () => within(dialog()).getAllByRole('button').map((each) => each.getAttribute('aria-label') ?? each.textContent);

async function openDialog(options: AccountOptions = {}, name: string | RegExp = 'Comprar a Moldura do Eclipse por 300 guizos') {
  const shop = await openShop(options);
  await shop.user.click(button(name));
  const press = async (label: string | RegExp) => {
    await shop.user.click(within(dialog()).getByRole('button', { name: label }));
    await act(flush);
  };
  return { ...shop, press };
}

/** Compra o Eclipse com o pedido preso nas mãos do teste. */
async function asking(options: AccountOptions = {}) {
  const shop = await openDialog(options);
  let settle: (value: unknown) => void = () => undefined;
  shop.auth.buy.mockReturnValueOnce(new Promise((resolve) => (settle = resolve)));
  await shop.press('Comprar por 300 guizos');
  return { ...shop, settle: (value: unknown) => act(async () => void (settle(value), await flush())) };
}

describe('antes de comprar', () => {
  it('a moldura: como fica no retrato, a frase, a conta e o aviso de que não tem volta', async () => {
    const { container, auth } = await openDialog();
    expect(screen.getByRole('dialog', { name: 'Moldura do Eclipse' })).toBeInTheDocument();
    expect(dialog().querySelector<HTMLElement>('.lj-palco .nivel-retrato')!.dataset.moldura).toBe('moldura-eclipse');
    expect(dialog().querySelector('.nivel-placa')).toHaveTextContent('11');
    expect(dialog()).toHaveTextContent('O sol e a lua brigam por você.');
    expect(lines()).toEqual(['Preço300 guizos', 'Você tem1.287 guizos', 'Fica com987 guizos']);
    expect(dialog()).toHaveTextContent('É sua para sempre. Compra não tem devolução.');
    expect(labels()).toEqual(['Comprar por 300 guizos', 'Voltar']);
    // Nem com o Enter preso no botão da lista se compra sem ler: o foco abre no nome.
    expect(within(dialog()).getByRole('heading', { name: 'Moldura do Eclipse' })).toHaveFocus();
    expect(auth.buy).not.toHaveBeenCalled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o título: na linha de quem é, com a moldura que a pessoa usa', async () => {
    await openDialog({ progress: on({ worn: { frame: 'moldura-casa', title: null } }) }, 'Comprar o título “Carta na Manga” por 150 guizos');
    expect(screen.getByRole('dialog', { name: 'Título “Carta na Manga”' })).toBeInTheDocument();
    const stage = dialog().querySelector<HTMLElement>('.lj-palco')!;
    expect(stage).toHaveTextContent('Carta na MangaCavaleiro, nível 11');
    expect(stage.querySelector<HTMLElement>('.nivel-retrato')!.dataset.moldura).toBe('moldura-casa');
    expect(dialog()).toHaveTextContent('É seu para sempre. Compra não tem devolução.');
  });

  it('sem guizos que cheguem, diz quanto falta e de onde eles vêm, sem botão de comprar', async () => {
    const { container } = await openDialog({ wallet: shopWallet({ coins: 240 }) }, 'Comprar a Moldura da Casa por 400 guizos');
    expect(lines()).toEqual(['Preço400 guizos', 'Você tem240 guizos', 'Faltam160 guizos']);
    expect(dialog()).toHaveTextContent('Uma vitória online dá uns 13 guizos. A Carta do dia, os níveis e as conquistas também dão.');
    expect(labels()).toEqual(['Voltar']);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('voltar e o Esc fecham, e o foco volta ao preço que a abriu', async () => {
    const { press, user } = await openDialog();
    await press('Voltar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Comprar a Moldura do Eclipse por 300 guizos')).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Comprar a Moldura do Eclipse por 300 guizos')).toHaveFocus();
  });
});

describe('comprando', () => {
  it('dois toques são um pedido, com os botões apagados', async () => {
    const { auth, container } = await openDialog();
    auth.buy.mockReturnValue(new Promise(() => undefined));
    const buy = within(dialog()).getByRole('button', { name: 'Comprar por 300 guizos' });
    fireEvent.click(buy);
    fireEvent.click(buy);
    await act(flush);
    expect(auth.buy.mock.calls).toEqual([['moldura-eclipse', 300]]);
    expect(within(dialog()).getAllByRole('button').map((each) => [each.textContent, (each as HTMLButtonElement).disabled])).toEqual([['Comprando…', true], ['Voltar', true]]);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('a janela não fecha: nem com o Esc, nem com o voltar do Android', async () => {
    const { user, settle } = await asking();
    await user.keyboard('{Escape}');
    expect(dialog()).toBeInTheDocument();
    // O navegador fecha o `<dialog>` por conta própria.
    act(() => document.querySelector('dialog')!.close());
    expect(dialog()).toBeInTheDocument();
    await settle(answer('YOURS', withEclipse));
    expect(screen.getByRole('dialog', { name: 'É sua!' })).toBeInTheDocument();
  });
});

describe('comprada', () => {
  it('diz que é dela, com o som dos guizos, e a loja atrás já sabe', async () => {
    const { played, settle, press, container } = await asking();
    expect(played).toEqual([]);
    await settle(answer('YOURS', withEclipse));
    expect(screen.getByRole('dialog', { name: 'É sua!' })).toBeInTheDocument();
    expect(within(dialog()).getByRole('status')).toHaveTextContent('A Moldura do Eclipse já está na sua coleção.');
    expect(within(dialog()).getByRole('status')).toHaveFocus();
    expect(labels()).toEqual(['Usar agora', 'Voltar à loja']);
    expect(played).toEqual(['guizos']);
    expect(balance()).toHaveTextContent('987 guizos');
    expect(await seriousViolations(container)).toEqual([]);
    await press('Voltar à loja');
    expect(foot('moldura-eclipse')).toHaveTextContent(/^É suaUsar$/);
    expect(button('Usar a Moldura do Eclipse')).toHaveFocus();
    expect(played).toEqual(['guizos']);
  });

  it('o título é "seu"', async () => {
    const wallet = shopWallet({ coins: 1_137, items: { 'titulo-carta-na-manga': 1 } });
    const { press } = await openDialog({ bought: answer('YOURS', wallet) }, 'Comprar o título “Carta na Manga” por 150 guizos');
    await press('Comprar por 150 guizos');
    expect(screen.getByRole('dialog', { name: 'É seu!' })).toHaveTextContent('O título “Carta na Manga” já está na sua coleção.');
  });

  it('a compra que dá a medalha do Colecionador a mostra, uma vez, com os guizos dela', async () => {
    const wallet = shopWallet({ coins: 1_002, items: { 'moldura-eclipse': 1 } });
    const { settle, press, user, container } = await asking();
    await settle(answer('YOURS', wallet, null, [won('colecionador', 15)]));
    const said = within(dialog()).getByRole('status');
    expect(said).toHaveTextContent('A Moldura do Eclipse já está na sua coleção.');
    expect(said.querySelectorAll('.cq-aviso')).toHaveLength(1);
    expect(said).toHaveTextContent('Colecionador+15 guizosNova medalha de bronze');
    expect(balance()).toHaveTextContent('1.002 guizos');
    expect(await seriousViolations(container)).toEqual([]);
    await press('Voltar à loja');
    // A compra seguinte não a repete.
    await user.click(button('Comprar o título “Cara de Pau” por 100 guizos'));
    expect(document.querySelector('.cq-aviso')).toBeNull();
  });

  it('"Usar agora" leva à coleção, já com ele em uso', async () => {
    const { press, auth, unmount, store, wrapper } = await openDialog({ bought: answer('YOURS', withEclipse) });
    await press('Comprar por 300 guizos');
    auth.wallet.mockResolvedValue(withEclipse);
    await press('Usar agora');
    expect(window.location.pathname).toBe('/colecao');
    unmount();
    // A resposta fica presa: a coleção mostra a troca sem esperar por ela.
    auth.wear.mockReturnValue(new Promise(() => undefined));
    render(<Collection store={store} />, { wrapper });
    await act(flush);
    expect(screen.getByRole('radio', { name: /^Eclipse/ })).toBeChecked();
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-eclipse']]);
  });

  it('o nível que a coleção pediu ao abrir, e que chega depois da troca, não a desfaz', async () => {
    const { press, auth, unmount, store, wrapper } = await openDialog({ bought: answer('YOURS', withEclipse) });
    await press('Comprar por 300 guizos');
    await press('Usar agora');
    unmount();
    auth.wallet.mockResolvedValue(withEclipse);
    let old: (value: Progress) => void = () => undefined;
    auth.progress.mockReturnValue(new Promise((resolve) => (old = resolve)));
    render(<Collection store={store} />, { wrapper });
    await act(flush);
    expect(auth.wear.mock.calls).toEqual([['frame', 'moldura-eclipse']]);
    // Lido no banco antes da troca.
    await act(async () => void (old(on()), await flush()));
    expect(screen.getByRole('radio', { name: /^Eclipse/ })).toBeChecked();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('quem mudou de ideia e usou outra na loja não a vê desfeita na coleção', async () => {
    const both = shopWallet({ coins: 787, items: { 'moldura-eclipse': 1, 'moldura-borboleta': 1 } });
    const first = await openDialog({ bought: answer('YOURS', both) });
    await first.press('Comprar por 300 guizos');
    await first.press('Usar agora');
    // Voltou à loja antes de a coleção abrir.
    await first.user.click(button('Usar a Moldura da Borboleta'));
    await act(flush);
    first.unmount();
    first.auth.wallet.mockResolvedValue(both);
    first.auth.progress.mockResolvedValue(on({ worn: { frame: 'moldura-borboleta', title: null } }));
    render(<Collection store={first.store} />, { wrapper: first.wrapper });
    await act(flush);
    expect(screen.getByRole('radio', { name: /^Borboleta/ })).toBeChecked();
    expect(first.auth.wear.mock.calls).toEqual([['frame', 'moldura-borboleta']]);
  });
});

describe('o que o banco recusou', () => {
  it('o preço mudou: mostra o velho riscado e o novo, e só compra com outro toque', async () => {
    const { settle, auth, press, played, container } = await asking();
    await settle(answer('PRICE', shopWallet({ shop: at('moldura-eclipse', 350) }), 350));
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(CHANGED);
    expect(within(dialog()).getByRole('alert')).toHaveFocus();
    expect(dialog().querySelector('s')).toHaveTextContent('antes 300');
    // Com o espaço: sem ele, quem ouve a tela ouviria "antes 300350".
    expect(lines()).toEqual(['Preçoantes 300 350 guizos', 'Você tem1.287 guizos', 'Fica com937 guizos']);
    expect(auth.buy).toHaveBeenCalledTimes(1);
    expect(played).toEqual([]);
    expect(await seriousViolations(container)).toEqual([]);
    auth.buy.mockResolvedValueOnce(answer('YOURS', shopWallet({ coins: 937, items: { 'moldura-eclipse': 1 } })));
    await press('Comprar por 350 guizos');
    expect(auth.buy.mock.calls).toEqual([['moldura-eclipse', 300], ['moldura-eclipse', 350]]);
    expect(screen.getByRole('dialog', { name: 'É sua!' })).toBeInTheDocument();
  });

  it('o preço mudou e deixou de caber no saldo: diz quanto falta', async () => {
    const { settle } = await asking({ wallet: shopWallet({ coins: 310 }) });
    await settle(answer('PRICE', shopWallet({ coins: 310, shop: at('moldura-eclipse', 350) }), 350));
    expect(lines()).toEqual(['Preçoantes 300 350 guizos', 'Você tem310 guizos', 'Faltam40 guizos']);
    expect(labels()).toEqual(['Voltar']);
  });

  it('os guizos foram gastos em outra aba: vira a de "Faltam", sem cobrar', async () => {
    const { settle, played } = await asking();
    await settle(answer('SHORT', shopWallet({ coins: 87 }), 300));
    expect(lines()).toEqual(['Preço300 guizos', 'Você tem87 guizos', 'Faltam213 guizos']);
    expect(labels()).toEqual(['Voltar']);
    expect(balance()).toHaveTextContent('87 guizos');
    expect(played).toEqual([]);
  });

  it('o item saiu da loja: só "Voltar", e ele some da lista', async () => {
    const { settle, press, played, container } = await asking();
    await settle(answer('GONE', shopWallet({ shop: SHOP.filter(({ id }) => id !== 'moldura-eclipse') })));
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(GONE);
    expect(dialog()).not.toHaveTextContent('para sempre');
    expect(lines()).toEqual([]);
    expect(labels()).toEqual(['Voltar']);
    expect(played).toEqual([]);
    expect(await seriousViolations(container)).toEqual([]);
    await press('Voltar');
    expect(foot('moldura-eclipse')).toBeNull();
    // Não há mais o botão que a abriu.
    expect(screen.getByRole('heading', { level: 1, name: 'Loja' })).toHaveFocus();
  });

  it('a loja fechou no meio: o aviso fica até a pessoa voltar, e então a Jornada', async () => {
    const { settle, press } = await asking();
    await settle(answer('GONE', shopWallet({ shop: null })));
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(GONE);
    expect(window.location.pathname).toBe('/loja');
    await press('Voltar');
    expect(window.location.pathname).toBe('/jornada');
  });

  it('os guizos foram desligados no meio: vai à Jornada', async () => {
    const { settle, auth } = await asking();
    auth.progress.mockResolvedValue(on({ coins: null, shop: false }));
    await settle(answer('GONE', null));
    await act(flush);
    expect(window.location.pathname).toBe('/jornada');
  });
});

describe('sem resposta', () => {
  it('diz que não sabe, e "Tentar de novo" repete o mesmo pedido', async () => {
    const { settle, auth, press, played, container } = await asking();
    await settle(null);
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(UNSURE);
    expect(within(dialog()).getByRole('button', { name: 'Tentar de novo' })).toHaveFocus();
    expect(played).toEqual([]);
    expect(await seriousViolations(container)).toEqual([]);
    auth.buy.mockResolvedValueOnce(answer('YOURS', withEclipse));
    await press('Tentar de novo');
    expect(auth.buy.mock.calls).toEqual([['moldura-eclipse', 300], ['moldura-eclipse', 300]]);
    expect(screen.getByRole('dialog', { name: 'É sua!' })).toBeInTheDocument();
  });

  it('o pedido que nunca volta não prende ninguém: passado o prazo, a janela diz que não sabe, e a resposta atrasada não desfaz nada', async () => {
    const { auth } = await openDialog();
    let late: (value: unknown) => void = () => undefined;
    auth.buy.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
    vi.useFakeTimers();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Comprar por 300 guizos' }));
    await act(() => vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS - 1));
    expect(within(dialog()).getByRole('button', { name: 'Voltar' })).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(UNSURE);
    expect(within(dialog()).getAllByRole('button').map((each) => (each as HTMLButtonElement).disabled)).toEqual([false, false]);
    await act(async () => void (late(answer('SHORT', shopWallet({ coins: 5 }), 300)), await vi.advanceTimersByTimeAsync(0)));
    expect(within(dialog()).getByRole('alert')).toHaveTextContent(UNSURE);
    expect(balance()).toHaveTextContent('1.287 guizos');
  });

  it('quem desiste volta a uma loja que perguntou de novo: a compra que entrou aparece', async () => {
    const { settle, auth, press } = await asking();
    await settle(null);
    auth.wallet.mockResolvedValue(withEclipse);
    await press('Voltar');
    expect(foot('moldura-eclipse')).toHaveTextContent(/^É suaUsar$/);
    expect(balance()).toHaveTextContent('987 guizos');
  });
});
