import { describe, expect, it } from 'vitest';
import { CLOSE, FINAL_CLOSE_CODES, LIMITS, PROTOCOL_VERSION } from '../src/constants.ts';
import { parseQueueMessage } from '../src/schemas.ts';

const enter = { t: 'enter', protocol: PROTOCOL_VERSION, nickname: 'Ana', browser: 'a'.repeat(32), fresh: true };

describe('mensagens da fila da busca casual', () => {
  it('aceita enter com e sem aparência, e confirm', () => {
    expect(parseQueueMessage(JSON.stringify(enter))).toEqual(enter);
    const dressed = { ...enter, look: { deck: 'celestial', race: 'real' } };
    expect(parseQueueMessage(JSON.stringify(dressed))).toEqual(dressed);
    expect(parseQueueMessage(JSON.stringify({ t: 'confirm', match: 'abc' }))).toEqual({ t: 'confirm', match: 'abc' });
  });

  it.each([
    ['json quebrado', '{'],
    ['tipo desconhecido', JSON.stringify({ t: 'oi' })],
    ['campo a mais (localidade forjada)', JSON.stringify({ ...enter, place: { country: 'BR' } })],
    ['id do navegador curto', JSON.stringify({ ...enter, browser: 'abc' })],
    ['id do navegador com outros caracteres', JSON.stringify({ ...enter, browser: `${'a'.repeat(31)}\n` })],
    ['sem fresh', JSON.stringify({ ...enter, fresh: undefined })],
    ['par vazio', JSON.stringify({ t: 'confirm', match: '' })],
    ['par longo demais', JSON.stringify({ t: 'confirm', match: 'x'.repeat(LIMITS.idLength + 1) })],
  ])('recusa %s', (_name, raw) => expect(parseQueueMessage(raw)).toBeNull());

  it('quem não chegou é um fechamento final', () => {
    expect(CLOSE.NO_SHOW).toBe(4010);
    expect(FINAL_CLOSE_CODES).toContain(CLOSE.NO_SHOW);
  });
});
