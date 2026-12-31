// O aviso no Início a quem saiu de uma partida e perdeu XP (progressão, §3.4 e §3.6): conta quanto custou, uma vez só.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Progress } from '../../src/model/progress.ts';
import { AccountContext } from '../../src/ui/account-context.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { Home } from '../../src/ui/screens/Home.tsx';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

/** Ontem, às 20h02, na hora deste aparelho. */
const NOW = new Date(2026, 11, 26, 12, 0).getTime();
const YESTERDAY = new Date(2026, 11, 25, 20, 2).toISOString();
const left = (extra: Parameters<typeof xpGame>[0] = {}) =>
  xpGame({ reason: 'LEFT', xp: -50, fullXp: -50, endedAt: YESTERDAY, appliedAt: '2026-12-25T23:02:01.123456+00:00', ...extra });

async function setup(progress: Partial<Progress>, covered = false) {
  const account = fakeAccount({ data: { apelido: 'Bia' }, progress: progressOfLevel9(progress) });
  const home = (over: boolean) => (
    <AccountContext value={account.controller}>
      <MenuThemeProvider store={account.store}>
        <Home store={account.store} covered={over} />
      </MenuThemeProvider>
    </AccountContext>
  );
  const view = render(home(covered));
  await act(flush);
  return { ...account, ...view, uncover: () => view.rerender(home(false)), user: userEvent.setup() };
}

const dialog = () => screen.queryByRole('dialog', { name: /^Você saiu/ });

beforeEach(() => void vi.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => void vi.restoreAllMocks());

describe('o aviso de quem saiu', () => {
  it('uma saída: quanto custou, o nível de agora e quando foi', async () => {
    const loss = left();
    const { user, auth, container } = await setup({ have: 270, losses: [loss], games: [loss] });
    const notice = dialog()!;
    expect(notice).toHaveAccessibleName('Você saiu de uma partida');
    expect(notice).toHaveTextContent('−50 XP');
    expect(notice).toHaveTextContent('Nível 9 · Escudeiro');
    expect(notice).toHaveAccessibleDescription(
      'Foi ontem, às 20h02. Sair antes do fim custa XP: 50 na primeira vez do dia, 100 na segunda e 150 da terceira em diante.',
    );
    expect(notice.querySelector('.nivel-barra b')).toHaveStyle({ left: '67.5%', width: '12.5%' });
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(dialog()).toBeNull();
    // O instante vai como veio do banco, com os microssegundos.
    expect(auth.dismissLosses).toHaveBeenCalledExactlyOnceWith('2026-12-25T23:02:01.123456+00:00');
  });

  it('o retrato veste a moldura em uso', async () => {
    const loss = left();
    await setup({ losses: [loss], games: [loss], worn: { frame: 'moldura-eclipse', title: null } });
    expect(dialog()!.querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-eclipse');
  });

  it('duas saídas, com queda de nível: soma as duas, e o Esc também cala', async () => {
    const first = left({ levelBefore: 9, levelAfter: 9 });
    const second = left({ xp: -100, fullXp: -100, levelBefore: 9, levelAfter: 8, appliedAt: '2026-12-25T23:40:00.5+00:00' });
    const { auth } = await setup({ level: 8, have: 340, need: 400, losses: [first, second], games: [second, first] });
    const notice = dialog()!;
    expect(notice).toHaveAccessibleName('Você saiu de 2 partidas');
    expect(notice).toHaveTextContent('−150 XP');
    expect(notice).toHaveTextContent('Nível 8 · Escudeiro');
    expect(notice).toHaveAccessibleDescription('Foi ontem: a primeira custou 50 e a segunda, 100. Com isso, você voltou ao nível 8. Sair antes do fim custa XP.');
    fireEvent.keyDown(notice, { key: 'Escape' });
    expect(dialog()).toBeNull();
    await act(flush);
    expect(auth.dismissLosses).toHaveBeenCalledExactlyOnceWith('2026-12-25T23:40:00.5+00:00');
  });

  it('quem já ganhou XP depois não vê o pedaço perdido na barra', async () => {
    const loss = left();
    await setup({ losses: [loss], games: [xpGame({ appliedAt: '2026-12-26T10:00:00+00:00' }), loss] });
    expect(dialog()!.querySelector('.nivel-barra b')).toBeNull();
  });

  it('espera a abertura do jogo sair da frente', async () => {
    const { uncover } = await setup({ losses: [left()] }, true);
    expect(dialog()).toBeNull();
    uncover();
    expect(dialog()).not.toBeNull();
  });

  it('quem saiu sem ter XP a perder não é avisado de "0 XP"', async () => {
    await setup({ xp: 0, level: 1, have: 0, need: 120, losses: [left({ xp: 0, levelBefore: 1, levelAfter: 1 })] });
    expect(dialog()).toBeNull();
  });

  it('sem saída por ver, não há aviso', async () => {
    await setup({});
    expect(dialog()).toBeNull();
  });
});
