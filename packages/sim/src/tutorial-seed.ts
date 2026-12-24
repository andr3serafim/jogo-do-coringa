/**
 * A semente do tutorial (`/tutorial`): uma partida de treino de verdade, numa semente cujo começo ensina uma coisa por vez. Este arquivo
 * roda no navegador (a web importa `TUTORIAL_SEED` por `@coringa/sim/tutorial`): nada de `node:*`.
 *
 * O começo é o do motor: os dois primeiros Equipares não têm ataque no meio, e as cartas saem do monte uma a uma, a começar por quem tem a
 * iniciativa. Quem tem especial na mão compra menos (regra 15) e sai da roda antes; por isso o 2º Equipar do jogador só não depende do que o
 * bot jogou no 1º quando o bot recebeu ali no máximo uma especial. O que a partida mostra depois (o primeiro golpe tirando vida do Fácil)
 * quem confere é o teste da web, que joga as sugestões do tutorial (`packages/web/test/model/tutorial.test.ts`).
 */
import { applyAction, createGame, DEFAULT_CONFIG, type PlayerId, type SpecialKind } from '@coringa/engine';

/** Os dois assentos do treino: o mesmo par que a `LocalRoom` da web usa (`p1` é o jogador, `p2` o bot). */
const ME: PlayerId = 'p1';
const BOT: PlayerId = 'p2';

export interface TutorialDeal {
  /** Quantas numéricas `p1` recebe no 1º Equipar. */
  numericsInEquip1: number;
  /** As especiais na mão de `p1` depois da compra do 2º Equipar, sem ter jogado nenhuma, em ordem de nome. */
  handInEquip2: SpecialKind[];
  /** Quantas especiais o bot recebe no 1º Equipar: com duas ou mais, a compra do jogador no 2º muda com o que o bot jogar. */
  botSpecialsInEquip1: number;
  /** `p1` começa com a iniciativa: na rodada 3 é ele quem escolhe a ordem e ataca primeiro. */
  initiativeIsMine: boolean;
}

/** A `n`-ésima semente candidata, na ordem da procura (`pnpm sim:tutorial`). */
export function tutorialSeedAt(index: number): string {
  return `tutorial-${index}`;
}

export function tutorialDeal(seed: string): TutorialDeal {
  const created = createGame(DEFAULT_CONFIG, seed, [ME, BOT]);
  if (!created.ok) throw new Error(`configuração inválida: ${created.error.message}`);
  // O TIMEOUT do sistema equipa os dois sem pôr especial: a rodada 2 chega com a compra dela.
  const second = applyAction(created.state, 'system', { type: 'TIMEOUT' });
  if (!second.ok) throw new Error(second.error.message);
  const side = (state: typeof created.state, id: PlayerId) => state.players.find((p) => p.id === id)!;
  return {
    numericsInEquip1: side(created.state, ME).pending.length,
    handInEquip2: side(second.state, ME).hand.map((card) => card.kind).sort(),
    botSpecialsInEquip1: side(created.state, BOT).hand.length,
    initiativeIsMine: created.state.initiative === ME,
  };
}

/**
 * Uma coisa por vez: o 1º Equipar só com numéricas (as quatro), e no 2º chegam um J e um A, e mais nenhuma especial. Com a iniciativa, o
 * primeiro turno do jogador é escolher a ordem, dobrar o Ataque com o J, roubar uma carta com o A e atacar. O bot com no máximo uma especial no
 * 1º Equipar garante que essas cartas chegam, qualquer que seja a jogada dele.
 */
export function meetsTutorialCriterion({ initiativeIsMine, numericsInEquip1, handInEquip2, botSpecialsInEquip1 }: TutorialDeal): boolean {
  return initiativeIsMine && numericsInEquip1 === DEFAULT_CONFIG.cardsPerEquip && handInEquip2.join() === 'A,J' && botSpecialsInEquip1 <= 1;
}

/** A semente do tutorial: a de menor índice na ordem de `tutorialSeedAt` que cumpre `meetsTutorialCriterion` (`pnpm sim:tutorial`). */
export const TUTORIAL_SEED = 'tutorial-10';
