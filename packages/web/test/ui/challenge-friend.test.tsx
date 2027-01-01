// Desafiar um amigo em `/amigos` (progressão, §7): a janela, os convites que chegaram e os que a pessoa mandou. O vigia fica ligado, como no `App`.
import { HttpError } from '@coringa/protocol';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCalls } from '../../src/app/account.ts';
import { forgetAccept, forgetUntold, pendingAccept, requestRival, untoldOf } from '../../src/model/invite-intent.ts';
import type { News } from '../../src/model/invites.ts';
import { loadSeat, saveNickname, saveSeat } from '../../src/model/storage.ts';
import { InviteWatch } from '../../src/ui/InviteWatch.tsx';
import Friends from '../../src/ui/screens/Friends.tsx';
import { CAIO, fromDuda, friendsOf, inviteOf, newsOf, NINA, sentInvite, uuid } from '../friends-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { CODE, fakeApi, info, seat, seriousViolations } from './support.tsx';

beforeEach(() => {
  window.history.replaceState(null, '', '/amigos');
  forgetUntold();
  forgetAccept();
});

const LOST = 'Não deu para guardar agora. Tente de novo.';
const lost = () => Promise.reject(new Error('sem rede'));
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled();
    await flush();
  });

async function open(news: Partial<News> = {}, friends: AccountOptions['friends'] = {}, { seated = false, strict = false }: { seated?: boolean; strict?: boolean } = {}) {
  const fake = fakeAccount({
    progress: progressOfLevel9({ friends: true }),
    friends: {
      my_friends: friendsOf({ received: [], sent: [], barred: [] }),
      friend_news: newsOf(news),
      invite_friend: ({ room, hp }: FriendCalls['invite_friend']) => Promise.resolve({ result: 'SENT', news: newsOf({ mine: [sentInvite({ room, hp })] }) }),
      dismiss_invite: { result: 'OK', news: newsOf() },
      undo_invite: { result: 'OK', news: newsOf() },
      ...friends,
    },
  });
  const api = fakeApi();
  // Cada sala com quem chamou dentro.
  api.info.mockImplementation((code) => Promise.resolve(info({ code, nicknames: [[...(news.invites ?? [])].find(({ room }) => room === code)?.host ?? 'Duda'] })));
  saveNickname(fake.store, 'Bia');
  if (seated) saveSeat(fake.store, sentInvite().room, seat());
  const user = userEvent.setup();
  const view = render(
    <>
      <Friends api={api} store={fake.store} />
      <InviteWatch api={api} store={fake.store} covered={false} />
    </>,
    { wrapper: fake.wrapper, reactStrictMode: strict },
  );
  await settle();
  const press = async (name: string) => {
    await user.click(screen.getByRole('button', { name }));
    await settle();
  };
  const sent = (call: keyof FriendCalls) => fake.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
  return { ...fake, ...view, api, user, press, sent };
}

const panel = (name: string) => screen.queryByRole('region', { name });
const panels = () => screen.getAllByRole('region').map((each) => each.getAttribute('aria-label'));
const lines = (name: string) =>
  within(panel(name)!).getAllByRole('listitem').map((row) => [...row.querySelectorAll('.am-nome > *')].map((each) => each.textContent.replaceAll('\u00a0', ' ')));
const buttons = (name: string) => within(panel(name)!).getAllByRole('button').map((each) => each.textContent);
const notice = () => document.querySelector<HTMLElement>('.am-recado');

describe('a janela de desafiar', () => {
  it('a vida vem em 300, e o texto diz quando o amigo vê', async () => {
    const { container, press } = await open();
    await press('Desafiar Caio');
    const dialog = screen.getByRole('dialog', { name: 'Desafiar Caio' });
    expect(within(dialog).getByRole('radio', { name: /^300/ })).toBeChecked();
    expect(within(dialog).getAllByRole('button').map((each) => each.textContent)).toEqual(['Mandar o convite', 'Cancelar']);
    expect(dialog).toHaveTextContent('Caio vê o convite ao abrir o jogo. A sala espera por 24 horas.');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('manda o convite com a vida escolhida, e abre a sala', async () => {
    const { api, press, user, sent, store } = await open();
    await press('Desafiar Caio');
    await user.click(screen.getByRole('radio', { name: /^800/ }));
    await press('Mandar o convite');
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia', 800);
    expect(sent('invite_friend')).toEqual([{ friendship: CAIO.id, room: CODE, hp: 800 }]);
    expect(loadSeat(store, CODE)).toMatchObject({ owner: 'u1' });
    expect(window.location.pathname).toBe(`/s/${CODE}`);
    expect(untoldOf(CODE)).toBeNull();
  });

  it('cancelar não cria sala nenhuma', async () => {
    const { api, press } = await open();
    await press('Desafiar Caio');
    await press('Cancelar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('dois toques, uma sala; e, enquanto ela nasce, a janela não se fecha', async () => {
    const { api, press, user } = await open();
    let born: () => void = () => undefined;
    api.create.mockImplementation(() => new Promise((resolve) => (born = () => resolve({ code: CODE, token: 't', playerId: 'p1' }))));
    await press('Desafiar Caio');
    await user.dblClick(screen.getByRole('button', { name: 'Mandar o convite' }));
    await settle();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(api.create).toHaveBeenCalledTimes(1);
    born();
    await settle();
    expect(window.location.pathname).toBe(`/s/${CODE}`);
  });

  it.each<[string, Error, string]>([
    ['sem internet', new TypeError('fetch'), 'Sem conexão. Confira a internet e tente de novo.'],
    ['salas demais', new HttpError(429), 'Muitas tentativas; espere um minuto'],
    ['o servidor falhou', new HttpError(500), 'Não deu para criar a sala. Tente de novo.'],
  ])('a sala que não nasceu (%s) diz o erro de Jogar online, e nenhum convite sai', async (_why, error, text) => {
    const { api, press, sent } = await open();
    api.create.mockRejectedValueOnce(error);
    await press('Desafiar Caio');
    await press('Mandar o convite');
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(text);
    expect(sent('invite_friend')).toEqual([]);
    expect(window.location.pathname).toBe('/amigos');
    await press('Mandar o convite');
    expect(window.location.pathname).toBe(`/s/${CODE}`);
  });

  it('o aviso que falhou não desfaz a sala: ela abre, e é lá que se diz', async () => {
    const { press } = await open({}, { invite_friend: lost });
    await press('Desafiar Caio');
    await press('Mandar o convite');
    expect(window.location.pathname).toBe(`/s/${CODE}`);
    expect(untoldOf(CODE)).toBe('Caio');
  });

  it('a conta bloqueada no meio do caminho vê o aviso dela', async () => {
    const { api, press } = await open();
    api.create.mockRejectedValue(new HttpError(403, 'bloqueada', { code: 'ACCOUNT_BLOCKED' }));
    await press('Desafiar Caio');
    await press('Mandar o convite');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(panels()).toEqual(['Sua conta está bloqueada']);
  });
});

describe('"Desafiar de volta", da sala que já fechou', () => {
  it('abre a janela ao chegar, uma vez só, também no modo estrito', async () => {
    requestRival({ id: CAIO.id, nickname: 'Caio' });
    const { press, unmount } = await open({}, {}, { strict: true });
    expect(screen.getByRole('dialog', { name: 'Desafiar Caio' })).toBeInTheDocument();
    await press('Cancelar');
    unmount();
    await open();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('os convites que chegaram', () => {
  it('um painel com quem chama, a vida e a hora, antes dos pedidos', async () => {
    const { container } = await open({ requests: 1, invites: [inviteOf()] }, { my_friends: friendsOf({ received: [NINA], sent: [], barred: [] }) });
    expect(panels()).toEqual(['Convite para jogar', 'Pedido de amizade', 'Seus amigos', 'Quem pode te achar']);
    expect(lines('Convite para jogar')).toEqual([['Caio', 'Dama, nível 24', '300 de vida, agora há pouco']]);
    expect(buttons('Convite para jogar')).toEqual(['Aceitar', 'Agora não']);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('dois convites: o mais novo primeiro', async () => {
    await open({ invites: [inviteOf(), fromDuda()] });
    expect(lines('Convites para jogar').map(([name, , note]) => [name, note])).toEqual([
      ['Caio', '300 de vida, agora há pouco'],
      ['Duda', '500 de vida, há 6 min'],
    ]);
  });

  it('"Aceitar" confere a sala e vai a ela, já aceito', async () => {
    const { press } = await open({ invites: [inviteOf(), fromDuda()] });
    await press('Aceitar Duda');
    expect(window.location.pathname).toBe('/s/H7K2QP');
    expect(pendingAccept('H7K2QP')).toMatchObject({ standing: 'open', invite: { nickname: 'Duda' } });
  });

  it('"Aceitar" sem resposta diz no painel, e a pessoa fica onde está', async () => {
    const { api, press } = await open({ invites: [inviteOf()] });
    api.info.mockRejectedValue(new TypeError('fetch'));
    await press('Aceitar Caio');
    expect(within(panel('Convite para jogar')!).getByRole('alert')).toHaveTextContent(LOST);
    expect(window.location.pathname).toBe('/amigos');
  });

  it('"Agora não" o tira da lista na hora, e o foco volta ao título', async () => {
    const { press, sent } = await open({ invites: [inviteOf()] }, { dismiss_invite: () => new Promise(() => undefined) });
    await press('Agora não, Caio');
    expect(panel('Convite para jogar')).toBeNull();
    expect(sent('dismiss_invite')).toEqual([{ invite: inviteOf().id }]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});

describe('o convite que a pessoa mandou', () => {
  const TITLE = 'Convite que você mandou';

  it('com a sala aqui: a vida, a hora, abrir e desfazer', async () => {
    const { container, press } = await open({ mine: [sentInvite({ hp: 500 })] }, {}, { seated: true });
    expect(panels()[0]).toBe(TITLE);
    expect(lines(TITLE)).toEqual([['Caio', 'Dama, nível 24', '500 de vida, enviado há 2 h']]);
    expect(buttons(TITLE)).toEqual(['Abrir a sala', 'Desfazer']);
    expect(await seriousViolations(container)).toEqual([]);
    await press('Abrir a sala com Caio');
    expect(window.location.pathname).toBe(`/s/${sentInvite().room}`);
  });

  it('feito em outro aparelho: só dá para desfazer', async () => {
    const { press, sent } = await open({ mine: [sentInvite()] });
    expect(buttons(TITLE)).toEqual(['Desfazer']);
    await press('Desfazer o convite a Caio');
    expect(sent('undo_invite')).toEqual([{ invite: sentInvite().id }]);
    expect(notice()).toHaveTextContent('Convite desfeito.');
    expect(notice()).toHaveFocus();
    expect(panel(TITLE)).toBeNull();
  });

  it('desfazer com a sala aqui a fecha também', async () => {
    const { api, press, store } = await open({ mine: [sentInvite()] }, {}, { seated: true });
    await press('Desfazer o convite a Caio');
    act(() => api.connections[0]!.emitClosed(1000, true));
    await settle();
    expect(notice()).toHaveTextContent('Convite desfeito, e a sala, fechada.');
    expect(loadSeat(store, sentInvite().room)).toBeNull();
  });

  it('sem resposta, diz, e o convite segue na lista', async () => {
    const { press } = await open({ mine: [sentInvite()] }, { undo_invite: lost });
    await press('Desfazer o convite a Caio');
    expect(notice()).toHaveTextContent(LOST);
    expect(panel(TITLE)).not.toBeNull();
  });

  it('o aceito e o que a pessoa já viu não aparecem', async () => {
    await open({ mine: [sentInvite({ accepted: true }), sentInvite({ id: uuid(61), seen: true })] });
    expect(panel(TITLE)).toBeNull();
  });
});

it('remover ou bloquear um amigo pergunta de novo: o convite dele sai junto', async () => {
  const { sent, press } = await open({}, { my_friends: friendsOf({ sent: [] }), bar_friend: { result: 'OK', friends: friendsOf({ received: [] }) }, answer_friend: { result: 'REFUSED', friends: friendsOf({ received: [] }) } });
  const before = sent('friend_news').length;
  await press('Recusar Nina');
  await press('Bloquear Nina');
  expect(sent('friend_news')).toHaveLength(before);
  await press('Bloquear');
  expect(sent('friend_news')).toHaveLength(before + 1);
});
