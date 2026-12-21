// Sementes do E2E que um teste de unidade também confere (sem o Playwright: o Vitest importa este arquivo).

/**
 * O treino em que a janela da Ressurreição (ponto 16) abre para o jogador cedo (rodada `RESURRECTION_E2E_ROUND`), jogando como o
 * `playOnce` (`helpers.ts`). Conferida por `test/model/resurrection-seed.test.ts`, que diz como procurar outra. Com as especiais no
 * Equipar do começo (regras 19), a `e2e-quadra-95` (rodada 4) deixou de valer, e nenhuma das 400 primeiras abre antes da rodada 6.
 */
export const RESURRECTION_E2E_SEED = 'e2e-quadra-47';
export const RESURRECTION_E2E_ROUND = 6;
