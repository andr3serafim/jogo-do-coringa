// A partida guardada na conta: a forma do que volta do banco.
import {
  actingPlayers,
  applyAction,
  createGame,
  legalActions,
  makeConfig,
  RULES_VERSION,
  viewFor,
  type PlayerId,
  type Replay,
  type ReplayStep,
} from '@coringa/engine';
import { BOTS } from '@coringa/sim/bots';
import { createRng } from '@coringa/sim/rng';
import { describe, expect, it } from 'vitest';
import { parsePastGame, type PastGame } from '../../src/model/past-games.ts';

const SEATS: [PlayerId, PlayerId] = ['p1', 'p2'];

/** Uma partida de verdade (greedy × greedy, até o fim) no formato do replay do motor. */
function realReplay(seed: string): Replay {
  const config = makeConfig();
  const created = createGame(config, seed, SEATS);
  if (!created.ok) throw new Error(created.error.message);
  let state = created.state;
  const rngs = [createRng(`${seed}/p1`), createRng(`${seed}/p2`)] as const;
  const steps: ReplayStep[] = [];
  while (state.phase.kind !== 'GAME_OVER') {
    const actor = actingPlayers(state)[0]!;
    const view = viewFor(state, actor);
    const seat = actor === SEATS[0] ? 0 : 1;
    const action = BOTS.greedy(view, legalActions(view), rngs[seat]);
    const result = applyAction(state, actor, action);
    if (!result.ok) throw new Error(`bot jogou ação ilegal (${result.error.code})`);
    steps.push({ player: actor, action });
    state = result.state;
  }
  return { name: `treino-${seed}`, config, seed, players: SEATS, steps };
}

const entry = (over: Partial<Omit<PastGame, 'id'>> = {}): Omit<PastGame, 'id'> => ({
  date: 1_000,
  mode: { kind: 'training', level: 'medio' },
  seat: 'p1',
  names: { me: 'Ana', opponent: 'Bot Médio' },
  outcome: { gameNo: 1, result: { kind: 'WIN', winner: 'p1', reason: 'HP' }, cause: 'NORMAL' },
  rounds: 7,
  score: { p1: 1, p2: 0 },
  rulesVersion: RULES_VERSION,
  ...over,
});

/** O mesmo que `entry`, no formato cru que a lista guarda (para os testes que estragam o armazenamento à mão). */
const rawGame = (id: string): Record<string, unknown> => ({ id, ...entry() });


describe('entrada com forma errada', () => {
  const GONE = Symbol('apagar');
  type Path = (string | number)[];
  /** Uma cópia de `source` com o valor de `path` trocado (ou apagado, com `GONE`). */
  function at(path: Path, value: unknown, source: unknown = rawGame('boa')): Record<string, unknown> {
    const copy = structuredClone(source) as Record<string | number, unknown>;
    let node = copy;
    for (const step of path.slice(0, -1)) node = node[step] as Record<string | number, unknown>;
    const last = path.at(-1)!;
    if (value === GONE) delete node[last];
    else node[last] = value;
    return copy;
  }

  const bad: [string, unknown][] = [
    ['null', null],
    ['texto', 'texto'],
    ['número', 42],
    ['lista', []],
    ['objeto vazio', {}],
    ['sem id', at(['id'], GONE)],
    ['id vazio', at(['id'], '')],
    ['id numérico', at(['id'], 7)],
    ['date em texto', at(['date'], '2026-10-23')],
    ['date nula', at(['date'], null)],
    ['sem mode', at(['mode'], GONE)],
    ['mode em texto', at(['mode'], 'training')],
    ['mode de tipo desconhecido', at(['mode'], { kind: 'torneio' })],
    ['treino sem nível', at(['mode'], { kind: 'training' })],
    ['treino de nível desconhecido', at(['mode'], { kind: 'training', level: 'lendario' })],
    ['online sem código', at(['mode'], { kind: 'online' })],
    ['online com código vazio', at(['mode'], { kind: 'online', code: '' })],
    ['online com código numérico', at(['mode'], { kind: 'online', code: 12 })],
    ['seat numérico', at(['seat'], 1)],
    ['seat vazio', at(['seat'], '')],
    ['sem seat', at(['seat'], GONE)],
    ['sem names', at(['names'], GONE)],
    ['names.me numérico', at(['names', 'me'], 3)],
    ['sem names.opponent', at(['names', 'opponent'], GONE)],
    ['sem outcome', at(['outcome'], GONE)],
    ['outcome.gameNo em texto', at(['outcome', 'gameNo'], '1')],
    ['outcome.cause desconhecida', at(['outcome', 'cause'], 'ENJOO')],
    ['sem outcome.result', at(['outcome', 'result'], GONE)],
    ['outcome.result em texto', at(['outcome', 'result'], 'WIN')],
    ['outcome.result de tipo desconhecido', at(['outcome', 'result'], { kind: 'LOSS', reason: 'HP' })],
    ['vitória sem vencedor', at(['outcome', 'result'], { kind: 'WIN', reason: 'HP' })],
    ['vitória de motivo desconhecido', at(['outcome', 'result'], { kind: 'WIN', winner: 'p1', reason: 'SORTE' })],
    ['empate de motivo desconhecido', at(['outcome', 'result'], { kind: 'DRAW', reason: 'HP' })],
    ['rounds em texto', at(['rounds'], '7')],
    ['sem score', at(['score'], GONE)],
    ['score.p1 em texto', at(['score', 'p1'], '1')],
    ['score.p2 nulo', at(['score', 'p2'], null)],
    ['rulesVersion em texto', at(['rulesVersion'], '1')],
    ['sem rulesVersion', at(['rulesVersion'], GONE)],
  ];

  it('é descartada', () => {
    for (const [label, item] of bad) expect(parsePastGame(item), label).toBeNull();
  });

  it('uma entrada boa passa por inteiro, com ou sem replay; o campo de fora sai', () => {
    const full = { ...rawGame('cheia'), mode: { kind: 'online', code: 'ABCD' }, replay: realReplay('forma') };
    const draw = { ...rawGame('empate'), outcome: { gameNo: 2, result: { kind: 'DRAW', reason: 'ANTI_STALL' }, cause: 'AFK' } };
    const abandoned = { ...rawGame('abandonada'), outcome: { gameNo: 3, result: null, cause: 'ABANDONED' } };
    for (const item of [full, draw, abandoned, rawGame('simples')]) expect(parsePastGame(item)).toEqual(item);
    expect(parsePastGame({ ...rawGame('velha'), key: 'sala:ABCD:2' })).toEqual(rawGame('velha'));
  });

  // Foco da revisão 1 da E1: as partidas guardadas até a versão 2 das regras (fim por anti-travamento, empate, placar com
  // `draws`) continuam na lista. O `draws` fica de fora da entrada lida, e o resultado antigo passa como está.
  it('uma entrada das regras antigas continua: fim por anti-travamento, empate e o placar com empates', () => {
    const old = (id: string, result: unknown) => ({ ...rawGame(id), rulesVersion: 2, outcome: { gameNo: 1, result, cause: 'NORMAL' }, score: { p1: 1, p2: 0, draws: 2 } });
    const won = old('antiga-vitoria', { kind: 'WIN', winner: 'p1', reason: 'ANTI_STALL' });
    const draw = old('antiga-empate', { kind: 'DRAW', reason: 'ANTI_STALL' });
    const games = [won, draw].map((item) => parsePastGame(item)!);
    expect(games.map((game) => game.score)).toEqual([{ p1: 1, p2: 0 }, { p1: 1, p2: 0 }]);
    expect(games.map((game) => game.outcome.result)).toEqual([won.outcome.result, draw.outcome.result]);
  });

  describe('no replay', () => {
    const valid = realReplay('replay-forma');
    const withReplay = { ...rawGame('r'), replay: valid };
    const inReplay = (path: Path, value: unknown): Record<string, unknown> =>
      at(['replay', ...path], value, withReplay);
    const badReplays: [string, unknown][] = [
      ['replay em texto', { ...rawGame('r'), replay: 'x' }],
      ['replay nulo', { ...rawGame('r'), replay: null }],
      ['replay lista', { ...rawGame('r'), replay: [] }],
      ['sem name', inReplay(['name'], GONE)],
      ['sem seed', inReplay(['seed'], GONE)],
      ['seed numérica', inReplay(['seed'], 12)],
      ['sem config', inReplay(['config'], GONE)],
      ['config nula', inReplay(['config'], null)],
      ['players de um só', inReplay(['players'], ['p1'])],
      ['players de três', inReplay(['players'], ['p1', 'p2', 'p3'])],
      ['players numéricos', inReplay(['players'], [1, 2])],
      ['sem players', inReplay(['players'], GONE)],
      ['steps em texto', inReplay(['steps'], 'x')],
      ['sem steps', inReplay(['steps'], GONE)],
      ['passo nulo', inReplay(['steps', 1], null)],
      ['passo sem player', inReplay(['steps', 2, 'player'], GONE)],
      ['passo sem action', inReplay(['steps', 2, 'action'], GONE)],
      ['passo com action em texto', inReplay(['steps', 2, 'action'], 'EQUIP')],
      ['passo com action sem type', inReplay(['steps', 2, 'action'], {})],
    ];

    it('é descartado e a linha fica', () => {
      for (const [label, item] of badReplays) {
        const game = parsePastGame(item);
        expect(game, label).toMatchObject({ id: 'r', names: { me: 'Ana' }, rounds: 7 });
        expect(game, label).not.toHaveProperty('replay');
      }
    });

    it('um replay inteiro, de partida de verdade, passa', () => {
      expect(parsePastGame(withReplay)!.replay).toEqual(valid);
    });
  });
});

describe('as aparências na partida guardada (decks e raças, fatia 2, G3)', () => {
  const LOOKS = { me: { deck: 'bestiario', race: 'egipcio' }, opponent: { deck: 'celestial', race: 'egipcio' } } as const;

  it('sem looks fica sem o campo; com elas, as dos dois lados', () => {
    expect(parsePastGame(rawGame('a'))).not.toHaveProperty('looks');
    expect(parsePastGame({ ...rawGame('a'), looks: LOOKS })!.looks).toEqual(LOOKS);
  });

  it('cada lado passa pelo normalizeLook: o id desconhecido vira o padrão, e o Cordel trava o Bufão', () => {
    const a = parsePastGame({ ...rawGame('a'), looks: { me: { deck: 'dragao', race: 'egipcio' }, opponent: { deck: 'cordel', race: 'egipcio' } } });
    const b = parsePastGame({ ...rawGame('b'), looks: { me: { deck: 'celestial', race: 'faraonico', extra: 1 } } });
    expect(a!.looks).toEqual({ me: { deck: 'cordel', race: 'bufao' }, opponent: { deck: 'cordel', race: 'bufao' } });
    expect(b!.looks).toEqual({ me: { deck: 'celestial', race: 'bufao' }, opponent: { deck: 'cordel', race: 'bufao' } });
  });

  it.each([['x'], [null], [42], [[LOOKS.me, LOOKS.opponent]]])('com looks = %j, a linha vale inteira e fica sem o campo', (looks) => {
    expect(parsePastGame({ ...rawGame('a'), looks })).toEqual(rawGame('a'));
  });
});
