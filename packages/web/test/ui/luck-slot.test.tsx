// O Slot da Sorte na mesa: o prêmio preso à quina na fileira, a cena do sorteio (ainda com o painel de título, sem a roleta), a faixa dele
// na reconexão, a escolha da especial sorteada e o turno congelado. A mesa é a `PlayTable` sobre uma `Session` de verdade, com `FakeConnection` e timers falsos (`anim-harness`); toda
// jogada enviada é conferida contra o motor.
import { applyAction, type GameEvent, type NumCard, type SpecialCard } from '@coringa/engine';
import { slotAllowanceMs, type PlayerAction } from '@coringa/protocol';
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { advance, banner, busy, cleanup, emit, MINE, mount, THEIRS } from './anim-harness.tsx';
import { seriousViolations } from './support.tsx';
import { SCENE_TITLE } from '../../src/model/copy.ts';
import type { ViewSpec } from '../fixtures.ts';

afterEach(cleanup);

const ACE: SpecialCard = { id: 'as-do-slot', kind: 'A', suit: 'copas' };
const nine: NumCard = { id: 'nove-do-slot', kind: 'NUM', value: 9, suit: 'copas' };
const drawn = (player: 'p1' | 'p2', card: NumCard | SpecialCard, row: 'ATK' | 'DEF' = 'ATK'): GameEvent => ({ type: 'LuckSlotDrawn', player, row, value: 7, card, pool: [card.id] });
const acts = (m: ReturnType<typeof mount>): PlayerAction[] => m.connection.sent.flatMap((s) => (s.type === 'act' ? [s.action] : []));

/** A minha quina de 7 no Ataque, com o 9 do Slot preso a ela; a do oponente, uma quina de 4 na Defesa, com um 6. */
const QUINAS: ViewSpec = {
  ...MINE,
  self: { ...MINE.self, attackRow: [7, 7, 7, 7, 7], luckPrizes: [{ row: 'ATK', value: 7, prize: 9 }] },
  opponent: { ...MINE.opponent, defenseRow: [4, 4, 4, 4, 4], luckPrizes: [{ row: 'DEF', value: 4, prize: 6 }] },
};
const group = (name: string) => screen.getByRole('group', { name });

describe('a fileira com o prêmio do Slot', () => {
  it('mostra a carta presa e o +X, para o dono e para o oponente', () => {
    mount(QUINAS);
    const mine = within(group('Sua fileira de ataque')).getByRole('group', { name: /^Prêmio do Slot da Sorte: 9♥, \+9 no Ataque, enquanto a quina de 7 durar$/ });
    expect(mine).toHaveTextContent('+9');
    expect(within(mine).getByRole('img', { name: '9 de copas' })).toBeInTheDocument();
    const theirs = within(group('Fileira de defesa de Duda')).getByRole('group', { name: /^Prêmio do Slot da Sorte: 6♥, \+6 na Defesa/ });
    expect(theirs).toHaveTextContent('+6');
  });

  it('o total soma o prêmio na base: 7 × 5 + 7 da quadra + 9, antes do × (1 + J)', () => {
    mount(QUINAS);
    // 5 sete (35) + quadra de 7 (7) + prêmio (9) = 51; J e Selvagem nos Bônus: × 3.
    expect(group('Sua fileira de ataque').querySelector('[data-total]')).toHaveTextContent('153');
  });

  it('sem quina na fileira, o prêmio some da mesa e do total', () => {
    mount({ ...QUINAS, self: { ...QUINAS.self, attackRow: [7, 7, 7, 7, 3] } });
    expect(screen.queryByRole('group', { name: /Prêmio do Slot da Sorte: 9/ })).not.toBeInTheDocument();
    // 31 + quadra de 7 (7) = 38; × 3.
    expect(group('Sua fileira de ataque').querySelector('[data-total]')).toHaveTextContent('114');
  });
});

describe('o sorteio na linha do tempo', () => {
  it.each(['p1', 'p2'] as const)('a cena do sorteio de %s abre com o título', (player) => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(player, nine)]);
    advance(10);
    expect(m.container.querySelector('[data-cena="LUCK_SLOT"]')).not.toBeNull();
    // Sem o desenho da roleta (Task 7), vale o painel com o título.
    expect(m.container.querySelector('[data-painel-cena]')).toHaveTextContent(SCENE_TITLE.LUCK_SLOT);
  });

  it.each([
    ['p1', 'Slot da Sorte: Você tirou 9♥'],
    ['p2', 'Slot da Sorte: Duda tirou 9♥'],
  ] as const)('na reconexão (catchUp), a faixa do sorteio de %s diz quem tirou a carta e o prêmio', (player, title) => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(player, nine)], { catchUp: true });
    advance(10);
    expect(m.container.querySelector('[data-cena="LUCK_SLOT"]')).toBeNull();
    expect(m.container.querySelector('[data-fita]')).toHaveAttribute('data-faixa', `${title} · +9 no Ataque`);
  });

  it('o sorteio segura a mesa pela folga do Slot, e o número da pilha é o do cemitério da view', () => {
    const m = mount(THEIRS);
    // O cemitério da view já não tem a carta sorteada: 3 cartas antes, 2 depois.
    emit(m, { ...QUINAS, graveyard: [3, 5] }, [drawn('p1', nine)]);
    expect(busy(m.container)).toBe(true);
    expect(m.container.querySelector('[data-cemiterio] [data-numero]')).toHaveTextContent('2');
    advance(slotAllowanceMs(drawn('p1', nine)) - 20);
    expect(busy(m.container)).toBe(true);
    advance(40);
    expect(busy(m.container)).toBe(false);
    expect(m.container.querySelector('[data-cemiterio] [data-numero]')).toHaveTextContent('2');
  });

  it('o cemitério sem carta avisa os dois lados', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [{ type: 'LuckSlotEmpty', player: 'p2', row: 'DEF', value: 4 }]);
    advance(10);
    expect(banner(m.container)).toHaveAttribute('data-faixa', 'Slot da Sorte: o cemitério não tem carta para sortear');
  });
});

describe('a especial sorteada que pede escolha', () => {
  const SLOT: ViewSpec = {
    ...MINE,
    graveyard: [3, 5],
    phase: { kind: 'LUCK_SLOT', player: 'p1', card: ACE, resume: { kind: 'ATTACK_MAIN', player: 'p1' } },
  };

  it('abre a escolha do Ás, com a Armadilha contra o alvo, e envia USE_LUCK_SPECIAL', async () => {
    const m = mount(SLOT);
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('heading', { name: 'Slot da Sorte' })).toBeInTheDocument();
    await m.user.click(dialog.getByRole('button', { name: 'A de copas' }));
    await m.user.click(dialog.getByRole('button', { name: 'Armadilha' }));
    const targets = dialog.getByRole('group', { name: /Alvos da jogada Armadilha/ });
    await m.user.click(within(targets).getAllByRole('button')[0]!);
    const sent = acts(m);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'USE_LUCK_SPECIAL', special: { cardId: ACE.id, aceAction: { type: 'TRAP' } } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('o envio é uma jogada legal para o motor', async () => {
    const m = mount(SLOT);
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name: 'A de copas' }));
    await m.user.click(dialog.getByRole('button', { name: 'Armadilha' }));
    await m.user.click(within(dialog.getByRole('group', { name: /Alvos da jogada Armadilha/ })).getAllByRole('button')[0]!);
    expect(applyAction(m.game, 'p1', acts(m)[0]!).ok).toBe(true);
  });

  it('só abre depois da cena do sorteio, e o painel reabre a escolha fechada', async () => {
    const m = mount(THEIRS);
    emit(m, SLOT, [drawn('p1', ACE)]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    advance(slotAllowanceMs(drawn('p1', ACE)) - 50);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    advance(100);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await m.user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await m.user.click(within(screen.getByRole('region', { name: 'Slot da Sorte' })).getByRole('button', { name: 'Escolher a especial' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('o oponente vê só a espera, sem botões nem diálogo', () => {
    mount({ ...SLOT, phase: { kind: 'LUCK_SLOT', player: 'p2', card: ACE, resume: { kind: 'ATTACK_MAIN', player: 'p2' } } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const panel = screen.getByRole('region', { name: 'Slot da Sorte' });
    expect(within(panel).getByText('Duda tirou uma especial no Slot da Sorte e decide como usá-la.')).toBeInTheDocument();
    expect(within(panel).queryAllByRole('button')).toHaveLength(0);
  });

  it('o Selvagem pergunta o papel, e o J que não cabe avisa que volta ao cemitério sem trava', async () => {
    const wild: SpecialCard = { id: 'selvagem-do-slot', kind: 'WILD' };
    const m = mount({
      ...SLOT,
      config: { buffLimit: 1 },
      self: { ...MINE.self, attackBuffs: ['J'] },
      phase: { kind: 'LUCK_SLOT', player: 'p1', card: wild, resume: { kind: 'ATTACK_MAIN', player: 'p1' } },
    });
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name: /Selvagem/ }));
    const asJ = dialog.getByRole('button', { name: 'Usar como J' });
    expect(asJ).toHaveAccessibleDescription('Os Bônus de Ataque estão cheios. A especial volta ao cemitério.');
    await m.user.click(asJ);
    expect(acts(m)).toEqual([{ type: 'USE_LUCK_SPECIAL', special: { cardId: wild.id, wildAs: 'J' } }]);
  });

  it('sem violações sérias de acessibilidade', async () => {
    const m = mount(SLOT);
    // O axe espera por timers de verdade.
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });
});

describe('o Slot por cima do menu da partida', () => {
  it('o menu aberto sai quando a escolha da especial chega, e fica um diálogo só', async () => {
    const m = mount(THEIRS);
    await m.user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    expect(screen.getByRole('dialog', { name: 'Menu da partida' })).toBeInTheDocument();
    emit(m, { ...MINE, graveyard: [3, 5], phase: { kind: 'LUCK_SLOT', player: 'p1', card: ACE, resume: { kind: 'ATTACK_MAIN', player: 'p1' } } }, []);
    advance(10);
    expect(screen.queryByRole('dialog', { name: 'Menu da partida' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Slot da Sorte' })).toBeInTheDocument();
  });
});
