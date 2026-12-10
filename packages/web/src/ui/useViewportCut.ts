// O corte da cinemática que a janela pede (spec 2026-12-09 §5.2): deitada ou quadrada, 16:9; em pé, 9:16. Muda quando a janela gira.
import type { Cut } from '../model/final-judgment.ts';
import { useMediaQuery } from './useMediaQuery.ts';

export function useViewportCut(): Cut {
  return useMediaQuery('(min-aspect-ratio: 1/1)') ? '16x9' : '9x16';
}
