// A tela dos amigos (`/amigos`): os pedidos, a lista e quem pode achar a pessoa. Quem decide é o banco; quem foi recusado ou bloqueado não fica sabendo.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { friendNewsOf } from '../../src/app/friend-news.ts';
import type { FriendCalls } from '../../src/app/account.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { FriendList } from '../../src/model/friends.ts';
import { leaveNotice } from '../../src/ui/friends/friend-notice.ts';
import Friends from '../../src/ui/screens/Friends.tsx';
import { answered, APARECIDA, CAIO, crowd, DUDA, friendsOf, NINA, RAFA, ZECA } from '../friends-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { fakeApi, seriousViolations } from './support.tsx';

beforeEach(() => {
  window.history.replaceState(null, '', '/amigos');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T18:00:00Z') });
});
afterEach(() => void vi.useRealTimers());

const LOST = 'Não deu para guardar agora. Tente de novo.';
const forever = () => new Promise(() => undefined);
const lost = () => Promise.reject(new Error('sem rede'));

async function open(friends: AccountOptions['friends'] = {}, options: AccountOptions = {}) {
  const fake = fakeAccount({ progress: progressOfLevel9({ friends: true }), ...options, friends: { my_friends: friendsOf(), ...friends } });
  const claim = vi.fn((nickname: string) => Promise.resolve({ nickname }));
  const user = userEvent.setup();
  const view = render(<Friends api={{ ...fakeApi(), claim }} store={fake.store} />, { wrapper: fake.wrapper });
  await act(flush);
  const press = async (name: string) => {
    await user.click(screen.getByRole('button', { name }));
    await act(flush);
  };
  /** O que se mandou ao banco nesta função, na ordem. */
  const sent = (call: keyof FriendCalls) => fake.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
  return { ...fake, ...view, claim, user, press, sent, requests: () => friendNewsOf(fake.controller).getSnapshot().requests };
}

const panel = (name: string) => screen.queryByRole('region', { name });
const panels = () => screen.getAllByRole('region').map((each) => each.getAttribute('aria-label'));
const rows = (name: string) => within(panel(name)!).queryAllByRole('listitem');
/** As letras de cada linha, menos o retrato: quem, o nível e a nota. */
const lines = (name: string) => rows(name).map((row) => [...row.querySelectorAll('.am-nome > *')].map((each) => each.textContent!.replaceAll('\u00a0', ' ')));
const notice = () => document.querySelector<HTMLElement>('.am-recado');
const nobody: Partial<FriendList> = { friends: [], received: [], sent: [], barred: [] };

describe('a lista', () => {
  it('com pedidos: quem pediu e de onde, os amigos, quem ainda não respondeu e as chaves', async () => {
    const { container, requests } = await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Amigos' })).toHaveFocus();
    expect(screen.getByText('Jogue com quem você conhece')).toBeInTheDocument();
    expect(panels()).toEqual(['Pedidos de amizade', 'Seus amigos', 'Esperando resposta', 'Quem pode te achar']);
    expect(lines('Pedidos de amizade')).toEqual([
      ['Nina', 'Cavaleiro, nível 12', 'Pelo seu código, hoje'],
      ['Maria Aparecida Lima', 'Escudeiro, nível 9', 'Vocês jogaram ontem'],
    ]);
    expect(lines('Seus amigos').map(([name]) => name)).toEqual(['Caio', 'Duda']);
    expect(lines('Esperando resposta').map(([name, , note]) => [name, note])).toEqual([['Zeca', 'Enviado ontem']]);
    expect(within(panel('Seus amigos')!).getByText('2 de 100')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Adicionar amigo' })).toHaveAttribute('href', '/amigos/adicionar');
    expect(screen.getByRole('link', { name: 'Ver o seu perfil' })).toHaveAttribute('href', '/amigos/eu');
    expect(requests()).toBe(2);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('cada amigo tem "Desafiar"; quem ainda não é, não', async () => {
    await open();
    expect(screen.getAllByRole('button', { name: /^Desafiar/ }).map((each) => each.getAttribute('aria-label'))).toEqual(['Desafiar Caio', 'Desafiar Duda']);
  });

  it('o retrato é a inicial na moldura do amigo, e na insígnia de quem ainda não é; nunca a foto', async () => {
    const { container } = await open();
    const portrait = (name: string, row = 0) => rows(name)[row]!.querySelector<HTMLElement>('.nivel-retrato')!;
    expect(portrait('Seus amigos').dataset.moldura).toBe('moldura-casa');
    expect(portrait('Seus amigos').querySelector('.nivel-foto')).toHaveTextContent('C');
    expect(portrait('Pedidos de amizade').dataset).toMatchObject({ patente: 'cavaleiro' });
    expect(container.querySelector('.nivel-foto img')).toBeNull();
  });

  it('a linha do amigo leva ao perfil, pelo id da amizade', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('link', { name: /^Ver o perfil de Caio .+, nível\s\d+$/ }));
    expect(window.location.pathname).toBe(`/amigos/${CAIO.id}`);
  });

  it.each([
    ['CODE', '2026-12-30T12:00:00Z', 'Pelo seu código, ontem'],
    ['NICKNAME', '2026-12-26T12:00:00Z', 'Pelo seu apelido, há 5 dias'],
    ['INVITE', '2026-12-31T12:00:00Z', 'Vocês jogaram hoje'],
    ['QUEUE', '2026-12-29T12:00:00Z', 'Vocês jogaram há 2 dias'],
  ] as const)('o pedido por %s de %s diz "%s"', async (origin, at, note) => {
    await open({ my_friends: friendsOf({ received: [{ ...NINA, origin, at }] }) });
    expect(lines('Pedido de amizade')).toEqual([['Nina', 'Cavaleiro, nível 12', note]]);
  });

  it('sem pedido nenhum, os painéis deles não aparecem', async () => {
    await open({ my_friends: friendsOf({ received: [], sent: [] }) });
    expect(panels()).toEqual(['Seus amigos', 'Quem pode te achar']);
  });

  it('sem ninguém ainda, explica como começar', async () => {
    const { container } = await open({ my_friends: friendsOf(nobody) });
    expect(panel('Seus amigos')).toHaveTextContent('Ninguém por aqui ainda. Mande o seu código a quem você conhece: quem pedir aparece nesta tela, e você decide se aceita.');
    expect(screen.getByRole('link', { name: 'Adicionar amigo' })).toHaveAttribute('data-tom', 'gold');
    expect(panel('Seus amigos')).not.toHaveTextContent('0 de 100');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('até doze, todos à vista; do décimo terceiro em diante, dez e "Ver todos", que leva o foco ao seguinte', async () => {
    const { unmount } = await open({ my_friends: friendsOf({ friends: crowd(12) }) });
    expect(rows('Seus amigos')).toHaveLength(12);
    expect(screen.queryByRole('button', { name: 'Ver todos' })).toBeNull();
    unmount();
    const { press } = await open({ my_friends: friendsOf({ friends: crowd(13) }) });
    expect(rows('Seus amigos')).toHaveLength(10);
    expect(panel('Seus amigos')).toHaveTextContent('13 de 100');
    await press('Ver todos');
    expect(rows('Seus amigos')).toHaveLength(13);
    expect(screen.queryByRole('button', { name: 'Ver todos' })).toBeNull();
    expect(screen.getByRole('link', { name: /^Ver o perfil de Amigo 011 / })).toHaveFocus();
  });

  it('com a lista cheia, o aviso entra no lugar de "Adicionar amigo"', async () => {
    await open({ my_friends: friendsOf({ friends: crowd(100) }) });
    expect(panel('Seus amigos')).toHaveTextContent('Você já tem 100 amigos. Para adicionar outro, remova alguém.');
    expect(screen.queryByRole('link', { name: 'Adicionar amigo' })).toBeNull();
    expect(panel('Seus amigos')).not.toHaveTextContent('100 de 100');
  });

  it('com o XP desligado, ninguém tem nível nem patente à vista', async () => {
    await open({ my_friends: friendsOf({ friends: [{ ...CAIO, level: null }] }) });
    expect(lines('Seus amigos')).toEqual([['Caio']]);
    expect(rows('Seus amigos')[0]!.querySelector('.nivel-placa')).toBeNull();
  });
});

describe('antes da lista', () => {
  it('enquanto ela não chega', async () => {
    await open({ my_friends: forever });
    expect(screen.getByText('Buscando os seus amigos…')).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('sem resposta, dá para tentar de novo', async () => {
    let online = false;
    const { press } = await open({ my_friends: () => (online ? friendsOf() : lost()) });
    expect(panel('Sem resposta')).toHaveTextContent('Não deu para buscar os seus amigos agora. Ninguém saiu da lista.');
    online = true;
    await press('Tentar de novo');
    expect(lines('Seus amigos')).toHaveLength(2);
  });

  it('o convidado entra com a conta, e nada se pergunta ao banco', async () => {
    const { auth, container } = await open({}, { signedIn: false });
    expect(
      screen.getByText('Entre com a sua conta para ter amigos, ver o perfil deles e chamar para uma partida num toque. Sem conta, você segue chamando quem quiser pelo link da sala.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument();
    expect(auth.friends).not.toHaveBeenCalled();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('a conta bloqueada vê o aviso dela', async () => {
    await open({}, { blocked: true });
    expect(panels()).toEqual(['Sua conta está bloqueada']);
  });

  it('com os amigos desligados no banco, volta ao Início', async () => {
    await open({ my_friends: null });
    expect(window.location.pathname).toBe('/');
  });
});

describe('a conta sem apelido', () => {
  const nameless = friendsOf({ ...nobody, code: null, asked: false });

  it('escolhe um para ter amigos, e a lista vem em seguida', async () => {
    let claimed = false;
    const { claim, container, user, press } = await open({ my_friends: () => (claimed ? friendsOf() : nameless) }, { progress: progressOfLevel9({ friends: true, nickname: null }) });
    expect(screen.getByText('Escolha o seu apelido para ter amigos.')).toBeInTheDocument();
    expect(panels()).toEqual(['O seu apelido']);
    expect(await seriousViolations(container)).toEqual([]);
    claim.mockImplementation((nickname) => {
      claimed = true;
      return Promise.resolve({ nickname });
    });
    const field = screen.getByRole('textbox', { name: 'Seu apelido' });
    await user.clear(field);
    await user.type(field, 'Bia');
    await press('Escolher apelido');
    expect(claim).toHaveBeenCalledExactlyOnceWith('Bia');
    expect(panel('Seus amigos')).toBeInTheDocument();
  });

  it('a reserva sem resposta não passa por feita', async () => {
    const { claim, user, press } = await open({ my_friends: nameless }, { progress: progressOfLevel9({ friends: true, nickname: null }) });
    claim.mockRejectedValue(new Error('sem rede'));
    await user.clear(screen.getByRole('textbox', { name: 'Seu apelido' }));
    await user.type(screen.getByRole('textbox', { name: 'Seu apelido' }), 'Bia');
    await press('Escolher apelido');
    expect(screen.getByRole('alert')).toHaveTextContent(LOST);
    expect(panels()).toEqual(['O seu apelido']);
  });
});

describe('os pedidos', () => {
  it('aceitar põe a pessoa na lista, diz e leva o foco ao recado', async () => {
    const { press, sent, requests } = await open({ answer_friend: answered('FRIENDS', { friends: [CAIO, DUDA, { ...NINA, frame: null }], received: [APARECIDA] }) });
    await press('Aceitar Nina');
    expect(sent('answer_friend')).toEqual([{ request: NINA.id, accept: true }]);
    expect(notice()).toHaveTextContent('Você e Nina agora são amigos.');
    expect(notice()).toHaveFocus();
    expect(notice()!.closest('[role=status]')).not.toBeNull();
    expect(lines('Seus amigos').map(([name]) => name)).toEqual(['Caio', 'Duda', 'Nina']);
    expect(lines('Pedido de amizade')).toHaveLength(1);
    expect(requests()).toBe(1);
  });

  it('recusar é em silêncio, e o recado oferece bloquear', async () => {
    const { container, press, sent } = await open({
      answer_friend: answered('REFUSED', { received: [APARECIDA] }),
      bar_friend: answered('OK', { received: [APARECIDA], barred: [{ id: NINA.id, nickname: 'Nina', level: 12 }, RAFA] }),
    });
    await press('Recusar Nina');
    expect(sent('answer_friend')).toEqual([{ request: NINA.id, accept: false }]);
    expect(notice()).toHaveTextContent('Pedido recusado. Nina não recebe aviso.');
    expect(notice()).toHaveFocus();
    expect(await seriousViolations(container)).toEqual([]);

    await press('Bloquear Nina');
    const dialog = screen.getByRole('dialog', { name: 'Bloquear Nina?' });
    expect(dialog).toHaveAccessibleDescription('Nina não vai mais te achar, pedir amizade nem te convidar, e não fica sabendo. A Busca ainda pode juntar vocês numa partida.');
    await press('Cancelar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent('bar_friend')).toEqual([]);

    await press('Bloquear Nina');
    await press('Bloquear');
    expect(sent('bar_friend')).toEqual([{ id: NINA.id }]);
    expect(notice()).toHaveTextContent(/^Você bloqueou Nina\.$/);
    expect(notice()).toHaveFocus();
    expect(screen.getByText('2 pessoas bloqueadas')).toBeInTheDocument();
  });

  it.each([
    ['FULL', 'Você já tem 100 amigos. Para aceitar Nina, remova alguém antes.'],
    ['FULL_OTHER', 'Nina já tem 100 amigos. O pedido fica aqui: tente de novo outro dia.'],
  ])('aceitar com %s: o pedido fica, e o recado diz de quem é o limite', async (result, text) => {
    const { press } = await open({ answer_friend: answered(result) });
    await press('Aceitar Nina');
    expect(notice()).toHaveTextContent(text);
    expect(lines('Pedidos de amizade')).toHaveLength(2);
  });

  it('o pedido que sumiu enquanto a tela estava aberta', async () => {
    const { press } = await open({ answer_friend: answered('GONE', { received: [APARECIDA] }) });
    await press('Aceitar Nina');
    expect(notice()).toHaveTextContent('Este pedido não está mais aqui.');
    expect(lines('Pedido de amizade').map(([name]) => name)).toEqual(['Maria Aparecida Lima']);
  });

  it('sem resposta, a lista fica como estava, e repetir o aceite que já tinha valido dá certo', async () => {
    let online = false;
    const { press } = await open({ answer_friend: () => (online ? answered('FRIENDS', { received: [APARECIDA] }) : lost()) });
    await press('Aceitar Nina');
    expect(notice()).toHaveTextContent(LOST);
    expect(notice()).toHaveFocus();
    expect(lines('Pedidos de amizade')).toHaveLength(2);
    online = true;
    await press('Aceitar Nina');
    expect(notice()).toHaveTextContent('Você e Nina agora são amigos.');
  });

  it('dois toques fazem um pedido só, e os outros botões esperam', async () => {
    const { sent, user } = await open({ answer_friend: forever });
    const accept = screen.getByRole('button', { name: 'Aceitar Nina' });
    await user.dblClick(accept);
    await user.click(screen.getByRole('button', { name: 'Cancelar o pedido a Zeca' }));
    expect(sent('answer_friend')).toHaveLength(1);
    expect(sent('cancel_request')).toEqual([]);
    expect(accept).toBeDisabled();
  });

  it.each([
    ['OK', 'Pedido cancelado.'],
    ['FRIENDS', 'Você e Zeca agora são amigos.'],
    ['GONE', 'Este pedido não está mais aqui.'],
  ])('cancelar um pedido que saiu, com %s: "%s"', async (result, text) => {
    const { press, sent } = await open({ cancel_request: answered(result, { sent: [] }) });
    await press('Cancelar o pedido a Zeca');
    expect(sent('cancel_request')).toEqual([{ request: ZECA.id }]);
    expect(notice()).toHaveTextContent(text);
    expect(notice()).toHaveFocus();
    expect(panel('Esperando resposta')).toBeNull();
  });

  it('o recado de outra tela aparece com o foco, uma vez, e só para a mesma conta', async () => {
    leaveNotice('u1', { text: 'Você e Nina agora são amigos.' });
    const first = await open();
    expect(notice()).toHaveTextContent('Você e Nina agora são amigos.');
    expect(notice()).toHaveFocus();
    first.unmount();
    const second = await open();
    expect(notice()).toBeNull();
    second.unmount();
    leaveNotice('u2', { text: 'Você e Nina agora são amigos.' });
    await open();
    expect(notice()).toBeNull();
  });

  it('a conta que mudou no caminho não recebe a resposta da outra', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    const m = await open({ answer_friend: () => new Promise((resolve) => (arrive = resolve)) });
    await m.press('Aceitar Nina');
    m.auth.friends.mockReturnValue(Promise.resolve(friendsOf({ ...nobody, friends: [DUDA] })));
    await act(async () => {
      const detach = m.controller.attach(window);
      m.store.set(ACCOUNT_KEY, sessionOf('u2'));
      window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
      detach();
      await flush();
      arrive(answered('FRIENDS'));
      await flush();
    });
    expect(lines('Seus amigos').map(([name]) => name)).toEqual(['Duda']);
    expect(notice()).toBeNull();
    expect(m.requests()).toBe(0);
  });
});

describe('quem pode achar', () => {
  const byNickname = () => screen.getByRole('switch', { name: 'Achar pelo apelido' });
  const fromQueue = () => screen.getByRole('switch', { name: 'Pedidos de quem veio da Busca' });

  it('na primeira visita, pergunta: nada vai ao banco antes do "Pronto"', async () => {
    const first = friendsOf({ ...nobody, asked: false });
    const { container, press, sent, user } = await open({ my_friends: first, set_doors: answered('OK', { ...nobody, doors: { nickname: true, queue: false } }) });
    expect(panels()).toEqual(['Quem pode te achar?', 'Seus amigos']);
    expect(byNickname()).not.toBeChecked();
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(byNickname());
    expect(byNickname()).toBeChecked();
    expect(sent('set_doors')).toEqual([]);
    await press('Pronto');
    expect(sent('set_doors')).toEqual([{ nickname: true, queue: false }]);
    expect(panels()).toEqual(['Seus amigos', 'Quem pode te achar']);
    expect(byNickname()).toBeChecked();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('o "Pronto" sem resposta deixa a pergunta aberta, com as chaves como a pessoa pôs', async () => {
    const { press, user } = await open({ my_friends: friendsOf({ ...nobody, asked: false }), set_doors: lost });
    await user.click(fromQueue());
    await press('Pronto');
    expect(within(panel('Quem pode te achar?')!).getByRole('alert')).toHaveTextContent(LOST);
    expect(fromQueue()).toBeChecked();
    expect(screen.getByRole('button', { name: 'Pronto' })).toBeEnabled();
  });

  it('depois, cada troca vai na hora, uma por vez, com as duas chaves', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    const { sent, user } = await open({ set_doors: () => new Promise((resolve) => (arrive = resolve)) });
    await user.click(byNickname());
    expect(byNickname()).toBeChecked();
    await user.click(fromQueue());
    expect(fromQueue()).not.toBeChecked();
    expect(sent('set_doors')).toEqual([{ nickname: true, queue: false }]);
    arrive(answered('OK', { doors: { nickname: true, queue: false } }));
    await waitFor(() => expect(byNickname()).toBeEnabled());
    await act(flush);
    await user.click(fromQueue());
    expect(sent('set_doors').at(-1)).toEqual({ nickname: true, queue: true });
  });

  it('sem resposta, a chave volta, e o aviso fica ao lado dela', async () => {
    const { user } = await open({ set_doors: lost });
    await user.click(byNickname());
    await act(flush);
    expect(byNickname()).not.toBeChecked();
    expect(within(panel('Quem pode te achar')!).getByRole('alert')).toHaveTextContent(LOST);
    expect(notice()).toBeNull();
  });

  it('desbloquear', async () => {
    const { press, sent, user } = await open({ unbar: answered('OK', { barred: [] }) });
    await user.click(screen.getByText('1 pessoa bloqueada'));
    await press('Desbloquear Rafa');
    expect(sent('unbar')).toEqual([{ id: RAFA.id }]);
    expect(notice()).toHaveTextContent('Rafa pode te pedir amizade de novo.');
    expect(screen.queryByText(/bloqueada/)).toBeNull();
  });
});
