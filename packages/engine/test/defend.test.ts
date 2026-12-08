// Regras 16 (autor, 2026-12-08; spec 2026-12-08-reflect-quebra-q-e-defender-design.md): na escolha da ordem, "Atacar em segundo" vira
// Defender. Quem defende tem a DEF base dobrada antes dos Q na conta do ataque, mas não tem turno nem reação na rodada.
import { describe, expect, it } from 'vitest';
import { defenseHealOf, defensePower } from '../src/combat.ts';
import { legalActions } from '../src/legal-actions.ts';
import { stealAmount } from '../src/preview.ts';
import type { Action, GameEvent, GameState } from '../src/types.ts';
import { viewFor } from '../src/view.ts';
import { P1, P2, act, actErr, handId, player, setup, type PlayerSetup } from './helpers.ts';

const ON = { defendChoice: true };
const DEFEND: Action = { type: 'DEFEND' };

/** P1 tem a iniciativa e escolhe a ordem da rodada de Ataque. */
function choosing(p1: PlayerSetup = {}, p2: PlayerSetup = {}, config: object = ON): GameState {
  return setup({ config, p1, p2, phase: { kind: 'ORDER_CHOICE', player: P1 }, initiative: P1, roundKind: 'ATTACK' });
}

/** P1 escolhe Defender: a rodada é só o turno de P2. */
const defending = (p1: PlayerSetup = {}, p2: PlayerSetup = {}): GameState => act(choosing(p1, p2), P1, DEFEND).state;

const types = (events: GameEvent[]) => events.map((e) => e.type);

/** DEF base 30 com 2 Q: 30 × 2 × 3 = 180 (o exemplo do autor). */
const WALL: PlayerSetup = { defense: [10, 10, 10], defenseBuffs: ['Q', 'Q'] };

describe('Defender (regras 16)', () => {
  it('na escolha da ordem, as jogadas são atacar primeiro e Defender', () => {
    expect(legalActions(viewFor(choosing(), P1))).toEqual([{ type: 'CHOOSE_ORDER', first: true }, DEFEND]);
  });

  it('sem a chave, a escolha de hoje: atacar primeiro ou em segundo', () => {
    expect(legalActions(viewFor(choosing({}, {}, { defendChoice: false }), P1))).toEqual([
      { type: 'CHOOSE_ORDER', first: true },
      { type: 'CHOOSE_ORDER', first: false },
    ]);
  });

  it('recusas: sem a chave, de quem não tem a iniciativa, e o atacar em segundo com a chave', () => {
    expect(actErr(choosing({}, {}, { defendChoice: false }), P1, DEFEND)).toBe('INVALID_ACTION');
    expect(actErr(choosing(), P2, DEFEND)).toBe('NOT_YOUR_TURN');
    expect(actErr(choosing(), P1, { type: 'CHOOSE_ORDER', first: false })).toBe('INVALID_ACTION');
  });

  it('Defender começa o turno do oponente e marca quem defende', () => {
    const r = act(choosing(), P1, DEFEND);
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
    expect(r.state.turnOrder).toEqual([P2, P1]);
    expect(player(r.state, P1).defending).toBe(true);
    expect(r.events).toContainEqual({ type: 'OrderChosen', player: P1, first: false, defend: true, turnOrder: [P2, P1] });
    expect(viewFor(r.state, P2).opponent.defending).toBe(true);
  });

  it('a DEF base dobra antes dos Q: 30 com 2 Q dá 180', () => {
    const s = defending(WALL, { attack: [10, 10, 10, 9, 9, 9, 8], attackBuffs: ['J', 'J', 'J'] });
    expect(defensePower(player(s, P1))).toBe(180);
    const r = act(s, P2, { type: 'DECLARE_ATTACK' });
    expect(r.events).toContainEqual({ type: 'DamageDealt', attacker: P2, defender: P1, attack: 260, defense: 180, damage: 80 });
  });

  it('o ataque contra quem defende não abre janela, e a rodada acaba sem o turno dele', () => {
    const r = act(defending(WALL, { attack: [10, 10, 10, 9, 9, 9, 8], attackBuffs: ['J', 'J', 'J'] }), P2, { type: 'DECLARE_ATTACK' });
    expect(types(r.events)).not.toContain('ReactionWindowOpened');
    expect(types(r.events)).not.toContain('ReactionWindowClosed');
    expect(types(r.events)).toContain('InitiativeDecided');
    expect(r.events).toContainEqual({ type: 'RoundStarted', round: 4, kind: 'EQUIP' });
    expect(r.events.some((e) => e.type === 'TurnStarted' && e.player === P1)).toBe(false);
  });

  it('a iniciativa: vai ao oponente se ele causou dano; fica com quem defendeu se não', () => {
    const hurt = act(defending(WALL, { attack: [10, 10, 10, 9, 9, 9, 8], attackBuffs: ['J', 'J', 'J'] }), P2, { type: 'DECLARE_ATTACK' });
    expect(hurt.state.initiative).toBe(P2);
    const held = act(defending(WALL, { attack: [5] }), P2, { type: 'DECLARE_ATTACK' });
    expect(held.state.initiative).toBe(P1);
  });

  it('o K do oponente não abre janela para quem defende', () => {
    const s = defending({}, { hand: ['K'], attack: [5] });
    const r = act(s, P2, { type: 'PLAY_K', cardIds: [handId(s, P2, 'K')] });
    expect(types(r.events)).not.toContain('ReactionWindowOpened');
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
  });

  it('a Exódia do oponente acontece sem janela', () => {
    const s = defending({}, { hand: ['K'], guard: 3, attack: [5] });
    const r = act(s, P2, { type: 'PLAY_K', cardIds: [handId(s, P2, 'K')] });
    expect(r.state.phase).toMatchObject({ kind: 'GAME_OVER', result: { winner: P2, reason: 'EXODIA' } });
  });

  it('a Devastação do oponente acontece sem janela', () => {
    const s = defending(WALL, { hand: ['K', 'A', 'Q'], attack: [5] });
    const r = act(s, P2, {
      type: 'DEVASTATE',
      kId: handId(s, P2, 'K'),
      aId: handId(s, P2, 'A'),
      xId: handId(s, P2, 'Q'),
      row: 'DEF',
    });
    expect(types(r.events)).not.toContain('ReactionWindowOpened');
    expect(r.events.some((e) => e.type === 'RowDevastated' && e.player === P1)).toBe(true);
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
  });

  it('o K que o oponente coleta pela fusão entra sem janela e devolve o turno dele uma vez só', () => {
    const s = setup({
      config: { ...ON, resurrectSameTurn: true },
      p2: { hand: ['A', 'A', 'A'], attack: [5] },
      graveyard: ['K'],
      phase: { kind: 'ORDER_CHOICE', player: P1 },
      initiative: P1,
    });
    const fused = act(act(s, P1, DEFEND).state, P2, {
      type: 'FUSE_ACES',
      aceIds: player(s, P2).hand.map((c) => c.id) as [string, string, string],
    }).state;
    const k = fused.graveyard.find((card) => card.kind === 'K')!;
    const r = act(fused, P2, { type: 'RESURRECT_PLUS', special: { cardId: k.id } });
    expect(types(r.events)).not.toContain('ReactionWindowOpened');
    expect(player(r.state, P2).guard.map((c) => c.id)).toEqual([k.id]);
    expect(r.state.phase).toEqual({ kind: 'ATTACK_MAIN', player: P2 });
  });

  it('o oponente com o Ataque vazio encerra e a rodada acaba', () => {
    const r = act(defending(WALL, {}), P2, { type: 'END_TURN' });
    expect(types(r.events)).toContain('InitiativeDecided');
    expect(r.state.roundKind).toBe('EQUIP');
  });

  it('quem defende no escudo da Defesa Absoluta segue imune, e o escudo acaba depois do ataque', () => {
    const r = act(
      defending({ defense: [5], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true }, { attack: [10, 10], attackBuffs: ['J', 'J'] }),
      P2,
      { type: 'DECLARE_ATTACK' },
    );
    expect(player(r.state, P1).hp).toBe(100);
    expect(r.events).toContainEqual({ type: 'AbsoluteDefenseEnded', player: P1 });
  });

  it('a marca acaba com a rodada', () => {
    const r = act(defending(WALL, { attack: [5] }), P2, { type: 'DECLARE_ATTACK' });
    expect('defending' in player(r.state, P1)).toBe(false);
    expect('defending' in player(r.state, P2)).toBe(false);
  });

  it('a Ressurreição pendente de quem defende expira com a rodada', () => {
    const s = choosing(WALL, { attack: [5] }, { ...ON, resurrectSameTurn: true });
    player(s, P1).resurrections = [{ row: 'DEF', value: 10, formedAtRound: s.round }];
    const r = act(act(s, P1, DEFEND).state, P2, { type: 'DECLARE_ATTACK' });
    expect(player(r.state, P1).resurrections).toEqual([]);
  });

  it('a cura passiva e o Roubo da Defesa não dobram', () => {
    const s = defending(WALL);
    const p1 = player(s, P1);
    const card = p1.defenseRow[0];
    expect(defenseHealOf(card, p1)).toBe(30);
    expect(stealAmount(card, 'DEF', p1, s.config)).toBe(30);
  });

  it('o tempo esgotado na escolha ataca primeiro', () => {
    const r = act(choosing(), 'system', { type: 'TIMEOUT' });
    expect(r.events).toContainEqual({ type: 'OrderChosen', player: P1, first: true, turnOrder: [P1, P2] });
  });
});
