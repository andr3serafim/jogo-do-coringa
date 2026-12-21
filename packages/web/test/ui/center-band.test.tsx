// A faixa do centro (bloco D dos pontos do playtest, ponto 14; spec do playtest §6.2): o monte e o cemitério no meio, lado a lado, com a
// situação da rodada à esquerda e o treino à direita. O cemitério é uma lápide, com a carta do topo encostada (a poeira da que chega é do
// `Leaving`: `leaving.test.tsx`).
// A estrutura de acessibilidade do cemitério (o nome, o texto visível, o botão que cobre a caixa) segue testada no `table.test.tsx`.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import type { ClockFace } from '../../src/model/clock.ts';
import { CenterBand, type CenterBandProps } from '../../src/ui/table/CenterBand.tsx';
import { scenarioAt, type ViewSpec } from '../fixtures.ts';

const DRAFT: ViewSpec = {
  round: 7,
  self: { hp: 187, hand: ['K'], attackRow: [8, 4], defenseRow: [3, 6] },
  opponent: { hp: 214, hand: ['A'], attackRow: [6, 9], defenseRow: [5, 7] },
  graveyard: [3, 5, 8],
};

const viewOf = (graveyard: ViewSpec['graveyard']) => scenarioAt({ ...DRAFT, graveyard }).view;

function band(extra: Partial<CenterBandProps> = {}) {
  const props: CenterBandProps = {
    view: viewOf(DRAFT.graveyard),
    names: { self: 'André', opponent: 'Duda' },
    face: null,
    live: { id: 0, text: '' },
    ...extra,
  };
  return { props, ...render(<CenterBand {...props} />) };
}

const region = () => screen.getByRole('region', { name: 'Situação da rodada' });
const grave = () => region().querySelector('[data-cemiterio]')!;

describe('faixa do centro: o arranjo', () => {
  it('com o carimbo da consulta (abaixo do PC), ele flutua à esquerda, fora das colunas, e o aviso do relógio passa para a direita', () => {
    const face = { kind: 'TURN', seconds: 0, urgent: false, expired: true, mine: true, pausedTurnSeconds: null } as unknown as ClockFace;
    band({ face, guide: <button type="button">consulta</button> });
    const [left, , , right] = [...region().children].filter((el) => !el.hasAttribute('data-anuncio'));
    expect(left).not.toHaveTextContent('Tempo esgotado');
    expect(left).not.toContainElement(screen.getByRole('button', { name: 'consulta' }));
    expect(right).toHaveTextContent('Tempo esgotado');
  });

  it('sem o carimbo, o aviso do relógio segue à esquerda', () => {
    const face = { kind: 'TURN', seconds: 0, urgent: false, expired: true, mine: true, pausedTurnSeconds: null } as unknown as ClockFace;
    band({ face });
    const columns = [...region().children].filter((el) => !el.hasAttribute('data-anuncio'));
    expect(columns[0]).toHaveTextContent('Tempo esgotado');
  });

  it('três colunas: a situação da rodada, o monte e o cemitério no meio, e o treino à direita', () => {
    band({ training: 'medio' });
    const columns = [...region().children].filter((el) => !el.hasAttribute('data-anuncio'));
    expect(columns).toHaveLength(3);
    expect(columns[0]).toHaveTextContent('Ataque · sua vez');
    expect(columns[1]!.querySelector('[data-monte]')).not.toBeNull();
    expect(columns[1]!.querySelector('[data-cemiterio]')).not.toBeNull();
    expect(columns[2]).toHaveTextContent(/Treino · Médio/);
    // O monte vem antes do cemitério, lado a lado.
    const [first, second] = [...columns[1]!.children];
    expect(first).toHaveAttribute('data-monte');
    expect(second).toHaveAttribute('data-cemiterio');
  });

  it('online (sem treino nem replay), a coluna da direita fica vazia, e o centro segue no centro', () => {
    band();
    const columns = [...region().children].filter((el) => !el.hasAttribute('data-anuncio'));
    expect(columns).toHaveLength(3);
    expect(columns[2]!.textContent).toBe('');
  });
});

describe('faixa do centro: o monte', () => {
  const pile = () => region().querySelector('[data-monte]')!;

  it('é uma pilha de até três versos, só desenho, com o número na fonte de texto', () => {
    const { props } = band();
    expect(props.view.deckCount).toBeGreaterThan(3);
    expect(pile().querySelectorAll('[data-monte-verso]')).toHaveLength(3);
    expect(pile().querySelector('.monte-pilha')).toHaveAttribute('aria-hidden', 'true');
    const number = within(pile() as HTMLElement).getByText(String(props.view.deckCount));
    expect(number).toHaveAttribute('data-numero');
    expect(number.className).toContain('tabular-nums');
    expect(number.className).toContain('font-texto');
  });

  it('a pilha encolhe com o monte: duas, uma, e o contorno vazio', () => {
    const view = viewOf(DRAFT.graveyard);
    for (const [deckCount, layers] of [
      [2, 2],
      [1, 1],
      [0, 0],
    ] as const) {
      const { unmount } = band({ view: { ...view, deckCount } });
      expect(pile().querySelectorAll('[data-monte-verso]')).toHaveLength(layers);
      if (deckCount === 0) expect(pile().querySelector('[data-monte-vazio]')).not.toBeNull();
      else expect(pile().querySelector('[data-monte-vazio]')).toBeNull();
      unmount();
    }
  });
});

describe('faixa do centro: a lápide', () => {
  it('mostra a fachada do Mausoléu com a contagem apenas no nome acessível', async () => {
    const view = viewOf(DRAFT.graveyard);
    view.mausoleum = { permanentOwner: view.me };
    const open = vi.fn();
    band({ view, onOpenGraveyard: open });
    expect(grave()).toHaveAttribute('data-mausoleu');
    const button = screen.getByRole('button', { name: /^Mausoléu 3, a de cima é 8/ });
    expect(grave().querySelector('[data-arte-mausoleu]')).toHaveAttribute('aria-hidden', 'true');
    expect(grave().querySelectorAll('[data-card-id]')).toHaveLength(1);
    expect(grave().querySelector('[data-numero]')).toBeNull();
    await userEvent.click(button);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('a pilha só é Mausoléu para o dono: o do oponente, permanente ou temporário, deixa o Cemitério de quem vê', () => {
    const view = viewOf(DRAFT.graveyard);
    view.config = { ...view.config, resurrectSameTurn: true };
    view.mausoleum = { permanentOwner: view.opponent.id };
    view.opponent = { ...view.opponent, temporaryMausoleumThroughRound: view.round, collectionBlockedThroughRound: view.round + 3 };
    const { unmount } = band({ view, onOpenGraveyard: vi.fn() });
    expect(grave()).not.toHaveAttribute('data-mausoleu');
    expect(grave()).not.toHaveAttribute('data-coleta-bloqueada');
    expect(screen.getByRole('button', { name: /^Cemitério 3/ })).not.toHaveAttribute('aria-disabled');
    unmount();
    band({ view: { ...view, mausoleum: { permanentOwner: null }, self: { ...view.self, temporaryMausoleumThroughRound: view.round } }, onOpenGraveyard: vi.fn() });
    expect(grave()).toHaveAttribute('data-mausoleu');
  });

  it('a pilha travada mostra o selo do cadeado; a livre, não', () => {
    const view = viewOf(DRAFT.graveyard);
    view.config = { ...view.config, resurrectSameTurn: true };
    const { unmount } = band({ view, onOpenGraveyard: vi.fn() });
    expect(grave().querySelector('[data-selo-barrado]')).toBeNull();
    unmount();
    band({ view: { ...view, self: { ...view.self, collectionBlockedThroughRound: view.round } }, onOpenGraveyard: vi.fn() });
    expect(grave().querySelector('[data-selo-barrado]')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each(['Cemitério', 'Mausoléu'])('explica a trava do %s por clique e Enter e volta a consultar quando libera', async (pileName) => {
    const user = userEvent.setup();
    const view = viewOf(DRAFT.graveyard);
    if (pileName === 'Mausoléu') view.mausoleum = { permanentOwner: view.me };
    view.config = { ...view.config, resurrectSameTurn: true };
    view.self = { ...view.self, collectionBlockedThroughRound: 9 };
    const open = vi.fn();
    const { props, rerender } = band({ view, onOpenGraveyard: open });
    const reason = /bloqueada até o fim da rodada 9/i;
    const button = screen.getByRole('button', { name: new RegExp(`^${pileName} 3.*${reason.source}`, 'i') });
    expect(grave()).toHaveAttribute('data-coleta-bloqueada');
    await user.click(button);
    expect(open).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent(reason);
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-tipo="balao"]')).toBeNull();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent(reason);
    expect(open).not.toHaveBeenCalled();

    rerender(<CenterBand {...props} view={{ ...view, round: 10 }} />);
    expect(button).not.toHaveAttribute('aria-disabled');
    expect(document.querySelector('[data-tipo="balao"]')).toBeNull();
    await user.click(button);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('reserva a explicação da trava para a interação com a pilha', () => {
    const view = viewOf(DRAFT.graveyard);
    view.config = { ...view.config, resurrectSameTurn: true };
    view.self = { ...view.self, collectionBlockedThroughRound: 9 };
    band({ view, onOpenGraveyard: vi.fn() });
    expect(screen.queryByText('Bloqueado até o fim da rodada 9')).not.toBeInTheDocument();
    expect(within(grave() as HTMLElement).getByText('3')).toBeInTheDocument();
  });

  it('barra a consulta com o estado novo enquanto a animação ainda mostra a lápide anterior', async () => {
    const before = scenarioAt({ ...DRAFT, config: { resurrectSameTurn: true } }).view;
    const view = { ...before, self: { ...before.self, collectionBlockedThroughRound: 9 } };
    const open = vi.fn();
    render(
      <AnimContext.Provider value={{ ...IDLE_ANIM, mausoleum: 'charging', mausoleumBefore: before }}>
        <CenterBand view={view} names={{ self: 'André', opponent: 'Duda' }} face={null} live={{ id: 0, text: '' }} onOpenGraveyard={open} />
      </AnimContext.Provider>,
    );
    expect(grave()).toHaveAttribute('data-lapide');
    const button = within(grave() as HTMLElement).getByRole('button', { name: /bloqueada até o fim da rodada 9/ });
    await userEvent.click(button);
    expect(open).not.toHaveBeenCalled();
    expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent(/bloqueada até o fim da rodada 9/);
  });
  it('o cemitério é a lápide, com as rachas desenhadas e a carta do topo encostada (a primeira filha, só desenho com o botão)', () => {
    const { props } = band({ onOpenGraveyard: vi.fn() });
    expect(grave()).toHaveAttribute('data-lapide');
    expect(grave().className).toContain('lapide');
    expect(grave().querySelector('svg[data-rachas]')).toHaveAttribute('aria-hidden', 'true');
    const top = props.view.graveyard.at(-1)!;
    expect(grave().firstElementChild!.querySelector(`[data-card-id="${top.id}"]`)).not.toBeNull();
    expect(grave().firstElementChild).toHaveAttribute('aria-hidden', 'true');
    // Só a carta do topo é carta de verdade: os voos e as cenas procuram as cartas pelo `data-card-id`.
    expect(grave().querySelectorAll('[data-card-id]')).toHaveLength(1);
  });

  it('com duas ou mais cartas, um canto de papel aparece atrás da do topo; com uma ou nenhuma, não', () => {
    for (const [graveyard, corner] of [
      [[3, 5, 8], true],
      [[3, 5], true],
      [[3], false],
      [[], false],
    ] as const) {
      const { unmount } = band({ view: viewOf([...graveyard]) });
      const found = grave().querySelector('[data-segunda]');
      if (corner) expect(found).toHaveAttribute('aria-hidden', 'true');
      else expect(found).toBeNull();
      unmount();
    }
  });

  it('a conta é número de jogo: fonte de texto, algarismos tabulares, sem textura', () => {
    band();
    const count = within(grave() as HTMLElement).getByText('3');
    expect(count).toHaveAttribute('data-numero');
    expect(count.className).toContain('font-texto');
    expect(count.className).toContain('tabular-nums');
    expect(count.className).not.toMatch(/grao|textura/);
  });
});

describe('faixa do centro: turno de ataque suspenso pela coleta', () => {
  it.each([true, false])('mostra o turno pausado ao dono da janela (%s)', (mine) => {
    const view = viewOf(DRAFT.graveyard);
    const player = mine ? view.me : view.opponent.id;
    band({
      view: { ...view, phase: { kind: 'RESURRECTION', source: 'FUSION', player, next: null } },
      face: { kind: 'RESURRECTION', mine, seconds: 5, urgent: true, expired: false, pausedTurnSeconds: 18 },
    });
    const note = within(region()).queryByText('seu turno: 18 s, pausado');
    if (mine) expect(note).toBeVisible();
    else expect(note).not.toBeInTheDocument();
  });
});

describe('faixa do centro: turno de ataque suspenso pelo Slot da Sorte', () => {
  // O Slot abriu no turno de `owner`; a especial é de `player`, e o relógio do Slot é dele.
  const slot = (view: ReturnType<typeof viewOf>, player: 'p1' | 'p2', owner: 'p1' | 'p2') => ({
    ...view,
    phase: { kind: 'LUCK_SLOT' as const, player, card: { id: 'as-slot', kind: 'A' as const, suit: 'copas' as const }, resume: { kind: 'ATTACK_MAIN' as const, player: owner } },
  });
  const face = (mine: boolean): ClockFace => ({ kind: 'LUCK_SLOT', mine, seconds: 12, urgent: false, expired: false, pausedTurnSeconds: 18 });

  it.each([
    ['dono da especial e do turno', 'p1', 'p1', true, true],
    ['dono do turno, vendo o oponente escolher', 'p2', 'p1', false, true],
    ['dono da especial, mas o turno era do oponente', 'p1', 'p2', true, false],
  ] as const)('%s', (_label, player, owner, mine, shown) => {
    band({ view: slot(viewOf(DRAFT.graveyard), player, owner), face: face(mine) });
    const note = within(region()).queryByText('seu turno: 18 s, pausado');
    if (shown) expect(note).toBeVisible();
    else expect(note).not.toBeInTheDocument();
  });
});
