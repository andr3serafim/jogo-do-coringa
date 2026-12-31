// O progresso de mentira dos testes: alguém no nível 9, com 320 de 400 XP. Os guizos, as conquistas, a loja e os amigos nascem desligados, como no banco.
import type { Progress, XpGame } from '../src/model/progress.ts';

export const xpGame = (extra: Partial<XpGame> = {}): XpGame => ({
  code: 'ABC234',
  gameNo: 1,
  endedAt: '2026-12-26T00:40:00.5+00:00',
  appliedAt: '2026-12-26T00:40:01.123456+00:00',
  reason: 'WIN',
  pool: 'PEOPLE',
  fullXp: 100,
  xp: 100,
  levelBefore: 9,
  levelAfter: 9,
  coins: 0,
  prize: null,
  achievements: [],
  ...extra,
});

export const progressOfLevel9 = (extra: Partial<Progress> = {}): Progress => ({
  on: true,
  xp: 2920,
  level: 9,
  have: 320,
  need: 400,
  nextLoss: 50,
  nickname: 'Bia',
  nicknameFreeAt: null,
  games: [xpGame()],
  losses: [],
  coins: null,
  card: null,
  achievements: false,
  worn: { frame: null, title: null },
  shop: false,
  friends: false,
  ...extra,
});
