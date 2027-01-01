// O que um convite passa de uma tela a outra. Mora na memória do módulo, como o `challenge-intent.ts`: recarregar a página o apaga.

/** A sala que nasceu sem o aviso chegar ao amigo. */
let untold: { room: string; nickname: string } | null = null;

export function noteUntold(room: string, nickname: string): void {
  untold = { room, nickname };
}

/** O amigo que não foi avisado desta sala. */
export const untoldOf = (room: string): string | null => (untold?.room === room ? untold.nickname : null);

/** Nos testes. */
export function forgetUntold(): void {
  untold = null;
}
