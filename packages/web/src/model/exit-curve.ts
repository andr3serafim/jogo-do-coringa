// A curva do voo da carta que sai da fileira ao cemitério (pedido do autor, 2026-12-11, "Saída 1 + 3", quadro "Saída final"): a carta
// descola subindo, tomba de leve para o lado do cemitério, arqueia e desce na pilha num movimento só, sem parar no meio e sem linha reta.
// Puro: devolve os quadros para o `element.animate` da camada de efeitos (`Leaving.tsx`), que os toca com `easing: 'linear'` (a suavização
// já está nos quadros).
import { ROW_EXIT } from './table-motion.ts';

const FRAMES = 24;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** Sobe de 0 a 1 entre `from` e `to`, com começo e fim suaves. */
const smooth = (from: number, to: number, value: number): number => {
  const k = clamp01((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};
/** O tempo suavizado sem parada: começa e chega com velocidade, mais devagar no alto. */
const ease = (t: number): number => 0.7 * (3 * t * t - 2 * t ** 3) + 0.3 * t;
/** Um número curto para o CSS, sem o `-0`. */
const short = (value: number, places: number): number => {
  const rounded = Math.round(value * 10 ** places) / 10 ** places;
  return rounded === 0 ? 0 : rounded;
};

/**
 * Os 25 quadros do voo de uma carta que está em (0, 0) até a pilha do cemitério em (`dx`, `dy`), em px: `transform` (onde, o tombo e o
 * tamanho) e `boxShadow` (o anel de ouro e a sombra que crescem enquanto ela está no ar). A opacidade nunca muda: a carta chega inteira.
 * `endScale` é o tamanho da carta da pilha sobre o da que sai (a do cemitério é menor): ela encolhe aos poucos no caminho. `startScale` é o
 * tamanho de partida: a numérica revelada do oponente (2026-12-14) sai do tamanho de um verso da mão dele e cresce até a vaga.
 */
export function exitCurveFrames(dx: number, dy: number, endScale = 1, startScale = 1): Keyframe[] {
  // A Bézier cúbica de (0, 0) a (dx, dy): sobe primeiro (descola), arqueia e desce na pilha.
  const p1 = [0.02 * dx, -46 - 0.3 * Math.max(0, -dy)] as const;
  const p2 = [0.7 * dx, dy - 100] as const;
  const at = (u: number, a: number, b: number, end: number): number => {
    const v = 1 - u;
    return 3 * v * v * u * a + 3 * v * u * u * b + u ** 3 * end;
  };
  const side = Math.sign(dx) || 1;
  return Array.from({ length: FRAMES + 1 }, (_, i) => {
    const t = i / FRAMES;
    const u = ease(t);
    const x = at(u, p1[0], p2[0], dx);
    const y = at(u, p1[1], p2[1], dy);
    const lift = Math.sin(Math.PI * Math.min(1, 1.05 * u));
    const rotate = side * ROW_EXIT.tiltDeg * smooth(0, 0.3, u) * (1 - smooth(0.82, 1, u));
    const ring = short(0.8 * Math.min(1, 3 * lift), 2);
    return {
      offset: short(t, 4),
      transform: `translate(${short(x, 1)}px, ${short(y, 1)}px) rotate(${short(rotate, 1)}deg) scale(${short((startScale + (endScale - startScale) * u) * (1 + 0.12 * lift), 3)})`,
      boxShadow: `0 0 0 2px rgba(245,194,56,${ring}), 0 ${short(2 + 12 * lift, 1)}px ${short(3 + 14 * lift, 1)}px rgba(0,0,0,0.5)`,
    };
  });
}
