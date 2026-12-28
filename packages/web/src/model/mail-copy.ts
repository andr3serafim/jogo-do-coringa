// Os textos do correio (painel, §4.1). Só a tela dele os importa: no `copy.ts`, que é do JavaScript inicial, eles pesariam nele.
import { prizeText } from './items.ts';
import type { Prize } from './progress.ts';

export const MAIL_LINE = 'Recados e presentes do Jogo do Coringa.';
export const NO_LETTERS_TEXT = 'Nenhuma carta por aqui.';
export const MAIL_GUEST_TEXT = 'Entre com a sua conta para receber cartas e presentes.';
export const MAIL_LOADING_TEXT = 'Buscando as suas cartas…';
export const NO_MAIL_TEXT = 'Não deu para buscar as suas cartas agora. Nada se perdeu.';
export const NEW_LABEL = 'Nova';
export const TAKE_LABEL = 'Pegar';
export const TAKEN_LABEL = 'Recebido';
export const TAKE_FAILED_TEXT = 'Não deu para pegar agora. O presente continua seu.';
export const COINS_OFF_TEXT = 'Os guizos estão desligados agora. O presente espera por você.';
/** Um item que esta versão da web não conhece. */
export const SOME_GIFT_LABEL = 'Um presente';
export const SIGNATURE = 'Jogo do Coringa';
/** Para quem ouve a tela, depois de pegar. */
export const takenText = (prize: Prize): string => `Você recebeu ${prizeText(prize) || 'um presente'}.`;
