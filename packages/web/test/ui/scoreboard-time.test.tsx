// O placar no tempo do golpe, na mesa de verdade (spec 2026-12-23-cinco-melhorias §3): a placa do meio e os totais contam a história do golpe
// até ele acabar, e o leitor de tela já lê o estado de agora. A regra de quando é do modelo (`model/scoreboard.test.ts`).
import type { GameEvent, NumCard } from '@coringa/engine';
import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ROW_EXIT } from '../../src/model/table-motion.ts';
import { advance, cleanup, emit, HIT_MS, mount, stage, THEIRS } from './anim-harness.tsx';
import type { ViewSpec } from '../fixtures.ts';

afterEach(cleanup);

const num = (id: string, value: number): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' }) as NumCard;
/** Duda ataca com 9 e 6, dobrados por um J: 30. A sua Defesa é 3 + 6 = 9. */
const BEFORE: ViewSpec = {
  ...THEIRS,
  self: { ...THEIRS.self, hp: 187, defenseRow: [3, 6], defenseBuffs: [], damageThisRound: 12 },
  opponent: { ...THEIRS.opponent, attackRow: [9, 6], attackBuffs: ['J'], damageThisRound: 4 },
};
/** O golpe fecha a rodada 7: o `state` já traz a 8, no Equipar, sem as cartas gastas. */
const NEXT: ViewSpec = {
  ...BEFORE,
  round: 8,
  phase: { kind: 'EQUIP' },
  self: { ...BEFORE.self, hp: 166, defenseRow: [6], damageThisRound: 0, equipSubmitted: true },
  opponent: { ...BEFORE.opponent, attackRow: [6], damageThisRound: 0 },
  lastInitiative: { holder: 'opponent', changed: false, self: 12, opponent: 25 },
};
const HIT: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 30, defense: 9, damage: 21 };
const LAST_BLOW: GameEvent[] = [
  HIT,
  { type: 'CardsRemovedFromRow', player: 'p2', row: 'ATK', cards: [num('x-p2-ATK-0', 9)] },
  { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [num('x-p1-DEF-0', 3)] },
  { type: 'InitiativeDecided', player: 'p2', changed: false, damage: { p1: 12, p2: 25 }, streak: 1 },
  { type: 'RoundStarted', round: 8, kind: 'EQUIP' },
];

const hud = () => screen.getByRole('region', { name: 'Placar' });
const seen = (el: Element) => [...el.childNodes].filter((node) => !(node instanceof Element && node.classList.contains('sr-only'))).map((node) => node.textContent).join('');
/** A placa como a tela a mostra: rodada, fase e dano da rodada. */
const plate = () => [seen(hud().querySelector('[data-rodada-grande]')!), seen(hud().querySelector('[data-fase-curta]')!), hud().querySelector('[data-placar-iniciativa]')?.textContent ?? null];
const total = (name: string) => screen.getByRole('group', { name }).querySelector('[data-total]')!.textContent;
const account = () => [total('Fileira de ataque de Duda'), total('Sua fileira de defesa')];

describe('o placar enquanto o golpe toca', () => {
  it('a rodada, a fase e o dano são os do golpe; o dano entra quando ele acaba, e a rodada nova, com a faixa dela', () => {
    const m = mount(BEFORE);
    expect(plate()).toEqual(['7', 'Ataque', '12 × 4']);
    emit(m, NEXT, LAST_BLOW);
    expect(plate()).toEqual(['7', 'Ataque', '12 × 4']);
    // O leitor de tela já lê a rodada de agora.
    expect(within(hud()).getByRole('heading', { name: /^Rodada 8$/ })).toBeInTheDocument();
    advance(HIT_MS - 1);
    expect(plate()).toEqual(['7', 'Ataque', '12 × 4']);
    advance(1);
    expect(plate()).toEqual(['7', 'Ataque', '12 × 25']);
    advance(ROW_EXIT.beatMs);
    expect(plate()).toEqual(['7', 'Ataque', '12 × 25']);
    advance(6_000);
    expect(plate()).toEqual(['8', 'Equipar', null]);
  });

  it('o Ataque e a Defesa param na conta do golpe, e descem quando as cartas gastas saem', () => {
    const m = mount(BEFORE);
    expect(account()).toEqual(['30', '9']);
    emit(m, NEXT, LAST_BLOW);
    advance(HIT_MS - 1);
    expect(account()).toEqual(['30', '9']);
    advance(1);
    advance(ROW_EXIT.beatMs / 2);
    expect(Number(account()[0])).toBeLessThan(30);
    expect(Number(account()[0])).toBeGreaterThan(12);
    advance(ROW_EXIT.beatMs);
    expect(account()).toEqual(['12', '6']);
  });

  it('o golpe chega com a mesa ainda tocando a jogada de antes: o Ataque é o que ele usou, com o J recém-jogado', () => {
    const m = mount({ ...BEFORE, opponent: { ...BEFORE.opponent, attackBuffs: [] } });
    expect(account()[0]).toBe('15');
    const j = { id: 'x-p2-J-novo', kind: 'J', suit: 'copas' } as const;
    emit(m, { ...BEFORE, opponent: { ...BEFORE.opponent, attackBuffs: [j] } }, [{ type: 'BuffPlayed', player: 'p2', card: j, as: 'J' }]);
    emit(m, { ...NEXT, opponent: { ...NEXT.opponent, attackBuffs: [j] } }, LAST_BLOW);
    expect(account()).toEqual(['30', '9']);
  });

  it('um passo novo no meio da descida: o total assenta onde ela ia, sem voltar ao de antes', () => {
    const m = mount(BEFORE);
    emit(m, NEXT, LAST_BLOW);
    advance(HIT_MS);
    advance(ROW_EXIT.beatMs / 2);
    // Um Roubo seu tira o 6 que sobrou no Ataque dela: a contagem nova parte dos 12, na batida dele.
    emit(m, { ...NEXT, opponent: { ...NEXT.opponent, attackRow: [] } }, [
      { type: 'TurnStarted', player: 'p2' },
      { type: 'StealDamage', player: 'p1', victim: 'p2', value: 6, damage: 6, blocked: false },
    ]);
    expect(account()[0]).toBe('12');
  });

  it('o pulo e a reconexão mostram o estado na hora', () => {
    const m = mount(BEFORE);
    emit(m, NEXT, LAST_BLOW);
    act(() => stage(m.container).click());
    expect(plate()).toEqual(['8', 'Equipar', null]);
    expect(account()).toEqual(['12', '6']);
    m.unmount();
    const back = mount(BEFORE);
    emit(back, NEXT, LAST_BLOW, { catchUp: true });
    expect(plate()).toEqual(['8', 'Equipar', null]);
    expect(account()).toEqual(['12', '6']);
  });

  it('com movimento reduzido, a conta também fica até o golpe acabar, e o novo entra de uma vez', () => {
    const m = mount(BEFORE, { prefs: { reduceMotion: true } });
    emit(m, NEXT, LAST_BLOW);
    advance(HIT_MS - 1);
    expect([plate()[0], ...account()]).toEqual(['7', '30', '9']);
    advance(1);
    expect(account()).toEqual(['12', '6']);
  });
});
