// A inspeção de carta (spec 2026-12-10, parte 4): dado o id da carta tocada, achar a carta, o dono da aparência e o papel do Selvagem
// na zona em que ela está, com a mesma regra da mesa.
import type { NumCard, PlayerView, SpecialCard, WildCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { findInspectable } from '../../src/model/inspect.ts';
import { scenarioAt } from '../fixtures.ts';

const num = (id: string, value: NumCard['value'] = 7): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' });
const jack = (id: string): SpecialCard => ({ id, kind: 'J', suit: 'paus' });
const wild = (id: string): WildCard => ({ id, kind: 'WILD' });

/** Uma `view` de cenário com as zonas trocadas por cartas feitas aqui. */
function viewWith(build: (view: PlayerView) => void): PlayerView {
  const view = structuredClone(scenarioAt().view);
  build(view);
  return view;
}

describe('findInspectable', () => {
  it('a carta da mão é sua e leva o papel escrito da mão', () => {
    const view = viewWith((v) => {
      v.self.hand = [jack('mao-j')];
    });
    expect(findInspectable(view, 'mao-j')).toEqual({ card: jack('mao-j'), owner: view.me, inHand: true });
  });

  it('a numérica do Ataque do oponente é dele', () => {
    const view = viewWith((v) => {
      v.opponent.attackRow = [num('dele-7')];
    });
    expect(findInspectable(view, 'dele-7')).toEqual({ card: num('dele-7'), owner: view.opponent.id, inHand: false });
  });

  it('o Selvagem nos Bônus de Ataque é J; nos de Defesa, Q', () => {
    const view = viewWith((v) => {
      v.opponent.attackBuffs = [wild('w-atk')];
      v.self.defenseBuffs = [wild('w-def')];
    });
    expect(findInspectable(view, 'w-atk')).toEqual({ card: wild('w-atk'), owner: view.opponent.id, as: 'J', inHand: false });
    expect(findInspectable(view, 'w-def')).toEqual({ card: wild('w-def'), owner: view.me, as: 'Q', inHand: false });
  });

  it('o Selvagem no Reflect: na 2ª carta é J, na 3ª é Q', () => {
    const view = viewWith((v) => {
      v.self.reflect = { k: { id: 'r-k', kind: 'K', suit: 'ouros' }, j: wild('r-j'), q: wild('r-q') };
    });
    expect(findInspectable(view, 'r-k')).toEqual({ card: { id: 'r-k', kind: 'K', suit: 'ouros' }, owner: view.me, inHand: false });
    expect(findInspectable(view, 'r-j')?.as).toBe('J');
    expect(findInspectable(view, 'r-q')?.as).toBe('Q');
  });

  it('um J de verdade nos Bônus não ganha papel', () => {
    const view = viewWith((v) => {
      v.self.attackBuffs = [jack('j-real')];
    });
    expect(findInspectable(view, 'j-real')).not.toHaveProperty('as');
  });

  it('o cemitério e as pendentes do Equipar não têm dono (a aparência do lugar)', () => {
    const view = viewWith((v) => {
      v.graveyard = [num('cova-3', 3)];
      v.self.pending = [num('pend-9', 9)];
    });
    expect(findInspectable(view, 'cova-3')).toEqual({ card: num('cova-3', 3), owner: null, inHand: false });
    expect(findInspectable(view, 'pend-9')).toEqual({ card: num('pend-9', 9), owner: null, inHand: false });
  });

  it('a Guarda e a Defesa também são achadas', () => {
    const view = viewWith((v) => {
      v.opponent.guard = [{ id: 'g-k', kind: 'K', suit: 'espadas' }];
      v.self.defenseRow = [num('def-5', 5)];
    });
    expect(findInspectable(view, 'g-k')?.owner).toBe(view.opponent.id);
    expect(findInspectable(view, 'def-5')?.owner).toBe(view.me);
  });

  it('um id que não está na view (as cópias das cenas) não acha nada', () => {
    expect(findInspectable(scenarioAt().view, 'nao-existe')).toBeNull();
  });
});
