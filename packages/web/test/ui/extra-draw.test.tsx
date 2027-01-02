// A Compra extra na mesa (regras 20): o botão do turno, a fileira da numérica comprada, a escolha da especial e o que o oponente vê. A mesa é a
// `PlayTable` sobre uma `Session` de verdade, com `FakeConnection` e timers falsos (`anim-harness`).
import { applyAction, type NumCard, type SpecialCard } from '@coringa/engine';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PACE_MS, type PlayerAction } from '@coringa/protocol';
import { EXTRA_AT, EXTRA_NOTE_MS } from '../../src/model/extra-motion.ts';
import { advance, banner, cleanup, emit, HIT, MINE, mount } from './anim-harness.tsx';
import { seriousViolations } from './support.tsx';
import { scenarioAt, type ViewSpec } from '../fixtures.ts';

afterEach(cleanup);

const nine: NumCard = { id: 'nove-comprado', kind: 'NUM', value: 9, suit: 'copas' };
const wild: SpecialCard = { id: 'selvagem-comprado', kind: 'WILD' };
const acts = (m: ReturnType<typeof mount>): PlayerAction[] => m.connection.sent.flatMap((s) => (s.type === 'act' ? [s.action] : []));

/** O meu turno, sem a iniciativa, com a trinca de 7 que vale uma compra. */
const TRIO: ViewSpec = {
  ...MINE,
  initiative: 'opponent',
  self: { ...MINE.self, attackRow: [7, 7, 7], extraDraws: [{ row: 'ATK', value: 7 }] },
};
const bought = (card: NumCard | SpecialCard, player: 'p1' | 'p2' = 'p1', self: ViewSpec['self'] = {}): ViewSpec => ({
  ...TRIO,
  self: { ...TRIO.self, extraDraws: [], ...self },
  phase: { kind: 'LUCK_SLOT', player, card, resume: { kind: 'ATTACK_MAIN', player }, source: 'EXTRA_DRAW' },
});

/** Os botões da escolha da numérica: as fileiras e, com as duas cheias, o Descartar. */
const destinations = () => within(within(screen.getByRole('dialog')).getByRole('list', { name: 'Destinos' })).getAllByRole('button');
/** O que a janela mostra escrito: sem o que é só do leitor de tela e sem a carta, que é desenho. */
const written = (): string[] => {
  const copy = screen.getByRole('dialog').cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.sr-only, [data-card-id], [data-selo-barrado]').forEach((el) => el.remove());
  const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walk.nextNode()) if (walk.currentNode.textContent!.trim() !== '') texts.push(walk.currentNode.textContent!.trim());
  return texts;
};

describe('Compra extra', () => {
  it('o botão aparece no meu turno só com a trinca que vale, e manda EXTRA_DRAW', async () => {
    const m = mount(TRIO);
    await m.user.click(screen.getByRole('button', { name: /^Compra extra/ }));
    expect(acts(m)).toEqual([{ type: 'EXTRA_DRAW' }]);
    expect(applyAction(m.game, 'p1', acts(m)[0]!).ok).toBe(true);
  });

  it('sem a compra, não há botão', () => {
    mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    expect(screen.queryByRole('button', { name: /^Compra extra/ })).not.toBeInTheDocument();
  });

  describe('a janela depois do Equipar (regras 24)', () => {
    const WINDOW: ViewSpec = { ...TRIO, round: 4, phase: { kind: 'EXTRA_DRAW', player: 'p1' } };
    const region = () => screen.getByRole('region', { name: 'Compra extra' });

    it.each([
      ['Compra extra', { type: 'EXTRA_DRAW' }],
      ['Dispensar', { type: 'PASS' }],
    ] as const)('o painel ocupa o lugar da barra, recebe o foco, e "%s" manda a jogada', async (label, action) => {
      const m = mount(WINDOW);
      expect(region()).toHaveFocus();
      expect(region()).toHaveTextContent('Sua trinca vale 1 carta do monte. Compre agora, ou a oportunidade se perde.');
      await m.user.click(within(region()).getByRole('button', { name: label }));
      expect(acts(m)).toEqual([action]);
      expect(applyAction(m.game, 'p1', action).ok).toBe(true);
    });

    it('os botões só destravam quando a luz da trinca chega ao monte', () => {
      const m = mount({ ...WINDOW, phase: { kind: 'EQUIP' }, self: { ...TRIO.self, extraDraws: [] } });
      emit(m, WINDOW, [{ type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards: m.game.players[0]!.attackRow }]);
      advance(PACE_MS.ExtraDrawEarned! - 50);
      expect(within(region()).getByRole('button', { name: 'Compra extra' })).toBeDisabled();
      advance(1_000);
      expect(within(region()).getByRole('button', { name: 'Compra extra' })).toBeEnabled();
    });

    it('quem espera vê a frase, sem botões', () => {
      mount({ ...WINDOW, initiative: 'self', self: MINE.self, phase: { kind: 'EXTRA_DRAW', player: 'p2' } });
      expect(region()).toHaveTextContent('Duda formou trinca e decide se usa a Compra extra');
      expect(within(region()).queryAllByRole('button')).toHaveLength(0);
    });
  });

  it('a numérica pede a fileira, com o total de cada uma, e o toque manda PLACE_EXTRA', async () => {
    const m = mount(bought(nine));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('heading', { name: 'Compra extra' })).toBeInTheDocument();
    expect(dialog.getByText('Você comprou 9♥. Escolha a fileira dela.')).toBeInTheDocument();
    const rows = destinations();
    expect(rows).toHaveLength(2);
    await m.user.click(rows[1]!);
    expect(acts(m)).toEqual([{ type: 'PLACE_EXTRA', row: 'DEF' }]);
    expect(applyAction(m.game, 'p1', acts(m)[0]!).ok).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('com as duas cheias, o nome de cada fileira diz a carta que sai e o total; a protegida pela quadra fica barrada e explica no toque', async () => {
    const m = mount(bought(nine, 'p1', { attackRow: [7, 7, 7, 8, 2, 3, 4], defenseRow: [8, 2, 3, 5, 5, 5, 5] }));
    const [attack, defense] = destinations();
    expect(attack).toHaveAccessibleName(/^Ataque no lugar de 4., que vai ao cemitério · total \d+ → \d+$/);
    expect(defense).toHaveAccessibleName(/^Defesa .*5., é da quadra e não sai$/);
    expect(defense).toHaveAttribute('aria-disabled', 'true');
    await m.user.click(defense!);
    expect(acts(m)).toEqual([]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  describe('descartar a comprada (regras 29)', () => {
    const FULL: ViewSpec['self'] = { attackRow: [7, 7, 7, 8, 2, 3, 9], defenseRow: [8, 2, 3, 5, 5, 4, 6] };

    it('com as duas cheias, o Descartar diz o que acontece, e o toque manda DISCARD_EXTRA', async () => {
      const m = mount(bought(nine, 'p1', FULL));
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByText('Você comprou 9♥. Escolha a fileira dela ou descarte.')).toBeInTheDocument();
      expect(destinations()).toHaveLength(3);
      await m.user.click(dialog.getByRole('button', { name: 'Descartar 9♥ vai ao cemitério, e nada muda na mesa' }));
      expect(acts(m)).toEqual([{ type: 'DISCARD_EXTRA' }]);
      expect(applyAction(m.game, 'p1', acts(m)[0]!).ok).toBe(true);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('o painel de baixo fala do descarte só ao leitor de tela', async () => {
      const m = mount(bought(nine, 'p1', FULL));
      await m.user.keyboard('{Escape}');
      const panel = within(screen.getByRole('region', { name: 'Compra extra' }));
      expect(panel.getByText('Você comprou 9♥. Escolha a fileira dela ou descarte.')).toHaveClass('sr-only');
    });

    it('a janela não traz texto explicativo: só os nomes, com a arte de cada destino (autor, 2027-01-02)', () => {
      mount(bought(nine, 'p1', FULL));
      expect(written()).toEqual(['Compra extra', 'Fechar', 'Ataque', 'Defesa', 'Descartar']);
      expect(destinations().map((button) => button.querySelector('svg')?.getAttribute('data-arte'))).toEqual(['espada-de-prata', 'escudo-azul', 'lapide']);
    });

    it('com a última de uma fileira na quadra, o Descartar segue livre ao lado dela', () => {
      mount(bought(nine, 'p1', { ...FULL, defenseRow: [8, 2, 3, 5, 5, 5, 5] }));
      expect(destinations().map((button) => button.getAttribute('aria-disabled'))).toEqual([null, 'true', null]);
      expect(written()).toEqual(['Compra extra', 'Fechar', 'Ataque', 'Defesa', 'Descartar']);
    });

    it.each([
      ['com vaga numa fileira', bought(nine, 'p1', { ...FULL, defenseRow: [8] })],
      ['numa sala de antes das regras 29', { ...bought(nine, 'p1', FULL), config: { extraDrawDiscard: undefined } }],
    ])('%s, não há Descartar', (_, spec) => {
      mount(spec);
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByText('Você comprou 9♥. Escolha a fileira dela.')).toBeInTheDocument();
      expect(dialog.queryByRole('button', { name: /^Descartar/ })).not.toBeInTheDocument();
    });

    it('a descartada voa do centro ao cemitério, e a faixa não diz que ela não coube', () => {
      const m = mount(bought(nine, 'p1', FULL));
      emit(m, { ...TRIO, self: { ...TRIO.self, extraDraws: [], ...FULL } }, [{ type: 'ExtraPlaced', player: 'p1', card: nine }]);
      advance(10);
      expect(m.container.querySelectorAll('[data-voo-especial-recolhida]')).toHaveLength(1);
      expect(banner(m.container)!.getAttribute('data-faixa')).toMatch(/9♥.*foi ao cemitério/);
      expect(banner(m.container)!.getAttribute('data-faixa')).not.toMatch(/não coube/);
    });
  });

  it('o painel reabre a escolha fechada', async () => {
    const m = mount(bought(nine));
    await m.user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await m.user.click(within(screen.getByRole('region', { name: 'Compra extra' })).getByRole('button', { name: 'Usar a carta' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('o Selvagem comprado pergunta o papel e é usado na hora', async () => {
    const m = mount(bought(wild));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('heading', { name: 'Compra extra' })).toBeInTheDocument();
    expect(dialog.queryByText(/Slot da Sorte/)).not.toBeInTheDocument();
    await m.user.click(dialog.getByRole('button', { name: /Selvagem/ }));
    await m.user.click(dialog.getByRole('button', { name: 'Usar como J' }));
    expect(acts(m)).toEqual([{ type: 'USE_LUCK_SPECIAL', special: { cardId: wild.id, wildAs: 'J' } }]);
    expect(applyAction(m.game, 'p1', acts(m)[0]!).ok).toBe(true);
  });

  it('o oponente vê a carta comprada e a espera, sem botões', () => {
    mount(bought(nine, 'p2'));
    const panel = within(screen.getByRole('region', { name: 'Compra extra' }));
    expect(panel.getByText('Duda comprou 9♥ na Compra extra e decide a fileira dela.')).toBeInTheDocument();
    expect(panel.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a faixa diz quem comprou e a carta, e a escolha abre depois dela', () => {
    const m = mount(TRIO);
    emit(m, bought(nine), [{ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: nine }]);
    advance(10);
    expect(banner(m.container)!.getAttribute('data-faixa')).toMatch(/Compra extra.*9♥/);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    advance(3_000);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('a carta comprada aparece grande no centro, dos dois lados, e voa de lá até a fileira escolhida', () => {
    const m = mount(TRIO);
    emit(m, bought(nine), [{ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: nine }]);
    advance(10);
    expect(m.container.querySelector('[data-momento]')).toHaveTextContent('9');
    advance(PACE_MS.ExtraDrawn!);
    expect(m.container.querySelector('[data-momento]')).toBeNull();
    const placed: ViewSpec = { ...TRIO, self: { ...TRIO.self, extraDraws: [] } };
    emit(m, placed, [{ type: 'ExtraPlaced', player: 'p1', card: nine, row: 'DEF' }]);
    advance(10);
    expect(m.container.querySelectorAll('[data-voo-especial-recolhida]')).toHaveLength(1);
    advance(PACE_MS.ExtraPlaced!);
    expect(m.container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
  });

  it('com movimento reduzido, a carta aparece parada no centro e não voa', () => {
    const m = mount(TRIO, { prefs: { reduceMotion: true } });
    emit(m, bought(nine), [{ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: nine }]);
    advance(10);
    expect(m.container.querySelector('[data-momento]')).toHaveTextContent('9');
    advance(PACE_MS.ExtraDrawn!);
    emit(m, { ...TRIO, self: { ...TRIO.self, extraDraws: [] } }, [{ type: 'ExtraPlaced', player: 'p1', card: nine, row: 'DEF' }]);
    advance(10);
    expect(m.container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
  });

  it('a comprada que não coube deixa a lápide como estava até chegar nela', () => {
    const m = mount(TRIO);
    const pile = () => m.container.querySelector('[data-cemiterio] [data-numero]')!.textContent;
    const before = Number(pile());
    const spec: ViewSpec = { ...TRIO, self: { ...TRIO.self, extraDraws: [] }, graveyard: [...TRIO.graveyard!, 9] };
    const card = scenarioAt(spec).view.graveyard.at(-1) as NumCard;
    emit(m, spec, [{ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card }, { type: 'ExtraPlaced', player: 'p1', card }]);
    advance(PACE_MS.ExtraDrawn! + 100);
    expect(Number(pile())).toBe(before);
    advance(PACE_MS.ExtraPlaced!);
    expect(Number(pile())).toBe(before + 1);
    // A carta de verdade já aparece com a chegada, sem outra espera.
    expect(m.container.querySelector(`[data-cemiterio] [data-card-id="${card.id}"]`)).not.toHaveAttribute('data-entra');
  });

  /** A trinca se forma: as três cartas da fileira de Ataque. */
  const form = (m: ReturnType<typeof mount>) => {
    const cards = m.game.players.find((p) => p.id === 'p1')!.attackRow;
    emit(m, TRIO, [{ type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards }]);
    advance(10);
  };
  const button = () => screen.queryByRole('button', { name: /^Compra extra/ });

  it('a trinca que se forma brilha, solta os fios de luz e só então libera o botão, em até 2 s', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    form(m);
    expect(m.container.querySelectorAll('[data-fx-overlay="trio"]')).toHaveLength(3);
    expect(m.container.querySelector('[data-fios-trinca]')).toBeInTheDocument();
    expect(button()).not.toBeInTheDocument();
    advance(EXTRA_AT.rise);
    expect(m.container.querySelectorAll('[data-fio-carta]')).toHaveLength(3);
    advance(EXTRA_AT.end - EXTRA_AT.rise);
    expect(EXTRA_AT.end).toBeLessThanOrEqual(2_000);
    expect(m.container.querySelector('[data-fios-trinca], [data-fx-overlay="trio"]')).toBeNull();
    expect(button()).toBeEnabled();
    expect(button()!.querySelector('[data-luz-especial]')).toBeInTheDocument();
  });

  it('quando o fio chega ao monte, abre o "Compra extra +1" de quem ganhou, que passa do fim da batida e some', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    const note = () => m.container.querySelector('[data-ganho-compra]');
    form(m);
    advance(EXTRA_AT.deck - 50);
    expect(note()).toBeNull();
    advance(100);
    expect(note()).toHaveTextContent('Compra extra +1');
    advance(EXTRA_AT.end - EXTRA_AT.deck + 200);
    expect(button()).toBeEnabled();
    expect(note()).toBeInTheDocument();
    advance(EXTRA_NOTE_MS);
    expect(note()).toBeNull();
  });

  it('numa sala de antes da janela (regras 23), a do Equipar mostra os efeitos na hora, e o botão vem na minha vez, sem repetir nada', () => {
    const theirs: ViewSpec = { ...TRIO, phase: 'WAITING' };
    const m = mount({ ...theirs, self: { ...theirs.self, extraDraws: [] } });
    const cards = m.game.players.find((p) => p.id === 'p1')!.attackRow;
    const note = () => m.container.querySelector('[data-ganho-compra]');
    emit(m, theirs, [{ type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards }]);
    advance(EXTRA_AT.rise + 10);
    expect(m.container.querySelector('[data-fios-trinca]')).toBeInTheDocument();
    advance(EXTRA_AT.end - EXTRA_AT.rise);
    expect(note()).toHaveTextContent('Compra extra +1');
    expect(button()).not.toBeInTheDocument();
    // A jogada do oponente não tira o aviso antes da hora.
    emit(m, theirs, [HIT]);
    advance(100);
    expect(note()).toBeInTheDocument();
    advance(EXTRA_NOTE_MS);
    expect(note()).toBeNull();
    expect(button()).not.toBeInTheDocument();
    emit(m, TRIO, [{ type: 'TurnStarted', player: 'p1' }]);
    advance(10);
    expect(m.container.querySelector('[data-fios-trinca], [data-ganho-compra]')).toBeNull();
    advance(5_000);
    expect(button()).toBeEnabled();
  });

  it('a trinca que o oponente desfaz logo depois leva o aviso, também o que ainda ia abrir', () => {
    const theirs: ViewSpec = { ...TRIO, phase: 'WAITING' };
    const broken: ViewSpec = { ...theirs, self: { ...theirs.self, attackRow: [7, 7], extraDraws: [] } };
    for (const wait of [300, EXTRA_AT.end]) {
      const m = mount({ ...theirs, self: { ...theirs.self, extraDraws: [] } });
      const cards = m.game.players.find((p) => p.id === 'p1')!.attackRow;
      emit(m, theirs, [{ type: 'ExtraDrawEarned', player: 'p1', row: 'ATK', value: 7, cards }]);
      advance(wait);
      emit(m, broken, [HIT]);
      for (let t = 0; t < 3_000; t += 100) {
        advance(100);
        expect(m.container.querySelector('[data-ganho-compra]')).toBeNull();
      }
      m.unmount();
    }
  });

  it('usar a compra tira o aviso', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    form(m);
    advance(EXTRA_AT.end);
    expect(m.container.querySelector('[data-ganho-compra]')).toBeInTheDocument();
    emit(m, bought(nine), [{ type: 'ExtraDrawn', player: 'p1', row: 'ATK', value: 7, card: nine }]);
    advance(10);
    expect(m.container.querySelector('[data-ganho-compra]')).toBeNull();
    advance(100);
    expect(m.container.querySelector('[data-ganho-compra]')).toBeNull();
  });

  it('três trincas no mesmo Equipar (regras 22): o ritmo encolhe, e cada uma chega ao monte e abre o seu aviso', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    const cards = m.game.players.find((p) => p.id === 'p1')!.attackRow;
    const trios = ([7, 5, 3] as const).map((value) => ({ row: 'ATK' as const, value }));
    emit(m, { ...TRIO, self: { ...TRIO.self, extraDraws: trios } }, [
      // Com o resto do passo, as três trincas passam do teto do ritmo.
      HIT,
      { type: 'TurnStarted', player: 'p1' },
      ...trios.map((trio) => ({ type: 'ExtraDrawEarned' as const, player: 'p1' as const, ...trio, cards })),
    ]);
    const notes = new Set<Element>();
    for (let t = 0; t < 8_000; t += 20) {
      advance(20);
      const note = m.container.querySelector('[data-ganho-compra]');
      if (note) notes.add(note);
    }
    expect(notes.size).toBe(3);
    expect(button()).toBeEnabled();
  });

  it('a trinca do oponente não abre o aviso; o pulo mostra o meu na hora', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } });
    const cards = m.game.players.find((p) => p.id === 'p1')!.attackRow;
    emit(m, { ...TRIO, self: { ...TRIO.self, extraDraws: [] } }, [{ type: 'ExtraDrawEarned', player: 'p2', row: 'ATK', value: 7, cards }]);
    advance(2_000);
    expect(m.container.querySelector('[data-ganho-compra]')).toBeNull();
    form(m);
    fireEvent.click(m.container.querySelector('[data-palco]')!);
    advance(20);
    expect(m.container.querySelector('[data-ganho-compra]')).toBeInTheDocument();
    expect(button()).toBeEnabled();
  });

  it('com movimento reduzido, as cartas acendem sem fios, e o botão não tem a luz que gira', () => {
    const m = mount({ ...TRIO, self: { ...TRIO.self, extraDraws: [] } }, { prefs: { reduceMotion: true } });
    form(m);
    expect(m.container.querySelector('[data-fios-trinca]')).toBeNull();
    advance(2_000);
    expect(button()).toBeEnabled();
    expect(button()!.querySelector('[data-luz-especial]')).toBeNull();
  });

  it.each([
    ['na escolha da fileira', bought(nine)],
    ['na escolha com o Descartar', bought(nine, 'p1', { attackRow: [7, 7, 7, 8, 2, 3, 9], defenseRow: [8, 2, 3, 5, 5, 4, 6] })],
    ['na escolha com uma fileira barrada', bought(nine, 'p1', { attackRow: [7, 7, 7, 8, 2, 3, 9], defenseRow: [8, 2, 3, 5, 5, 5, 5] })],
    ['na janela do Equipar', { ...TRIO, round: 4, phase: { kind: 'EXTRA_DRAW', player: 'p1' } } satisfies ViewSpec],
  ])('sem violações sérias de acessibilidade %s', async (_, spec) => {
    const m = mount(spec);
    // O axe espera por timers de verdade.
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });
});
