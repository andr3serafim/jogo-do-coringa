import { describe, expect, it } from 'vitest';
import { blockedText, RESURRECT_BOTH_PROTECTED_TEXT } from '../../src/model/blocked-copy.ts';

describe('blockedText: o texto curto do botão barrado (spec §4)', () => {
  it('Bônus cheios: o J é o Ataque Absoluto', () => {
    expect(blockedText('BUFF_LIMIT', 'J', 'Bot', 4)).toBe('Ataque Absoluto: os 4 J já estão nos Bônus.');
    expect(blockedText('BUFF_LIMIT', 'Q', 'Bot', 4)).toBe('Os 4 Q já estão nos Bônus.');
  });

  it('o limite de quem tem a iniciativa', () => {
    expect(blockedText('INITIATIVE_LIMIT', 'J', 'Bot', 4)).toBe('Com a iniciativa: só 1 J por turno.');
    expect(blockedText('INITIATIVE_LIMIT', 'Q', 'Bot', 4)).toBe('Com a iniciativa: só 1 Q por turno.');
  });

  it('o escudo e as duas quadras', () => {
    expect(blockedText('TARGET_PROTECTED', null, 'Bot', 4)).toBe('Bot está com o escudo.');
    expect(RESURRECT_BOTH_PROTECTED_TEXT).toBe('As quadras protegem as duas fileiras.');
  });
});
