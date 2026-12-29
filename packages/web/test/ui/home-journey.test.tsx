// A entrada da Jornada no Início, para quem está na conta: a linha diz se há carta para virar, e só então vem o ponto (progressão, E3).
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { progressOf } from '../../src/app/progress.ts';
import type { Progress } from '../../src/model/progress.ts';
import { Home } from '../../src/ui/screens/Home.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { dailyCard, walletOf } from '../wallet-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { seriousViolations } from './support.tsx';

async function setup(progress: Partial<Progress> | null) {
  const fake = fakeAccount({ progress: progress === null ? null : progressOfLevel9(progress) });
  const view = render(<Home store={fake.store} />, { wrapper: fake.wrapper });
  await act(flush);
  return { ...fake, ...view };
}

const entry = () => screen.getByRole('link', { name: /^Jornada/ });
const dots = () => document.querySelectorAll('[data-ponto]');

describe('a Jornada no Início', () => {
  it.each([false, true])('com carta para virar, diz que ela está pronta e mostra o ponto, só nela (conquistas: %s)', async (achievements) => {
    const { container } = await setup({ coins: 467, card: { open: true, turned: 9 }, achievements });
    expect(entry()).toHaveAccessibleName('Jornada A carta de hoje está pronta');
    expect(dots()).toHaveLength(1);
    expect(entry().querySelector('[data-ponto]')).not.toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each<[string, Partial<Progress> | null, string]>([
    ['sem carta hoje', { coins: 472, card: { open: false, turned: 10 } }, 'Nível, guizos e Carta do dia'],
    ['com a Carta desligada', { coins: 467, card: null }, 'Nível e guizos'],
    ['com os guizos desligados', { coins: null, card: null }, 'Seu nível e suas patentes'],
    ['com os guizos desligados e a Carta por engano', { coins: null, card: { open: true, turned: 0 } }, 'Seu nível e suas patentes'],
    ['com as conquistas ligadas', { coins: 472, card: { open: false, turned: 10 }, achievements: true }, 'Nível, conquistas e Carta do dia'],
    ['com as conquistas ligadas e a Carta desligada', { coins: 467, card: null, achievements: true }, 'Nível e conquistas'],
    ['com as conquistas ligadas e os guizos desligados', { coins: null, card: { open: true, turned: 0 }, achievements: true }, 'Nível e conquistas'],
    ['sem resposta', null, 'Seu nível e suas patentes'],
  ])('%s, só a linha', async (_, progress, line) => {
    await setup(progress);
    expect(entry()).toHaveAccessibleName(`Jornada ${line}`);
    expect(dots()).toHaveLength(0);
  });

  it('o ponto vai embora depois de virar, sem outra pergunta', async () => {
    const { controller } = await setup({ coins: 467, card: { open: true, turned: 9 } });
    act(() => progressOf(controller).noteWallet(walletOf({ coins: 470, card: dailyCard(10, false) })));
    expect(dots()).toHaveLength(0);
    expect(entry()).toHaveAccessibleName('Jornada Nível, guizos e Carta do dia');
  });
});
