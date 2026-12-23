// Sementes do E2E que um teste de unidade também confere (sem o Playwright: o Vitest importa este arquivo).

/**
 * O treino em que a janela da Ressurreição (ponto 16) abre para o jogador cedo (rodada `RESURRECTION_E2E_ROUND`), jogando como o
 * `playOnce` (`helpers.ts`). Conferida por `test/model/resurrection-seed.test.ts`, que diz como procurar outra. Com as especiais no
 * Equipar do começo (regras 19), a `e2e-quadra-95` (rodada 4) deixou de valer, e nenhuma das 400 primeiras abre antes da rodada 6.
 */
export const RESURRECTION_E2E_SEED = 'e2e-quadra-47';
export const RESURRECTION_E2E_ROUND = 6;

/**
 * Os treinos da Compra extra (regras 20 a 23) de ponta a ponta, no `extra-draw.spec.ts`: o jogador, sem a iniciativa e jogando como o `playOnce`,
 * chega ao turno da rodada `round`. No `steal`, rouba com o Ás a numérica que fecha a trinca e compra outra numérica. No `equip`, a trinca nasceu no
 * Equipar da rodada anterior, que já ativou a compra (regras 23), e a carta é um J ou uma Q, que vai sozinha aos Bônus. Conferidos por
 * `test/model/extra-draw-seed.test.ts`, que diz como procurar outros.
 */
export const EXTRA_DRAW_E2E = {
  steal: { seed: 'e2e-trinca-28', round: 3, ace: 'b2-espadas-A', target: 'b1-paus-10', trio: ['b2-ouros-10', 'b2-espadas-10', 'b1-paus-10'], drawn: 'b2-espadas-3' },
  equip: { seed: 'e2e-trinca-221', round: 5, trio: ['b1-ouros-7', 'b2-ouros-7', 'b2-paus-7'], drawn: 'b1-ouros-Q' },
} as const;
