// O Juízo Final (spec 2026-12-09 §5.1, §6.3): os 4 K abrem um portal, dele sai o Lusacan, e o sopro dele acaba a partida. A
// cinemática é um vídeo de 4,6 s renderizado fora do jogo (`art/juizo-final/`), tocado em tela cheia dentro dos 5,8 s da cena
// (`SCENE_MS.Exodia`); depois dele, na mesa, a vida do perdedor escorre e o retrato racha. É a fonte única dos instantes: a
// renderização, a linha do tempo (a inversão), o som e a cena leem daqui. Puro: sem React nem DOM.

/** A cinemática anda a 24 quadros por segundo, como as de anime. */
export const FINAL_JUDGMENT_FPS = 24;
/** Quantos quadros o vídeo tem. */
export const FINAL_JUDGMENT_FRAMES = 110;
/** A duração do vídeo, em ms. */
export const FINAL_JUDGMENT_VIDEO_MS = Math.round((FINAL_JUDGMENT_FRAMES * 1000) / FINAL_JUDGMENT_FPS);

/** Uma Guarda com tantos K pede o vídeo (spec §6.2; 2 K, decisão do autor em 2026-12-09). */
export const FINAL_JUDGMENT_PREFETCH_GUARD = 2;
/** Os tetos de peso da spec (§6.3), em unidades decimais: o roteiro de renderização e o teste dos arquivos versionados usam estes. */
export const FINAL_JUDGMENT_MAX_VIDEO_BYTES = 1_200_000;
export const FINAL_JUDGMENT_MAX_POSTER_BYTES = 120_000;
/**
 * O H.264 dos MP4, como o navegador o pergunta (`canPlayType`): perfil High (64), nível 4.0 (28). O roteiro de renderização grava
 * com `-level:v 4.0`; um arquivo de nível maior faria o navegador dizer que toca e depois falhar.
 */
export const FINAL_JUDGMENT_CODEC = 'avc1.640028';

/** Os instantes do Juízo Final, em ms desde o começo da cena. */
export interface FinalJudgmentMoments {
  /** O vídeo começa (a cortina cheia já subiu). */
  videoAt: number;
  /** Cada K pousa no losango. */
  kingsAt: readonly [number, number, number, number];
  /** O portal rasga. */
  portalAt: number;
  /** O Lusacan sai do portal. */
  emergeAt: number;
  /** O rugido: a mandíbula abre e a chama carrega. */
  roarAt: number;
  /** O nome carimba. */
  titleAt: number;
  /** O sopro sai da boca. */
  breathAt: number;
  /** A chama chega à câmera: a inversão. */
  hitAt: number;
  /** O vídeo acaba: a cortina cheia passa à de baixo do placar. */
  videoEnd: number;
  /** A vida do perdedor escorre. */
  drainAt: number;
  /** O retrato do perdedor racha. */
  crackAt: number;
}

const VIDEO_AT = 220;

export const FINAL_JUDGMENT: FinalJudgmentMoments = {
  videoAt: VIDEO_AT,
  kingsAt: [420, 570, 720, 870],
  portalAt: 1_120,
  emergeAt: 1_620,
  roarAt: 2_620,
  titleAt: 2_720,
  breathAt: 3_120,
  hitAt: 3_470,
  videoEnd: VIDEO_AT + FINAL_JUDGMENT_VIDEO_MS,
  drainAt: 5_000,
  crackAt: 5_500,
};

/** O quadro parado (a reserva e o movimento reduzido): o plano de poder, asas abertas, antes da chama. */
export const FINAL_JUDGMENT_POSTER_FRAME = Math.round(((FINAL_JUDGMENT.emergeAt + 600 - VIDEO_AT) * FINAL_JUDGMENT_FPS) / 1000);

/** Os dois cortes da cinemática: deitado e em pé. */
export type Cut = '16x9' | '9x16';

export const CUTS: Readonly<Record<Cut, { w: number; h: number }>> = {
  '16x9': { w: 1280, h: 720 },
  '9x16': { w: 720, h: 1280 },
};

/** O corte da janela: deitada ou quadrada, 16:9; em pé, 9:16. */
export function cutFor(width: number, height: number): Cut {
  return width >= height ? '16x9' : '9x16';
}

/** O tempo dentro do vídeo, em s, no instante `sceneMs` da cena: preso entre o começo e o fim do vídeo. */
export function videoTimeAt(sceneMs: number): number {
  const ms = Math.min(Math.max(sceneMs - VIDEO_AT, 0), FINAL_JUDGMENT_VIDEO_MS);
  return ms / 1000;
}
