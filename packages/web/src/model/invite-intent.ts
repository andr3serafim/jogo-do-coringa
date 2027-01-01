// O que um convite passa de uma tela a outra. Mora na memória do módulo, como o `challenge-intent.ts`: recarregar a página o apaga.

import type { Friend } from './friends.ts';
import type { Invite } from './invites.ts';

/** "Aceitar": o convite, e como estava a sala dele quando a pessoa tocou. */
export interface Acceptance {
  invite: Invite;
  standing: 'open' | 'closed';
}

let accepting: Acceptance | null = null;

/** Quem leva a pessoa à sala diz antes que ela já aceitou. */
export function requestAccept(invite: Invite, standing: Acceptance['standing']): void {
  accepting = { invite, standing };
}

/** O convite aceito para esta sala. Ler não o gasta: o modo estrito monta a tela duas vezes. */
export const pendingAccept = (room: string): Acceptance | null => (accepting?.invite.room === room ? accepting : null);

/** Quando a sala já o leu: voltar a ela depois é pelo link, como sempre. */
export function forgetAccept(): void {
  accepting = null;
}

/** Quem a janela de `/amigos` abre perguntando se é para desafiar. */
let rival: Pick<Friend, 'id' | 'nickname'> | null = null;

export function requestRival(friend: Pick<Friend, 'id' | 'nickname'>): void {
  rival = { id: friend.id, nickname: friend.nickname };
}

export const pendingRival = (): Pick<Friend, 'id' | 'nickname'> | null => rival;

export function forgetRival(): void {
  rival = null;
}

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
