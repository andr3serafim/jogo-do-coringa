// O "Usar agora" da loja, que passa à coleção: é ela que faz a troca, para já abrir com a compra em uso e avisar se não se guardou. Mora na memória do
// módulo, como a intenção de buscar: recarregar a página a apaga.
import type { WearSlot } from '../../app/account.ts';

interface Intent {
  /** A conta de quem pediu. */
  owner: string;
  slot: WearSlot;
  item: string;
}

let intent: Intent | null = null;

export function requestWear(next: Intent): void {
  intent = next;
}

/** Uma vez só. O que outra conta pediu não vale, e se perde. */
export function takeWear(owner: string): Intent | null {
  const taken = intent;
  intent = null;
  return taken?.owner === owner ? taken : null;
}

/** A pessoa escolheu outra coisa antes de a coleção abrir. */
export function forgetWear(): void {
  intent = null;
}
