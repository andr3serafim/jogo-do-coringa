// Sementes do E2E que um teste de unidade também confere (sem o Playwright: o Vitest importa este arquivo).

/**
 * O treino em que a janela da Ressurreição (ponto 16) abre para o jogador cedo (rodada `RESURRECTION_E2E_ROUND`), jogando como o
 * `playOnce` (`helpers.ts`). Conferida por `test/model/resurrection-seed.test.ts`, que diz como procurar outra. Com as especiais no
 * Equipar do começo (regras 19), a `e2e-quadra-95` (rodada 4) deixou de valer, e nenhuma das 400 primeiras abre antes da rodada 6.
 */
export const RESURRECTION_E2E_SEED = 'e2e-quadra-47';
export const RESURRECTION_E2E_ROUND = 6;

/**
 * Os treinos da Compra extra (regras 20 a 24) de ponta a ponta, no `extra-draw.spec.ts`: o jogador, sem a iniciativa e jogando como o `playOnce`,
 * chega à rodada `round`. No `steal`, rouba com o Ás a numérica que fecha a trinca e compra outra numérica. No `equip`, a trinca nasce no Equipar
 * da rodada, que abre a janela na hora (regras 24), e a carta é um J ou uma Q, que vai sozinha aos Bônus. Conferidos por
 * `test/model/extra-draw-seed.test.ts`, que diz como procurar outros.
 */
export const EXTRA_DRAW_E2E = {
  steal: { seed: 'e2e-trinca-28', round: 3, ace: 'b2-espadas-A', target: 'b1-paus-10', trio: ['b2-ouros-10', 'b2-espadas-10', 'b1-paus-10'], drawn: 'b2-espadas-3' },
  equip: { seed: 'e2e-trinca-221', round: 4, trio: ['b1-ouros-7', 'b2-ouros-7', 'b2-paus-7'], drawn: 'b1-ouros-Q' },
} as const;

/**
 * O treino com os efeitos ligados (`?efeitos`, só no build do E2E) em que o jogador, jogando como o `playOnce`, chega à vez dele na rodada
 * `round` com o par do Veneno na mão e o oponente ainda são. Conferido por `test/model/effects-seed.test.ts`, que diz como procurar outro.
 */
export const EFFECTS_E2E = { seed: 'e2e-efeito-3', round: 3, ace: 'b1-paus-A', jack: 'b1-espadas-J' } as const;
