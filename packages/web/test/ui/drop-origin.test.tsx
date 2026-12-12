import { describe, expect, it } from 'vitest';
import { noteDropOrigin, takeDropOrigin } from '../../src/ui/anim/drop-origin.ts';

describe('de onde parte a carta solta por arrasto (2026-12-12)', () => {
  const rect = DOMRect.fromRect({ x: 10, y: 20, width: 30, height: 40 });

  it('vale para a mesma carta, uma vez só, enquanto está fresca', () => {
    noteDropOrigin('k1', rect, 1_000);
    expect(takeDropOrigin('k1', 2_500)).toBe(rect);
    expect(takeDropOrigin('k1', 2_500)).toBeNull();
  });

  it('não vale para outra carta nem depois de 2 s', () => {
    noteDropOrigin('k1', rect, 1_000);
    expect(takeDropOrigin('k2', 1_100)).toBeNull();
    noteDropOrigin('k1', rect, 1_000);
    expect(takeDropOrigin('k1', 3_001)).toBeNull();
  });
});
