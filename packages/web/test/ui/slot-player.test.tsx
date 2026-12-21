// A barreira do Slot da Sorte no player (`useBeatPlayer`) e no palco: a abertura, o GIRAR, o giro automático, o pular, o pulo antes do Slot,
// o state novo, dois Slots no passo e a compra da rodada seguinte que só entra depois do Slot. O tempo é o dos timers falsos.
import { RULES_VERSION, viewEvents, viewFor, type GameEvent, type NumCard } from '@coringa/engine';
import { act as engineAct, P1, player, setup } from '@coringa/engine/testing';
import { SLOT_SPIN_MS, SLOT_WAIT_MS, type StateMessage } from '@coringa/protocol';
import { act, cleanup as unmountAll, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dealsOf } from '../../src/model/effects.ts';
import { EMPTY_HISTORY } from '../../src/model/history.ts';
import type { PastGame } from '../../src/model/past-games.ts';
import type { ReplayTrack } from '../../src/model/replay-track.ts';
import { DEFAULT_PREFS } from '../../src/model/storage.ts';
import { FlashLock } from '../../src/model/flash.ts';
import { SLOT_AT } from '../../src/model/slot-motion.ts';
import { segmentsOf } from '../../src/model/slot-segments.ts';
import { buildTimeline } from '../../src/model/timeline.ts';
import { useAnim, type Anim } from '../../src/ui/anim/context.ts';
import { Stage } from '../../src/ui/anim/Stage.tsx';
import { useBeatPlayer, type BeatPlayerOptions } from '../../src/ui/anim/useBeatPlayer.ts';
import { ReplayViewer } from '../../src/ui/screens/ReplayViewer.tsx';
import { useSession } from '../../src/ui/useSession.ts';
import { scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { advance, busy, cleanup, connect, emit, mount, THEIRS, TURN } from './anim-harness.tsx';

afterEach(cleanup);

const num = (id: string, value: NumCard['value']): NumCard => ({ id, kind: 'NUM', value, suit: 'copas' });
const nine = num('nove-do-slot', 9);
const eight = num('oito-do-slot', 8);
const drawn = (card: NumCard): GameEvent => ({ type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card, pool: [card.id] });
const ROUND: GameEvent = { type: 'RoundStarted', round: 8, kind: 'ATTACK' };
const RESURRECTED: GameEvent = { type: 'Resurrected', player: 'p1', card: num('sete-da-janela', 7), row: 'ATK' };

/** O player sozinho: abre num `state` parado e recebe `events` ao vivo, com os timers falsos. */
function play(events: GameEvent[], options: Partial<BeatPlayerOptions> = {}) {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  const { view } = scenarioAt(THEIRS);
  const hook = renderHook(({ state }: { state: StateMessage }) => useBeatPlayer(state, { reducedMotion: false, decisionPending: false, ...options }), {
    initialProps: { state: stateMessage(view, { seq: 1 }) },
  });
  hook.rerender({ state: stateMessage(view, { seq: 2, events }) });
  const now = () => hook.result.current;
  const type = () => now().beat?.event.type ?? null;
  return { hook, now, type, next: (more: GameEvent[]) => hook.rerender({ state: stateMessage(view, { seq: 3, events: more }) }) };
}

describe('a barreira do Slot no player', () => {
  it('sem clique, gira sozinho em 5 s', () => {
    const p = play([drawn(nine), ROUND]);
    expect(p.type()).toBe('LuckSlotDrawn');
    expect(p.now().slot?.stage).toBe('intro');
    advance(1_599);
    expect(p.now().slot?.stage).toBe('intro');
    advance(1);
    expect(p.now().slot?.stage).toBe('wait');
    advance(4_999);
    expect(p.now().slot?.stage).toBe('wait');
    advance(1);
    expect(p.now().slot).toMatchObject({ stage: 'spin', source: 'auto' });
    advance(SLOT_SPIN_MS - 1);
    expect(p.type()).toBe('LuckSlotDrawn');
    advance(1);
    // 6 600 + o giro (SLOT_SPIN_MS, 6 000): a batida do RoundStarted começa em 12 600 ms.
    expect(p.type()).toBe('RoundStarted');
    expect(p.now().slot).toBeNull();
    expect(p.now().segment).toBe(1);
  });

  it('o clique abre a barreira mais cedo', () => {
    const p = play([drawn(nine), ROUND]);
    advance(2_600);
    act(() => {
      expect(p.now().spin(0, 'click')).toBe(true);
    });
    expect(p.now().slot).toMatchObject({ stage: 'spin', source: 'click' });
    // Um segundo giro não gira de novo.
    act(() => {
      expect(p.now().spin(0, 'click')).toBe(false);
    });
    expect(p.now().curtain).toBe(true);
    advance(SLOT_AT.revealEnd - 1);
    expect(p.now().curtain).toBe(true);
    // A cortina desce em 2 600 + revealEnd (a descida passa pela trava de flash: um timer a mais, 1 ms nos timers falsos). O contador e as
    // vagas ficam à vista na entrega.
    advance(2);
    expect(p.now().curtain).toBe(false);
    expect(p.now().delivered.size).toBe(0);
    advance(SLOT_AT.flyEnd - SLOT_AT.revealEnd - 1);
    expect([...p.now().delivered].map((beat) => beat.event.type)).toEqual(['LuckSlotDrawn']);
    advance(SLOT_AT.end - SLOT_AT.flyEnd - 1);
    expect(p.type()).toBe('LuckSlotDrawn');
    advance(1);
    // O RoundStarted começa em 7 600, e o relógio dele conta de lá.
    expect(p.type()).toBe('RoundStarted');
    const round = p.now().beat!;
    advance(100);
    expect(p.now().sinceBeat(round)).toBe(100);
  });

  it('o giro repassado de outro passo não gira', () => {
    // Um `spin` atrasado do passo de antes chega com o `seq` dele: o Slot deste passo espera o seu.
    const p = play([drawn(nine), ROUND], { relayedSpins: { seq: 1, slots: [0] } });
    advance(1_600);
    expect(p.now().slot?.stage).toBe('wait');
    advance(1_000);
    expect(p.now().slot?.stage).toBe('wait');
  });

  it('o giro repassado na abertura é guardado e gira quando o GIRAR apareceria', () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const { view } = scenarioAt(THEIRS);
    const live = stateMessage(view, { seq: 2, events: [drawn(nine), ROUND] });
    const hook = renderHook(
      ({ state, relayedSpins }: { state: StateMessage; relayedSpins: BeatPlayerOptions['relayedSpins'] }) =>
        useBeatPlayer(state, { reducedMotion: false, decisionPending: false, relayedSpins }),
      { initialProps: { state: stateMessage(view, { seq: 1 }), relayedSpins: null as BeatPlayerOptions['relayedSpins'] } },
    );
    hook.rerender({ state: live, relayedSpins: null });
    advance(500);
    hook.rerender({ state: live, relayedSpins: { seq: 2, slots: [0] } });
    expect(hook.result.current.slot?.stage).toBe('intro');
    advance(1_100);
    expect(hook.result.current.slot).toMatchObject({ stage: 'spin', source: 'relay' });
  });

  it('pular antes do giro não faz nada; depois, trava e entrega; o terceiro toque não faz nada', () => {
    const p = play([drawn(nine), ROUND]);
    advance(1_000);
    act(() => p.now().skipSlot());
    expect(p.now().slot).toMatchObject({ stage: 'intro', skippedTo: null });
    advance(1_000);
    act(() => {
      p.now().spin(0, 'click');
    });
    advance(500);
    // O 1º toque, 500 ms depois do giro, vai à trava: o segmento seguinte abre em 2 500 + (spinEnd − lockAt) = 4 100.
    act(() => p.now().skipSlot());
    expect(p.now().slot?.skippedTo).toBe(SLOT_AT.lockAt);
    expect(performance.now() - p.now().slot!.spunAt!).toBe(SLOT_AT.lockAt);
    advance(SLOT_AT.end - SLOT_AT.lockAt - 1);
    expect(p.type()).toBe('LuckSlotDrawn');
    advance(1);
    expect(p.type()).toBe('RoundStarted');
  });

  it('o 2º toque vai à entrega, e o 3º, depois da revelação, não muda nada', () => {
    const p = play([drawn(nine), ROUND]);
    advance(2_000);
    act(() => {
      p.now().spin(0, 'click');
    });
    advance(500);
    act(() => p.now().skipSlot());
    advance(100);
    act(() => p.now().skipSlot());
    expect(p.now().slot?.skippedTo).toBe(SLOT_AT.revealEnd);
    // A cortina desce na hora (o alvo já passou da revelação; a trava de flash a desce no timer seguinte).
    advance(1);
    expect(p.now().curtain).toBe(false);
    advance(399);
    act(() => p.now().skipSlot());
    expect(p.now().slot?.skippedTo).toBe(SLOT_AT.revealEnd);
    advance(SLOT_AT.end - SLOT_AT.revealEnd - 400 - 1);
    expect(p.type()).toBe('LuckSlotDrawn');
    advance(1);
    expect(p.type()).toBe('RoundStarted');
  });

  it('o pulo antes do Slot para na espera do GIRAR', () => {
    const p = play([RESURRECTED, drawn(nine), ROUND]);
    expect(p.type()).toBe('Resurrected');
    advance(300);
    act(() => p.now().skip());
    // A Ressurreição acabou (as cartas dela remontaram, como no pulo de sempre) e o Slot abre já na espera, sem a abertura.
    expect(p.type()).toBe('LuckSlotDrawn');
    expect(p.now().slot?.stage).toBe('wait');
    expect(p.now().busy).toBe(true);
    expect(p.now().cut).toBe(false);
    expect(p.now().released.batch.has('sete-da-janela')).toBe(true);
    expect(p.now().sinceBeat(p.now().beat!)).toBe(1_600);
    // O giro automático conta daqui.
    advance(4_999);
    expect(p.now().slot?.stage).toBe('wait');
    advance(1);
    expect(p.now().slot).toMatchObject({ stage: 'spin', source: 'auto' });
    advance(SLOT_AT.end);
    expect(p.type()).toBe('RoundStarted');
  });

  it('a cortina do pulo antes do Slot, recusada pela trava de flash, sobe mesmo com o GIRAR logo depois', () => {
    const p = play([TURN, drawn(nine), ROUND]);
    advance(10);
    expect(p.now().curtain).toBe(false);
    // A trava recusa a primeira subida e deixa daqui a 300 ms.
    vi.spyOn(FlashLock.prototype, 'toggle').mockImplementationOnce(() => false);
    vi.spyOn(FlashLock.prototype, 'nextAllowed').mockImplementationOnce((atMs: number) => atMs + 300);
    act(() => p.now().skip());
    expect(p.now().slot?.stage).toBe('wait');
    expect(p.now().curtain).toBe(false);
    // O GIRAR na hora apaga os timers do Slot; a nova tentativa da cortina não é um deles.
    act(() => {
      expect(p.now().spin(0, 'click')).toBe(true);
    });
    advance(300);
    expect(p.now().curtain).toBe(true);
    vi.restoreAllMocks();
  });

  it('o pulo dentro do Slot e o state novo cancelam a barreira e o giro automático', () => {
    const inside = play([drawn(nine), ROUND]);
    advance(2_000);
    act(() => inside.now().skip());
    expect(inside.now().busy).toBe(false);
    act(() => {
      expect(inside.now().spin(0, 'click')).toBe(false);
    });
    advance(20_000);
    expect(inside.now().slot).toBeNull();
    cleanup();

    const replaced = play([drawn(nine), ROUND]);
    advance(2_000);
    replaced.next([]);
    advance(20_000);
    expect(replaced.now().slot).toBeNull();
    expect(replaced.now().delivered.size).toBe(0);
  });

  it('dois Slots no passo, um GIRAR cada, em sequência', () => {
    const p = play([drawn(nine), drawn(eight)]);
    expect(p.now().segments).toHaveLength(2);
    advance(2_600);
    act(() => {
      p.now().spin(0, 'click');
    });
    // O 2º Slot ainda não gira: é o do segmento seguinte.
    act(() => {
      expect(p.now().spin(1, 'click')).toBe(false);
    });
    advance(SLOT_AT.end - 1);
    expect(p.now().beat?.slot?.index).toBe(0);
    advance(1);
    // Em 7 600, o segundo segmento abre com o 2º Slot, na abertura dele.
    expect(p.now().beat?.slot?.index).toBe(1);
    expect(p.now().slot?.stage).toBe('intro');
    advance(1_600);
    expect(p.now().slot?.stage).toBe('wait');
    act(() => {
      p.now().spin(1, 'click');
    });
    advance(SLOT_AT.end - 1);
    expect(p.now().busy).toBe(true);
    advance(1);
    // O último Slot do passo encerra a linha do tempo no fim do giro dele.
    expect(p.now().busy).toBe(false);
  });

  it('sem Slot, um segmento só, como antes', () => {
    const p = play([RESURRECTED, ROUND]);
    expect(p.now().segments).toHaveLength(1);
    expect(p.now().slot).toBeNull();
    expect(p.now().segment).toBe(0);
  });
});

const girar = () => screen.queryByRole('button', { name: /^Girar o Slot da Sorte/ });

describe('o GIRAR na mesa', () => {
  it('sem clique, gira sozinho em 5 s e avisa o servidor uma vez', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [drawn(nine), ROUND]);
    expect(girar()).toBeNull();
    advance(1_600);
    expect(girar()).not.toBeNull();
    advance(5_000);
    expect(girar()).toBeNull();
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
    expect(m.connection.spin).toHaveBeenCalledWith(2, 0);
    advance(SLOT_AT.end + 1_000);
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
  });

  // Prévia do autor (2026-12-21): o GIRAR mostra quanto falta para girar sozinho, sem frase: um anel que esvazia e os segundos.
  const left = () => document.querySelector('[data-girar-segundos]')?.textContent ?? null;
  const ring = () => document.querySelector<SVGElement>('[data-girar-anel]');

  it('o temporizador do GIRAR conta os segundos até o giro automático, e o nome do botão diz o tempo', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [drawn(nine), ROUND]);
    advance(1_600);
    expect(left()).toBe('5');
    expect(girar()).toHaveAccessibleName('Girar o Slot da Sorte, gira sozinho em 5 s');
    advance(999);
    expect(left()).toBe('5');
    advance(1);
    expect(left()).toBe('4');
    expect(girar()).toHaveAccessibleName('Girar o Slot da Sorte, gira sozinho em 4 s');
    advance(3_000);
    expect(left()).toBe('1');
    advance(999);
    expect(left()).toBe('1');
    expect(m.connection.spin).not.toHaveBeenCalled();
    // O fim do anel é o giro automático de verdade (o do player, `slotAutoMs`): nenhum relógio próprio.
    advance(1);
    expect(girar()).toBeNull();
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
  });

  describe('o anel que esvazia', () => {
    // O jsdom não tem `animate`: grava cada animação pedida, os acertos de `currentTime` e os cancelamentos.
    let rings: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; times: number[]; cancelled: boolean }> = [];
    const original = Element.prototype.animate;
    beforeEach(() => {
      rings = [];
      Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
        const call = { el: this, frames, options, times: [] as number[], cancelled: false };
        rings.push(call);
        return {
          set currentTime(ms: number) {
            call.times.push(ms);
          },
          cancel() {
            call.cancelled = true;
          },
        } as unknown as Animation;
      } as Element['animate'];
    });
    afterEach(() => {
      Element.prototype.animate = original;
    });
    const ringAnims = () => rings.filter((call) => call.el.hasAttribute('data-girar-anel'));

    it('esvazia no prazo do giro automático, numa animação só: as viradas dos segundos não a mexem', () => {
      const m = mount(THEIRS);
      emit(m, THEIRS, [drawn(nine), ROUND]);
      advance(1_600);
      expect(ring()).not.toBeNull();
      // A duração é a espera do player, e o ponto de partida é o do prazo dele (aqui, o começo).
      expect(ringAnims()).toHaveLength(1);
      const [anim] = ringAnims();
      expect(anim!.el).toBe(ring());
      expect(anim!.options).toMatchObject({ duration: SLOT_WAIT_MS, easing: 'linear', fill: 'forwards' });
      expect(anim!.frames.map((frame) => frame.strokeDashoffset)).toEqual(['0', '100']);
      expect(anim!.times).toEqual([0]);
      // Depois de 1 s e de 3 s, o número trocou, e a animação segue a mesma: sem outra, sem novo acerto, sem cancelar (no Chromium, mexer
      // no atraso de uma animação em curso a adiantava, e o anel acabava em ~3 s).
      advance(1_000);
      expect(left()).toBe('4');
      advance(2_000);
      expect(left()).toBe('2');
      expect(ringAnims()).toHaveLength(1);
      expect(anim!.times).toEqual([0]);
      expect(anim!.cancelled).toBe(false);
    });

    it('com movimento reduzido, nenhuma animação', () => {
      const m = mount(THEIRS, { prefs: { reduceMotion: true } });
      emit(m, THEIRS, [drawn(nine), ROUND]);
      advance(1_600);
      expect(ring()).not.toBeNull();
      advance(3_000);
      expect(ringAnims()).toHaveLength(0);
    });
  });

  it('com movimento reduzido, o anel desce em degraus de 1 s, sem animação', () => {
    const m = mount(THEIRS, { prefs: { reduceMotion: true } });
    emit(m, THEIRS, [drawn(nine), ROUND]);
    advance(1_600);
    const steps = () => ring()!.getAttribute('stroke-dashoffset');
    expect(steps()).toBe('0');
    advance(1_000);
    expect(steps()).toBe('20');
    advance(2_000);
    expect(steps()).toBe('60');
    expect(left()).toBe('2');
  });

  it('o oponente não tem botão nem temporizador', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [{ type: 'LuckSlotDrawn', player: 'p2', row: 'ATK', value: 7, card: nine, pool: [nine.id] }, ROUND]);
    advance(1_600);
    expect(girar()).toBeNull();
    expect(left()).toBeNull();
    expect(ring()).toBeNull();
  });

  it('o clique gira, e o pulo depois do Slot não manda outro spin', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [drawn(nine), ROUND]);
    advance(2_600);
    act(() => {
      fireEvent.click(girar()!);
    });
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
    advance(SLOT_AT.end + 10);
    fireEvent.keyDown(document, { key: 'Escape' });
    advance(20_000);
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
  });

  it('o pulo na Ressurreição, pela mesa, para na espera do GIRAR', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [RESURRECTED, drawn(nine), ROUND]);
    advance(300);
    expect(girar()).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    // O GIRAR aparece na hora, e o giro automático conta daqui.
    expect(girar()).not.toBeNull();
    expect(m.connection.spin).not.toHaveBeenCalled();
    advance(4_999);
    expect(m.connection.spin).not.toHaveBeenCalled();
    advance(1);
    expect(m.connection.spin).toHaveBeenCalledTimes(1);
  });

  it('o state novo no meio da espera cancela o giro automático', () => {
    const m = mount(THEIRS);
    emit(m, THEIRS, [drawn(nine), ROUND]);
    advance(2_000);
    emit(m, THEIRS, [ROUND]);
    advance(20_000);
    expect(m.connection.spin).not.toHaveBeenCalled();
  });
});

/** O palco com uma sonda que lê o `Anim` do contexto. */
function probeTable(session: ReturnType<typeof connect>['session'], seen: { anim: Anim | null }) {
  function Probe() {
    seen.anim = useAnim();
    return null;
  }
  function Table() {
    const snapshot = useSession(session);
    return snapshot.state ? (
      <Stage snapshot={snapshot} reducedMotion={false} onSpin={(seq, slot) => session.spin(seq, slot)}>
        <Probe />
      </Stage>
    ) : null;
  }
  return render(<Table />);
}

/** O cenário de cfe1dafd: na janela da Ressurreição da rodada 1, com o monte vazio, P1 coleta o 7, forma a quina, o Slot sorteia e a rodada seguinte compra. */
function slotThenDeal() {
  const s = setup({ round: 1, roundKind: 'EQUIP', p1: { attack: [7, 7, 7, 7] }, graveyard: [7, 9], config: { luckSlot: true, resurrectSameTurn: true } });
  s.phase = { kind: 'RESURRECTION', player: P1, next: null };
  player(s, P1).resurrections = [{ row: 'ATK', value: 7, formedAtRound: s.round }];
  s.graveyard.push(...s.deck.splice(0));
  const seven = s.graveyard.find((card) => card.kind === 'NUM' && card.value === 7)!.id;
  const r = engineAct(s, P1, { type: 'RESURRECT', cardId: seven, row: 'ATK' });
  return { view: viewFor(r.state, P1), events: viewEvents(r.events, P1) };
}

describe('a compra da rodada seguinte', () => {
  it('os versos comprados pelo oponente depois do Slot não remontam nem voam de novo no fim das batidas', () => {
    const flights: HTMLElement[] = [];
    HTMLElement.prototype.animate = function (this: HTMLElement) {
      if (this.hasAttribute('data-verso')) flights.push(this);
      return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
    } as HTMLElement['animate'];
    try {
      const { view, events } = slotThenDeal();
      const m = mount(THEIRS);
      act(() => m.connection.emitState(stateMessage(view, { seq: 2, events })));
      for (let ms = 0; girar() === null && ms < 20_000; ms += 10) advance(10);
      act(() => {
        fireEvent.click(girar()!);
      });
      advance(SLOT_AT.end);
      // O segmento da compra abriu: os versos remontaram e voam daqui.
      const backs = [...m.container.querySelectorAll<HTMLElement>('[data-area-mao="p2"] [data-verso]')];
      expect(backs.length).toBeGreaterThan(0);
      const flown = flights.length;
      expect(flown).toBeGreaterThan(0);
      for (let ms = 0; busy(m.container) && ms < 20_000; ms += 100) advance(100);
      expect(busy(m.container)).toBe(false);
      advance(1_000);
      // No fim das batidas, os mesmos versos, e nenhum voo a mais.
      for (const back of backs) expect(back.isConnected).toBe(true);
      expect(flights.length).toBe(flown);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });

  it('o clique adianta a compra da rodada seguinte', () => {
    const { view, events } = slotThenDeal();
    const dealt = events.find((event): event is Extract<GameEvent, { type: 'CardsDealt' }> => event.type === 'CardsDealt' && event.player === P1)!;
    const id = dealt.cards![0]!.id;

    const base = connect(THEIRS);
    const seen: { anim: Anim | null } = { anim: null };
    probeTable(base.session, seen);
    act(() => base.connection.emitState(stateMessage(view, { seq: 2, events })));
    expect(events.findIndex((event) => event.type === 'LuckSlotDrawn')).toBeGreaterThanOrEqual(0);
    const absolute = seen.anim!.enterDelay(id)!;
    expect(absolute).toBeGreaterThan(0);
    const mark = seen.anim!.markOf(id);

    // O GIRAR aparece no fim da abertura do Slot (depois da Ressurreição); o clique vem 1 s depois.
    for (let ms = 0; girar() === null && ms < 20_000; ms += 10) advance(10);
    expect(girar()).not.toBeNull();
    advance(1_000);
    act(() => {
      fireEvent.click(girar()!);
    });
    expect(base.connection.spin).toHaveBeenCalledWith(2, 0);
    advance(SLOT_AT.end - 1);
    // Estacionado: o absoluto, e a mesma marca.
    expect(seen.anim!.enterDelay(id)).toBe(absolute);
    expect(seen.anim!.markOf(id)).toBe(mark);
    advance(1);
    // Na abertura do segmento seguinte, a carta remonta e o atraso conta dali.
    expect(seen.anim!.markOf(id)).toBe(mark + 1);
    // O atraso conta da abertura do segmento: (dealMs − originMs) / 1000.
    const beats = buildTimeline(events, { mode: 'live', reducedMotion: false, decisionPending: false, viewer: P1 });
    const dealMs = dealsOf(beats).cards.get(id)!;
    const segments = segmentsOf(beats);
    expect(absolute).toBe(dealMs / 1000);
    expect(seen.anim!.enterDelay(id)).toBe((dealMs - segments[1]!.originMs) / 1000);
  });
});


/** O giro começou: depois dele, a superfície do pular cobre a mesa. */
const spinning = () => document.querySelector('[data-slot-toque]') !== null;
const botDrawn = (card: NumCard): GameEvent => ({ type: 'LuckSlotDrawn', player: 'p2', row: 'ATK', value: 7, card, pool: [card.id] });

describe('o giro repassado, o do Bot e o do replay', () => {
  it('o spin repassado antes da espera gira quando o botão apareceria', () => {
    const P2: ViewSpec = { ...THEIRS, me: 'p2' };
    const m = mount(P2, { playerId: 'p2' });
    emit(m, P2, [drawn(nine), ROUND]);
    const seq = m.connection.state!.seq;
    advance(500);
    // O servidor repassa o GIRAR de p1 ainda na abertura: guardado, gira quando a espera abriria.
    act(() => m.connection.emit({ type: 'spin', spin: { t: 'spin', seq, slot: 0, deadline: null } }));
    advance(1_099);
    expect(spinning()).toBe(false);
    advance(1);
    expect(spinning()).toBe(true);
    // O Slot não é de p2: a conexão dele nunca manda `spin`.
    advance(SLOT_AT.end + 1_000);
    expect(m.connection.spin).not.toHaveBeenCalled();
  });

  it('o Bot e o replay giram em 1 s', () => {
    // No treino, o Slot do Bot espera SLOT_BOT_WAIT_MS: abre em 1,6 s e gira em 2,6 s.
    const m = mount(THEIRS, { training: 'medio' });
    emit(m, THEIRS, [botDrawn(nine), ROUND]);
    advance(2_599);
    expect(spinning()).toBe(false);
    advance(1);
    expect(spinning()).toBe(true);
    expect(m.connection.spin).not.toHaveBeenCalled();
    cleanup();
    unmountAll();

    // No replay, o mesmo, sem GIRAR (o Slot é do assento da vista, e ainda assim ninguém clica).
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const view = scenarioAt(THEIRS).view;
    const track: ReplayTrack = {
      frames: [
        { state: stateMessage(view, { seq: 1 }), round: view.round, history: EMPTY_HISTORY },
        { state: stateMessage(view, { seq: 2, events: [drawn(nine), ROUND] }), round: view.round, history: EMPTY_HISTORY },
      ],
      stoppedAt: null,
      rounds: [{ round: view.round, frame: 0 }],
    };
    const game: PastGame = {
      id: 'x',
      date: 0,
      mode: { kind: 'training', level: 'medio' },
      seat: 'p1',
      names: { me: 'Ana', opponent: 'Duda' },
      outcome: { gameNo: 1, cause: 'NORMAL', result: { kind: 'WIN', winner: 'p1', reason: 'HP' } },
      rounds: 1,
      score: { p1: 1, p2: 0 },
      rulesVersion: RULES_VERSION,
    };
    render(<ReplayViewer game={game} track={track} prefs={DEFAULT_PREFS} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Próximo passo' }));
    });
    advance(1_600);
    expect(spinning()).toBe(false);
    expect(girar()).toBeNull();
    advance(999);
    expect(spinning()).toBe(false);
    advance(1);
    expect(spinning()).toBe(true);
    expect(girar()).toBeNull();
  });
});
