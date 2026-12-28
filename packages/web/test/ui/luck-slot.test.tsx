// O Slot da Sorte na mesa: o prêmio preso à quina na fileira (e o que se desfaz), a cena do sorteio (a roleta), a faixa dele
// na reconexão, a escolha da especial sorteada e o turno congelado. A mesa é a `PlayTable` sobre uma `Session` de verdade, com `FakeConnection` e timers falsos (`anim-harness`); toda
// jogada enviada é conferida contra o motor.
import { applyAction, type GameEvent, type NumCard, type SpecialCard } from '@coringa/engine';
import { SLOT_INTRO_MS, SLOT_WAIT_MS, slotAllowanceMs, type PlayerAction } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { advance, banner, busy, cleanup, connect, emit, MINE, mount, THEIRS } from './anim-harness.tsx';
import { seriousViolations } from './support.tsx';
import { SCENE_TITLE } from '../../src/model/copy.ts';
import { BEAT_MS } from '../../src/model/timeline.ts';
import { SLOT_AT, SLOT_INTRO_AT, SLOT_REDUCED, SLOT_SPECIAL_AT } from '../../src/model/slot-motion.ts';
import { Stage } from '../../src/ui/anim/Stage.tsx';
import { useSession } from '../../src/ui/useSession.ts';
import { stateMessage, scenarioAt, type ViewSpec } from '../fixtures.ts';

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
/** Os selos de bônus de uma fileira (`p1:ATK`…), no centro do campo, junto aos efeitos (prévia do autor, 2026-12-21). */
const bonusOf = (key: string) => document.querySelector<HTMLElement>(`[data-selos="${key}"]`)!;

describe('a fileira com o prêmio do Slot', () => {
  it('mostra a carta presa e o +X, para o dono e para o oponente', () => {
    mount(QUINAS);
    const mine = within(bonusOf('p1:ATK')).getByRole('group', { name: /^Prêmio do Slot da Sorte: 9♥, \+9 no Ataque, enquanto a quina de 7 durar$/ });
    expect(mine).toHaveTextContent('+9');
    expect(within(mine).getByRole('img', { name: '9 de copas' })).toBeInTheDocument();
    const theirs = within(bonusOf('p2:DEF')).getByRole('group', { name: /^Prêmio do Slot da Sorte: 6♥, \+6 na Defesa/ });
    expect(theirs).toHaveTextContent('+6');
  });

  it('os selos de bônus ficam no centro do campo, junto aos efeitos, marcados pela espada ou pelo escudo, sem texto', () => {
    mount(QUINAS);
    // Fora da fileira (sob o total ficava só o total).
    expect(group('Sua fileira de ataque').querySelector('[data-premio-slot], [data-quadra]')).toBeNull();
    const mine = bonusOf('p1:ATK');
    expect(mine.closest('ul')).toHaveAccessibleName(/^Estado do Coringa de /);
    expect(mine).toHaveAccessibleName('Somas da fileira de ataque');
    expect(mine.querySelector('[data-selos-figura="ATK"]')).toHaveAttribute('aria-hidden', 'true');
    // A carta do Slot e a moeda da quadra mudaram juntas.
    expect(mine.querySelector('[data-premio-slot]')).not.toBeNull();
    expect(mine.querySelector('[data-quadra]')).toHaveTextContent('+7');
    expect(bonusOf('p2:DEF').querySelector('[data-selos-figura="DEF"]')).not.toBeNull();
    // Só a figura e os números: nenhuma palavra à vista.
    expect(mine.textContent!.replace(/[+\d\s]/g, '')).toBe('');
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
  it.each(['p1', 'p2'] as const)('a cena do sorteio de %s abre com a roleta', (player) => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn(player, nine)]);
    advance(10);
    expect(m.container.querySelector('[data-cena="LUCK_SLOT"]')).not.toBeNull();
    // Com o chunk das cenas, a roleta toma o lugar do painel (sem ele, vale o painel com o título: `scene-luck-slot.test.tsx`).
    expect(m.container.querySelector('[data-slot-estagio="abrindo"]')).not.toBeNull();
    expect(m.container.querySelector('[data-painel-cena]')).not.toHaveAttribute('data-ativo');
    expect(m.container.querySelector('[data-slot-titulo]')).toHaveTextContent(SCENE_TITLE.LUCK_SLOT);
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
    // Sem clique, o Slot gira sozinho no fim da espera: a mesa fica presa pela abertura, a espera e o giro, a mesma folga do servidor.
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
    // Sem clique, o Slot gira sozinho: a escolha abre no fim da abertura, da espera e do giro (a folga do Slot).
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
      // Sem J do outro lado, não há Sacrifício (regras 27).
      opponent: { ...MINE.opponent, attackBuffs: [] },
      phase: { kind: 'LUCK_SLOT', player: 'p1', card: wild, resume: { kind: 'ATTACK_MAIN', player: 'p1' } },
    });
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name: /Selvagem/ }));
    const asJ = dialog.getByRole('button', { name: 'Usar como J' });
    expect(asJ).toHaveAccessibleDescription('Os Bônus de Ataque estão cheios. A especial volta ao cemitério.');
    await m.user.click(asJ);
    expect(acts(m)).toEqual([{ type: 'USE_LUCK_SPECIAL', special: { cardId: wild.id, wildAs: 'J' } }]);
  });

  describe('o J a mais, com os 4 já na mesa e o Absoluto usado (regras 27)', () => {
    const FIFTH: SpecialCard = { id: 'quinto-j', kind: 'J', suit: 'paus' };
    const FULL: ViewSpec = {
      ...SLOT,
      self: { ...MINE.self, attackBuffs: ['J', 'J', 'J', 'J'], absoluteSpent: true },
      opponent: { ...MINE.opponent, attackBuffs: ['J', 'J'] },
      phase: { kind: 'LUCK_SLOT', player: 'p1', card: FIFTH, resume: { kind: 'ATTACK_MAIN', player: 'p1' } },
    };
    const outs = () => within(screen.getByRole('group', { name: 'O que fazer com o J' }));

    it.each([
      ['Reativar', undefined],
      ['Descartar', { type: 'DISCARD' }],
    ])('a escolha já abre, e %s manda a jogada certa', async (name, buffAction) => {
      const m = mount(FULL);
      const buttons = outs().getAllByRole('button');
      expect(buttons).toHaveLength(3);
      ['Reativar', 'Sacrificar', 'Descartar'].forEach((label, i) => expect(buttons[i]).toHaveAccessibleName(label));
      expect(outs().getByRole('button', { name: 'Reativar' })).toHaveAccessibleDescription('Entra no lugar do último J e arma o Ataque Absoluto. O Roubo de vida volta depois dele.');
      expect(outs().getByRole('button', { name: 'Descartar' })).toHaveAccessibleDescription('Vai ao cemitério, e o Roubo de vida continua.');
      await m.user.click(outs().getByRole('button', { name }));
      expect(acts(m)).toEqual([{ type: 'USE_LUCK_SPECIAL', special: { cardId: FIFTH.id, ...(buffAction ? { buffAction } : {}) } }]);
      const { state } = scenarioAt(FULL);
      expect(applyAction(state, 'p1', acts(m)[0]!).ok).toBe(true);
    });

    it('Sacrificar pede o alvo, com volta', async () => {
      const m = mount(FULL);
      await m.user.click(outs().getByRole('button', { name: 'Sacrificar' }));
      await m.user.click(screen.getByRole('button', { name: 'Voltar' }));
      await m.user.click(outs().getByRole('button', { name: 'Sacrificar' }));
      const targets = within(screen.getByRole('group', { name: 'Alvos do Sacrifício' })).getAllByRole('button');
      expect(targets).toHaveLength(2);
      await m.user.click(targets[1]!);
      expect(acts(m)).toEqual([{ type: 'USE_LUCK_SPECIAL', special: { cardId: FIFTH.id, buffAction: { type: 'SACRIFICE', targetId: scenarioAt(FULL).view.opponent.attackBuffs[1]!.id } } }]);
    });

    it('sem alvo do outro lado, só Reativar e Descartar', () => {
      mount({ ...FULL, opponent: { ...MINE.opponent, attackBuffs: [] } });
      expect(outs().getAllByRole('button')).toHaveLength(2);
    });

    it('sem violações sérias de acessibilidade', async () => {
      const m = mount(FULL);
      vi.useRealTimers();
      expect(await seriousViolations(m.container)).toEqual([]);
    });
  });

  it('sem violações sérias de acessibilidade', async () => {
    const m = mount(SLOT);
    // O axe espera por timers de verdade.
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });
});

describe('o prêmio na entrega do Slot', () => {
  // A quina de 7 de P1 no Ataque com o 9 do Slot já preso (a view depois do passo): o prêmio é a carta do evento.
  const prize: NumCard = { id: 'x-p1-premio-0', kind: 'NUM', value: 9, suit: 'copas' };
  const RESURRECTED: GameEvent = { type: 'Resurrected', player: 'p1', card: { id: 'sete-da-janela', kind: 'NUM', value: 7, suit: 'ouros' }, row: 'ATK' };
  const total = () => group('Sua fileira de ataque').querySelector('[data-total]');
  const seal = () => document.querySelector('[data-selos="p1:ATK"] [data-premio-slot]:not([data-premio-retido])');
  // O retido ocupa o lugar dele, invisível: o voo da entrega pousa ali.
  const held = () => document.querySelector<HTMLElement>('[data-selos="p1:ATK"] [data-premio-retido]');
  const girar = () => screen.queryByRole('button', { name: /^Girar o Slot da Sorte/ });

  it('o prêmio só entra no total e no selo na entrega do Slot', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [RESURRECTED, drawn('p1', prize)]);
    // Na Ressurreição: o total sem o prêmio ((35 + 7) × 3 = 126) e sem o selo.
    expect(total()).toHaveTextContent('126');
    expect(seal()).toBeNull();
    // A abertura do Slot, depois da Ressurreição.
    for (let ms = 0; girar() === null && ms < 20_000; ms += 10) advance(10);
    expect(total()).toHaveTextContent('126');
    expect(seal()).toBeNull();
    act(() => {
      fireEvent.click(girar()!);
    });
    advance(SLOT_AT.flyEnd - 10);
    // No giro, ainda sem ele: só o lugar, invisível e fora do leitor de tela.
    expect(total()).toHaveTextContent('126');
    expect(seal()).toBeNull();
    expect(held()).toHaveAttribute('aria-hidden', 'true');
    expect(held()).toHaveClass('invisible');
    advance(10);
    expect(held()).toBeNull();
    // Na entrega, o +9 aparece e o total conta até o do motor.
    expect(seal()).toHaveTextContent('+9');
    advance(SLOT_AT.countEnd - SLOT_AT.flyEnd + 50);
    expect(total()).toHaveTextContent('153');
  });

  it('na abertura, só as numéricas da quina do evento acendem, na ordem da quina e no tempo do modelo', () => {
    const m = mount(THEIRS);
    // A quina começa na 2ª vaga: a primeira dela pulsa na hora mesmo assim.
    emit(m, { ...QUINAS, self: { ...QUINAS.self, attackRow: [3, 7, 7, 7, 7, 7] } }, [drawn('p1', prize)]);
    advance(10);
    const lit = [...m.container.querySelectorAll<HTMLElement>('[data-quina-acesa]')];
    expect(lit).toHaveLength(5);
    for (const li of lit) expect(group('Sua fileira de ataque').contains(li)).toBe(true);
    expect(lit.map((li) => li.style.getPropertyValue('--quina-atraso'))).toEqual([0, 1, 2, 3, 4].map((order) => `${order * SLOT_INTRO_AT.pulseStepMs}ms`));
    expect(lit.map((li) => li.style.getPropertyValue('--quina-ms'))).toEqual(Array(5).fill(`${SLOT_INTRO_AT.pulseMs}ms`));
    // Depois da abertura, a cortina sobe e nada mais acende na fileira.
    advance(SLOT_INTRO_MS);
    expect(m.container.querySelectorAll('[data-quina-acesa]')).toHaveLength(0);
  });

  it('com movimento reduzido, o selo e o total mudam em 1 s, direto', () => {
    const m = mount(THEIRS, { prefs: { reduceMotion: true } });
    emit(m, QUINAS, [drawn('p1', prize)]);
    advance(SLOT_INTRO_MS);
    act(() => {
      fireEvent.click(girar()!);
    });
    advance(SLOT_REDUCED.fadeMs - 10);
    expect(total()).toHaveTextContent('126');
    expect(seal()).toBeNull();
    advance(10);
    // Sem contagem: o total já é o do motor.
    expect(seal()).toHaveTextContent('+9');
    expect(total()).toHaveTextContent('153');
  });

  it('o GIRAR do dono: foco, data-sem-pulo e um clique só', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn('p1', prize)]);
    advance(SLOT_INTRO_MS - 10);
    expect(girar()).toBeNull();
    advance(10);
    const button = girar()!;
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('data-sem-pulo');
    act(() => {
      fireEvent.click(button);
    });
    act(() => {
      fireEvent.click(button);
    });
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
    expect(girar()).toBeNull();
  });

  it('o oponente vê "{nome} vai girar…" e nenhum botão', () => {
    const m = mount(THEIRS);
    emit(m, QUINAS, [drawn('p2', nine, 'DEF')]);
    advance(SLOT_INTRO_MS);
    expect(screen.getByText('Duda vai girar…')).toHaveAttribute('role', 'status');
    expect(girar()).toBeNull();
    // O giro é dele: o seu lado não manda o spin.
    advance(SLOT_WAIT_MS + SLOT_AT.end);
    expect(m.connection.spin).not.toHaveBeenCalled();
  });

  it('no replay não há botão nem texto de espera', () => {
    const base = connect(THEIRS);
    function Replay() {
      const snapshot = useSession(base.session);
      return snapshot.state ? <Stage snapshot={snapshot} reducedMotion={false}>{null}</Stage> : null;
    }
    render(<Replay />);
    act(() => base.connection.emitState(stateMessage(scenarioAt(QUINAS).view, { seq: 2, events: [drawn('p2', nine, 'DEF')] })));
    advance(SLOT_INTRO_MS);
    expect(girar()).toBeNull();
    expect(screen.queryByText('Duda vai girar…')).toBeNull();
    act(() => base.connection.emitState(stateMessage(scenarioAt(QUINAS).view, { seq: 3, events: [drawn('p1', nine)] })));
    advance(SLOT_INTRO_MS);
    expect(girar()).toBeNull();
    advance(SLOT_WAIT_MS + SLOT_AT.end);
    expect(base.connection.spin).not.toHaveBeenCalled();
  });

  it('o LuckPanel do Ás sorteado só abre depois da cena', () => {
    const m = mount(THEIRS);
    emit(m, { ...MINE, graveyard: [3, 5], phase: { kind: 'LUCK_SLOT', player: 'p1', card: ACE, resume: { kind: 'ATTACK_MAIN', player: 'p1' } } }, [drawn('p1', ACE)]);
    // Enquanto a cena toca, a escolha não abre e o botão do painel fica travado (a trava curta da batida).
    const choose = () => within(screen.getByRole('region', { name: 'Slot da Sorte' })).getByRole('button', { name: 'Escolher a especial' });
    advance(SLOT_INTRO_MS);
    expect(choose()).toBeDisabled();
    act(() => {
      fireEvent.click(girar()!);
    });
    // O Ás é especial: o giro dele é o mais longo (`SLOT_SPECIAL_AT`).
    advance(SLOT_SPECIAL_AT.end - 50);
    expect(choose()).toBeDisabled();
    expect(screen.queryByRole('dialog')).toBeNull();
    advance(100);
    // Com a mesa quieta, a escolha abre.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('o prêmio que se desfaz', () => {
  const prize: NumCard = { id: 'x-p1-premio-0', kind: 'NUM', value: 9, suit: 'copas' };
  const lost: GameEvent = { type: 'LuckPrizeLost', player: 'p1', row: 'ATK', value: 7, card: prize };
  /** A quina de 7 desfeita (uma das cartas saiu): a `view` já não tem o prêmio. */
  const BROKEN: ViewSpec = { ...QUINAS, self: { ...QUINAS.self, attackRow: [7, 7, 7, 7, 3], luckPrizes: [] } };
  const row = () => group('Sua fileira de ataque');
  const fading = () => document.querySelector<HTMLElement>('[data-selos="p1:ATK"] [data-premio-slot][data-desfazendo]');

  it('o selo esmaece na batida, montado do evento, e some no fim; o total já é o da view', () => {
    const m = mount(QUINAS);
    emit(m, BROKEN, [lost]);
    const seal = fading();
    expect(seal).not.toBeNull();
    expect(seal).toHaveAttribute('aria-hidden', 'true');
    expect(seal).toHaveTextContent('+9');
    // O esmaecer dura a batida, pela variável do CSS (nenhum tempo mora só no CSS).
    expect(seal!.style.getPropertyValue('--desfazer-ms')).toBe(`${BEAT_MS.move}ms`);
    // Só o selo que se desfaz: o prêmio já não conta nem tem selo de verdade.
    expect(within(document.querySelector<HTMLElement>('[data-campo="p1"]')!).queryByRole('group', { name: /Prêmio do Slot da Sorte/ })).toBeNull();
    // 31 + quadra de 7 (7) = 38; × 3.
    expect(row().querySelector('[data-total]')).toHaveTextContent('114');
    advance(BEAT_MS.move + 20);
    expect(fading()).toBeNull();
  });

  it('com movimento reduzido, o selo some sem esmaecer', () => {
    const m = mount(QUINAS, { prefs: { reduceMotion: true } });
    emit(m, BROKEN, [lost]);
    expect(fading()).toBeNull();
    expect(document.querySelector('[data-campo="p1"] [data-premio-slot]')).toBeNull();
    expect(row().querySelector('[data-total]')).toHaveTextContent('114');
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
