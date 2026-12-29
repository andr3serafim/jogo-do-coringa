// Os pedidos do painel ao banco. Só a tela `/painel` os faz, e por isso não entram no JavaScript inicial. Nenhum rejeita.
//
// Quem decide é o banco, e a tela precisa saber qual das quatro coisas aconteceu: feito, recusado (e por quê), sem permissão, ou sem resposta.
import { parseHistory, parsePlayer, parsePlayers, type Draft, type History, type Player, type PlayersPage } from '../model/admin.ts';
import { BLOCKED_CODE, bankCode, type AccountController, type AuthPort } from './account.ts';
import { limited } from './limited.ts';

export type Deed =
  | { kind: 'send'; player: string; letter: Draft }
  | { kind: 'undo'; player: string; letter: string }
  | { kind: 'block'; player: string; reason: string }
  | { kind: 'unblock'; player: string };

/**
 * A lista é fechada: qualquer outro código é falta de resposta, e o pedido pode ser repetido. Sem rede, o cliente do Supabase devolve o código
 * vazio, e com a sessão vencida, `PGRST303`: nenhum dos dois quer dizer que o banco disse não.
 */
const REFUSALS = ['P0002', 'NMAIL', '55000', '22023', '23505'] as const;
/** `P0002`: a conta (ou a carta) não existe. `NMAIL`: a conta está bloqueada. `55000`: os guizos estão desligados. */
export type Refusal = (typeof REFUSALS)[number];

/** Não administra, ou administrava e foi bloqueado. */
const HIDDEN: readonly (string | null)[] = ['42501', BLOCKED_CODE];

export type Answer<T> =
  | { kind: 'done'; value: T }
  | { kind: 'refused'; code: Refusal }
  /** Para esta conta, o painel não existe. */
  | { kind: 'hidden' }
  /** Sem resposta que sirva, ou a conta mudou no caminho. O banco pode ter feito o que se pediu. */
  | { kind: 'silent' };

async function ask<T>(controller: AccountController, action: (port: AuthPort) => Promise<unknown>, parse: (value: unknown) => T | null): Promise<Answer<T>> {
  const owner = controller.getSnapshot()?.id;
  if (owner === undefined) return { kind: 'silent' };
  const same = () => controller.getSnapshot()?.id === owner;
  try {
    const request = controller.run((port) => {
      // O banco responde por quem está na conta neste instante, e o cliente pode ter demorado a chegar.
      if (!same()) throw new Error('a conta mudou');
      return action(port);
    });
    const value = parse(await limited(request));
    return value === null || !same() ? { kind: 'silent' } : { kind: 'done', value };
  } catch (error) {
    if (!same()) return { kind: 'silent' };
    const code = bankCode(error);
    if (HIDDEN.includes(code)) return { kind: 'hidden' };
    const refusal = REFUSALS.find((known) => known === code);
    return refusal === undefined ? { kind: 'silent' } : { kind: 'refused', code: refusal };
  }
}

/** As contas da página `page`, a partir de 1. */
export const askPlayers = (controller: AccountController, page: number): Promise<Answer<PlayersPage>> => ask(controller, (port) => port.adminPlayers(page), parsePlayers);

export const askHistory = (controller: AccountController): Promise<Answer<History>> => ask(controller, (port) => port.adminHistory(), parseHistory);

function act(port: AuthPort, deed: Deed): Promise<unknown> {
  switch (deed.kind) {
    case 'send':
      return port.adminSend(deed.player, deed.letter);
    case 'undo':
      return port.adminUndo(deed.letter);
    case 'block':
      return port.adminBlock(deed.player, deed.reason);
    case 'unblock':
      return port.adminUnblock(deed.player);
  }
}

/** Manda ou desfaz uma carta, bloqueia ou desbloqueia. A resposta é a conta como ficou. Repetir o mesmo `deed` nunca faz duas vezes. */
export const askDeed = (controller: AccountController, deed: Deed): Promise<Answer<Player>> => ask(controller, (port) => act(port, deed), parsePlayer);
