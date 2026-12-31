// A mesa desenhada a partir da `view` (spec §3.1, §3.2, §3.3, §7, §10): fileiras, totais, faixa central, mão,
// marcas de estado, histórico e a regra de não vazar a mão do oponente. As interações (Tarefa 20) e as fases
// (Tarefa 21) têm testes próprios.
import { attackPower, defensePower, quadValues, type GameEvent, type PlayerView } from '@coringa/engine';
import type { Deadline, RoomMessage, StateMessage } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appendNote } from '../../src/model/history.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { zoneKey } from '../../src/model/marks.ts';
import { Session, type SessionSnapshot } from '../../src/model/session.ts';
import { Card, cardName, QUAD_FACE } from '../../src/ui/cards/Card.tsx';
import { PC_QUERY } from '../../src/ui/table/History.tsx';
import { Table, type TableProps } from '../../src/ui/table/Table.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { ATTACK_BUTTON, roomMessage, seriousViolations } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({
  playerId,
  nickname,
  connected: true,
  ready: true,
  wantsRematch: false,
});

/** O rascunho da Peleja (390 × 844): ATK 114 = 38 × 3, DEF 46 = 23 × 2; do outro lado, 56 = 28 × 2 e 42 = 14 × 3. */
const DRAFT: ViewSpec = {
  round: 7,
  self: {
    hp: 187,
    hand: ['K', 'A', 'Q'],
    attackRow: [8, 4, 10, 7, 9],
    defenseRow: [3, 6, 9, 5],
    attackBuffs: ['J', 'WILD'],
    defenseBuffs: ['Q'],
    guard: ['K'],
  },
  opponent: {
    hp: 214,
    hand: ['A', 'K', 'WILD'],
    attackRow: [6, 9, 3, 10],
    defenseRow: [5, 7, 2],
    attackBuffs: ['J'],
    defenseBuffs: ['Q', 'Q'],
    guard: ['K'],
  },
  graveyard: [3, 5, 8],
};

/** Id da segunda carta da minha mão no rascunho. */
const DRAFT_HAND_ID = scenarioAt(DRAFT).view.self.hand[1]!.id;

interface MountOptions {
  room?: Partial<RoomMessage>;
  state?: Partial<Omit<StateMessage, 't' | 'view'>>;
  /** Troca campos do snapshot (marcas, `marksBaseSeq`…). */
  snapshot?: Partial<SessionSnapshot>;
  props?: Partial<TableProps>;
  /** Movimento reduzido (o que o `Stage` diria à mesa). */
  reduced?: boolean;
}

function mount(spec: ViewSpec = DRAFT, options: MountOptions = {}) {
  const { state: game, view } = scenarioAt(spec);
  const me = spec.me ?? 'p1';
  const room = roomMessage({
    status: 'PLAYING',
    seats: me === 'p1' ? [seatOf('p1', 'André'), seatOf('p2', 'Duda')] : [seatOf('p1', 'Duda'), seatOf('p2', 'André')],
    score: { p1: 1, p2: 0 },
    ...options.room,
  });
  const connection = new FakeConnection({ playerId: me, room, state: stateMessage(view, options.state), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  const snapshot: SessionSnapshot = { ...session.snapshot(), ...options.snapshot };
  const props: TableProps = {
    snapshot,
    remainingMs: (deadline: Deadline) => session.remainingMs(deadline),
    ...options.props,
  };
  const table = <Table {...props} />;
  const view$ = render(options.reduced ? <AnimContext value={{ ...IDLE_ANIM, reduced: true }}>{table}</AnimContext> : table);
  return { game, view, session, connection, snapshot, props, ...view$ };
}

const group = (name: string) => screen.getByRole('group', { name });
const cardNames = (name: string) => within(group(name)).getAllByRole('img').map((el) => el.getAttribute('aria-label'));

describe('mesa: as quatro fileiras (spec §3.1)', () => {
  it('mostram as cartas na ordem, com a da frente marcada como "sai primeiro"', () => {
    mount();
    // O naipe da fixture gira pela posição na fileira: copas, ouros, espadas, paus.
    expect(cardNames('Sua fileira de ataque')).toEqual([
      '8 de copas, sai primeiro',
      '4 de ouros',
      '10 de espadas',
      '7 de paus',
      '9 de copas',
    ]);
    expect(cardNames('Sua fileira de defesa')).toEqual([
      '3 de copas, sai primeiro',
      '6 de ouros',
      '9 de espadas',
      '5 de paus',
    ]);
    expect(cardNames('Fileira de ataque de Duda')).toEqual([
      '6 de copas, sai primeiro',
      '9 de ouros',
      '3 de espadas',
      '10 de paus',
    ]);
    expect(cardNames('Fileira de defesa de Duda')).toEqual(['5 de copas, sai primeiro', '7 de ouros', '2 de espadas']);
  });

  it('desenham as vagas vazias até o limite da fileira', () => {
    const { container } = mount();
    const vagas = (name: string) => group(name).querySelectorAll('[data-vaga]').length;
    expect(vagas('Sua fileira de ataque')).toBe(2);
    expect(vagas('Sua fileira de defesa')).toBe(3);
    expect(vagas('Fileira de ataque de Duda')).toBe(3);
    expect(vagas('Fileira de defesa de Duda')).toBe(4);
    expect(container.querySelectorAll('[data-vaga][aria-hidden="true"]')).toHaveLength(12);
  });

  it('seguem o rowLimit da configuração', () => {
    mount({ ...DRAFT, config: { rowLimit: 5 }, self: { ...DRAFT.self, attackRow: [8, 4], defenseRow: [3] }, opponent: { hand: [] } });
    expect(group('Sua fileira de ataque').querySelectorAll('[data-vaga]')).toHaveLength(3);
    expect(group('Sua fileira de defesa').querySelectorAll('[data-vaga]')).toHaveLength(4);
  });

  it('uma fileira vazia mostra só vagas e total 0', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, attackRow: [] } });
    const row = group('Sua fileira de ataque');
    expect(within(row).queryAllByRole('img')).toHaveLength(0);
    expect(row.querySelectorAll('[data-vaga]')).toHaveLength(7);
    expect(row.querySelector('[data-total]')).toHaveTextContent('0');
    expect(row.querySelector('[data-conta]')).toBeNull();
  });

  it('cada fileira mostra o total do motor, sem a conta (114 no rascunho)', () => {
    const { view } = mount();
    const total = (name: string) => group(name).querySelector('[data-total]')?.textContent;
    expect(total('Sua fileira de ataque')).toBe('114');
    expect(total('Sua fileira de defesa')).toBe('46');
    expect(total('Fileira de ataque de Duda')).toBe('56');
    expect(total('Fileira de defesa de Duda')).toBe('42');
    for (const name of ['Sua fileira de ataque', 'Sua fileira de defesa', 'Fileira de ataque de Duda', 'Fileira de defesa de Duda']) {
      expect(group(name).querySelector('[data-conta]')).toBeNull();
    }
    // Os números exibidos são os do motor.
    expect(Number(total('Sua fileira de ataque'))).toBe(attackPower(view.self));
    expect(Number(total('Sua fileira de defesa'))).toBe(defensePower(view.self));
    expect(Number(total('Fileira de ataque de Duda'))).toBe(attackPower(view.opponent));
    expect(Number(total('Fileira de defesa de Duda'))).toBe(defensePower(view.opponent));
  });

  it('a quadra destaca as quatro cartas e mostra "+V" no total', () => {
    const spec: ViewSpec = { ...DRAFT, self: { ...DRAFT.self, attackRow: [7, 2, 7, 7, 7, 3] } };
    const { view } = mount(spec);
    expect(quadValues(view.self.attackRow)).toEqual([7]);
    const row = group('Sua fileira de ataque');
    const quad = row.querySelectorAll('[data-quad="true"]');
    expect(quad).toHaveLength(4);
    expect([...quad].every((el) => el.getAttribute('aria-label')?.startsWith('7 de'))).toBe(true);
    expect([...quad].every((el) => el.getAttribute('aria-label')?.includes(', quadra'))).toBe(true);
    // O selo mora no centro do campo, junto aos efeitos (prévia do autor, 2026-12-21), marcado pela espada da fileira.
    const bonus = document.querySelector<HTMLElement>('[data-selos="p1:ATK"]')!;
    expect(row.querySelector('[data-quadra]')).toBeNull();
    expect(bonus.querySelector('[data-quadra]')).toHaveTextContent('+7');
    // O selo é um botão que explica a regra (2026-12-11, Q3), com as cartas daquele valor que a fileira tem.
    expect(within(bonus).getByRole('button', { name: /^Quadra de 7 · \+7 no Ataque: 4 cartas de valor 7/ })).toBe(bonus.querySelector('[data-quadra]'));
    // O total já inclui o bônus (o motor soma): 7×4 + 2 + 3 + 7 = 40, vezes o multiplicador.
    expect(row.querySelector('[data-total]')).toHaveTextContent(String(attackPower(view.self)));
  });

  it('a carta da quadra tem a moldura de ouro e o brilho, sem losango; com movimento reduzido, sem o brilho (sub-projeto 6 §6)', () => {
    const spec: ViewSpec = { ...DRAFT, self: { ...DRAFT.self, attackRow: [7, 2, 7, 7, 7, 3] } };
    const first = mount(spec);
    const row = group('Sua fileira de ataque');
    expect(row.querySelectorAll('[data-quad="true"] [data-anel-quadra]')).toHaveLength(4);
    expect(row.querySelectorAll('[data-quad="true"] [data-brilho-quadra]')).toHaveLength(4);
    // O autor tirou o losango do canto (decisoes.md 2026-11-02 (6)).
    expect(row.querySelectorAll('[data-losango]')).toHaveLength(0);
    // As cartas fora da quadra não têm nada disso.
    expect(row.querySelectorAll('[data-anel-quadra]')).toHaveLength(4);
    first.unmount();
    mount(spec, { reduced: true });
    const still = group('Sua fileira de ataque');
    expect(still.querySelectorAll('[data-quad="true"] [data-anel-quadra]')).toHaveLength(4);
    expect(still.querySelectorAll('[data-losango]')).toHaveLength(0);
    expect(still.querySelectorAll('[data-brilho-quadra]')).toHaveLength(0);
  });

  it('duas quadras na fileira: dois selos, cada um com a sua regra', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, attackRow: [7, 3, 7, 3, 7, 3, 7, 3] } });
    const seals = [...document.querySelectorAll('[data-selos="p1:ATK"] [data-quadra]')].map((el) => el.getAttribute('aria-label')!.split(':')[0]);
    expect(seals.sort()).toEqual(['Quadra de 3 · +3 no Ataque', 'Quadra de 7 · +7 no Ataque']);
  });

  it('sem quadra, nenhuma carta é destacada', () => {
    mount();
    expect(document.querySelectorAll('[data-quad="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-quadra]')).toHaveLength(0);
  });
});

describe('mesa: Guarda, buffs e mão (spec §3.1)', () => {
  it('Guarda e buffs aparecem em listas com rótulo; o Selvagem mostra o papel que assumiu', () => {
    mount();
    const mine = within(screen.getByRole('region', { name: 'Seu campo' }));
    expect(within(mine.getByRole('list', { name: 'Guarda' })).getAllByRole('img')).toHaveLength(1);
    const buffs = within(mine.getByRole('list', { name: 'Bônus de ataque' })).getAllByRole('img');
    expect(buffs.map((el) => el.getAttribute('aria-label'))).toEqual([expect.stringMatching(/^J de /), 'Coringa Selvagem como J']);
    expect(within(mine.getByRole('list', { name: 'Bônus de defesa' })).getAllByRole('img')).toHaveLength(1);
    const theirs = within(screen.getByRole('region', { name: 'Campo de Duda' }));
    expect(within(theirs.getByRole('list', { name: 'Bônus de defesa' })).getAllByRole('img')).toHaveLength(2);
  });

  it('a minha mão mostra o papel escrito em cada carta', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'J', 'Q', 'A', 'WILD'] } });
    const hand = within(screen.getByRole('list', { name: 'Sua mão' }));
    const names = hand.getAllByRole('img').map((el) => el.getAttribute('aria-label') ?? '');
    expect(names.map((n) => n.split(', ')[1])).toEqual([
      'Guarda',
      'Bônus de ataque',
      'Bônus de defesa',
      'Armadilha',
      'Selvagem',
    ]);
    expect(names[0]).toMatch(/^K, Guarda, de .+$/);
    expect(names[4]).toBe('Coringa Selvagem, Selvagem');
  });

  it('rótulo no nome (axe, WCAG 2.5.3): o texto visível da carta da mão ("K Guarda") é trecho contínuo do nome ("K, Guarda, de copas")', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'J', 'Q', 'A', 'WILD'] } }, { props: { onSelectCard: vi.fn() } });
    const buttons = within(screen.getByRole('list', { name: 'Sua mão' })).getAllByRole('button');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['K Guarda', 'J Bônus de ataque', 'Q Bônus de defesa', 'A Armadilha', 'Selvagem']);
    expect(buttons[0]).toHaveAccessibleName(/^K, Guarda, de (copas|ouros|espadas|paus)$/);
    expect(buttons[3]).toHaveAccessibleName(/^A, Armadilha, de (copas|ouros|espadas|paus)$/);
    expect(buttons[4]).toHaveAccessibleName('Coringa Selvagem, Selvagem');
  });

  it('com onSelectCard, a mão vira botões; o escolhido fica "pressionado" e o clique devolve o id', async () => {
    const onSelectCard = vi.fn();
    const user = userEvent.setup();
    const { view } = mount(DRAFT, { props: { onSelectCard, selectedCardId: DRAFT_HAND_ID } });
    const hand = within(screen.getByRole('list', { name: 'Sua mão' }));
    const buttons = hand.getAllByRole('button');
    expect(buttons).toHaveLength(3);
    const selected = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(selected).toHaveLength(1);
    await user.click(buttons[0]!);
    expect(onSelectCard).toHaveBeenCalledWith(view.self.hand[0]!.id);
  });

  it('a mão do oponente mostra só handCount versos, sem nome de carta', () => {
    const { container } = mount();
    const backs = screen.getByRole('img', { name: 'Mão de Duda: 3 cartas' });
    expect(backs.querySelectorAll('[data-verso]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-verso]')).toHaveLength(3);
    // Os versos não dizem nada sobre as cartas.
    expect(backs.textContent).toBe('');
    expect(backs.querySelectorAll('[aria-label],[data-card-id]')).toHaveLength(0);
  });

  it('a contagem da mão do oponente: uma carta, nenhuma', () => {
    const { unmount } = mount({ ...DRAFT, opponent: { ...DRAFT.opponent, hand: ['K'] } });
    expect(screen.getByRole('img', { name: 'Mão de Duda: 1 carta' })).toBeInTheDocument();
    unmount();
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, hand: [] } });
    expect(screen.getByRole('img', { name: 'Mão de Duda: sem cartas' })).toBeInTheDocument();
  });

  it('nenhum id de carta da mão do oponente aparece no DOM', () => {
    const { game, container, view } = mount({
      ...DRAFT,
      opponent: { ...DRAFT.opponent, hand: ['A', 'K', 'WILD'] },
    });
    expect(view.opponent.handCount).toBe(3);
    const hidden = game.players[1].hand.map((card) => card.id);
    expect(hidden).toHaveLength(3);
    for (const id of hidden) expect(container.innerHTML).not.toContain(id);
    // Os ids que o DOM expõe são todos de cartas públicas ou da minha mão.
    const visible = new Set(publicIds(view));
    const inDom = [...container.querySelectorAll('[data-card-id]')].map((el) => el.getAttribute('data-card-id'));
    expect(inDom.length).toBeGreaterThan(10);
    for (const id of inDom) expect(visible.has(id ?? '')).toBe(true);
  });
});

function publicIds(view: PlayerView): string[] {
  const ids: string[] = [];
  for (const side of [view.self, view.opponent]) {
    for (const zone of [side.attackRow, side.defenseRow, side.attackBuffs, side.defenseBuffs, side.guard]) {
      ids.push(...zone.map((card) => card.id));
    }
    if (side.reflect) ids.push(side.reflect.k.id, side.reflect.j.id, side.reflect.q.id);
  }
  ids.push(...view.self.hand.map((card) => card.id), ...view.graveyard.map((card) => card.id));
  return ids;
}

describe('mesa: marcas de estado no Coringa (spec §3.1)', () => {
  const region = (name: string) => within(screen.getByRole('region', { name }));

  it('Reflect ativo: a figura (com o nome e o que faz no nome acessível) e as três cartas, que são públicas', () => {
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, reflect: true } });
    const theirs = region('Campo de Duda');
    expect(theirs.getByRole('button', { name: /^Reflect ativo: / })).toBeInTheDocument();
    // Só a figura: o título e a linha saem da vista.
    expect(theirs.queryByText('Reflect ativo')).not.toBeInTheDocument();
    const cards = within(theirs.getByRole('list', { name: 'Cartas do Reflect' })).getAllByRole('img');
    expect(cards.map((el) => el.getAttribute('aria-label')?.[0])).toEqual(['K', 'J', 'Q']);
    expect(region('Seu campo').queryByRole('button', { name: /^Reflect ativo/ })).not.toBeInTheDocument();
    // O espelho pequeno da zona sai da `view`: só o dono do Reflect o tem (sub-projeto 6 §7.5).
    expect(document.querySelector('[data-espelho-zona="p2"]')).not.toBeNull();
    expect(document.querySelector('[data-espelho-zona="p1"]')).toBeNull();
  });

  it('Defesa Absoluta', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, absoluteDefense: true } });
    expect(region('Seu campo').getByRole('button', { name: /^Defesa Absoluta: / })).toBeInTheDocument();
    expect(region('Campo de Duda').queryByRole('button', { name: /^Defesa Absoluta/ })).not.toBeInTheDocument();
  });

  it('Ressurreições disponíveis, com a contagem', () => {
    mount({
      ...DRAFT,
      self: { ...DRAFT.self, resurrections: [{ row: 'ATK', value: 7 }, { row: 'DEF', value: 5 }] },
      opponent: { ...DRAFT.opponent, resurrections: [{ row: 'ATK', value: 7 }] },
    });
    expect(region('Seu campo').getByRole('button', { name: /^2 Ressurreições disponíveis: / })).toBeInTheDocument();
    expect(region('Campo de Duda').getByRole('button', { name: /^1 Ressurreição disponível: / })).toBeInTheDocument();
  });

  it('Ataque Absoluto armado com os 4 J', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, attackBuffs: ['J', 'J', 'J', 'J'] } });
    expect(region('Seu campo').getByRole('button', { name: /^Ataque Absoluto armado: / })).toBeInTheDocument();
    expect(region('Campo de Duda').queryByRole('button', { name: /^Ataque Absoluto armado/ })).not.toBeInTheDocument();
  });

  it('Cura passiva com 2 K na Guarda; com 1 K, não', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, guard: ['K', 'K'] } });
    expect(region('Seu campo').getByRole('button', { name: /^Cura passiva: / })).toBeInTheDocument();
    expect(region('Campo de Duda').queryByRole('button', { name: /^Cura passiva/ })).not.toBeInTheDocument();
  });

  it('a Cura passiva também aparece no campo do oponente', () => {
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, guard: ['K', 'K', 'K'] } });
    expect(region('Campo de Duda').getByRole('button', { name: /^Cura passiva: / })).toBeInTheDocument();
    expect(region('Seu campo').queryByRole('button', { name: /^Cura passiva/ })).not.toBeInTheDocument();
  });

  it('sem nenhuma, o campo não tem lista de marcas de estado', () => {
    mount();
    expect(screen.queryByRole('list', { name: /Estado do Coringa/ })).not.toBeInTheDocument();
  });
});

describe('mesa: a insígnia da Defesa Absoluta (sub-projeto 6 §7.2)', () => {
  const portrait = (side: 'voce' | 'oponente') =>
    screen.getByRole('region', { name: 'Placar' }).querySelector(`[data-retrato="${side}"]`)!;

  it('com a Defesa Absoluta ativa, a insígnia fica no seu retrato, e o nome do medidor não muda', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, absoluteDefense: true } });
    expect(portrait('voce').querySelector('[data-insignia]')).not.toBeNull();
    expect(portrait('oponente').querySelector('[data-insignia]')).toBeNull();
    expect(screen.getByRole('meter', { name: 'Vida de André' })).toBeInTheDocument();
  });

  it('sem ela, nenhuma insígnia', () => {
    mount();
    expect(document.querySelector('[data-insignia]')).toBeNull();
  });

  it('a do oponente fica no retrato dele', () => {
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, absoluteDefense: true } });
    expect(portrait('oponente').querySelector('[data-insignia]')).not.toBeNull();
    expect(portrait('voce').querySelector('[data-insignia]')).toBeNull();
  });

  it('no canto de baixo; com o selo "×N", que mora ali, sobe para cima dele', () => {
    const withStreak = (streak: number) =>
      mount({ ...DRAFT, opponent: { ...DRAFT.opponent, absoluteDefense: true }, initiative: 'opponent', lastInitiative: { holder: 'opponent', changed: false, self: 0, opponent: 9, streak } });
    const one = withStreak(1);
    expect(portrait('oponente').querySelector('[data-insignia]')).toHaveClass('-bottom-2');
    one.unmount();
    withStreak(2);
    expect(portrait('oponente').querySelector('[data-insignia]')).toHaveClass('bottom-[9px]');
    expect(portrait('oponente').querySelector('[data-insignia]')).not.toHaveClass('-bottom-2');
  });
});

describe('mesa: as figuras no lugar do texto (decisoes.md 2026-11-01 (1))', () => {
  const region = (name: string) => within(screen.getByRole('region', { name }));
  const arts = (root: Element, selector: string) =>
    [...root.querySelectorAll(`${selector} svg[data-arte]`)].map((svg) => svg.getAttribute('data-arte'));

  it('o total de cada fileira vem depois da figura (espadas no Ataque, escudo na Defesa), num selo com a cor e a palavra à vista', () => {
    mount();
    const rows = [
      ['Sua fileira de ataque', 'ataque', 'ATK', 'Ataque'],
      ['Sua fileira de defesa', 'defesa', 'DEF', 'Defesa'],
      ['Fileira de ataque de Duda', 'ataque', 'ATK', 'Ataque'],
      ['Fileira de defesa de Duda', 'defesa', 'DEF', 'Defesa'],
    ] as const;
    for (const [name, art, kind, word] of rows) {
      const row = group(name);
      const seal = row.querySelector(`[data-selo-total="${kind}"]`)!;
      expect(seal).toHaveClass(kind === 'ATK' ? 'selo-total--atk' : 'selo-total--def');
      const total = seal.querySelector('[data-total]')!;
      const figure = total.parentElement!.querySelector(`svg[data-arte="${art}"]`)!;
      expect(figure).toHaveAttribute('aria-hidden', 'true');
      expect(figure.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // A palavra à vista substitui o `sr-only` (pedido do autor, 2026-12-11, direção A): o total não é anunciado duas vezes.
      const words = [...seal.querySelectorAll('[data-selo-palavra]')].map((el) => el.textContent);
      expect(words.length).toBeGreaterThan(0);
      expect(words.every((text) => text === word || text === (kind === 'ATK' ? 'Atq' : 'Def'))).toBe(true);
      expect(row.querySelector('.sr-only')).toBeNull();
    }
  });

  it('as vagas vazias levam o tracejado da cor da fileira', () => {
    mount();
    expect(group('Sua fileira de ataque').querySelector('[data-vaga]')).toHaveClass('vaga--atk');
    expect(group('Fileira de defesa de Duda').querySelector('[data-vaga]')).toHaveClass('vaga--def');
  });

  it('cada marca de estado tem a sua figura, com o nome curto ao lado', () => {
    mount({
      ...DRAFT,
      self: {
        ...DRAFT.self,
        absoluteDefense: true,
        guard: ['K', 'K'],
        attackBuffs: ['J', 'J', 'J', 'J'],
        resurrections: [{ row: 'ATK', value: 7 }],
      },
    });
    const list = region('Seu campo').getByRole('list', { name: /Estado do Coringa/ });
    // Desde decisoes.md 2026-11-23 (8), cada marca é só a figura (o medalhão), com o nome e a linha do que ela faz no nome acessível.
    const marks = within(list)
      .getAllByRole('listitem')
      .map((item) => [item.querySelector('svg[data-arte]')?.getAttribute('data-arte'), item.querySelector('[data-marca]')?.getAttribute('aria-label')?.split(': ')[0]]);
    expect(marks).toEqual([
      ['defesa-absoluta', 'Defesa Absoluta'],
      ['cura', 'Cura passiva'],
      ['ressurreicao', '1 Ressurreição disponível'],
      ['ataque-absoluto', 'Ataque Absoluto armado'],
    ]);
    // Nenhum texto à vista: só as figuras.
    expect(list.querySelector('[data-placa-nome], [data-placa-faz]')).toBeNull();
  });

  it('o título de cada zona do campo tem figura: Guarda, buffs de Ataque e de Defesa, Reflect', () => {
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, reflect: true } });
    // A ordem espelha as fileiras (2026-12-08): o Bônus de ataque junto do centro, a Guarda (e o Reflect) na ponta de fora.
    expect(arts(screen.getByRole('region', { name: 'Seu campo' }), '.zona-titulo')).toEqual(['buff-ataque', 'buff-defesa', 'guarda']);
    expect(arts(screen.getByRole('region', { name: 'Campo de Duda' }), '.zona-titulo')).toEqual([
      'reflect',
      'guarda',
      'buff-defesa',
      'buff-ataque',
    ]);
  });
});

const placar = () => within(screen.getByRole('region', { name: 'Placar' }));

describe('mesa: a mão viva (sub-projeto 6 §6)', () => {
  it('as cartas da mão respiram, cada uma no seu tempo; com movimento reduzido, não', () => {
    const first = mount();
    const cards = screen.getByRole('list', { name: 'Sua mão' }).querySelectorAll<HTMLElement>(':scope > li');
    expect(cards.length).toBe(3);
    expect([...cards].every((li) => li.hasAttribute('data-respira'))).toBe(true);
    expect([...cards].map((li) => li.style.getPropertyValue('--respira-i'))).toEqual(['0', '1', '2']);
    first.unmount();
    mount(DRAFT, { reduced: true });
    expect(screen.getByRole('list', { name: 'Sua mão' }).querySelectorAll('[data-respira]')).toHaveLength(0);
  });

  it('a carta inclina sob o mouse e volta quando ele sai; com movimento reduzido, não inclina', () => {
    const first = mount(DRAFT, { props: { onSelectCard: vi.fn() } });
    const card = screen.getByRole('list', { name: 'Sua mão' }).querySelector('button')!;
    const tilt = card.closest<HTMLElement>('[data-inclina]')!;
    fireEvent.pointerMove(card, { pointerId: 1, pointerType: 'mouse', clientX: 4, clientY: 4 });
    expect(tilt.style.transform).toMatch(/rotateX\(.+\) rotateY\(/);
    fireEvent.pointerLeave(tilt, { pointerId: 1, pointerType: 'mouse' });
    expect(tilt.style.transform).toBe('');
    first.unmount();
    mount(DRAFT, { props: { onSelectCard: vi.fn() }, reduced: true });
    const still = screen.getByRole('list', { name: 'Sua mão' }).querySelector('button')!;
    fireEvent.pointerMove(still, { pointerId: 1, pointerType: 'mouse', clientX: 4, clientY: 4 });
    expect(still.closest<HTMLElement>('[data-inclina]')!.style.transform).toBe('');
  });

  it('no toque, a carta tocada sobe e inclina para o lado do dedo enquanto ele está nela', () => {
    mount(DRAFT, { props: { onSelectCard: vi.fn() } });
    const card = screen.getByRole('list', { name: 'Sua mão' }).querySelector('button')!;
    const tilt = card.closest<HTMLElement>('[data-inclina]')!;
    fireEvent.pointerDown(card, { pointerId: 2, pointerType: 'touch', clientX: 4, clientY: 4 });
    expect(tilt.style.transform).toMatch(/translateY\(-8px\)/);
    fireEvent.pointerUp(card, { pointerId: 2, pointerType: 'touch', clientX: 4, clientY: 4 });
    expect(tilt.style.transform).toBe('');
  });
});

describe('mesa: a mão que diz o que joga agora (bloco A do playtest, ponto 2)', () => {
  const handItems = () => [...screen.getByRole('list', { name: 'Sua mão' }).querySelectorAll<HTMLElement>(':scope > li')];

  it('a carta sem jogada apaga, para de respirar, ganha o cadeado e diz "sem jogada agora"; a que joga tem o fio de ouro', () => {
    const { view } = scenarioAt(DRAFT);
    const [first, ...rest] = view.self.hand;
    mount(DRAFT, { props: { liveCards: new Set([first!.id]), onSelectCard: vi.fn() } });
    const [live, ...idle] = handItems();
    expect(live).toHaveAttribute('data-joga');
    expect(live).toHaveAttribute('data-respira');
    expect(live!.querySelector('[data-arte="cadeado"]')).toBeNull();
    expect(idle).toHaveLength(rest.length);
    for (const li of idle) {
      expect(li).toHaveAttribute('data-sem-jogada');
      expect(li).not.toHaveAttribute('data-respira');
      expect(li.querySelector('[data-arte="cadeado"]')).not.toBeNull();
      expect(li.querySelector('button')!.getAttribute('aria-label')).toMatch(/, sem jogada agora$/);
    }
  });

  it('a barrada por regra fica de cor cheia e parada: sem cadeado, sem fio, e o nome diz', () => {
    const { view } = scenarioAt(DRAFT);
    const [first] = view.self.hand;
    mount(DRAFT, { props: { liveCards: new Set(), barredCards: new Set([first!.id]), onSelectCard: vi.fn() } });
    const [barred, ...idle] = handItems();
    expect(barred).toHaveAttribute('data-barrada');
    for (const mark of ['data-joga', 'data-respira', 'data-sem-jogada']) expect(barred).not.toHaveAttribute(mark);
    expect(barred!.querySelector('[data-arte="cadeado"]')).toBeNull();
    expect(barred!.querySelector('button')!.getAttribute('aria-label')).toMatch(/, jogada barrada por regra$/);
    expect(barred!.querySelector('button')).not.toHaveClass('cursor-grab');
    for (const li of idle) expect(li).not.toHaveAttribute('data-barrada');
  });

  it('sem `liveCards` (o replay, o fim da partida), nenhuma marca', () => {
    mount(DRAFT);
    for (const li of handItems()) {
      expect(li).not.toHaveAttribute('data-sem-jogada');
      expect(li).not.toHaveAttribute('data-joga');
    }
  });

  it('com movimento reduzido, a carta apagada desce sem transição', () => {
    mount(DRAFT, { props: { liveCards: new Set() }, reduced: true });
    for (const li of handItems()) expect(li).toHaveAttribute('data-parado');
  });
});

describe('mesa: as marcas de estado só com a figura (bloco A do playtest, ponto 6; decisoes.md 2026-11-23 (8))', () => {
  const region = (name: string) => within(screen.getByRole('region', { name }));
  /** O medalhão da marca, pelo começo do nome acessível ("nome: linha"). */
  const plate = (field: string, name: string) => region(field).getByRole('button', { name: new RegExp(`^${name}: `) });
  /** A linha do que a marca faz: a parte do nome acessível depois de ": ". */
  const line = (item: Element) => item.getAttribute('aria-label')?.split(': ').slice(1).join(': ');

  it('cada placa diz o que a marca faz, do lado de quem a vê', () => {
    const first = mount({
      ...DRAFT,
      self: { ...DRAFT.self, absoluteDefense: true, guard: ['K', 'K', 'K'] },
      opponent: { ...DRAFT.opponent, guard: ['K', 'K', 'K'], absoluteDefense: true },
    });
    expect(line(plate('Seu campo', 'Cura passiva'))).toBe('Com 2 K ou mais na sua Guarda, cada carta da sua Defesa que vai para o cemitério devolve vida a você.');
    expect(line(plate('Campo de Duda', 'Cura passiva'))).toBe('Com 2 K ou mais na Guarda dele, cada carta da Defesa dele que vai para o cemitério devolve vida a ele.');
    expect(line(plate('Seu campo', 'Defesa Absoluta'))).toBe('Ataques não tiram a sua vida, e Armadilha, Roubo, Sacrifício e Devastação não pegam em você. Só o Ataque Absoluto passa. Acaba depois do próximo ataque dele.');
    expect(line(plate('Campo de Duda', 'Defesa Absoluta'))).toBe('Ataques não tiram a vida dele, e Armadilha, Roubo, Sacrifício e Devastação não pegam nele. Só o Ataque Absoluto passa. Acaba depois do seu próximo ataque.');
    first.unmount();
    mount({ ...DRAFT, self: { ...DRAFT.self, attackBuffs: ['J', 'J', 'J', 'J'] }, opponent: { ...DRAFT.opponent, attackBuffs: ['J', 'J', 'J', 'J'] } });
    expect(line(plate('Seu campo', 'Ataque Absoluto armado'))).toBe('Com 4 J, o seu próximo ataque quebra todos os K dele e passa até pela Defesa Absoluta. Depois dele, os J ficam e ligam o Roubo de vida.');
    expect(line(plate('Campo de Duda', 'Ataque Absoluto armado'))).toBe('Com 4 J, o próximo ataque dele quebra todos os seus K e passa até pela Defesa Absoluta. Depois dele, os J ficam e ligam o Roubo de vida.');
  });

  it('com o Absoluto já usado, a marca dos 4 J é a do Roubo de vida, com a porcentagem de agora (regras 27)', () => {
    const spent = { attackBuffs: ['J', 'J', 'J', 'J'] as const, absoluteSpent: true };
    mount({ ...DRAFT, self: { ...DRAFT.self, ...spent, attackBuffs: [...spent.attackBuffs], guard: ['K', 'K'] }, opponent: { ...DRAFT.opponent, ...spent, attackBuffs: [...spent.attackBuffs], guard: [] } });
    expect(line(plate('Seu campo', 'Roubo de vida 40%'))).toMatch(/^O dano dos seus ataques cura você: 20%, mais 10% por K na sua Guarda\./);
    expect(line(plate('Campo de Duda', 'Roubo de vida 20%'))).toMatch(/^O dano dos ataques dele cura ele/);
    expect(region('Seu campo').queryByRole('button', { name: /^Ataque Absoluto armado/ })).not.toBeInTheDocument();
  });

  it('as duas Defesas Absolutas com os dois Ataques Absolutos armados: as placas não se contradizem (decisoes.md 2026-11-04 (1))', () => {
    mount({
      ...DRAFT,
      self: { ...DRAFT.self, absoluteDefense: true, attackBuffs: ['J', 'J', 'J', 'J'] },
      opponent: { ...DRAFT.opponent, absoluteDefense: true, attackBuffs: ['J', 'J', 'J', 'J'] },
    });
    expect(line(plate('Seu campo', 'Defesa Absoluta'))).toBe('Ataques não tiram a sua vida, e Armadilha, Roubo, Sacrifício e Devastação não pegam em você. Só o Ataque Absoluto passa. Acaba depois do próximo ataque dele.');
    expect(line(plate('Campo de Duda', 'Defesa Absoluta'))).toBe('Ataques não tiram a vida dele, e Armadilha, Roubo, Sacrifício e Devastação não pegam nele. Só o Ataque Absoluto passa. Acaba depois do seu próximo ataque.');
  });

  it('a Cura passiva com 2 K e contra o Ataque Absoluto armado do outro (decisoes.md 2026-11-06 (1))', () => {
    const first = mount({ ...DRAFT, self: { ...DRAFT.self, guard: ['K', 'K'] }, opponent: { ...DRAFT.opponent, guard: ['K', 'K'] } });
    expect(line(plate('Seu campo', 'Cura passiva'))).toBe('Cada carta da sua Defesa que vai para o cemitério devolve vida a você, se ainda sobrarem 2 K na sua Guarda depois do golpe.');
    expect(line(plate('Campo de Duda', 'Cura passiva'))).toBe('Cada carta da Defesa dele que vai para o cemitério devolve vida a ele, se ainda sobrarem 2 K na Guarda dele depois do golpe.');
    first.unmount();
    mount({
      ...DRAFT,
      self: { ...DRAFT.self, guard: ['K', 'K', 'K'], attackBuffs: ['J', 'J', 'J', 'J'] },
      opponent: { ...DRAFT.opponent, guard: ['K', 'K'], attackBuffs: ['J', 'J', 'J', 'J'] },
    });
    expect(line(plate('Seu campo', 'Cura passiva'))).toBe('O Ataque Absoluto dele quebra todos os seus K antes, e esse golpe não devolve vida a você.');
    expect(line(plate('Campo de Duda', 'Cura passiva'))).toBe('O seu Ataque Absoluto quebra todos os K dele antes, e esse golpe não devolve vida a ele.');
  });

  it('a Ressurreição mostra o número num selo, e o nome acessível leva o número visível (WCAG 2.5.3) e a linha', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, resurrections: [{ row: 'ATK', value: 7 }, { row: 'DEF', value: 5 }] } });
    const item = plate('Seu campo', '2 Ressurreições disponíveis');
    expect(item.querySelector('[data-selo]')).toHaveTextContent('2');
    expect(item.querySelector('[data-selo]')).toHaveAttribute('aria-hidden', 'true');
    expect(line(item)).toBe('Você pode trazer 1 carta numérica do cemitério de volta para uma fileira sua. Use ainda neste turno, ou a chance se perde.');
  });

  it('a zona do Reflect: a figura diz o que ele faz, e o espelho tem o brilho lento', () => {
    mount({ ...DRAFT, opponent: { ...DRAFT.opponent, reflect: true } });
    expect(line(plate('Campo de Duda', 'Reflect ativo'))).toBe('O seu próximo ataque volta contra você.');
    expect(region('Campo de Duda').queryByText('O seu próximo ataque volta contra você.')).not.toBeInTheDocument();
    expect(document.querySelector('[data-espelho-zona="p2"]')).toHaveAttribute('data-gesto', 'espelho');
  });

  it('o Reflect dele contra a sua Defesa Absoluta: segura o golpe e não devolve (decisoes.md 2026-11-04 (1))', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, absoluteDefense: true }, opponent: { ...DRAFT.opponent, reflect: true } });
    expect(line(plate('Campo de Duda', 'Reflect ativo'))).toBe('Como você está na Defesa Absoluta, o Reflect dele só segura o seu próximo ataque, sem devolver.');
  });

  it('as figuras ficam fora do toque que pula as batidas (data-sem-pulo): a lista das marcas e a do Reflect', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, guard: ['K', 'K'] }, opponent: { ...DRAFT.opponent, reflect: true } });
    expect(region('Seu campo').getByRole('list', { name: /Estado do Coringa/ })).toHaveAttribute('data-sem-pulo');
    expect(plate('Campo de Duda', 'Reflect ativo').closest('[data-sem-pulo]')).not.toBeNull();
  });

  it('os gestos lentos: a cruz da cura e a alma da Ressurreição; com movimento reduzido, nenhum', () => {
    const spec: ViewSpec = {
      ...DRAFT,
      self: { ...DRAFT.self, guard: ['K', 'K'], resurrections: [{ row: 'ATK', value: 7 }] },
      opponent: { ...DRAFT.opponent, reflect: true },
    };
    const first = mount(spec);
    expect(region('Seu campo').getAllByRole('listitem').flatMap((item) => [...item.querySelectorAll('[data-gesto]')].map((el) => el.getAttribute('data-gesto')))).toEqual(['cura', 'alma']);
    first.unmount();
    mount(spec, { reduced: true });
    expect(document.querySelectorAll('[data-gesto]')).toHaveLength(0);
  });
});

describe('mesa: o tremor do golpe (sub-projeto 6 §5)', () => {
  it('o tremor desloca o placar e os campos, não o palco inteiro: a mão e a barra ficam paradas (e o golpe não pesa)', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    // O tremor é uma animação do `Stage` no placar e nos campos (fatia 5): nenhuma regra da folha depende de variável posta no palco.
    expect(css).not.toContain('--tremor');
    expect(css).not.toContain('[data-palco][data-tremor]');
    const { container } = mount();
    expect(container.querySelector('section[aria-label="Placar"]')).toHaveAttribute('data-placar');
    expect(container.querySelector('[data-campos]')).not.toBeNull();
  });
});

describe('mesa: o cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (3))', () => {
  const front = scenarioAt(DRAFT).view.opponent.attackRow[0]!.id;
  const lock = { cardId: front, player: 'p2', row: 'ATK', reason: 'EMPTY_DEFENSE', started: true } as const;

  it('o cadeado fica no <li> da carta da sessão, fora do botão da carta', () => {
    const { container } = mount(DRAFT, { snapshot: { kept: new Map([[front, lock]]) } });
    const locks = container.querySelectorAll('[data-cadeado-fica]');
    expect(locks).toHaveLength(1);
    const li = locks[0]!.closest('li')!;
    expect(li.querySelector(`[data-card-id="${front}"]`)).not.toBeNull();
    expect(locks[0]!.closest('[data-card-id]')).toBeNull();
    expect(li.closest('[data-fileira="p2:ATK"]')).not.toBeNull();
  });

  it('o cadeado de outra fileira ou de outro dono não aparece nesta carta; sem cadeado, nada', () => {
    const elsewhere = { ...lock, row: 'DEF' } as const;
    expect(mount(DRAFT, { snapshot: { kept: new Map([[front, elsewhere]]) } }).container.querySelector('[data-cadeado-fica]')).toBeNull();
    expect(mount().container.querySelector('[data-cadeado-fica]')).toBeNull();
  });
});

describe('mesa: o campo desolado (sub-projeto 6 §7.4)', () => {
  const EMPTY_DEF: ViewSpec = { ...DRAFT, opponent: { ...DRAFT.opponent, defenseRow: [] } };

  it('a fileira desolada tem a terra revirada, e o campo do dono fica apagado', () => {
    const { container } = mount(EMPTY_DEF, { snapshot: { desolated: new Set(['p2:DEF']) } });
    const row = container.querySelector('[data-fileira="p2:DEF"]')!;
    expect(row).toHaveAttribute('data-desolada');
    expect(row.querySelector('[data-terra]')).not.toBeNull();
    expect(row.querySelectorAll('[data-pedra]').length).toBeGreaterThan(0);
    expect(row.querySelector('[data-fenda-fileira]')).not.toBeNull();
    expect(container.querySelector('[data-campo="p2"]')).toHaveAttribute('data-apagado');
    expect(container.querySelector('[data-campo="p1"]')).not.toHaveAttribute('data-apagado');
    expect(container.querySelector('[data-fileira="p2:ATK"]')).not.toHaveAttribute('data-desolada');
  });

  it('sem desolação, nada disso', () => {
    const { container } = mount();
    expect(container.querySelector('[data-desolada]')).toBeNull();
    expect(container.querySelector('[data-apagado]')).toBeNull();
    expect(container.querySelector('[data-desolacao]')).toBeNull();
  });

  it('a desolação não conta como vaga nem esconde as vagas da fileira', () => {
    const { container, view } = mount(EMPTY_DEF, { snapshot: { desolated: new Set(['p2:DEF']) } });
    expect(container.querySelectorAll('[data-fileira="p2:DEF"] [data-vaga]')).toHaveLength(view.config.rowLimit);
  });

  it('quando a carta volta, a fenda se fecha devagar e a cor volta; com movimento reduzido, só some', () => {
    vi.useFakeTimers();
    try {
      const closes = (reduced: boolean) => {
        const first = mount(EMPTY_DEF, { snapshot: { desolated: new Set(['p2:DEF']) }, reduced });
        const table = (snapshot: SessionSnapshot) => {
          const ui = <Table {...first.props} snapshot={snapshot} />;
          return reduced ? <AnimContext value={{ ...IDLE_ANIM, reduced: true }}>{ui}</AnimContext> : ui;
        };
        first.rerender(table({ ...first.snapshot, desolated: new Set() }));
        return first;
      };
      const full = closes(false);
      expect(full.container.querySelector('[data-desolada]')).toBeNull();
      expect(full.container.querySelector('[data-apagado]')).toBeNull();
      expect(full.container.querySelector('[data-desolacao][data-fechando]')).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(full.container.querySelector('[data-desolacao]')).toBeNull();
      full.unmount();
      const calm = closes(true);
      expect(calm.container.querySelector('[data-desolacao]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('mesa: o placar de luta (sub-projeto 6 §3)', () => {
  it('nível do bot: no treino o título do oponente leva o nível; a vida segue com o apelido', () => {
    mount(DRAFT, { props: { training: 'medio' } });
    expect(placar().getByRole('heading', { name: 'Duda (Médio)' })).toBeInTheDocument();
    expect(placar().getByRole('meter', { name: 'Vida de Duda' })).toBeInTheDocument();
  });

  it('nível do bot: no tutorial e online o título é só o apelido', () => {
    const tutorial = mount(DRAFT, { props: { training: 'facil', tutorial: true } });
    expect(placar().getByRole('heading', { name: 'Duda' })).toBeInTheDocument();
    tutorial.unmount();
    mount(DRAFT);
    expect(placar().getByRole('heading', { name: 'Duda' })).toBeInTheDocument();
  });

  it('o placar mostra os dois lados, você à esquerda: apelido, vida em número e barra', () => {
    const { container } = mount();
    const meters = placar().getAllByRole('meter');
    expect(meters.map((el) => el.getAttribute('aria-label'))).toEqual(['Vida de André', 'Vida de Duda']);
    expect(meters[0]).toHaveAttribute('aria-valuenow', '187');
    expect(meters[0]).toHaveAttribute('aria-valuemax', '300');
    expect(meters[0]).toHaveAttribute('aria-valuetext', '187 de 300');
    expect(meters[1]).toHaveAttribute('aria-valuenow', '214');
    const hp = [...screen.getByRole('region', { name: 'Placar' }).querySelectorAll('[data-hp]')].map((el) => el.textContent);
    expect(hp).toEqual(['187', '214']);
    expect(placar().getByRole('heading', { name: /André/ })).toHaveTextContent('André (você)');
    expect(placar().getByRole('heading', { name: 'Duda' })).toBeInTheDocument();
    const portraits = [...container.querySelectorAll('[data-retrato]')].map((el) => el.getAttribute('data-retrato'));
    expect(portraits).toEqual(['voce', 'oponente']);
  });

  it('a Exódia do oponente: o seu retrato racha e a vida mostra 0, também no medidor (sub-projeto 6 §7.3)', () => {
    const { container } = mount({ ...DRAFT, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'EXODIA' } } });
    expect(container.querySelector('[data-retrato="voce"]')).toHaveAttribute('data-derrotado');
    expect(container.querySelector('[data-retrato="oponente"]')).not.toHaveAttribute('data-derrotado');
    const meter = placar().getByRole('meter', { name: 'Vida de André' });
    expect(meter).toHaveAttribute('aria-valuenow', '0');
    expect(meter).toHaveAttribute('aria-valuetext', '0 de 300');
    const hp = [...container.querySelectorAll('[data-placar] [data-hp]')].map((el) => el.textContent);
    expect(hp).toEqual(['0', '214']);
  });

  it('a espada e o escudo de quem lidera (bloco C, ponto 13): o ouro no Ataque maior e na Defesa maior, pelos totais do motor', () => {
    const spec: ViewSpec = { ...DRAFT, self: { ...DRAFT.self, attackRow: [10, 10, 10], defenseRow: [2] }, opponent: { ...DRAFT.opponent, attackRow: [3], defenseRow: [9, 9, 9] } };
    const { view } = scenarioAt(spec);
    expect(attackPower(view.self)).toBeGreaterThan(attackPower(view.opponent));
    expect(defensePower(view.opponent)).toBeGreaterThan(defensePower(view.self));
    const { container } = mount(spec);
    const leaders = [...container.querySelectorAll('[data-fileira] [data-lider]')].map((el) => el.closest('[data-fileira]')!.getAttribute('data-fileira'));
    expect(leaders.sort()).toEqual(['p1:ATK', 'p2:DEF']);
  });

  it('quem lidera ganha o medalhão de ouro com o brilho, dentro do selo (pedido do autor, 2026-12-11: o efeito de antes)', () => {
    const spec: ViewSpec = { ...DRAFT, self: { ...DRAFT.self, attackRow: [10, 10, 10], defenseRow: [2] }, opponent: { ...DRAFT.opponent, attackRow: [3], defenseRow: [9, 9, 9] } };
    const { container } = mount(spec);
    const medal = container.querySelector('[data-fileira="p1:ATK"] [data-selo-total] .lider-total');
    expect(medal).not.toBeNull();
    expect(medal).toHaveAttribute('data-brilho-lider');
    expect(container.querySelector('[data-fileira="p2:DEF"] [data-selo-total] .lider-total')).not.toBeNull();
    expect(container.querySelector('[data-fileira="p2:ATK"] .lider-total')).toBeNull();
  });

  it('o selo do total tem cor sóbria (o fundo escuro tingido, não a cor chapada) e largura fixa para 999 (pedido do autor, 2026-12-11)', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split('}')[0]!;
    expect(rule('.selo-total--atk')).toMatch(/color-mix\(in oklab, var\(--color-vermelho\) \d+%, var\(--color-tinta\)\)/);
    expect(rule('.selo-total--def')).toMatch(/color-mix\(in oklab, var\(--color-azul\) \d+%, var\(--color-tinta\)\)/);
    expect(rule('.total-fileira')).toMatch(/min-width: 3ch/);
  });

  it('no empate, e com os dois Ataques vazios, ninguém lidera', () => {
    const tie = mount({ ...DRAFT, self: { ...DRAFT.self, attackRow: [], attackBuffs: [], defenseRow: [5], defenseBuffs: [] }, opponent: { ...DRAFT.opponent, attackRow: [], attackBuffs: [], defenseRow: [5], defenseBuffs: [] } });
    expect(tie.container.querySelector('[data-lider]')).toBeNull();
  });

  it('os bônus em escala (bloco C, ponto 10): cada zona com o seu nível, e nenhum texto novo na mesa', () => {
    const { container } = mount({
      ...DRAFT,
      self: { ...DRAFT.self, attackBuffs: ['J', 'J', 'WILD'], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true, guard: ['K', 'K', 'K'] },
      opponent: { ...DRAFT.opponent, attackBuffs: ['J'], defenseBuffs: [], guard: ['K', 'K'] },
    });
    const zone = (field: string, power: string) => container.querySelector(`[data-campo="${field}"] [data-poder="${power}"]`);
    expect(zone('p1', 'J')).toHaveAttribute('data-nivel', '2');
    expect(zone('p1', 'Q')).toHaveAttribute('data-nivel', '3');
    expect(zone('p1', 'K')).toHaveAttribute('data-nivel', '2');
    expect(zone('p2', 'J')).not.toHaveAttribute('data-nivel');
    expect(zone('p2', 'K')).toHaveAttribute('data-nivel', '1');
    // Os 3 K só ganham a brasa: nenhum aviso escrito (decisoes.md 2026-11-03 (4)).
    expect(zone('p1', 'K')!.textContent).not.toMatch(/Exódia|Juízo|ameaça/i);
    // O arrasto segue igual: a zona inteira recebe a carta da mão.
    expect(zone('p1', 'J')).toHaveAttribute('data-soltar');
    // O título de cada zona fica por cima das camadas de poder, como as cartas: no celular, a aura dos 4 J sobe por cima dos títulos.
    for (const power of ['J', 'Q', 'K']) expect(zone('p1', power)!.querySelector('.zona-titulo')).toHaveClass('relative', 'z-[1]');
  });

  it('os 3 Q só acendem, sem nada atrás deles, e a folha não toca na muralha da cena da Defesa Absoluta', () => {
    const { container } = mount({ ...DRAFT, self: { ...DRAFT.self, defenseBuffs: ['Q', 'Q', 'Q'] } });
    const zone = container.querySelector('[data-campo="p1"] [data-poder="Q"]')!;
    expect(zone).toHaveAttribute('data-nivel', '2');
    // A muralha (o escudo tracejado que respirava atrás dos 3 Q) saiu (o autor, 2026-12-03): com 150% da altura das cartas, ela passava da
    // borda do campo e fazia a mesa rolar. Fica o aceso de papel das cartas.
    expect(zone.querySelector('[data-poder-camada] svg')).toBeNull();
    expect(zone.querySelector('[data-muralha-zona]')).toBeNull();
    // A cena (`AbsoluteDefense.tsx`) marca a muralha de tijolos com `data-muralha`: uma regra com esse seletor a faria pulsar durante a
    // cena, inclusive com movimento reduzido.
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    expect(css).not.toMatch(/\[data-muralha\]/);
  });

  it('a Fortaleza com a fileira cheia tem um medalhão que explica a exceção ao toque', async () => {
    const user = userEvent.setup();
    const { container } = mount({
      ...DRAFT,
      self: { ...DRAFT.self, defenseRow: [2, 3, 4, 5, 6, 7, 8, 9], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: false },
    });
    const zone = container.querySelector('[data-campo="p1"] [data-poder="Q"]')!;
    expect(zone).toHaveAttribute('data-nivel', '4');
    expect(zone.querySelector('[data-poder-camada="Q4"] [data-fortaleza]')).not.toBeNull();
    // Parado: sem a respiração da muralha.
    expect(zone.querySelector('[data-muralha-zona]')).toBeNull();
    const text = 'Com 4 Q, a primeira carta da sua Defesa fica na mesa depois dos ataques. Com a fileira cheia, ela sai como sempre.';
    const mark = screen.getByRole('button', { name: `Fortaleza: ${text}` });
    await user.click(mark);
    expect(mark).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('a aura da iniciativa no retrato de quem a segura há 5 rodadas seguidas, com o selo e o texto do leitor de tela (bloco C, ponto 11)', () => {
    const { container } = mount({ ...DRAFT, initiative: 'self', lastInitiative: { holder: 'self', changed: false, self: 9, opponent: 3, streak: 5 } });
    const mine = container.querySelector('[data-lado="voce"]')!;
    expect(mine.querySelector('[data-aura-iniciativa]')).toHaveAttribute('data-aura-iniciativa', '2');
    const seal = mine.querySelector('[data-selo-sequencia]')!;
    expect(seal).toHaveTextContent('×5');
    expect(seal).toHaveAttribute('aria-hidden', 'true');
    expect(within(mine as HTMLElement).getByText('5 rodadas seguidas com a iniciativa')).toHaveClass('sr-only');
    const theirs = container.querySelector('[data-lado="oponente"]')!;
    expect(theirs.querySelector('[data-aura-iniciativa]')).toBeNull();
    expect(theirs.querySelector('[data-selo-sequencia]')).toBeNull();
  });

  it('com 1 rodada, nem aura nem selo; com 2, só o selo', () => {
    const one = mount({ ...DRAFT, initiative: 'opponent', lastInitiative: { holder: 'opponent', changed: true, self: 0, opponent: 9, streak: 1 } });
    expect(one.container.querySelector('[data-aura-iniciativa]')).toBeNull();
    expect(one.container.querySelector('[data-selo-sequencia]')).toBeNull();
    one.unmount();
    const two = mount({ ...DRAFT, initiative: 'opponent', lastInitiative: { holder: 'opponent', changed: false, self: 0, opponent: 9, streak: 2 } });
    expect(two.container.querySelector('[data-aura-iniciativa]')).toBeNull();
    const seal = two.container.querySelector('[data-lado="oponente"] [data-selo-sequencia]')!;
    expect(seal).toHaveTextContent('×2');
    // Fixo no pé do retrato (2026-12-22): o canto de cima é da nuvem de pensamento.
    expect(seal).toHaveClass('-bottom-1.5');
  });

  it('o golpe que passa da vida que restava mostra 0, e não a vida negativa do motor (bloco B do playtest: a vida zera)', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, hp: -118 }, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'HP' } } });
    expect(placar().getByRole('meter', { name: 'Vida de André' })).toHaveAttribute('aria-valuenow', '0');
    expect(document.querySelector('[data-lado="voce"] [data-hp]')).toHaveTextContent(/^0$/);
  });

  it('o fim pela vida racha o retrato de quem perdeu, e só o dele (decisoes.md 2026-11-07 (3), B2); a W.O. não racha', () => {
    const first = mount({ ...DRAFT, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' } } });
    expect(first.container.querySelector('[data-derrotado]')).toBeNull();
    first.unmount();
    const { container } = mount({ ...DRAFT, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'HP' } } });
    expect(container.querySelector('[data-retrato="voce"]')).toHaveAttribute('data-derrotado');
    expect(container.querySelector('[data-retrato="oponente"]')).not.toHaveAttribute('data-derrotado');
    expect(placar().getByRole('meter', { name: 'Vida de André' })).toHaveAttribute('aria-valuenow', '187');
  });

  it('os campos não têm mais vida nem apelido', () => {
    mount();
    for (const name of ['Seu campo', 'Campo de Duda']) {
      const field = within(screen.getByRole('region', { name }));
      expect(field.queryByRole('meter')).toBeNull();
      expect(field.queryByRole('heading')).toBeNull();
      expect(screen.getByRole('region', { name }).querySelector('[data-hp]')).toBeNull();
    }
  });

  it('oponente fora da sala: a presença aparece em texto, no campo dele', () => {
    mount(DRAFT, { room: { seats: [seatOf('p1', 'André'), { ...seatOf('p2', 'Duda'), connected: false }] } });
    expect(within(screen.getByRole('region', { name: 'Campo de Duda' })).getByText('fora da sala')).toBeInTheDocument();
  });

  it('sem a sala (ainda), os nomes são "Você" e "Oponente"', () => {
    mount(DRAFT, { snapshot: { room: null } });
    expect(placar().getByRole('heading', { name: 'Oponente' })).toBeInTheDocument();
    expect(placar().getByRole('heading', { name: 'Você' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Campo de Oponente' })).toBeInTheDocument();
  });

  it('o relógio mora no placar; sem prazo, a rodada grande', () => {
    const first = mount(DRAFT, { state: { deadline: { kind: 'TURN', at: 21_000, players: ['p1'] } } });
    expect(placar().getByRole('timer')).toHaveTextContent('21');
    expect(placar().getByRole('heading', { name: 'Rodada 7' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Situação da rodada' })).queryByRole('timer')).toBeNull();
    expect(first.container.querySelector('[data-rodada-grande]')).toBeNull();
    first.unmount();
    mount();
    expect(placar().queryByRole('timer')).toBeNull();
    expect(placar().getByText('7')).toHaveAttribute('data-rodada-grande');
    expect(placar().getByRole('heading', { name: 'Rodada 7' })).toBeInTheDocument();
  });

  it('a placa diz a fase curta', () => {
    const cases: Array<[ViewSpec, string]> = [
      [DRAFT, 'Ataque'],
      [{ ...DRAFT, phase: 'ATTACK' }, 'Reação'],
      [{ ...DRAFT, phase: { kind: 'EQUIP' } }, 'Equipar'],
      [{ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p2' } }, 'Ordem'],
      [{ ...DRAFT, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'EXODIA' } } }, 'Fim'],
    ];
    for (const [spec, text] of cases) {
      const { container, unmount } = mount(spec);
      expect(container.querySelector('[data-fase-curta]')).toHaveTextContent(text);
      unmount();
    }
  });

  it('o placar de dano da iniciativa só no Ataque, você × o oponente, nos números de texto', () => {
    const first = mount({ ...DRAFT, self: { ...DRAFT.self, damageThisRound: 37 } });
    const score = first.container.querySelector('[data-placar-iniciativa]')!;
    expect(score).toHaveTextContent('37 × 0');
    expect(score.className).toContain('tabular-nums');
    expect(placar().getByText('Dano na rodada: você 37 · Duda 0')).toHaveClass('sr-only');
    first.unmount();
    const equip = mount({ ...DRAFT, phase: { kind: 'EQUIP' } });
    expect(equip.container.querySelector('[data-placar-iniciativa]')).toBeNull();
  });

  it('a faixa do meio não tem mais a iniciativa: a espada mora no retrato do dono, no placar', () => {
    const { container } = mount();
    const band = screen.getByRole('region', { name: 'Situação da rodada' });
    expect(within(band).queryByText('Iniciativa')).toBeNull();
    expect(band.querySelector('[data-iniciativa]')).toBeNull();
    const sword = screen.getByRole('region', { name: 'Placar' }).querySelector('[data-espada]');
    expect(sword).toHaveAttribute('data-iniciativa', 'voce');
    expect(sword).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('[data-espada]')).toHaveLength(1);
  });

  it('o retrato de quem tem a iniciativa leva a marca de dono', () => {
    const first = mount();
    expect(first.container.querySelector('[data-retrato="voce"]')).toHaveAttribute('data-dono');
    expect(first.container.querySelector('[data-retrato="oponente"]')).not.toHaveAttribute('data-dono');
    first.unmount();
    const theirs = mount({ ...DRAFT, initiative: 'opponent' });
    expect(theirs.container.querySelector('[data-retrato="oponente"]')).toHaveAttribute('data-dono');
    expect(theirs.container.querySelector('[data-retrato="voce"]')).not.toHaveAttribute('data-dono');
  });
});

describe('mesa: o seu retrato com a conta aberta (autor, 2026-12-26)', () => {
  const PHOTO = 'https://lh3.googleusercontent.com/a/foto';

  async function mountAs(options: AccountOptions, props: Partial<TableProps> = {}) {
    const fake = fakeAccount({ data: { apelido: 'Bia', avatar_url: PHOTO }, ...options });
    const { wrapper: Account } = fake;
    const { props: table, unmount } = mount(DRAFT, { props });
    unmount();
    const { container } = render(
      <Account>
        <Table {...table} />
      </Account>,
    );
    await act(flush);
    return { ...fake, container, mine: container.querySelector('[data-retrato="voce"]')!, theirs: container.querySelector('[data-retrato="oponente"]')! };
  }

  it('é a foto da conta, na insígnia da patente e com o nível; o do oponente não muda', async () => {
    const { container, mine, theirs } = await mountAs({ progress: progressOfLevel9() });
    expect(mine.querySelector('.nivel-foto img')).toHaveAttribute('src', PHOTO);
    expect(mine.querySelector('.nivel-retrato')).toHaveAttribute('data-patente', 'escudeiro');
    expect(mine.querySelector('.nivel-placa')).toHaveTextContent('9');
    expect(screen.getByRole('region', { name: 'Placar' })).toHaveTextContent('Escudeiro, nível 9');
    expect(theirs.querySelector('.nivel-retrato, .placar-foto')).toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com uma moldura em uso, o seu retrato a veste, e o do oponente não muda', async () => {
    const { mine, theirs } = await mountAs({ progress: progressOfLevel9({ worn: { frame: 'moldura-casa', title: null } }) });
    expect(mine.querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-casa');
    expect(mine.querySelector('.nivel-placa')).toHaveTextContent('9');
    expect(theirs.querySelector('.nivel-retrato, .placar-foto')).toBeNull();
  });

  it('sem o nível, é a foto na moldura de sempre', async () => {
    const { mine } = await mountAs({ progress: null });
    expect(mine.querySelector('.placar-foto img')).toHaveAttribute('src', PHOTO);
    expect(mine.querySelector('.nivel-retrato')).toBeNull();
  });

  it('o convidado segue com o Coringa, e nada é pedido', async () => {
    const { mine, load } = await mountAs({ signedIn: false });
    expect(mine.querySelector('.nivel-retrato, .placar-foto')).toBeNull();
    expect(mine.querySelector('svg')).not.toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('o replay mostra o retrato gravado com a partida', async () => {
    const { mine } = await mountAs({ progress: progressOfLevel9() }, { replay: true });
    expect(mine.querySelector('.nivel-retrato, .placar-foto')).toBeNull();
  });
});

describe('mesa: faixa central (spec §3.1)', () => {
  const band = () => within(screen.getByRole('region', { name: 'Situação da rodada' }));

  it('de quem é a vez, monte e cemitério (a rodada mora no placar)', () => {
    mount();
    expect(band().queryByRole('heading')).toBeNull();
    expect(band().getByText('Ataque · sua vez')).toBeInTheDocument();
    const view = scenarioAt(DRAFT).view;
    expect(band().getByText(String(view.deckCount))).toBeInTheDocument();
    expect(band().getByText('Monte')).toBeInTheDocument();
    expect(band().getByText('Cemitério')).toBeInTheDocument();
    expect(band().getByText('3')).toBeInTheDocument();
  });

  it('a vez do oponente, a escolha da ordem, a reação e o fim têm texto próprio', () => {
    const cases: Array<[ViewSpec, string]> = [
      [{ ...DRAFT, phase: 'WAITING' }, 'Ataque · vez de Duda'],
      [{ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p1' } }, 'Ataque · você escolhe a ordem'],
      [{ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p2' } }, 'Ataque · Duda escolhe a ordem'],
      [{ ...DRAFT, phase: 'ATTACK' }, 'Ataque · sua reação'],
      [{ ...DRAFT, phase: { kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' } }, 'Ataque · Duda pode reagir'],
      [{ ...DRAFT, phase: { kind: 'EQUIP' } }, 'Equipar · os dois montam'],
      [{ ...DRAFT, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'EXODIA' } } }, 'Fim de jogo'],
    ];
    for (const [spec, text] of cases) {
      const { unmount } = mount(spec);
      expect(band().getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it('o cemitério mostra a carta de cima e a quantidade; com onOpenGraveyard vira botão', async () => {
    const onOpenGraveyard = vi.fn();
    const user = userEvent.setup();
    const { view } = mount(DRAFT, { props: { onOpenGraveyard } });
    const top = view.graveyard.at(-1)!;
    const button = band().getByRole('button', { name: `Cemitério 3, a de cima é ${cardName(top)}` });
    await user.click(button);
    expect(onOpenGraveyard).toHaveBeenCalledTimes(1);
  });

  it('rótulo no nome: o botão do cemitério só tem "Cemitério 3" visível, e a carta de cima fica fora dele, só como desenho', () => {
    const { view } = mount(DRAFT, { props: { onOpenGraveyard: vi.fn() } });
    const top = view.graveyard.at(-1)!;
    const button = band().getByRole('button', { name: `Cemitério 3, a de cima é ${cardName(top)}` });
    expect(button.textContent).toBe('Cemitério 3');
    // A carta é irmã do botão, na mesma caixa; o botão cobre a caixa inteira (alvo de toque e clique iguais aos de antes).
    const box = button.parentElement!;
    expect(box.querySelector(`[data-card-id="${top.id}"]`)).not.toBeNull();
    expect(button.querySelector('[data-card-id]')).toBeNull();
    expect(box.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(box.className).toContain('relative');
    expect(box.className).toContain('min-h-11');
    expect(button.className).toContain('after:absolute');
    expect(button.className).toContain('after:inset-0');
  });

  it('cemitério vazio: o texto visível é "Cemitério vazio", com espaço entre as palavras', () => {
    mount({ ...DRAFT, graveyard: [] }, { props: { onOpenGraveyard: vi.fn() } });
    expect(band().getByRole('button', { name: 'Cemitério vazio' }).textContent).toBe('Cemitério vazio');
  });

  it('sem onOpenGraveyard, é só informação (nenhum botão)', () => {
    mount();
    // O único botão do trilho, abaixo do PC, é o carimbo da consulta de ataques especiais (`specials-guide.test.tsx`).
    expect(band().queryAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Consultar ataques especiais']);
    expect(band().getByText('Cemitério')).toBeInTheDocument();
  });

  it('cemitério vazio', () => {
    mount({ ...DRAFT, graveyard: [] });
    expect(band().getByText('vazio')).toBeInTheDocument();
  });

  it('sem contador de rodadas sem dano nem Pressão da mesa (as duas regras saíram no sub-projeto 5)', () => {
    mount(DRAFT);
    expect(band().queryByText(/Sem dano/i)).not.toBeInTheDocument();
    expect(band().queryByRole('group', { name: /Rodadas sem dano/ })).not.toBeInTheDocument();
    expect(band().queryByText(/anti-travamento|Pressão/)).not.toBeInTheDocument();
  });

  it('a iniciativa diz de quem é e a ordem escolhida na rodada (na placa, para o leitor de tela; a faixa não a repete)', () => {
    mount();
    expect(placar().getByText('Iniciativa: Você, atacando primeiro')).toHaveClass('sr-only');
    expect(band().queryByText(/Iniciativa|atacando/)).toBeNull();
  });

  it('a iniciativa do oponente, ou a ordem em que se ataca, muda o texto', () => {
    mount({ ...DRAFT, initiative: 'opponent', firstToAttack: 'opponent' });
    expect(placar().getByText('Iniciativa: Duda, atacando primeiro')).toBeInTheDocument();
  });

  it('quem tem a iniciativa pode atacar em segundo', () => {
    mount({ ...DRAFT, initiative: 'opponent', firstToAttack: 'self' });
    expect(placar().getByText('Iniciativa: Duda, atacando em segundo')).toBeInTheDocument();
  });

  it('quem tem a iniciativa e escolheu Defender aparece defendendo (regras 16)', () => {
    mount({ ...DRAFT, config: { defendChoice: true }, initiative: 'opponent', firstToAttack: 'self', opponent: { ...DRAFT.opponent, defending: true } });
    expect(placar().getByText('Iniciativa: Duda, defendendo')).toBeInTheDocument();
  });

  it('antes da escolha da ordem, a iniciativa não promete uma ordem', () => {
    mount({ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p1' } });
    expect(placar().getByText('Iniciativa: Você, escolhendo a ordem')).toBeInTheDocument();
  });

  it('no Equipar não há ordem ainda: só de quem é a iniciativa', () => {
    mount({ ...DRAFT, phase: { kind: 'EQUIP' } });
    expect(placar().getByText('Iniciativa: Você')).toBeInTheDocument();
  });

  // O placar da iniciativa (autor, 2026-10-31: "não tá claro pro jogador").
  it('na rodada de Ataque, a placa diz o dano de cada um na rodada', () => {
    const { container } = mount({ ...DRAFT, self: { ...DRAFT.self, damageThisRound: 12 }, opponent: { ...DRAFT.opponent, damageThisRound: 8 } });
    expect(placar().getByText('Dano na rodada: você 12 · Duda 8')).toBeInTheDocument();
    expect(container.querySelector('[data-placar-iniciativa]')).toHaveTextContent('12 × 8');
  });

  it('fora do Ataque, a placa diz (ao leitor de tela) por que a iniciativa está com quem está: sorteada, mais dano ou empate', () => {
    const equip = { ...DRAFT, phase: { kind: 'EQUIP' } } satisfies ViewSpec;
    const first = mount(equip);
    expect(placar().getByText('sorteada no início')).toBeInTheDocument();
    first.unmount();
    const lead = mount({ ...equip, lastInitiative: { holder: 'self', changed: true, self: 14, opponent: 9 } });
    expect(placar().getByText('mais dano na última rodada (14 × 9)')).toBeInTheDocument();
    lead.unmount();
    mount({ ...equip, initiative: 'opponent', lastInitiative: { holder: 'opponent', changed: false, self: 5, opponent: 5 } });
    expect(placar().getByText('empate na última rodada (5 × 5)')).toBeInTheDocument();
  });

  it('na escolha da ordem, a placa diz o motivo, não o placar zerado da rodada nova', () => {
    const { container } = mount({ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p1' }, lastInitiative: { holder: 'self', changed: false, self: 20, opponent: 3 } });
    expect(placar().getByText('mais dano na última rodada (20 × 3)')).toBeInTheDocument();
    expect(placar().queryByText(/Dano na rodada/)).not.toBeInTheDocument();
    expect(container.querySelector('[data-placar-iniciativa]')).toBeNull();
  });

  it('o relógio mostra os segundos que faltam pelo relógio do servidor', () => {
    mount(DRAFT, { state: { deadline: { kind: 'TURN', at: 21_000, players: ['p1'] } } });
    const clock = placar().getByRole('timer');
    expect(clock).toHaveTextContent('21');
    expect(clock).not.toHaveAttribute('aria-live', 'assertive');
  });

  it('sem prazo (treino, ou entre fases), não há relógio', () => {
    mount();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});

describe('mesa: o "novo" (spec §10.5)', () => {
  it('uma carta marcada leva ", novo" no nome acessível e o sinal vermelho', () => {
    const { view } = scenarioAt(DRAFT);
    const id = view.opponent.attackRow[1]!.id;
    mount(DRAFT, { snapshot: { marks: { cards: new Set([id]), zones: new Set() } } });
    const marked = screen.getByRole('img', { name: '9 de ouros, novo' });
    expect(marked).toHaveAttribute('data-novo', 'true');
    expect(marked.querySelector('[data-marca-novo]')).not.toBeNull();
    expect(screen.queryByRole('img', { name: '9 de ouros' })).not.toBeInTheDocument();
  });

  it('a frente marcada junta as duas dicas', () => {
    const { view } = scenarioAt(DRAFT);
    mount(DRAFT, { snapshot: { marks: { cards: new Set([view.opponent.attackRow[0]!.id]), zones: new Set() } } });
    expect(screen.getByRole('img', { name: '6 de copas, sai primeiro, novo' })).toBeInTheDocument();
  });

  it('passar o mouse numa carta marcada avisa a sessão (onSeen) com o id', async () => {
    const onSeen = vi.fn();
    const user = userEvent.setup();
    const { view } = scenarioAt(DRAFT);
    const id = view.opponent.attackRow[1]!.id;
    mount(DRAFT, { snapshot: { marks: { cards: new Set([id]), zones: new Set() } }, props: { onSeen } });
    await user.hover(screen.getByRole('img', { name: '9 de ouros, novo' }));
    expect(onSeen).toHaveBeenCalledWith(id);
  });

  it('uma carta sem marca não avisa nada', async () => {
    const onSeen = vi.fn();
    const user = userEvent.setup();
    mount(DRAFT, { props: { onSeen } });
    await user.hover(screen.getByRole('img', { name: '9 de ouros' }));
    expect(onSeen).not.toHaveBeenCalled();
  });

  it('a vida marcada não leva selo nem ", novo", e a marca se apaga ao passar o mouse', async () => {
    const onSeen = vi.fn();
    const user = userEvent.setup();
    mount(DRAFT, {
      snapshot: { marks: { cards: new Set(), zones: new Set(['opponentHp', 'selfHp'] as const) } },
      props: { onSeen },
    });
    const hp = screen.getByRole('meter', { name: 'Vida de Duda' });
    expect(screen.getByRole('meter', { name: 'Vida de André' })).toBeInTheDocument();
    expect(document.querySelector('[data-marca-novo]')).toBeNull();
    await user.hover(hp);
    expect(onSeen).toHaveBeenCalledWith(zoneKey('opponentHp'));
  });
});

describe('mesa: alvos e seleção (para a Tarefa 20)', () => {
  it('os alvos ganham ", alvo possível" e viram botões que devolvem o id', async () => {
    const onSelectTarget = vi.fn();
    const user = userEvent.setup();
    const { view } = scenarioAt(DRAFT);
    const guardId = view.opponent.guard[0]!.id;
    mount(DRAFT, { props: { targetIds: new Set([guardId]), onSelectTarget } });
    const target = screen.getByRole('button', { name: /^K de .+, alvo possível$/ });
    expect(target).toHaveAttribute('data-card-id', guardId);
    await user.click(target);
    expect(onSelectTarget).toHaveBeenCalledWith(guardId);
  });

  it('sem onSelectTarget, o alvo continua destacado mas não é botão', () => {
    const { view } = scenarioAt(DRAFT);
    mount(DRAFT, { props: { targetIds: new Set([view.opponent.guard[0]!.id]) } });
    expect(screen.queryByRole('button', { name: /alvo possível/ })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^K de .+, alvo possível$/ })).toHaveAttribute('data-alvo', 'true');
  });
});

describe('mesa: histórico (spec §3.1, §7, §10.5)', () => {
  const view = scenarioAt(DRAFT).view;
  const attack: GameEvent = { type: 'AttackDeclared', player: 'p1' };
  const guard: GameEvent = { type: 'GuardPlayed', player: 'p2', cards: [view.opponent.guard[0]!] };

  function withHistory(base: number | null) {
    const mounted = mount(DRAFT, { state: { seq: 2, events: [attack] } });
    act(() => mounted.connection.emitState(stateMessage(view, { seq: 3, events: [guard] })));
    mounted.unmount();
    return mount(DRAFT, { snapshot: { ...mounted.session.snapshot(), marksBaseSeq: base } });
  }

  const panel = () => screen.getByRole('complementary', { name: 'Histórico da partida' });

  it('é uma região aria-live="polite" com as linhas do histórico', () => {
    withHistory(null);
    const list = within(panel()).getByRole('list');
    expect(list).toHaveAttribute('aria-live', 'polite');
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([`Rodada ${view.round}: Ataque`, 'Você declarou o ataque', 'Duda pôs 1 K na Guarda']);
  });

  it('mostra a sala e o placar', () => {
    withHistory(null);
    expect(within(panel()).getByText('ABC234')).toBeInTheDocument();
    expect(within(panel()).getByText('André 1 × 0 Duda')).toBeInTheDocument();
  });

  it('as linhas depois da base das marcas levam "novo"; as antigas não', () => {
    withHistory(2);
    const items = within(panel()).getAllByRole('listitem');
    expect(within(items[2]!).getByText('novo')).toBeInTheDocument();
    expect(within(items[1]!).queryByText('novo')).not.toBeInTheDocument();
    expect(within(items[0]!).queryByText('novo')).not.toBeInTheDocument();
  });

  it('o botão da gaveta conta o que é novo e abre e fecha a lista', async () => {
    const user = userEvent.setup();
    withHistory(1);
    const toggle = screen.getByRole('button', { name: 'Histórico, 3 novos' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', panel().id);
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Fechar o histórico' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('abrir a gaveta conta como ver as linhas (spec §10.5): o contador zera, e só a linha que chega depois acende de novo', async () => {
    const user = userEvent.setup();
    const mounted = withHistory(1);
    await user.click(screen.getByRole('button', { name: 'Histórico, 3 novos' }));
    await user.click(screen.getByRole('button', { name: 'Fechar o histórico' }));
    expect(screen.getByRole('button', { name: 'Histórico' })).toBeInTheDocument();
    // Dentro da lista, as marcas "novo" seguem a regra das marcas: apagam na próxima jogada voluntária.
    expect(within(panel()).getAllByText('novo')).toHaveLength(3);
    // Uma linha nova depois de ver: o contador volta a 1.
    const { history } = mounted.props.snapshot;
    const line = { seq: 4, kind: 'event' as const, text: 'Duda declarou o ataque' };
    mounted.rerender(<Table {...mounted.props} snapshot={{ ...mounted.props.snapshot, history: { ...history, lines: [...history.lines, line] } }} />);
    expect(screen.getByRole('button', { name: 'Histórico, 1 novo' })).toBeInTheDocument();
  });

  it('uma nota que chega sem state novo (com o seq da última linha) também acende o contador depois de ver', async () => {
    const user = userEvent.setup();
    const mounted = withHistory(1);
    await user.click(screen.getByRole('button', { name: 'Histórico, 3 novos' }));
    await user.click(screen.getByRole('button', { name: 'Fechar o histórico' }));
    const { history } = mounted.props.snapshot;
    const note = appendNote(history, 'Duda voltou');
    expect(note.lines.at(-1)!.seq).toBe(history.lines.at(-1)!.seq);
    mounted.rerender(<Table {...mounted.props} snapshot={{ ...mounted.props.snapshot, history: note }} />);
    expect(screen.getByRole('button', { name: 'Histórico, 1 novo' })).toBeInTheDocument();
  });

  it('Esc fecha a gaveta e devolve o foco ao botão', async () => {
    const user = userEvent.setup();
    withHistory(null);
    const toggle = screen.getByRole('button', { name: 'Histórico' });
    await user.click(toggle);
    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('o texto da linha e o "novo" ficam separados por um espaço (leitor de tela)', () => {
    withHistory(2);
    const items = within(panel()).getAllByRole('listitem');
    expect(items[2]!.textContent).toBe('Duda pôs 1 K na Guarda novo');
  });

  it('fechada, a gaveta sai da vista mas continua na árvore (a região ao vivo anuncia); aberta, vira uma folha', async () => {
    const user = userEvent.setup();
    withHistory(null);
    // Em toda tela (no PC também, decisoes.md 2026-11-26 (8), D1): fechada, sr-only; aberta, a folha (no PC, pela direita).
    expect(panel()).toHaveClass('sr-only');
    expect(panel()).not.toHaveClass('fixed');
    expect(within(panel()).getByRole('list')).toHaveAttribute('aria-live', 'polite');
    expect(within(panel()).getByRole('button', { name: 'Fechar o histórico', hidden: true })).toHaveAttribute('tabindex', '-1');
    await user.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(panel()).toHaveClass('fixed', 'pc:right-0', 'pc:inset-y-0');
    expect(panel()).not.toHaveClass('sr-only');
    expect(within(panel()).getByRole('button', { name: 'Fechar o histórico' })).toHaveFocus();
  });

  describe('lista rolável focável (axe: scrollable-region-focusable)', () => {
    const lines = () => within(panel()).getByRole('region', { name: 'Linhas do histórico', hidden: true });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('gaveta fechada: sem rolagem e fora do Tab, para não sobrar parada invisível; aberta: focável', async () => {
      const user = userEvent.setup();
      withHistory(null);
      expect(lines()).not.toHaveAttribute('tabindex');
      expect(lines()).toHaveClass('overflow-hidden');
      await user.click(screen.getByRole('button', { name: 'Histórico' }));
      expect(lines()).toHaveAttribute('tabindex', '0');
      expect(lines().className).toContain('overflow-y-auto');
      expect(lines()).not.toHaveClass('overflow-hidden');
    });

    it('a media query do PC é o ponto `pc` do tema (styles.css), sem número solto', () => {
      const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
      const px = /--breakpoint-pc:\s*(\d+)px/.exec(css)?.[1];
      expect(px).toBeDefined();
      expect(PC_QUERY).toBe(`(min-width: ${px}px)`);
    });

    it('no PC também é gaveta (decisoes.md 2026-11-26 (8), D1): fechada, a lista fica fora do Tab', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(min-width: 1024px)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      withHistory(null);
      expect(lines()).not.toHaveAttribute('tabindex');
    });
  });

  describe('rolagem da lista', () => {
    /** A lista de rolagem com medidas de mentira (o jsdom não faz layout): 1000 de altura, 200 visíveis. */
    function scroller(top: number) {
      const mounted = mount(DRAFT, { state: { seq: 2, events: [attack] } });
      const list = within(panel()).getByRole('list').parentElement!;
      let scrollTop = top;
      Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 1000 });
      Object.defineProperty(list, 'clientHeight', { configurable: true, value: 200 });
      Object.defineProperty(list, 'scrollTop', {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = value;
        },
      });
      const addLine = () => {
        act(() => mounted.connection.emitState(stateMessage(view, { seq: 5, events: [guard] })));
        mounted.rerender(<Table {...mounted.props} snapshot={mounted.session.snapshot()} />);
      };
      return { list, addLine, top: () => scrollTop };
    }

    it('no fim da lista, a linha nova a puxa para baixo', () => {
      const { list, addLine, top } = scroller(800);
      fireEvent.scroll(list);
      addLine();
      expect(top()).toBe(1000);
    });

    it('quem subiu para ler o que ficou para cima não é interrompido', () => {
      const { list, addLine, top } = scroller(100);
      fireEvent.scroll(list);
      addLine();
      expect(top()).toBe(100);
    });

    it('perto do fim (até 24 px) ainda conta como no fim', () => {
      const { list, addLine, top } = scroller(780);
      fireEvent.scroll(list);
      addLine();
      expect(top()).toBe(1000);
    });

    it('voltar ao fim com a rolagem religa o acompanhamento', () => {
      const { list, addLine, top } = scroller(100);
      fireEvent.scroll(list);
      list.scrollTop = 800;
      fireEvent.scroll(list);
      addLine();
      expect(top()).toBe(1000);
    });
  });

  it('um novo só: singular', () => {
    withHistory(2);
    expect(screen.getByRole('button', { name: 'Histórico, 1 novo' })).toBeInTheDocument();
  });
});

describe('mesa: números de jogo sem textura (spec §10.7)', () => {
  const textured = (el: Element) => el.closest('.textura') !== null || (el as HTMLElement).style.filter !== '';

  it('vida, totais, relógio, rodadas sem dano, monte, cemitério e placar ficam fora da textura', () => {
    const { container } = mount(DRAFT, { state: { deadline: { kind: 'TURN', at: 21_000, players: ['p1'] } } });
    const numbers: Element[] = [
      ...container.querySelectorAll('[data-total]'),
      ...container.querySelectorAll('[data-hp]'),
      ...container.querySelectorAll('[data-numero]'),
      screen.getByRole('timer'),
      screen.getByText('André 1 × 0 Duda'),
    ];
    expect(numbers.length).toBeGreaterThan(12);
    for (const el of numbers) expect(textured(el), el.outerHTML).toBe(false);
    for (const el of numbers) expect(el.className).toMatch(/tabular-nums|font-texto/);
  });

  it('a textura existe nos títulos (e só neles)', () => {
    const { container } = mount();
    const titles = [...container.querySelectorAll('.textura')];
    expect(titles.length).toBeGreaterThan(0);
    for (const title of titles) {
      expect(title.textContent).toMatch(/^(Rodada \d+|Histórico)$/);
    }
    expect(container.querySelector('main')?.classList.contains('textura')).toBe(false);
  });

  it('o grão do papel fica por baixo do conteúdo, nunca por cima', () => {
    const { container } = mount();
    const grain = container.querySelectorAll('[data-grao]');
    expect(grain.length).toBeGreaterThan(0);
    for (const layer of grain) {
      expect(layer).toHaveAttribute('aria-hidden', 'true');
      expect(layer.className).toContain('-z-10');
      expect(layer.className).toContain('pointer-events-none');
    }
  });
});

describe('mesa: página (spec §3.2)', () => {
  it('ocupa 100dvh, respeita as margens seguras e não deixa o puxar-para-atualizar recarregar', () => {
    const { container } = mount();
    const main = container.querySelector('main')!;
    expect(main.className).toContain('h-dvh');
    expect(main.className).toContain('overscroll-none');
    expect(main.className).toContain('env(safe-area-inset-top)');
    expect(main.className).toContain('env(safe-area-inset-left)');
    expect(main.className).toContain('env(safe-area-inset-right)');
    expect(document.documentElement).toHaveClass('mesa-ativa');
  });

  it('devolve o overscroll da página ao sair da mesa', () => {
    const { unmount } = mount();
    unmount();
    expect(document.documentElement).not.toHaveClass('mesa-ativa');
  });

  it('a fileira não corta o anel de foco (sem overflow hidden) e as cartas focáveis sobem de camada', () => {
    const { container } = mount(DRAFT, { props: { onSelectCard: () => undefined } });
    for (const row of container.querySelectorAll('[role="group"]')) {
      expect(row.className).not.toContain('overflow-hidden');
      for (const ancestor of [row.parentElement, row.querySelector('ul')]) {
        expect(ancestor?.className ?? '').not.toContain('overflow-hidden');
      }
    }
    const button = screen.getAllByRole('button').find((b) => b.hasAttribute('data-card-id'))!;
    expect(button.className).toContain('focus-visible:z-10');
  });

  it('a barra de ação entra abaixo da mão', () => {
    mount(DRAFT, { props: { actionBar: <button type="button">Atacar</button> } });
    const hand = screen.getByRole('list', { name: 'Sua mão' });
    const bar = screen.getByRole('button', { name: ATTACK_BUTTON });
    expect(hand.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('sem state, não desenha nada', () => {
    const { container } = mount(DRAFT, { snapshot: { state: null } });
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Card', () => {
  const k = { id: 'k1', kind: 'K', suit: 'paus' } as const;
  const wild = { id: 'w1', kind: 'WILD' } as const;
  const seven = { id: 'n7', kind: 'NUM', value: 7, suit: 'copas' } as const;

  it('o nome acessível: valor e naipe, mais as dicas', () => {
    expect(cardName(seven)).toBe('7 de copas');
    expect(cardName(k)).toBe('K de paus');
    expect(cardName(wild)).toBe('Coringa Selvagem');
    expect(cardName(wild, 'Q')).toBe('Coringa Selvagem como Q');
    render(<Card card={seven} size="field" front marked />);
    expect(screen.getByRole('img', { name: '7 de copas, sai primeiro, novo' })).toBeInTheDocument();
  });

  it('naipes vermelhos e pretos têm formas próprias (nunca só a cor)', () => {
    const shapes = (['copas', 'ouros', 'espadas', 'paus'] as const).map((suit) => {
      const { container, unmount } = render(<Card card={{ id: suit, kind: 'K', suit }} size="mini" />);
      const d = container.querySelector('svg path')?.getAttribute('d');
      unmount();
      return d;
    });
    expect(new Set(shapes).size).toBe(4);
  });

  it('o texto das cartas de naipe vermelho usa o vermelho; as pretas, a tinta', () => {
    const { container, rerender } = render(<Card card={seven} size="field" />);
    expect(container.querySelector('[data-valor]')?.className).toContain('text-vermelho');
    rerender(<Card card={{ ...seven, suit: 'paus' }} size="field" />);
    expect(container.querySelector('[data-valor]')?.className).toContain('text-tinta');
  });

  it('com onSelect é um botão com aria-pressed; sem, é uma imagem', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Card card={k} size="hand" onSelect={onSelect} selected />);
    const button = screen.getByRole('button', { name: 'K de paus' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
    rerender(<Card card={k} size="hand" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'K de paus' })).toBeInTheDocument();
  });

  it('o title diz o papel e o efeito, e o hint de quem chama o substitui', () => {
    const { rerender } = render(<Card card={k} size="mini" />);
    expect(screen.getByRole('img')).toHaveAttribute('title', expect.stringMatching(/Guarda.*absorve/));
    rerender(<Card card={k} size="mini" hint="dica própria" />);
    expect(screen.getByRole('img')).toHaveAttribute('title', 'dica própria');
    rerender(<Card card={wild} size="mini" />);
    expect(screen.getByRole('img')).toHaveAttribute('title', expect.stringMatching(/J, Q ou A/));
  });

  it('nenhum utilitário de box-shadow na carta: o halo de foco e o anel ouro são os donos dele', () => {
    // Um `shadow-*` (camada de utilitários) apagaria o halo global de `:focus-visible` (camada base) e disputaria o anel.
    for (const size of ['field', 'mini', 'hand'] as const) {
      for (const props of [{}, { selected: true }, { target: true }, { quad: true }, { onSelect: () => undefined }]) {
        const { container, unmount } = render(<Card card={k} size={size} {...props} />);
        const tokens = (container.firstElementChild?.className ?? '').split(/\s+/);
        expect(tokens.length).toBeGreaterThan(5); // o teste só vale se de fato leu as classes
        expect(tokens.filter((token) => /(^|:)shadow-/.test(token))).toEqual([]);
        unmount();
      }
    }
  });

  it('um fundo só por carta: duas classes bg-* disputam a propriedade e a ordem do CSS gerado decide', () => {
    // Na versão com `bg-papel` fixo mais `bg-ouro`, o CSS do Tailwind põe `.bg-papel` depois e o papel vence:
    // a quadra e o Selvagem perdiam o ouro.
    const cases = [
      { name: 'comum', card: k, props: {}, bg: 'bg-papel' },
      { name: 'Selvagem', card: wild, props: {}, bg: 'bg-ouro' },
      { name: 'quadra', card: seven, props: { quad: true }, bg: QUAD_FACE },
      { name: 'Selvagem em quadra', card: wild, props: { quad: true }, bg: 'bg-ouro' },
      { name: 'selecionada', card: k, props: { selected: true, onSelect: () => undefined }, bg: 'bg-papel' },
      { name: 'alvo', card: k, props: { target: true }, bg: 'bg-papel' },
    ];
    for (const { name, card, props, bg } of cases) {
      for (const size of ['field', 'mini', 'hand'] as const) {
        const { container, unmount } = render(<Card card={card} size={size} {...props} />);
        const tokens = (container.firstElementChild?.className ?? '').split(/\s+/);
        expect(tokens.filter((token) => /^bg-/.test(token)), `${name} (${size})`).toEqual([bg]);
        unmount();
      }
    }
  });

  it('no cemitério perde a cor', () => {
    render(<Card card={k} size="mini" grave />);
    expect(screen.getByRole('img').className).toContain('grayscale');
  });
});

describe('mesa: acessibilidade (axe)', () => {
  it('a mesa cheia, com buffs, Reflect, Defesa Absoluta e marcas, não tem violações sérias', async () => {
    const spec: ViewSpec = {
      ...DRAFT,
      self: {
        ...DRAFT.self,
        attackRow: [7, 7, 7, 7, 3],
        attackBuffs: ['J', 'J', 'J', 'J'],
        absoluteDefense: true,
        resurrections: [{ row: 'ATK', value: 7 }],
      },
      opponent: { ...DRAFT.opponent, reflect: true },
    };
    const { view } = scenarioAt(spec);
    const { container } = mount(spec, {
      state: { deadline: { kind: 'TURN', at: 21_000, players: ['p1'] } },
      snapshot: {
        marks: { cards: new Set([view.opponent.attackRow[0]!.id]), zones: new Set(['opponentHp'] as const) },
        marksBaseSeq: 0,
      },
      props: { onSelectCard: () => undefined, onOpenGraveyard: () => undefined, actionBar: <button type="button">Atacar</button> },
    });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com a gaveta aberta e a mesa vazia também não', async () => {
    const user = userEvent.setup();
    const { container } = mount({ ...DRAFT, self: { hand: [] }, opponent: { hand: [] }, graveyard: [] });
    await user.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
