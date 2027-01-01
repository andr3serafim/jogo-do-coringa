// Uma sala nova, com o assento de quem a cria já guardado. Jogar online e o desafio a um amigo passam por aqui.
import { DEFAULT_LOOK } from '@coringa/protocol';
import { sentLook } from '../model/looks.ts';
import { loadPrefs, saveSeat, type KeyValueStore } from '../model/storage.ts';
import type { AccountController } from './account.ts';
import type { RoomApi } from './room-api.ts';

export interface RoomDeps {
  api: RoomApi;
  store: KeyValueStore;
  controller: AccountController | null;
}

/** Devolve o código. `novice`: quem nunca jogou, que vê as dicas na mesa. Rejeita se a sala não nasceu. */
export async function openRoom({ api, store, controller }: RoomDeps, nickname: string, hp: number, novice: boolean): Promise<string> {
  // Fora do padrão, a aparência das Opções vai junto (fatia 3, H1); no padrão, a chamada é a de antes.
  const look = sentLook(loadPrefs(store).look ?? DEFAULT_LOOK);
  // De quem é o assento: a conta de quando o pedido saiu, que é a que o servidor vê.
  const owner = controller?.getSnapshot()?.id ?? null;
  const { code, token, playerId } = await (novice ? api.create(nickname, hp, look, true) : look === undefined ? api.create(nickname, hp) : api.create(nickname, hp, look));
  saveSeat(store, code, { token, playerId, nickname, owner, ...(novice ? { guided: true } : {}) });
  return code;
}
