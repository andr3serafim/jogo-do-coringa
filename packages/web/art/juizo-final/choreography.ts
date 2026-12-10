// A coreografia da cinemática do Juízo Final (spec 2026-12-09 §5.1): o que cada parte faz em cada instante, em ms desde o começo do
// VÍDEO. Puro e sem Three.js: a cena (`scene.ts`) lê daqui. O Lusacan anima "em dois" (uma pose a cada 2 quadros); a câmera, o portal,
// a chama e o acabamento andam em 24.
import { CUTS, FINAL_JUDGMENT, FINAL_JUDGMENT_FPS, FINAL_JUDGMENT_FRAMES, type Cut } from '../../src/model/final-judgment.ts';
import type { LusacanPose } from './lusacan.ts';

/** Um instante da cena no relógio do vídeo. */
const at = (sceneMs: number) => sceneMs - FINAL_JUDGMENT.videoAt;

/** Os instantes do vídeo (ms desde o quadro 0). */
export const VIDEO = {
  /** Cada K pousa no losango. */
  kings: FINAL_JUDGMENT.kingsAt.map(at),
  /** Os fios de luz ligam os K, depois o anel de runas se desenha. */
  threads: at(FINAL_JUDGMENT.kingsAt[3]),
  /** O miolo rasga. */
  portal: at(FINAL_JUDGMENT.portalAt),
  /** O Lusacan atravessa o portal. */
  emerge: at(FINAL_JUDGMENT.emergeAt),
  /** O plano de poder (o quadro de estilo aprovado e o quadro parado). */
  power: at(FINAL_JUDGMENT.emergeAt + 600),
  roar: at(FINAL_JUDGMENT.roarAt),
  breath: at(FINAL_JUDGMENT.breathAt),
  /** A chama chega à câmera: a inversão do palco. */
  hit: at(FINAL_JUDGMENT.hitAt),
  /** O último quadro. */
  last: ((FINAL_JUDGMENT_FRAMES - 1) * 1000) / FINAL_JUDGMENT_FPS,
} as const;

/** A chama se desfaz e o quadro escurece até o preto, do começo do esmaecimento ao último quadro. */
export const DISSOLVE_MS = 4_130;
/** A abertura: do preto ao céu. */
const FADE_IN_MS = 210;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** De 0 a 1 entre `from` e `to` (ms), com a curva `ease`. */
const span = (ms: number, from: number, to: number, ease: (x: number) => number = (x) => clamp01(x)) => ease((ms - from) / (to - from));

/** O instante da pose que vale em `ms`, com o personagem "em dois": os quadros 2k e 2k + 1 mostram a mesma pose. */
export function onTwos(ms: number, fps: number): number {
  const frame = Math.floor((ms * fps) / 1000 + 1e-6);
  return (Math.floor(frame / 2) * 2 * 1000) / fps;
}

/**
 * A pose do Lusacan em `ms` (em dois). Sai do portal inclinado para a frente (a cabeça primeiro) e se apruma até o plano de poder; as
 * asas abrem depois de passar do portal; os olhos acendem logo antes da pose segurada. O rugido joga a cabeça para trás e abre a
 * mandíbula, e as runas chegam ao máximo em sequência; no sopro, a cabeça volta para a frente de boca aberta.
 */
export function poseAt(ms: number): LusacanPose {
  const t = onTwos(ms, FINAL_JUDGMENT_FPS);
  const { emerge, power, roar, breath } = VIDEO;
  const back = span(t, roar, roar + 100, easeOutCubic) * (1 - span(t, breath - 60, breath, easeOutCubic));
  return {
    emerge: span(t, emerge, power, easeOutCubic),
    wings: span(t, emerge + 300, power, easeOutCubic),
    jaw: span(t, roar, roar + 80, easeOutCubic),
    headBack: back,
    eyes: span(t, power - 150, power, easeOutCubic),
    runes: span(t, roar + 50, breath - 50),
  };
}

/** O enquadramento de cada corte: o 16:9 em plano aberto; o 9:16 mais afastado em ângulo, para o losango caber na largura. */
const FRAMING: Record<Cut, { fov: number; z: number }> = {
  '16x9': { fov: 35, z: 20 },
  '9x16': { fov: 54, z: 21 },
};
/** A câmera baixa olha para o meio do losango, um pouco acima. */
const CAMERA_Y = -0.6;
const TARGET_Y = 1.8;

/** Um número de 0 a 1 por quadro (o tremor da câmera): sempre o mesmo para o mesmo quadro. */
const shakeOf = (frame: number, salt: number) => {
  const x = Math.sin(frame * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** A câmera em `ms`: avança devagar o vídeo inteiro e treme no rugido (em 24). */
export function cameraAt(ms: number, cut: Cut): { position: [number, number, number]; target: [number, number, number]; fov: number } {
  const { fov, z } = FRAMING[cut];
  const push = 1.2 * clamp01(ms / 4_600);
  const frame = Math.round((ms * FINAL_JUDGMENT_FPS) / 1000);
  const shake = 0.14 * span(ms, VIDEO.roar, VIDEO.roar + 80) * (1 - span(ms, VIDEO.roar + 200, VIDEO.breath));
  const dx = shake > 0 ? shake * (shakeOf(frame, 1) - 0.5) : 0;
  const dy = shake > 0 ? shake * (shakeOf(frame, 2) - 0.5) : 0;
  return { position: [dx, CAMERA_Y + dy, z - push], target: [dx, TARGET_Y + dy, 0], fov };
}

/** O raio do redemoinho aberto para o Lusacan passar e o de repouso (escondido atrás do corpo no plano de poder). */
export const PORTAL_WIDE = 3.2;
export const PORTAL_REST = 1.8;

export interface PortalMoment {
  /** Os fios de luz de um K ao outro: 0 nada … 1 inteiros; depois somem (`threadsFade`). */
  threads: number;
  threadsFade: number;
  /** O anel de runas desenhado em varredura: 0 … 1. */
  ring: number;
  /** O raio do redemoinho (0 fechado). */
  radius: number;
  /** Quanto tempo desde que o miolo rasgou (as faíscas), em ms; negativo antes. */
  tearMs: number;
}

export function portalAt(ms: number): PortalMoment {
  const { threads, portal, emerge, power } = VIDEO;
  const open = span(ms, portal, portal + 350, easeOutCubic);
  const close = span(ms, emerge + 450, power, easeInOut);
  return {
    threads: span(ms, threads, threads + 150, easeOutCubic),
    threadsFade: span(ms, threads + 200, portal + 100),
    ring: span(ms, threads + 100, portal + 50, easeInOut),
    radius: lerp(PORTAL_WIDE * open, PORTAL_REST, close),
    tearMs: ms - portal,
  };
}

export interface FinishMoment {
  /** O quadro todo multiplicado: 0 preto … 1 a cena. */
  fade: number;
  /** As linhas de velocidade do rugido: 0 … 1. */
  speedLines: number;
}

/** O acabamento: abre do preto, fecha no preto; as linhas de velocidade nascem no rugido e somem sob a chama. */
export function finishAt(ms: number): FinishMoment {
  return {
    fade: span(ms, 0, FADE_IN_MS) * (1 - span(ms, DISSOLVE_MS, VIDEO.last)),
    speedLines: span(ms, VIDEO.roar, VIDEO.roar + 80) * (1 - span(ms, VIDEO.breath + 100, VIDEO.hit - 100)),
  };
}

/** A proporção de cada corte (para quem projeta na tela). */
export const aspectOf = (cut: Cut) => CUTS[cut].w / CUTS[cut].h;
