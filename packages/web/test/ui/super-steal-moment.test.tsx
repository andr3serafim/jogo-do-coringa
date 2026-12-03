// A Lâmina, a animação do Roubo S+ na mesa (spec 2026-12-03-roubo-s-mais §6.1 e §8): dos dois lados, as fases, a placa só da vítima, a
// faixa de quem roubou, o som e o movimento reduzido.
import type { GameEvent, SpecialCard } from '@coringa/engine';
import { SUPER_STEAL_MS } from '@coringa/protocol';
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Cue } from '../../src/model/sound.ts';
import { SUPER_STEAL_AT, SUPER_STEAL_MOTION } from '../../src/model/super-steal-motion.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import type { ViewSpec } from '../fixtures.ts';
import { advance, cleanup, connect, emit, MINE, mount, stage, THEIRS } from './anim-harness.tsx';

afterEach(cleanup);

const ALVO: SpecialCard = { id: 'alvo', kind: 'J', suit: 'paus' };
const AS1: SpecialCard = { id: 'as1', kind: 'A', suit: 'copas' };
const AS2: SpecialCard = { id: 'as2', kind: 'A', suit: 'paus' };
const steal = (player: 'p1' | 'p2'): GameEvent => ({ type: 'BuffStolen', player, from: player === 'p1' ? 'p2' : 'p1', card: ALVO, as: 'J', aces: [AS1, AS2] });

/** Duda rouba o seu J. */
const VICTIM_BEFORE: ViewSpec = { ...THEIRS, self: { ...THEIRS.self, attackBuffs: [ALVO] } };
const VICTIM_AFTER: ViewSpec = {
  ...THEIRS,
  self: { ...THEIRS.self, attackBuffs: [] },
  opponent: { ...THEIRS.opponent, hand: ['K'], attackBuffs: ['J', ALVO] },
  graveyard: [3, 5, 8, AS1, AS2],
};
/** Você rouba o J de Duda. */
const THIEF_BEFORE: ViewSpec = { ...MINE, self: { ...MINE.self, hand: [AS1, AS2, 'K'] }, opponent: { ...MINE.opponent, attackBuffs: [ALVO] } };
const THIEF_AFTER: ViewSpec = {
  ...MINE,
  self: { ...MINE.self, hand: ['K'], attackBuffs: ['J', 'WILD', ALVO] },
  opponent: { ...MINE.opponent, attackBuffs: [] },
  graveyard: [3, 5, 8, AS1, AS2],
};

const layer = (root: HTMLElement) => root.querySelector('[data-momento="BuffStolen"]');
const plate = (root: HTMLElement) => root.querySelector('[data-placa-momento]');

describe('a Lâmina, do lado da vítima', () => {
  it('as fases, a placa até o golpe, e a camada sai quando o pulso da chegada acaba', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'rise');
    expect(plate(m.container)).toHaveTextContent('Duda rouba o seu J♣ com o Roubo S+');
    expect(plate(m.container)).toHaveAttribute('data-visivel', 'true');
    // Os Ases saem dos versos dele: duas cópias, e o verso que vira.
    expect(m.container.querySelectorAll('[data-lamina-as]')).toHaveLength(2);
    expect(m.container.querySelector('[data-momento-verso]')).not.toBeNull();
    advance(SUPER_STEAL_AT.fuseAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'fuse');
    advance(SUPER_STEAL_AT.strikeAt - SUPER_STEAL_AT.fuseAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'strike');
    advance(SUPER_STEAL_AT.impactAt - SUPER_STEAL_AT.strikeAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'land');
    expect(plate(m.container)).not.toHaveAttribute('data-visivel');
    advance(SUPER_STEAL_AT.arriveAt - SUPER_STEAL_AT.impactAt);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'arrive');
    // A placa não volta na chegada: ela é do começo ao golpe.
    expect(plate(m.container)).not.toHaveAttribute('data-visivel');
    advance(SUPER_STEAL_MOTION.pulseMs - 1);
    expect(layer(m.container)).not.toBeNull();
    advance(1);
    expect(layer(m.container)).toBeNull();
  });

  it('a luz da fusão (halo, raios e o clarão do encaixe) vive na carta fundida, uma de cada', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    const fused = m.container.querySelector('[data-lamina-fundida]')!;
    for (const part of ['halo', 'raios', 'clarao']) expect(fused.querySelectorAll(`[data-lamina-${part}]`)).toHaveLength(1);
    // O clarão é só em volta da carta: nada da luz fica fora da carta fundida.
    expect(m.container.querySelectorAll('[data-lamina-clarao]')).toHaveLength(1);
  });

  it('na viagem, a carta roubada de verdade voa no tempo da viagem, com o contorno de ouro; o rastro e o pulso são da camada', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    const stolen = m.container.querySelector<HTMLElement>('[data-card-id="alvo"]')!;
    expect(stolen).toHaveAttribute('data-viagem', 'true');
    expect(stolen.style.getPropertyValue('--viagem-ms')).toBe(`${SUPER_STEAL_MOTION.travelMs / 1000}s`);
    expect(stolen.style.getPropertyValue('--viagem-atraso')).toBe(`${SUPER_STEAL_AT.impactAt / 1000}s`);
    expect(m.container.querySelectorAll('[data-lamina-rastro] > *')).toHaveLength(8);
    expect(m.container.querySelectorAll('[data-lamina-pulso]')).toHaveLength(1);
    // Terminada a batida, a carta não viaja mais.
    advance(SUPER_STEAL_MS + SUPER_STEAL_MOTION.pulseMs);
    expect(m.container.querySelector('[data-card-id="alvo"]')).not.toHaveAttribute('data-viagem');
  });

  it('o seu J fica no lugar até o golpe; os Ases só aparecem no cemitério quando a cópia chega', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(m.container.querySelector('[data-card-id="as2"]')).toHaveAttribute('data-entra', String((SUPER_STEAL_AT.impactAt + TABLE_MOTION.exitMs) / 1000));
  });

  it('a carta nova do topo do cemitério começa apagada (o `snap`): a lápide não a mostra antes de o Ás fundido chegar', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(m.container.querySelector<HTMLElement>('[data-cemiterio] [data-card-id="as2"]')!.style.opacity).toBe('0');
  });

  it('o mesmo vale para o Ás do Roubo comum do Bot (a lápide reaproveitava a carta de antes)', () => {
    const n3 = { id: 'n3', kind: 'NUM', value: 6, suit: 'copas' } as const;
    const m = mount(THEIRS, { training: 'medio' });
    emit(m, { ...THEIRS, graveyard: [3, 5, 8, AS1] }, [{ type: 'CardStolen', player: 'p2', from: 'p1', card: n3, fromRow: 'ATK', toRow: 'ATK', ace: AS1 }]);
    expect(m.container.querySelector<HTMLElement>('[data-cemiterio] [data-card-id="as1"]')!.style.opacity).toBe('0');
  });
});

describe('a Lâmina, do lado de quem roubou', () => {
  it('sem placa: as cópias saem dos seus Ases, e a faixa diz o roubo', () => {
    const m = mount(THIEF_BEFORE, { training: 'medio' });
    emit(m, THIEF_AFTER, [steal('p1')]);
    expect(layer(m.container)).toHaveAttribute('data-fase', 'rise');
    expect(plate(m.container)).toBeNull();
    expect(m.container.querySelectorAll('[data-lamina-as]')).toHaveLength(2);
    expect(m.container.querySelector('[data-momento-verso]')).toBeNull();
    advance(10);
    expect(m.container.querySelector('[data-fita]')).toHaveAttribute('data-faixa', 'Você roubou o J♣ de Duda com o Roubo S+');
    // Os seus Ases ficam escondidos (a cópia é que sobe) até chegarem ao cemitério.
    expect(m.container.querySelector('[data-card-id="as2"]')).toHaveAttribute('data-entra');
  });

  it('a batida dura o tempo do protocolo', () => {
    const m = mount(THIEF_BEFORE, { training: 'medio' });
    emit(m, THIEF_AFTER, [steal('p1')]);
    advance(SUPER_STEAL_MS - 10);
    expect(m.container.querySelector('[data-ocupado]')).not.toBeNull();
    advance(20);
    expect(m.container.querySelector('[data-ocupado]')).toBeNull();
  });
});

describe('o som da Lâmina', () => {
  function mountWithSound(spec: ViewSpec, options: Parameters<typeof connect>[1] = {}) {
    const base = connect(spec, options);
    const played: Cue[] = [];
    const api: SoundApi = { play: (cue) => void played.push(cue), setEnabled: () => {}, cut: () => {} };
    const rendered = render(
      <SoundContext value={api}>
        <PlayTable session={base.session} training="medio" />
      </SoundContext>,
    );
    return { ...base, ...rendered, played };
  }

  it('o sopro na saída dos Ases, a fusão até o encaixe e o pouso quando a carta roubada chega', () => {
    const m = mountWithSound(VICTIM_BEFORE);
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(10);
    expect(m.played).toEqual(['carta']);
    const fusao = SUPER_STEAL_AT.lockAt - SUPER_STEAL_MOTION.glideMs;
    advance(fusao - 10);
    expect(m.played).toEqual(['carta', 'fusao']);
    const pouso = SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs;
    advance(pouso - fusao - 1);
    expect(m.played).toEqual(['carta', 'fusao']);
    advance(1);
    expect(m.played).toEqual(['carta', 'fusao', 'pouso']);
  });

  it('com movimento reduzido os três sons tocam do mesmo jeito (o pouso também)', () => {
    const m = mountWithSound(VICTIM_BEFORE, { prefs: { reduceMotion: true } });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    // Em dois passos: num `advance` só, o React desmontaria a camada depois de todos os timers e o teste não veria o pouso calado.
    advance(SUPER_STEAL_AT.impactAt + 10);
    advance(SUPER_STEAL_AT.arriveAt - SUPER_STEAL_AT.impactAt - 10 - TABLE_MOTION.dropMs);
    expect(m.played).toEqual(['carta', 'fusao', 'pouso']);
  });

  it('pulado antes, nada mais soa', () => {
    const m = mountWithSound(VICTIM_BEFORE);
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(100);
    act(() => stage(m.container).click());
    advance(3_000);
    expect(m.played).toEqual(['carta']);
  });
});

describe('a Lâmina com movimento reduzido e no pulo', () => {
  it('com movimento reduzido nada voa: sem cópias, só a placa', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio', prefs: { reduceMotion: true } });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    expect(layer(m.container)).toHaveAttribute('data-reduzido', 'true');
    expect(m.container.querySelector('[data-lamina-as], [data-lamina-fundida], [data-momento-verso]')).toBeNull();
    // Nem luz: sem halo, raios, clarão, rastro nem pulso; e a carta roubada não viaja (aparece no destino).
    expect(m.container.querySelector('[data-lamina-halo], [data-lamina-raios], [data-lamina-clarao], [data-lamina-rastro], [data-lamina-pulso]')).toBeNull();
    expect(m.container.querySelector('[data-card-id="alvo"]')).not.toHaveAttribute('data-viagem');
    expect(plate(m.container)).toHaveAttribute('data-visivel', 'true');
  });

  it('o pulo tira a camada e mostra a mesa de depois na hora', () => {
    const m = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(m, VICTIM_AFTER, [steal('p2')]);
    advance(400);
    act(() => stage(m.container).click());
    expect(layer(m.container)).toBeNull();
    expect(m.container.querySelector('[data-card-id="as2"]')).not.toHaveAttribute('data-entra');
  });
});

describe('o véu da Lâmina', () => {
  const veil = (root: HTMLElement) => root.querySelector('[data-cortina][data-ativa][data-veu="momento"]');

  it('a vítima tem o véu leve; quem roubou vê a mesa à vista, com a faixa', () => {
    const victim = mount(VICTIM_BEFORE, { training: 'medio' });
    emit(victim, VICTIM_AFTER, [steal('p2')]);
    advance(10);
    expect(veil(victim.container)).not.toBeNull();
    cleanup();
    const thief = mount(THIEF_BEFORE, { training: 'medio' });
    emit(thief, THIEF_AFTER, [steal('p1')]);
    advance(10);
    expect(thief.container.querySelector('[data-cortina][data-ativa]')).toBeNull();
  });
});
