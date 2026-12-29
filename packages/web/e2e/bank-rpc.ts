// As funções do banco de verdade no lugar das respostas inventadas do `mockAccount`: as migrações rodam num Postgres descartável, o mesmo dos testes do
// banco (`packages/server/test/bank/bank.ts`). Nada aqui fala com o projeto real.
import type { Bank } from '../../server/test/bank/bank.ts';

/** O que a função devolveu, ou o código da recusa. */
export type RpcAnswer = { out: unknown } | { code: string };
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<RpcAnswer>;

const lines = new WeakMap<Bank, Promise<unknown>>();

/**
 * Uma coisa por vez no banco. O `Bank.as` troca de papel e de conta em passos separados, numa conexão só, e a tela manda pedidos ao mesmo tempo: sem a
 * fila, um responderia pelo outro. O teste que olha o banco com uma tela aberta também entra nela.
 */
export function inLine<T>(bank: Bank, work: () => Promise<T>): Promise<T> {
  const turn = (lines.get(bank) ?? Promise.resolve()).then(work);
  lines.set(
    bank,
    turn.catch(() => undefined),
  );
  return turn;
}

/** O banco como `account` o vê pela API: a função pelo nome, e os parâmetros pelo nome deles, que errado não acha função nenhuma. */
export const bankRpc =
  (bank: Bank, account: string): Rpc =>
  (name, args) =>
    inLine(bank, async () => {
      const keys = Object.keys(args);
      if (![name, ...keys].every((word) => /^[a-z_]+$/.test(word))) throw new Error(`bankRpc: nome inesperado em ${name}(${keys.join(', ')})`);
      const list = keys.map((key, at) => `"${key}" => $${at + 1}`).join(', ');
      const { rows, code } = await bank.as<{ out: unknown }>('authenticated', `select public.${name}(${list}) as out`, Object.values(args), account);
      return code === undefined ? { out: rows[0]!.out } : { code };
    });
