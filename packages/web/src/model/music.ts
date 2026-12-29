// A regra da música de fundo (spec 2026-12-10-musica-de-fundo): qual faixa a partida pede. Puro: sem React, DOM nem Audio. Quem toca é o
// tocador (`sound/music.ts`), pelo controlador; quem pergunta é a mesa (`MatchMusic`), a cada batida.

/** A faixa: a calma (medieval, tranquila), a animada (a Jiga do Bobo, quando alguém chega à metade da vida) ou a tensa (a batalha, por um fio). */
export type Mood = 'calma' | 'animada' | 'tensa';
/** Toda faixa que o tocador sabe tocar: as da mesa e o tema das telas fora da partida. */
export type Track = Mood | 'menu';

/** Com a vida de um dos dois nesta fração da inicial, ou abaixo, a música anima (autor, 2026-12-29). */
export const LIVELY_AT = 0.5;
/** Abaixo desta fração, de qualquer um dos dois, a música fica tensa. */
export const TENSE_BELOW = 0.1;
/** Só se volta à faixa de antes com a vida de todos nesta fração ou acima: uma cura pequena perto do limite não fica trocando a música. */
export const CALM_FROM = 0.6;
export const LIVELY_FROM = 0.15;

/** O clima depois de `prev`, com as vidas de agora e a vida inicial `max` (`config.hp`). */
export function nextMood(prev: Mood, lives: readonly number[], max: number): Mood {
  const lowest = Math.min(...lives);
  if (lowest < max * TENSE_BELOW) return 'tensa';
  if (prev === 'tensa' && lowest < max * LIVELY_FROM) return 'tensa';
  if (lowest <= max * LIVELY_AT) return 'animada';
  if (prev !== 'calma' && lowest < max * CALM_FROM) return 'animada';
  return 'calma';
}

/** O que a contagem da vida no palco diz da batida de agora (a `LifeCount` do `Stage`). */
export interface LifeBeat {
  playing: boolean;
  done: number;
  step: number;
  total: number;
}

/**
 * A vida que a mesa mostra no fim da batida de agora: a música troca junto do golpe que aparece, e não quando o `state` chega, antes das
 * batidas. É o alvo da contagem do placar (`useCountedLife`); parado, a da `view`.
 */
export function shownLife(hp: number, life: LifeBeat): number {
  const shown = life.playing ? hp - life.total + life.done + life.step : hp;
  return Math.max(0, shown);
}

/** O volume da música que a pessoa escolhe no menu (0 a 1). O padrão é o "bem baixinho" que o autor pediu ao ouvir: só de fundo. */
export const DEFAULT_MUSIC_VOLUME = 0.5;
/** O ganho da saída da música no volume máximo: o da primeira versão, que o autor achou alto demais como padrão. */
export const MUSIC_MAX_GAIN = 0.3;

/**
 * Quanto cada faixa toca acima do volume escolhido. Na mesa a música é só fundo, para não cobrir os efeitos; fora dela o tema é a cara do jogo, e
 * soa 8 dB mais alto na mesma barra (o autor ouviu e aprovou neste volume, 2026-12-29).
 */
export const TRACK_LEVEL: Record<Track, number> = { calma: 1, animada: 1, tensa: 1, menu: 2.5 };

/**
 * O ganho da saída da música para o volume escolhido: quadrático, porque o ouvido percebe o volume em escala de razão, e uma barra linear
 * deixaria quase toda a mudança no começo. O padrão (0,5) dá 0,075; fora de 0 a 1, o valor é preso nas pontas.
 */
export function musicGain(volume: number): number {
  const v = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : DEFAULT_MUSIC_VOLUME));
  return MUSIC_MAX_GAIN * v * v;
}
