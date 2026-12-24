import { describe, expect, it } from 'vitest';
import { chatRefusal } from '../../src/core/chat-filter.ts';

describe('filtro do chat da busca', () => {
  it.each(['vai a merda', 'MERDA', 'm3rda!', 'merdaaaa', 'pooorra', 'que m e r d a', 'vai m.e.r.d.a já', 'seu pica', 'oi\u202Eoi'])('ofensa: %j', (text) =>
    expect(chatRefusal(text)).toBe('OFFENSE'));

  it.each([
    'https://golpe.example',
    'entra em www.golpe',
    'golpe.com',
    'golpe.com.br, confia',
    'discord.gg/abc',
    't.me/fulano',
    'eu@mail.com',
    'golpe ponto com',
    '27 99999-9999',
    '(27) 99999 9999',
    '999999999',
    '3333-4444',
  ])('contato: %j', (text) => expect(chatRefusal(text)).toBe('CONTACT'));

  it.each([
    'Boa sorte!',
    'Pode vir com esse 90, eu aguento!',
    'tenho 300 x 212 de vida',
    'quadra de 10 10 10 10',
    'J Q K na mão',
    'a k q',
    'Pica-Pau',
    'kkkkkkkk',
    'acabou.me espera',
    'boa.agora é minha vez',
    'ponto comigo',
    'computador',
    'e aí...bora?',
    '🃏🔥',
    'nãooooo',
  ])('passa: %j', (text) => expect(chatRefusal(text)).toBeNull());
});
