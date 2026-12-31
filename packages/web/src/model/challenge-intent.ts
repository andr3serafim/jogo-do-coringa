// O desafio que passa do fim de uma partida à sala nova (spec 2026-12-28-convite-amigo §3.6): "Desafiar outro amigo" leva a Jogar online, que cria
// a sala, e a Sala de espera manda o convite com a vantagem. Mora na memória do módulo, como o `queue-intent.ts`: recarregar não cria sala de novo.

/** `comeback`: por quanto a pessoa perdia na partida que virou; `null` sem virada. */
export interface Challenge {
  comeback: number | null;
}

let pending: Challenge | null = null;
let told: { code: string; comeback: number } | null = null;

/** Quem leva a pessoa a `/jogar` para desafiar alguém diz antes. */
export function requestChallenge(challenge: Challenge): void {
  pending = challenge;
}

/** O desafio pedido. Ler não o gasta: o modo estrito monta a tela duas vezes. */
export function pendingChallenge(): Challenge | null {
  return pending;
}

/** Quando Jogar online já o leu, e nos testes. */
export function forgetChallenge(): void {
  pending = null;
}

/** A sala do desafio nasceu: o convite dela conta a virada. */
export function keepComeback(code: string, { comeback }: Challenge): void {
  told = comeback === null ? null : { code, comeback };
}

export function comebackOf(code: string): number | null {
  return told?.code === code ? told.comeback : null;
}
