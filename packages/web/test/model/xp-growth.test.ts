// A barra que cresce no fim da partida (progressão, §3.6): de onde sai, aonde chega e a passagem de nível.
import { describe, expect, it } from 'vitest';
import type { GameXp } from '../../src/model/game-xp.ts';
import type { XpGame } from '../../src/model/progress.ts';
import { growthAt, growthOf, LEVEL_UP, levelBeforeGame, partyAhead, skipTo, XP_GROWTH, type LevelFill } from '../../src/model/xp-growth.ts';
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
    expect(growthOf(line({ xp: 100 }))).toEqual({ from: 220, have: 320, need: 400, before: null, up: false });
    expect(growthOf(line({ xp: 0 }))).toBeNull();
    expect(growthOf(line({ xp: -50, reason: 'LEFT' }))).toBeNull();
    expect(growthOf({ kind: 'waiting' })).toBeNull();
    expect(growthOf({ kind: 'capped', level: 9, have: 320, need: 400 })).toBeNull();
  });
});

describe('growthAt', () => {
  const still = { filling: false, scene: null, done: false };

  it('no mesmo nível: espera, enche sem voltar e para no número do banco, sem comemoração', () => {
    const growth = growthOf(line({ xp: 100 }))!;
    for (const ms of [0, waitMs]) expect(growthAt(growth, ms)).toEqual({ from: 220, have: 220, need: 400, old: false, ...still });
    const steps = Array.from({ length: 40 }, (_, i) => growthAt(growth, waitMs + (fillMs * i) / 39));
    expect(steps.map(({ have }) => have)).toEqual(steps.map(({ have }) => have).sort((a, b) => a - b));
    expect(new Set(steps.map(({ have }) => have)).size).toBeGreaterThan(20);
    expect(steps.every(({ scene }) => scene === null)).toBe(true);
    expect(steps[20]?.filling).toBe(true);
    expect(growthAt(growth, waitMs + fillMs)).toEqual({ from: 220, have: 320, need: 400, old: false, ...still, done: true });
    expect(growthAt(growth, 60_000).have).toBe(320);
  });

  it('ao subir: o nível de antes enche até o fim, vem a comemoração, e o novo começa do zero', () => {
    const growth = growthOf(line({ xp: 150, levelBefore: 8 }, 80, { have: 330, need: 500 }))!;
    const scene = waitMs + fillMs + fullMs;
    const old = { from: 330, need: 500, old: true, ...still };
    const fresh = { from: 0, need: 400, old: false, ...still };
    expect(growthAt(growth, 0)).toEqual({ ...old, have: 330 });
    expect(growthAt(growth, waitMs + fillMs)).toEqual({ ...old, have: 500 });
    expect(growthAt(growth, scene)).toEqual({ ...old, have: 500, scene: 'charge' });
    expect(growthAt(growth, scene + LEVEL_UP.hitMs)).toEqual({ ...fresh, have: 0, scene: 'hit' });
    expect(growthAt(growth, scene + LEVEL_UP.leaveMs)).toEqual({ ...fresh, have: 0, scene: 'leave' });
    expect(skipTo(growth)).toBe(scene + LEVEL_UP.leaveMs);
    expect(growthAt(growth, scene + LEVEL_UP.totalMs)).toEqual({ ...fresh, have: 0 });
    expect(growthAt(growth, scene + LEVEL_UP.totalMs + fillMs)).toEqual({ ...fresh, have: 80, done: true });
  });

  it('ao subir sem saber como estava antes, há comemoração, e só o nível novo enche', () => {
    const growth = growthOf(line({ xp: 150, levelBefore: 8 }, 80))!;
    expect(growthAt(growth, 0)).toMatchObject({ from: 0, have: 0, old: false, scene: null });
    expect(growthAt(growth, waitMs)).toMatchObject({ have: 0, scene: 'charge' });
    expect(growthAt(growth, waitMs + LEVEL_UP.totalMs + fillMs)).toMatchObject({ have: 80, done: true });
  });
});

describe('partyAhead: ao subir, a comemoração ainda vem ou está na tela', () => {
  it.each([
    ['sabendo como o nível de antes estava', { have: 330, need: 500 }, waitMs + fillMs + fullMs],
    // Aqui o nível novo aparece logo, mas a cena só começa depois da espera.
    ['sem saber', null, waitMs],
  ])('%s: até a cena sair', (_, before, scene) => {
    const growth = growthOf(line({ xp: 150, levelBefore: 8 }, 80, before))!;
    const end = scene + LEVEL_UP.totalMs;
    for (const ms of [0, waitMs / 2, scene, scene + LEVEL_UP.hitMs, scene + LEVEL_UP.leaveMs, end - 1]) expect(partyAhead(growthAt(growth, ms))).toBe(true);
    for (const ms of [end + 1, end + fillMs, end + 60_000]) expect(partyAhead(growthAt(growth, ms))).toBe(false);
  });

  it('com movimento reduzido, ou reabrindo o painel, não há cena', () => {
    expect(partyAhead(null)).toBe(false);
  });
});
