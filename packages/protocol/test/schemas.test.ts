import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type { PlayerAction } from '../src/messages.ts';
import { CreateRoomBodySchema, JoinRoomBodySchema, parseClientMessage, type PlayerActionSchema } from '../src/schemas.ts';

describe('esquemas do cliente', () => {
  it('aceita cada ação do jogador e recusa TIMEOUT/FORFEIT', () => {
    const ok: PlayerAction[] = [
      { type: 'EQUIP', destinations: ['ATK', 'DEF', 'DISCARD'] },
      { type: 'EQUIP', destinations: ['ATK', 'DEF'], order: ['b1-copas-7', 'b1-ouros-3'] },
      { type: 'EQUIP', destinations: ['ATK'], specials: ['b1-copas-J', 'b1-ouros-K'] },
      { type: 'EQUIP', destinations: ['ATK'], specials: [{ cardId: 'selvagem-1', wildAs: 'Q' }, 'b1-ouros-K'] },
      { type: 'DISCARD', cardIds: ['k', 'q'] },
      { type: 'CHOOSE_ORDER', first: true },
      { type: 'DEFEND' },
      { type: 'PLAY_J', cardId: 'b1-copas-J' },
      { type: 'PLAY_Q', cardId: 'b1-copas-Q' },
      { type: 'PLAY_K', cardIds: ['b1-copas-K'] },
      { type: 'TRAP', cardId: 'a', targetId: 'b' },
      { type: 'SACRIFICE', cardId: 'a', targetId: 'b' },
      { type: 'REFLECT', kId: 'k', jId: 'j', qId: 'q' },
      { type: 'CANCEL_REFLECT', kId: 'k', jId: 'j', qId: 'q' },
      { type: 'RESURRECT', cardId: 'n', row: 'ATK' },
      { type: 'DEVASTATE', kId: 'k', aId: 'a', xId: 'j', row: 'ATK' },
      { type: 'STEAL', cardId: 'a', targetId: 'n', row: 'DEF' },
      { type: 'SUPER_STEAL', aceIds: ['a1', 'a2'], targetId: 'j' },
      { type: 'DECLARE_ATTACK' },
      { type: 'END_TURN' },
      { type: 'PASS' },
    ];
    for (const action of ok)
      expect(parseClientMessage(JSON.stringify({ t: 'act', id: 'x1', epoch: 3, action }))).not.toBeNull();
    // A Proteção por sacrifício saiu do jogo (F2 do sub-projeto 5): o servidor recusa a ação antes do motor.
    for (const action of [{ type: 'TIMEOUT' }, { type: 'FORFEIT', loser: 'p2' }, { type: 'PROTECT_FROM_REFLECT', jId: 'j', qId: 'q', kId: 'k' }])
      expect(parseClientMessage(JSON.stringify({ t: 'act', id: 'x1', epoch: 3, action }))).toBeNull();
  });

  it('act aceita auto: true; recusa auto: false e auto: 1; sem auto continua aceito', () => {
    const act = (extra: Record<string, unknown>) =>
      parseClientMessage(JSON.stringify({ t: 'act', id: 'x1', epoch: 3, action: { type: 'PASS' }, ...extra }));
    expect(act({ auto: true })).toMatchObject({ t: 'act', auto: true });
    expect(act({ auto: false })).toBeNull();
    expect(act({ auto: 1 })).toBeNull();
    expect(act({})).not.toBeNull();
  });

  it('recusa campo extra, tamanhos acima do limite e JSON quebrado', () => {
    const bad = [
      '{',
      '[]',
      JSON.stringify({ t: 'ready', ready: true, extra: 1 }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'DEFEND', first: false } }),
      JSON.stringify({ t: 'act', id: 'x'.repeat(65), epoch: 1, action: { type: 'PASS' } }),
      JSON.stringify({ t: 'act', id: '', epoch: 1, action: { type: 'PASS' } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: -1, action: { type: 'PASS' } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'PLAY_J', cardId: 'c'.repeat(33) } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: Array(17).fill('ATK') } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], order: Array(17).fill('n') } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], order: [''] } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], order: 'n' } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], specials: Array(9).fill('n') } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], specials: [{ cardId: 'w', wildAs: 'A' }] } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], specials: [{ cardId: 'w' }] } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], specials: [{ cardId: 'w', wildAs: 'J', x: 1 }] } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'EQUIP', destinations: ['ATK'], ordem: ['n'] } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'PLAY_K', cardIds: Array(9).fill('k') } }),
      JSON.stringify({ t: 'act', id: 'a', epoch: 1, action: { type: 'PLAY_K', cardIds: [] } }),
      JSON.stringify({ t: 'hello', protocol: 1, token: 'curto' }),
    ];
    for (const raw of bad) expect(parseClientMessage(raw)).toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ t: 'hello', protocol: 1, token: 'a'.repeat(43), lastSeq: 7 })),
    ).toEqual({ t: 'hello', protocol: 1, token: 'a'.repeat(43), lastSeq: 7 });
  });

  it('o spin válido passa; slot 8, seq negativo e campo a mais são recusados', () => {
    const spin = (extra: Record<string, unknown>) => parseClientMessage(JSON.stringify({ t: 'spin', seq: 12, slot: 0, ...extra }));
    expect(spin({})).toEqual({ t: 'spin', seq: 12, slot: 0 });
    expect(spin({ slot: 7 })).toEqual({ t: 'spin', seq: 12, slot: 7 });
    expect(spin({ slot: 8 })).toBeNull();
    expect(spin({ slot: -1 })).toBeNull();
    expect(spin({ slot: 0.5 })).toBeNull();
    expect(spin({ seq: -1 })).toBeNull();
    expect(spin({ deadline: null })).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'spin', seq: 12 }))).toBeNull();
  });

  it('aceita as demais mensagens do cliente', () => {
    const cases: unknown[] = [
      { t: 'ready', ready: false },
      { t: 'leave' },
      { t: 'concede', id: 'c1' },
      { t: 'rematch', want: true },
      { t: 'hello', protocol: 1, token: 'b'.repeat(43) },
    ];
    for (const msg of cases) expect(parseClientMessage(JSON.stringify(msg))).toEqual(msg);
  });

  it('valida o corpo da entrada (o apelido e, se quiser, a aparência)', () => {
    expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana' }).success).toBe(true);
    expect(JoinRoomBodySchema.safeParse({ nickname: 'a'.repeat(65) }).success).toBe(false);
    expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana', extra: 1 }).success).toBe(false);
    expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana', novice: true }).success).toBe(true);
    expect(CreateRoomBodySchema.safeParse({ nickname: 'Ana', novice: false }).success).toBe(false);
    expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana', look: { deck: 'celestial', race: 'bufao' } }).success).toBe(true);
    // A vida é da sala: quem entra não a escolhe.
    expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana', hp: 800 }).success).toBe(false);
  });

  it('o corpo da criação aceita a aparência na forma certa (o id, quem confere é o núcleo)', () => {
    expect(CreateRoomBodySchema.safeParse({ nickname: 'Ana', look: { deck: 'bestiario', race: 'egipcio' } }).success).toBe(true);
    expect(CreateRoomBodySchema.safeParse({ nickname: 'Ana', look: { deck: 'xyz', race: 'abc' } }).success).toBe(true);
    expect(CreateRoomBodySchema.safeParse({ nickname: 'Ana', hp: 800, look: { deck: 'bestiario', race: 'egipcio' } }).success).toBe(true);
  });

  it('o corpo recusa a aparência fora da forma', () => {
    const bad: unknown[] = [
      'bestiario',
      { deck: 'bestiario' },
      { deck: 'bestiario', race: 'egipcio', extra: 1 },
      { deck: 'x'.repeat(33), race: 'bufao' },
      { deck: 'bestiario', race: 'y'.repeat(33) },
      { deck: 1, race: 'bufao' },
      null,
    ];
    for (const look of bad) {
      expect(CreateRoomBodySchema.safeParse({ nickname: 'Ana', look }).success).toBe(false);
      expect(JoinRoomBodySchema.safeParse({ nickname: 'Ana', look }).success).toBe(false);
    }
  });

  it('o esquema da ação e o tipo do motor não divergem', () => {
    expectTypeOf<z.infer<typeof PlayerActionSchema>>().toEqualTypeOf<PlayerAction>();
  });
});

describe('o Roubo S+ no esquema', () => {
  const parse = (action: unknown) => parseClientMessage(JSON.stringify({ t: 'act', id: 'x1', epoch: 3, action }));
  it('recusa aceIds com 1 ou 3 ids e campo a mais', () => {
    expect(parse({ type: 'SUPER_STEAL', aceIds: ['a1', 'a2'], targetId: 'j' })).not.toBeNull();
    expect(parse({ type: 'SUPER_STEAL', aceIds: ['a1'], targetId: 'j' })).toBeNull();
    expect(parse({ type: 'SUPER_STEAL', aceIds: ['a1', 'a2', 'a3'], targetId: 'j' })).toBeNull();
    expect(parse({ type: 'SUPER_STEAL', aceIds: ['a1', 'a2'], targetId: 'j', row: 'ATK' })).toBeNull();
  });
});

describe('os efeitos no esquema', () => {
  const parse = (action: unknown) => parseClientMessage(JSON.stringify({ t: 'act', id: 'x1', epoch: 3, action }));
  const cast = { type: 'CAST_EFFECT', effect: 'POISON', cardIds: ['a', 'j'] };

  it('aceita os cinco, com a fileira do Congelamento', () => {
    for (const effect of ['POISON', 'DEATH', 'SILENCE', 'FREEZE', 'PURIFY']) expect(parse({ ...cast, effect })).not.toBeNull();
    expect(parse({ ...cast, effect: 'FREEZE', row: 'DEF' })).not.toBeNull();
  });

  it('recusa efeito desconhecido, par incompleto, fileira errada e campo a mais', () => {
    for (const bad of [{ effect: 'FIRE' }, { cardIds: ['a'] }, { cardIds: ['a', 'j', 'q'] }, { row: 'MID' }, { target: 'p2' }]) expect(parse({ ...cast, ...bad })).toBeNull();
  });
});

describe('coleta dupla e fusão no esquema', () => {
  const parse = (action: unknown) => parseClientMessage(JSON.stringify({ t: 'act', id: 'm1', epoch: 3, action }));

  it('aceita as escolhas de coleta no mesmo envio e os três Ases da fusão', () => {
    const choices = [
      { type: 'RESURRECT_PLUS', numeric: { cardId: 'n', row: 'DEF' }, special: { cardId: 'j' } },
      { type: 'RESURRECT_PLUS', special: { cardId: 'w', wildAs: 'A', aceAction: { type: 'TRAP', targetId: 'q' } } },
      { type: 'FUSE_ACES', aceIds: ['a1', 'a2', 'w'] },
      { type: 'FUSE_ACES', aceIds: ['a1', 'a2', 'a3'] },
    ];
    for (const action of choices) expect(parse(action)).toMatchObject({ t: 'act', action });
  });

  it('recusa forma inválida antes de enviar a escolha ao motor', () => {
    for (const action of [
      { type: 'FUSE_ACES', aceIds: ['a1', 'a2'] },
      { type: 'FUSE_ACES', aceIds: ['a1', 'a2', 'w'], special: { cardId: 'a1' } },
      { type: 'RESURRECT_PLUS', special: { cardId: '', wildAs: 'K' } },
      { type: 'RESURRECT_PLUS', special: { cardId: 'a', aceAction: { type: 'TRAP', targetId: 'q', extra: 1 } } },
      { type: 'RESURRECT_PLUS', numeric: { cardId: 'n', row: 'HAND' }, special: { cardId: 'k' } },
    ]) expect(parse(action)).toBeNull();
  });
});

describe('a numérica da Compra extra no esquema', () => {
  const parse = (action: unknown) => parseClientMessage(JSON.stringify({ t: 'act', id: 'c1', epoch: 3, action }));

  it('aceita a fileira e o descarte (regras 29), e recusa o descarte com campo a mais', () => {
    for (const action of [{ type: 'PLACE_EXTRA', row: 'DEF' }, { type: 'DISCARD_EXTRA' }]) expect(parse(action)).toMatchObject({ t: 'act', action });
    expect(parse({ type: 'DISCARD_EXTRA', row: 'DEF' })).toBeNull();
  });
});

describe('USE_LUCK_SPECIAL no esquema', () => {
  const parse = (action: unknown) => parseClientMessage(JSON.stringify({ t: 'act', id: 'l1', epoch: 3, action }));

  it('aceita a escolha da especial sorteada, como a da coleta', () => {
    for (const special of [{ cardId: 'a1' }, { cardId: 'w', wildAs: 'A', aceAction: { type: 'TRAP', targetId: 'q' } }, { cardId: 'w', wildAs: 'J' }, { cardId: 'j', buffAction: { type: 'SACRIFICE', targetId: 'j2' } }, { cardId: 'w', wildAs: 'Q', buffAction: { type: 'DISCARD' } }]) {
      const action = { type: 'USE_LUCK_SPECIAL', special };
      expect(parse(action)).toMatchObject({ t: 'act', action });
    }
  });

  it('recusa campo a mais, escolha vazia e carta sem id', () => {
    for (const action of [
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'a1' }, extra: 1 },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'a1', extra: 1 } },
      { type: 'USE_LUCK_SPECIAL' },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'w', wildAs: 'K' } },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: '' } },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'j', buffAction: { type: 'SACRIFICE' } } },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'j', buffAction: { type: 'DISCARD', targetId: 'j2' } } },
      { type: 'USE_LUCK_SPECIAL', special: { cardId: 'j', buffAction: { type: 'REACTIVATE' } } },
      { type: 'USE_LUCK_SPECIAL', numeric: { cardId: 'n', row: 'ATK' }, special: { cardId: 'a1' } },
    ]) expect(parse(action)).toBeNull();
  });
});
