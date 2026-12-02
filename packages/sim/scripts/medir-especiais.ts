// Medição pedida pelo autor (decisoes.md 2026-11-30 (5), item 1, e (7)): com que frequência um jogador recebe várias especiais seguidas,
// sobretudo J, e quanto isso pesa na vitória. Mede com a regra de hoje, que tem o limite da iniciativa (regra 10: quem tem a iniciativa põe
// no máximo 1 J e 1 Q por turno nos Bônus). Com `sem-limite`, desliga a chave `initiativeBuffCap` e mede o mesmo, com as mesmas sementes
// (sem limite nenhum da iniciativa). Nada disso muda o jogo.
// Uso: `node packages/sim/scripts/medir-especiais.ts [partidas=2000] [bot=greedy] [sem-limite]`. Grava `packages/sim/reports/especiais.md`
// (ou `especiais-sem-limite.md`).
import { writeFileSync } from 'node:fs';
import { makeConfig, type Card, type GameEvent, type PlayerId } from '@coringa/engine';
import { BOTS, type BotName } from '../src/bots/index.ts';
import { runGame } from '../src/match.ts';

const games = Number(process.argv[2] ?? 2000);
const botName = (process.argv[3] ?? 'greedy') as BotName;
const capped = process.argv[4] !== 'sem-limite';
const bot = BOTS[botName];
if (!bot) throw new Error(`bot desconhecido: ${botName}`);
const config = makeConfig(capped ? {} : { initiativeBuffCap: false });

const isJ = (c: Card): boolean => c.kind === 'J';
const isJLike = (c: Card): boolean => c.kind === 'J' || c.kind === 'WILD';
const isSpecial = (c: Card): boolean => c.kind !== 'NUM';
const KINDS = {
  'J + Selvagem': isJLike,
  Q: (c: Card) => c.kind === 'Q',
  K: (c: Card) => c.kind === 'K',
  A: (c: Card) => c.kind === 'A',
  'todas as especiais': isSpecial,
} as const;
type KindName = keyof typeof KINDS;

/**
 * O que fica com o jogador de uma compra: com o limite, quem tem a iniciativa perde o segundo J e a segunda Q (como no motor: o contador
 * corre sobre tudo o que chega, também a J ou a Q que a queimada do limite da mão leva).
 */
function keptOf(cards: Card[], capped: boolean): Card[] {
  if (!capped) return cards;
  const seen = { J: 0, Q: 0 };
  return cards.filter((c) => !((c.kind === 'J' || c.kind === 'Q') && seen[c.kind]++ >= 1));
}

interface Seat {
  /** J que ficaram com o jogador em cada rodada de Equipar, na ordem. */
  jPerDeal: number[];
  jLikePerDeal: number[];
  specialsPerDeal: number[];
  /** Por tipo, a soma que ficou nos 6 primeiros Equipar. */
  early: Record<KindName, number>;
  burned: number;
  capSpent: number;
}

const newSeat = (): Seat => ({
  jPerDeal: [],
  jLikePerDeal: [],
  specialsPerDeal: [],
  early: { 'J + Selvagem': 0, Q: 0, K: 0, A: 0, 'todas as especiais': 0 },
  burned: 0,
  capSpent: 0,
});
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const longestRun = (xs: number[]): number => {
  let best = 0;
  let run = 0;
  for (const x of xs) {
    run = x > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};
const pct = (n: number, d: number): string => (d === 0 ? '—' : `${((100 * n) / d).toFixed(1)}%`);

const jPerDealHist = [0, 0, 0, 0, 0];
const jLikePerDealHist = [0, 0, 0, 0, 0];
const specialsPerDealHist = [0, 0, 0, 0, 0];
const jRunHist = new Map<number, number>();
const byDiff = new Map<string, { games: number; wins: number }>();
const bump = (key: string, won: boolean): void => {
  const e = byDiff.get(key) ?? { games: 0, wins: 0 };
  e.games += 1;
  if (won) e.wins += 1;
  byDiff.set(key, e);
};
let finished = 0;
let initiativeWins = 0;
let absoluteGames = 0;
let firstAbsoluteWins = 0;
let deals = 0;
let burnedTotal = 0;
let capSpentTotal = 0;
let attackRounds = 0;
let multiJDealsStreak = 0;

const started = performance.now();
for (let i = 0; i < games; i++) {
  const seats: Record<PlayerId, Seat> = { p1: newSeat(), p2: newSeat() };
  let firstAbsolute: PlayerId | null = null;
  const record = runGame({
    config,
    seed: `especiais-${i}`,
    bots: [bot, bot],
    onStep: (_b, _a, events: GameEvent[]) => {
      // A compra sai primeiro para quem tem a iniciativa: o primeiro `CardsDealt` de um passo é dele.
      let firstDeal = true;
      for (const e of events) {
        if (e.type === 'CardsDealt' && e.cards) {
          const s = seats[e.player];
          const kept = keptOf(e.cards, capped && firstDeal);
          firstDeal = false;
          s.capSpent += e.cards.length - kept.length;
          s.jPerDeal.push(kept.filter(isJ).length);
          s.jLikePerDeal.push(kept.filter(isJLike).length);
          s.specialsPerDeal.push(kept.filter(isSpecial).length);
          if (s.jPerDeal.length <= 6) for (const k of Object.keys(KINDS) as KindName[]) s.early[k] += kept.filter(KINDS[k]).length;
        } else if (e.type === 'HandLimitPenalty') {
          seats[e.player].burned += e.cards.length;
        } else if (e.type === 'AbsoluteAttack') {
          firstAbsolute ??= e.player;
        }
      }
    },
  });
  for (const id of ['p1', 'p2'] as const) {
    const s = seats[id];
    deals += s.jPerDeal.length;
    burnedTotal += s.burned;
    capSpentTotal += s.capSpent;
    for (const x of s.jPerDeal) jPerDealHist[x] += 1;
    for (const x of s.jLikePerDeal) jLikePerDealHist[x] += 1;
    for (const x of s.specialsPerDeal) specialsPerDealHist[x] += 1;
    const run = longestRun(s.jLikePerDeal);
    jRunHist.set(run, (jRunHist.get(run) ?? 0) + 1);
    for (let k = 1; k < s.jLikePerDeal.length; k++) if (s.jLikePerDeal[k] >= 2 && s.jLikePerDeal[k - 1] >= 2) multiJDealsStreak += 1;
  }
  if (!record.result) continue;
  finished += 1;
  attackRounds += record.attackRounds;
  const winner = record.result.winner;
  if (winner === record.initialInitiative) initiativeWins += 1;
  if (firstAbsolute) {
    absoluteGames += 1;
    if (winner === firstAbsolute) firstAbsoluteWins += 1;
  }
  for (const k of Object.keys(KINDS) as KindName[]) {
    const d = seats.p1.early[k] - seats.p2.early[k];
    if (d === 0) continue;
    const bucket = Math.abs(d) >= 3 ? '3+' : String(Math.abs(d));
    bump(`tipo:${k}|${bucket}`, winner === (d > 0 ? 'p1' : 'p2'));
  }
  const diffOf = (take: number): number => sum(seats.p1.jLikePerDeal.slice(0, take)) - sum(seats.p2.jLikePerDeal.slice(0, take));
  for (const [label, take] of [
    ['partida inteira', Infinity],
    ['6 primeiros Equipar', 6],
  ] as const) {
    const d = diffOf(take);
    if (d === 0) continue;
    const more: PlayerId = d > 0 ? 'p1' : 'p2';
    const bucket = Math.abs(d) >= 4 ? '4+' : String(Math.abs(d));
    bump(`${label}|${bucket}`, winner === more);
    bump(`${label}|todas`, winner === more);
  }
}
const seconds = ((performance.now() - started) / 1000).toFixed(0);

// A conta exata de uma mão de 4 do monte cheio (hipergeométrica): o que se espera por sorte, sem jogo.
const choose = (n: number, k: number): number => {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
};
const hyper = (good: number, k: number): number => (choose(good, k) * choose(100 - good, 4 - k)) / choose(100, 4);

const lines: string[] = [];
lines.push(`# Especiais seguidas${capped ? '' : ', sem o limite da iniciativa'} (medição, ${new Date().toISOString().slice(0, 10)})`);
lines.push('');
lines.push(`${games} partidas ${botName} × ${botName}, monte de hoje (100 cartas, um só para os dois: 6 J, 6 Q, 6 K, 8 A, 2 Selvagens).`);
lines.push(
  capped
    ? 'Com o limite da iniciativa (regra 10): quem tem a iniciativa põe no máximo 1 J e 1 Q por turno nos Bônus (o Selvagem conta pelo papel).'
    : 'Sem o limite da iniciativa (`initiativeBuffCap: false`): nenhum limite da iniciativa.',
);
lines.push(`Terminadas: ${finished}. Tempo: ${seconds} s. "J" abaixo inclui o Selvagem (que pode fazer de J), salvo onde diz "só J"; conta o que ficou com o jogador.`);
lines.push(`Rodadas de Ataque por partida (média): ${(attackRounds / Math.max(1, finished)).toFixed(1)}.`);
lines.push('');
lines.push('## Por rodada de Equipar (4 cartas para cada jogador)');
lines.push('');
lines.push('| Quantos na mão de 4 | só J (medido) | só J (conta exata, sem limite) | J + Selvagem | todas as especiais |');
lines.push('| --- | --- | --- | --- | --- |');
for (let k = 0; k <= 4; k++) {
  lines.push(`| ${k} | ${pct(jPerDealHist[k], deals)} | ${(100 * hyper(6, k)).toFixed(1)}% | ${pct(jLikePerDealHist[k], deals)} | ${pct(specialsPerDealHist[k], deals)} |`);
}
lines.push('');
lines.push(`Rodadas de Equipar contadas: ${deals}. Duas rodadas seguidas com 2+ J para o mesmo jogador: ${multiJDealsStreak} vezes (${pct(multiJDealsStreak, deals)} das rodadas).`);
lines.push(`Especiais queimadas pelo limite da mão: ${burnedTotal} (${(burnedTotal / (2 * games)).toFixed(2)} por jogador por partida).`);
if (capped) lines.push(`J e Q que o limite da iniciativa mandou ao cemitério: ${capSpentTotal} (${(capSpentTotal / games).toFixed(2)} por partida).`);
lines.push('');
lines.push('## Maior sequência de rodadas de Equipar seguidas com pelo menos 1 J (por jogador por partida)');
lines.push('');
lines.push('| Sequência | Jogadores |');
lines.push('| --- | --- |');
for (const k of [...jRunHist.keys()].sort((a, b) => a - b)) lines.push(`| ${k} | ${pct(jRunHist.get(k)!, 2 * games)} |`);
lines.push('');
lines.push('## Quanto pesa na vitória');
lines.push('');
lines.push(
  `Para comparar: quem começa com a iniciativa vence ${pct(initiativeWins, finished)}. Quem faz o primeiro Ataque Absoluto (4 J) vence ${pct(firstAbsoluteWins, absoluteGames)} (houve Absoluto em ${pct(absoluteGames, finished)} das partidas).`,
);
lines.push('');
lines.push('| Quem ficou com mais J (+ Selvagem) | Diferença | Partidas | Vitórias de quem ficou com mais |');
lines.push('| --- | --- | --- | --- |');
for (const label of ['6 primeiros Equipar', 'partida inteira']) {
  for (const bucket of ['1', '2', '3', '4+', 'todas']) {
    const e = byDiff.get(`${label}|${bucket}`);
    if (e) lines.push(`| ${label} | ${bucket} | ${e.games} | ${pct(e.wins, e.games)} |`);
  }
}
lines.push('');
lines.push('## Controle: o mesmo, por tipo de especial (6 primeiros Equipar)');
lines.push('');
lines.push('| Tipo | +1 | +2 | +3 ou mais |');
lines.push('| --- | --- | --- | --- |');
for (const k of Object.keys(KINDS) as KindName[]) {
  const cell = (b: string): string => {
    const e = byDiff.get(`tipo:${k}|${b}`);
    return e ? `${pct(e.wins, e.games)} (${e.games})` : '—';
  };
  lines.push(`| ${k} | ${cell('1')} | ${cell('2')} | ${cell('3+')} |`);
}
lines.push('');
const markdown = lines.join('\n');
console.log(markdown);
const out = new URL(capped ? '../reports/especiais.md' : '../reports/especiais-sem-limite.md', import.meta.url);
writeFileSync(out, `${markdown}\n`);
console.log(`Gravado: ${out.pathname}`);
