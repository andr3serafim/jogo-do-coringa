// O contrato entre o catálogo do banco (`supabase/migrations/`: `*_conquistas.sql` e o que as seguintes acrescentam) e o que a web escreve: a meta, a cor e o prêmio são dele; o nome, a
// frase e a condição, daqui. Conquista nova no banco sem os textos não apareceria, e uma porcentagem mudada só lá deixaria a condição mentindo.
import { describe, expect, it } from 'vitest';
import { GROUPS } from '../../src/model/achievements-copy.ts';
import { ownedItems } from '../../src/model/items.ts';
import { pieceUrl } from '../../src/ui/coins/art.ts';
import { bankCatalog, bankRules } from '../achievements-fixtures.ts';

const catalog = bankCatalog();
const texts = GROUPS.flatMap(({ list }) => list);
const todoOf = (id: string, goal = 1): string => texts.find((text) => text.id === id)!.todo(goal);

describe('o catálogo do banco e os textos da web', () => {
  it('são as mesmas 32, na mesma ordem, com 54 medalhas', () => {
    expect(texts.map(({ id }) => id)).toEqual(catalog.map(({ id }) => id));
    expect(texts).toHaveLength(32);
    expect(catalog.flatMap(({ steps }) => steps)).toHaveLength(54);
  });

  it('o Colecionador fecha o grupo Casa, com a condição de cada grau', () => {
    const [last] = GROUPS.find(({ name }) => name === 'Casa')!.list.slice(-1);
    expect(last).toMatchObject({ id: 'colecionador', name: 'Colecionador', line: 'A prateleira já está pequena.' });
    expect([3, 8, 15].map((goal) => todoOf('colecionador', goal))).toEqual(['Ter 3 itens para sempre', 'Ter 8 itens para sempre', 'Ter 15 itens para sempre']);
  });

  it('as secretas são as do grupo Secretas, com um grau só', () => {
    const secret = catalog.filter((entry) => entry.secret);
    expect(GROUPS.find(({ name }) => name === 'Secretas')!.list.map(({ id }) => id)).toEqual(secret.map(({ id }) => id));
    expect(secret.map(({ steps }) => steps.length)).toEqual([1, 1]);
  });

  it('todo item que uma delas dá tem nome e desenho', () => {
    const items = catalog.flatMap(({ steps }) => steps.flatMap(({ items }) => Object.keys(items ?? {})));
    expect(items).toHaveLength(4);
    for (const id of items) {
      const [owned] = ownedItems({ [id]: 1 });
      expect(owned?.item.id).toBe(id);
      expect(pieceUrl(owned!.item.art)).toMatch(/titulo/);
    }
  });

  it('as porcentagens das condições são as do banco', () => {
    const rules = bankRules();
    expect(Object.keys(rules)).toHaveLength(3);
    expect(todoOf('por-um-fio')).toContain(`com ${rules['por-um-fio']}% da vida inicial`);
    expect(todoOf('ultima-gargalhada')).toContain(`com ${rules['ultima-gargalhada']}% da vida inicial`);
    expect([rules['virada-de-mesa'], todoOf('virada-de-mesa')]).toEqual([50, 'Vencer depois de estar atrás por metade da vida inicial']);
  });

  it('a condição de quem tem metas diz a meta, e a das outras não depende dela', () => {
    for (const { id, steps } of catalog) {
      const said = steps.map(({ goal }) => todoOf(id, goal));
      if (steps.length === 1) expect(todoOf(id, 999)).toBe(said[0]);
      else for (const [i, { goal }] of steps.entries()) expect(said[i]).toContain(` ${goal} `);
    }
  });

  it('com 1 é singular, e o milhar leva ponto', () => {
    expect([1, 25, 1_000].map((goal) => todoOf('quatro-na-mesa', goal))).toEqual(['Formar 1 quadra', 'Formar 25 quadras', 'Formar 1.000 quadras']);
    expect(todoOf('troco-a-mais', 1)).toBe('Ganhar 1 compra extra');
    expect(todoOf('da-casa', 7)).toBe('Virar a Carta do dia em 7 dias, somados');
  });
});
