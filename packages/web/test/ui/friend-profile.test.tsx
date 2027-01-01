// O perfil de um amigo (`/amigos/<amizade>`) e o próprio, como os amigos o veem (`/amigos/eu`).
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCalls } from '../../src/app/account.ts';
import { navigate } from '../../src/app/router.ts';
import { forgetNotice, pendingNotice } from '../../src/ui/friends/friend-notice.ts';
import { saveNickname } from '../../src/model/storage.ts';
import FriendProfile from '../../src/ui/screens/FriendProfile.tsx';
import { answered, CAIO, newsOf, profileAnswer } from '../friends-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { CODE, fakeApi, seriousViolations } from './support.tsx';

const LOST = 'Não deu para guardar agora. Tente de novo.';
const lost = () => Promise.reject(new Error('sem rede'));

beforeEach(() => {
  forgetNotice();
  window.history.replaceState(null, '', `/amigos/${CAIO.id}`);
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T18:00:00Z') });
});
afterEach(() => void vi.useRealTimers());

async function open(friends: AccountOptions['friends'] = {}, { id = CAIO.id, ...options }: AccountOptions & { id?: string | null } = {}) {
  const fake = fakeAccount({ progress: progressOfLevel9({ friends: true }), ...options, friends: { friend_profile: profileAnswer(), ...friends } });
  saveNickname(fake.store, 'Bia');
  const api = fakeApi();
  const user = userEvent.setup();
  const view = render(<FriendProfile id={id} api={api} store={fake.store} />, { wrapper: fake.wrapper });
  await act(flush);
  const press = async (name: string, within_: HTMLElement = document.body) => {
    await user.click(within(within_).getByRole('button', { name }));
    await act(flush);
  };
  const sent = (call: keyof FriendCalls) => fake.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
  return { ...fake, ...view, api, user, press, sent };
}

const panel = (name: string) => screen.getByRole('region', { name });
const dialog = (name: string) => screen.getByRole('dialog', { name });
const used = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').filter((each) => each.textContent.includes('Em uso')).map((each) => each.textContent);

describe('o perfil de um amigo', () => {
  it('como ele aparece na abertura, as vitórias, as conquistas, os decks e a coleção', async () => {
    const { container, sent } = await open();
    expect(sent('friend_profile')).toEqual([{ friendship: CAIO.id }]);
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil de Caio' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Amigos' })).toHaveAttribute('href', '/amigos');
    const stage = panel('Como aparece na abertura');
    expect(stage).toHaveTextContent('Caio');
    expect(stage).toHaveTextContent('Lenda de Cordel');
    expect(stage).toHaveTextContent('Dama, nível 24');
    expect(stage).toHaveTextContent('Egípcio · Coringa Egípcio');
    expect(stage.querySelector<HTMLElement>('.nivel-retrato')!.dataset.moldura).toBe('moldura-casa');
    expect(panel('Vitórias')).toHaveTextContent('128 vitórias online');
    expect(within(panel('Decks e Coringas')).getAllByRole('listitem')).toHaveLength(10);
    expect(used('Decks')).toEqual(['EgípcioEm uso']);
    expect(used('Coringas')).toEqual(['EgípcioEm uso']);
    expect(within(panel('Coleção')).getAllByRole('listitem').map((each) => each.textContent)).toEqual(['DamaInsígnia', 'Eclipse', 'CasaEm uso', 'Lenda de CordelEm uso']);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('só mostra desenhos do jogo: nenhuma foto, nem o que o banco não manda', async () => {
    const { container } = await open({ friend_profile: profileAnswer({ avatar_url: 'https://exemplo.test/foto.png', losses: 40 }) });
    for (const image of container.querySelectorAll('img')) expect(image.src).not.toMatch(/exemplo\.test/);
    expect(container).not.toHaveTextContent(/derrota|guizo|@/i);
  });

  it('"Desafiar" vem logo abaixo do palco, e abre a janela dele', async () => {
    const { api, press, sent } = await open({ invite_friend: { result: 'SENT', news: newsOf() } });
    const button = screen.getByRole('button', { name: 'Desafiar' });
    expect(button).toHaveAttribute('data-tom', 'gold');
    expect(panel('Como aparece na abertura').nextElementSibling).toBe(button);
    await press('Desafiar');
    await press('Mandar o convite', dialog('Desafiar Caio'));
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Bia', 300);
    expect(sent('invite_friend')).toEqual([{ friendship: CAIO.id, room: CODE, hp: 300 }]);
    expect(window.location.pathname).toBe(`/s/${CODE}`);
  });

  it('no próprio perfil não há a quem desafiar', async () => {
    await open({}, { id: null });
    expect(screen.queryByRole('button', { name: 'Desafiar' })).toBeNull();
  });

  it.each([
    [0, '0 vitórias online'],
    [1, '1 vitória online'],
    [1204, '1.204 vitórias online'],
  ])('com %i, "%s"', async (wins, text) => {
    await open({ friend_profile: profileAnswer({ wins }) });
    expect(panel('Vitórias').textContent).toBe(text);
  });

  it('o deck que a web não conhece é o Cordel, e a moldura que ela não conhece, a insígnia', async () => {
    await open({ friend_profile: profileAnswer({ look: { deck: 'cosmico', race: 'alien' }, worn: { frame: 'moldura-nova', title: 'titulo-novo' }, items: ['moldura-nova'] }) });
    expect(used('Decks')).toEqual(['CordelEm uso']);
    expect(used('Coringas')).toEqual(['BufãoEm uso']);
    expect(panel('Coleção')).toHaveTextContent('DamaEm usoNenhuma moldura nem título ainda.');
  });

  it('sem o nível, que o banco pode desligar, a tela não inventa um', async () => {
    const { container } = await open({ friend_profile: profileAnswer({ level: null }) });
    expect(panel('Como aparece na abertura')).toHaveTextContent('Caio');
    expect(container).not.toHaveTextContent(/nível|Aprendiz/);
  });
});

describe('as conquistas do amigo', () => {
  it('as três últimas, com a cor mais alta, e o placar que o banco conta', async () => {
    await open();
    const latest = panel('Conquistas').querySelector('.cq-ultimas')!;
    expect([...latest.children].map((each) => each.textContent)).toEqual(['Riso soltoMedalha de prataOntem', 'Primeiro risoMedalha de bronze28/12', 'EstreiaMedalha de bronze27/12']);
    expect(panel('Conquistas')).toHaveTextContent('4 de 8');
  });

  it('"Ver todas" abre os grupos: as por ganhar em cinza, e a secreta que você não ganhou, "???"', async () => {
    const { container, press } = await open();
    await press('Ver todas');
    const button = screen.getByRole('button', { name: 'Só as últimas' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const group = (name: string) => within(panel(name)).getAllByRole('listitem').map((each) => each.textContent);
    expect(group('Primeiros passos')).toEqual(['EstreiaMedalha de bronze', 'Primeiro risoMedalha de bronze']);
    expect(group('Carreira')).toEqual(['Riso soltoMedalha de prata', 'Embalopor ganhar']);
    // A que você já ganhou tem nome; da outra, nem se ele a tem.
    expect(group('Secretas')).toEqual(['Dois raiospor ganhar', '???']);
    expect(panel('Secretas')).toHaveTextContent('As secretas só aparecem quando você também ganhar.');
    expect(screen.queryByRole('region', { name: 'Treino' })).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
    await press('Só as últimas');
    expect(screen.queryByRole('region', { name: 'Carreira' })).toBeNull();
  });

  it('nenhuma ainda', async () => {
    await open({ friend_profile: profileAnswer({ medals: 0, achievements: [{ id: 'estreia', secret: false, steps: [{ medal: 'bronze', at: null }] }, { secret: true }] }) });
    expect(panel('Conquistas')).toHaveTextContent('Nenhuma medalha ainda.0 de 2');
    expect(screen.queryByRole('button', { name: 'Ver todas' })).toBeNull();
  });

  it('desligadas no banco, o painel não aparece', async () => {
    await open({ friend_profile: profileAnswer({ medals: null, achievements: null }) });
    expect(screen.queryByRole('region', { name: 'Conquistas' })).toBeNull();
  });
});

describe('remover e bloquear', () => {
  it('remover pergunta antes, e volta à lista com o recado', async () => {
    const { container, press, sent } = await open({ remove_friend: answered('OK', { friends: [] }) });
    await press('Remover');
    expect(dialog('Remover Caio?')).toHaveAccessibleDescription('Vocês saem da lista um do outro. Caio não recebe aviso. Para voltar, é só pedir de novo.');
    expect(await seriousViolations(container)).toEqual([]);
    await press('Cancelar');
    expect(sent('remove_friend')).toEqual([]);
    await press('Remover');
    await press('Remover', dialog('Remover Caio?'));
    expect(sent('remove_friend')).toEqual([{ friendship: CAIO.id }]);
    expect(window.location.pathname).toBe('/amigos');
    expect(pendingNotice('u1')).toEqual({ text: 'Você e Caio não são mais amigos.' });
  });

  it('bloquear também, e diz que a amizade acaba', async () => {
    const { press, sent } = await open({ bar_friend: answered('OK', { friends: [] }) });
    await press('Bloquear');
    expect(dialog('Bloquear Caio?')).toHaveAccessibleDescription(
      'Caio não vai mais te achar, pedir amizade nem te convidar, e não fica sabendo. Vocês deixam de ser amigos. A Busca ainda pode juntar vocês numa partida.',
    );
    await press('Bloquear', dialog('Bloquear Caio?'));
    expect(sent('bar_friend')).toEqual([{ id: CAIO.id }]);
    expect(window.location.pathname).toBe('/amigos');
    expect(pendingNotice('u1')).toEqual({ text: 'Você bloqueou Caio.' });
  });

  it('sem resposta, diz, e fica onde está', async () => {
    const { press } = await open({ remove_friend: lost });
    await press('Remover');
    await press('Remover', dialog('Remover Caio?'));
    expect(screen.getByRole('alert')).toHaveTextContent(LOST);
    expect(window.location.pathname).toBe(`/amigos/${CAIO.id}`);
    expect(pendingNotice('u1')).toBeNull();
  });

  it('a amizade que já tinha acabado do outro lado', async () => {
    const { press } = await open({ bar_friend: answered('GONE') });
    await press('Bloquear');
    await press('Bloquear', dialog('Bloquear Caio?'));
    expect(screen.getByText('Só amigos veem este perfil.')).toBeInTheDocument();
    expect(pendingNotice('u1')).toBeNull();
  });

  it('a resposta atrasada não puxa de volta quem já saiu da tela', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    const { press, unmount } = await open({ remove_friend: () => new Promise((resolve) => (arrive = resolve)) });
    await press('Remover');
    await press('Remover', dialog('Remover Caio?'));
    act(() => navigate('/'));
    unmount();
    await act(async () => {
      arrive(answered('OK'));
      await flush();
    });
    expect(window.location.pathname).toBe('/');
    expect(pendingNotice('u1')).toBeNull();
  });
});

describe('quando não há perfil para mostrar', () => {
  it('quem não é mais amigo: a mesma frase para quem foi removido, bloqueado ou nunca foi', async () => {
    const { container } = await open({ friend_profile: { result: 'GONE' } });
    expect(screen.getByText('Só amigos veem este perfil.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar aos amigos' })).toHaveAttribute('href', '/amigos');
    expect(screen.queryByRole('button', { name: 'Remover' })).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('à espera', async () => {
    await open({ friend_profile: () => new Promise(() => undefined) });
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo o perfil…');
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toHaveFocus();
  });

  it('sem resposta, dá para tentar de novo', async () => {
    let online = false;
    const { press } = await open({ friend_profile: () => (online ? profileAnswer() : lost()) });
    expect(panel('Sem resposta')).toHaveTextContent('Não deu para abrir o perfil agora.');
    online = true;
    await press('Tentar de novo');
    expect(panel('Vitórias')).toBeInTheDocument();
  });

  it('com os amigos desligados, vai ao Início', async () => {
    await open({ friend_profile: null });
    expect(window.location.pathname).toBe('/');
  });

  it('a conta bloqueada não pergunta nada', async () => {
    const { container, auth } = await open({}, { blocked: true, mail: 0 });
    expect(container).toHaveTextContent(/bloqueada/);
    expect(auth.friends.mock.calls.length).toBeLessThanOrEqual(1);
    expect(screen.queryByRole('region', { name: 'Vitórias' })).toBeNull();
  });

  it('sem conta, diz por que entrar', async () => {
    const { auth } = await open({}, { signedIn: false });
    expect(screen.getByText(/^Entre com a sua conta para ter amigos/)).toBeInTheDocument();
    expect(auth.friends).not.toHaveBeenCalled();
  });
});

describe('o próprio perfil', () => {
  it('é o que os amigos veem, sem remover nem bloquear', async () => {
    const { container, sent } = await open({ friend_profile: profileAnswer({ nickname: 'Bia' }) }, { id: null });
    expect(sent('friend_profile')).toEqual([{ friendship: null }]);
    expect(screen.getByRole('heading', { level: 1, name: 'O seu perfil' })).toHaveFocus();
    expect(screen.getByText('É assim que os seus amigos veem você. Quem não é seu amigo não abre esta tela.')).toBeInTheDocument();
    expect(panel('Como aparece na abertura')).toHaveTextContent('Bia');
    expect(screen.queryByRole('button', { name: 'Remover' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bloquear' })).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('sem apelido, vai à lista, que oferece escolher um', async () => {
    await open({ friend_profile: profileAnswer({ nickname: null }) }, { id: null });
    expect(window.location.pathname).toBe('/amigos');
  });
});
