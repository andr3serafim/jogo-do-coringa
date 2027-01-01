// Adicionar um amigo (`/amigos/adicionar`) e o link de um código (`/amigo/<CÓDIGO>`): o código da pessoa, a busca e o pedido.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCalls } from '../../src/app/account.ts';
import { forgetNotice, pendingNotice } from '../../src/ui/friends/friend-notice.ts';
import AddFriend from '../../src/ui/screens/AddFriend.tsx';
import { answered, CAIO, crowd, friendsOf, NINA, uuid, ZECA } from '../friends-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { fakeApi, info, seriousViolations } from './support.tsx';

const LOST = 'Não deu para guardar agora. Tente de novo.';
const NOBODY = 'Ninguém apareceu. Confira as letras. Pelo apelido, só aparece quem deixou: se for o caso, peça o código.';
const LINK = `${window.location.origin}/amigo/K7QX2MPA`;
const lost = () => Promise.reject(new Error('sem rede'));
const person = { nickname: 'Zeca', level: 28 };
const found = (extra: object = {}) => ({ result: 'FOUND', id: null, person, ...extra });
const none = (result: string) => ({ result, id: null, person: null });
/** A lista sem nenhum laço com o Zeca. */
const strangers = friendsOf({ sent: [] });

beforeEach(() => {
  window.history.replaceState(null, '', '/amigos/adicionar');
  window.sessionStorage.clear();
  forgetNotice();
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
});

interface Setup extends AccountOptions {
  link?: string | null;
  strict?: boolean;
}

async function open(friends: AccountOptions['friends'] = {}, { link, strict = false, ...options }: Setup = {}) {
  const fake = fakeAccount({ progress: progressOfLevel9({ friends: true }), ...options, friends: { my_friends: strangers, ...friends } });
  const api = fakeApi();
  const user = userEvent.setup();
  const screenOf = <AddFriend api={api} store={fake.store} link={link} />;
  const view = render(strict ? <StrictMode>{screenOf}</StrictMode> : screenOf, { wrapper: fake.wrapper });
  await act(flush);
  const press = async (name: string) => {
    await user.click(screen.getByRole('button', { name }));
    await act(flush);
  };
  const find = async (text: string) => {
    await user.type(screen.getByRole('textbox', { name: 'Código ou apelido' }), text);
    await press('Procurar');
  };
  const sent = (call: keyof FriendCalls) => fake.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
  return { ...fake, ...view, api, user, press, find, sent };
}

const panel = (name: string) => screen.getByRole('region', { name });
const reply = () => document.querySelector<HTMLElement>('.am-resposta');
const askButton = () => screen.queryByRole('button', { name: 'Pedir amizade' });

describe('o seu código', () => {
  it('aparece de quatro em quatro, e o leitor de tela o ouve letra por letra', async () => {
    const { container } = await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Adicionar' })).toHaveFocus();
    expect(screen.getByText('Pelo código ou pelo apelido')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Amigos' })).toHaveAttribute('href', '/amigos');
    expect(within(panel('O seu código')).getByText('K7QX 2MPA')).toHaveClass('am-codigo');
    expect(screen.getByText('O seu código: K 7 Q X 2 M P A')).toBeInTheDocument();
    expect(panel('O seu código')).toHaveTextContent('Quem abrir o link, ou digitar o código, pode te pedir amizade.');
    expect(reply()).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com a folha de compartilhar do aparelho, manda a frase e o link', async () => {
    const share = vi.fn(() => Promise.resolve());
    const { press } = await open();
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    // O botão é decidido ao desenhar.
    await press('Copiar o link');
    await press('Mandar o código');
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: 'Jogo do Coringa', text: 'Quer jogar o Jogo do Coringa comigo? Me adicione:', url: LINK });
  });

  it('sem ela, copia o link', async () => {
    const { press } = await open();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    expect(screen.queryByRole('button', { name: 'Mandar o código' })).toBeNull();
    await press('Copiar o link');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(LINK);
    expect(panel('O seu código')).toHaveTextContent('Link copiado');
  });

  it('gerar outro pergunta antes; o novo entra no lugar, e o "Link copiado" do velho sai', async () => {
    const { press, sent } = await open({ new_friend_code: answered('OK', { code: 'T4WN8RCZ', sent: [] }) });
    await press('Copiar o link');
    await press('Gerar outro código');
    expect(screen.getByRole('dialog', { name: 'Gerar outro código?' })).toHaveAccessibleDescription(
      'O de agora para de valer, e os links que você já mandou também. Os seus amigos e os pedidos continuam.',
    );
    await press('Cancelar');
    expect(sent('new_friend_code')).toEqual([]);
    await press('Gerar outro código');
    await press('Gerar outro');
    expect(sent('new_friend_code')).toEqual([{}]);
    expect(screen.getByText('T4WN 8RCZ')).toBeInTheDocument();
    expect(panel('O seu código')).not.toHaveTextContent('Link copiado');
  });

  it('o código que não mudou por falta de resposta fica, e a tela diz', async () => {
    const { press } = await open({ new_friend_code: lost });
    await press('Gerar outro código');
    await press('Gerar outro');
    expect(within(panel('O seu código')).getByRole('alert')).toHaveTextContent(LOST);
    expect(screen.getByText('K7QX 2MPA')).toBeInTheDocument();
  });
});

describe('achar um amigo', () => {
  it('quem aparece mostra o apelido, o nível e a patente, na insígnia, e o pedido leva o texto procurado', async () => {
    const { container, find, press, sent } = await open({ find_friend: found(), ask_friend: answered('SENT', { sent: [ZECA] }) });
    await find('  ZÉCA ');
    expect(sent('find_friend')).toEqual([{ handle: '  ZÉCA ' }]);
    expect(within(reply()!).getByRole('listitem')).toHaveTextContent(/^Z28Zeca.*, nível\s28$/);
    expect(reply()!.querySelector<HTMLElement>('.nivel-retrato')!.dataset.moldura).toBeUndefined();
    expect(await seriousViolations(container)).toEqual([]);
    await press('Pedir amizade');
    expect(sent('ask_friend')).toEqual([{ handle: '  ZÉCA ' }]);
    const said = screen.getByText('Pedido enviado. Quando Zeca aceitar, vocês aparecem na lista um do outro.');
    expect(said.parentElement).toHaveFocus();
    expect(askButton()).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('mexer no campo apaga a resposta de antes, e a que ainda vinha não aparece', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    let late = false;
    const { find, user } = await open({ find_friend: () => (late ? new Promise((resolve) => (arrive = resolve)) : found()) });
    const field = screen.getByRole('textbox', { name: 'Código ou apelido' });
    await find('zeca');
    expect(askButton()).toBeInTheDocument();
    await user.type(field, 's');
    expect(reply()).toBeNull();
    late = true;
    await user.click(screen.getByRole('button', { name: 'Procurar' }));
    expect(reply()).toHaveTextContent('Procurando…');
    await user.type(field, '!');
    await act(async () => {
      arrive(found());
      await flush();
    });
    expect(reply()).toBeNull();
  });

  it('o campo vazio não gasta busca, e dois toques gastam uma', async () => {
    const { find, press, sent, user } = await open({ find_friend: () => new Promise(() => undefined) });
    await press('Procurar');
    await user.type(screen.getByRole('textbox', { name: 'Código ou apelido' }), '   ');
    await press('Procurar');
    expect(sent('find_friend')).toEqual([]);
    await find('zeca');
    await press('Procurar');
    expect(sent('find_friend')).toHaveLength(1);
  });

  it('ninguém: a mesma resposta para quem não existe, não deixou ou bloqueou', async () => {
    const { container, find, api } = await open({ find_friend: none('NOBODY') });
    await find('Rafa');
    expect(reply()).toHaveTextContent(NOBODY);
    // Quatro letras não são código de sala.
    expect(api.info).not.toHaveBeenCalled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('a própria pessoa', async () => {
    const { find } = await open({ find_friend: none('SELF') });
    await find('Bia');
    expect(reply()).toHaveTextContent('Este é você. Mande o código a um amigo e espere o pedido chegar.');
  });

  it('já é amigo: leva ao perfil', async () => {
    const { find } = await open({ find_friend: found({ result: 'FRIEND', id: CAIO.id, person: { nickname: 'Caio', level: 24 } }) });
    await find('Caio');
    expect(reply()).toHaveTextContent('Vocês já são amigos');
    expect(within(reply()!).getByRole('link', { name: 'Ver o perfil' })).toHaveAttribute('href', `/amigos/${CAIO.id}`);
    expect(reply()!.querySelector<HTMLElement>('.nivel-retrato')!.dataset.moldura).toBe('moldura-casa');
    expect(askButton()).toBeNull();
  });

  it('já pediu antes: diz que o pedido está enviado, sem puxar o foco', async () => {
    const { find } = await open({ find_friend: found({ result: 'SENT', id: ZECA.id }) });
    await find('zeca');
    expect(reply()).toHaveTextContent('Pedido enviado. Quando Zeca aceitar');
    expect(screen.getByRole('button', { name: 'Procurar' })).toHaveFocus();
  });

  it('já te pediu: aceitar leva à lista, com o recado', async () => {
    const { find, press, sent } = await open({
      find_friend: found({ result: 'RECEIVED', id: NINA.id, person: { nickname: 'Nina', level: 12 } }),
      answer_friend: answered('FRIENDS', { received: [] }),
    });
    await find('Nina');
    expect(reply()).toHaveTextContent('Já te pediu amizade');
    await press('Aceitar');
    expect(sent('answer_friend')).toEqual([{ request: NINA.id, accept: true }]);
    expect(window.location.pathname).toBe('/amigos');
    expect(pendingNotice('u1')).toEqual({ text: 'Você e Nina agora são amigos.' });
  });

  it('os dois pediram ao mesmo tempo: já são amigos', async () => {
    const { find, press } = await open({ find_friend: found(), ask_friend: answered('FRIENDS') });
    await find('zeca');
    await press('Pedir amizade');
    expect(window.location.pathname).toBe('/amigos');
    expect(pendingNotice('u1')).toEqual({ text: 'Você e Zeca agora são amigos.' });
  });

  it('com a lista cheia, diz antes de pedir', async () => {
    const { find } = await open({ my_friends: friendsOf({ friends: crowd(100), sent: [] }), find_friend: found() });
    await find('zeca');
    expect(reply()).toHaveTextContent('Você já tem 100 amigos. Para adicionar Zeca, remova alguém.');
    expect(askButton()).toBeNull();
  });

  it.each([
    ['DAY', 'Você já fez 20 pedidos hoje. Amanhã dá para pedir de novo.'],
    ['FULL', 'Você já tem 100 amigos. Para adicionar Zeca, remova alguém.'],
    ['FULL_OTHER', 'Zeca já tem 100 amigos. Tente de novo outro dia.'],
    ['WAIT', 'Você já procurou 100 vezes hoje. Amanhã dá para procurar de novo.'],
    ['NOBODY', NOBODY],
  ])('o pedido que o banco não aceitou, com %s: "%s"', async (result, text) => {
    const { find, press } = await open({ find_friend: found(), ask_friend: answered(result, { sent: [] }) });
    await find('zeca');
    await press('Pedir amizade');
    expect(reply()).toHaveTextContent(text);
    expect(document.activeElement).toHaveTextContent(text);
    expect(askButton()).toBeNull();
  });

  it('o limite de buscas do dia', async () => {
    const { find } = await open({ find_friend: none('WAIT') });
    await find('zeca');
    expect(reply()).toHaveTextContent('Você já procurou 100 vezes hoje. Amanhã dá para procurar de novo.');
  });

  it('sem resposta, a busca e o pedido dizem, e dá para repetir', async () => {
    let online = false;
    const { find, press, sent } = await open({ find_friend: () => (online ? found() : lost()), ask_friend: lost });
    await find('zeca');
    expect(reply()).toHaveTextContent('Não deu para procurar agora. Tente de novo.');
    online = true;
    await press('Procurar');
    await press('Pedir amizade');
    expect(reply()).toHaveTextContent(LOST);
    await press('Pedir amizade');
    expect(sent('ask_friend')).toHaveLength(2);
  });

  it('com os amigos desligados no meio do caminho, volta ao Início', async () => {
    let on = true;
    const { find } = await open({ my_friends: () => (on ? strangers : null), find_friend: null });
    on = false;
    await find('zeca');
    expect(window.location.pathname).toBe('/');
  });
});

describe('o código de uma sala', () => {
  it('aberta e com lugar: diz o que é, e leva a ela', async () => {
    const { api, find, container } = await open({ find_friend: none('NOBODY') });
    api.info.mockResolvedValue(info({ code: 'H7K2QP' }));
    await find('h7k2qp');
    expect(api.info).toHaveBeenCalledExactlyOnceWith('H7K2QP');
    expect(reply()).toHaveTextContent('Este código é de uma sala, não de um amigo.');
    expect(within(reply()!).getByRole('link', { name: 'Entrar na sala' })).toHaveAttribute('href', '/s/H7K2QP');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('primeiro as pessoas: um apelido com cara de código não pergunta da sala', async () => {
    const { api, find } = await open({ find_friend: found({ person: { nickname: 'Duda77', level: 3 } }) });
    await find('Duda77');
    expect(reply()).toHaveTextContent('Duda77');
    expect(api.info).not.toHaveBeenCalled();
  });

  it.each([
    ['cheia', () => Promise.resolve(info({ full: true }))],
    ['com a partida em curso', () => Promise.resolve(info({ status: 'PLAYING' }))],
    ['que não existe', () => Promise.reject(new Error('404'))],
  ])('%s: ninguém apareceu', async (_name, answer) => {
    const { api, find } = await open({ find_friend: none('NOBODY') });
    api.info.mockImplementation(answer);
    await find('H7K2QP');
    expect(reply()).toHaveTextContent(NOBODY);
  });
});

describe('o link de um código', () => {
  it('abre com a busca feita, uma vez só, também no modo estrito', async () => {
    const { sent } = await open({ find_friend: found() }, { link: '7HTR4WPN', strict: true });
    expect(screen.getByRole('textbox', { name: 'Código ou apelido' })).toHaveValue('7HTR 4WPN');
    expect(sent('find_friend')).toEqual([{ handle: '7HTR4WPN' }]);
    expect(askButton()).toBeInTheDocument();
  });

  it('o que não traz um código que se leia: ninguém apareceu, sem perguntar ao banco', async () => {
    const { sent } = await open({ find_friend: found() }, { link: null });
    expect(reply()).toHaveTextContent(NOBODY);
    expect(sent('find_friend')).toEqual([]);
  });

  it('sem conta, convida a entrar, e só o toque no botão guarda para onde voltar', async () => {
    const { auth, container, press } = await open({}, { signedIn: false, link: '7HTR4WPN' });
    expect(panel('Alguém quer jogar com você')).toHaveTextContent('Entre com a sua conta para pedir amizade.');
    expect(window.sessionStorage).toHaveLength(0);
    expect(await seriousViolations(container)).toEqual([]);
    await press('Entrar com Google');
    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(Object.values({ ...window.sessionStorage })).toEqual(['7HTR4WPN']);
  });

  it('sem conta e sem código que se leia, não pede que ninguém entre à toa', async () => {
    const { container } = await open({}, { signedIn: false, link: null });
    expect(container).toHaveTextContent(NOBODY);
    expect(screen.queryByRole('button', { name: 'Entrar com Google' })).toBeNull();
  });
});

it('sem conta, "Adicionar" diz o mesmo que "Amigos"', async () => {
  const { auth } = await open({}, { signedIn: false });
  expect(screen.getByText('Entre com a sua conta para ter amigos, ver o perfil deles e chamar para uma partida num toque. Sem conta, você segue chamando quem quiser pelo link da sala.')).toBeInTheDocument();
  expect(auth.friends).not.toHaveBeenCalled();
});

it('ainda não fala do que não existe: o convite para jogar', async () => {
  const { container, find } = await open({ find_friend: found({ id: uuid(9) }) });
  await find('zeca');
  expect(container).not.toHaveTextContent(/desafi|convi/i);
});
