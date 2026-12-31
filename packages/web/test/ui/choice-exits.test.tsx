// Nenhuma escolha prende o jogador (bug do autor, 2026-12-24: o Ás da Compra extra abriu um diálogo sem opções, e o treino parou). Partidas de verdade,
// com as regras de hoje, param em cada tipo de escolha: a carta da Compra extra (na janela do Equipar e no turno), a do Slot da Sorte, a
// Ressurreição e o Mausoléu. A mesa monta o estado como o `pnpm dev` (`<StrictMode>`, que desenha cada parte duas vezes: era onde a lista saía
// vazia), e tocar só no que a tela oferece tem de acabar numa jogada que o motor aceita.
import { actingPlayers, applyAction, createGame, legalActions, makeConfig, viewFor, type Action, type GameState, type PlayerId } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { BOTS } from '@coringa/sim/bots';
import { createRng } from '@coringa/sim/rng';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Session } from '../../src/model/session.ts';
import { DEFAULT_PREFS } from '../../src/model/storage.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, stateMessage } from '../fixtures.ts';
import { roomMessage } from './support.tsx';

const sessions: Session[] = [];
afterEach(() => {
  for (const session of sessions.splice(0)) session.dispose();
});

/** O tipo da escolha pendente, ou `null` se a fase não é uma delas. */
function choiceOf(s: GameState): string | null {
  const { phase } = s;
  if (phase.kind === 'EXTRA_DRAW') return 'a janela da Compra extra';
  if (phase.kind === 'RESURRECTION') return phase.source === 'FUSION' ? 'o Mausoléu recém-erguido' : 'a janela da Ressurreição';
  if (phase.kind !== 'LUCK_SLOT') return null;
  const card = phase.card.kind === 'NUM' ? 'numérica' : phase.card.kind === 'A' ? 'Ás' : 'Selvagem';
  return phase.source === 'EXTRA_DRAW' ? `Compra extra ${phase.resume.kind === 'EQUIP' ? 'no Equipar' : 'no turno'}: ${card}` : `Slot da Sorte: ${card}`;
}

const WANTED = [
  'a janela da Compra extra',
  'a janela da Ressurreição',
  'o Mausoléu recém-erguido',
  'Compra extra no Equipar: numérica',
  'Compra extra no Equipar: Ás',
  'Compra extra no Equipar: Selvagem',
  'Compra extra no turno: numérica',
  'Compra extra no turno: Ás',
  'Compra extra no turno: Selvagem',
  'Slot da Sorte: Ás',
  'Slot da Sorte: Selvagem',
];

/** Os primeiros `EACH` estados de cada escolha, em partidas em que os dois jogam metade das vezes ao acaso (para chegar às escolhas raras). */
const EACH = 2;
function collect(): Map<string, { state: GameState; actor: PlayerId }[]> {
  const found = new Map(WANTED.map((name): [string, { state: GameState; actor: PlayerId }[]] => [name, []]));
  const missing = () => [...found].some(([name, list]) => !name.startsWith('Slot') && list.length < EACH);
  for (let game = 0; game < 1_200 && missing(); game += 1) {
    const created = createGame(makeConfig(), `saidas-${game}`, ['p1', 'p2']);
    if (!created.ok) throw new Error(created.error.message);
    let state = created.state;
    const rng = createRng(`saidas-${game}/bots`);
    for (let step = 0; step < 1_500 && state.phase.kind !== 'GAME_OVER'; step += 1) {
      const actor = actingPlayers(state)[0]!;
      const list = found.get(choiceOf(state) ?? '');
      if (list && list.length < EACH) list.push({ state, actor });
      const view = viewFor(state, actor);
      const action = BOTS[rng.int(2) === 0 ? 'greedy' : 'random'](view, legalActions(view), rng);
      const result = applyAction(state, actor, action);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
  }
  // A especial do Slot pede o Mausoléu e a quina juntos, rara demais no acaso: é a mesma fase da Compra extra, sem a origem.
  for (const card of ['Ás', 'Selvagem']) {
    const twins = found.get(`Compra extra no turno: ${card}`)!.map(({ state, actor }) => {
      const slot = structuredClone(state);
      if (slot.phase.kind === 'LUCK_SLOT') delete slot.phase.source;
      return { state: slot, actor };
    });
    found.set(`Slot da Sorte: ${card}`, twins);
  }
  return found;
}

const seat = (playerId: PlayerId, nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

function mount(state: GameState, me: PlayerId) {
  const room = roomMessage({ status: 'PLAYING', seats: [seat('p1', 'Ana'), seat('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: me, room, state: stateMessage(viewFor(state, me)), now: 0 });
  const session = new Session(
    connection,
    { now: () => Date.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
    DEFAULT_PREFS,
  );
  sessions.push(session);
  const view = render(
    <StrictMode>
      <PlayTable session={session} />
    </StrictMode>,
  );
  const sent = (): PlayerAction[] => connection.sent.flatMap((s) => (s.type === 'act' ? [s.action] : []));
  return { sent, unmount: view.unmount };
}

/** Os botões que levam a escolha adiante: os do diálogo aberto, ou os do painel de baixo. Fechar, voltar e tirar o que se escolheu não contam. */
const BACKWARDS = /^(Fechar|Voltar|Remover numérica|Remover especial|Só a especial)$/;
function forward(): HTMLElement[] {
  const dialog = document.querySelector<HTMLElement>('dialog[open]');
  const scope = dialog ?? document.querySelector<HTMLElement>('[data-painel]');
  if (!scope) return [];
  return [...scope.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter(
    (button) => !button.closest('fieldset:disabled') && !BACKWARDS.test(button.getAttribute('aria-label') ?? button.textContent ?? ''),
  );
}

/** O uso da carta sorteada: o papel do Selvagem e, no Ás, a Armadilha ou o Roubo. */
const cardUse = (action: Action): string | null => (action.type === 'USE_LUCK_SPECIAL' ? `${action.special.wildAs ?? ''} ${action.special.aceAction?.type ?? ''}` : null);

/** Quantos botões de cada toque se experimentam: todos nos dois primeiros (a carta e o uso), dois nos outros (o alvo e a fileira). */
const BREADTH = [Infinity, Infinity, 2, 2];

describe('toda escolha tem saída pela tela', () => {
  const found = collect();

  it.each(WANTED)('%s', (name) => {
    const cases = found.get(name)!;
    expect(cases, 'as partidas chegam a esta escolha').toHaveLength(EACH);
    for (const { state, actor } of cases) {
      const reached = new Set<string | null>();
      // Os caminhos em profundidade: `path` diz o botão de cada toque (sem número, o primeiro), e o último toque com mais botões avança.
      let path: number[] | null = [];
      while (path) {
        const m = mount(state, actor);
        const taken: number[] = [];
        const offered: number[] = [];
        while (m.sent().length === 0) {
          const buttons = forward();
          expect(buttons.length, `${name}: o caminho ${taken.join('-')} para sem nada para tocar`).toBeGreaterThan(0);
          expect(taken.length, `${name}: o caminho ${taken.join('-')} não acaba`).toBeLessThan(8);
          const at: number = path[taken.length] ?? 0;
          offered.push(Math.min(buttons.length, BREADTH[taken.length] ?? 1));
          taken.push(at);
          act(() => {
            fireEvent.click(buttons[at]!);
          });
        }
        const action = m.sent()[0]!;
        const result = applyAction(state, actor, action);
        expect(result.ok, JSON.stringify(action)).toBe(true);
        reached.add(cardUse(action));
        m.unmount();
        expect(screen.queryByRole('dialog')).toBeNull();
        const next = taken.findLastIndex((at, tap) => at + 1 < offered[tap]!);
        path = next < 0 ? null : [...taken.slice(0, next), taken[next]! + 1];
      }
      // Todo uso que a regra permite para a carta sorteada (Armadilha, Roubo, Selvagem como J, Q ou Ás) sai de algum caminho.
      if (state.phase.kind === 'LUCK_SLOT') expect(reached).toEqual(new Set(legalActions(viewFor(state, actor)).map(cardUse)));
    }
  }, 60_000);
});
