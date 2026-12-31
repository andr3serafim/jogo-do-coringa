// O recado que passa de uma tela de amigos à lista: quem aceita em "Adicionar", e quem remove ou bloqueia no perfil, volta a `/amigos`, e é lá que se diz o
// que aconteceu. Mora na memória do módulo, como o `wear-intent.ts`: recarregar a página o apaga.
import type { FriendNotice } from './Notice.tsx';

let pending: { owner: string; notice: FriendNotice } | null = null;

export function leaveNotice(owner: string, notice: FriendNotice): void {
  pending = { owner, notice };
}

/** O de quem está na conta. Ler não o gasta: o modo estrito monta a tela duas vezes. */
export const pendingNotice = (owner: string): FriendNotice | null => (pending?.owner === owner ? pending.notice : null);

/** A lista já o mostrou. */
export function forgetNotice(): void {
  pending = null;
}
