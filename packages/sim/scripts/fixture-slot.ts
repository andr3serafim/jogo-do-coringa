// A fixture do E2E do Slot da Sorte (`packages/web/e2e/fixtures/slot-da-sorte.json`, lida pelo `slot.spec.ts`): duas partidas de "partidas
// anteriores", greedy × greedy (sementes `slot-0`, `slot-1`, …), na config padrão e na `RULES_VERSION` de agora, com você sorteando no Slot.
// - `slot-numerica`: um `LuckSlotDrawn` numérico de p1 antes do passo 60, de preferência na Ressurreição que forma a quina e fecha a janela,
//   seguido da rodada nova no mesmo passo (`Resurrected`, `LuckSlotDrawn`, `RoundStarted`): reproduz os dois problemas da prévia do PR 1 (o
//   prêmio no total antes da entrega e o Slot depois da faixa da rodada seguinte).
// - `slot-especial`: um `LuckSlotDrawn` especial de p2, K, J ou Q (usada na hora, sem escolha), com você no assento de p2 (`seat: 'p2'`).
//   A especial só sai a quem tem o Mausoléu, e em 3 000 sementes nenhuma saiu a p1; a p2 saíram três, e a primeira sem escolha é um K.
//
// Imprime a semente, o passo e a rodada de cada uma (o `slot.spec.ts` os registra no cabeçalho). O passo é o índice da jogada no replay: o
// visualizador parado no "Passo n" mostra, com um "Próximo passo", as batidas da jogada n. A rodada é a de antes da jogada (o atalho do
// replay até perto dela).
//
// Uso: node packages/sim/scripts/fixture-slot.ts [sementes, padrão 3000]
import { writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG, RULES_VERSION, type GameEvent, type PlayerId, type ReplayStep } from '@coringa/engine';
import { BOTS } from '../src/bots/index.ts';
import { runGame } from '../src/match.ts';

const tries = Number(process.argv[2] ?? 3_000);
const file = new URL('../../web/e2e/fixtures/slot-da-sorte.json', import.meta.url);

type Drawn = Extract<GameEvent, { type: 'LuckSlotDrawn' }>;

interface Slot {
  seed: string;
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

/** Joga a semente e devolve o primeiro Slot de `owner` que `accept` aceita, numa partida que acaba. */
function slotOf(seed: string, owner: PlayerId, accept: (slot: Slot) => boolean): Found | null {
  let found: Slot | null = null;
  let step = 0;
  const record = runGame({
    config: DEFAULT_CONFIG,
    seed,
    bots: [BOTS.greedy, BOTS.greedy],
    record: true,
    onStep: (before, _after, events) => {
      const types = events.map((e) => e.type);
      for (const event of events) {
        if (found !== null || event.type !== 'LuckSlotDrawn' || event.player !== owner) continue;
        const slot = { seed, step, round: before.round, event, types };
        if (accept(slot)) found = slot;
      }
      step += 1;
    },
  });
  if (found === null || record.result === null) return null;
  return { ...(found as Slot), steps: record.replay!, rounds: record.finalState.round, result: record.result };
}

function search(owner: PlayerId, accept: (slot: Slot) => boolean): Found | null {
  for (let n = 0; n < tries; n += 1) {
    const found = slotOf(`slot-${n}`, owner, accept);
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
  search('p1', (s) => s.event.card.kind === 'NUM' && s.step < 60 && resurrectionThenRound(s.types)) ??
  search('p1', (s) => s.event.card.kind === 'NUM' && s.step < 60);
if (!numeric) throw new Error('nenhum Slot numérico de p1 antes do passo 60');

const noChoice = (s: Slot): boolean => s.event.card.kind === 'K' || s.event.card.kind === 'J' || s.event.card.kind === 'Q';
const special = search('p2', noChoice);
if (!special) throw new Error('nenhum Slot especial sem escolha de p2');

const entry = (id: string, seat: PlayerId, found: Found) => ({
  id,
  date: 0,
  mode: { kind: 'training', level: 'medio' },
  seat,
  names: { me: 'Você', opponent: 'Bot' },
  outcome: { gameNo: 1, cause: 'NORMAL', result: found.result },
  rounds: found.rounds,
  score: { p1: 0, p2: 0 },
  rulesVersion: RULES_VERSION,
  replay: { name: `greedy-${found.seed}`, config: DEFAULT_CONFIG, seed: found.seed, players: ['p1', 'p2'], steps: found.steps },
});

writeFileSync(file, `${JSON.stringify([entry('slot-numerica', 'p1', numeric), entry('slot-especial', 'p2', special)])}\n`);
for (const [id, found] of [
  ['slot-numerica', numeric],
  ['slot-especial', special],
] as const) {
  const { card, row, value } = found.event;
  const what = card.kind === 'NUM' ? `${card.value} (${card.id})` : `${card.kind} (${card.id})`;
  console.log(`${id}: ${found.seed} (${found.event.player}), passo ${found.step}, rodada ${found.round}, quina de ${value} no ${row}, sorteou ${what}`);
  console.log(`  eventos do passo: ${found.types.join(', ')}`);
}
