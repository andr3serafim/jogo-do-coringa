// O cartão único de dica e balão (spec `2026-12-02-botao-barrado-balao-design.md` §6.2 e §7): o mouse e o foco mostram a dica; o clique,
// o toque e o Enter mostram o balão, que entra com a gelatina. O balão da mão usa o mesmo desenho e fecha como os outros.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../src/model/session.ts';
import { HealIcon } from '../../src/ui/table/icons.tsx';
import { MarkFigure } from '../../src/ui/table/MarkFigure.tsx';
import { openTip } from '../../src/ui/table/mark-tip.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, scenarioAt, stateMessage } from '../fixtures.ts';
import { roomMessage } from './support.tsx';

afterEach(() => {
  act(() => openTip(null));
  vi.restoreAllMocks();
});

const card = () => document.querySelector('[data-dica-marca]');

const Cura = () => <MarkFigure kind="cura" id="p1-cura" name="Cura passiva" does="a sua Defesa que cai vira vida" icon={<HealIcon />} />;

describe('dica e balão', () => {
  it('o mouse mostra a dica; o clique vira balão; o mouse que volta não rebaixa; outro clique fecha', async () => {
    const user = userEvent.setup();
    render(<Cura />);
    const button = screen.getByRole('button');
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    expect(card()).toHaveAttribute('data-tipo', 'dica');
    await user.click(button);
    expect(card()).toHaveAttribute('data-tipo', 'balao');
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    expect(card()).toHaveAttribute('data-tipo', 'balao');
    await user.click(button);
    expect(card()).toBeNull();
  });

  it('o foco pelo teclado mostra a dica, e o Enter o balão', async () => {
    const user = userEvent.setup();
    render(<Cura />);
    await user.tab();
    expect(card()).toHaveAttribute('data-tipo', 'dica');
    await user.keyboard('{Enter}');
    expect(card()).toHaveAttribute('data-tipo', 'balao');
  });

  it('dentro de um diálogo, o cartão fica dentro dele (no body, ficaria atrás do modal)', async () => {
    const user = userEvent.setup();
    render(
      <dialog open>
        <Cura />
      </dialog>,
    );
    await user.click(screen.getByRole('button'));
    expect(card()!.closest('dialog')).not.toBeNull();
  });

  it('a gelatina só mexe em opacity e transform', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    const start = css.indexOf('@keyframes tip-gelatina');
    expect(start).toBeGreaterThan(-1);
    let depth = 0;
    let end = css.indexOf('{', start);
    do {
      if (css[end] === '{') depth += 1;
      if (css[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0);
    const declared = [...css.slice(css.indexOf('{', start) + 1, end).matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1]!);
    expect(new Set(declared)).toEqual(new Set(['opacity', 'transform']));
  });
});

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

/** A mesa fora da sua vez: o toque na carta da mão só explica. */
function mountWaiting() {
  // O A sem nenhum alvo dele nem no seu turno: sem jogada da fase principal para mostrar, o toque explica no balão.
  const { view } = scenarioAt({ self: { hand: ['A'] }, opponent: { attackRow: [], defenseRow: [], attackBuffs: [], defenseBuffs: [], guard: [] }, phase: 'WAITING' });
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  const user = userEvent.setup();
  render(<PlayTable session={session} />);
  return { user };
}

const handCard = () => within(screen.getByRole('list', { name: 'Sua mão' })).getAllByRole('button')[0]!;
const balloon = () => document.querySelector('[data-dica-marca][data-tipo="balao"]');
const note = () => document.querySelector('[data-motivo]');

describe('o balão da mão', () => {
  it('abre acima da carta tocada, com o texto também no status para o leitor de tela', async () => {
    const { user } = mountWaiting();
    // O jsdom não calcula o layout: a mão fica embaixo na tela, com espaço em cima.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 100, right: 180, top: 600, bottom: 700, width: 80, height: 100 } as DOMRect);
    await user.click(handCard());
    expect(note()).toHaveAttribute('role', 'status');
    expect(note()).toHaveClass('sr-only');
    expect(note()).toHaveTextContent(/: espere a sua vez \(agora é a de Duda\)$/);
    expect(balloon()).toHaveTextContent('Espere a sua vez.');
    expect(balloon()).toHaveAttribute('data-lado', 'acima');
  });

  it('tocar fora fecha, e um toque só na mesma carta abre de novo', async () => {
    const { user } = mountWaiting();
    await user.click(handCard());
    fireEvent.pointerDown(document.body);
    expect(balloon()).toBeNull();
    expect(note()).toBeNull();
    await user.click(handCard());
    expect(balloon()).not.toBeNull();
  });

  it('o Esc fecha só o balão, sem abrir o menu, e um toque só abre de novo', async () => {
    const { user } = mountWaiting();
    await user.click(handCard());
    await user.keyboard('{Escape}');
    expect(balloon()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(handCard());
    expect(balloon()).not.toBeNull();
  });
});
