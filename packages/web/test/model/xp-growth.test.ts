// A barra que cresce no fim da partida (progressão, §3.6): de onde sai, aonde chega e a passagem de nível.
import { describe, expect, it } from 'vitest';
import type { GameXp } from '../../src/model/game-xp.ts';
import type { XpGame } from '../../src/model/progress.ts';
import { growthAt, growthOf, levelBeforeGame, XP_GROWTH, type LevelFill } from '../../src/model/xp-growth.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';

const { waitMs, fillMs, fullMs } = XP_GROWTH;
const line = (extra: Partial<XpGame>, have = 320, before: LevelFill | null = null): GameXp => ({ kind: 'line', line: xpGame(extra), level: 9, have, need: 400, before });

describe('levelBeforeGame', () => {
  const up = { xp: 150, levelBefore: 8, levelAfter: 9 };
  const now = progressOfLevel9({ xp: 2680, have: 80 });
  const known = (extra = {}) => progressOfLevel9({ xp: 2530, level: 8, have: 330, ...extra });

  it('ao subir, é o que se sabia antes, se a conta fecha', () => {
    expect(levelBeforeGame(xpGame(up), now, known())).toEqual({ have: 330, need: 400 });
    // Dois níveis de uma vez.
    expect(levelBeforeGame(xpGame({ ...up, xp: 500, levelAfter: 10 }), progressOfLevel9({ xp: 3030, level: 10, have: 30 }), known())).toEqual({ have: 330, need: 400 });
  });

  it.each([
    ['nada se sabia', up, null],
    ['não subiu', { xp: 100 }, known({ xp: 2580, level: 9 })],
    ['o que se sabia já é de depois', up, now],
    ['outra partida entrou no meio', up, known({ xp: 2500, have: 300 })],
  ])('%s: não vale', (_, extra, before) => {
    expect(levelBeforeGame(xpGame(extra), now, before)).toBeNull();
  });
});

describe('growthOf', () => {
  it('só o que entrou cresce', () => {
    expect(growthOf(line({ xp: 100 }))).toEqual({ from: 220, have: 320, need: 400, before: null });
    expect(growthOf(line({ xp: 0 }))).toBeNull();
    expect(growthOf(line({ xp: -50, reason: 'LEFT' }))).toBeNull();
    expect(growthOf({ kind: 'waiting' })).toBeNull();
    expect(growthOf({ kind: 'capped', level: 9, have: 320, need: 400 })).toBeNull();
  });
});

describe('growthAt', () => {
  it('no mesmo nível: espera, enche sem voltar e para no número do banco', () => {
    const growth = growthOf(line({ xp: 100 }))!;
    for (const ms of [0, waitMs]) expect(growthAt(growth, ms)).toEqual({ from: 220, have: 220, need: 400, old: false, done: false });
    const steps = Array.from({ length: 40 }, (_, i) => growthAt(growth, waitMs + (fillMs * i) / 39).have);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBeGreaterThan(20);
    expect(growthAt(growth, waitMs + fillMs)).toEqual({ from: 220, have: 320, need: 400, old: false, done: true });
    expect(growthAt(growth, 60_000).have).toBe(320);
  });

  it('ao subir: o nível de antes enche até o fim, e o novo começa do zero', () => {
    const growth = growthOf(line({ xp: 150, levelBefore: 8 }, 80, { have: 330, need: 500 }))!;
    const turn = waitMs + fillMs + fullMs;
    expect(growthAt(growth, 0)).toEqual({ from: 330, have: 330, need: 500, old: true, done: false });
    expect(growthAt(growth, waitMs + fillMs)).toEqual({ from: 330, have: 500, need: 500, old: true, done: false });
    expect(growthAt(growth, turn)).toEqual({ from: 0, have: 0, need: 400, old: false, done: false });
    expect(growthAt(growth, turn + fillMs)).toEqual({ from: 0, have: 80, need: 400, old: false, done: true });
  });

  it('ao subir sem saber como estava antes, só o nível novo enche', () => {
    const growth = growthOf(line({ xp: 150, levelBefore: 8 }, 80))!;
    expect(growthAt(growth, 0)).toMatchObject({ from: 0, have: 0, old: false });
    expect(growthAt(growth, waitMs + fillMs)).toMatchObject({ have: 80, done: true });
  });
});
