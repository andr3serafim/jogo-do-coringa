// Sementes do E2E que um teste de unidade também confere (sem o Playwright: o Vitest importa este arquivo).

/**
 * O treino em que a janela da Ressurreição (ponto 16) abre para o jogador cedo (rodada `RESURRECTION_E2E_ROUND`), jogando como o
 * `playOnce` (`helpers.ts`). Conferida por `test/model/resurrection-seed.test.ts`, que diz como procurar outra. Com as especiais no
 * Equipar do começo (regras 19), a `e2e-quadra-95` (rodada 4) deixou de valer, e nenhuma das 400 primeiras abre antes da rodada 6.
 */
export const RESURRECTION_E2E_SEED = 'e2e-quadra-47';
export const RESURRECTION_E2E_ROUND = 6;

/**
 * Os treinos em que o jogador, sem a iniciativa e jogando como o `playOnce`, forma uma trinca roubando com o Ás na rodada `round`, a primeira de
 * Ataque: a Compra extra (regras 20) de ponta a ponta, no `extra-draw.spec.ts`. Conferidos por `test/model/extra-draw-seed.test.ts`, que diz como
 * procurar outros. Um compra uma numérica (você escolhe a fileira); o outro, uma Q (vai sozinha aos Bônus de defesa).
 */
export const EXTRA_DRAW_E2E = {
  numeric: { seed: 'e2e-trinca-28', round: 3, ace: 'b2-espadas-A', target: 'b1-paus-10', trio: ['b2-ouros-10', 'b2-espadas-10', 'b1-paus-10'], drawn: 'b2-espadas-3' },
  special: { seed: 'e2e-trinca-115', round: 3, ace: 'b1-paus-A', target: 'b2-copas-3', trio: ['b1-copas-3', 'b2-ouros-3', 'b2-copas-3'], drawn: 'b1-espadas-Q' },
} as const;
