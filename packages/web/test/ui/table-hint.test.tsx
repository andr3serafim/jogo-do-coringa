// A dica do tutorial na `Table` (spec 2026-12-23-cinco-melhorias §1): o painel mora logo acima da mão, em todas as larguras, e o que ela acende
// (`data-acesa`) são a carta e o botão da jogada sugerida. O desenho do anel é CSS (`styles.css`): o jsdom só confere de quem é o atributo.
// A faixa "Tutorial" também.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../src/model/session.ts';
import type { Lit } from '../../src/model/tutorial.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { useLitButton } from '../../src/ui/table/context.ts';
import { PC_QUERY } from '../../src/ui/table/History.tsx';
import { Table, type TableProps } from '../../src/ui/table/Table.tsx';
import { FakeConnection, scenarioAt, stateMessage } from '../fixtures.ts';
import { roomMessage } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

afterEach(() => {
  vi.unstubAllGlobals();
});

function mount(props: Partial<TableProps> = {}, busy = false) {
  const { view } = scenarioAt({ self: { hand: ['K', 'J'], attackRow: [8, 4], defenseRow: [3] }, opponent: { attackRow: [6], defenseRow: [5] } });
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')] });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  return render(
    <AnimContext value={{ ...IDLE_ANIM, busy }}>
      <Table
        snapshot={session.snapshot()}
        remainingMs={(deadline) => session.remainingMs(deadline)}
        actionBar={<section aria-label="Painel de baixo">a barra</section>}
        {...props}
      />
    </AnimContext>,
  );
}

const panel = <section aria-label="Dica">o texto da dica</section>;
const lit = (cards: readonly string[], button = 'nenhum'): Lit => ({ cards, button, action: null });
const glowing = () => [...document.querySelectorAll('[data-acesa]')];
const cardIn = (group: string, index: number) =>
  within(screen.getByRole(group === 'Sua mão' ? 'list' : 'group', { name: group })).getAllByRole('img')[index]!;
const asPc = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PC_QUERY, addEventListener() {}, removeEventListener() {} }));

describe('a dica na mesa: o que acende', () => {
  it('as cartas pelo id, na mão e nas fileiras (o alvo do Roubo), e mais nenhuma', () => {
    mount();
    const jack = cardIn('Sua mão', 1).dataset.cardId!;
    const target = cardIn('Fileira de ataque de Duda', 0).dataset.cardId!;
    cleanup();
    mount({ hint: { lit: lit([jack, target]), panel } });
    expect(glowing().map((el) => el.querySelector<HTMLElement>('[data-card-id]')!.dataset.cardId).sort()).toEqual([jack, target].sort());
    // O convite não vira escolha: a carta segue como estava.
    expect(cardIn('Sua mão', 1)).not.toHaveAttribute('aria-pressed');
  });

  it('o botão da jogada chega à barra pelo contexto', () => {
    const Bar = () => {
      const isLit = useLitButton();
      return (
        <>
          <button data-acesa={isLit('DECLARE_ATTACK')}>Atacar</button>
          <button data-acesa={isLit('END_TURN')}>Encerrar</button>
        </>
      );
    };
    mount({ hint: { lit: lit([], 'DECLARE_ATTACK'), panel }, actionBar: <Bar /> });
    expect(glowing()).toEqual([screen.getByRole('button', { name: 'Atacar' })]);
  });

  it('durante as batidas nada acende: os controles estão travados', () => {
    mount({ hint: { lit: lit([], 'DECLARE_ATTACK'), panel } });
    const jack = cardIn('Sua mão', 1).dataset.cardId!;
    cleanup();
    mount({ hint: { lit: lit([jack]), panel } }, true);
    expect(glowing()).toEqual([]);
  });

  it('sem `hint`, ou com uma frase que não pede jogada, nada acende', () => {
    mount();
    expect(glowing()).toEqual([]);
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
    cleanup();
    mount({ hint: { lit: null, panel } });
    expect(glowing()).toEqual([]);
  });
});

describe('a dica na mesa: o lugar do painel', () => {
  it.each([
    ['celular e tablet', () => undefined],
    ['PC', asPc],
  ])('%s: logo antes da mão, na faixa de baixo, fora dos campos que rolam e da gaveta do histórico', (_, stub) => {
    stub();
    mount({ hint: { lit: null, panel } });
    const hint = screen.getByRole('region', { name: 'Dica' });
    expect(screen.getAllByRole('region', { name: 'Dica' })).toHaveLength(1);
    expect(hint.parentElement).toBe(document.querySelector('[data-faixa-baixo]'));
    expect(hint.nextElementSibling).toBe(document.querySelector('[data-mao]'));
    expect(document.querySelector('[data-campos]')).not.toContainElement(hint);
    expect(screen.getByRole('complementary', { name: 'Histórico da partida', hidden: true })).not.toContainElement(hint);
  });
});

describe('a dica na mesa: a fileira da frase fica à vista', () => {
  const scrolled: (string | null)[] = [];
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    scrolled.length = 0;
  });
  const watch = () => {
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.getAttribute('data-fileira'));
    };
  };

  it('a do Ataque para o J, também quando a carta tocada faz a barra crescer; a da Defesa para a Q; nas outras, nada', () => {
    watch();
    const hint = (button: string) => ({ lit: lit([], button), panel });
    const { unmount } = mount({ hint: hint('PLAY_J') });
    expect(scrolled).toEqual(['p1:ATK']);
    unmount();
    mount({ hint: hint('PLAY_J'), selectedCardId: 'x' });
    expect(scrolled).toEqual(['p1:ATK', 'p1:ATK']);
    cleanup();
    mount({ hint: hint('PLAY_Q') });
    expect(scrolled).toEqual(['p1:ATK', 'p1:ATK', 'p1:DEF']);
    cleanup();
    mount({ hint: hint('DECLARE_ATTACK') });
    mount();
    expect(scrolled).toHaveLength(3);
  });

  it('durante as batidas a mesa não rola', () => {
    watch();
    mount({ hint: { lit: lit([], 'PLAY_J'), panel } }, true);
    expect(scrolled).toEqual([]);
  });
});

describe('a dica na mesa: onde o foco cai', () => {
  it('o título da mesa é focável por código (e fora do Tab): é para onde o painel da dica devolve o foco sem painel de baixo', () => {
    mount();
    const title = screen.getByRole('heading', { name: 'Mesa da partida' });
    expect(title).toHaveAttribute('tabindex', '-1');
    expect(title.closest('main')).toHaveAttribute('aria-label', 'Mesa');
  });
});

describe('a dica na mesa: a faixa do tutorial', () => {
  it('"Tutorial, sem relógio" no lugar do nível do bot', () => {
    mount({ training: 'facil', tutorial: true });
    const band = within(screen.getByRole('region', { name: 'Situação da rodada' }));
    expect(band.getByText('Tutorial, sem relógio')).toBeInTheDocument();
    expect(band.queryByText(/Treino/)).not.toBeInTheDocument();
  });

  it('sem `tutorial`, o treino segue dizendo o nível', () => {
    mount({ training: 'facil' });
    expect(within(screen.getByRole('region', { name: 'Situação da rodada' })).getByText('Treino · Fácil, sem relógio')).toBeInTheDocument();
  });
});
