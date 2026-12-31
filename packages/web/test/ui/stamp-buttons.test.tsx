// Os botões de carimbo (bloco D dos pontos do playtest, ponto 5; spec do playtest §6.1), desde 2026-11-28 (5) quadrados só com a figura e do
// mesmo tamanho: o Atacar vermelho com a espada, o Ataque Absoluto armado (a borda de ouro e a faísca), o Passar e o Encerrar turno de papel,
// o Confirmar de ouro, os selos do Desfazer e do Recomeçar, os pingos do toque e as formas paradas do movimento reduzido.
import { previewAttack } from '@coringa/engine';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, type Prefs } from '../../src/model/storage.ts';
import { Session } from '../../src/model/session.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { ATTACK_BUTTON, END_TURN_BUTTON, roomMessage } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

const DRAFT: ViewSpec = {
  round: 7,
  self: {
    hp: 187,
    hand: ['K', 'A', 'Q'],
    attackRow: [8, 4, 10, 7, 9],
    defenseRow: [3, 6, 9, 5],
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
    guard: [],
  },
  graveyard: [3, 5, 8],
};

/** O Ataque Absoluto armado: os J no limite. */
const ARMED: ViewSpec = { ...DRAFT, self: { ...DRAFT.self, attackBuffs: ['J', 'J', 'J', 'J'] } };
const EQUIP: ViewSpec = { ...DRAFT, phase: { kind: 'EQUIP' }, self: { ...DRAFT.self, pending: [7] }, opponent: { ...DRAFT.opponent, pending: [5] } };

const sessions: Session[] = [];
afterEach(() => {
  for (const session of sessions.splice(0)) session.dispose();
  document.querySelectorAll('[data-pingo]').forEach((drop) => drop.remove());
});

function mount(spec: ViewSpec = DRAFT, prefs: Partial<Prefs> = {}) {
  const { view } = scenarioAt(spec);
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined }, { ...DEFAULT_PREFS, ...prefs });
  sessions.push(session);
  return { view, ...render(<PlayTable session={session} />) };
}

const inBar = () => within(screen.getByRole('region', { name: 'Ações' }));
const inEquip = () => within(screen.getByRole('region', { name: 'Equipar' }));
const classes = (el: Element) => el.className.split(/\s+/);

/**
 * O botão de jogada (decisoes.md 2026-11-28 (5)): o quadrado `carimbo-botao` só com a figura, sem texto à vista (o nome e o detalhe ficam em
 * `span` `sr-only` e na dica do mouse), e sem as classes que esticavam o retângulo antigo. O apagado (`titled` falso) não leva `title`.
 */
function expectTile(el: Element, tone: string, titled = true) {
  expect(classes(el)).toEqual(expect.arrayContaining(['carimbo', 'carimbo-grande', 'carimbo-botao', tone]));
  for (const stretched of ['flex-1', 'w-full', 'pc:w-auto', 'pc:min-w-[260px]', 'min-h-[68px]', 'min-h-11']) expect(classes(el)).not.toContain(stretched);
  expect(el.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  const spans = [...el.querySelectorAll('span')];
  expect(spans.length).toBeGreaterThan(0);
  // O desenho (`aria-hidden`, como a arte da jogada) não é texto; todo o resto só para o leitor de tela.
  for (const span of spans) if (!span.closest('[aria-hidden="true"]')) expect(span.className, `texto à vista: ${span.textContent}`).toContain('sr-only');
  expect(el.hasAttribute('title')).toBe(titled);
}

describe('carimbos: o Atacar', () => {
  it('é o botão quadrado vermelho, só com a espada; a prévia fica no nome e na dica, não à vista', () => {
    mount();
    const attack = inBar().getByRole('button', { name: ATTACK_BUTTON });
    expectTile(attack, 'carimbo-atacar');
    expect(attack.getAttribute('title')).toMatch(/^Atacar .*dano \d+/);
    // A prévia segue no nome acessível, mas fora da vista.
    expect(attack.querySelector('[data-tira]')).toBeNull();
    expect(attack).toHaveAccessibleName(/dano \d+/);
    // Sem o Absoluto armado, sem borda nem faísca.
    expect(attack).not.toHaveAttribute('data-absoluto');
    expect(document.querySelector('[data-etiqueta-absoluto]')).toBeNull();
    expect(document.querySelector('[data-faisca]')).toBeNull();
  });

  it('com o Ataque Absoluto armado: a borda de ouro e a faísca que corre a borda (sem etiqueta de texto)', () => {
    const { view } = mount(ARMED);
    expect(previewAttack(view, 'self').absolute).toBe(true);
    const attack = inBar().getByRole('button', { name: ATTACK_BUTTON });
    expect(attack).toHaveAttribute('data-absoluto');
    expect(document.querySelector('[data-etiqueta-absoluto]')).toBeNull();
    // O nome diz o Absoluto pela prévia (WCAG 2.5.3); a faísca é irmã do botão, só desenho.
    expect(attack).toHaveAccessibleName(/Ataque Absoluto, dano \d+/);
    const spark = document.querySelector('[data-faisca]')!;
    expect(spark).toHaveAttribute('aria-hidden', 'true');
    expect(attack.contains(spark)).toBe(false);
  });

  it('com movimento reduzido, o Absoluto armado fica parado: a borda, sem a faísca', () => {
    mount(ARMED, { reduceMotion: true });
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toHaveAttribute('data-absoluto');
    expect(document.querySelector('[data-faisca]')).toBeNull();
    expect(document.querySelector('[data-palco]')).toHaveAttribute('data-movimento-reduzido');
  });

  it('sem movimento reduzido, o palco não leva a marca', () => {
    mount();
    expect(document.querySelector('[data-palco]')).not.toHaveAttribute('data-movimento-reduzido');
  });
});

describe('carimbos: os outros', () => {
  it('Encerrar turno é de papel (o Atacar é o único vermelho)', () => {
    mount({ ...DRAFT, self: { ...DRAFT.self, attackRow: [] } });
    const end = inBar().getByRole('button', { name: END_TURN_BUTTON });
    expectTile(end, 'carimbo-papel');
    expect(classes(end)).not.toContain('carimbo-atacar');
  });

  it('os botões principais (Atacar, Encerrar turno, Passar, Confirmar) preenchem o vão dos dois destinos (decisoes.md 2026-11-28 (6))', () => {
    mount();
    expect(inBar().getByRole('button', { name: ATTACK_BUTTON })).toHaveClass('carimbo-botao', 'carimbo-botao-largo');
    cleanup();
    mount({ ...DRAFT, self: { ...DRAFT.self, attackRow: [] } });
    expect(inBar().getByRole('button', { name: END_TURN_BUTTON })).toHaveClass('carimbo-botao-largo');
    cleanup();
    mount({ ...DRAFT, phase: 'ATTACK' });
    expect(inBar().getByRole('button', { name: 'Passar' })).toHaveClass('carimbo-botao-largo');
    cleanup();
    mount(EQUIP);
    // Os destinos moram no vão fixo; o Confirmar o preenche, e os selos ficam onde estavam (a mesma linha, o mesmo `gap`).
    const slot = inEquip().getByRole('list', { name: 'Destinos' });
    expect(slot).toHaveClass('carimbo-vao');
    const line = slot.closest('[data-botoes-principais]')!;
    const lineClass = line.className;
    fireEvent.click(within(slot).getAllByRole('button')[0]!);
    expect(inEquip().getByRole('button', { name: 'Confirmar' })).toHaveClass('carimbo-botao-largo');
    expect(inEquip().getByRole('button', { name: 'Confirmar' }).closest('[data-botoes-principais]')!.className).toBe(lineClass);
  });

  it('Passar é o quadrado de papel, do mesmo tamanho do Atacar', () => {
    mount({ ...DRAFT, phase: 'ATTACK' });
    const pass = inBar().getByRole('button', { name: 'Passar' });
    expectTile(pass, 'carimbo-papel');
    expect(classes(pass)).not.toContain('carimbo-destino');
    expect(classes(pass)).not.toContain('carimbo-ouro');
  });

  it('o Cancelar, o Passar, o Atacar e o Encerrar turno são o mesmo quadrado', () => {
    mount();
    fireEvent.click(within(screen.getByRole('list', { name: 'Sua mão' })).getByRole('button', { name: /^Q, Bônus de defesa/ }));
    const cancel = inBar().getByRole('button', { name: 'Cancelar' });
    const attack = inBar().getByRole('button', { name: ATTACK_BUTTON });
    expectTile(cancel, 'carimbo-papel');
    expectTile(attack, 'carimbo-atacar');
    // O mesmo `carimbo-botao`: o CSS dá o mesmo lado a todos (`--botao`, 64 px no celular e 72 no PC).
    expect(classes(cancel).filter((c) => /^(w|h|size|min-w|min-h)-/.test(c))).toEqual(classes(attack).filter((c) => /^(w|h|size|min-w|min-h)-/.test(c)));
  });

  it('as jogadas da carta tocada são o quadrado de tinta só com a figura (decisoes.md 2026-11-30 (5) a (7))', () => {
    mount();
    fireEvent.click(within(screen.getByRole('list', { name: 'Sua mão' })).getByRole('button', { name: /^Q, Bônus de defesa/ }));
    const plays = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
    expect(plays.length).toBeGreaterThan(0);
    for (const play of plays) {
      expectTile(play, 'carimbo-tinta');
      expect(play.querySelector('[data-arte-jogada]')).not.toBeNull();
    }
  });

  it('no Equipar: o Confirmar é de ouro, e o Desfazer e o Recomeçar são o quadrado de papel só com o desenho', () => {
    mount(EQUIP);
    for (const name of ['Desfazer', 'Recomeçar']) {
      const tile = inEquip().getByRole('button', { name });
      // O quadrado dos botões de jogada (decisoes.md 2026-11-30 (5), item 2): o lado vem do `carimbo-botao` (`--botao`); o nome no leitor
      // de tela e na dica do mouse. Sem nada posto ele é o apagado que explica: o cartão toma o lugar do `title`.
      expectTile(tile, 'carimbo-papel', false);
      expect(classes(tile)).not.toContain('carimbo-botao-largo');
      expect(tile).toHaveAttribute('aria-disabled', 'true');
    }
    fireEvent.click(within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button')[0]!);
    const confirm = inEquip().getByRole('button', { name: 'Confirmar' });
    // O quadrado de ouro com o visto, do mesmo tamanho de todos (decisoes.md 2026-11-28 (5)).
    expectTile(confirm, 'carimbo-ouro');
    expect(classes(confirm)).not.toContain('carimbo-destino');
    const undo = inEquip().getByRole('button', { name: 'Desfazer' });
    expect(undo).not.toHaveAttribute('aria-disabled');
    expect(undo).toHaveAttribute('title', 'Desfazer');
  });

  it('na escolha da ordem: "Atacar primeiro" é de ouro e "Defender" é de papel', () => {
    mount({ ...DRAFT, phase: { kind: 'ORDER_CHOICE', player: 'p1' } });
    const order = within(screen.getByRole('region', { name: 'Escolha da ordem' }));
    expect(classes(order.getByRole('button', { name: /primeiro/ }))).toEqual(expect.arrayContaining(['carimbo', 'carimbo-ouro']));
    expect(classes(order.getByRole('button', { name: 'Defender' }))).toEqual(expect.arrayContaining(['carimbo', 'carimbo-papel']));
  });
});

describe('carimbos: os pingos do toque', () => {
  const drops = () => document.querySelectorAll('[data-pingo]');

  it('soltar o toque num carimbo ligado solta os pingos, na cor da face, fora do fluxo e escondidos do leitor de tela', () => {
    mount();
    const attack = inBar().getByRole('button', { name: ATTACK_BUTTON });
    fireEvent.pointerUp(attack);
    expect(drops().length).toBe(7);
    for (const drop of drops()) {
      expect(drop).toHaveAttribute('aria-hidden', 'true');
      expect(drop.className).toContain('carimbo-pingo');
      expect((drop as HTMLElement).style.position).toBe('');
    }
    // Moram no invólucro da barra, não no botão: a jogada pode tirar o botão da tela.
    expect(attack.querySelector('[data-pingo]')).toBeNull();
  });

  it('o toque dentro do botão (no título) também vale; fora de um carimbo, nada', () => {
    mount();
    fireEvent.pointerUp(screen.getByText('Atacar'));
    expect(drops().length).toBe(7);
    document.querySelectorAll('[data-pingo]').forEach((drop) => drop.remove());
    fireEvent.pointerUp(screen.getByRole('region', { name: 'Ações' }));
    expect(drops().length).toBe(0);
  });

  it('os pingos são da cor da face do carimbo (o Confirmar, de ouro), e o botão direito do mouse não carimba', () => {
    mount(EQUIP);
    fireEvent.click(within(inEquip().getByRole('list', { name: 'Destinos' })).getAllByRole('button')[0]!);
    const confirm = inEquip().getByRole('button', { name: 'Confirmar' });
    fireEvent.pointerUp(confirm, { button: 2 });
    expect(drops().length).toBe(0);
    fireEvent.pointerUp(confirm, { button: 0 });
    expect(drops().length).toBe(7);
    for (const drop of drops()) expect(drop).toHaveAttribute('data-face', 'ouro');
  });

  it('carimbo desligado não solta pingos', () => {
    mount(EQUIP);
    fireEvent.pointerUp(inEquip().getByRole('button', { name: 'Desfazer' }));
    expect(drops().length).toBe(0);
  });

  it('com movimento reduzido, nenhum pingo', () => {
    mount(DRAFT, { reduceMotion: true });
    fireEvent.pointerUp(inBar().getByRole('button', { name: ATTACK_BUTTON }));
    expect(drops().length).toBe(0);
  });
});

describe('a luz das jogadas especiais (pedido do autor, 2026-12-23)', () => {
  /** Sem a iniciativa: as duas Devastações (K, Ás e Selvagem), a Compra extra da trinca e a Ressurreição da quadra. */
  const SPECIALS: ViewSpec = {
    ...DRAFT,
    initiative: 'opponent',
    self: { ...DRAFT.self, hand: ['K', 'A', 'WILD', 'Q'], attackRow: [7, 7, 7], extraDraws: [{ row: 'ATK', value: 7 }], defenseRow: [3, 3, 3, 3], resurrections: [{ row: 'DEF', value: 3 }] },
  };
  const lit = (el: Element) => el.querySelectorAll('[data-luz-especial]').length === 1;
  const own = () => within(inBar().getByRole('group', { name: 'Outras jogadas' })).getAllByRole('button');

  it('gira em toda jogada especial que se pode usar, e em nenhum outro botão', () => {
    const m = mount(SPECIALS);
    expect(own().map((el) => el.getAttribute('data-especial'))).toEqual(['devastate-ATK', 'devastate-DEF', 'extra-draw', 'resurrect']);
    expect(own().every(lit)).toBe(true);
    expect(lit(inBar().getByRole('button', { name: ATTACK_BUTTON }))).toBe(false);
    // As jogadas da carta escolhida também: o Ás captura ou arma a armadilha.
    fireEvent.click(m.container.querySelector(`[data-card-id="${m.view.self.hand[1]!.id}"]`)!);
    const plays = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
    expect(plays.length).toBeGreaterThan(0);
    for (const play of plays) expect(lit(play)).toBe(!play.hasAttribute('data-barrado'));
  });

  // Pedido do autor, 2026-12-31: a luz do combo é da cor do efeito; as cores moram no `styles.css` (`.carimbo[data-luz-combo]`).
  const light = (el: Element) => el.getAttribute('data-luz-combo');

  it('nos combos, leva a cor do efeito; a Compra extra, a Ressurreição e as jogadas de uma carta ficam no ouro', () => {
    const m = mount({ ...SPECIALS, config: { resurrectSameTurn: true }, self: { ...SPECIALS.self, hand: ['K', 'A', 'A', 'WILD', 'Q'] } });
    expect(own().map((el) => [el.getAttribute('data-especial'), light(el)])).toEqual([
      ['devastate-ATK', 'devastacao'],
      ['devastate-DEF', 'devastacao'],
      ['extra-draw', null],
      ['resurrect', null],
    ]);
    fireEvent.click(m.container.querySelector(`[data-card-id="${m.view.self.hand[1]!.id}"]`)!);
    const plays = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
    expect(plays.map((el) => [el.getAttribute('title')!.split(' · ')[0], light(el)])).toEqual([
      ['Armadilha', null],
      ['Roubar para o seu Ataque', null],
      ['Roubar para a sua Defesa', null],
      [expect.stringMatching(/^Roubo S\+/), null],
      [expect.stringMatching(/^Fundir três Ases/), 'mausoleu'],
    ]);
  });

  it('o Reflect e o Anular têm cada um a sua cor', () => {
    const combo: ViewSpec['self'] = { ...DRAFT.self, hand: ['K', 'J', 'Q'] };
    mount({ ...DRAFT, phase: 'ATTACK', self: combo });
    expect(light(inBar().getByRole('button', { name: /^Lançar Reflect/ }))).toBe('reflect');
    cleanup();
    mount({ ...DRAFT, phase: 'REFLECT_PLAYED', self: combo, opponent: { ...DRAFT.opponent, reflect: true } });
    expect(light(inBar().getByRole('button', { name: /^Anular o Reflect/ }))).toBe('anular');
  });

  it('some na jogada barrada por regra', () => {
    mount({ ...SPECIALS, opponent: { ...SPECIALS.opponent, absoluteDefense: true } });
    const barred = own().filter((el) => el.hasAttribute('data-barrado'));
    expect(barred.length).toBeGreaterThan(0);
    expect(barred.some(lit)).toBe(false);
    expect(barred.map(light)).toEqual(barred.map(() => null));
  });

  it('some com movimento reduzido', () => {
    const m = mount(SPECIALS, { reduceMotion: true });
    expect(m.container.querySelector('[data-luz-especial]')).toBeNull();
  });
});
