// O correio (`/correio`; painel, §4.1 e §7): as cartas, o presente que se pega uma vez, e a volta ao Início com o número certo.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { mailOf } from '../../src/app/mail.ts';
import type { Mail as MailModel } from '../../src/model/mail.ts';
import { savePrefs, DEFAULT_PREFS } from '../../src/model/storage.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import Mail from '../../src/ui/screens/Mail.tsx';
import { after, GIFT, letter, mailOfThree } from '../mail-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { cueLog } from './sound-harness.tsx';
import { memoryStore, seriousViolations } from './support.tsx';

beforeEach(() => void window.history.replaceState(null, '', '/correio'));

const PAID = after(mailOfThree(), 567, 'c3');

/** O movimento reduzido troca o saldo na hora. */
function calm() {
  const store = memoryStore();
  savePrefs(store, { ...DEFAULT_PREFS, reduceMotion: true });
  return store;
}

async function setup(options: AccountOptions = {}, { strict = false } = {}) {
  const fake = fakeAccount({ letters: mailOfThree(), taken: PAID, ...options });
  const { wrapper: Account } = fake;
  const { played, Sound } = cueLog();
  const screenNode = (
    <Sound>
      <Account>
        <MenuThemeProvider store={calm()}>
          <Mail />
        </MenuThemeProvider>
      </Account>
    </Sound>
  );
  const view = render(strict ? <StrictMode>{screenNode}</StrictMode> : screenNode);
  await act(flush);
  return { ...fake, ...view, played, user: userEvent.setup(), count: () => mailOf(fake.controller).getSnapshot().count };
}

const cards = () => screen.getAllByRole('listitem');
const take = () => screen.queryByRole('button', { name: 'Pegar' });
const balance = () => document.querySelector('.gz-saldo')?.textContent ?? null;
const pending = () => {
  let answer: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve) => (answer = resolve));
  return { promise, answer: (value: unknown) => act(async () => void (answer(value), await flush())) };
};

describe('o correio', () => {
  it('mostra as cartas da mais nova para a mais velha, com a data, o texto, o presente e a assinatura', async () => {
    const { container } = await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Correio' })).toHaveFocus();
    expect(screen.getByText('Recados e presentes do Jogo do Coringa.')).toBeVisible();
    expect(balance()).toBe('467 guizos');
    const [first, second, third] = cards();
    expect(first).toHaveTextContent(/Nova.*Desculpe a queda de ontem\. Fica um presente\..*100 guizos.*Ovo surpresa.*Pegar.*Jogo do Coringa$/);
    expect(first!.querySelector('.co-corpo')!.textContent).toBe(GIFT.body);
    expect(second).toHaveTextContent(/Nova.*Bem-vindo ao jogo!Jogo do Coringa$/);
    expect(third).toHaveTextContent(/Valeu por achar aquele erro\..*1 guizo.*Recebido.*Jogo do Coringa$/);
    expect(third).not.toHaveTextContent('Nova');
    expect(screen.getAllByRole('button', { name: 'Pegar' })).toHaveLength(1);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com a tela montada duas vezes, a segunda resposta já as traz lidas, e o "Nova" fica', async () => {
    const seen = after(mailOfThree(), 467);
    const fake = fakeAccount();
    fake.auth.letters.mockResolvedValueOnce(mailOfThree()).mockResolvedValue(seen);
    const { wrapper: Account } = fake;
    render(
      <StrictMode>
        <Account>
          <Mail />
        </Account>
      </StrictMode>,
    );
    await act(flush);
    expect(fake.auth.letters).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('Nova')).toHaveLength(2);
  });

  it('pegar: um pedido por vez, o saldo sobe, vem o carimbo com o foco, o prêmio é dito e o "Nova" fica', async () => {
    const other = letter({ id: 'c0', coins: 5 });
    const { auth, played, user } = await setup({ letters: mailOfThree({ letters: [...mailOfThree().letters, other] }) });
    const { promise, answer } = pending();
    auth.takeGift.mockReturnValueOnce(promise);
    const [first, second] = screen.getAllByRole('button', { name: 'Pegar' });
    await user.click(first!);
    expect(first).toBeDisabled();
    expect(second).toBeDisabled();
    await user.click(second!);
    expect(auth.takeGift).toHaveBeenCalledExactlyOnceWith('c3');
    expect(played).toEqual([]);
    await answer({ ...PAID, letters: [...PAID.letters, other] });
    expect(played).toEqual(['guizos']);
    expect(balance()).toBe('567 guizos');
    const stamp = within(cards()[0]!).getByText('Recebido');
    expect(stamp).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Você recebeu 100 guizos e um ovo.');
    expect(screen.getAllByText('Nova')).toHaveLength(2);
    expect(take()).toBeEnabled();
  });

  it('sem resposta ao pegar: avisa, nada muda, e a nova tentativa manda a mesma carta', async () => {
    const { auth, container, count, played, user } = await setup();
    auth.takeGift.mockRejectedValueOnce(new Error('sem rede'));
    await user.click(take()!);
    expect(played).toEqual([]);
    expect(within(cards()[0]!).getByRole('alert')).toHaveTextContent('Não deu para pegar agora. O presente continua seu.');
    expect([balance(), count()]).toEqual(['467 guizos', 1]);
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(take()!);
    expect(auth.takeGift.mock.calls).toEqual([['c3'], ['c3']]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(balance()).toBe('567 guizos');
  });

  it('a carta desfeita no meio some', async () => {
    const [, ...rest] = mailOfThree().letters;
    const { user } = await setup({ taken: { letters: rest, coins: 467 } });
    await user.click(take()!);
    expect(cards()).toHaveLength(2);
    expect(screen.queryByText(/Desculpe a queda/)).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('um item que a web não conhece é "Um presente", e se pega igual', async () => {
    const letters = [letter({ items: { chapeu: 1 } })];
    const { user } = await setup({ letters: { letters, coins: 0 }, taken: after({ letters, coins: 0 }, 0, 'c1') });
    expect(cards()[0]).toHaveTextContent('Um presente');
    await user.click(take()!);
    expect(screen.getByText('Recebido')).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Você recebeu um presente.');
  });

  it('com os guizos desligados, o presente espera, sem botão nem saldo', async () => {
    await setup({ letters: mailOfThree({ coins: null }) });
    expect(cards()[0]).toHaveTextContent('Os guizos estão desligados agora. O presente espera por você.');
    expect(cards()[2]).toHaveTextContent('Recebido');
    expect(take()).toBeNull();
    expect(balance()).toBeNull();
  });
});

describe('sem carta para mostrar', () => {
  it('vazio', async () => {
    const { container } = await setup({ letters: { letters: [], coins: 0 } });
    expect(screen.getByText('Nenhuma carta por aqui.')).toBeVisible();
    expect(balance()).toBe('0 guizos');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('buscando', async () => {
    await setup({ letters: new Promise(() => undefined) });
    expect(screen.getByRole('status')).toHaveTextContent('Buscando as suas cartas…');
    expect(screen.queryByText('Nenhuma carta por aqui.')).toBeNull();
  });

  it('sem resposta: tenta de novo quando a pessoa pede', async () => {
    const { auth, user } = await setup({ letters: null });
    expect(screen.getByRole('region', { name: 'Sem resposta' })).toHaveTextContent('Não deu para buscar as suas cartas agora. Nada se perdeu.');
    auth.letters.mockResolvedValue(mailOfThree());
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(cards()).toHaveLength(3);
  });

  it('o convidado vê o convite para entrar, e nada é pedido', async () => {
    const { load } = await setup({ signedIn: false });
    expect(screen.getByText('Entre com a sua conta para receber cartas e presentes.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
    expect(load).not.toHaveBeenCalled();
  });

  it('a conta bloqueada vê o aviso, com o treino, e sem carta', async () => {
    const { controller } = await setup({ blocked: true });
    expect(screen.getByRole('region', { name: 'Sua conta está bloqueada' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Treinar' })).toHaveAttribute('href', '/treinar');
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(mailOf(controller).getSnapshot().blocked).toBe(true);
  });

  it('bloqueada com o correio aberto: ao pegar, o aviso entra no lugar das cartas', async () => {
    const { auth, user } = await setup();
    auth.takeGift.mockRejectedValueOnce(Object.assign(new Error('bloqueada'), { code: 'BLOCK' }));
    await user.click(take()!);
    expect(screen.getByRole('region', { name: 'Sua conta está bloqueada' })).toBeVisible();
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});

describe('a volta ao Início, antes da resposta nova', () => {
  const lone = (extra: Parameters<typeof letter>[0]): MailModel => ({ letters: [letter({ read: false, ...extra })], coins: 0 });

  it('tudo lido e pego: sem número', async () => {
    const { count, user } = await setup();
    await user.click(take()!);
    expect(count()).toBe(0);
  });

  it('uma carta nova sem presente, só lida: sem número', async () => {
    const { count } = await setup({ letters: lone({}) });
    expect(count()).toBe(0);
  });

  it('o presente deixado lá conta', async () => {
    const { count } = await setup({ letters: lone({ coins: 10 }) });
    expect(count()).toBe(1);
  });

  it('quem sai antes de a resposta chegar também volta com o número certo', async () => {
    const { promise, answer } = pending();
    const { count, unmount } = await setup({ letters: promise });
    unmount();
    await answer(lone({}));
    expect(count()).toBe(0);
  });
});
