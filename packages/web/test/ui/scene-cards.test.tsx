// A mesa entrega às cenas raras as cartas que fizeram a jogada (spec 2026-12-23-cinco-melhorias §4). Quais são é do modelo
// (`test/model/scene-cast.test.ts`), e como se vestem, da `table-looks.test.tsx`: aqui é só a ligação, com a cena desenhada de verdade.
import type { GameEvent } from '@coringa/engine';
import { afterEach, expect, it } from 'vitest';
import { RARE_SCENE_MS } from '../../src/model/timeline.ts';
import { scenarioAt, type ViewSpec } from '../fixtures.ts';
import { advance, cleanup, emit, MINE, mount } from './anim-harness.tsx';

afterEach(cleanup);

const armed: ViewSpec = { ...MINE, self: { ...MINE.self, reflect: true } };
const attack: ViewSpec = { ...MINE, self: { ...MINE.self, attackBuffs: ['J', 'J', 'J', 'J'] } };
const defense: ViewSpec = { ...MINE, self: { ...MINE.self, defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } };

it.each<[string, ViewSpec, () => GameEvent, number, RegExp]>([
  ['o Reflect jogado', armed, () => ({ type: 'ReflectPlayed', player: 'p1', reflect: scenarioAt(armed).view.self.reflect!, against: 'ATTACK' }), 3, /^[KJQ] de /],
  ['o Ataque Absoluto', attack, () => ({ type: 'AbsoluteAttack', player: 'p1' }), 4, /^J de /],
  ['a Defesa Absoluta', defense, () => ({ type: 'AbsoluteDefenseStarted', player: 'p1' }), 4, /^Q de /],
])('%s mostra as cartas jogadas, e não as letras', (_, table, event, count, name) => {
  const m = mount(MINE);
  emit(m, table, [event()]);
  const seen = new Set<string>();
  for (let ms = 0; ms < RARE_SCENE_MS.ABSOLUTE_DEFENSE && seen.size < count; ms += 100) {
    for (const card of m.container.querySelectorAll('[data-carta-cena] [role="img"]')) seen.add(card.getAttribute('aria-label')!);
    advance(100);
  }
  expect([...seen]).toHaveLength(count);
  expect([...seen].every((label) => name.test(label))).toBe(true);
});
