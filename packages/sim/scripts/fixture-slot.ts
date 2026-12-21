// A fixture do E2E do Slot da Sorte (`packages/web/e2e/fixtures/slot-da-sorte.json`, lida pelo `slot.spec.ts`): duas partidas de "partidas
// anteriores", na config padrão e na `RULES_VERSION` de agora, com você (p1) sorteando no Slot.
// - `slot-numerica`: um `LuckSlotDrawn` numérico de p1 antes do passo 60, de preferência na Ressurreição que forma a quina e fecha a janela,
//   seguido da rodada nova no mesmo passo (`Resurrected`, `LuckSlotDrawn`, `RoundStarted`): reproduz os dois problemas da prévia do PR 1 (o
//   prêmio no total antes da entrega e o Slot depois da faixa da rodada seguinte). Greedy × greedy, sementes `slot-0`, `slot-1`, …
// - `slot-especial`: um `LuckSlotDrawn` especial de p1, K, J ou Q (usada na hora, sem escolha). A especial só sai a quem tem o Mausoléu, e em
//   3 000 sementes greedy × greedy nenhuma saiu a p1 (três saíram a p2). Por isso, se o greedy × greedy não achar, o p1 passa a um greedy
//   puxado para a quina (`quinaBot`): no Equipar, a numérica cujo valor já está no Ataque vai ao Ataque. Só aceita Ás ou Selvagem (que pedem
//   escolha) se nenhuma K, J ou Q aparecer.
//
// Imprime a semente, o passo e a rodada de cada uma (o `slot.spec.ts` os registra no cabeçalho). O passo é o índice da jogada no replay: o
// visualizador parado no "Passo n" mostra, com um "Próximo passo", as batidas da jogada n. A rodada é a de antes da jogada (o atalho do
// replay até perto dela).
//
// Uso: node packages/sim/scripts/fixture-slot.ts [sementes, padrão 3000]
import { writeFileSync } from 'node:fs';
import {
  DEFAULT_CONFIG,
  nextEquipDestinations,
  RULES_VERSION,
  type Action,
  type Destination,
  type GameEvent,
  type ReplayStep,
} from '@coringa/engine';
import { BOTS, type Bot } from '../src/bots/index.ts';
import { runGame } from '../src/match.ts';

const tries = Number(process.argv[2] ?? 3_000);
const file = new URL('../../web/e2e/fixtures/slot-da-sorte.json', import.meta.url);

/** O greedy que puxa a quina no Ataque: a numérica de valor que já está lá vai ao Ataque, se couber; o resto, como o greedy. */
const quinaBot: Bot = (view, legal, rng) => {
  const greedy = BOTS.greedy(view, legal, rng);
  if (greedy.type !== 'EQUIP') return greedy;
  const atk = new Set(view.self.attackRow.map((card) => card.value));
  const chosen: Destination[] = [];
  view.self.pending.forEach((card, i) => {
    const options = nextEquipDestinations(view, chosen);
    const mine = greedy.destinations[i]!;
    const pick = atk.has(card.value) && options.includes('ATK') ? 'ATK' : options.includes(mine) ? mine : options[0]!;
    if (pick === 'ATK') atk.add(card.value);
    chosen.push(pick);
  });
  return { type: 'EQUIP', destinations: chosen } satisfies Action;
};

type Drawn = Extract<GameEvent, { type: 'LuckSlotDrawn' }>;

interface Slot {
  seed: string;
  bot: 'greedy' | 'quina';
  step: number;
  round: number;
  event: Drawn;
  types: string[];
}

interface Found extends Slot {
  steps: ReplayStep[];
  rounds: number;
  result: object;
}

/** Joga a semente e devolve o primeiro Slot de p1 que `accept` aceita, numa partida que acaba. */
function slotOf(seed: string, bot: Slot['bot'], accept: (slot: Slot) => boolean): Found | null {
  let found: Slot | null = null;
  let step = 0;
  const record = runGame({
    config: DEFAULT_CONFIG,
    seed,
    bots: [bot === 'greedy' ? BOTS.greedy : quinaBot, BOTS.greedy],
    record: true,
    onStep: (before, _after, events) => {
      const types = events.map((e) => e.type);
      for (const event of events) {
        if (found !== null || event.type !== 'LuckSlotDrawn' || event.player !== 'p1') continue;
        const slot = { seed, bot, step, round: before.round, event, types };
        if (accept(slot)) found = slot;
      }
      step += 1;
    },
  });
  if (found === null || record.result === null) return null;
  return { ...(found as Slot), steps: record.replay!, rounds: record.finalState.round, result: record.result };
}

function search(bot: Slot['bot'], accept: (slot: Slot) => boolean): Found | null {
  for (let n = 0; n < tries; n += 1) {
    const found = slotOf(`slot-${n}`, bot, accept);
    if (found) return found;
  }
  return null;
}

/** O Slot vem da Ressurreição e a rodada nova começa no mesmo passo, depois dele. */
const resurrectionThenRound = (types: string[]): boolean => {
  const drawn = types.indexOf('LuckSlotDrawn');
  return types.slice(0, drawn).includes('Resurrected') && types.slice(drawn).includes('RoundStarted');
};

const numeric =
  search('greedy', (s) => s.event.card.kind === 'NUM' && s.step < 60 && resurrectionThenRound(s.types)) ??
  search('greedy', (s) => s.event.card.kind === 'NUM' && s.step < 60);
if (!numeric) throw new Error('nenhum Slot numérico de p1 antes do passo 60');

const noChoice = (s: Slot): boolean => s.event.card.kind === 'K' || s.event.card.kind === 'J' || s.event.card.kind === 'Q';
const special = search('greedy', noChoice) ?? search('quina', noChoice) ?? search('quina', (s) => s.event.card.kind !== 'NUM');
if (!special) throw new Error('nenhum Slot especial de p1');

const entry = (id: string, found: Found) => ({
  id,
  date: 0,
  mode: { kind: 'training', level: 'medio' },
  seat: 'p1',
  names: { me: 'Você', opponent: 'Bot' },
  outcome: { gameNo: 1, cause: 'NORMAL', result: found.result },
  rounds: found.rounds,
  score: { p1: 0, p2: 0 },
  rulesVersion: RULES_VERSION,
  replay: { name: `${found.bot}-${found.seed}`, config: DEFAULT_CONFIG, seed: found.seed, players: ['p1', 'p2'], steps: found.steps },
});

writeFileSync(file, `${JSON.stringify([entry('slot-numerica', numeric), entry('slot-especial', special)])}\n`);
for (const [id, found] of [
  ['slot-numerica', numeric],
  ['slot-especial', special],
] as const) {
  const { card, row, value } = found.event;
  const what = card.kind === 'NUM' ? `${card.value} (${card.id})` : `${card.kind} (${card.id})`;
  console.log(`${id}: ${found.seed} (p1 ${found.bot}), passo ${found.step}, rodada ${found.round}, quina de ${value} no ${row}, sorteou ${what}`);
  console.log(`  eventos do passo: ${found.types.join(', ')}`);
}
