// A área segura da cinemática (spec 2026-12-09 §5.3): no jogo, o vídeo cobre o palco com `object-fit: cover` e as tarjas de cinema
// (`CinemaBars`, em `src/ui/scenes/SceneFrame.tsx`) entram por cima. O que importa (cabeça, chifres, olhos, peito) fica no retângulo
// que sobra em todos os palcos de referência. A prévia do ateliê o desenha como guia; o quadro renderizado não.
import type { Cut } from '../../src/model/final-judgment.ts';

/** Um retângulo em frações do quadro do vídeo (0 a 1), de cima para baixo e da esquerda para a direita. */
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** As tarjas, em fração da altura do palco (`h-[9%]` em cima, `h-[13%]` embaixo). */
const BAR_TOP = 0.09;
const BAR_BOTTOM = 0.13;

/**
 * As proporções de palco (largura ÷ altura) de referência de cada corte. 16:9 vale de 4:3 (tablet deitado) a 21:9 (ultralargo); 9:16,
 * do celular mais comprido (21:9 em pé) a 3:4 (tablet em pé). O corte é escolhido por `cutFor` (largura ≥ altura dá 16:9).
 */
const STAGES: Record<Cut, readonly number[]> = {
  '16x9': [4 / 3, 1440 / 900, 16 / 9, 1366 / 657, 2.39],
  '9x16': [9 / 21, 390 / 844, 390 / 640, 3 / 4],
};
const VIDEO: Record<Cut, number> = { '16x9': 16 / 9, '9x16': 9 / 16 };

/** O pedaço do vídeo (de proporção `video`) à vista num palco de proporção `stage`, fora das tarjas. */
export function visibleRect(video: number, stage: number): Rect {
  if (stage >= video) {
    // Mais largo: o vídeo ocupa a largura toda e perde em cima e embaixo; as tarjas medem a altura do palco.
    const f = video / stage;
    const crop = (1 - f) / 2;
    return { left: 0, right: 1, top: crop + BAR_TOP * f, bottom: crop + (1 - BAR_BOTTOM) * f };
  }
  // Mais estreito: o vídeo ocupa a altura toda e perde dos lados.
  const g = stage / video;
  return { left: (1 - g) / 2, right: (1 + g) / 2, top: BAR_TOP, bottom: 1 - BAR_BOTTOM };
}

/** O que fica à vista em todos os palcos de referência do corte. */
export function safeArea(cut: Cut): Rect {
  return STAGES[cut].map((stage) => visibleRect(VIDEO[cut], stage)).reduce((a, b) => ({
    left: Math.max(a.left, b.left),
    right: Math.min(a.right, b.right),
    top: Math.max(a.top, b.top),
    bottom: Math.min(a.bottom, b.bottom),
  }));
}
