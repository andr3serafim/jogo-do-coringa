// Os cinco efeitos na mesa (spec 2026-12-31-efeitos-rpg): as marcas com o que falta, a fileira presa no gelo, a carta que a Morte baixa, os botões
// de cada carta e o que o Silêncio tranca.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EFFECT_RULES, type Card as EngineCard, type PlayerEffects } from '@coringa/engine';
import { DECK_IDS, DEFAULT_LOOK, isCordelDeck } from '@coringa/protocol';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Session } from '../../src/model/session.ts';
import { DEFAULT_PREFS, type Prefs } from '../../src/model/storage.ts';
import { LooksProvider } from '../../src/ui/cards/LooksProvider.tsx';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { TableCard } from '../../src/ui/table/TableCard.tsx';
import { FakeConnection, scenarioAt, stateMessage, type SideSpec, type ViewSpec } from '../fixtures.ts';
import { roomMessage, seriousViolations, tileLabel } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });
const ALL: PlayerEffects = { poison: 3, death: 4, silence: 2, freeze: { ATK: 2, DEF: 1 } };

const sessions: Session[] = [];
afterEach(() => {
  for (const session of sessions.splice(0)) session.dispose();
});

function mount(self: SideSpec = {}, opponent: SideSpec = {}, spec: ViewSpec = {}, prefs: Partial<Prefs> = {}) {
  const { view } = scenarioAt({
    config: { effects: EFFECT_RULES },
    round: 7,
    ...spec,
    self: { hp: 187, attackRow: [8, 4], defenseRow: [3, 6], ...self },
    opponent: { hp: 214, hand: ['A', 'K'], attackRow: [6, 9], defenseRow: [5, 7], ...opponent },
  });
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined }, { ...DEFAULT_PREFS, ...prefs });
  sessions.push(session);
  return { view, ...render(<PlayTable session={session} />) };
}

const bar = () => screen.getByRole('region', { name: 'Ações' });
const plays = () => [...bar().querySelectorAll('[data-step="plays"] button')].map(tileLabel);

describe('as marcas dos efeitos', () => {
  it('uma marca por efeito e uma por fileira congelada, com o que falta no selo e no nome', () => {
    const { container } = mount({ effects: ALL });
    const marks = [...container.querySelectorAll<HTMLElement>('[data-efeito]')];
    expect(marks.map((li) => li.dataset.placaEstado)).toEqual(['veneno', 'morte', 'silencio', 'gelo-atk', 'gelo-def']);
    for (const name of [/^Veneno 3: Você perde 50/, /^Morte 4: /, /^Silêncio 2: /, /^Ataque congelado 2: /, /^Defesa congelada 1: /]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('no campo dele, a linha fala dele', () => {
    mount({}, { effects: { poison: 1 } });
    expect(screen.getByRole('button', { name: /^Veneno 1: Ele perde 50 .* Falta 1 rodada/ })).toBeInTheDocument();
  });

  it('sem efeito ativo, nenhuma marca nem gelo', () => {
    const { container } = mount();
    expect(container.querySelector('[data-efeito], [data-gelo-fileira], [data-caiu]')).toBeNull();
  });

  it('com movimento reduzido, as marcas ficam paradas', () => {
    const { container } = mount({ effects: ALL }, {}, {}, { reduceMotion: true });
    expect(container.querySelectorAll('[data-efeito]')).toHaveLength(5);
    expect(container.querySelector('[data-anima-efeito]')).toBeNull();
  });

  it('o Ataque Absoluto armado em silêncio espera, apagado', () => {
    mount({ attackBuffs: ['J', 'J', 'J', 'J'], effects: { silence: 1 } });
    const mark = screen.getByRole('button', { name: /^Ataque Absoluto à espera do Silêncio/ });
    expect(mark.querySelector('svg')!.getAttribute('class')).toContain('grayscale');
  });

  it('o axe não acusa nada com tudo ativo dos dois lados', async () => {
    const { container } = mount({ effects: ALL, fallen: 2 }, { effects: ALL, fallen: 5 });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('as animações sem fim são só as três respirações das marcas, e as da mesa seguem a preferência de movimento', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/table/effects.css'), 'utf8');
    expect([...css.matchAll(/animation:\s*([\w-]+)[^;]*\binfinite\b/g)].map((match) => match[1]).sort()).toEqual(['marca-cala', 'marca-gela', 'marca-respira']);
    expect(css.match(/\binfinite\b/g)).toHaveLength(3);
  });
});

describe('a fileira congelada', () => {
  it('o gelo cobre só a fileira presa', () => {
    const { container } = mount({ effects: { freeze: { DEF: 3 } } });
    const ice = container.querySelectorAll('[data-gelo-fileira]');
    expect(ice).toHaveLength(1);
    expect(ice[0]!.closest('ul')!.querySelectorAll('[data-card-id*="DEF"]')).toHaveLength(2);
    expect(ice[0]).not.toHaveAttribute('data-cheia');
  });

  it('com a fileira cheia, os cristais encolhem para não cobrir o número da última carta', () => {
    const { container } = mount({ attackRow: [2, 3, 4, 5, 6, 7, 8], effects: { freeze: { ATK: 1 } } });
    expect(container.querySelector('[data-gelo-fileira]')).toHaveAttribute('data-cheia');
  });
});

describe('a carta que a Morte baixa', () => {
  const card = (value: number, printed: number) => ({ id: 'n', kind: 'NUM', value, printed, suit: 'paus' }) as EngineCard;

  it('mostra o valor de agora, o quanto caiu e as rachaduras em três graus', () => {
    for (const [value, printed, grade] of [[6, 7, '1'], [5, 7, '1'], [4, 7, '2'], [2, 7, '3'], [0, 3, '3'], [1, 2, '1']] as const) {
      const { container, unmount } = render(<TableCard card={card(value, printed)} size="field" />);
      expect(screen.getByRole('img', { name: `${printed} de paus, vale ${value}` })).toBeInTheDocument();
      expect(container.querySelector('.carta-morte')).toHaveAttribute('data-grau', grade);
      expect(container.querySelector('[data-caiu]')).toHaveTextContent(`−${printed - value}`);
      expect(container.querySelector('[data-caiu]')!.hasAttribute('data-zero')).toBe(value === 0);
      unmount();
    }
  });

  it.each([...DECK_IDS])('no deck %s, a carta com 1 e com 0 guarda a arte da impressa', (deck) => {
    const packs = { [deck]: { '07': '/arte/07.webp' } };
    for (const value of [1, 0]) {
      const { container, unmount } = render(
        <LooksProvider look={{ ...DEFAULT_LOOK, deck }} packs={packs}>
          <TableCard card={card(value, 7)} size="field" />
        </LooksProvider>,
      );
      expect(container.textContent).toContain(String(value));
      const img = container.querySelector('img');
      if (!isCordelDeck(deck)) expect(img).toHaveAttribute('src', '/arte/07.webp');
      unmount();
    }
  });
});

describe('os botões', () => {
  it('cada carta abre os efeitos dela, e o Selvagem um botão por efeito, sem repetir', () => {
    const { container } = mount({ hand: ['A', 'K', 'J', 'Q', 'WILD'], effects: { poison: 1 } });
    const pick = (kind: string) => fireEvent.click(container.querySelector(`[data-mao] [data-card-id*="-${kind}-"]`)!);
    pick('A');
    expect(plays()).toEqual(expect.arrayContaining(['Veneno', 'Congelar o seu Ataque', 'Congelar a sua Defesa', 'Purificação']));
    expect(new Set(plays()).size).toBe(plays().length);
    pick('WILD');
    const casts = ['Veneno', 'Morte', 'Silêncio', 'Congelar o seu Ataque', 'Congelar a sua Defesa', 'Purificação'];
    expect(plays().filter((name) => casts.some((cast) => name?.includes(cast)))).toHaveLength(6);
  });

  it('em silêncio, os efeitos ficam apagados com o motivo, e a Purificação acesa', () => {
    const { container } = mount({ hand: ['A', 'K', 'J'], effects: { silence: 2 } });
    fireEvent.click(container.querySelector('[data-mao] [data-card-id*="-A-"]')!);
    const button = (name: string) => within(bar()).getAllByRole('button').find((el) => tileLabel(el) === name)!;
    expect(button('Purificação')).not.toHaveAttribute('aria-disabled', 'true');
    expect(button('Veneno')).toHaveAttribute('aria-disabled', 'true');
    expect(bar()).toHaveTextContent('Em silêncio: sem combos.');
  });

  it('em silêncio, a Devastação diz que é o Silêncio, e não o escudo dele', () => {
    mount({ hand: ['A', 'K', 'J', 'Q'], effects: { silence: 2 } });
    expect(bar()).toHaveTextContent('Em silêncio: sem combos.');
    expect(bar()).not.toHaveTextContent('escudo');
  });
});
