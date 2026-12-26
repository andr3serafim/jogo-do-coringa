// `GET /api/xp`: os valores moram no banco. Sem uma tabela inteira, as telas não dizem número nenhum.
import { describe, expect, it, vi } from 'vitest';
import { fetchXpTable } from '../../src/app/xp-table.ts';

const table = { win: 100, special: 150, final: 300, loss: 20 };
const answering = (body: unknown, status = 200) => vi.fn<typeof fetch>(() => Promise.resolve(Response.json(body, { status })));

describe('fetchXpTable', () => {
  it('devolve a tabela, só com os quatro valores', async () => {
    const fetchImpl = answering({ ...table, outro: 1 });
    expect(await fetchXpTable('https://jogo.test', fetchImpl)).toEqual(table);
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith('https://jogo.test/api/xp');
  });

  it.each([
    ['o XP desligado', answering({ error: 'UNAVAILABLE' }, 503)],
    ['a rede caída', vi.fn<typeof fetch>(() => Promise.reject(new TypeError('sem rede')))],
    ['um valor faltando', answering({ win: 100, special: 150, final: 300 })],
    ['um valor em texto', answering({ ...table, win: '100' })],
    ['uma resposta que não é objeto', answering(null)],
  ])('null com %s', async (_, fetchImpl) => {
    expect(await fetchXpTable('https://jogo.test', fetchImpl)).toBeNull();
  });
});
