import { describe, expect, it } from 'vitest';
import { isNicknameAllowed } from '../../src/core/nickname-filter.ts';

describe('filtro de apelidos da busca', () => {
  it.each(['merda', 'MERDA', 'm3rda', 'mérda', 'm e r d a', 'm.e.r.d.a', 'Rei da Merda', '$apatao', 'pica', 'pica pau pica', 'vai\u202Eoi'])('recusa %j', (nickname) =>
    expect(isNicknameAllowed(nickname)).toBe(false));

  it.each(['Ana', 'Picasso', 'Computador', 'João 2º', '🃏 Coringa', 'Pinto', 'A B', '123', '🔥🔥', 'Pica-Pau', 'Pica Pau', 'picapau', 'Mongol', 'Piranha'])('aceita %j', (nickname) =>
    expect(isNicknameAllowed(nickname)).toBe(true));
});
