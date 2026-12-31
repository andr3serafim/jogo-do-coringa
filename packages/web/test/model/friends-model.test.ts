// As respostas do banco sobre os amigos: o que vale passa inteiro, uma pessoa torta sai sem derrubar o resto, e o que não se lê é sem resposta.
import { describe, expect, it } from 'vitest';
import { friendCodeText, normalizeFriendCode } from '../../src/model/friend-code.ts';
import { readAnswer, readFound, readFriends, readProfile } from '../../src/model/friends.ts';
import { answered, CAIO, DUDA, friendsOf, NINA, profileAnswer, profileOf, RAFA, uuid, ZECA } from '../friends-fixtures.ts';

const wire = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
const NOT_LISTS: [string, unknown][] = [
  ['nada', null],
  ['um texto', 'OK'],
  ['uma lista', []],
  ['um objeto vazio', {}],
];

describe('readFriends', () => {
  it('lê a lista inteira', () => {
    expect(readFriends(wire(friendsOf()))).toEqual(friendsOf());
  });

  it('quem ainda não tem apelido não tem código', () => {
    const empty = friendsOf({ code: null, asked: false, friends: [], received: [], sent: [], barred: [] });
    expect(readFriends(wire(empty))).toEqual(empty);
  });

  it('os amigos vêm em ordem de apelido, com os acentos no lugar deles', () => {
    const names = ['Zeca', 'Érica', 'duda', 'Ana', 'Fábio'];
    const friends = names.map((nickname, i) => ({ ...CAIO, id: uuid(i), nickname }));
    expect(readFriends(friendsOf({ friends }))?.friends.map(({ nickname }) => nickname)).toEqual(['Ana', 'duda', 'Érica', 'Fábio', 'Zeca']);
  });

  it('com o XP desligado, ninguém tem nível', () => {
    expect(readFriends(friendsOf({ friends: [{ ...CAIO, level: null }] }))?.friends[0]?.level).toBeNull();
  });

  it('uma pessoa torta sai da lista sem derrubar o resto', () => {
    const crooked = [null, 'Caio', { ...CAIO, id: 7 }, { ...CAIO, nickname: '' }, { ...CAIO, level: 0 }, { ...CAIO, level: '24' }] as never[];
    const list = friendsOf({
      friends: [...crooked, DUDA],
      received: [...crooked, { ...NINA, origin: 'OUTRA' as never }, { ...NINA, at: 'ontem' }, NINA],
      sent: [...crooked, { ...ZECA, at: null as never }, ZECA],
      barred: [...crooked, RAFA],
    });
    expect(readFriends(wire(list))).toEqual(friendsOf({ friends: [DUDA], received: [NINA], sent: [ZECA], barred: [RAFA] }));
  });

  it('a moldura que não é texto é como nenhuma, e a pessoa fica', () => {
    expect(readFriends(friendsOf({ friends: [{ ...CAIO, frame: 5 as never }] }))?.friends).toEqual([{ ...CAIO, frame: null }]);
  });

  it.each([
    ...NOT_LISTS,
    ['sem os amigos', { ...friendsOf(), friends: null }],
    ['sem os pedidos', { ...friendsOf(), received: undefined }],
    ['sem as chaves', { ...friendsOf(), doors: null }],
    ['com uma chave em texto', { ...friendsOf(), doors: { nickname: 'sim', queue: false } }],
    ['sem dizer se já perguntou', { ...friendsOf(), asked: null }],
    ['sem o limite', { ...friendsOf(), limit: 0 }],
  ])('%s é sem resposta', (_, value) => {
    expect(readFriends(value)).toBeNull();
  });
});

describe('readAnswer: o que toda função que escreve devolve', () => {
  it.each(['OK', 'FRIENDS', 'REFUSED', 'FULL', 'FULL_OTHER', 'GONE', 'SENT', 'FRIEND', 'DAY', 'WAIT', 'NOBODY', 'SELF', 'NO_NICKNAME'])('%s, com a lista de agora', (result) => {
    expect(readAnswer(wire(answered(result)))).toEqual({ result, friends: friendsOf() });
  });

  it.each([...NOT_LISTS, ['um resultado desconhecido', answered('TALVEZ')], ['sem a lista', { result: 'OK', friends: null }]])('%s é sem resposta', (_, value) => {
    expect(readAnswer(value)).toBeNull();
  });
});

describe('readFound: quem apareceu na busca', () => {
  const person = { nickname: 'Zeca', level: 28 };

  it('quem ainda não é nada seu vem sem id', () => {
    expect(readFound({ result: 'FOUND', id: null, person })).toEqual({ result: 'FOUND', id: null, person });
  });

  it.each(['FRIEND', 'SENT', 'RECEIVED'])('%s vem com o id da amizade ou do pedido', (result) => {
    expect(readFound({ result, id: ZECA.id, person })).toEqual({ result, id: ZECA.id, person });
    expect(readFound({ result, id: null, person })).toBeNull();
    expect(readFound({ result, id: ZECA.id, person: null })).toBeNull();
  });

  it.each(['NOBODY', 'SELF', 'WAIT', 'NO_NICKNAME'])('%s não diz de ninguém', (result) => {
    expect(readFound({ result, id: null, person: null })).toEqual({ result });
  });

  it.each([...NOT_LISTS, ['quem apareceu sem apelido', { result: 'FOUND', id: null, person: { level: 3 } }], ['um resultado desconhecido', { result: 'TALVEZ' }]])('%s é sem resposta', (_, value) => {
    expect(readFound(value)).toBeNull();
  });
});

describe('readProfile', () => {
  it('lê o perfil inteiro: a secreta escondida só se conta, e a que se conhece aparece', () => {
    expect(readProfile(wire(profileAnswer()))).toEqual(profileOf());
  });

  it('quem não é mais amigo', () => {
    expect(readProfile({ result: 'GONE' })).toBe('gone');
  });

  it('sem aparência, ou com uma que a web não conhece, é o Cordel', () => {
    for (const look of [null, { deck: 'marciano', race: 'verde' }]) expect(readProfile(profileAnswer({ look }))).toEqual(profileOf({ look: { deck: 'cordel', race: 'bufao' } }));
  });

  it('com as conquistas desligadas, não há medalhas', () => {
    expect(readProfile(profileAnswer({ medals: null, achievements: null }))).toEqual(profileOf({ medals: null }));
  });

  it('a conquista que a web não conhece conta no total e não aparece', () => {
    const entry = { id: 'do-futuro', secret: false, steps: [{ medal: 'ouro', at: null }] };
    const seen = readProfile(profileAnswer({ achievements: [...(profileAnswer().achievements as unknown[]), entry] }));
    expect(seen).toEqual(profileOf({ medals: { ...profileOf().medals!, total: 9 } }));
  });

  it('o que veio torto sai, e o resto fica', () => {
    const list = profileAnswer().achievements as unknown[];
    const crooked = [null, 'estreia', { id: 'com-tudo', secret: false, steps: [] }, { id: 'muralha', secret: false, steps: [{ medal: 'diamante', at: null }] }];
    expect(readProfile(profileAnswer({ achievements: [...crooked, ...list], items: [5, null, ...(profileAnswer().items as string[])], worn: 'nada' }))).toEqual(
      profileOf({ worn: { frame: null, title: null } }),
    );
  });

  it.each([...NOT_LISTS, ['sem apelido', profileAnswer({ nickname: null })], ['sem as vitórias', profileAnswer({ wins: null })], ['um resultado desconhecido', profileAnswer({ result: 'TALVEZ' })]])(
    '%s é sem resposta',
    (_, value) => {
      expect(readProfile(value)).toBeNull();
    },
  );
});

describe('o código de amigo', () => {
  it.each([
    ['k7qx2mpa', 'K7QX2MPA'],
    [' K7QX 2MPA ', 'K7QX2MPA'],
    ['K7QX-2MPA', 'K7QX2MPA'],
    ['k 7 q x 2 m p a', 'K7QX2MPA'],
  ])('%j vale %s', (typed, code) => {
    expect(normalizeFriendCode(typed)).toBe(code);
  });

  it.each(['', 'K7QX2MP', 'K7QX2MPAA', 'K7QX2MP0', 'K7QX2MPI', 'Duda77', 'K7QX_2MPA'])('%j não é um código', (typed) => {
    expect(normalizeFriendCode(typed)).toBeNull();
  });

  it('se lê de quatro em quatro', () => {
    expect(friendCodeText('K7QX2MPA')).toBe('K7QX 2MPA');
  });
});
