// A história da partida no painel de fim (spec 2026-12-23-cinco-melhorias §5): a virada, o maior golpe, o dano total e as frases.
import { applyAction, createGame, type GameState, type PlayerId, type Replay } from '@coringa/engine';
import { describe, expect, it, vi } from 'vitest';
import { matchStory, storyTexts, turnOf, type MatchStory, type Stroke } from '../../src/model/match-story.ts';
import { realReplay } from '../fixtures.ts';

const stroke = (by: PlayerId, value: number, round: number, kind: Stroke['kind'] = 'golpe'): Stroke => ({
  by,
  kind,
  value,
  damage: kind === 'cura' ? 0 : value,
  swing: kind === 'roubo' ? 2 * value : value,
  round,
});

describe('a virada', () => {
  it('é o último lance depois do qual o vencedor não perdeu mais a frente, com quanto ele perdia antes', () => {
    const last = stroke('p1', 85, 25, 'absoluto');
    const strokes = [stroke('p1', 10, 3), stroke('p2', 60, 5), stroke('p1', 3, 7, 'cura'), last, stroke('p2', 20, 27), stroke('p1', 90, 29)];
    expect(turnOf(strokes, 'p1', 29)).toEqual({ kind: 'passou', behind: 47, stroke: last });
  });

  it('passar à frente e perder de novo não conta: vale a última vez', () => {
    const strokes = [stroke('p2', 10, 3), stroke('p1', 30, 5), stroke('p2', 25, 7), stroke('p1', 8, 9, 'cura')];
    expect(turnOf(strokes, 'p1', 9)).toMatchObject({ kind: 'passou', behind: 5, stroke: strokes[3] });
  });

  it('quem nunca esteve atrás liderou desde o lance que o pôs na frente; um empate no meio recomeça a conta', () => {
    expect(turnOf([stroke('p1', 10, 3), stroke('p2', 4, 5)], 'p1', 9)).toEqual({ kind: 'liderou', round: 3 });
    expect(turnOf([stroke('p1', 10, 3), stroke('p2', 10, 5), stroke('p1', 2, 7)], 'p1', 9)).toEqual({ kind: 'liderou', round: 7 });
  });

  it('o Roubo é um lance só: o dano e a cura dele contam juntos na diferença, e a frase diz o que ele tirou', () => {
    const steal = stroke('p1', 28, 9, 'roubo');
    expect(turnOf([stroke('p2', 47, 5), steal], 'p1', 9)).toEqual({ kind: 'passou', behind: 47, stroke: steal });
  });

  it('com o vencedor atrás ou empatado no fim, quem virou foi o Juízo Final', () => {
    expect(turnOf([stroke('p2', 40, 3)], 'p1', 11)).toEqual({ kind: 'juizo', behind: 40, round: 11 });
    expect(turnOf([], 'p1', 5)).toEqual({ kind: 'juizo', behind: 0, round: 5 });
  });
});

describe('a partida re-executada', () => {
  const lives = (state: GameState): [number, number] => [state.players[0].hp, state.players[1].hp];

  it.each(['historia-1', 'historia-2', 'historia-3', 'historia-4', 'historia-5'])('%s: a conta fecha com a vida do motor, passo a passo', async (seed) => {
    const replay = realReplay(seed);
    const story = (await matchStory(replay))!;
    const created = createGame(replay.config, seed, replay.players);
    if (!created.ok) throw new Error('a partida não abriu');
    let state = created.state;
    const line = replay.steps.map(({ player, action }) => {
      const { round } = state;
      const step = applyAction(state, player, action);
      if (!step.ok) throw new Error(step.error.message);
      state = step.state;
      return { round, hp: lives(state) };
    });
    const { winner, turn, damage, biggest } = story;
    expect(winner).toBe(state.phase.kind === 'GAME_OVER' && state.phase.result.kind === 'WIN' ? state.phase.result.winner : null);
    // O dano é o do motor: o que cada um perdeu, somado passo a passo, sem as curas.
    expect(damage.p1).toBeGreaterThanOrEqual(replay.config.hp - state.players[1].hp);
    expect(damage.p2).toBeGreaterThanOrEqual(replay.config.hp - state.players[0].hp);
    expect(biggest!.damage).toBeLessThanOrEqual(damage[biggest!.by]);
    if (turn?.kind !== 'passou') return;
    // O passo da virada: antes dele o vencedor perdia pelo que a frase diz, e dali em diante ele nunca mais deixou de estar na frente.
    const lead = ([one, two]: [number, number]) => (winner === 'p1' ? one - two : two - one);
    const leads = [0, ...line.map(({ hp }) => lead(hp))];
    const at = leads.findLastIndex((value) => value <= 0);
    expect(turn.behind).toBe(0 - leads[at]!);
    expect(line[at]!.round).toBe(turn.stroke.round);
  });

  it('o Veneno conta como lance de quem o lançou, na rodada em que agiu', async () => {
    // A `historia-40`: os 50 do Veneno do p1 o põem na frente, no começo da rodada de Ataque 21.
    const story = (await matchStory(realReplay('historia-40')))!;
    expect(story.turn).toEqual({ kind: 'passou', behind: 36, stroke: { by: 'p1', kind: 'veneno', value: 50, damage: 50, swing: 50, round: 21 } });
    expect(storyTexts(story, 'p1', { opponent: 'Bot' } as Parameters<typeof storyTexts>[2]).turn).toEqual({ title: 'A virada · rodada 21', text: 'Você perdia por 36. O seu Veneno de 50 passou à frente.' });
  });

  it('numa partida longa, a conta para para respirar', async () => {
    const breathe = vi.fn(() => Promise.resolve());
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 5));
    try {
      expect(await matchStory(realReplay('historia-1'), breathe)).not.toBeNull();
    } finally {
      clock.mockRestore();
    }
    expect(breathe.mock.calls.length).toBeGreaterThan(5);
  });

  it('um replay que o motor recusa não tem história', async () => {
    const replay = realReplay('historia-1');
    expect(await matchStory({ ...replay, seed: 'outra' })).toBeNull();
    expect(await matchStory({ ...replay, steps: undefined as unknown as Replay['steps'] })).toBeNull();
  });

  it('sem fim no replay (a desistência), há golpe e dano, mas não há virada', async () => {
    const replay = realReplay('historia-1');
    const story = (await matchStory({ ...replay, steps: replay.steps.slice(0, -1) }))!;
    expect(story).toMatchObject({ winner: null, turn: null });
    expect(story.biggest).not.toBeNull();
  });
});

describe('as frases', () => {
  const names = { self: 'André', opponent: 'Duda' };
  const story = (extra: Partial<MatchStory>): MatchStory => ({ winner: 'p1', turn: null, biggest: null, damage: { p1: 600, p2: 355 }, ...extra });
  const turnText = (turn: MatchStory['turn'], me: PlayerId) => {
    const texts = storyTexts(story({ turn }), me, names).turn!;
    return [texts.title, texts.text];
  };

  it.each<[Stroke['kind'], string, string]>([
    ['golpe', 'O seu golpe de 85', 'O golpe de 85 dele'],
    ['absoluto', 'O seu Ataque Absoluto de 85', 'O Ataque Absoluto de 85 dele'],
    ['roubo', 'O seu Roubo de 85', 'O Roubo de 85 dele'],
    ['reflect', 'O seu Reflect de 85', 'O Reflect de 85 dele'],
    ['cura', 'A sua cura de 85', 'A cura de 85 dele'],
  ])('a virada por %s, dos dois lados', (kind, mine, theirs) => {
    const turn: MatchStory['turn'] = { kind: 'passou', behind: 47, stroke: stroke('p1', 85, 25, kind) };
    expect(turnText(turn, 'p1')).toEqual(['A virada · rodada 25', `Você perdia por 47. ${mine} passou à frente.`]);
    expect(turnText(turn, 'p2')).toEqual(['A virada · rodada 25', `Você ganhava por 47. ${theirs} passou à frente.`]);
  });

  it('empatado antes, sem virada e pelo Juízo Final', () => {
    expect(turnText({ kind: 'passou', behind: 0, stroke: stroke('p1', 9, 5) }, 'p1')[1]).toBe('Estava empatado. O seu golpe de 9 passou à frente.');
    expect(turnText({ kind: 'liderou', round: 3 }, 'p1')).toEqual(['A virada', 'Sem virada: você liderou desde a rodada 3.']);
    expect(turnText({ kind: 'liderou', round: 3 }, 'p2')).toEqual(['A virada', 'Sem virada: Duda liderou desde a rodada 3.']);
    expect(turnText({ kind: 'juizo', behind: 40, round: 11 }, 'p1')).toEqual(['A virada · rodada 11', 'Você perdia por 40. O Juízo Final decidiu.']);
    expect(turnText({ kind: 'juizo', behind: 40, round: 11 }, 'p2')[1]).toBe('Você ganhava por 40. O Juízo Final decidiu.');
  });

  it('a virada de quem olha, com quanto perdia: só de quem venceu, e só se perdia', () => {
    const comeback = (turn: MatchStory['turn'], me: PlayerId) => storyTexts(story({ turn }), me, names).comeback;
    const passed: MatchStory['turn'] = { kind: 'passou', behind: 47, stroke: stroke('p1', 85, 25) };
    expect(comeback(passed, 'p1')).toBe(47);
    expect(comeback({ kind: 'juizo', behind: 40, round: 11 }, 'p1')).toBe(40);
    expect(comeback(passed, 'p2')).toBeNull();
    expect(comeback({ kind: 'passou', behind: 0, stroke: stroke('p1', 9, 5) }, 'p1')).toBeNull();
    expect(comeback({ kind: 'liderou', round: 3 }, 'p1')).toBeNull();
    expect(comeback(null, 'p1')).toBeNull();
  });

  it('o maior golpe diz de quem é e a rodada; o dano total, o seu primeiro', () => {
    const told = story({ biggest: stroke('p1', 205, 27) });
    expect(storyTexts(told, 'p1', names)).toMatchObject({ biggest: { value: 205, text: 'seu, rodada 27' }, damage: [600, 355] });
    expect(storyTexts(told, 'p2', names)).toMatchObject({ biggest: { value: 205, text: 'dele, rodada 27' }, damage: [355, 600] });
    expect(storyTexts(story({}), 'p1', names).biggest).toBeNull();
  });
});
