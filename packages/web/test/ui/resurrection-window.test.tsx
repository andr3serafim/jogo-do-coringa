// A janela da Ressurreição na mesa (ponto 16, plano do bloco E, Tarefa 6): o painel depois da revelação do Equipar, no lugar da barra,
// e o passo da fileira no cemitério com a troca da última carta, o total de antes e de depois e a fileira protegida pela quadra. A mesa
// é a `PlayTable` sobre uma `Session` de verdade, com `FakeConnection`; toda jogada enviada é conferida contra o motor.
import { applyAction, viewFor, type GameState } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import {
  resurrectProtectedText,
  resurrectReplaceDetail,
  resurrectTotalText,
  RESURRECTION_WINDOW_TEXT,
} from '../../src/model/resurrection-copy.ts';
import { RESURRECT_BOTH_PROTECTED_TEXT } from '../../src/model/blocked-copy.ts';
import { Session } from '../../src/model/session.ts';
import { DEFAULT_PREFS } from '../../src/model/storage.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { roomMessage, seriousViolations } from './support.tsx';

const seat = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

const sessions: Session[] = [];
afterEach(() => {
  for (const session of sessions.splice(0)) session.dispose();
});

function mount(spec: ViewSpec, arrange?: (game: GameState) => void) {
  const { state: game } = scenarioAt(spec);
  arrange?.(game);
  const view = viewFor(game, 'p1');
  const room = roomMessage({ status: 'PLAYING', seats: [seat('p1', 'André'), seat('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(
    connection,
    { now: () => Date.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
    DEFAULT_PREFS,
  );
  sessions.push(session);
  const rendered = render(<PlayTable session={session} />);
  return { game, view, connection, user: userEvent.setup(), ...rendered };
}

const acts = (m: ReturnType<typeof mount>): PlayerAction[] => m.connection.sent.flatMap((s) => (s.type === 'act' ? [s.action] : []));
const panel = () => screen.getByRole('region', { name: 'Janela da Ressurreição' });
const refreshInSameEpoch = (m: ReturnType<typeof mount>) => act(() => {
  m.connection.emitState(stateMessage(viewFor(m.game, 'p1'), { seq: 2, epoch: 1, resync: true }));
});

/** A minha janela: a quadra de 7 no Ataque, as duas fileiras cheias (7 cartas) e um 10 no cemitério. */
const WINDOW: ViewSpec = {
  round: 4,
  phase: { kind: 'RESURRECTION', player: 'p1', next: null },
  self: { attackRow: [2, 3, 4, 7, 7, 7, 7], defenseRow: [2, 3, 4, 5, 6, 8, 9], resurrections: [{ row: 'ATK', value: 7 }] },
  graveyard: [10],
};

describe('a janela da Ressurreição (ponto 16)', () => {
  it('o painel ocupa o lugar da barra, com o texto, Ressuscitar e Guardar, e recebe o foco', () => {
    mount(WINDOW);
    expect(within(panel()).getByText(RESURRECTION_WINDOW_TEXT)).toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: /Ressuscitar/ })).toBeEnabled();
    expect(within(panel()).getByRole('button', { name: 'Guardar' })).toBeEnabled();
    expect(screen.queryByRole('region', { name: 'Ações' })).not.toBeInTheDocument();
    expect(panel()).toHaveFocus();
  });

  it('o Ressuscitar é o quadrado de tinta das especiais, e o Guardar o de papel, do mesmo tamanho (decisoes.md 2026-11-28 (5))', () => {
    mount(WINDOW);
    const resurrect = within(panel()).getByRole('button', { name: /Ressuscitar/ });
    const keep = within(panel()).getByRole('button', { name: 'Guardar' });
    expect(resurrect).toHaveClass('carimbo-tinta', 'carimbo-grande', 'carimbo-botao');
    expect(keep).toHaveClass('carimbo-papel', 'carimbo-grande', 'carimbo-botao');
    // Só a figura: a palavra fica em `sr-only`.
    expect(resurrect.querySelector('svg[data-arte="ressurreicao"]')).not.toBeNull();
    expect(keep.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(within(keep).getByText('Guardar')).toHaveClass('sr-only');
    expect(panel().querySelector('[data-botoes-principais]')).toHaveClass('pc:col-start-2');
  });

  it('Guardar manda PASS', async () => {
    const m = mount(WINDOW);
    await m.user.click(within(panel()).getByRole('button', { name: 'Guardar' }));
    expect(acts(m)).toEqual([{ type: 'PASS' }]);
    expect(applyAction(m.game, 'p1', { type: 'PASS' }).ok).toBe(true);
  });

  it('Ressuscitar abre o cemitério; a fileira mostra a troca e o total, e a protegida não tem botão', async () => {
    const m = mount(WINDOW);
    await m.user.click(within(panel()).getByRole('button', { name: /Ressuscitar/ }));
    const dialog = screen.getByRole('dialog');
    await m.user.click(within(dialog).getAllByRole('button').find((b) => b.closest('li') !== null)!);
    const rows = within(dialog).getByRole('list', { name: 'Fileiras' });
    const defense = within(rows).getByRole('button', { name: /Defesa/ });
    expect(defense).toHaveAccessibleName(`Defesa ${resurrectReplaceDetail(m.view.self.defenseRow[6]!)} · ${resurrectTotalText(37, 38)}`);
    expect(within(rows).queryByRole('button', { name: /Ataque/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText(resurrectProtectedText('ATK', m.view.self.attackRow[6]!))).toBeInTheDocument();
    await m.user.click(defense);
    const sent = acts(m);
    expect(sent).toEqual([{ type: 'RESURRECT', cardId: m.view.graveyard[0]!.id, row: 'DEF' }]);
    expect(applyAction(m.game, 'p1', sent[0]!).ok).toBe(true);
  });

  it('o oponente vê só a espera, sem botões', () => {
    mount({ ...WINDOW, phase: { kind: 'RESURRECTION', player: 'p2', next: null } });
    expect(within(panel()).getByText('Duda formou quadra e decide se ressuscita agora')).toBeInTheDocument();
    expect(within(panel()).queryAllByRole('button')).toHaveLength(0);
  });

  it('sem violações sérias de acessibilidade', async () => {
    const { container } = mount(WINDOW);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('na fase principal, com as duas últimas da quadra, Ressuscitar fica apagado e o balão diz por quê', async () => {
    const m = mount({
      round: 5,
      self: { attackRow: [2, 3, 4, 7, 7, 7, 7], defenseRow: [2, 3, 9, 9, 9, 6, 9], resurrections: [{ row: 'ATK', value: 7 }] },
      graveyard: [10],
    });
    await m.user.click(screen.getByRole('button', { name: /Ressuscitar/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent(RESURRECT_BOTH_PROTECTED_TEXT);
  });
});

describe('Ressurreição S+ na mesa', () => {
  const config = { resurrectSameTurn: true } as const;
  const wild = { id: 'selvagem-do-cemiterio', kind: 'WILD' } as const;

  it('dispensa a oportunidade do Equipar', async () => {
    const m = mount({ ...WINDOW, config });
    await m.user.click(within(panel()).getByRole('button', { name: 'Dispensar' }));
    expect(acts(m)).toEqual([{ type: 'PASS' }]);
  });

  it.each([false, true])('envia a terceira numérica e o Selvagem como Ás com o Roubo selecionado (ressincroniza: %s)', async (refresh) => {
    const m = mount({ ...WINDOW, config, opponent: { attackRow: [8] }, graveyard: [10, wild] }, (game) => {
      game.players[0]!.numericResurrectionProgress = 2;
    });
    await m.user.click(within(panel()).getByRole('button', { name: 'Ressuscitar' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: /Selvagem/ })).not.toBeInTheDocument();
    await m.user.click(dialog.getByRole('button', { name: /10/ }));
    await m.user.click(within(dialog.getByRole('list', { name: 'Fileiras' })).getByRole('button', { name: /Defesa/ }));
    await m.user.click(dialog.getByRole('button', { name: /Selvagem/ }));
    await m.user.click(dialog.getByRole('button', { name: 'Usar como A' }));
    await m.user.click(dialog.getByRole('button', { name: /Roubo.*Ataque/ }));
    await m.user.click(dialog.getByRole('button', { name: /8/ }));
    expect(acts(m)).toEqual([]);
    if (refresh) refreshInSameEpoch(m);
    await m.user.click(dialog.getByRole('button', { name: 'Confirmar coleta' }));
    const sent = acts(m);
    expect(sent).toEqual([{
      type: 'RESURRECT_PLUS',
      numeric: { cardId: m.view.graveyard[0]!.id, row: 'DEF' },
      special: { cardId: wild.id, wildAs: 'A', aceAction: { type: 'STEAL', targetId: m.view.opponent.attackRow[0]!.id, row: 'ATK' } },
    }]);
    expect(applyAction(m.game, 'p1', sent[0]!).ok).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('permite ativar a fusão durante a trava e recolher o Ás gasto que abriu a jogada', async () => {
    const m = mount({ config, self: { hand: ['A', 'A', 'A', 'A', 'WILD'] }, opponent: { defenseBuffs: ['Q'] } }, (game) => {
      game.graveyardBlockedThroughRound = game.round + 3;
    });
    const hand = document.querySelector('[data-mao]')!;
    const chosen = m.view.self.hand[3]!;
    await m.user.click(hand.querySelector(`[data-card-id="${chosen.id}"] button`) ?? hand.querySelector(`[data-card-id="${chosen.id}"]`)!);
    await m.user.click(screen.getByRole('button', { name: /Fundir três Ases/ }));
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name: /A de copas/ }));
    await m.user.click(dialog.getByRole('button', { name: 'Armadilha' }));
    await m.user.click(dialog.getByRole('button', { name: /Q.*Defesa/ }));
    await m.user.click(dialog.getByRole('button', { name: 'Confirmar fusão' }));
    const sent = acts(m);
    expect(sent).toEqual([{
      type: 'FUSE_ACES', aceIds: [chosen.id, m.view.self.hand[1]!.id, m.view.self.hand[2]!.id],
      special: { cardId: chosen.id, aceAction: { type: 'TRAP', targetId: m.view.opponent.defenseBuffs[0]!.id } },
    }]);
    expect(applyAction(m.game, 'p1', sent[0]!).ok).toBe(true);
  });

  it.each([false, true])('funde o Selvagem com dois dos três Ases e recolhe o Selvagem como Q (ressincroniza: %s)', async (refresh) => {
    const m = mount({ config, self: { hand: ['A', 'A', 'A', 'WILD'] } });
    const [first, second, , wild] = m.view.self.hand;
    const opener = within(document.querySelector<HTMLElement>('[data-mao]')!).getByRole('button', { name: /Selvagem/ });
    opener.focus();
    await m.user.keyboard('{Enter}');
    await m.user.click(screen.getByRole('button', { name: /como A: Fundir três Ases/ }));
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name: /Selvagem/ }));
    await m.user.click(dialog.getByRole('button', { name: 'Usar como Q' }));
    expect(dialog.getByRole('button', { name: 'Confirmar fusão' })).toHaveFocus();
    expect(dialog.queryByText(/volta ao cemitério/)).not.toBeInTheDocument();
    if (refresh) refreshInSameEpoch(m);
    await m.user.keyboard('{Enter}');

    const sent = acts(m);
    expect(sent).toEqual([{
      type: 'FUSE_ACES', aceIds: [first!.id, second!.id, wild!.id],
      special: { cardId: wild!.id, wildAs: 'Q' },
    }]);
    const applied = applyAction(m.game, 'p1', sent[0]!);
    expect(applied.ok && viewFor(applied.state, 'p1').self.defenseBuffs.map(({ id }) => id)).toEqual([wild!.id]);
  });

  it('oferece todas as composições legais para o Ás tocado e atualiza os gastos possíveis', async () => {
    const m = mount({ config, self: { hand: ['A', 'A', 'A', 'WILD'] }, graveyard: [{ id: 'j-da-pilha', kind: 'J', suit: 'copas' }] });
    const [, second, chosen, wild] = m.view.self.hand;
    await m.user.click(document.querySelector(`[data-mao] [data-card-id="${chosen!.id}"]`)!);
    await m.user.click(screen.getByRole('button', { name: 'Fundir três Ases' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('radio', { name: '3 Ases' })).toBeChecked();
    expect(dialog.queryByRole('button', { name: /Selvagem/ })).not.toBeInTheDocument();
    await m.user.click(dialog.getByRole('button', { name: 'J de copas' }));
    expect(dialog.getByRole('button', { name: 'Confirmar fusão' })).toBeEnabled();
    await m.user.click(dialog.getByRole('radio', { name: '2 Ases e 1 Selvagem' }));
    expect(dialog.getByRole('button', { name: /Selvagem/ })).toBeInTheDocument();
    await m.user.click(dialog.getByRole('button', { name: 'Confirmar fusão sem especial' }));
    expect(acts(m)).toEqual([{ type: 'FUSE_ACES', aceIds: [chosen!.id, second!.id, wild!.id] }]);
  });

  it.each([
    { card: { id: 'j-da-pilha', kind: 'J', suit: 'copas' } as const, name: 'J de copas', reason: 'Os Bônus de Ataque estão cheios.' },
    { card: { id: 'a-da-pilha', kind: 'A', suit: 'copas' } as const, name: 'A de copas', reason: 'O Ás está sem alvo para Armadilha ou Roubo.' },
  ])('explica antes da fusão quando a carta $name retorna à pilha', async ({ card, name, reason }) => {
    const m = mount({ config: { ...config, buffLimit: 1 }, self: { hand: ['A', 'A', 'A'], attackBuffs: ['J'] }, graveyard: [card] });
    const first = m.view.self.hand[0]!;
    await m.user.click(document.querySelector(`[data-mao] [data-card-id="${first.id}"]`)!);
    await m.user.click(screen.getByRole('button', { name: 'Fundir três Ases' }));
    const dialog = within(screen.getByRole('dialog'));
    await m.user.click(dialog.getByRole('button', { name }));
    expect(dialog.getByRole('button', { name: 'Confirmar fusão' })).toHaveAccessibleDescription(`${reason} A especial volta ao cemitério, consome a oportunidade e inicia a trava.`);
    expect(acts(m)).toEqual([]);
  });
});
