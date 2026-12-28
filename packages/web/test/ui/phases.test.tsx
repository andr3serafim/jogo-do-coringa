// As fases e os avisos da mesa (spec §3.5 a §3.9, §6.2, §10.3): Equipar carta a carta, escolha da ordem, janela de
// reação, relógio (urgência, "tempo esgotado" e anúncios) e os avisos de conexão e de presença. A mesa é a `PlayTable`
// sobre uma `Session` de verdade, com `FakeConnection`; toda jogada enviada também é conferida contra o motor
// (`applyAction`). Os testes de relógio usam timers falsos: o relógio local (`Date`) e o do servidor
// (`connection.now`) andam juntos pelo `tick`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyAction, attackPower, defensePower, type SpecialCard } from '@coringa/engine';
import type { Deadline, PlayerAction, RoomMessage, StateMessage } from '@coringa/protocol';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../src/model/session.ts';
import { REVEAL } from '../../src/model/table-motion.ts';
import { DEFAULT_PREFS, type Prefs } from '../../src/model/storage.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { pickCards } from '../../src/ui/table/ActionBar.tsx';
import { deferredAck, FakeConnection, scenarioAt, stateMessage, type CardSpec, type ViewSpec } from '../fixtures.ts';
import { ATTACK_BUTTON, roomMessage, seriousViolations, startsWith } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string, extra: { connected?: boolean; woAt?: number } = {}) => ({
  playerId,
  nickname,
  connected: true,
  ready: true,
  wantsRematch: false,
  ...extra,
});

/** O rascunho da Peleja: a minha vez, com ATK 152 contra a DEF 42 de Duda (um K na Guarda dele) e 84 contra a minha DEF 46. */
const DRAFT: ViewSpec = {
  round: 7,
  self: {
    hp: 187,
    hand: ['K', 'A', 'Q'],
    attackRow: [8, 4, 10, 7, 9],
    defenseRow: [3, 6, 9, 5],
    // Um J a mais de cada lado mantém as contas sem a Pressão da mesa (saiu no sub-projeto 5): 38 × 4 e 28 × 3.
    attackBuffs: ['J', 'WILD', 'J'],
    defenseBuffs: ['Q'],
    guard: ['K'],
  },
  opponent: {
    hp: 214,
    hand: ['A', 'K', 'WILD'],
    attackRow: [6, 9, 3, 10],
    defenseRow: [5, 7, 2],
    attackBuffs: ['J', 'J'],
    defenseBuffs: ['Q', 'Q'],
    guard: ['K'],
  },
  graveyard: [3, 5, 8],
};

/** Rodada de Equipar: 3 numéricas minhas (7, 7, 3) e 3 de Duda, com as duas fileiras ainda com vaga. */
const EQUIP: ViewSpec = {
  ...DRAFT,
  phase: { kind: 'EQUIP' },
  self: { ...DRAFT.self, pending: [7, 7, 3] },
  opponent: { ...DRAFT.opponent, pending: [5, 2, 9] },
};

/** As duas fileiras cheias: as três opções de troca. */
const FULL: ViewSpec = {
  ...EQUIP,
  self: { ...EQUIP.self, attackRow: [8, 4, 10, 7, 9, 2, 6], defenseRow: [3, 6, 9, 5, 2, 4, 8] },
};

const ORDER: ViewSpec = { ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p1' } };

interface MountOptions {
  state?: Partial<Omit<StateMessage, 't' | 'view'>>;
  room?: Partial<RoomMessage>;
  prefs?: Partial<Prefs>;
  /** Timers falsos: `Date`, `setTimeout` e `setInterval` ficam nas mãos do teste. */
  fake?: boolean;
  before?: ReactNode;
}

const sessions: Session[] = [];

afterEach(() => {
  for (const session of sessions.splice(0)) session.dispose();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount(spec: ViewSpec = DRAFT, options: MountOptions = {}) {
  if (options.fake) {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    // A Testing Library só avança os timers falsos de um `jest` global; sem ele, o `await user.click` espera para sempre.
    vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
  }
  const { state: game, view } = scenarioAt(spec);
  const me = spec.me ?? 'p1';
  const room = roomMessage({
    status: 'PLAYING',
    seats: me === 'p1' ? [seatOf('p1', 'André'), seatOf('p2', 'Duda')] : [seatOf('p1', 'Duda'), seatOf('p2', 'André')],
    score: { p1: 0, p2: 0 },
    ...options.room,
  });
  const connection = new FakeConnection({ playerId: me, room, state: stateMessage(view, options.state), now: 0 });
  const session = new Session(
    connection,
    {
      now: () => Date.now(),
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    },
    { ...DEFAULT_PREFS, ...options.prefs },
  );
  sessions.push(session);
  const user = options.fake ? userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) : userEvent.setup();
  const rendered = render(
    <>
      {options.before}
      <PlayTable session={session} />
    </>,
  );
  return { game, view, me, connection, session, user, ...rendered };
}

type Mounted = ReturnType<typeof mount>;

/** Anda o relógio local e o do servidor juntos, e deixa os ouvintes de tempo rodarem. */
function tick(m: Mounted, ms: number) {
  act(() => {
    m.connection.now += ms;
    vi.advanceTimersByTime(ms);
  });
}

const acts = (m: Mounted) => m.connection.sent.flatMap((s) => (s.type === 'act' ? [s.action] : []));

/** A jogada enviada, que também precisa ser aceita pelo motor (spec §1.5, passo 2). */
function sentAction(m: Mounted): PlayerAction {
  const sent = acts(m);
  expect(sent).toHaveLength(1);
  const action = sent[0]!;
  expect(applyAction(m.game, m.me, action).ok).toBe(true);
  return action;
}

const equipPanel = () => screen.getByRole('region', { name: 'Equipar' });
const inEquip = () => within(equipPanel());
const orderPanel = () => screen.getByRole('region', { name: 'Escolha da ordem' });
const bar = () => screen.getByRole('region', { name: 'Ações' });
const inBar = () => within(bar());
const placar = () => within(screen.getByRole('region', { name: 'Placar' }));
const handList = () => within(screen.getByRole('list', { name: 'Sua mão' }));
const live = () => document.querySelector('[aria-live="assertive"]') as HTMLElement;

const dest = (name: string) => inEquip().getByRole('button', { name });
/** Uma numérica do Equipar, pelo id (o botão da lista "Suas numéricas"). */
const pendingCard = (id: string) => equipPanel().querySelector<HTMLElement>(`[data-card-id="${id}"]`)!;
const choose = async (m: Mounted, ...names: string[]) => {
  for (const name of names) await m.user.click(dest(name));
};

const deadline = (kind: Deadline['kind'], at: number, players: Deadline['players'] = ['p1']): Deadline => ({ kind, at, players });

// ---------------------------------------------------------------------------------------------

describe('Equipar (spec §3.5; livre desde a E2 do sub-projeto 5)', () => {
  it('"Faltam 3 cartas", todas as numéricas à vista (a primeira escolhida) e os destinos com os nomes do terminal', () => {
    const m = mount(EQUIP);
    expect(inEquip().getByText('Faltam 3 cartas')).toBeInTheDocument();
    const cards = within(inEquip().getByRole('list', { name: 'Suas numéricas' })).getAllByRole('button');
    expect(cards.map((c) => c.getAttribute('data-card-id'))).toEqual(m.view.self.pending.map((c) => c.id));
    expect(cards.map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(cards[0]).toHaveAccessibleName(new RegExp(`^7 de ${m.view.self.pending[0]!.suit}`));
    const buttons = within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button');
    // Sem palavra à vista (decisoes.md 2026-11-28 (5)): o nome está no `aria-label` e o do terminal, na dica do mouse.
    expect(buttons.map((b) => b.textContent)).toEqual(['', '']);
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Equipar ataque', 'Equipar defesa']);
    expect(buttons.map((b) => b.getAttribute('title'))).toEqual(['Fileira de Ataque', 'Fileira de Defesa']);
  });

  it('a numérica posta pelo toque voa em curva do painel até a vaga da fileira, como a do oponente (2026-12-16)', async () => {
    const calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }> = [];
    const animate = Element.prototype.animate;
    const measure = Element.prototype.getBoundingClientRect;
    Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      calls.push({ el: this, frames, options });
      return { cancel() {} } as Animation;
    } as Element['animate'];
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return (this.closest('[data-step="cartas"]') ? { left: 400, top: 600, width: 80, height: 112 } : { left: 40, top: 400, width: 40, height: 56 }) as DOMRect;
    };
    try {
      const m = mount(EQUIP);
      const id = m.view.self.pending[0]!.id;
      await m.user.click(within(inEquip().getByRole('list', { name: 'Destinos' })).getByRole('button', { name: 'Equipar ataque' }));
      const flight = calls.find((call) => call.el.hasAttribute('data-voo-equipar'));
      expect(document.querySelector(`[data-fileira] [data-card-id="${id}"]`)).toHaveStyle({ visibility: 'hidden' });
      expect(flight?.options.duration).toBe(REVEAL.flightMs);
      expect(flight?.frames[0]).toMatchObject({ transform: 'translate(0px, 0px) rotate(0deg) scale(2)' });
      expect(flight?.frames.at(-1)?.transform).toMatch(/^translate\(-380px, -228px\) rotate\(0deg\) scale\(1\)$/);
    } finally {
      Element.prototype.animate = animate;
      Element.prototype.getBoundingClientRect = measure;
    }
  });

  it('sem texto à vista (decisoes.md 2026-11-25 (3)): "Faltam" e a montagem só para o leitor de tela', async () => {
    const m = mount(EQUIP);
    expect(inEquip().getByText('Faltam 3 cartas')).toHaveClass('sr-only');
    await choose(m, 'Equipar ataque', 'Equipar ataque', 'Equipar defesa');
    expect(inEquip().getByText('Tudo no lugar: confira a montagem e confirme.')).toHaveClass('sr-only');
    expect(inEquip().getByRole('list', { name: 'Sua montagem' })).toHaveClass('sr-only');
  });

  it('o Confirmar é o quadrado de ouro só com o visto, do mesmo tamanho dos outros (decisoes.md 2026-11-28 (5))', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque', 'Equipar ataque', 'Equipar defesa');
    const confirm = inEquip().getByRole('button', { name: 'Confirmar' });
    expect(confirm).toHaveClass('carimbo', 'carimbo-ouro', 'carimbo-grande', 'carimbo-botao');
    expect(confirm).not.toHaveClass('carimbo-destino', 'flex-1', 'min-h-[68px]', 'pc:min-w-[260px]');
    expect(confirm.querySelector('[data-arte="confirmar"]')).not.toBeNull();
    // A palavra só para o leitor de tela.
    expect(within(confirm).getByText('Confirmar')).toHaveClass('sr-only');
  });

  it('no celular sempre duas linhas; no PC, as colunas das numéricas e dos botões (decisoes.md 2026-11-27 (2)), com 3 cartas e com 1', async () => {
    const m = mount(EQUIP);
    const row = () => inEquip().getByRole('list', { name: 'Destinos' }).closest('[data-disposicao]')!;
    for (const left of [3, 1]) {
      if (left === 1) await choose(m, 'Equipar ataque', 'Equipar ataque');
      expect(row()).toHaveClass('flex-col', 'pc:grid', 'pc:grid-cols-[35fr_30fr]', 'pc:col-span-2');
      expect(row().className.split(' ').filter((c) => c === 'flex-row' || c === 'flex-wrap')).toEqual([]);
      expect(inEquip().getByRole('list', { name: 'Suas numéricas' })).toHaveClass('pc:justify-self-center');
      expect(row().querySelector('[data-botoes-principais]')).toHaveClass('pc:col-start-2', 'pc:justify-self-center');
    }
  });

  it('a mão vazia é a figura das três cartas apagadas, com o texto para o leitor (decisoes.md 2026-11-25 (4))', () => {
    mount({ ...EQUIP, self: { ...EQUIP.self, hand: [] } });
    const empty = screen.getByRole('img', { name: 'Sua mão está vazia' });
    expect(empty.querySelector('[data-arte="mao-vazia"]')).not.toBeNull();
    expect(empty.textContent).toBe('');
  });

  it('a numérica escolhida fica na frente das vizinhas, e só ela (decisoes.md 2026-11-26 (7), ponto 5)', async () => {
    const m = mount(EQUIP);
    const items = () => within(inEquip().getByRole('list', { name: 'Suas numéricas' })).getAllByRole('listitem');
    // Sem toque, a escolhida é a primeira que falta.
    expect(items().map((li) => li.classList.contains('z-[15]'))).toEqual(items().map((_, i) => i === 0));
    await m.user.click(pendingCard(m.view.self.pending[1]!.id));
    expect(items()[1]!.querySelector('[aria-pressed="true"]')).not.toBeNull();
    expect(items().map((li) => li.classList.contains('z-[15]'))).toEqual(items().map((_, i) => i === 1));
  });

  it('os destinos de fileira têm só o desenho (decisoes.md 2026-11-28 (5)); o nome no aria-label e o do terminal na dica', () => {
    mount(EQUIP);
    const buttons = within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['', '']);
    expect(buttons.map((b) => b.getAttribute('data-destino'))).toEqual(['ATK', 'DEF']);
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Equipar ataque', 'Equipar defesa']);
    expect(buttons.map((b) => b.getAttribute('title'))).toEqual(['Fileira de Ataque', 'Fileira de Defesa']);
    for (const b of buttons) expect(b).toHaveClass('carimbo-destino');
    for (const b of buttons) expect(b.className).not.toContain('destino-palavra');
  });

  it('os destinos de fileira trazem a figura dela (a espada em pé, o escudo), escondida do leitor de tela', () => {
    mount(EQUIP);
    const buttons = within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button');
    expect(buttons.map((b) => b.querySelector('svg[data-arte]')?.getAttribute('data-arte'))).toEqual(['espada', 'defesa']);
    expect(buttons.map((b) => b.querySelector('svg')?.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    expect(buttons[0]).toHaveAccessibleName('Equipar ataque');
    // A cor marcada só no desenho: a lâmina de prata (uma só: a espada única, pedido do autor 2026-12-10), o escudo azul.
    expect(buttons[0]!.querySelectorAll('svg[data-arte="espada"] path[fill="var(--color-prata)"]')).toHaveLength(1);
    expect(buttons[1]!.querySelector('svg[data-arte="defesa"] path')).toHaveAttribute('fill', 'var(--color-azul)');
  });

  it('escolher Ataque, Ataque, Defesa e Confirmar manda EQUIP com esses destinos', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque');
    expect(inEquip().getByText('Faltam 2 cartas')).toBeInTheDocument();
    await choose(m, 'Equipar ataque', 'Equipar defesa');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(sentAction(m)).toEqual({ type: 'EQUIP', destinations: ['ATK', 'ATK', 'DEF'], order: m.view.self.pending.map((c) => c.id) });
    // Jogada voluntária: sem `auto`.
    expect(m.connection.sent[0]).toMatchObject({ options: undefined });
  });

  it('Confirmar só aparece com todas as cartas posicionadas', async () => {
    const m = mount(EQUIP);
    expect(inEquip().queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument();
    await choose(m, 'Equipar ataque', 'Equipar defesa');
    expect(inEquip().queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument();
    await choose(m, 'Equipar defesa');
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toBeEnabled();
    // Sem cartas nem destinos para escolher, e sem o "Faltam".
    expect(inEquip().queryByRole('list', { name: 'Destinos' })).not.toBeInTheDocument();
    expect(inEquip().queryByRole('list', { name: 'Suas numéricas' })).not.toBeInTheDocument();
    expect(inEquip().queryByText(/^Falta/)).not.toBeInTheDocument();
  });

  it('Desfazer volta um passo, Recomeçar volta ao início', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque', 'Equipar defesa');
    expect(inEquip().getByText('Falta 1 carta')).toBeInTheDocument();
    await m.user.click(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(inEquip().getByText('Faltam 2 cartas')).toBeInTheDocument();
    expect(m.session.snapshot().equipDraft.map((p) => p.destination)).toEqual(['ATK']);
    await choose(m, 'Equipar defesa');
    await m.user.click(inEquip().getByRole('button', { name: 'Recomeçar' }));
    expect(inEquip().getByText('Faltam 3 cartas')).toBeInTheDocument();
    expect(m.session.snapshot().equipDraft).toEqual([]);
    expect(acts(m)).toEqual([]);
  });

  it('com os controles travados, Desfazer e Recomeçar sem escolha ficam só desligados: sem selo e sem cartão', async () => {
    const m = mount(EQUIP);
    act(() => m.connection.emitClosed(1006, false));
    for (const name of ['Desfazer', 'Recomeçar']) {
      const button = inEquip().getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).not.toHaveAttribute('data-barrado');
      expect(button.querySelector('[data-selo-barrado]')).toBeNull();
      await m.user.click(button);
      expect(document.querySelector('[data-dica-marca]')).toBeNull();
    }
  });

  it('sem escolha, Desfazer e Recomeçar ficam apagados e explicam; com escolha, voltam', async () => {
    const m = mount(EQUIP);
    for (const [name, why] of [
      ['Desfazer', 'Nada para desfazer ainda.'],
      ['Recomeçar', 'Nada para recomeçar ainda.'],
    ] as const) {
      const button = inEquip().getByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription(why);
      await m.user.click(button);
      expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent(why);
      expect(m.session.snapshot().equipDraft).toEqual([]);
    }
    await choose(m, 'Equipar ataque');
    for (const name of ['Desfazer', 'Recomeçar']) {
      const button = inEquip().getByRole('button', { name });
      expect(button).not.toHaveAttribute('aria-disabled');
      expect(button).toBeEnabled();
    }
  });

  it('com as fileiras cheias aparecem as três opções de troca, com a carta que sai', async () => {
    const m = mount(FULL);
    const buttons = within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button');
    // Atrás de cada fileira, a carta do fim: o 6♠ do Ataque e o 8♠ da Defesa.
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Trocar a última carta do Ataque (sai 6♠)',
      'Trocar a última carta da Defesa (sai 8♠)',
      'Descartar no cemitério',
    ]);
    // No carimbo, só as figuras e, na troca, a carta pequena que sai (só desenho; o nome diz "sai 6♠").
    expect(buttons.map((b) => b.textContent)).toEqual(['6', '8', '']);
    expect(buttons.map((b) => b.querySelector('[data-carta-sai]')?.getAttribute('aria-hidden') ?? null)).toEqual(['true', 'true', null]);
    expect(buttons.map((b) => [...b.querySelectorAll('svg[data-arte]')].map((svg) => svg.getAttribute('data-arte')))).toEqual([
      ['espada', 'troca'],
      ['defesa', 'troca'],
      ['descarte'],
    ]);
    // A espada da troca é a de papel: a prata é só do destino "Equipar ataque".
    expect(buttons[0]!.querySelector('svg[data-arte="espada"] path[fill="var(--color-prata)"]')).toBeNull();
    await choose(m, 'Trocar a última carta do Ataque (sai 6♠)', 'Descartar no cemitério', 'Descartar no cemitério');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(sentAction(m)).toEqual({ type: 'EQUIP', destinations: ['REPLACE_LAST_ATK', 'DISCARD', 'DISCARD'], order: m.view.self.pending.map((c) => c.id) });
  });

  it('depois de uma troca, o "sai" é a carta do rascunho, não a da mesa', async () => {
    const m = mount(FULL);
    await choose(m, 'Trocar a última carta do Ataque (sai 6♠)');
    // A primeira pendente (7♥) é agora a última do Ataque: é ela que sai na próxima troca.
    expect(dest('Trocar a última carta do Ataque (sai 7♥)')).toBeInTheDocument();
    expect(dest('Trocar a última carta da Defesa (sai 8♠)')).toBeInTheDocument();
  });

  it('só oferece destinos que levam a uma montagem legal (a lista legal manda)', () => {
    // Ataque cheio, Defesa com vaga: a única fileira é a Defesa.
    mount({ ...EQUIP, self: { ...EQUIP.self, attackRow: [8, 4, 10, 7, 9, 2, 6] } });
    const labels = within(inEquip().getByRole('list', { name: 'Destinos' }))
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual(['Equipar defesa']);
  });

  it('com um destino só, ele preenche o vão inteiro entre os selos; com dois, cada um é um quadrado (decisoes.md 2026-11-28 (9))', () => {
    mount({ ...EQUIP, self: { ...EQUIP.self, attackRow: [8, 4, 10, 7, 9, 2, 6] } });
    const alone = within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button');
    expect(alone).toHaveLength(1);
    expect(alone[0]).toHaveClass('carimbo-destino', 'carimbo-botao-largo');
    cleanup();
    mount(EQUIP);
    for (const b of within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button')) {
      expect(b).not.toHaveClass('carimbo-botao-largo');
    }
  });

  it('o rascunho aparece translúcido na fileira, e o total acompanha o motor', async () => {
    const m = mount(EQUIP);
    const group = () => screen.getByRole('group', { name: 'Sua fileira de ataque' });
    expect(group().querySelectorAll('[data-rascunho]')).toHaveLength(0);
    await choose(m, 'Equipar ataque');
    const drafts = group().querySelectorAll('[data-rascunho]');
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toHaveAttribute('data-card-id', m.view.self.pending[0]!.id);
    expect(drafts[0]).toHaveAccessibleName(/, rascunho$/);
    expect(drafts[0]!.className).toMatch(/opacity-/);
    const expected = attackPower({ attackRow: [...m.view.self.attackRow, m.view.self.pending[0]!], attackBuffs: m.view.self.attackBuffs });
    expect(group().querySelector('[data-total]')).toHaveTextContent(String(expected));
    // A defesa não mudou.
    const defense = screen.getByRole('group', { name: 'Sua fileira de defesa' });
    expect(defense.querySelector('[data-total]')).toHaveTextContent(String(defensePower(m.view.self)));
  });

  it('o rascunho na Defesa e o descarte: a troca tira a carta da fileira e o descarte não entra nela', async () => {
    const m = mount(FULL);
    await choose(m, 'Trocar a última carta da Defesa (sai 8♠)', 'Descartar no cemitério');
    const defense = screen.getByRole('group', { name: 'Sua fileira de defesa' });
    expect(defense.querySelectorAll('[data-rascunho]')).toHaveLength(1);
    expect(defense.querySelector(`[data-card-id="${m.view.self.defenseRow.at(-1)!.id}"]`)).toBeNull();
    const attack = screen.getByRole('group', { name: 'Sua fileira de ataque' });
    expect(attack.querySelectorAll('[data-rascunho]')).toHaveLength(0);
  });

  it('a quadra que o rascunho forma: "forma quadra de 7: +7 e 1 Ressurreição"', async () => {
    const m = mount({ ...EQUIP, self: { ...EQUIP.self, attackRow: [7, 7, 7, 2] } });
    expect(screen.queryByText(/forma quadra/)).not.toBeInTheDocument();
    await choose(m, 'Equipar ataque');
    expect(inEquip().getByText('forma quadra de 7: +7 e 1 Ressurreição')).toHaveClass('sr-only');
    expect(equipPanel().querySelector('[data-quadra-nova]')).toHaveTextContent('+7');
    // Acima do painel, fora das cartas: a 360 px, no canto do painel, o selo tapava o índice da carta da direita (foto da Tarefa 5).
    expect(equipPanel().querySelector('[data-quadra-nova]')!.parentElement).toHaveClass('bottom-full');
    // No PC, à esquerda das cartas, no vão entre a mão e o painel (acima, cobria o canto do campo; à direita, o histórico).
    expect(equipPanel().querySelector('[data-quadra-nova]')!.parentElement).toHaveClass('pc:right-full', 'pc:bottom-auto');
    // Os botões presos à direita, numa vaga de largura fixa: nada anda quando as cartas saem (decisoes.md 2026-11-26 (7), ponto 1).
    // Os botões colados, centrados na coluna dos botões (decisoes.md 2026-11-27 (2)).
    expect(equipPanel().querySelector('[data-botoes-principais]')).toHaveClass('pc:col-start-2', 'pc:justify-self-center');
    expect(document.querySelector('[data-selos="p1:ATK"] [data-quadra]')).toHaveTextContent('+7');
    await m.user.click(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(screen.queryByText(/forma quadra/)).not.toBeInTheDocument();
  });

  it('depois de confirmar: "Esperando Duda montar…", sem destinos nem botões, e o rascunho continua à vista', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque', 'Equipar ataque', 'Equipar defesa');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(inEquip().getByText('Esperando Duda montar…')).toBeInTheDocument();
    expect(inEquip().queryAllByRole('button')).toHaveLength(0);
    expect(m.session.snapshot().equipConfirmed).toBe('thisPage');
    expect(document.querySelectorAll('[data-rascunho]')).toHaveLength(3);
  });

  it('com a página recarregada depois de confirmar: "Você já confirmou; esperando Duda"', () => {
    mount({ ...EQUIP, self: { ...EQUIP.self, equipSubmitted: true } });
    expect(inEquip().getByText('Você já confirmou; esperando Duda')).toBeInTheDocument();
    expect(inEquip().queryAllByRole('button')).toHaveLength(0);
    expect(document.querySelectorAll('[data-rascunho]')).toHaveLength(0);
  });

  it('sem numéricas: "Você não recebeu numéricas nesta rodada", mesmo que o servidor já tenha confirmado por você', () => {
    const open = mount({ ...EQUIP, self: { ...EQUIP.self, pending: [] } });
    expect(inEquip().queryByRole('img', { name: 'Sem cartas numéricas para equipar' })).not.toBeInTheDocument();
    expect(inEquip().getByText('Você não recebeu numéricas nesta rodada')).toBeInTheDocument();
    expect(inEquip().queryAllByRole('button')).toHaveLength(0);
    open.unmount();
    mount({ ...EQUIP, self: { ...EQUIP.self, pending: [], equipSubmitted: true } });
    expect(inEquip().getByText('Você não recebeu numéricas nesta rodada')).toBeInTheDocument();
    expect(inEquip().getByText('Esperando Duda montar…')).toBeInTheDocument();
  });

  it('o oponente montando aparece com a nuvem de pensamento no retrato; depois de confirmar, "pronto"', () => {
    const waiting = mount(EQUIP);
    const field = () => within(screen.getByRole('region', { name: 'Campo de Duda' }));
    // Uma só, no retrato dele, com três pontos; o texto é do leitor de tela.
    const expectCloud = () => {
      const cloud = document.querySelectorAll('[data-pensando]');
      expect(cloud).toHaveLength(1);
      expect(cloud[0]!.parentElement!.querySelector('[data-retrato="oponente"]')).not.toBeNull();
      expect(cloud[0]!.querySelectorAll('circle[fill="var(--color-tinta)"]')).toHaveLength(3);
      expect(within(cloud[0] as HTMLElement).getByText('Duda está pensando.')).toHaveClass('sr-only');
    };
    const expectNoCloud = () => expect(document.querySelector('[data-pensando]')).toBeNull();
    expectCloud();
    expect(field().queryByText('pronto')).not.toBeInTheDocument();
    // O "montando…" guarda a linha do "pronto", sem aparecer: o campo não muda de altura quando ele confirma.
    expect(field().getByText(/^montando/)).toHaveClass('invisible');
    waiting.unmount();
    const ready = mount({ ...EQUIP, opponent: { ...EQUIP.opponent, equipSubmitted: true } });
    expect(field().getByText('pronto')).not.toHaveClass('invisible');
    expectNoCloud();
    ready.unmount();
    // Na sua vez, nenhum dos dois aparece.
    const mine = mount();
    expect(field().queryByText('pronto')).not.toBeInTheDocument();
    expectNoCloud();
    mine.unmount();
    // Na vez dele, a nuvem.
    const theirs = mount({ ...DRAFT, phase: { kind: 'ATTACK_MAIN', player: 'p2' } });
    expectCloud();
    theirs.unmount();
    // Fora da sala, sem a nuvem.
    mount({ ...DRAFT, phase: { kind: 'ATTACK_MAIN', player: 'p2' } }, { room: { seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda', { connected: false })] } });
    expect(field().getByText('fora da sala')).toBeInTheDocument();
    expectNoCloud();
  });

  it('o oponente não recebeu numéricas: aparece "pronto"', () => {
    mount({ ...EQUIP, opponent: { ...EQUIP.opponent, pending: [] } });
    expect(within(screen.getByRole('region', { name: 'Campo de Duda' })).getByText('pronto')).toBeInTheDocument();
  });

  it('a barra de jogadas não existe no Equipar, e o toque na mão só explica por que a carta espera (B2)', async () => {
    const m = mount(EQUIP);
    expect(screen.queryByRole('region', { name: 'Ações' })).not.toBeInTheDocument();
    const card = handList().getAllByRole('button')[0]!;
    expect(card).not.toHaveAttribute('aria-pressed');
    await m.user.click(card);
    const note = document.querySelector('[data-motivo]');
    expect(note).toHaveAttribute('role', 'status');
    expect(note).toHaveTextContent(/: no Equipar as especiais esperam na mão; elas se jogam nas rodadas de Ataque, no seu turno$/);
    expect(m.connection.sent).toHaveLength(0);
    // Outro toque na mesma carta fecha o balão.
    await m.user.click(card);
    expect(document.querySelector('[data-motivo]')).toBeNull();
  });

  it('com a jogada em voo: "Enviando…", e só depois do ack "Esperando Duda montar…"', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque', 'Equipar ataque', 'Equipar defesa');
    let resolve!: () => void;
    m.connection.acks = [new Promise((r) => (resolve = () => r({ ok: true })))];
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(inEquip().getByText('Enviando…')).toBeInTheDocument();
    expect(inEquip().queryByText('Esperando Duda montar…')).not.toBeInTheDocument();
    expect(inEquip().queryAllByRole('button')).toHaveLength(0);
    await act(async () => {
      resolve();
      await Promise.resolve();
    });
    expect(inEquip().getByText('Esperando Duda montar…')).toBeInTheDocument();
    expect(inEquip().queryByText('Enviando…')).not.toBeInTheDocument();
  });

  it('tocar na terceira carta e depois no destino põe a terceira, na frente da fila', async () => {
    const m = mount(EQUIP);
    const [first, second, third] = m.view.self.pending;
    await m.user.click(pendingCard(third!.id));
    expect(pendingCard(third!.id)).toHaveAttribute('aria-pressed', 'true');
    expect(pendingCard(first!.id)).toHaveAttribute('aria-pressed', 'false');
    // O toque na carta leva o foco ao primeiro destino, o passo seguinte.
    expect(dest('Equipar ataque')).toHaveFocus();
    await choose(m, 'Equipar ataque');
    expect(m.session.snapshot().equipDraft).toEqual([{ cardId: third!.id, destination: 'ATK' }]);
    expect(inEquip().getByText('Faltam 2 cartas')).toBeInTheDocument();
    // A carta posta sai da lista e entra no Ataque como rascunho; a primeira que falta volta a ser a escolhida.
    expect(inEquip().queryByRole('button', { name: new RegExp(`^3 de ${third!.suit}`) })).not.toBeInTheDocument();
    expect(document.querySelector(`[data-card-id="${third!.id}"][data-rascunho]`)).not.toBeNull();
    expect(pendingCard(first!.id)).toHaveAttribute('aria-pressed', 'true');
    await choose(m, 'Equipar defesa', 'Equipar defesa');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(sentAction(m)).toEqual({ type: 'EQUIP', destinations: ['ATK', 'DEF', 'DEF'], order: [third!.id, first!.id, second!.id] });
  });

  it('Desfazer depois de escolher fora de ordem devolve a carta à lista', async () => {
    const m = mount(EQUIP);
    const third = m.view.self.pending[2]!;
    await m.user.click(pendingCard(third.id));
    await choose(m, 'Equipar defesa');
    await m.user.click(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(m.session.snapshot().equipDraft).toEqual([]);
    expect(within(inEquip().getByRole('list', { name: 'Suas numéricas' })).getAllByRole('button')).toHaveLength(3);
    expect(document.querySelector(`[data-card-id="${third.id}"][data-rascunho]`)).toBeNull();
  });

  it('uma confirmação recusada devolve o rascunho para confirmar de novo', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque', 'Equipar ataque', 'Equipar defesa');
    m.connection.acks = [{ ok: false, code: 'INVALID_DESTINATIONS', message: 'montagem recusada' }];
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('montagem recusada')).toBeInTheDocument();
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toBeEnabled();
    expect(inEquip().getByRole('button', { name: 'Desfazer' })).toBeEnabled();
  });
});

describe('Equipar: foco e teclado (spec §7)', () => {
  it('quando a rodada abre, o foco vai para o painel, sem contar como interação', () => {
    const m = mount(EQUIP);
    expect(equipPanel()).toHaveFocus();
    expect(m.session.snapshot().equipDraft).toEqual([]);
  });

  it('depois de cada escolha o foco vai ao primeiro destino da carta seguinte, e à Confirmar no fim', async () => {
    const m = mount(EQUIP);
    await choose(m, 'Equipar ataque');
    expect(dest('Equipar ataque')).toHaveFocus();
    await choose(m, 'Equipar ataque', 'Equipar defesa');
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toHaveFocus();
    // O Ataque encheu com as duas primeiras (5 + 2 = 7): a terceira carta só tem a Defesa.
    await m.user.click(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(dest('Equipar defesa')).toHaveFocus();
  });

  it('a montagem inteira só pelo teclado: a primeira tecla escolhe a carta, a segunda o destino', async () => {
    const m = mount(EQUIP);
    await m.user.tab();
    expect(pendingCard(m.view.self.pending[0]!.id)).toHaveFocus();
    await m.user.keyboard('{Enter}');
    expect(dest('Equipar ataque')).toHaveFocus();
    await m.user.keyboard('{Enter}');
    expect(inEquip().getByText('Faltam 2 cartas')).toBeInTheDocument();
    await m.user.keyboard('{Enter}{Enter}');
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toHaveFocus();
    await m.user.keyboard('{Enter}');
    expect(sentAction(m)).toEqual({ type: 'EQUIP', destinations: ['ATK', 'ATK', 'DEF'], order: m.view.self.pending.map((c) => c.id) });
  });
});

// ---------------------------------------------------------------------------------------------

describe('escolha da ordem (spec §3.6)', () => {
  it('"Atacar primeiro" vem pré-selecionado, sem barra e sem confirmação automática (decisoes.md 2026-11-02 (9), ponto 7)', () => {
    mount(ORDER, { fake: true });
    // A pergunta saiu da vista e segue para o leitor de tela (decisoes.md 2026-11-26 (7), ponto 6).
    expect(within(orderPanel()).getByText('Você tem a iniciativa: atacar primeiro ou defender?')).toHaveClass('sr-only');
    const first = within(orderPanel()).getByRole('button', { name: 'Atacar primeiro' });
    expect(first).toHaveAttribute('data-preselecionada');
    const defend = within(orderPanel()).getByRole('button', { name: 'Defender' });
    expect(defend).not.toHaveAttribute('data-preselecionada');
    // A dica do mouse explica o custo (pedido do autor, 2026-12-12), sem mudar o nome do botão.
    expect(defend).toHaveAttribute('title', 'Defender: Defesa dobra mas perde ação e reação.');
    expect(orderPanel().querySelector('[data-auto-barra]')).toBeNull();
    expect(orderPanel()).toHaveFocus();
  });

  it('a linha do porquê diz por que a iniciativa é sua: sorteada, mais dano ou empate na última rodada de Ataque', () => {
    const first = mount(ORDER, { fake: true });
    expect(within(orderPanel()).getByText('A iniciativa foi sorteada no início da partida.')).not.toHaveClass('sr-only');
    first.unmount();
    const lead = mount({ ...ORDER, lastInitiative: { holder: 'self', changed: true, self: 14, opponent: 9 } }, { fake: true });
    expect(within(orderPanel()).getByText('Você causou mais dano na última rodada de Ataque (14 × 9).')).toBeInTheDocument();
    lead.unmount();
    mount({ ...ORDER, lastInitiative: { holder: 'self', changed: false, self: 0, opponent: 0 } }, { fake: true });
    expect(within(orderPanel()).getByText('Empate em dano na última rodada de Ataque (0 × 0): a iniciativa não mudou.')).toBeInTheDocument();
  });

  it('sem o jogador, nada sai, por mais que o tempo passe', () => {
    const m = mount(ORDER, { fake: true });
    tick(m, 10_000);
    expect(acts(m)).toEqual([]);
  });

  it('sem "Escolha quando quiser", com ou sem prazo (decisoes.md 2026-11-26 (7), ponto 6): o prazo é o relógio do placar', () => {
    const online = mount(ORDER, { fake: true, state: { deadline: deadline('ORDER', 70_000) } });
    expect(within(orderPanel()).queryByText(/Escolha quando quiser/)).not.toBeInTheDocument();
    online.unmount();
    const m = mount(ORDER, { fake: true });
    expect(m.session.snapshot().state?.deadline).toBeNull();
    expect(within(orderPanel()).queryByText(/Escolha quando quiser/)).not.toBeInTheDocument();
    expect(within(orderPanel()).queryByText(/prazo/)).not.toBeInTheDocument();
  });

  it('escolher à mão manda a ordem sem auto: primeiro ou Defender (regras 16)', async () => {
    const first = mount(ORDER, { fake: true });
    await first.user.click(within(orderPanel()).getByRole('button', { name: 'Atacar primeiro' }));
    expect(first.connection.sent[0]).toMatchObject({ action: { type: 'CHOOSE_ORDER', first: true }, options: undefined });
    first.unmount();
    const second = mount(ORDER, { fake: true });
    expect(within(orderPanel()).queryByRole('button', { name: 'Atacar em segundo' })).not.toBeInTheDocument();
    await second.user.click(within(orderPanel()).getByRole('button', { name: 'Defender' }));
    expect(sentAction(second)).toEqual({ type: 'DEFEND' });
    expect(second.connection.sent[0]).toMatchObject({ options: undefined });
  });

  it('sem Defender (antes das regras 16): a pergunta e o segundo botão são "em segundo", e o clique manda CHOOSE_ORDER', async () => {
    const m = mount({ ...ORDER, config: { defendChoice: false } }, { fake: true });
    expect(within(orderPanel()).getByText('Você tem a iniciativa: atacar primeiro ou em segundo?')).toHaveClass('sr-only');
    expect(within(orderPanel()).queryByRole('button', { name: 'Defender' })).not.toBeInTheDocument();
    await m.user.click(within(orderPanel()).getByRole('button', { name: 'Atacar em segundo' }));
    expect(sentAction(m)).toEqual({ type: 'CHOOSE_ORDER', first: false });
  });

  it('o outro jogador vê "Duda está escolhendo a ordem…", sem botões', () => {
    mount({ ...DRAFT, initiative: 'opponent', phase: { kind: 'ORDER_CHOICE', player: 'p2' } });
    expect(screen.getByText('Duda está escolhendo a ordem…')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Escolha da ordem' })?.querySelectorAll('button') ?? []).toHaveLength(0);
    expect(screen.queryByRole('region', { name: 'Ações' })).not.toBeInTheDocument();
  });

  it('o painel fica desligado na reconexão (e a mão continua só de leitura)', () => {
    const m = mount(ORDER, { fake: true });
    act(() => m.connection.emitClosed(1006, false));
    expect(within(orderPanel()).getByRole('button', { name: 'Atacar primeiro' })).toBeDisabled();
    expect(within(orderPanel()).getByRole('button', { name: 'Defender' })).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------------------------

describe('janela de reação (spec §3.7)', () => {
  const REACTION = { ...DRAFT, phase: 'ATTACK' } as const satisfies ViewSpec;
  const withClock = { deadline: deadline('REACTION', 8_000) };

  it('quem responde vê o gatilho com a prévia, as respostas, Passar e o relógio de 8 s', () => {
    mount(REACTION, { state: withClock });
    expect(inBar().getByText('Duda declarou ataque: 84 contra sua Defesa 46 → seu K absorve')).toBeInTheDocument();
    expect(handList().getAllByRole('button')).toHaveLength(3);
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeEnabled();
    expect(placar().getByRole('timer')).toHaveTextContent('8');
  });

  it('na janela de reação, o K mostra o Pôr K barrado: só no seu turno, fora da reação (autor, 2026-12-15)', async () => {
    const m = mount(REACTION, { state: withClock });
    const king = handList().getAllByRole('button').find((el) => /^K, Guarda/.test(el.getAttribute('aria-label') ?? ''))!;
    await m.user.click(king);
    expect(king).toHaveAttribute('aria-pressed', 'true');
    const tiles = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) {
      expect(tile).toHaveAttribute('aria-disabled', 'true');
      expect(tile).toHaveAccessibleName(/Só no seu turno, fora da reação\.$/);
    }
    expect(m.connection.sent).toEqual([]);
  });


  it('o relógio da reação é grande, e é um só', () => {
    mount(REACTION, { state: withClock });
    const clock = placar().getByRole('timer');
    expect(clock).toHaveAttribute('data-relogio', 'grande');
    expect(screen.getAllByRole('timer')).toHaveLength(1);
  });

  it('num prazo de turno o relógio é o pequeno', () => {
    mount(DRAFT, { state: { deadline: deadline('TURN', 21_000) } });
    expect(placar().getByRole('timer')).toHaveAttribute('data-relogio', 'pequeno');
  });

  it('o gatilho segue cada desfecho do ataque (a conta é do motor)', () => {
    const cases: Array<{ spec: ViewSpec; text: string }> = [
      { spec: { ...REACTION, self: { ...DRAFT.self, guard: [] } }, text: 'Duda declarou ataque: 84 contra sua Defesa 46 → dano 38' },
      {
        spec: { ...REACTION, self: { ...DRAFT.self, absoluteDefense: true } },
        text: 'Duda declarou ataque: 84 contra sua Defesa 46 → sua Defesa Absoluta anula',
      },
      {
        spec: { ...REACTION, opponent: { ...DRAFT.opponent, attackBuffs: ['J', 'J', 'J', 'J'] } },
        text: 'Duda declarou ataque: 140 contra sua Defesa 46 → Ataque Absoluto, dano 94',
      },
      // Com o Reflect a conta não é contra a sua Defesa (é a DEF base de quem ataca, sem os Q). Sem K de Duda, que seguraria o que volta
      // (regras 16); as Q dele quebram.
      {
        spec: { ...REACTION, self: { ...DRAFT.self, reflect: true }, opponent: { ...DRAFT.opponent, guard: [] } },
        text: 'Duda declarou ataque: 84 → seu Reflect devolve 70 de dano a Duda · Duda perde 2 Q',
      },
      {
        spec: { ...REACTION, self: { ...DRAFT.self, reflect: true } },
        text: 'Duda declarou ataque: 84 → seu Reflect anula o ataque · Duda perde 2 Q e 1 K',
      },
    ];
    for (const { spec, text } of cases) {
      const { unmount } = mount(spec, { state: withClock });
      expect(inBar().getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it('o gatilho diz "derruba você" quando o ataque de Duda alcança a sua vida, e só então (spec §8.1)', () => {
    const cases: Array<{ spec: ViewSpec; text: string }> = [
      {
        spec: { ...REACTION, self: { ...DRAFT.self, guard: [], hp: 38 } },
        text: 'Duda declarou ataque: 84 contra sua Defesa 46 → dano 38 · derruba você',
      },
      {
        spec: { ...REACTION, self: { ...DRAFT.self, guard: [], hp: 39 } },
        text: 'Duda declarou ataque: 84 contra sua Defesa 46 → dano 38',
      },
      // O seu K absorve: a conta de ATK − DEF passa da vida, e o gatilho não diz "derruba".
      {
        spec: { ...REACTION, self: { ...DRAFT.self, hp: 10 } },
        text: 'Duda declarou ataque: 84 contra sua Defesa 46 → seu K absorve',
      },
      {
        spec: { ...REACTION, self: { ...DRAFT.self, reflect: true }, opponent: { ...DRAFT.opponent, guard: [], hp: 70 } },
        text: 'Duda declarou ataque: 84 → seu Reflect devolve 70 de dano a Duda · Duda perde 2 Q · derruba Duda',
      },
    ];
    for (const { spec, text } of cases) {
      const { unmount } = mount(spec, { state: withClock });
      expect(inBar().getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it('o gatilho do K: "Duda pôs 2 K na Guarda", com o número que veio nos eventos', () => {
    const { view } = scenarioAt({ ...DRAFT, phase: 'K_PLAYED' });
    const kings: SpecialCard[] = [view.opponent.guard[0]!, { id: 'k-2', kind: 'K', suit: 'paus' }];
    mount({ ...DRAFT, phase: 'K_PLAYED' }, {
      state: { events: [{ type: 'GuardPlayed', player: 'p2', cards: kings }], ...withClock },
    });
    expect(inBar().getByText('Duda pôs 2 K na Guarda')).toBeInTheDocument();
  });

  it('o gatilho do K sem os eventos (recarga, resync) diz só "pôs K na Guarda"', () => {
    mount({ ...DRAFT, phase: 'K_PLAYED' }, { state: withClock });
    expect(inBar().getByText('Duda pôs K na Guarda')).toBeInTheDocument();
  });

  it('o gatilho do Reflect: "Duda lançou um Reflect"', () => {
    // Com K + J + Q na mão há resposta (outro Reflect); sem ela, a janela passa sozinha.
    mount(
      { ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'J', 'Q'] }, phase: 'REFLECT_PLAYED', opponent: { ...DRAFT.opponent, reflect: true } },
      { state: withClock },
    );
    expect(inBar().getByText('Duda lançou um Reflect')).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeInTheDocument();
  });

  it('o Passar é o quadrado de papel só com as setas de pular, do mesmo tamanho dos outros (decisoes.md 2026-11-28 (5))', () => {
    mount(
      { ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'J', 'Q'] }, phase: 'REFLECT_PLAYED', opponent: { ...DRAFT.opponent, reflect: true } },
      { state: withClock },
    );
    const pass = inBar().getByRole('button', { name: 'Passar' });
    expect(pass).toHaveClass('carimbo', 'carimbo-papel', 'carimbo-grande', 'carimbo-botao');
    expect(pass).not.toHaveClass('carimbo-destino', 'flex-1', 'min-h-[68px]', 'pc:min-w-[260px]');
    expect(pass.querySelector('[data-arte="passar"]')).not.toBeNull();
    expect(inBar().getByRole('img', { name: 'Sem cartas numéricas para equipar' }).querySelector('[data-arte="mao-vazia"]')).not.toBeNull();
    expect(within(pass).getByText('Passar')).toHaveClass('sr-only');
  });

  it('o gatilho da Devastação diz qual fileira você perde (F3)', () => {
    const devastation = { player: 'p2', row: 'DEF' as const, k: { id: 'dk', kind: 'K' as const, suit: 'paus' as const }, a: { id: 'da', kind: 'A' as const, suit: 'paus' as const }, x: { id: 'dq', kind: 'Q' as const, suit: 'paus' as const } };
    mount(
      { ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'J', 'Q'] }, phase: { kind: 'REACTION', responder: 'p1', trigger: 'DEVASTATION', devastation } },
      { state: withClock },
    );
    expect(inBar().getByText('Duda lançou uma Devastação na sua fileira de Defesa')).toBeInTheDocument();
  });

  it('Passar manda PASS, sem auto, e depois a barra diz que você passou (o servidor segura o passe)', async () => {
    const m = mount(REACTION, { state: withClock });
    const ack = deferredAck();
    m.connection.acks = [ack.promise];
    await m.user.click(inBar().getByRole('button', { name: 'Passar' }));
    const status = inBar().getByRole('status');
    expect(status).toHaveTextContent('Enviando…');
    await act(async () => {
      ack.resolve({ ok: true, held: true });
      await ack.promise;
    });
    expect(inBar().getByRole('status')).toBe(status);
    expect(sentAction(m)).toEqual({ type: 'PASS' });
    expect(m.connection.sent[0]).toMatchObject({ options: undefined });
    expect(inBar().queryByRole('button', { name: 'Passar' })).not.toBeInTheDocument();
    expect(inBar().getByText('Você passou; esperando a janela fechar…')).toBeInTheDocument();
    // As respostas também saem: o servidor recusaria qualquer jogada depois do passe, e a mão não escolhe mais.
    expect(inBar().queryByText(/Toque numa carta/)).not.toBeInTheDocument();
    expect(handList().queryAllByRole('button')).toHaveLength(0);
  });

  it('um passe recusado devolve os controles', async () => {
    const m = mount(REACTION, { state: withClock });
    m.connection.acks = [{ ok: false, code: 'RATE_LIMITED', message: 'x' }];
    await m.user.click(inBar().getByRole('button', { name: 'Passar' }));
    expect(await screen.findByText('Devagar: muitas jogadas seguidas.')).toBeInTheDocument();
    expect(inBar().queryByRole('img', { name: 'Sem cartas numéricas para equipar' })).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeEnabled();
  });

  it('o gatilho some de vista depois do passe', async () => {
    const m = mount(REACTION, { state: withClock });
    await m.user.click(inBar().getByRole('button', { name: 'Passar' }));
    expect(inBar().queryByText(/declarou ataque/)).not.toBeInTheDocument();
  });

  it('mão vazia e só dá para passar: o passe sai sozinho, com auto, e a barra diz "Sem resposta possível; passando"', () => {
    const m = mount({ ...REACTION, self: { ...DRAFT.self, hand: [] } }, { state: withClock });
    expect(m.connection.sent).toHaveLength(1);
    expect(m.connection.sent[0]).toMatchObject({ action: { type: 'PASS' }, options: { auto: true } });
    expect(inBar().getByText('Sem resposta possível; passando')).toBeInTheDocument();
    expect(inBar().queryByRole('img', { name: 'Sem cartas numéricas para equipar' })).not.toBeInTheDocument();
    expect(inBar().queryByRole('button', { name: 'Passar' })).not.toBeInTheDocument();
  });

  it('com a antiga preferência desligada, passa sem convidar a reagir', () => {
    const m = mount(DRAFT, { fake: true, prefs: { autoPass: false } });
    const { view } = scenarioAt({ ...REACTION, self: { ...DRAFT.self, hand: [] } });
    act(() => m.connection.emitState(stateMessage(view, {
      ...withClock, seq: 2, epoch: 2,
      events: [{ type: 'ReactionWindowOpened', responder: 'p1', trigger: 'ATTACK' }],
    })));
    tick(m, 400);
    expect(m.connection.sent).toHaveLength(1);
    expect(inBar().getByText('Sem resposta possível; passando')).toBeInTheDocument();
    expect(inBar().queryByRole('button', { name: 'Passar' })).not.toBeInTheDocument();
    expect(screen.queryByText('Você pode reagir')).not.toBeInTheDocument();
  });

  it('sem resposta e só com J na mão: nada de convite a reagir, o Passar espera, e o J mostra J+ e Sacrifício barrados', async () => {
    const m = mount(DRAFT, { fake: true });
    const { view } = scenarioAt({ ...REACTION, self: { ...DRAFT.self, hand: ['J'] } });
    act(() => m.connection.emitState(stateMessage(view, {
      ...withClock, seq: 2, epoch: 2,
      events: [{ type: 'ReactionWindowOpened', responder: 'p1', trigger: 'ATTACK' }],
    })));
    tick(m, 400);
    expect(m.connection.sent).toHaveLength(0);
    expect(screen.queryByText('Você pode reagir')).not.toBeInTheDocument();
    expect(screen.queryByText('Sem resposta possível; passando')).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeInTheDocument();
    const jack = handList().getAllByRole('button').find((el) => /^J, Bônus de ataque/.test(el.getAttribute('aria-label') ?? ''))!;
    act(() => jack.click());
    const tiles = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
    expect(tiles).toHaveLength(2);
    for (const tile of tiles) expect(tile).toHaveAttribute('aria-disabled', 'true');
    expect(m.connection.sent).toHaveLength(0);
  });

  it('o aviso do passe automático some quando a época muda', () => {
    const m = mount({ ...REACTION, self: { ...DRAFT.self, hand: [] } }, { state: withClock });
    expect(inBar().getByText('Sem resposta possível; passando')).toBeInTheDocument();
    act(() => m.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 2, epoch: 2 })));
    expect(screen.queryByText('Sem resposta possível; passando')).not.toBeInTheDocument();
  });

  it('quem espera vê "Duda pode reagir…", o relógio da janela e o próprio turno pausado', () => {
    mount(
      { ...DRAFT, phase: { kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' } },
      { state: { deadline: deadline('REACTION', 8_000, ['p2']), pausedTurnMs: 21_000 } },
    );
    expect(inBar().getByText('Duda pode reagir…')).toBeInTheDocument();
    expect(placar().getByRole('timer')).toHaveTextContent('8');
    expect(screen.getByText('seu turno: 21 s, pausado')).toBeInTheDocument();
    expect(inBar().queryByRole('button', { name: 'Passar' })).not.toBeInTheDocument();
    expect(inBar().queryByText(/declarou ataque/)).not.toBeInTheDocument();
  });

  it('o turno pausado só aparece para quem espera, e some com o fim da janela', () => {
    const m = mount(REACTION, { state: { ...withClock, pausedTurnMs: 21_000 } });
    expect(screen.queryByText(/pausado/)).not.toBeInTheDocument();
    m.unmount();
    const waiter = mount(
      { ...DRAFT, phase: { kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' } },
      { state: { deadline: deadline('REACTION', 8_000, ['p2']), pausedTurnMs: 21_000 } },
    );
    expect(screen.getByText('seu turno: 21 s, pausado')).toBeInTheDocument();
    act(() => waiter.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 2, epoch: 2 })));
    expect(screen.queryByText(/pausado/)).not.toBeInTheDocument();
  });

  it('a ameaça não se repete: o gatilho já traz a prévia', () => {
    mount(REACTION, { state: withClock });
    expect(inBar().queryByText('Ameaça de Duda')).not.toBeInTheDocument();
  });

  it('com a Armadilha escolhida, o passo do alvo segue como antes e o Passar continua à vista', async () => {
    const m = mount(REACTION, { state: withClock });
    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    await m.user.click(inBar().getByRole('button', { name: 'Armadilha' }));
    expect(inBar().getByRole('list', { name: 'Alvos' })).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------------------------

describe('relógio (spec §3.8, §10.3)', () => {
  const turn = (at: number, players: Deadline['players'] = ['p1']) => ({ deadline: deadline('TURN', at, players) });

  it('mostra os segundos inteiros, para cima', () => {
    mount(DRAFT, { fake: true, state: turn(21_400) });
    expect(placar().getByRole('timer')).toHaveTextContent('22');
  });

  it('com 4 s: disco vermelho, número em papel, anel mais grosso e o rótulo de urgência', () => {
    mount(DRAFT, { fake: true, state: turn(4_000) });
    const clock = placar().getByRole('timer');
    expect(clock).toHaveAttribute('data-urgente', 'true');
    expect(clock.className).toContain('bg-vermelho');
    expect(clock.className).toContain('text-papel');
    expect(clock.className).toMatch(/border-\[7px\]/);
    expect(clock).toHaveAccessibleName('Tempo do prazo: pouco tempo');
    expect(clock).toHaveTextContent('4');
  });

  it('com 6 s ainda não é urgente (disco claro, anel fino); entra na urgência aos 5 s', () => {
    const m = mount(DRAFT, { fake: true, state: turn(6_000) });
    const clock = placar().getByRole('timer');
    expect(clock).not.toHaveAttribute('data-urgente');
    expect(clock.className).not.toContain('bg-vermelho');
    expect(clock.className).toMatch(/border-4/);
    expect(clock).toHaveAccessibleName('Tempo do prazo');
    tick(m, 1_000);
    expect(placar().getByRole('timer')).toHaveAttribute('data-urgente', 'true');
    expect(placar().getByRole('timer')).toHaveTextContent('5');
  });

  it('o relógio anda sozinho: um segundo a cada segundo do servidor', () => {
    const m = mount(DRAFT, { fake: true, state: turn(21_000) });
    expect(placar().getByRole('timer')).toHaveTextContent('21');
    tick(m, 3_000);
    expect(placar().getByRole('timer')).toHaveTextContent('18');
  });

  it('nunca pisca: nenhuma animação em modo nenhum (urgência é cor e forma)', () => {
    const m = mount(DRAFT, { fake: true, state: turn(30_000) });
    const check = () => {
      // O relógio e o que mora com ele na placa (a espada, ao lado, tem o lampejo dela; o relógio, nada).
      const region = screen.getByRole('timer').closest('[data-placa]')!;
      expect(region.querySelectorAll('[class*="animate-"], [class*="animation"]')).toHaveLength(0);
      for (const el of region.querySelectorAll<HTMLElement>('*')) expect(el.style.animation).toBe('');
    };
    check();
    tick(m, 26_000);
    expect(placar().getByRole('timer')).toHaveAttribute('data-urgente', 'true');
    check();
    tick(m, 4_000);
    check();
    // E a folha de estilos só tem as animações sem fim da mesa viva (sub-projeto 6 §6: a mão que respira e o brilho da quadra; bloco A
    // do playtest, ponto 6: os gestos lentos das placas de estado, a cruz e o "+" da cura, a alma e o espelho), nenhuma no relógio nem
    // em outro lugar.
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    const endless = [...css.matchAll(/animation:\s*([\w-]+)[^;]*\binfinite\b/g)].map((match) => match[1]);
    // Bloco C do playtest, ponto 10: o pulso verde dos K da cura passiva e a brasa dos K da ameaça (a muralha que respirava atrás dos Q
    // saiu, 2026-12-03).
    // Ponto 13: o brilho que passa pelo ouro de quem lidera.
    // Bloco D, ponto 5: a faísca que corre a borda do carimbo do Atacar com o Ataque Absoluto armado.
    // 2026-11-25 (4): os três pontos do "Enviando" do Equipar (parados com movimento reduzido).
    // 2026-12-07: os gestos dos efeitos ativos, cada um no sentido dele (o anel do escudo, a estocada e a faísca da espada, a carta da Fortaleza).
    // 2026-12-22 e 23: a luz que dá a volta na borda dos botões das jogadas especiais.
    // 2026-12-28 (regras 27): a gota do Roubo de vida, e o pulso lento dos 4 J com ele ligado (o mesmo dos K da cura).
    expect(endless.sort()).toEqual(['brasa-k', 'brilho-lider', 'brilho-quadra', 'faisca-carimbo', 'gesto-alma', 'gesto-cura', 'gesto-cura-mais', 'gesto-espelho', 'gesto-estocada', 'gesto-faisca', 'gesto-onda', 'gesto-pedra', 'gesto-seiva', 'luz-especial', 'ponto-enviando', 'pulso-k', 'pulso-k', 'respira']);
    expect(css.match(/\binfinite\b/g)).toHaveLength(18);
    expect(css).not.toMatch(/animation-iteration-count/);
  });

  it('quando expira: "Tempo esgotado", e os controles ficam desligados até chegar o state seguinte', () => {
    const m = mount(DRAFT, { fake: true, state: turn(3_000) });
    expect(screen.queryByText('Tempo esgotado')).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
    tick(m, 3_000);
    expect(screen.getByText('Tempo esgotado')).toBeInTheDocument();
    expect(placar().getByRole('timer')).toHaveTextContent('0');
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeDisabled();
    // A mão também não escolhe mais.
    expect(handList().getAllByRole('button')).toHaveLength(3);
    // O servidor injetou o estouro: chega o state da fase seguinte, com outro prazo.
    act(() => m.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 2, epoch: 2, ...turn(40_000) })));
    expect(screen.queryByText('Tempo esgotado')).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
  });

  it('com folga de cena (runsFrom), o tempo esgotado espera o prazo de verdade, não o relógio parado (sub-projeto 6 §9)', () => {
    // Relógio parado até 3 s (a cena rara); o prazo é 33 s. A tela mostra 30 s parados, e o servidor só estoura aos 33 s.
    const m = mount(DRAFT, { fake: true, state: { deadline: { kind: 'TURN', at: 33_000, players: ['p1'], runsFrom: 3_000 } } });
    expect(placar().getByRole('timer')).toHaveTextContent('30');
    tick(m, 30_500);
    expect(placar().getByRole('timer')).toHaveTextContent('3');
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
    expect(screen.queryByText('Tempo esgotado')).not.toBeInTheDocument();
    tick(m, 2_500);
    expect(screen.getByText('Tempo esgotado')).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeDisabled();
  });

  it('o relógio da mesa segue o prazo do spin', () => {
    // Relógio parado até 13 s (a folga do Slot), prazo em 33 s: a tela mostra 20 s parados.
    const m = mount(DRAFT, { fake: true, state: { seq: 4, deadline: { kind: 'TURN', at: 33_000, players: ['p1'], runsFrom: 13_000 } } });
    expect(placar().getByRole('timer')).toHaveTextContent('20');
    // O Slot girou cedo: o servidor encurta o relógio (corre a partir de 5 s, acaba em 25 s) e o repassa, sem `state` novo.
    act(() =>
      m.connection.emit({ type: 'spin', spin: { t: 'spin', seq: 4, slot: 0, deadline: { kind: 'TURN', at: 25_000, players: ['p1'], runsFrom: 5_000 } } }),
    );
    expect(placar().getByRole('timer')).toHaveTextContent('20');
    tick(m, 6_000);
    // Pelo prazo velho, ainda parado em 20.
    expect(placar().getByRole('timer')).toHaveTextContent('19');
    tick(m, 18_500);
    expect(screen.queryByText('Tempo esgotado')).not.toBeInTheDocument();
    tick(m, 500);
    expect(screen.getByText('Tempo esgotado')).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeDisabled();
  });

  it('com a mão desligada pelo tempo esgotado, tocar numa carta não escolhe', async () => {
    const m = mount(DRAFT, { fake: true, state: turn(3_000) });
    tick(m, 3_000);
    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    expect(handList().getByRole('button', { name: /^A, Armadilha, de / })).toHaveAttribute('aria-pressed', 'false');
  });

  it('sem prazo (treino), não há relógio nem "Tempo esgotado"', () => {
    mount(DRAFT, { fake: true });
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
  });

  describe('anúncios para leitor de tela (só nos prazos do próprio jogador)', () => {
    it('uma só região assertive escondida; o relógio em si não é anunciado', () => {
      mount(DRAFT, { fake: true, state: turn(30_000) });
      const regions = document.querySelectorAll('[aria-live="assertive"]');
      expect(regions).toHaveLength(1);
      expect(regions[0]!.className).toContain('sr-only');
      expect(regions[0]).not.toHaveAttribute('role');
      expect(placar().getByRole('timer')).not.toHaveAttribute('aria-live', 'assertive');
      expect(placar().getByRole('timer').closest('[aria-live="assertive"]')).toBeNull();
    });

    it('no começo do prazo, aos 10 s e aos 5 s', () => {
      const m = mount(DRAFT, { fake: true, state: turn(30_000) });
      tick(m, 0);
      expect(live()).toHaveTextContent('Sua vez: 30 segundos');
      tick(m, 19_000);
      expect(live()).toHaveTextContent('Sua vez: 30 segundos');
      tick(m, 1_000);
      expect(live()).toHaveTextContent('10 segundos');
      tick(m, 5_000);
      expect(live()).toHaveTextContent('5 segundos');
      tick(m, 1_000);
      expect(live()).toHaveTextContent('5 segundos');
    });

    it('o texto do começo diz de que prazo se trata', () => {
      const reaction = mount({ ...DRAFT, phase: 'ATTACK' }, { fake: true, state: { deadline: deadline('REACTION', 8_000) } });
      tick(reaction, 0);
      expect(live()).toHaveTextContent('Sua reação: 8 segundos');
      reaction.unmount();
      const equip = mount(EQUIP, { fake: true, state: { deadline: deadline('EQUIP', 30_000, ['p1', 'p2']) } });
      tick(equip, 0);
      expect(live()).toHaveTextContent('Monte suas cartas: 30 segundos');
      equip.unmount();
      const order = mount(ORDER, { fake: true, state: { deadline: deadline('ORDER', 10_000) } });
      tick(order, 0);
      expect(live()).toHaveTextContent('Escolha a ordem: 10 segundos');
    });

    it('prazo do oponente não é anunciado', () => {
      const m = mount({ ...DRAFT, phase: 'WAITING' }, { fake: true, state: turn(30_000, ['p2']) });
      tick(m, 0);
      expect(live()).toBeEmptyDOMElement();
      tick(m, 21_000);
      tick(m, 5_000);
      expect(live()).toBeEmptyDOMElement();
    });

    it('prazo novo recomeça: o começo é anunciado de novo, mesmo com o mesmo texto', () => {
      const m = mount(DRAFT, { fake: true, state: turn(30_000) });
      tick(m, 0);
      const first = live().firstElementChild;
      expect(live()).toHaveTextContent('Sua vez: 30 segundos');
      // Outro prazo com a mesma duração restante: o texto é igual, o nó é novo.
      m.connection.now = 5_000;
      act(() => m.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 2, epoch: 2, ...turn(35_000) })));
      tick(m, 0);
      expect(live()).toHaveTextContent('Sua vez: 30 segundos');
      // Um nó novo na região viva: é ele que o leitor de tela anuncia.
      expect(live().firstElementChild).not.toBe(first);
    });

    it('o texto antigo sai da região quando o prazo novo não é meu', () => {
      const m = mount(DRAFT, { fake: true, state: turn(30_000) });
      tick(m, 0);
      expect(live()).toHaveTextContent('Sua vez');
      act(() => m.connection.emitState(stateMessage(scenarioAt({ ...DRAFT, phase: 'WAITING' }).view, { seq: 2, epoch: 2, ...turn(30_000, ['p2']) })));
      tick(m, 0);
      expect(live()).toBeEmptyDOMElement();
    });

    it('prazo expirado não é anunciado', () => {
      const m = mount(DRAFT, { fake: true, state: turn(30_000) });
      tick(m, 30_000);
      expect(live()).not.toHaveTextContent('0 segundos');
    });

    describe('sem prazo (treino): a vez do jogador é anunciada pela mesma região, sem os segundos', () => {
      it.each([
        ['a fase principal', DRAFT, 'Sua vez'],
        ['a janela de reação', { ...DRAFT, phase: 'ATTACK' } satisfies ViewSpec, 'Sua reação'],
        ['o Equipar', EQUIP, 'Monte suas cartas'],
        ['a escolha da ordem', ORDER, 'Escolha a ordem'],
      ])('%s', (_name, spec, text) => {
        const m = mount(spec, { fake: true });
        tick(m, 0);
        expect(live().textContent).toBe(text);
      });

      it('com prazo o relógio anuncia, e a vez não é anunciada duas vezes', () => {
        const m = mount(DRAFT, { fake: true, state: turn(30_000) });
        tick(m, 0);
        expect(live().textContent).toBe('Sua vez: 30 segundos');
        expect(live().children).toHaveLength(1);
      });

      it('a vez do oponente não é anunciada', () => {
        const m = mount({ ...DRAFT, phase: 'WAITING' }, { fake: true });
        tick(m, 0);
        expect(live()).toBeEmptyDOMElement();
      });

      it('jogar dentro da mesma fase (mesma época) não repete o anúncio; a época nova anuncia de novo, num nó novo', () => {
        const m = mount(DRAFT, { fake: true });
        tick(m, 0);
        const first = live().firstElementChild;
        expect(first).toHaveTextContent('Sua vez');
        act(() => m.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 2, epoch: 1 })));
        tick(m, 0);
        expect(live().firstElementChild).toBe(first);
        act(() => m.connection.emitState(stateMessage(scenarioAt(DRAFT).view, { seq: 3, epoch: 2 })));
        tick(m, 0);
        expect(live().textContent).toBe('Sua vez');
        expect(live().firstElementChild).not.toBe(first);
      });

      it('quando a vez passa ao oponente, o texto antigo sai da região', () => {
        const m = mount(DRAFT, { fake: true });
        tick(m, 0);
        expect(live()).toHaveTextContent('Sua vez');
        act(() => m.connection.emitState(stateMessage(scenarioAt({ ...DRAFT, phase: 'WAITING' }).view, { seq: 2, epoch: 2 })));
        tick(m, 0);
        expect(live()).toBeEmptyDOMElement();
      });
    });
  });
});

// ---------------------------------------------------------------------------------------------

describe('avisos (spec §3.9, §6.2)', () => {
  const gone = (woAt?: number): Partial<RoomMessage> => ({
    seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda', { connected: false, ...(woAt === undefined ? {} : { woAt }) })],
  });

  it('"Reconectando…" no topo, com a mesa à vista e todos os controles desligados', async () => {
    const m = mount(DRAFT);
    expect(screen.queryByText('Reconectando…')).not.toBeInTheDocument();
    act(() => m.connection.emitClosed(1006, false));
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando…');
    expect(screen.getByRole('region', { name: 'Seu campo' })).toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeDisabled();
    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    expect(handList().getByRole('button', { name: /^A, Armadilha, de / })).toHaveAttribute('aria-pressed', 'false');
    expect(acts(m)).toEqual([]);
    // De volta, os controles voltam.
    act(() => m.connection.emit({ type: 'open' }));
    expect(screen.queryByText('Reconectando…')).not.toBeInTheDocument();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
  });

  it('1008 mostra o aviso da espera longa', () => {
    const m = mount(DRAFT);
    act(() => m.connection.emitClosed(1008, false));
    expect(screen.getByRole('status')).toHaveTextContent('Muitas mensagens; reconectando em 30 s…');
  });

  it('o Passar e o Equipar também ficam desligados ao reconectar', () => {
    const reaction = mount({ ...DRAFT, phase: 'ATTACK' });
    act(() => reaction.connection.emitClosed(1006, false));
    expect(inBar().getByRole('button', { name: 'Passar' })).toBeDisabled();
    reaction.unmount();
    const equip = mount(EQUIP);
    act(() => equip.connection.emitClosed(1006, false));
    expect(dest('Equipar ataque')).toBeDisabled();
  });

  it('o Atacar e o Passar não mandam nada com a conexão fora', async () => {
    const m = mount(DRAFT);
    act(() => m.connection.emitClosed(1006, false));
    await m.user.click(inBar().getByRole('button', { name: ATTACK_BUTTON }));
    expect(acts(m)).toEqual([]);
  });

  it('adversário caiu: "Duda caiu. Se não voltar em 0:43, você vence por W.O."', () => {
    mount(DRAFT, { fake: true, room: gone(43_000) });
    expect(screen.getByText('Duda caiu. Se não voltar em 0:43, você vence por W.O.')).toBeInTheDocument();
  });

  it('a contagem anda, em minutos e segundos, pelo relógio do servidor (woAt)', () => {
    const m = mount(DRAFT, { fake: true, room: gone(90_000) });
    expect(screen.getByText(/em 1:30,/)).toBeInTheDocument();
    tick(m, 31_000);
    expect(screen.getByText(/em 0:59,/)).toBeInTheDocument();
    tick(m, 59_000);
    expect(screen.getByText(/em 0:00,/)).toBeInTheDocument();
    tick(m, 5_000);
    expect(screen.getByText(/em 0:00,/)).toBeInTheDocument();
  });

  it('a contagem não é uma região viva (não é anunciada a cada segundo); o aviso fixo é', () => {
    mount(DRAFT, { fake: true, room: gone(43_000) });
    const visible = screen.getByText('Duda caiu. Se não voltar em 0:43, você vence por W.O.');
    expect(visible.closest('[aria-live]')).toBeNull();
    expect(visible.closest('[role="status"]')).toBeNull();
    const announcer = screen.getByText('Duda caiu. Se não voltar a tempo, você vence por W.O.');
    expect(announcer.closest('[role="status"]')).not.toBeNull();
    expect(announcer.className).toContain('sr-only');
  });

  it('sem woAt (ainda), só diz que caiu', () => {
    mount(DRAFT, { fake: true, room: gone() });
    // A frase aparece na faixa (escondida do leitor de tela) e na região fixa que o leitor de tela ouve.
    expect(screen.getAllByText('Duda caiu.')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent(/^Duda caiu\.$/);
    expect(screen.queryByText(/W\.O\./)).not.toBeInTheDocument();
  });

  it('a volta dele apaga o aviso e registra "Duda voltou" no histórico', () => {
    const m = mount(DRAFT, { fake: true, room: gone(43_000) });
    expect(screen.getByText(/Duda caiu. Se não voltar em/)).toBeInTheDocument();
    const history = within(screen.getByRole('complementary', { name: 'Histórico da partida' }));
    expect(history.queryByText('Duda voltou')).not.toBeInTheDocument();
    act(() =>
      m.connection.emitRoom(
        roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } }),
      ),
    );
    expect(screen.queryByText(/Duda caiu/)).not.toBeInTheDocument();
    expect(history.getByText('Duda voltou')).toBeInTheDocument();
  });

  it('o aviso fica fora da partida terminada, e quem caiu não conta antes de a partida começar', () => {
    mount(DRAFT, { fake: true, room: { ...gone(43_000), status: 'FINISHED' } });
    expect(screen.queryByText(/Duda caiu/)).not.toBeInTheDocument();
  });

  it('o oponente que está na sala não gera aviso', () => {
    mount(DRAFT, { fake: true });
    expect(screen.queryByText(/caiu/)).not.toBeInTheDocument();
  });

  it('o aviso fica acima da mesa, e a mesa continua à vista', () => {
    mount(DRAFT, { fake: true, room: gone(43_000) });
    const notice = screen.getByText(/Duda caiu. Se não voltar em/);
    const field = screen.getByRole('region', { name: 'Campo de Duda' });
    expect(notice.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------------------------

describe('correções da revisão da Tarefa 20', () => {
  it('a prévia do Atacar e o efeito por alvo saíram da vista; o detalhe das fileiras do cemitério segue com tabular-nums', async () => {
    const m = mount({ ...DRAFT, self: { ...DRAFT.self, resurrections: [{ row: 'ATK', value: 7 }] }, graveyard: [7, 3] });
    expect(inBar().getByText('152 × 42 · o K de Duda absorve, dano 0').className).toContain('sr-only');
    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    await m.user.click(inBar().getByRole('button', { name: 'Armadilha' }));
    // O alvo é o quadrado só com a arte (decisoes.md 2026-11-30 (6)): o efeito segue no nome, para o leitor de tela e a dica do mouse.
    expect(inBar().getByText('quebrando o K: 110 de dano').className).toContain('sr-only');
    await m.user.keyboard('{Escape}');
    await m.user.click(inBar().getByRole('button', { name: startsWith('Ressuscitar') }));
    const dialog = screen.getByRole('dialog', { name: 'Ressuscitar' });
    await m.user.click(within(dialog).getByRole('button', { name: '7 de copas' }));
    expect(within(dialog).getByText('no fim da fileira · 5 de 7 · total 152 → 180').className).toContain('tabular-nums');
  });

  it('o foco que a mesa move ao primeiro alvo não aponta nem apaga a marca; o do jogador, sim', async () => {
    // Duda não tem nenhum J; depois da minha jogada ele ganha um, que é o primeiro alvo e vem marcado.
    const base = { ...DRAFT, opponent: { ...DRAFT.opponent, attackBuffs: [] } } satisfies ViewSpec;
    const m = mount(base);
    await m.user.click(inBar().getByRole('button', { name: ATTACK_BUTTON }));
    const next = scenarioAt({ ...DRAFT, opponent: { ...DRAFT.opponent, attackBuffs: ['J'] } }).view;
    act(() => m.connection.emitState(stateMessage(next, { seq: 2, epoch: 2 })));
    const fresh = next.opponent.attackBuffs[0]!;
    expect(screen.getByRole('img', { name: /^J de .+, novo$/ })).toHaveAttribute('data-card-id', fresh.id);
    const markSeen = vi.spyOn(m.session, 'markSeen');

    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    await m.user.click(inBar().getByRole('button', { name: 'Armadilha' }));
    const first = within(inBar().getByRole('list', { name: 'Alvos' })).getAllByRole('button')[0]!;
    expect(first).toHaveFocus();
    expect(markSeen).not.toHaveBeenCalled();
    expect(inBar().queryByText('Quebrando o J antes')).not.toBeInTheDocument();
    // Na mesa o J virou alvo (botão), ainda marcado.
    expect(screen.getByRole('button', { name: /^J de .+, alvo possível, novo$/ })).toBeInTheDocument();

    // O jogador passa o mouse por cima: aí sim.
    await m.user.hover(first);
    expect(markSeen).toHaveBeenCalledWith(fresh.id);
    expect(inBar().getByText('Quebrando o J antes')).toBeInTheDocument();
  });

  it('Esc e Cancelar devolvem o foco à carta da mão que abriu a escolha', async () => {
    const m = mount();
    const card = () => handList().getByRole('button', { name: /^A, Armadilha, de / });
    await m.user.click(card());
    expect(inBar().getByRole('button', { name: 'Armadilha' })).toHaveFocus();
    await m.user.keyboard('{Escape}');
    expect(card()).toHaveFocus();
    await m.user.click(card());
    await m.user.click(inBar().getByRole('button', { name: 'Cancelar' }));
    expect(card()).toHaveFocus();
    // E também do passo do alvo.
    await m.user.click(card());
    await m.user.click(inBar().getByRole('button', { name: 'Armadilha' }));
    await m.user.keyboard('{Escape}');
    expect(card()).toHaveFocus();
  });

  it('a carta que sai da mão leva a escolha junto: o Esc não tem mais o que cancelar', async () => {
    const m = mount();
    await m.user.click(handList().getByRole('button', { name: /^A, Armadilha, de / }));
    const without = scenarioAt({ ...DRAFT, self: { ...DRAFT.self, hand: ['K', 'Q'] } }).view;
    act(() => m.connection.emitState(stateMessage(without, { seq: 2, epoch: 1 })));
    await m.user.keyboard('{Escape}');
    // O retorno do foco à barra (quando a carta já não está na mão) é só defesa: sem carta não há escolha nem Esc ouvido.
    expect(handList().queryByRole('button', { name: /^A, Armadilha, de / })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
  });

  it('pickCards não descarta ids em silêncio: com uma carta faltando, não há combinação', () => {
    const own = new Map<string, SpecialCard>([
      ['a', { id: 'a', kind: 'K', suit: 'paus' }],
      ['b', { id: 'b', kind: 'J', suit: 'copas' }],
    ]);
    expect(pickCards(own, ['a', 'b'])?.map((c) => c.id)).toEqual(['a', 'b']);
    expect(pickCards(own, ['a', 'z'])).toBeNull();
    expect(pickCards(own, [])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------

describe('acessibilidade (axe) das fases', () => {
  it('Equipar: escolhendo, com o rascunho, e esperando', async () => {
    const m = mount({ ...EQUIP, self: { ...EQUIP.self, attackRow: [7, 7, 7, 2] } });
    expect(await seriousViolations(m.container)).toEqual([]);
    await choose(m, 'Equipar ataque');
    expect(await seriousViolations(m.container)).toEqual([]);
    await choose(m, 'Equipar defesa', 'Equipar defesa');
    expect(await seriousViolations(m.container)).toEqual([]);
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('Equipar: com as fileiras cheias, sem numéricas e já confirmado', async () => {
    const full = mount(FULL);
    expect(await seriousViolations(full.container)).toEqual([]);
    full.unmount();
    const none = mount({ ...EQUIP, self: { ...EQUIP.self, pending: [] } });
    expect(await seriousViolations(none.container)).toEqual([]);
    none.unmount();
    const earlier = mount({ ...EQUIP, self: { ...EQUIP.self, equipSubmitted: true } });
    expect(await seriousViolations(earlier.container)).toEqual([]);
  });

  it('ordem: escolhendo (com a barra) e esperando o outro', async () => {
    const m = mount(ORDER);
    expect(await seriousViolations(m.container)).toEqual([]);
    m.unmount();
    const other = mount({ ...DRAFT, initiative: 'opponent', phase: { kind: 'ORDER_CHOICE', player: 'p2' } });
    expect(await seriousViolations(other.container)).toEqual([]);
  });

  it('reação: quem responde, quem espera e o passe automático', async () => {
    const m = mount({ ...DRAFT, phase: 'ATTACK' }, { state: { deadline: deadline('REACTION', 8_000) } });
    expect(await seriousViolations(m.container)).toEqual([]);
    m.unmount();
    const waiter = mount(
      { ...DRAFT, phase: { kind: 'REACTION', responder: 'p2', trigger: 'ATTACK' } },
      { state: { deadline: deadline('REACTION', 8_000, ['p2']), pausedTurnMs: 21_000 } },
    );
    expect(await seriousViolations(waiter.container)).toEqual([]);
    waiter.unmount();
    const auto = mount({ ...DRAFT, phase: 'ATTACK', self: { ...DRAFT.self, hand: [] } });
    expect(await seriousViolations(auto.container)).toEqual([]);
  });

  it('relógio em urgência e esgotado, e os avisos de conexão e de queda', async () => {
    const urgent = mount(DRAFT, { state: { deadline: deadline('TURN', 4_000) } });
    expect(await seriousViolations(urgent.container)).toEqual([]);
    urgent.unmount();
    const expired = mount(DRAFT, { state: { deadline: deadline('TURN', 0) } });
    expect(await screen.findByText('Tempo esgotado')).toBeInTheDocument();
    expect(await seriousViolations(expired.container)).toEqual([]);
    expired.unmount();
    const dropped = mount(DRAFT, {
      room: { seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda', { connected: false, woAt: 43_000 })] },
    });
    act(() => dropped.connection.emitClosed(1006, false));
    expect(await seriousViolations(dropped.container)).toEqual([]);
  });
});

describe('as especiais no Equipar do começo (regras 19)', () => {
  /** Rodada 1 com as regras 19: 1 numérica minha e, na mão, J, Q, K e A. Sem Bônus nem Guarda. */
  const OPENING: ViewSpec = {
    ...EQUIP,
    round: 1,
    config: { openingSpecials: true },
    self: { ...EQUIP.self, pending: [7], hand: ['J', 'Q', 'K', 'A'], attackBuffs: [], defenseBuffs: [], guard: [] },
  };
  const handCard = (name: RegExp) => handList().getByRole('button', { name });

  it('o toque numa J a põe nos Bônus como rascunho; o Desfazer a devolve à mão; o Confirmar a manda com as numéricas', async () => {
    const m = mount(OPENING);
    await m.user.click(handCard(/^J, Bônus de ataque, de /));
    expect(handList().queryByRole('button', { name: /^J, Bônus de ataque, de / })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-campo="p1"] [data-rascunho]')).toHaveLength(1);
    expect(m.session.snapshot().equipSpecials).toHaveLength(1);
    await m.user.click(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(handCard(/^J, Bônus de ataque, de /)).toBeInTheDocument();
    expect(m.session.snapshot().equipSpecials).toEqual([]);

    await m.user.click(handCard(/^K, Guarda, de /));
    await choose(m, 'Equipar ataque');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    const action = sentAction(m);
    expect(action).toMatchObject({ type: 'EQUIP', destinations: ['ATK'] });
    expect(action.type === 'EQUIP' ? action.specials : undefined).toEqual([m.view.self.hand.find((c) => c.kind === 'K')!.id]);
  });

  it('uma de cada tipo por rodada inicial (regras 25): o J, a Q e o K entram juntos, e o Confirmar manda os três', async () => {
    const m = mount(OPENING);
    await m.user.click(handCard(/^Q, Bônus de defesa, de /));
    await m.user.click(handCard(/^K, Guarda, de /));
    await m.user.click(handCard(/^J, Bônus de ataque, de /));
    expect(document.querySelectorAll('[data-campo="p1"] [data-rascunho]')).toHaveLength(3);
    await choose(m, 'Equipar ataque');
    await m.user.click(inEquip().getByRole('button', { name: 'Confirmar' }));
    const action = sentAction(m);
    const idOf = (kind: 'J' | 'Q' | 'K') => m.view.self.hand.find((c) => c.kind === kind)!.id;
    expect(action.type === 'EQUIP' ? action.specials : undefined).toEqual([idOf('Q'), idOf('K'), idOf('J')]);
  });

  it('nunca duas iguais na mesma rodada (regras 25): com um J posto, o outro J fica, e o toque diz por quê; o K ainda entra', async () => {
    const m = mount({ ...OPENING, self: { ...OPENING.self, hand: ['J', 'J', 'K', 'K'] } });
    await m.user.click(handList().getAllByRole('button', { name: /^J, Bônus de ataque, de / })[0]!);
    expect(m.session.snapshot().equipSpecials).toHaveLength(1);
    await m.user.click(handCard(/^J, Bônus de ataque, de /));
    expect(screen.getByText('Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada inicial.')).toBeInTheDocument();
    expect(m.session.snapshot().equipSpecials).toHaveLength(1);
    await m.user.click(handList().getAllByRole('button', { name: /^K, Guarda, de / })[0]!);
    expect(m.session.snapshot().equipSpecials).toHaveLength(2);
    await m.user.click(handCard(/^K, Guarda, de /));
    expect(m.session.snapshot().equipSpecials).toHaveLength(2);
  });

  it('o Ás fica na mão: o toque só explica', async () => {
    const m = mount(OPENING);
    await m.user.click(handCard(/^A, Armadilha, de /));
    expect(screen.getByText('Nas rodadas iniciais, o Ás não se equipa.')).toBeInTheDocument();
    expect(handCard(/^A, Armadilha, de /)).toBeInTheDocument();
    expect(m.session.snapshot().equipSpecials).toEqual([]);
  });

  describe('o Selvagem (regras 26)', () => {
    const withHand = (...hand: CardSpec[]): ViewSpec => ({ ...OPENING, self: { ...OPENING.self, hand } });
    const AS_J = 'como J: Bônus de ataque';
    const AS_Q = 'como Q: Bônus de defesa';
    const wildCard = () => handCard(/^Coringa Selvagem/);
    const role = (name: string) => inEquip().getByRole('button', { name });
    const wildId = (m: ReturnType<typeof mount>) => m.view.self.hand.find((c) => c.kind === 'WILD')!.id;

    it.each([
      ['J', AS_J],
      ['Q', AS_Q],
    ] as const)('o toque abre os dois papéis no lugar dos destinos; como %s, ele entra na mesa como rascunho e vai no Confirmar', async (as, name) => {
      const m = mount(withHand('WILD', 'K'));
      await m.user.click(wildCard());
      expect(wildCard()).toHaveAttribute('aria-pressed', 'true');
      expect(role(AS_J)).toHaveFocus();
      expect(role(AS_Q)).toBeEnabled();
      expect(inEquip().queryByRole('button', { name: 'Equipar ataque' })).not.toBeInTheDocument();
      expect(m.session.snapshot().equipSpecials).toEqual([]);

      await m.user.click(role(name));
      expect(handList().queryByRole('button', { name: /^Coringa Selvagem/ })).not.toBeInTheDocument();
      const draft = document.querySelectorAll('[data-campo="p1"] [data-rascunho]');
      expect(draft).toHaveLength(1);
      expect(document.querySelectorAll(`[data-campo="p1"] [aria-label^="Coringa Selvagem como ${as}"]`)).toHaveLength(1);
      expect(role('Equipar ataque')).toHaveFocus();
      await choose(m, 'Equipar ataque');
      await m.user.click(role('Confirmar'));
      const action = sentAction(m);
      expect(action.type === 'EQUIP' ? action.specials : undefined).toEqual([{ cardId: wildId(m), wildAs: as }]);
    });

    it('o Desfazer o devolve à mão, e ele pode entrar no outro papel', async () => {
      const m = mount(withHand('WILD'));
      await m.user.click(wildCard());
      await m.user.click(role(AS_J));
      await m.user.click(role('Desfazer'));
      await m.user.click(wildCard());
      await m.user.click(role(AS_Q));
      expect(m.session.snapshot().equipSpecials).toEqual([{ cardId: wildId(m), wildAs: 'Q' }]);
    });

    it('Cancelar, Esc, outro toque nele ou uma numérica fecham a escolha sem equipar nada', async () => {
      const m = mount(withHand('WILD'));
      const open = () => m.user.click(wildCard());
      const closed = () => {
        expect(inEquip().queryByRole('button', { name: AS_J })).not.toBeInTheDocument();
        expect(role('Desfazer')).toBeInTheDocument();
        expect(role('Equipar ataque')).toBeInTheDocument();
        expect(m.session.snapshot().equipSpecials).toEqual([]);
      };
      await open();
      await m.user.click(role('Cancelar'));
      closed();
      await open();
      await m.user.keyboard('{Escape}');
      closed();
      await open();
      await open();
      closed();
      await open();
      await m.user.click(within(inEquip().getByRole('list', { name: 'Suas numéricas' })).getByRole('button'));
      closed();
      // Como em qualquer toque numa numérica, o foco vai ao primeiro destino.
      expect(role('Equipar ataque')).toHaveFocus();
    });

    it('com o J posto, o papel de J fica barrado e explica; com o J e a Q, o toque no Selvagem só explica', async () => {
      const m = mount(withHand('J', 'Q', 'WILD'));
      await m.user.click(handCard(/^J, Bônus de ataque, de /));
      await m.user.click(wildCard());
      const barred = role(`${AS_J} Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada inicial.`);
      expect(barred).toHaveAttribute('aria-disabled', 'true');
      expect(role(AS_Q)).toHaveFocus();
      await m.user.click(barred);
      expect(m.session.snapshot().equipSpecials).toHaveLength(1);

      await m.user.click(handCard(/^Q, Bônus de defesa, de /));
      expect(m.session.snapshot().equipSpecials).toHaveLength(2);
      expect(inEquip().queryByRole('button', { name: AS_Q })).not.toBeInTheDocument();
      await m.user.click(wildCard());
      expect(screen.getByText('O Selvagem entra como J ou Q, e os dois já foram equipados nesta rodada.')).toBeInTheDocument();
      expect(m.session.snapshot().equipSpecials).toHaveLength(2);
    });

    it('ele ocupa a vaga: como J, o J da mão passa a explicar; dois Selvagens entram um em cada papel', async () => {
      const m = mount(withHand('J', 'WILD', 'WILD'));
      await m.user.click(handList().getAllByRole('button', { name: /^Coringa Selvagem/ })[0]!);
      await m.user.click(role(AS_J));
      await m.user.click(handCard(/^J, Bônus de ataque, de /));
      expect(screen.getByText('Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada inicial.')).toBeInTheDocument();
      await m.user.click(wildCard());
      await m.user.click(role(AS_Q));
      expect(m.session.snapshot().equipSpecials).toMatchObject([{ wildAs: 'J' }, { wildAs: 'Q' }]);
    });

    it('sem numéricas, a escolha toma o lugar do Confirmar e ele volta depois', async () => {
      const m = mount({ ...OPENING, self: { ...OPENING.self, pending: [], hand: ['WILD'] } });
      await m.user.click(wildCard());
      expect(inEquip().queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument();
      await m.user.click(role(AS_J));
      expect(role('Confirmar')).toHaveFocus();
    });

    it('numa sala de antes das regras 26, ele segue na mão e o toque explica', async () => {
      const m = mount({ ...withHand('WILD', 'J'), config: { openingSpecials: true, openingWild: undefined } });
      await m.user.click(wildCard());
      expect(screen.getByText('Nas rodadas iniciais, só J, Q e K se equipam.')).toBeInTheDocument();
      expect(inEquip().queryByRole('button', { name: AS_J })).not.toBeInTheDocument();
    });

    it('axe: com a escolha aberta e com um papel barrado', async () => {
      const m = mount(withHand('J', 'WILD'));
      await m.user.click(handCard(/^J, Bônus de ataque, de /));
      await m.user.click(wildCard());
      expect(await seriousViolations(m.container)).toEqual([]);
    });
  });

  it('fora do começo, as especiais seguem na mão', async () => {
    const m = mount({ ...OPENING, round: 4 });
    await m.user.click(handCard(/^J, Bônus de ataque, de /));
    expect(handCard(/^J, Bônus de ataque, de /)).toBeInTheDocument();
    expect(m.session.snapshot().equipSpecials).toEqual([]);
  });

  it('sem numéricas e com especiais na mão, o painel tem o Confirmar (o Equipar não sai sozinho)', () => {
    mount({ ...OPENING, self: { ...OPENING.self, pending: [] } });
    expect(inEquip().queryByText('Você não recebeu numéricas nesta rodada')).not.toBeInTheDocument();
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toBeInTheDocument();
  });

  it('os 4 K do começo: o selo "Juízo Final travado" explica, no seu campo e no dele', () => {
    mount({
      ...DRAFT,
      self: { ...DRAFT.self, guard: ['K', 'K', 'K', 'K'], exodiaLocked: true },
      opponent: { ...DRAFT.opponent, guard: ['K', 'K', 'K', 'K'], exodiaLocked: true },
    });
    const seals = screen.getAllByRole('button', { name: /^Juízo Final travado:/ });
    expect(seals).toHaveLength(2);
    expect(seals.some((seal) => /Os seus 4 K vieram nas duas primeiras rodadas/.test(seal.getAttribute('aria-label') ?? seal.textContent ?? ''))).toBe(true);
  });

  it('a Guarda travada que cai abaixo de 4 K perde o selo', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, guard: ['K', 'K'], exodiaLocked: true } });
    expect(screen.queryByRole('button', { name: /^Juízo Final travado:/ })).not.toBeInTheDocument();
  });
});
