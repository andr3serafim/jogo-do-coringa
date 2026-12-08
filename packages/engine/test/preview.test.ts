import { describe, expect, it } from 'vitest';
import { previewAttack, previewBetween, stealPreview, type AttackOutcome, type AttackPreview } from '../src/preview.ts';
import { viewFor } from '../src/view.ts';
import type { Action, GameEvent } from '../src/types.ts';
import { P1, setup } from './helpers.ts';
import { playout } from './playout.ts';

const preview = (spec: Parameters<typeof setup>[0]): AttackPreview => previewAttack(viewFor(setup(spec), P1), 'self');

describe('previewAttack: exemplos da spec 1 §1.13', () => {
  it('exemplo 1: dano direto', () => {
    const p = preview({ p1: { attack: [3, 7, 9], attackBuffs: ['J'] }, p2: { defense: [5, 8] } });
    expect(p).toMatchObject({ outcome: 'DAMAGE', attack: 38, defense: 13, net: 25, damage: 25, reflected: 0, absolute: false });
    expect(p.breaks).toEqual({ defenderGuard: 0, attackerGuard: 0 });
  });

  it('exemplo 2: o K absorve o golpe', () => {
    const p = preview({ p1: { attack: [10, 10, 10] }, p2: { defense: [10, 10], guard: 2 } });
    expect(p.outcome).toBe('GUARD_ABSORBS');
    expect(p.damage).toBe(0);
    expect(p.net).toBeGreaterThan(0);
    expect(p.breaks.defenderGuard).toBe(1);
  });

  it('exemplo 3: Reflect devolve ATK − DEF base e quebra os K do atacante (regra 7)', () => {
    const p = preview({
      config: { reflectBreaksDefenseBuffs: false },
      p1: { attack: [6, 8, 9], attackBuffs: ['J'], defense: [4, 10], defenseBuffs: ['Q'], guard: 2 },
      p2: { reflect: true },
    });
    expect(p).toMatchObject({ outcome: 'REFLECTED', attack: 46, defense: 14, reflected: 32, damage: 0 });
    expect(p.breaks).toEqual({ attackerGuard: 2, defenderGuard: 0 });
  });

  it('exemplo 5: Ataque Absoluto fura a Defesa Absoluta e quebra os K', () => {
    const p = preview({
      p1: { attack: [5, 6, 7], attackBuffs: ['J', 'J', 'J', 'J'] },
      p2: { defense: [8, 9], defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true, guard: 1 },
    });
    expect(p).toMatchObject({ outcome: 'DAMAGE', attack: 90, defense: 85, damage: 5, absolute: true });
    expect(p.breaks.defenderGuard).toBe(1);
  });

  it('exemplo 6: só os J entram no multiplicador', () => {
    expect(preview({ p1: { attack: [4, 6], attackBuffs: ['J'] } }).attack).toBe(20);
  });
});

describe('previewAttack: outros desfechos', () => {
  it('Defesa Absoluta sem Ataque Absoluto não leva dano', () => {
    const p = preview({ p1: { attack: [10, 10] }, p2: { defense: [2], absoluteDefense: true, guard: 1 } });
    expect(p.outcome).toBe('ABSOLUTE_DEFENSE');
    expect(p.damage).toBe(0);
    expect(p.breaks.defenderGuard).toBe(0);
  });

  it('ataque vazio: NO_ATTACK com tudo zerado', () => {
    const p = preview({ p2: { defense: [5], guard: 1 } });
    expect(p).toEqual({
      outcome: 'NO_ATTACK',
      attack: 0,
      defense: 0,
      net: 0,
      damage: 0,
      reflected: 0,
      absolute: false,
      breaks: { defenderGuard: 0, attackerGuard: 0 },
    });
  });

  it('atacante sob Defesa Absoluta contra Reflect: o Reflect é anulado; nada quebra e nada volta (F2, [I])', () => {
    const p = preview({
      p1: { attack: [9, 9], defense: [4], defenseBuffs: ['Q', 'Q'], guard: 3, absoluteDefense: true },
      p2: { reflect: true },
    });
    expect(p.outcome).toBe('REFLECTED');
    expect(p.reflected).toBe(0);
    expect(p.damage).toBe(0);
    expect(p.breaks).toEqual({ attackerGuard: 0, defenderGuard: 0 });
  });

  it('ataque que não vence a defesa causa dano 0 e não gasta K', () => {
    const p = preview({ p1: { attack: [2] }, p2: { defense: [9], guard: 1 } });
    expect(p).toMatchObject({ outcome: 'DAMAGE', net: 0, damage: 0 });
    expect(p.breaks.defenderGuard).toBe(0);
  });

  it('Defesa Absoluta do defensor contra Ataque Absoluto: DAMAGE com a conta cheia', () => {
    const p = preview({
      p1: { attack: [5, 5], attackBuffs: ['J', 'J', 'J', 'J'] },
      p2: { defense: [2], absoluteDefense: true },
    });
    expect(p).toMatchObject({ outcome: 'DAMAGE', absolute: true, attack: 50, defense: 2, damage: 48 });
  });

  it("previewAttack(view, 'opponent') é a ameaça do oponente sobre a sua Defesa", () => {
    const s = setup({
      p1: { defense: [7, 8], defenseBuffs: ['Q'], guard: 1 },
      p2: { attack: [9, 9], attackBuffs: ['J'] },
    });
    const view = viewFor(s, P1);
    const threat = previewAttack(view, 'opponent');
    const direct = previewBetween(view.opponent, view.self, view.config);
    expect(threat).toEqual(direct);
    expect(threat.attack).toBe(18 * 2);
    expect(threat.defense).toBe(30);
    expect(threat.outcome).toBe('GUARD_ABSORBS');
  });
});

describe('preview bate com a resolução', () => {
  it('em 40 partidas, a prévia de cada ataque bate com os eventos reais', () => {
    const counts: Record<AttackOutcome, number> = { NO_ATTACK: 0, DAMAGE: 0, GUARD_ABSORBS: 0, ABSOLUTE_DEFENSE: 0, REFLECTED: 0 };
    let checked = 0;
    for (let game = 0; game < 40; game += 1) {
      // Escolhas pseudo-aleatórias fixas por partida (LCG), sem Math.random.
      let x = game * 2654435761 + 12345;
      const choices = Array.from({ length: 97 }, () => {
        x = (Math.imul(x, 1103515245) + 12345) >>> 0;
        return x >>> 8;
      });
      // A prévia vale para o passo que resolve o golpe: o PASS de quem defende (sem Reflect) ou o de quem foi refletido.
      let pending: { preview: AttackPreview } | null = null;
      playout({
        seed: `preview-${game}`,
        choices,
        chooser: (legal: Action[], view, step) => {
          if (view.phase.kind === 'REACTION' && view.phase.trigger === 'ATTACK') {
            const reflect = legal.find((a) => a.type === 'REFLECT');
            if (reflect && choices[step % choices.length] % 2 === 0) return reflect;
            pending = { preview: previewAttack(view, 'opponent') };
            return legal.find((a) => a.type === 'PASS') ?? legal[0];
          }
          if (view.phase.kind === 'REACTION' && view.phase.trigger === 'REFLECT_PLAYED') {
            pending = { preview: previewAttack(view, 'self') };
            return { type: 'PASS' };
          }
          const chosen = legal[choices[step % choices.length] % legal.length];
          // Contra quem escolheu Defender (regras 16) não há janela: o golpe resolve no próprio DECLARE_ATTACK.
          if (chosen?.type === 'DECLARE_ATTACK' && view.opponent.defending === true) pending = { preview: previewAttack(view, 'self') };
          return chosen;
        },
        onStep: (_before, _after, events: GameEvent[]) => {
          if (!events.some((e) => e.type === 'DamageDealt' || e.type === 'ReflectTriggered')) return;
          if (!pending) throw new Error('golpe resolvido sem prévia guardada');
          const { preview: p } = pending;
          pending = null;
          const dealt = events.find((e) => e.type === 'DamageDealt');
          const reflected = events.find((e) => e.type === 'ReflectTriggered');
          if (p.outcome === 'REFLECTED') {
            expect(reflected?.type === 'ReflectTriggered' ? reflected.damage : -1).toBe(p.reflected);
            expect(dealt).toBeUndefined();
          } else {
            expect(dealt?.type === 'DamageDealt' ? dealt.damage : -1).toBe(p.damage);
            expect(dealt?.type === 'DamageDealt' ? dealt.attack : -1).toBe(p.attack);
            expect(reflected).toBeUndefined();
          }
          const brokenCards = events.reduce((total, e) => total + (e.type === 'GuardBroken' ? e.cards.length : 0), 0);
          expect(brokenCards).toBe(p.breaks.defenderGuard + p.breaks.attackerGuard);
          const brokenQ = events.reduce((total, e) => total + (e.type === 'DefenseBuffsBroken' ? e.cards.length : 0), 0);
          expect(brokenQ).toBe(p.breaks.attackerDefenseBuffs ?? 0);
          counts[p.outcome] += 1;
          checked += 1;
        },
      });
    }
    expect(checked).toBeGreaterThanOrEqual(100);
    expect(counts.DAMAGE).toBeGreaterThanOrEqual(1);
    expect(counts.GUARD_ABSORBS).toBeGreaterThanOrEqual(1);
    expect(counts.REFLECTED).toBeGreaterThanOrEqual(1);
  });
});

describe('stealPreview (o Roubo com o buff da fileira, decisoes.md 2026-11-16 (1) e (3))', () => {
  const targetOf = (s: ReturnType<typeof setup>) => s.players[1].attackRow[0]!.id;

  it('do Ataque com 2 J, um 9 vale 27: o oponente perde 27 e quem rouba cura 27, até a vida inicial', () => {
    const s = setup({ p1: { hp: 50 }, p2: { attack: [9], attackBuffs: ['J', 'J'] } });
    expect(stealPreview(viewFor(s, P1), targetOf(s))).toEqual({ value: 27, damage: 27, heal: 27, blocked: false });
  });

  it('da Defesa, conta os Q', () => {
    const s = setup({ p1: { hp: 50 }, p2: { defense: [7], defenseBuffs: ['Q'] } });
    expect(stealPreview(viewFor(s, P1), s.players[1].defenseRow[0]!.id)).toEqual({ value: 14, damage: 14, heal: 14, blocked: false });
  });

  it('o K na Guarda do oponente não anula o dano', () => {
    const s = setup({ p1: { hp: 80 }, p2: { attack: [9], guard: 1 } });
    expect(stealPreview(viewFor(s, P1), targetOf(s))).toEqual({ value: 9, damage: 9, heal: 9, blocked: false });
  });

  it('sem stealBuffed (replays de antes): o valor seco, e o K anula o dano', () => {
    const s = setup({ config: { stealBuffed: false }, p1: { hp: 80 }, p2: { attack: [9], attackBuffs: ['J', 'J'], guard: 1 } });
    expect(stealPreview(viewFor(s, P1), targetOf(s))).toEqual({ value: 9, damage: 0, heal: 9, blocked: true });
  });

  it('o dano não mata (o corte aparece) e a cura para na vida inicial', () => {
    const s = setup({ p1: { hp: 96 }, p2: { hp: 4, attack: [9] } });
    expect(stealPreview(viewFor(s, P1), targetOf(s))).toEqual({ value: 9, damage: 3, heal: 4, blocked: false });
  });

  it('um alvo fora das fileiras do oponente não tem prévia', () => {
    const s = setup({ p1: { attack: [5] }, p2: { attack: [9] } });
    expect(stealPreview(viewFor(s, P1), s.players[0].attackRow[0]!.id)).toBeNull();
  });
});
