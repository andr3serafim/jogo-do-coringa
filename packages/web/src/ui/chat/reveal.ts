/** Traz a conversa à tela, se ela rolou para fora com os campos da mesa ou com o lobby. O jsdom não tem `scrollIntoView`. */
export function revealTalk(): void {
  document.querySelector('[data-conversa]')?.scrollIntoView?.({ block: 'nearest' });
}
