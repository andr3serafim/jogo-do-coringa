// O pedido de trocar a moldura ou o título em uso. Só a coleção o faz, e por isso não entra no JavaScript inicial.
import { parseWorn, type Worn } from '../model/progress.ts';
import { isRecord } from '../model/storage.ts';
import type { AccountController, WearSlot } from './account.ts';
import { ask } from './ask.ts';

/** O que a pessoa passou a usar. Não rejeita: `null` é sem resposta, ou a conta que mudou no caminho. */
export const askWear = (controller: AccountController, slot: WearSlot, item: string | null): Promise<Worn | null> =>
  ask(controller, (port) => port.wear(slot, item), (value) => (isRecord(value) ? parseWorn(value) : null));
