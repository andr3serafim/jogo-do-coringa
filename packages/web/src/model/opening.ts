// A abertura com os decks (spec 2026-12-22-busca-casual §2.4): na partida 1 de toda sala online, os dois lados se apresentam antes da mesa.
// Puro: só os tempos, as pistas de som, as cartas do leque e os textos. O componente (`ui/opening/Opening.tsx`) entrega estes números ao CSS
// como variáveis: quem muda o ritmo muda aqui, e só aqui. O total é do protocolo (`OPENING_MS`), porque o servidor o soma ao relógio.
//
// Não confundir com a intro do Início (`model/intro.ts`), que no CSS e no som se chama "abertura": esta é a "peleja".
import type { Rank } from '@coringa/engine';
import { OPENING_MS, type DeckId, type Look } from '@coringa/protocol';
import { DECK_LABEL, RACE_LABEL } from '../looks/catalog.ts';
import { itemOf } from './items.ts';
import type { Cue } from './sound.ts';
import { TABLE_MOTION } from './table-motion.ts';
import { rankLevelText } from './progress-copy.ts';

/** Os instantes (`…At`) e as durações (`…Ms`) da cena, em ms desde que ela aparece. */
export const OPENING = {
  /** Os dois panos fecham a tela. */
  clothMs: 420,
  railAt: 340,
  railMs: 260,
  /** As cartas chegam de costas, uma a uma, e viram; o seu lado vem `myLagMs` depois. */
  cardsAt: 460,
  cardStepMs: 90,
  cardFlyMs: 420,
  cardFlipMs: 640,
  myLagMs: 110,
  nameAt: 1350,
  nameMs: 320,
  deckAt: 1600,
  deckMs: 260,
  /** Os dois Coringas recuam, avançam e batem no meio (`impactAt`), e voltam ao leque. */
  clashAt: 2350,
  impactAt: 2900,
  clashEndAt: 3250,
  /** As outras quatro se espalham com a batida. */
  scatterMs: 500,
  sparkMs: 460,
  shakeAt: 2905,
  shakeMs: 260,
  bannerAt: 3050,
  bannerMs: 200,
  bannerTextAt: 3140,
  bannerTextMs: 300,
  /** Tudo sai, e a mesa abre no fim. */
  leaveAt: 4050,
  leaveMs: 330,
  leaveTextMs: 220,
  bannerTextOutAt: 4060,
  bannerTextOutMs: 90,
  bannerOutAt: 4120,
  bannerOutMs: 200,
  total: OPENING_MS,
} as const;

/** Com movimento reduzido: um quadro parado, sem som. Menor que `OPENING_MS`, então o relógio nunca corre atrás dele. */
export const OPENING_REDUCED_MS = 2_600;

/** Da pista `carta` à batida do pouso dela (o sintetizador a põe depois do recuo e da mola da mesa). */
export const cardLandDelayMs = TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs;

export interface OpeningPlan {
  variant: 'full' | 'still';
  total: number;
  /** As pistas de som, cada uma no instante dela. */
  cues: readonly { at: number; cue: Cue }[];
}

/** O que a abertura faz no tempo; `reduced` é o movimento reduzido. */
export function openingPlan(reduced: boolean): OpeningPlan {
  if (reduced) return { variant: 'still', total: OPENING_REDUCED_MS, cues: [] };
  const cues: { at: number; cue: Cue }[] = [
    { at: OPENING.clothMs - 20, cue: 'peleja-pano' },
    { at: OPENING.impactAt - 10, cue: 'peleja-choque' },
  ];
  for (const lag of [0, OPENING.myLagMs]) {
    for (let i = 0; i < 5; i += 1) {
      cues.push({ at: OPENING.cardsAt + lag + i * OPENING.cardStepMs + OPENING.cardFlyMs - cardLandDelayMs, cue: 'carta' });
    }
  }
  return { variant: 'full', total: OPENING.total, cues: cues.sort((a, b) => a.at - b.at) };
}

/** As quatro numéricas de cada deck no leque, na ordem crescente: as que melhor o apresentam. */
const FAN: Record<DeckId, readonly [Rank, Rank, Rank, Rank]> = {
  cordel: [4, 7, 9, 10],
  bestiario: [4, 7, 9, 10],
  celestial: [2, 7, 8, 10],
  humano: [7, 8, 9, 10],
  // Sem o Anúbis (8): ao lado do Coringa Egípcio, que também é ele, o leque repetiria a figura.
  egito: [6, 7, 9, 10],
};

/** As cinco cartas do leque, da esquerda para a direita, com o Coringa no meio. O 10 fica à esquerda dele: à direita, coberto, lia-se "0". */
export function openingFan({ deck }: Look): readonly (Rank | 'WILD')[] {
  const [a, b, c, d] = FAN[deck];
  return [a, d, 'WILD', c, b];
}

/** "Celestial · Coringa Egípcio". */
export const openingLookText = ({ deck, race }: Look): string => `${DECK_LABEL[deck]} · Coringa ${RACE_LABEL[race]}`;

export const OPENING_BANNER = 'Hora do Duelo!';
export const OPENING_SKIP = 'Toque para pular';

/** Um lado da abertura. */
export interface OpeningSide {
  nickname: string;
  look: Look;
  /** O nível da conta, que o servidor pôs no assento. Falta no convidado. */
  level?: number;
  /** A moldura e o título em uso, também do assento. Sem o nível, não aparecem. */
  frame?: string;
  title?: string;
}

/** A frase única que o leitor de tela ouve: a cena é só para os olhos. */
export function openingLine(me: OpeningSide, opponent: OpeningSide): string {
  const side = ({ nickname, look, level, title }: OpeningSide) => {
    const known = level === undefined ? null : itemOf(title, 'title');
    return [nickname, ...(known === null ? [] : [known.label]), ...(level === undefined ? [] : [rankLevelText(level)]), `deck ${DECK_LABEL[look.deck]}`].join(', ');
  };
  return `${side(me)}, contra ${side(opponent)}. ${OPENING_BANNER}`;
}
