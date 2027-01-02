/** Esquemas Zod estritos das mensagens do cliente e do corpo HTTP (spec §4.3, §8.1). Só o servidor importa. */
import { z } from 'zod';
import { LIMITS } from './constants.ts';
import type { ClientMessage } from './messages.ts';
import type { QueueClientMessage } from './queue.ts';

const cardId = z.string().min(1).max(LIMITS.cardIdLength);
const destination = z.enum(['ATK', 'DEF', 'REPLACE_LAST_ATK', 'REPLACE_LAST_DEF', 'DISCARD']);
const row = z.enum(['ATK', 'DEF']);
const resurrectSpecial = z.strictObject({
  cardId,
  wildAs: z.enum(['J', 'Q', 'A']).optional(),
  aceAction: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('TRAP'), targetId: cardId }),
    z.strictObject({ type: z.literal('STEAL'), targetId: cardId, row }),
  ]).optional(),
  buffAction: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('SACRIFICE'), targetId: cardId }),
    z.strictObject({ type: z.literal('DISCARD') }),
  ]).optional(),
});

/** Todas as ações do motor menos `TIMEOUT` e `FORFEIT`, que só o servidor injeta. */
export const PlayerActionSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('EQUIP'),
    destinations: z.array(destination).max(LIMITS.destinations),
    order: z.array(cardId).max(LIMITS.destinations).optional(),
    specials: z.array(z.union([cardId, z.strictObject({ cardId, wildAs: z.enum(['J', 'Q']) })])).max(LIMITS.equipSpecials).optional(),
  }),
  z.strictObject({ type: z.literal('DISCARD'), cardIds: z.array(cardId).min(1).max(LIMITS.discardCards) }),
  z.strictObject({ type: z.literal('CHOOSE_ORDER'), first: z.boolean() }),
  z.strictObject({ type: z.literal('DEFEND') }),
  z.strictObject({ type: z.literal('PLAY_J'), cardId }),
  z.strictObject({ type: z.literal('PLAY_Q'), cardId }),
  z.strictObject({ type: z.literal('PLAY_K'), cardIds: z.array(cardId).min(1).max(LIMITS.kCards) }),
  z.strictObject({ type: z.literal('TRAP'), cardId, targetId: cardId }),
  z.strictObject({ type: z.literal('SACRIFICE'), cardId, targetId: cardId }),
  z.strictObject({ type: z.literal('REFLECT'), kId: cardId, jId: cardId, qId: cardId }),
  z.strictObject({ type: z.literal('CANCEL_REFLECT'), kId: cardId, jId: cardId, qId: cardId }),
  z.strictObject({ type: z.literal('RESURRECT'), cardId, row }),
  z.strictObject({ type: z.literal('RESURRECT_PLUS'), numeric: z.strictObject({ cardId, row }).optional(), special: resurrectSpecial }),
  z.strictObject({ type: z.literal('FUSE_ACES'), aceIds: z.tuple([cardId, cardId, cardId]) }),
  z.strictObject({ type: z.literal('DEVASTATE'), kId: cardId, aId: cardId, xId: cardId, row }),
  z.strictObject({ type: z.literal('STEAL'), cardId, targetId: cardId, row }),
  z.strictObject({ type: z.literal('SUPER_STEAL'), aceIds: z.tuple([cardId, cardId]), targetId: cardId }),
  z.strictObject({
    type: z.literal('CAST_EFFECT'),
    effect: z.enum(['POISON', 'DEATH', 'SILENCE', 'FREEZE', 'PURIFY']),
    cardIds: z.tuple([cardId, cardId]),
    row: row.optional(),
  }),
  z.strictObject({ type: z.literal('DECLARE_ATTACK') }),
  z.strictObject({ type: z.literal('END_TURN') }),
  z.strictObject({ type: z.literal('USE_LUCK_SPECIAL'), special: resurrectSpecial }),
  z.strictObject({ type: z.literal('EXTRA_DRAW') }),
  z.strictObject({ type: z.literal('PLACE_EXTRA'), row }),
  z.strictObject({ type: z.literal('DISCARD_EXTRA') }),
  z.strictObject({ type: z.literal('PASS') }),
]);

const messageId = z.string().min(1).max(LIMITS.idLength);
const counter = z.number().int().nonnegative();
const token = z.string().length(LIMITS.tokenLength).regex(/^[A-Za-z0-9_-]+$/);

export const ClientMessageSchema = z.discriminatedUnion('t', [
  z.strictObject({ t: z.literal('hello'), protocol: counter, token, lastSeq: counter.optional() }),
  z.strictObject({ t: z.literal('ready'), ready: z.boolean() }),
  z.strictObject({ t: z.literal('leave') }),
  z.strictObject({ t: z.literal('act'), id: messageId, epoch: counter, action: PlayerActionSchema, auto: z.literal(true).optional() }),
  z.strictObject({ t: z.literal('concede'), id: messageId }),
  z.strictObject({ t: z.literal('chat'), id: messageId, text: z.string().max(LIMITS.chatLength).trim().min(1) }),
  z.strictObject({ t: z.literal('rematch'), want: z.boolean() }),
  z.strictObject({ t: z.literal('spin'), seq: counter, slot: z.number().int().min(0).max(LIMITS.slotsPerStep - 1) }),
]);

/**
 * A aparência no corpo (decks e raças, fatia 3): dois textos curtos. O núcleo normaliza (`normalizeLook`: id desconhecido vira o padrão,
 * sem erro); aqui só a forma.
 */
export const LookBodySchema = z.strictObject({ deck: z.string().max(32), race: z.string().max(32) });

/** Quem nunca jogou o diz ao criar ou entrar: a primeira partida da sala sai sem os cinco efeitos (regras 28), como o tutorial. */
const NoviceSchema = z.literal(true).optional();

/**
 * O corpo da criação da sala (`POST /api/rooms`): o apelido (normalizado depois), se quiser a vida inicial (uma de `HP_CHOICES`,
 * sub-projeto 5) e, fora do padrão, a aparência.
 */
export const CreateRoomBodySchema = z.strictObject({
  nickname: z.string().max(64),
  hp: z.number().int().optional(),
  look: LookBodySchema.optional(),
  novice: NoviceSchema,
});

/** O corpo da entrada (`POST /api/rooms/:code/join`): o apelido e, se quiser, a aparência. Sem `hp` (a vida é da sala). */
export const JoinRoomBodySchema = z.strictObject({ nickname: z.string().max(64), look: LookBodySchema.optional(), novice: NoviceSchema });

/** O corpo da reserva do apelido (`POST /api/nickname`). */
export const NicknameBodySchema = z.strictObject({ nickname: z.string().max(64) });

/** Texto de um frame → mensagem validada, ou `null` para JSON quebrado ou fora do esquema. */
export function parseClientMessage(raw: string): ClientMessage | null {
  try {
    const parsed = ClientMessageSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * As mensagens da fila da busca casual. A aparência chega só com a forma conferida (o núcleo a normaliza), por isso o esquema não é
 * anotado com o tipo da mensagem.
 */
export const QueueClientMessageSchema = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('enter'),
    protocol: counter,
    nickname: z.string().max(64),
    look: LookBodySchema.optional(),
    browser: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
    fresh: z.boolean(),
    // Sem teto próprio: o login grande demais vira convidado, e não conexão fechada. Quem limita é o frame.
    login: z.string().optional(),
  }),
  z.strictObject({ t: z.literal('confirm'), match: messageId }),
]);

/** Texto de um frame da fila → mensagem validada, ou `null` para JSON quebrado ou fora do esquema. */
export function parseQueueMessage(raw: string): QueueClientMessage | null {
  try {
    const parsed = QueueClientMessageSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    // Id de deck ou raça desconhecido não é erro: a fila o normaliza (`normalizeLook`) antes de usar.
    return parsed.data as QueueClientMessage;
  } catch {
    return null;
  }
}
