// A transição de layout das cartas (spec §4.1): `layoutId` = id da carta, atrasada até o início da batida que a move, e
// encerrada na hora no pulo e no `state` novo. No jsdom o Motion não mede nem anima, então este arquivo troca os
// componentes `m.*` por elementos comuns que deixam no DOM o que a mesa passou a eles (`layoutId`, atraso e duração da
// transição de layout, `layoutDependency`) e contam quantas vezes cada `layoutId` foi montado (a remontagem é o que
// encerra a transição que o Motion deixou no ar).
import type { SpecialCard } from '@coringa/engine';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAYOUT_SPRING } from '../../src/ui/anim/motion.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { advance, BANNER, busy, cleanup, emit, mount, MINE, TURN, TURN_MS, stage } from './anim-harness.tsx';

/** A espera, em segundos, de quem começa `ms` depois da faixa da vez (no ritmo de leitura, 2026-12-14). */
const afterTurn = (ms: number) => String((TURN_MS + ms) / 1000);
import type { ViewSpec } from '../fixtures.ts';

const probe = vi.hoisted(() => ({ mounts: new Map<string, number>() }));

vi.mock('motion/react-m', async () => {
  const React = await import('react');
  const make = (tag: string) =>
    function MockM(props: Record<string, unknown>) {
      const { layoutId, layoutDependency, transition, ...rest } = props as {
        layoutId?: string;
        layoutDependency?: string;
        transition?: { layout?: { delay?: number; duration?: number; visualDuration?: number } };
      } & Record<string, unknown>;
      // Props do Motion que não são atributos do DOM.
      delete rest.animate;
      delete rest.initial;
      React.useEffect(() => {
        if (layoutId !== undefined) probe.mounts.set(layoutId, (probe.mounts.get(layoutId) ?? 0) + 1);
      }, [layoutId]);
      return React.createElement(tag, {
        ...rest,
        'data-layout-id': layoutId,
        'data-layout-delay': transition?.layout?.delay,
        // A mola (U4) não tem `duration`: o que vale é quanto ela leva para assentar.
        'data-layout-duration': transition?.layout?.duration ?? transition?.layout?.visualDuration,
        'data-layout-dep': layoutDependency,
      });
    };
  return { div: make('div'), button: make('button'), span: make('span'), svg: make('svg'), p: make('p'), rect: make('rect') };
});

beforeEach(() => probe.mounts.clear());
afterEach(cleanup);

const K1: SpecialCard = { id: 'k1', kind: 'K', suit: 'copas' };
const A1: SpecialCard = { id: 'a1', kind: 'A', suit: 'paus' };
const J1: SpecialCard = { id: 'j1', kind: 'J', suit: 'espadas' };
const J2: SpecialCard = { id: 'j2', kind: 'J', suit: 'copas' };
const Q1: SpecialCard = { id: 'q1', kind: 'Q', suit: 'ouros' };

/** J1 na mão. */
const BEFORE: ViewSpec = { ...MINE, self: { ...MINE.self, hand: [K1, A1, J1, Q1], attackBuffs: [J2], guard: [] } };
/** J1 jogada: foi da mão para os buffs de ataque. */
const AFTER: ViewSpec = { ...BEFORE, self: { ...BEFORE.self, hand: [K1, A1, Q1], attackBuffs: [J2, J1] } };

const BUFF = { type: 'BuffPlayed', player: 'p1', card: J1, as: 'J' } as const;

/** O Ás do Roubo sai da mão e vai ao cemitério pela mola do layout (a numérica roubada não importa aqui: a mesa não confere o roubo). */
const STOLEN: ViewSpec = { ...BEFORE, self: { ...BEFORE.self, hand: [K1, J1, Q1] }, graveyard: [3, 5, 8, A1] };
const STEAL = {
  type: 'CardStolen',
  player: 'p1',
  from: 'p2',
  card: { id: 'x-p2-ATK-3', kind: 'NUM', value: 10, suit: 'copas' },
  fromRow: 'ATK',
  toRow: 'ATK',
  ace: A1,
} as const;

const layoutOf = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-layout-id="${id}"]`)!;
const delayOf = (container: HTMLElement, id: string) => layoutOf(container, id).getAttribute('data-layout-delay');
const durationOf = (container: HTMLElement, id: string) => layoutOf(container, id).getAttribute('data-layout-duration');

describe('layoutId das cartas (spec §4.1)', () => {
  it('toda carta da mesa tem o `layoutId` igual ao seu id', () => {
    const m = mount(BEFORE);
    const cards = m.container.querySelectorAll('[data-card-id]');
    expect(cards.length).toBeGreaterThan(10);
    for (const card of cards) {
      expect(card).toHaveAttribute('data-layout-id', card.getAttribute('data-card-id'));
    }
  });

  it('a mão, as fileiras, os buffs, a Guarda e o cemitério são cartas animadas', () => {
    const m = mount(BEFORE);
    for (const id of ['k1', 'j2', 'x-p1-ATK-0', 'x-p2-DEF-0', 'x-grave-2']) expect(layoutOf(m.container, id)).not.toBeNull();
  });

  it('as cartas do diálogo do cemitério e a carta grande do Equipar ficam fora (não disputam o `layoutId` da mesa)', async () => {
    const m = mount(BEFORE);
    await m.user.click(screen.getByRole('button', { name: /^Cemitério \d/ }));
    const dialog = screen.getByRole('dialog');
    const inside = dialog.querySelectorAll('[data-card-id]');
    expect(inside.length).toBeGreaterThan(0);
    for (const card of inside) expect(card).not.toHaveAttribute('data-layout-id');
  });
});

describe('transição atrasada até a batida que moveu a carta (spec §4.1)', () => {
  // No treino: online, a sua especial segura o tempo do momento que o oponente vê (A9a, `moment.test.tsx`). O Ás do Roubo sai da mão pela
  // mola (a especial que vai à mesa voa pela cópia desde 2026-12-12, `leaving.test.tsx`).
  it('a carta espera o início da sua batida (e, saindo da sua mão, o recuo de 90 ms) e, no fim das batidas, volta a não esperar', () => {
    const m = mount(BEFORE, { training: 'medio' });
    expect(delayOf(m.container, 'a1')).toBe('0');
    emit(m, STOLEN, [TURN, STEAL]);
    expect(delayOf(m.container, 'a1')).toBe(afterTurn(90));
    // A vizinha da mão espera a batida da carta que sai, para não deslizar antes dela (fatia 5); as de outro lugar não esperam.
    expect(delayOf(m.container, 'k1')).toBe(afterTurn(0));
    expect(delayOf(m.container, 'x-p1-ATK-0')).toBe('0');
    advance(TURN_MS + 400);
    expect(delayOf(m.container, 'a1')).toBe('0');
  });

  it('a sua especial que vai à mesa não desliza pela mola: chega na hora, e quem voa é a cópia (2026-12-12)', () => {
    const m = mount(BEFORE, { training: 'medio' });
    emit(m, AFTER, [TURN, BUFF]);
    expect(durationOf(m.container, 'j1')).toBe('0');
    // A vizinha da mão espera a carta descolar (o voo em curva), como na saída da fileira.
    expect(Number(delayOf(m.container, 'k1'))).toBeGreaterThan(TURN_MS / 1000);
  });

  it('a espera encolhe junto com a linha do tempo quando uma decisão minha espera (teto de 1 s)', () => {
    const m = mount(BEFORE, { training: 'medio' });
    // Faixas sem ritmo de leitura (o ritmo fica fora do teto): 5 × 400 = 2000 ms, escalados para 1000.
    emit(m, STOLEN, [BANNER, BANNER, BANNER, BANNER, STEAL]);
    const delay = Number(delayOf(m.container, 'a1'));
    expect(delay).toBeGreaterThan(0.5);
    // O recuo (fatia 5) não encolhe: ele é da carta, não da linha do tempo.
    expect(delay).toBeLessThan(0.9 + TABLE_MOTION.recoilMs / 1000);
  });

  it('com movimento reduzido nada espera: a troca é direta', () => {
    const m = mount(BEFORE, { prefs: { reduceMotion: true } });
    emit(m, STOLEN, [TURN, STEAL]);
    expect(delayOf(m.container, 'a1')).toBe('0');
  });

  it('o Motion mede a mesa uma vez por `state` e uma vez quando as batidas acabam', () => {
    const m = mount(BEFORE, { training: 'medio' });
    const dep = () => layoutOf(m.container, 'k1').getAttribute('data-layout-dep');
    const first = dep();
    emit(m, STOLEN, [TURN, STEAL]);
    const during = dep();
    expect(during).not.toBe(first);
    // Nada muda por causa da batida seguinte: a medida não repete a cada desenho.
    advance(TURN_MS);
    expect(dep()).toBe(during);
    advance(400);
    expect(dep()).not.toBe(during);
  });
});

describe('encerrar na hora as transições que ficaram no ar', () => {
  it('o pulo remonta as cartas que a linha do tempo mexia, com duração zero; as outras ficam', async () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    const before = new Map(probe.mounts);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    await m.user.click(stage(m.container));
    expect(probe.mounts.get('a1')).toBe((before.get('a1') ?? 0) + 1);
    expect(durationOf(m.container, 'a1')).toBe('0');
    // As cartas que nenhuma batida mexia seguem montadas (o foco do teclado não se perde).
    expect(probe.mounts.get('k1')).toBe(before.get('k1'));
    expect(probe.mounts.get('x-p1-ATK-0')).toBe(before.get('x-p1-ATK-0'));
  });

  it('o fim natural das batidas não remonta nada', () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    const before = new Map(probe.mounts);
    advance(1_000);
    expect(probe.mounts).toEqual(before);
  });

  it('um `state` novo no meio das batidas remonta as cartas da linha velha que a nova não mexe', () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    const before = probe.mounts.get('a1') ?? 0;
    advance(200);
    emit(m, STOLEN, []); // o bot respondeu: um `state` sem batidas
    expect(probe.mounts.get('a1')).toBe(before + 1);
    expect(durationOf(m.container, 'a1')).toBe('0');
    expect(delayOf(m.container, 'a1')).toBe('0');
  });

  it('a carta que a linha nova também mexe anima de verdade, com a espera dela', () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    advance(200);
    emit(m, STOLEN, [TURN, TURN, STEAL]);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    // Mais batidas antes (e o teto de 1 s, com uma decisão minha esperando): espera mais que na linha velha.
    expect(Number(delayOf(m.container, 'a1'))).toBeGreaterThan(TURN_MS / 1000);
  });

  it('depois do pulo, o `state` seguinte volta a animar normalmente', async () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    await m.user.click(stage(m.container));
    expect(durationOf(m.container, 'a1')).toBe('0');
    emit(m, BEFORE, [STEAL]);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
  });

  it('pular sem batida não remonta nada', async () => {
    const m = mount(BEFORE);
    const before = new Map(probe.mounts);
    await m.user.click(stage(m.container));
    expect(probe.mounts).toEqual(before);
  });

  it('o Esc também encerra na hora', async () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [TURN, STEAL]);
    await m.user.keyboard('{Escape}');
    expect(durationOf(m.container, 'a1')).toBe('0');
  });
});

describe('o salto (resync) troca a mesa sem deslizar', () => {
  /** Toda carta da mesa e a marca da iniciativa: o que tem `layoutId`. */
  const durations = (container: HTMLElement): string[] =>
    [...container.querySelectorAll('[data-layout-id]')].map((el) => el.getAttribute('data-layout-duration') ?? '');

  it('um `state` em resync chega com duração zero em toda carta, mesmo com a carta presente nos dois quadros', () => {
    const m = mount(BEFORE);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    emit(m, STOLEN, [], { resync: true });
    expect(busy(m.container)).toBe(false);
    expect(durations(m.container).length).toBeGreaterThan(10);
    expect(new Set(durations(m.container))).toEqual(new Set(['0']));
  });

  it('o passo ao vivo e o catchUp seguintes voltam a animar como antes', () => {
    const m = mount(BEFORE);
    emit(m, STOLEN, [], { resync: true });
    expect(durationOf(m.container, 'a1')).toBe('0');

    emit(m, BEFORE, [TURN, STEAL]);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    expect(delayOf(m.container, 'a1')).toBe(afterTurn(90));
    advance(TURN_MS + 600);

    emit(m, STOLEN, [], { resync: true });
    expect(durationOf(m.container, 'a1')).toBe('0');
    emit(m, BEFORE, [TURN, STEAL], { catchUp: true });
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
  });

  it('o `state` ao vivo e o catchUp, sem resync, nunca zeram a duração das cartas que se mexem', () => {
    const live = mount(BEFORE);
    emit(live, STOLEN, [TURN, STEAL]);
    expect(durationOf(live.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    live.unmount();

    const catchUp = mount(BEFORE);
    emit(catchUp, STOLEN, [TURN, STEAL], { catchUp: true });
    expect(durationOf(catchUp.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
  });

  it('com movimento reduzido nada muda: a duração segue a regra de sempre (o MotionConfig é que desliga o deslize)', () => {
    const m = mount(BEFORE, { prefs: { reduceMotion: true } });
    emit(m, STOLEN, [TURN, STEAL]);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    expect(delayOf(m.container, 'a1')).toBe('0');
    advance(1_000);
    expect(durationOf(m.container, 'a1')).toBe(String(LAYOUT_SPRING.visualDuration));
    emit(m, BEFORE, [], { resync: true });
    expect(durationOf(m.container, 'a1')).toBe('0');
  });
});

describe('o resto da mesa continua funcionando com o Motion trocado', () => {
  it('a mão com a barra de ação responde ao toque', async () => {
    const m = mount(BEFORE);
    const hand = within(screen.getByRole('list', { name: 'Sua mão' }));
    await m.user.click(hand.getByRole('button', { name: /^A, Armadilha, de / }));
    expect(hand.getByRole('button', { name: /^A, Armadilha, de / })).toHaveAttribute('aria-pressed', 'true');
  });
});
