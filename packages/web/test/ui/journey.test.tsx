// A Jornada (`/jornada`; progressão, §3.6): o nível, as patentes, as últimas partidas e quanto cada fim vale.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import Journey from '../../src/ui/screens/Journey.tsx';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { blockedError, fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { memoryStore, seriousViolations } from './support.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';

const table = { win: 100, special: 150, final: 300, loss: 20 };

async function setup(options: AccountOptions = {}, loadTable: (() => Promise<typeof table | null>) | undefined = () => Promise.resolve(table)) {
  const fake = fakeAccount({ progress: progressOfLevel9(), ...options });
  const { wrapper: Account } = fake;
  const view = render(
    <Account>
      <MenuThemeProvider store={memoryStore()}>
        <Journey loadTable={loadTable} />
      </MenuThemeProvider>
    </Account>,
  );
  await act(flush);
  return { ...fake, ...view };
}

const panel = (name: string) => screen.getByRole('region', { name });
const texts = (name: string) =>
  within(panel(name))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('a Jornada', () => {
  it('diz o nível, a patente e o XP dela', async () => {
    const { container } = await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Jornada' })).toHaveFocus();
    const mine = panel('Seu nível');
    expect(mine).toHaveTextContent('Escudeiro');
    expect(mine).toHaveTextContent('Nível 9');
    expect(mine).toHaveTextContent('320 de 400 XP');
    expect(mine).toHaveTextContent('2.920 no total');
    // Quanto falta, a barra e o "320 de 400" já dizem (autor, 2026-12-26).
    expect(mine).not.toHaveTextContent('Falta');
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com uma moldura em uso, só o seu retrato a veste: as patentes seguem com as insígnias', async () => {
    await setup({ progress: progressOfLevel9({ worn: { frame: 'moldura-borboleta', title: null } }) });
    expect(panel('Seu nível').querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-borboleta');
    expect(panel('Patentes').querySelectorAll('[data-patente]')).toHaveLength(8);
    expect(panel('Patentes').querySelector('[data-moldura]')).toBeNull();
  });

  it('o título em uso fica embaixo do nível; sem ele, ou com um que a web não conhece, não há fita', async () => {
    const { unmount } = await setup({ progress: progressOfLevel9({ worn: { frame: null, title: 'titulo-lenda-de-cordel' } }) });
    expect(panel('Seu nível').querySelector('.jornada-nivel')?.nextElementSibling).toHaveTextContent(/^Lenda de Cordel$/);
    unmount();
    for (const title of [null, 'titulo-novo']) {
      const view = await setup({ progress: progressOfLevel9({ worn: { frame: null, title } }) });
      expect(document.querySelector('.lj-titulo')).toBeNull();
      view.unmount();
    }
  });

  it('mostra as oito patentes, com a sua marcada', async () => {
    await setup();
    expect(texts('Patentes')).toEqual([
      'AprendizNível 1',
      'EscudeiroA sua',
      'CavaleiroNível 10',
      'BarãoNível 15',
      'DamaNível 20',
      'ReiNível 30',
      'ÁsNível 40',
      'CoringaNível 50',
    ]);
    const states = within(panel('Patentes')).getAllByRole('listitem').map((item) => item.dataset.estado);
    expect(states).toEqual(['feita', 'atual', 'falta', 'falta', 'falta', 'falta', 'falta', 'falta']);
  });

  it('lista as últimas partidas, com o motivo de cada uma', async () => {
    const endedAt = new Date().toISOString();
    await setup({
      progress: progressOfLevel9({
        games: [
          xpGame({ endedAt, xp: 150, fullXp: 150 }),
          xpGame({ endedAt, gameNo: 2, reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }),
          xpGame({ endedAt, gameNo: 3, reason: 'LEFT', xp: -50, fullXp: -50 }),
        ],
      }),
    });
    const lines = texts('Últimas partidas');
    expect(lines[0]).toMatch(/^Vitória com golpe especialHoje, \d+h\d\d\+150 XP$/);
    expect(lines[1]).toMatch(/^O adversário saiuHoje, \d+h\d\d · Partida incompleta não vale XP0 XP$/);
    expect(lines[2]).toMatch(/^Você saiuHoje, \d+h\d\d−50 XP$/);
  });

  it('dois treinos são duas linhas, e o que alcançou o limite diz por quê', async () => {
    const errors = vi.spyOn(console, 'error');
    const endedAt = new Date().toISOString();
    const training = { code: null, reason: 'TRAINING', pool: 'TRAINING', endedAt, fullXp: 40 } as const;
    await setup({
      progress: progressOfLevel9({
        games: [xpGame({ ...training, xp: 30, appliedAt: '2026-12-26T20:10:00.2+00:00' }), xpGame({ ...training, xp: 40, appliedAt: '2026-12-26T20:00:00.1+00:00' })],
      }),
    });
    const lines = texts('Últimas partidas');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^TreinoHoje, \d+h\d\d · Limite do dia no treino\+30 XP$/);
    expect(lines[1]).toMatch(/^TreinoHoje, \d+h\d\d\+40 XP$/);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('sem partida ainda, diz como começar', async () => {
    await setup({ progress: progressOfLevel9({ xp: 0, level: 1, have: 0, need: 100, games: [] }) });
    expect(panel('Últimas partidas')).toHaveTextContent('Nenhuma ainda. Jogue online até o fim, ou vença no treino, e o XP aparece aqui.');
  });

  it('quanto vale vem do servidor; sem ele, fica só a explicação', async () => {
    const { unmount } = await setup();
    expect(texts('Quanto vale')).toEqual(['Vitória+100 XP', 'Com golpe especial+150 XP', 'Com o Juízo Final+300 XP', 'Derrota até o fim+20 XP']);
    unmount();
    await setup({}, () => Promise.resolve(null));
    expect(within(panel('Quanto vale')).queryAllByRole('listitem')).toEqual([]);
    expect(panel('Quanto vale')).toHaveTextContent('Só vale partida jogada até o fim.');
    expect(panel('Quanto vale')).toHaveTextContent('No treino, só a vitória vale, e o bot mais difícil paga mais. São até 100 XP por dia.');
  });

  it('sem resposta, diz que nada se perdeu e tenta de novo', async () => {
    const { auth } = await setup({ progress: null });
    expect(panel('Sem resposta')).toHaveTextContent('Não deu para buscar o seu nível agora. O que você ganhou está guardado.');
    auth.progress.mockResolvedValue(progressOfLevel9());
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await act(flush);
    expect(panel('Seu nível')).toHaveTextContent('Nível 9');
  });

  it('o convidado vê o convite para entrar, e nada é pedido', async () => {
    const loadTable = vi.fn(() => Promise.resolve(table));
    const { load } = await setup({ signedIn: false }, loadTable);
    expect(screen.getByText('Entre com a sua conta para ganhar XP e subir de patente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
    expect(loadTable).not.toHaveBeenCalled();
  });

  describe('a conta bloqueada', () => {
    const notice = () => screen.getByRole('region', { name: 'Sua conta está bloqueada' });

    it('vê o aviso, com o treino, sem "Tentar de novo"', async () => {
      const { container } = await setup({ blocked: true });
      expect(notice()).toHaveTextContent('Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.');
      expect(screen.getByRole('link', { name: 'Treinar' })).toHaveAttribute('href', '/treinar');
      expect(screen.queryByRole('button')).toBeNull();
      expect(await seriousViolations(container)).toEqual([]);
    });

    it('também quando o nível já tinha chegado antes, e a resposta boa traz a Jornada de volta', async () => {
      const { auth, controller } = await setup();
      expect(panel('Seu nível')).toBeVisible();
      auth.progress.mockRejectedValueOnce(blockedError());
      await act(async () => void (await progressOf(controller).refresh()));
      expect(notice()).toBeVisible();
      expect(screen.queryByRole('region', { name: 'Seu nível' })).toBeNull();
      await act(async () => void (await progressOf(controller).refresh()));
      expect(panel('Seu nível')).toBeVisible();
      expect(screen.queryByRole('region', { name: 'Sua conta está bloqueada' })).toBeNull();
    });
  });
});
