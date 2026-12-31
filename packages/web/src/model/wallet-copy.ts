// Os textos da Carta do dia e da mochila, os do protótipo aprovado em 27/12/2026 (`docs/superpowers/specs/2026-12-27-guizos-e-carta-direcoes/`). Só a
// Jornada os importa: no `progress-copy.ts`, que é do JavaScript inicial, eles pesariam nele.
import { nameOf } from './achievements-copy.ts';
import { coinsText, movedItems, ownedItems, prizeText, type Item } from './items.ts';
import type { Prize, Worn } from './progress.ts';
import { levelText } from './progress-copy.ts';
import type { Move, SlotState, Wallet } from './wallet.ts';

export const CARD_TITLE = 'Carta do dia';
export const TURN_LABEL = 'Virar a carta';
export const CARD_TEXT = 'Uma por dia. Faltar não perde nada: você continua de onde parou.';
export const TURNED_TEXT = 'A de hoje você já virou. Volte amanhã para virar a próxima.';
export const OFFLINE_TEXT = 'Sem conexão agora. A carta continua sua, e nada se perdeu.';
/** A tela estava velha: outra aba ou outro aparelho virou a carta que ela mostrava, e já há outra. */
export const MOVED_TEXT = 'A fila já tinha andado. A carta de hoje é esta.';
export const WALLET_LOADING_TEXT = 'Buscando os seus guizos…';
export const NO_WALLET_TEXT = 'Não deu para buscar os seus guizos agora. O que você ganhou está guardado.';
export const CARD_ONLY_TEXT = 'Só sai daqui.';

const STATES: Record<SlotState, string> = { virada: 'virada', agora: 'virada hoje', hoje: 'pronta para virar', fechada: 'fechada' };

/** Uma carta da fila para quem ouve a tela. Um prêmio que a web não conhece segue sem nome. */
export const slotText = (index: number, prize: Prize, state: SlotState): string =>
  `Carta ${index + 1}: ${prizeText(prize) || 'um prêmio'}, ${STATES[state]}`;

/** Depois de virar. `last`: era a última da fila. */
export function turnedText(prize: Prize, last: boolean): string {
  const next = last ? 'Amanhã a fila recomeça.' : 'Volte amanhã para virar a próxima.';
  const text = prizeText(prize);
  if (text === '') return next;
  const kept = ownedItems(prize.items).length === 0 ? '' : prize.coins === 0 ? ' já está na sua mochila' : ', que já está na sua mochila';
  return `${prize.coins === 0 ? text.charAt(0).toUpperCase() + text.slice(1) : `+${text}`}${kept}. ${next}`;
}

/** O prêmio extra: o nome do item, ou quantos guizos a mais; vazio se nada nele se conhece. */
export const bonusTitle = (prize: Prize): string => ownedItems(prize.items)[0]?.item.name ?? (prize.coins === 0 ? '' : `Mais ${coinsText(prize.coins)}`);

export const BAG_TITLE = 'Mochila';
export const EMPTY_BAG_TEXT = 'Os prêmios que não são guizos também ficam aqui.';
/** Embaixo do nome de um item. */
export const itemNote = ({ id, kind }: Item, worn: Worn): string =>
  kind === 'egg' ? 'Por enquanto, fechado.' : worn[kind] === id ? 'Em uso.' : 'Na sua coleção.';
export const LOG_TITLE = 'Por onde andaram os guizos';
export const nextLevelText = (level: number): string => `Ao chegar ao nível ${level}`;

/** As linhas do extrato: o que mexeu no saldo, e o presente que só pôs ou tirou um item. O do nível que só deu um item aparece na mochila. */
export const shownMoves = (log: readonly Move[]): Move[] =>
  log.filter(({ reason, coins, items }) => coins !== 0 || (reason === 'GIFT' && movedItems(items).length > 0));

export function moveTitle({ reason, level, won, coins, items, achievement }: Move): string {
  switch (reason) {
    case 'GAME':
      return won === null ? 'Partida' : won ? 'Vitória' : 'Derrota';
    case 'LEVEL':
      return level === null ? 'Nível' : levelText(level);
    case 'CARD':
      return CARD_TITLE;
    case 'ACHIEVEMENT': {
      const name = achievement === null ? null : nameOf(achievement.id);
      return name === null ? 'Conquista' : `Conquista: ${name}`;
    }
    case 'BUY': {
      const [item] = movedItems(items);
      return item === undefined ? 'Compra' : `Compra: ${item.name}`;
    }
    case 'GIFT': {
      const names = movedItems(items).map(({ name }) => name);
      const title = coins < 0 || Object.values(items).some((amount) => amount < 0) ? 'Acerto' : 'Presente';
      return names.length === 0 ? title : `${title}: ${names.join(', ')}`;
    }
  }
}

export const worthNote = ({ hp }: Wallet['worth']): string =>
  `${hp === 0 ? '' : `Na vitória, mais 1 guizo a cada ${hp} de vida que sobrar. `}O treino não dá guizos, mas o nível que ele dá, sim.`;
