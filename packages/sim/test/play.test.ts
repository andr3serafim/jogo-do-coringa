import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, legalActions, makeConfig, viewFor, type GameEvent, type PlayerId } from '@coringa/engine';
import { P1, P2, setup } from '@coringa/engine/testing';
import { renderBoard } from '../src/play/board.ts';
import { askAction, BOT, HUMAN, playGame, REPLAYS_DIR } from '../src/play/game.ts';
import { askChoice, QuitSignal, scriptedIo } from '../src/play/io.ts';
import { actionText, cardText, eventText, namesFor } from '../src/play/text.ts';

const names = namesFor(P1, 'Bot');

describe('textos em pt-BR', () => {
  it('o terminal afunila as escolhas da Ressurreição S+ antes de listar todas as combinações', async () => {
    const s = setup({
      config: { resurrectSameTurn: true },
      p2: { attack: [2, 3, 4, 5, 6, 7, 8], defense: [2, 3, 4, 5, 6, 7, 8], attackBuffs: ['J', 'J'], guard: 2 },
      graveyard: ['W', 'W', 'A', 'J', 'Q', 'K', 9, 10],
    });
    s.mausoleum = { permanentOwner: P1 };
    s.players[0].resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
    const view = viewFor(s, P1);
    const choices = legalActions(view).filter((action) => action.type === 'RESURRECT_PLUS');
    expect(choices.length).toBeGreaterThan(100);
    const io = scriptedIo(() => '1');
    const chosen = await askAction(io, view, choices, names);
    expect(choices).toContainEqual(chosen);
    expect(io.output.join('\n').split('\n').length).toBeLessThan(80);
  });
  it('distingue papéis do Selvagem e os alvos e destinos do Ás coletado', () => {
    const state = setup({
      config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'W'] }, p2: { attack: [7], attackBuffs: ['J'] },
    });
    const wild = state.players[0].hand[2].id;
    const fused = applyAction(state, P1, legalActions(viewFor(state, P1)).find((action) => action.type === 'FUSE_ACES')!);
    if (!fused.ok) throw new Error(fused.error.message);
    const view = viewFor(fused.state, P1);
    const choices = legalActions(view).filter((action) => action.type === 'RESURRECT_PLUS' && action.special.cardId === wild);
    expect(choices.length).toBeGreaterThanOrEqual(4);
    const texts = choices.map((action) => actionText(action, view));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('distingue a fileira de origem quando o Roubo oferece duas numéricas de mesmo valor e naipe', () => {
    const s = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A'] }, p2: { attack: [10], defense: [10] } });
    const view = viewFor(s, P1);
    view.opponent.defenseRow[0].suit = view.opponent.attackRow[0].suit;
    const aces = view.self.hand.map((card) => card.id) as [string, string, string];
    const descriptions = [view.opponent.attackRow[0].id, view.opponent.defenseRow[0].id].map((targetId) => actionText({
      type: 'RESURRECT_PLUS',
      special: { cardId: aces[0], aceAction: { type: 'STEAL', targetId, row: 'ATK' } },
    }, view));
    expect(descriptions[0]).not.toBe(descriptions[1]);
  });
  it('a mesa do terminal mostra posse e trava e oferece dispensar na regra nova', () => {
    const s = setup({ config: { resurrectSameTurn: true }, phase: { kind: 'RESURRECTION', player: P1, next: null } });
    s.mausoleum = { permanentOwner: P1 };
    s.players[1].temporaryMausoleumThroughRound = 3;
    s.players[0].collectionBlockedThroughRound = 6;
    const text = renderBoard(viewFor(s, P1), names);
    expect(text).toMatch(/Mausoléu permanente/);
    expect(text).toMatch(/Mausoléu temporário/);
    expect(text).toMatch(/bloqueada até o fim da rodada 6/);
    expect(text).toMatch(/dispensar/);
  });
  it('descreve a fusão, a coleta especial e os eventos de posse no terminal', () => {
    const state = setup({ config: { resurrectSameTurn: true }, p1: { hand: ['A', 'A', 'A'] }, graveyard: ['Q'] });
    const view = viewFor(state, P1);
    const action = legalActions(view).find((candidate) => candidate.type === 'FUSE_ACES')!;
    expect(actionText(action, view)).toMatch(/Mausoléu/);
    const fused = applyAction(state, P1, action);
    if (!fused.ok) throw new Error(fused.error.message);
    const result = applyAction(fused.state, P1, { type: 'RESURRECT_PLUS', special: { cardId: state.graveyard[0].id } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const texts = [...fused.events, ...result.events].filter((event) => event.type === 'MausoleumActivated' || event.type === 'SpecialResurrected').map((event) => eventText(event, names));
    expect(texts).toHaveLength(2);
    expect(texts.every((text) => typeof text === 'string' && text.length > 0)).toBe(true);
  });

  it('os efeitos: o lançamento, os tiques e o fim', () => {
    const s = setup({ p1: { hand: ['A', 'J', 'K', 'Q'] } });
    const names = namesFor(P1);
    const [a, j, k, q] = ['A', 'J', 'K', 'Q'].map((kind) => s.players[0].hand.find((c) => c.kind === kind)!);
    const line = (event: GameEvent) => eventText(event, names);
    expect(actionText({ type: 'CAST_EFFECT', effect: 'POISON', cardIds: [a.id, j.id] }, viewFor(s, P1))).toBe(`Veneno (${cardText(a)} + ${cardText(j)})`);
    expect(actionText({ type: 'CAST_EFFECT', effect: 'FREEZE', cardIds: [a.id, q.id], row: 'DEF' }, viewFor(s, P1))).toMatch(/^Congelamento .* na sua fileira de Defesa$/);
    expect(line({ type: 'EffectCast', player: P2, target: P1, effect: 'DEATH', cards: [k, j] })).toBe(`Bot lançou Morte com ${cardText(k)} ${cardText(j)}`);
    expect(line({ type: 'PoisonTicked', player: P2, damage: 50, left: 2 })).toMatch(/^O Veneno tirou 50 de vida d/);
    const dead = { id: 'x', kind: 'NUM', value: 2, suit: 'copas' } as const;
    expect(line({ type: 'DeathTicked', player: P2, cards: ['x', 'y'], dead: [dead], left: 1 })).toMatch(/^A Morte tirou 1 de 2 cartas .*; 1 foi ao cemitério$/);
    expect(line({ type: 'EffectEnded', player: P2, effect: 'SILENCE', reason: 'PURIFIED' })).toMatch(/^Silêncio .*: purificado$/);
    expect(line({ type: 'EffectEnded', player: P2, effect: 'FREEZE', reason: 'TIME', row: 'ATK' })).toMatch(/^O Congelamento na fileira de Ataque .*: acabou$/);
    expect(line({ type: 'DevastationCanceled', player: P2, reason: 'FROZEN' })).toMatch(/^O gelo na fileira .* segurou a Devastação devolvida/);
  });

  it('Defender e as Q do Reflect (regras 16)', () => {
    const s = setup({ config: { defendChoice: true }, phase: { kind: 'ORDER_CHOICE', player: P1 }, initiative: P1 });
    expect(actionText({ type: 'DEFEND' }, viewFor(s, P1))).toBe('Defender');
    expect(eventText({ type: 'OrderChosen', player: P2, first: false, defend: true, turnOrder: [P1, P2] }, names)).toBe(
      'Bot escolheu defender',
    );
    const q = { id: 'b1-copas-Q', kind: 'Q', suit: 'copas' } as const;
    expect(eventText({ type: 'DefenseBuffsBroken', player: P2, cards: [q, q] }, names)).toBe('2 Q do Bot quebraram no Reflect');
  });

  it('cartas com naipe; Selvagem pelo nome', () => {
    expect(cardText({ id: 'x', kind: 'NUM', value: 7, suit: 'copas' })).toBe('7♥');
    expect(cardText({ id: 'y', kind: 'J', suit: 'espadas' })).toBe('J♠');
    expect(cardText({ id: 'z', kind: 'WILD' })).toBe('Selvagem');
  });

  it('toda ação legal tem texto, e o ataque mostra ATK contra DEF (exemplo 1 da §1.13)', () => {
    const s = setup({ p1: { hand: ['J', 'Q', 'K', 'A', 'W'], attack: [3, 7, 9], attackBuffs: ['J'] }, p2: { defense: [5, 8], defenseBuffs: ['Q'], guard: 1 } });
    const view = viewFor(s, P1);
    const texts = legalActions(view).map((a) => actionText(a, view));
    expect(texts.every((t) => t.length > 0 && !t.includes('undefined'))).toBe(true);
    expect(texts).toContain('Declarar o ataque (ATK 38 contra DEF 26)');
  });

  it('a Ressurreição com troca diz a carta que sai, e o passe da janela diz que guarda (ponto 16)', () => {
    const s = setup({
      phase: { kind: 'RESURRECTION', player: P1, next: null },
      roundKind: 'EQUIP',
      p1: { attack: [7, 7, 7, 7, 2, 3, 4], defense: [2, 3, 4, 5, 6, 8, 9] },
      graveyard: [10],
    });
    s.players[0].resurrections = [{ row: 'ATK', value: 7, formedAtRound: 3 }];
    const view = viewFor(s, P1);
    const [ten] = view.graveyard;
    const nine = view.self.defenseRow[6]!;
    expect(actionText({ type: 'PASS' }, view)).toBe('Guardar a Ressurreição');
    expect(actionText({ type: 'RESURRECT', cardId: ten!.id, row: 'DEF' }, view)).toBe(
      `Ressuscitar ${cardText(ten!)} no lugar de ${cardText(nine)}, a última da fileira de Defesa (que vai ao cemitério)`,
    );
  });

  it('o Equipar com order (E2) diz cada carta com o seu destino, na ordem escolhida', () => {
    const s = setup({ round: 1, roundKind: 'EQUIP', phase: { kind: 'EQUIP' }, p1: { pending: [3, 9] } });
    const view = viewFor(s, P1);
    const [three, nine] = view.self.pending;
    const text = actionText({ type: 'EQUIP', destinations: ['ATK', 'DEF'], order: [nine!.id, three!.id] }, view);
    expect(text).toBe(`Equipar: ${cardText(nine!)} → Fileira de Ataque, ${cardText(three!)} → Fileira de Defesa`);
  });

  it('eventos viram frases; janelas de reação não aparecem', () => {
    const e = (event: GameEvent) => eventText(event, names);
    expect(e({ type: 'DamageDealt', attacker: P1, defender: P2, attack: 38, defense: 13, damage: 25 })).toBe('Ataque de você: 38 contra 13 → 25 de dano');
    expect(e({ type: 'ReactionWindowOpened', responder: P2, trigger: 'ATTACK' })).toBeNull();
    expect(e({ type: 'CardsDealt', player: P2, count: 4 })).toBe('Bot recebeu 4 cartas');
    expect(e({ type: 'GameOver', result: { kind: 'WIN', winner: P2, reason: 'EXODIA' } })).toBe('Fim de jogo: Bot venceu (Juízo Final)');
  });

  it('o corte da iniciativa (regra 9) diz quem tem a iniciativa e o que foi ao cemitério', () => {
    const e = (event: GameEvent) => eventText(event, names);
    const jack = { id: 'j', kind: 'J', suit: 'espadas' } as const;
    const queen = { id: 'q', kind: 'Q', suit: 'copas' } as const;
    expect(e({ type: 'InitiativeCapPenalty', player: P2, cards: [jack] })).toBe(
      'Bot tem a iniciativa: só 1 J e 1 Q por Equipar; J♠ foi para o cemitério',
    );
    expect(e({ type: 'InitiativeCapPenalty', player: P1, cards: [jack, queen] })).toBe(
      'Com a iniciativa, só 1 J e 1 Q por Equipar: J♠ e Q♥ foram para o cemitério',
    );
  });

  it('a fileira leva o artigo certo: do Ataque, da Defesa, no Ataque, na Defesa', () => {
    const e = (event: GameEvent) => eventText(event, names);
    const seven = { id: 's', kind: 'NUM', value: 7, suit: 'ouros' } as const;
    expect(e({ type: 'CardsRemovedFromRow', player: P2, row: 'DEF', cards: [seven] })).toBe('Saiu 7♦ da Defesa do Bot');
    expect(e({ type: 'CardsRemovedFromRow', player: P1, row: 'ATK', cards: [seven] })).toBe('Saiu 7♦ do Ataque de você');
    expect(e({ type: 'QuadFormed', player: P2, quad: { row: 'DEF', value: 6 } })).toBe(
      'Bot formou uma quadra de 6 na Defesa: +6 e 1 Ressurreição',
    );
    expect(e({ type: 'QuadFormed', player: P1, quad: { row: 'ATK', value: 9 } })).toBe(
      'Você formou uma quadra de 9 no Ataque: +9 e 1 Ressurreição',
    );
  });

  it('o Selvagem na Armadilha e no Sacrifício diz o papel', () => {
    const e = (event: GameEvent) => eventText(event, names);
    const wild = { id: 'w', kind: 'WILD' } as const;
    const ace = { id: 'a', kind: 'A', suit: 'paus' } as const;
    const jack = { id: 'j', kind: 'J', suit: 'espadas' } as const;
    const queen = { id: 'q', kind: 'Q', suit: 'copas' } as const;
    expect(e({ type: 'TrapUsed', player: P1, card: wild, as: 'A', target: jack, targetOwner: P2 })).toBe(
      'Você usou Armadilha com Selvagem (como A) e destruiu J♠ do Bot',
    );
    expect(e({ type: 'TrapUsed', player: P1, card: ace, target: jack, targetOwner: P2 })).toBe('Você usou Armadilha (A♣) e destruiu J♠ do Bot');
    expect(e({ type: 'Sacrificed', player: P2, card: wild, as: 'Q', target: queen, targetOwner: P1 })).toBe(
      'Bot sacrificou Selvagem (como Q) e destruiu Q♥ de você',
    );
  });

  it('todo tipo de evento de uma partida real tem tratamento', () => {
    const created = createGame(makeConfig(), 'eventos', [P1, P2]);
    if (!created.ok) throw new Error(created.error.message);
    let s = created.state;
    for (let i = 0; i < 400 && s.phase.kind !== 'GAME_OVER'; i += 1) {
      const actor = s.players.map((p) => p.id).find((id) => legalActions(viewFor(s, id)).length > 0)!;
      const result = applyAction(s, actor, legalActions(viewFor(s, actor))[0]);
      if (!result.ok) throw new Error(result.error.message);
      for (const ev of result.events) expect(() => eventText(ev, names)).not.toThrow();
      s = result.state;
    }
  });
});

describe('mesa no terminal', () => {
  it('mostra vida, guarda, buffs, fileiras, mão do oponente só como quantidade, monte e cemitério', () => {
    const s = setup({ p1: { hand: ['J'], attack: [4, 6], attackBuffs: ['J'] }, p2: { hand: ['Q', 'K'], guard: 2, hp: 70 }, graveyard: [5, 'A'] });
    const board = renderBoard(viewFor(s, P1), names);
    for (const piece of ['Vida 70', 'Guarda: 2 K', 'Mão: 2 cartas', 'Monte', 'Cemitério 2', 'ATK 20', 'Sua vez: fase principal']) {
      expect(board).toContain(piece);
    }
    expect(board).not.toMatch(/Q[♥♦♠♣]/);
  });

  it('a Defesa Absoluta em duas fases: o escudo e os 4 Q (regra 7)', () => {
    const shield = renderBoard(viewFor(setup({ p2: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'], absoluteDefense: true } }), P1), names);
    expect(shield).toContain('Defesa Absoluta (escudo)');
    const wall = renderBoard(viewFor(setup({ p2: { defenseBuffs: ['Q', 'Q', 'Q', 'Q'] } }), P1), names);
    expect(wall).toContain('Fortaleza (4 Q): a Defesa não perde a frente');
    expect(wall).not.toContain('escudo');
    expect(eventText({ type: 'AbsoluteDefenseEnded', player: P2 }, names)).toBe('O escudo da Defesa Absoluta do Bot acabou; os 4 Q ficam na Fortaleza');
  });
});

describe('askChoice', () => {
  it('repete a pergunta até receber um número válido', async () => {
    const io = scriptedIo(['9', 'abc', '2']);
    expect(await askChoice(io, 'Escolha', ['a', 'b'])).toBe(1);
    expect(io.output.filter((l) => l.startsWith('Digite'))).toHaveLength(2);
  });
});

describe('partida no terminal (roteirizada)', () => {
  it('joga até o fim contra o greedy, mostra o resultado e salva um replay reproduzível', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'coringa-play-'));
    const io = scriptedIo(() => '1');
    const outcome = await playGame({ io, seed: 'roteiro', bot: 'greedy', config: makeConfig(), saveDir: dir });
    expect(io.output.join('\n')).toContain('Fim de jogo');
    expect(outcome.savedTo).toBe(join(dir, 'roteiro.json'));
    const saved = JSON.parse(readFileSync(outcome.savedTo!, 'utf8'));
    expect(saved.players).toEqual([HUMAN, BOT]);
    let s = (() => {
      const c = createGame(saved.config, saved.seed, saved.players);
      if (!c.ok) throw new Error(c.error.message);
      return c.state;
    })();
    for (const step of saved.steps) {
      const r = applyAction(s, step.player, step.action);
      if (!r.ok) throw new Error(r.error.message);
      s = r.state;
    }
    expect(s.phase).toEqual({ kind: 'GAME_OVER', result: outcome.result });
  });

  it('pergunta o Equipar carta a carta e não pergunta quando só há uma opção', async () => {
    let n = 0;
    const io = scriptedIo(() => (n++ % 2 === 0 ? '2' : '1'));
    await playGame({ io, seed: 'equipar', bot: 'random', config: makeConfig(), saveDir: null });
    const text = io.output.join('\n');
    expect(text).toMatch(/Carta 1\/\d: /);
    expect(text).toContain('Fileira de Defesa');
  });

  it('sair no meio (Ctrl+C ou fim da entrada) encerra sem erro e salva a partida até ali', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'coringa-sair-'));
    let n = 0;
    const io = scriptedIo(() => {
      if (n++ >= 10) throw new QuitSignal();
      return '1';
    });
    const outcome = await playGame({ io, seed: 'sair', bot: 'greedy', config: makeConfig(), saveDir: dir });
    expect(outcome.result).toBeNull();
    expect(io.output.join('\n')).toContain('Partida interrompida');
    expect(JSON.parse(readFileSync(outcome.savedTo!, 'utf8')).steps.length).toBeGreaterThan(0);
  });

  it('no terminal de verdade, o fim da entrada encerra com código 0', () => {
    const cli = fileURLToPath(new URL('../src/cli/play.ts', import.meta.url));
    const r = spawnSync(process.execPath, [cli, '--semente', 'teste-fim-da-entrada'], { input: '', encoding: 'utf8' });
    rmSync(join(REPLAYS_DIR, 'teste-fim-da-entrada.json'), { force: true });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Partida interrompida');
  });
});

describe('o Roubo S+ no terminal (spec 2026-12-03-roubo-s-mais §7)', () => {
  const ace = (id: string) => ({ id, kind: 'A' as const, suit: 'copas' as const });
  const jack = { id: 'j9', kind: 'J' as const, suit: 'ouros' as const };
  const queen = { id: 'q9', kind: 'Q' as const, suit: 'copas' as const };
  const stolen = (player: PlayerId, card: typeof jack | typeof queen): GameEvent => ({
    type: 'BuffStolen',
    player,
    from: player === P1 ? P2 : P1,
    card,
    as: card.kind,
    aces: [ace('a1'), ace('a2')],
  });

  it('a frase da faixa: quem roubou, o artigo da carta e de quem', () => {
    expect(eventText(stolen(P1, jack), names)).toBe('Você roubou o J♦ do Bot com o Roubo S+');
    expect(eventText(stolen(P2, jack), names)).toBe('Bot roubou o seu J♦ com o Roubo S+');
    expect(eventText(stolen(P2, queen), names)).toBe('Bot roubou a sua Q♥ com o Roubo S+');
  });

  it('a jogada no menu diz os Ases e o alvo', () => {
    const s = setup({ p1: { hand: ['A', 'A'] }, p2: { attackBuffs: ['J'] } });
    const view = viewFor(s, P1);
    const action = legalActions(view).find((a) => a.type === 'SUPER_STEAL')!;
    const target = view.opponent.attackBuffs[0]!;
    expect(actionText(action, view)).toBe(`Roubo S+ (${view.self.hand.map(cardText).join(' + ')}): roubar ${cardText(target)} dos Bônus de Ataque do oponente`);
  });
});
