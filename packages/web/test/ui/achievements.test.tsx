// A tela das conquistas (`/conquistas`; progressão, E4): o placar, os sete grupos e o que cada linha diz em cada estado.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import Achievements from '../../src/ui/screens/Achievements.tsx';
import { allPaid, bankAnswer } from '../achievements-fixtures.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { blockedError, fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { memoryStore, seriousViolations } from './support.tsx';

const on = progressOfLevel9({ coins: 467, achievements: true });

beforeEach(() => window.history.replaceState(null, '', '/conquistas'));

async function setup(options: AccountOptions = {}) {
  const fake = fakeAccount({ progress: on, achievements: bankAnswer(), ...options });
  const { wrapper: Account } = fake;
  const view = render(
    <Account>
      <MenuThemeProvider store={memoryStore()}>
        <Achievements />
      </MenuThemeProvider>
    </Account>,
  );
  await act(flush);
  return { ...fake, ...view };
}

const panel = (name: string) => screen.getByRole('region', { name });
const panels = () => screen.getAllByRole('region').map((each) => each.getAttribute('aria-label'));
/** A linha de uma conquista. */
const row = (name: string) => screen.getByText(name, { selector: 'b' }).closest<HTMLElement>('.cq')!;
const medal = (name: string) => row(name).querySelector<HTMLElement>(':scope > .cq-medalha')!;
const images = (name: string) => [...medal(name).querySelectorAll('img')].map(({ src }) => /([\w-]+)\.webp/.exec(src)?.[1]);
const page = () => document.querySelector('.menu')!;
/** Ontem, às 22h31, na hora deste aparelho. */
const yesterday = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(22, 31, 0, 0);
  return date.toISOString();
};

describe('a tela', () => {
  it('mostra o placar e os sete grupos, na ordem', async () => {
    const { container, auth } = await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Conquistas' })).toHaveFocus();
    expect(screen.getByText('Medalhas, guizos e títulos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jornada' })).toHaveAttribute('href', '/jornada');
    expect(panels()).toEqual(['Placar', 'Primeiros passos', 'Treino', 'Carreira', 'Jogadas', 'Proezas', 'Secretas', 'Casa']);
    expect(panel('Placar')).toHaveTextContent('0 de 54 medalhas');
    expect(panel('Placar')).toHaveTextContent('Contam as partidas online jogadas até o fim e que valeram XP. O treino tem as três dele.');
    expect(panel('Treino')).toHaveTextContent('Conta a vitória que vale XP. Com o limite do dia gasto, fica para o dia seguinte.');
    expect(auth.achievements).toHaveBeenCalledTimes(1);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o placar conta as medalhas de cada cor, sem dizer de quantas', async () => {
    const at = yesterday();
    await setup({ achievements: bankAnswer({ estreia: [at], 'quatro-na-mesa': [at, at], 'riso-solto': [at, at, at] }) });
    expect(panel('Placar')).toHaveTextContent('6 de 54 medalhas');
    const colors = within(panel('Placar')).getAllByRole('listitem');
    expect(colors.map((item) => item.textContent)).toEqual(['3 bronze', '2 prata', '1 ouro']);
  });

  it('uma cor sem medalha nenhuma fica apagada no placar', async () => {
    await setup({ achievements: bankAnswer({ estreia: [yesterday()] }) });
    const dim = within(panel('Placar')).getAllByRole('listitem').map((item) => item.querySelector('.cq-medalha')?.hasAttribute('data-apagada'));
    expect(dim).toEqual([false, true, true]);
  });

  it('tudo ganho: 54 de 54, e nada por fazer', async () => {
    const { container } = await setup({ achievements: bankAnswer(allPaid()) });
    expect(panel('Placar')).toHaveTextContent('54 de 54 medalhas');
    expect(container.querySelectorAll('.cq')).toHaveLength(32);
    expect(container.querySelectorAll('.cq[data-estado="feita"]')).toHaveLength(32);
    expect(container.querySelector('.cq-lista .nivel-barra')).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('conquista que o banco não manda não aparece, nem o grupo que ficou vazio', async () => {
    const missing = ['da-casa', 'colecionador', 'estreia'];
    await setup({ achievements: (bankAnswer() as { id?: string }[]).filter(({ id }) => id === undefined || !missing.includes(id)) });
    expect(panels()).not.toContain('Casa');
    expect(screen.queryByText('Estreia')).toBeNull();
    expect(panel('Placar')).toHaveTextContent('0 de 47 medalhas');
  });
});

describe('cada linha', () => {
  it('por ganhar: em cinza, com a frase, a condição, os guizos e a conta', async () => {
    await setup({ achievements: bankAnswer({}, { 'fregues-da-feira': 4 }) });
    const line = row('Freguês da feira');
    expect(line).toHaveAttribute('data-estado', 'falta');
    expect(medal('Freguês da feira')).toHaveAttribute('data-apagada');
    expect(images('Freguês da feira')).toEqual(['bronze', 'fregues-da-feira']);
    expect(line).toHaveTextContent('+15 guizos');
    expect(line).toHaveTextContent('Já tem lugar cativo na roda.');
    expect(line).toHaveTextContent('Concluir 10 partidas');
    expect(line.querySelector('.cq-conta')).toHaveTextContent(/^4 de 10$/);
    expect(line.querySelector('.nivel-barra i')).toHaveStyle({ width: '40%' });
  });

  it('andando: a medalha ganha, a próxima meta e a barra dela', async () => {
    const at = yesterday();
    await setup({ achievements: bankAnswer({ 'riso-solto': [at, at] }, { 'riso-solto': 61 }) });
    const line = row('Riso solto');
    expect(line).toHaveAttribute('data-estado', 'andando');
    expect(medal('Riso solto')).not.toHaveAttribute('data-apagada');
    expect(images('Riso solto')).toEqual(['prata', 'riso-solto']);
    expect(line).toHaveTextContent('+100 guizos');
    expect(line).toHaveTextContent('Vencer 100 partidas');
    expect(line.querySelector('.cq-conta')).toHaveTextContent(/^61 de 100$/);
    const steps = within(within(line).getByRole('list', { name: 'Medalhas' })).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual(['5: bronze, ganha', '25: prata, ganha', '100: ouro, por ganhar']);
    expect(steps.map((step) => step.querySelector('.cq-medalha')?.hasAttribute('data-apagada'))).toEqual([false, false, true]);
  });

  it('a medalha paga fica quando a conta cai, e a barra é a da seguinte', async () => {
    const at = yesterday();
    await setup({ achievements: bankAnswer({ 'roda-grande': [at, at] }, { 'roda-grande': 9 }) });
    expect(row('Roda grande')).toHaveAttribute('data-estado', 'andando');
    expect(images('Roda grande')).toEqual(['prata', 'roda-grande']);
    expect(row('Roda grande').querySelector('.cq-conta')).toHaveTextContent(/^9 de 30$/);
  });

  it('a conta que passou da meta, à espera do banco, não passa dela na tela', async () => {
    await setup({ achievements: bankAnswer({}, { 'fregues-da-feira': 12 }) });
    expect(row('Freguês da feira')).toHaveAttribute('data-estado', 'falta');
    expect(row('Freguês da feira').querySelector('.cq-conta')).toHaveTextContent(/^10 de 10$/);
  });

  it('o Embalo diz que a conta é a de agora', async () => {
    const at = yesterday();
    await setup({ achievements: bankAnswer({ embalo: [at, at] }, { embalo: 2 }) });
    expect(row('Embalo').querySelector('.cq-conta')).toHaveTextContent(/^2 de 8 agora$/);
  });

  it('completa, diz quando, sem guizos nem barra', async () => {
    const at = yesterday();
    await setup({ achievements: bankAnswer({ 'quatro-na-mesa': [at, at, at], estreia: [at] }) });
    const line = row('Quatro na mesa');
    expect(line).toHaveAttribute('data-estado', 'feita');
    expect(line).toHaveTextContent('Formar 100 quadras');
    expect(line).toHaveTextContent('Completa: ontem, 22h31');
    expect(line).not.toHaveTextContent('guizos');
    expect(line.querySelector('.cq-conta')).toBeNull();
    expect(row('Estreia')).toHaveTextContent('Ganha: ontem, 22h31');
  });

  it('meta 1 não tem barra', async () => {
    await setup();
    for (const name of ['Estreia', 'Quatro na mesa']) expect(row(name).querySelector('.cq-conta')).toBeNull();
  });

  it('o título: no ouro, antes; ganho, com a fita acesa', async () => {
    const { unmount } = await setup();
    const title = (name: string) => row(name).querySelector('.cq-titulo');
    expect(title('Riso solto')).toHaveTextContent('No ouro, o título “Cem Risos”');
    expect(title('Riso solto')).not.toHaveAttribute('data-ganho');
    // De uma medalha só: não há "no ouro" para dizer.
    expect(title('Juízo Final')).toHaveTextContent(/^Título “Arauto do Juízo”$/);
    expect(title('Juízo Final')).not.toHaveAttribute('data-ganho');
    expect(title('Embalo')).toBeNull();
    unmount();
    await setup({ achievements: bankAnswer(allPaid()) });
    expect(title('Riso solto')).toHaveTextContent(/^Título “Cem Risos”$/);
    expect(title('Riso solto')).toHaveAttribute('data-ganho');
  });

  it('a de uma medalha só diz a cor, e se foi ganha, a quem ouve', async () => {
    await setup({ achievements: bankAnswer({ estreia: [yesterday()] }) });
    expect(row('Estreia').querySelector('.sr-only')).toHaveTextContent('Medalha de bronze, ganha');
    expect(row('Por um fio').querySelector('.cq-texto > .sr-only')).toHaveTextContent('Medalha de prata, por ganhar');
  });
});

describe('as secretas', () => {
  it('por ganhar, só dizem que existem: nem o nome, nem a figura, nem a cor chegam à página', async () => {
    const { container } = await setup();
    const lines = within(panel('Secretas')).getAllByRole('listitem');
    expect(lines.map((line) => line.textContent)).toEqual(['???Secreta: só se mostra depois de ganha.', '???Secreta: só se mostra depois de ganha.']);
    expect(container.innerHTML).not.toMatch(/gargalhada|dois.raios|quem ri por último|chama o dragão/i);
  });

  it('ganha, é como as outras, e a que falta segue escondida', async () => {
    const { container } = await setup({ achievements: bankAnswer({ 'ultima-gargalhada': [yesterday()] }) });
    expect(row('Última gargalhada')).toHaveTextContent('Vencer pelo Juízo Final com 25% da vida inicial ou menos');
    expect(row('Última gargalhada')).toHaveTextContent('Título “Quem Ri por Último”');
    expect(row('Última gargalhada')).toHaveTextContent('Ganha: ontem, 22h31');
    expect(within(panel('Secretas')).getAllByText('???')).toHaveLength(1);
    expect(container.innerHTML).not.toMatch(/dois.raios/i);
  });

  it('com as duas ganhas, não sobra nenhuma', async () => {
    await setup({ achievements: bankAnswer(allPaid()) });
    expect(screen.queryByText('???')).toBeNull();
  });
});

describe('sem as conquistas', () => {
  it('enquanto a resposta não vem, diz que está buscando', async () => {
    const fake = fakeAccount({ progress: on });
    fake.auth.achievements.mockReturnValue(new Promise(() => undefined));
    render(<Achievements />, { wrapper: fake.wrapper });
    await act(flush);
    expect(screen.getByRole('status')).toHaveTextContent('Buscando as suas conquistas…');
    expect(window.location.pathname).toBe('/conquistas');
  });

  it('sem resposta, diz que nada se perdeu e pergunta de novo', async () => {
    const { auth, container } = await setup({ achievements: 'torta' });
    expect(panel('Sem resposta')).toHaveTextContent('Não deu para buscar as suas conquistas agora. O que você ganhou está guardado.');
    expect(await seriousViolations(container)).toEqual([]);
    auth.achievements.mockResolvedValue(bankAnswer());
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(auth.achievements).toHaveBeenCalledTimes(2);
    expect(panel('Placar')).toHaveTextContent('0 de 54 medalhas');
  });

  it('sem o nível também não há como saber: pergunta por ele e, depois, por elas', async () => {
    const { auth } = await setup({ progress: null });
    expect(panel('Sem resposta')).toBeInTheDocument();
    expect(auth.achievements).not.toHaveBeenCalled();
    auth.progress.mockResolvedValue(on);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(panel('Placar')).toBeInTheDocument();
  });

  it.each<[string, AccountOptions, boolean]>([
    ['desligadas', { progress: progressOfLevel9({ coins: 467 }) }, false],
    ['desligadas depois de o nível chegar', { achievements: null }, true],
    ['com o XP desligado', { progress: progressOfLevel9({ on: false, achievements: true }) }, false],
    ['para o convidado', { signedIn: false }, false],
  ])('%s, leva à Jornada, sem deixar rastro no histórico', async (_, options, asked) => {
    const length = window.history.length;
    const { auth } = await setup(options);
    expect(window.location.pathname).toBe('/jornada');
    expect(window.history.length).toBe(length);
    expect(auth.achievements).toHaveBeenCalledTimes(asked ? 1 : 0);
    expect(page()).not.toHaveTextContent('Sem resposta');
  });

  it('a conta bloqueada vê o aviso, sem "Tentar de novo" e sem sair daqui', async () => {
    const { auth } = await setup({ blocked: true });
    expect(panel('Sua conta está bloqueada')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(auth.achievements).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/conquistas');
  });

  it('bloqueada com a lista à vista, o aviso toma o lugar dela', async () => {
    const { auth, controller } = await setup();
    auth.progress.mockRejectedValueOnce(blockedError());
    await act(async () => void (await progressOf(controller).refresh()));
    expect(panels()).toEqual(['Sua conta está bloqueada']);
  });
});

it('trocar de conta não mostra as da outra', async () => {
  const at = yesterday();
  const m = await setup({ achievements: bankAnswer({ estreia: [at] }) });
  expect(panel('Placar')).toHaveTextContent('1 de 54 medalhas');
  m.auth.achievements.mockReturnValue(new Promise(() => undefined));
  await act(async () => {
    const detach = m.controller.attach(window);
    m.store.set(ACCOUNT_KEY, sessionOf('u2'));
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    detach();
    await flush();
  });
  expect(m.auth.achievements).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('region', { name: 'Placar' })).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('Buscando as suas conquistas…');
});

it('quem sai da conta volta à Jornada', async () => {
  const m = await setup();
  const errors = vi.spyOn(console, 'error');
  await act(async () => {
    await m.controller.signOut();
    await flush();
  });
  expect(window.location.pathname).toBe('/jornada');
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});
