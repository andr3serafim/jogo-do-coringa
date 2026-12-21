// A roleta do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Web"), a partir do relógio do player:
// 1. abertura (`SLOT_INTRO_AT`): as cartas da quina pulsam na mesa (a `Row`), um feixe sai da fileira da quina para o centro, a cortina sobe
//    (o player) e o relicário abre como portal; as velas e as brasas começam a acender, uma por vez (`lightOnAt`);
// 2. espera: o GIRAR (`SlotControl`, fora desta camada);
// 3. giro (`SLOT_AT`, ou `SLOT_SPECIAL_AT` na especial): o rolo corre com o rastro translúcido, desacelera carta a carta, quase para, passa do
//    ponto e trava (`reelOffset`); a moldura treme na trava;
// 4. revelação: a carta cresce, ganha o brilho dourado, os raios e as faíscas, tudo dentro da moldura. Na especial, câmera lenta, a explosão
//    violeta e dourada recortada pelo arco, as runas girando, o tremor e "CARTA ESPECIAL!";
// 5. entrega: a moldura fecha sob a cortina (que desce com o player), e o "+X" voa ao total, ou "USE AGORA!" e a especial voa à zona de uso.
//
// Fotossensibilidade: sem inversão (`NO_INVERT`), nada de tela cheia muda de luz (a cortina é do player); as luzes só acendem, uma por vez, no
// passo global (`nextLit`); a explosão é escala e opacidade, dentro da moldura. Com movimento reduzido: sem rolo, luzes, explosão, partículas
// nem tremor; a carta esmaece em `SLOT_REDUCED.fadeMs`, e a entrega é direta (o total e o selo, na mesa).
//
// O relógio é um `requestAnimationFrame`: a abertura conta do `sinceBeat` (o relógio das batidas), o giro de `spunAt` (já deslocado pelo
// pular). A cada quadro a cena escreve direto nos elementos (só `transform` e `opacity`); o React só redesenha quando um estado discreto
// muda (o estágio, a carta do centro, as luzes, a trava, o carimbo, o voo).
import type { Card as EngineCard } from '@coringa/engine';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { SCENE_TITLE } from '../../model/copy.ts';
import {
  REEL,
  SLOT_HAPTICS,
  SLOT_INTRO_AT,
  SLOT_REDUCED,
  SLOT_SCENE,
  domStage,
  frameCloseAt,
  nextLit,
  poolCards,
  reelOffset,
  reelOrder,
  reelTicks,
  slotTimes,
  type SlotDomStage,
} from '../../model/slot-motion.ts';
import type { Cue } from '../../model/sound.ts';
import type { ScenePoint, SceneRect } from '../anim/scene-box.ts';
import type { SceneProps, SceneSlot } from '../anim/scenes-loader.ts';
import { rng, sparks } from '../anim/particles.ts';
import { LookZone } from '../cards/LooksProvider.tsx';
import { Card } from '../cards/Card.tsx';
import { vibrate } from '../haptics.ts';
import { useSound } from '../sound-context.ts';
import { useMeasuredBox } from './measured-box.ts';
import { FRAME_H, FRAME_W, REEL_CARD_W, WINDOW, SlotFrame } from './SlotFrame.tsx';
import { SlotReel } from './SlotReel.tsx';
import { SlotDelivery, measureSlotTarget } from './SlotDelivery.tsx';
import './slot.css';

export function LuckSlot(props: SceneProps) {
  const { anchor, measured } = useMeasuredBox(props.box);
  const slot = props.slot ?? null;
  return (
    <div ref={anchor} className="absolute inset-0">
      {measured && slot ? (
        // As cartas da roleta vestem a aparência do dono da quina: o prêmio vai para a fileira dele.
        <LookZone owner={slot.event.player}>
          <Roulette {...props} box={measured} slot={slot} />
        </LookZone>
      ) : null}
    </div>
  );
}

/** A moldura cabe na faixa da cena, centrada; sem a faixa medida (o jsdom), um tamanho de PC. */
function slotLayout(band: SceneRect) {
  const bandW = band.w > 0 ? band.w : 640;
  const bandH = band.h > 0 ? band.h : 420;
  let h = Math.min(bandH * 0.94, 470);
  let w = (h * FRAME_W) / FRAME_H;
  if (w > bandW * 0.92) {
    w = bandW * 0.92;
    h = (w * FRAME_H) / FRAME_W;
  }
  const s = w / FRAME_W;
  const left = band.x + bandW / 2 - w / 2;
  const top = band.y + bandH / 2 - h / 2;
  const cardW = REEL_CARD_W * s;
  const cardH = cardW / 0.72;
  return {
    s,
    frame: { left, top, w, h },
    cardW,
    cardH,
    pitch: cardH + 5 * s,
    window: { x: WINDOW.x * s, y: WINDOW.y * s, w: WINDOW.w * s, h: WINDOW.h * s },
    center: { x: left + (WINDOW.x + WINDOW.w / 2) * s, y: top + (WINDOW.y + WINDOW.h / 2) * s },
  };
}

/**
 * A vibração da desaceleração, num padrão só (`navigator.vibrate`): um pulso por carta que cruza o centro entre `fastEnd` e `pauseEnd`,
 * separados pelos intervalos dela (`reelTicks`). `at` é quando o padrão começa, em ms desde o giro.
 */
function decelPulses(stop: number, special: boolean): { at: number; pattern: number[] } | null {
  const times = slotTimes(special);
  const ticks = reelTicks(stop, special).filter((ms) => ms > times.fastEnd && ms < times.pauseEnd);
  if (ticks.length === 0) return null;
  const pattern = ticks.flatMap((ms, i) => (i === 0 ? [SLOT_HAPTICS.tick] : [Math.round(ms - ticks[i - 1]! - SLOT_HAPTICS.tick), SLOT_HAPTICS.tick]));
  return { at: ticks[0]!, pattern };
}

/**
 * Os sons e a vibração do giro. A batida `LUCK_SLOT` não tem pista: quem toca é a cena, no relógio do giro (`spunAt`).
 * - No giro, a alavanca e o giro (os tiques, a tensão e o coração, numa receita só); na trava, a trava e a fanfarra.
 * - No pular, o corte do que soa, e depois a trava e a fanfarra se o pulo foi à revelação (o 2º toque, à entrega, só corta).
 * - Com movimento reduzido, sem giro: a alavanca no giro e a fanfarra no fim do esmaecer.
 * - A vibração, só na partida jogada (`live`) e sem movimento reduzido: a desaceleração, carta a carta, e o pulso da especial na trava, dos
 *   dois lados. O GIRAR vibra no `SlotControl`, só para quem clicou.
 *
 * Cada som toca uma vez por giro (o modo estrito monta o efeito duas vezes), e o instante que já passou não toca: a cena que monta com o
 * giro andando (o chunk atrasado) não solta a alavanca fora de hora.
 */
function useSlotCues({ spunAt, skippedTo, special, reduced, live }: SceneSlot, stop: number) {
  const sound = useSound();
  const voice = useRef(sound);
  useLayoutEffect(() => {
    voice.current = sound;
  });
  const fired = useRef(new Set<string>());
  useEffect(() => {
    if (spunAt === null) return;
    const done = fired.current;
    const once = (key: string, fn: () => void) => {
      if (done.has(key)) return;
      done.add(key);
      fn();
    };
    const play = (cue: Cue) => voice.current.play(cue);
    const times = slotTimes(special);
    const fanfare: Cue = special ? 'slot-fanfarra-especial' : 'slot-fanfarra';
    const elapsed = performance.now() - spunAt;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      if (ms >= elapsed) timers.push(window.setTimeout(fn, ms - elapsed));
    };
    // O rolo ainda acelera: é o começo do giro, e não uma cena que montou atrasada.
    if (skippedTo === null && elapsed < REEL.accelMs) {
      once('spin', () => {
        play('slot-alavanca');
        if (!reduced) play('slot-giro');
      });
    }
    if (reduced) {
      at(SLOT_REDUCED.fadeMs, () => once('fanfare', () => play(fanfare)));
    } else {
      const lock = () =>
        once('lock', () => {
          play('slot-trava');
          play(fanfare);
          if (live && special) vibrate(SLOT_HAPTICS.special);
        });
      if (skippedTo !== null) {
        once(`skip:${skippedTo}`, () => {
          voice.current.cut();
          // A desaceleração que ainda vibrava para junto com o som (na especial, o pulso da trava a substitui).
          if (done.has('decel') && !(special && skippedTo === times.lockAt)) vibrate(0);
          if (skippedTo === times.lockAt) lock();
        });
      }
      at(times.lockAt, lock);
      const decel = live && skippedTo === null ? decelPulses(stop, special) : null;
      if (decel !== null) at(decel.at, () => once('decel', () => vibrate(decel.pattern)));
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [spunAt, skippedTo, special, reduced, live, stop]);
}

/** O que o React desenha: muda poucas vezes por giro. */
interface View {
  stage: SlotDomStage;
  center: number;
  lit: number;
  open: boolean;
  locked: boolean;
  shaking: boolean;
  delivered: boolean;
  beam: boolean;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
/** Sai um pouco do ponto e volta (o portal que abre, o carimbo que assenta). */
const easeOutBack = (x: number) => {
  const t = clamp01(x) - 1;
  return 1 + 2.2 * t ** 3 + 1.2 * t ** 2;
};
const sameView = (a: View, b: View) =>
  a.stage === b.stage && a.center === b.center && a.lit === b.lit && a.open === b.open && a.locked === b.locked && a.shaking === b.shaking && a.delivered === b.delivered && a.beam === b.beam;

/** Os elementos que a cena escreve a cada quadro. */
interface Nodes {
  frame: HTMLDivElement | null;
  strip: HTMLDivElement | null;
  ghost: HTMLDivElement | null;
  ring: SVGGElement | null;
  hero: HTMLDivElement | null;
  heroBody: HTMLDivElement | null;
  glow: HTMLDivElement | null;
  rays: HTMLDivElement | null;
  burst: HTMLDivElement | null;
  stamp: HTMLDivElement | null;
  beam: HTMLDivElement | null;
}

function Roulette({ beat, box, reduced, sinceBeat, slot }: SceneProps & { slot: SceneSlot }) {
  const { event, special, delivery, config } = slot;
  const order = useMemo(() => reelOrder(event), [event]);
  /** A posição da sorteada no rolo (a última é a fração de baixo). */
  const stop = order.length - 2;
  useSlotCues(slot, stop);
  const faces = useMemo(() => {
    const deck = new Map<string, EngineCard>(poolCards(event.pool, config).map((card) => [card.id, card] as const));
    deck.set(event.card.id, event.card);
    return order.map((id) => ({ id, card: deck.get(id) ?? null }));
  }, [event, config, order]);
  // As contas ficam fixas para a cena inteira: a janela que muda de tamanho não recomeça o giro.
  const [layout] = useState(() => {
    const base = slotLayout(box.band);
    const row = box.row(event.player, event.row);
    const from: ScenePoint | null = row ? { x: row.rect.x + row.rect.w / 2, y: row.rect.y + row.rect.h / 2 } : null;
    const beam = from === null ? null : { from, length: Math.hypot(base.center.x - from.x, base.center.y - from.y), angle: (Math.atan2(base.center.x - from.x, from.y - base.center.y) * 180) / Math.PI };
    return { ...base, beam };
  });
  const times = slotTimes(special);
  const closeAt = frameCloseAt(special, reduced);
  const flies = !reduced && delivery !== 'CHOICE';

  const nodes = useRef<Nodes>({ frame: null, strip: null, ghost: null, ring: null, hero: null, heroBody: null, glow: null, rays: null, burst: null, stamp: null, beam: null });
  const root = useRef<HTMLDivElement>(null);
  const particles = useRef<HTMLDivElement>(null);
  const live = useRef(slot);
  const clock = useRef<{ mountedAt: number; lastLitAt: number; lit: number; prev: number; prevAt: number } | null>(null);
  const [view, setView] = useState<View>({ stage: domStage(slot.stage, 0, special, reduced), center: 0, lit: 0, open: false, locked: false, shaking: false, delivered: false, beam: false });
  const viewRef = useRef(view);
  /** A entrega: o alvo medido na mesa e quanto do voo já tinha passado quando ela montou. */
  const [flight, setFlight] = useState<{ target: SceneRect | null; elapsedMs: number } | null>(null);

  // Um quadro: lê os relógios, escreve os elementos e devolve o que o React desenha.
  const frame = (now: number): View => {
    clock.current ??= { mountedAt: now, lastLitAt: -Infinity, lit: 0, prev: 0, prevAt: now };
    const c = clock.current;
    const s = live.current;
    const beatMs = sinceBeat ? sinceBeat(beat) : now - c.mountedAt;
    const spinMs = s.spunAt === null ? null : now - s.spunAt;
    const t = spinMs ?? -1;
    const n = nodes.current;

    // O rolo: a fita anda, e o rastro acompanha o quanto ela corre.
    const offset = spinMs === null || reduced ? 0 : reelOffset(spinMs, stop, special);
    const speed = now > c.prevAt ? Math.abs(offset - c.prev) / (now - c.prevAt) : 0;
    c.prev = offset;
    c.prevAt = now;
    if (n.strip) n.strip.style.transform = `translate3d(0, ${(-offset * layout.pitch).toFixed(2)}px, 0)`;
    if (n.ghost) {
      n.ghost.style.transform = `translate3d(0, ${(-(offset - speed * 28) * layout.pitch).toFixed(2)}px, 0)`;
      n.ghost.style.opacity = (clamp01(speed / 0.02) * 0.6).toFixed(3);
    }

    // As luzes: uma por vez, no passo global.
    if (!reduced) {
      const lit = nextLit(c.lit, beatMs, now, c.lastLitAt);
      if (lit !== c.lit) {
        c.lit = lit;
        c.lastLitAt = now;
      }
    }

    // A moldura: abre como portal, treme na trava, fecha sob a cortina.
    const opening = (beatMs - SLOT_INTRO_AT.frameOpenAt) / SLOT_SCENE.portalMs;
    const closing = spinMs === null ? -1 : (spinMs - closeAt) / SLOT_SCENE.closeMs;
    const open = opening >= 0 && closing < 0;
    const shakeMs = special ? SLOT_SCENE.specialShakeMs : SLOT_SCENE.shakeMs;
    const shakeT = t - times.lockAt;
    const shaking = !reduced && shakeT >= 0 && shakeT < shakeMs;
    if (n.frame) {
      const scale = reduced ? 1 : opening < 0 ? 0.6 : (0.6 + 0.4 * easeOutBack(opening)) * (1 - 0.08 * easeOut(closing));
      const amount = shaking ? (special ? 5 : 3.5) * layout.s * (1 - shakeT / shakeMs) : 0;
      const wobble = shaking ? Math.sin(shakeT * SLOT_SCENE.wobblePerMs) : 0;
      n.frame.style.transform = `translate(${(amount * wobble).toFixed(2)}px, ${(-amount * 0.5 * wobble).toFixed(2)}px) scale(${scale.toFixed(4)})`;
      n.frame.style.opacity = (clamp01(opening * 2.2) * (1 - clamp01(closing))).toFixed(3);
    }
    if (n.ring) {
      const turn = special && t >= times.lockAt ? (t - times.lockAt) * SLOT_SCENE.ringDegPerMs : 0;
      n.ring.style.transform = `rotate(${turn.toFixed(2)}deg)`;
      n.ring.style.opacity = String(special && t >= times.lockAt ? 0.85 : 0.28);
    }

    // A revelação: a carta cresce, o brilho, os raios; na especial, mais devagar, com a explosão.
    const locked = spinMs !== null && (reduced || spinMs >= times.lockAt);
    const reveal = (t - times.lockAt) / (special ? SLOT_SCENE.specialGrowMs : SLOT_SCENE.growMs);
    const delivered = spinMs !== null && spinMs >= (reduced ? SLOT_REDUCED.fadeMs : times.revealEnd);
    if (n.hero) {
      let opacity = 0;
      if (reduced) opacity = spinMs === null ? 0 : clamp01(spinMs / SLOT_REDUCED.fadeMs);
      else if (locked) {
        // A numérica se desfaz em energia na entrega; a especial voa (é a cópia do voo), e a da escolha fica.
        const leave = (t - times.revealEnd) / SLOT_SCENE.heroOutMs;
        opacity = delivery === 'CHOICE' ? 1 : 1 - clamp01(leave);
      }
      n.hero.style.opacity = opacity === 1 ? '1' : opacity.toFixed(3);
    }
    if (n.heroBody && !reduced) n.heroBody.style.transform = `scale(${locked ? (1 + 0.14 * easeOutBack(reveal)).toFixed(4) : 1})`;
    if (n.glow && !reduced) n.glow.style.opacity = locked ? (reveal < 1 ? 0.95 * clamp01(reveal) : 0.95 - 0.35 * clamp01((t - times.lockAt) / (times.revealEnd - times.lockAt))).toFixed(3) : '0';
    if (n.rays && !reduced) {
      n.rays.style.opacity = locked ? (0.85 * easeOut(reveal)).toFixed(3) : '0';
      n.rays.style.transform = `translate(-50%, -50%) rotate(${(locked ? (t - times.lockAt) * SLOT_SCENE.raysDegPerMs : 0).toFixed(2)}deg)`;
    }
    if (n.burst) {
      const p = (t - times.lockAt) / SLOT_SCENE.burstMs;
      n.burst.style.transform = `translate(-50%, -50%) scale(${(0.2 + 0.95 * easeOut(p)).toFixed(4)})`;
      n.burst.style.opacity = (p < 0.25 ? clamp01(p / 0.25) : 1 - 0.55 * clamp01((p - 0.25) / 0.75)).toFixed(3);
    }
    if (n.stamp && !reduced) {
      const p = (t - times.lockAt) / SLOT_SCENE.stampMs;
      n.stamp.style.transform = `translate(-50%, -50%) rotate(-4deg) scale(${(1 + 1.6 * (1 - easeOut(p))).toFixed(4)})`;
      n.stamp.style.opacity = clamp01(p * 3).toFixed(3);
    }

    // O feixe da quina ao centro, antes de a moldura abrir.
    const beamT = beatMs - SLOT_INTRO_AT.beamAt;
    const beamOut = (beatMs - SLOT_INTRO_AT.frameOpenAt - SLOT_SCENE.portalMs) / SLOT_SCENE.beamOutMs;
    const beam = !reduced && layout.beam !== null && beamT >= 0 && beamOut < 1;
    if (n.beam && layout.beam) {
      n.beam.style.transform = `rotate(${layout.beam.angle.toFixed(2)}deg) scaleY(${easeOut(beamT / SLOT_SCENE.beamMs).toFixed(4)})`;
      n.beam.style.opacity = (0.85 * (1 - clamp01(beamOut))).toFixed(3);
    }

    const center = Math.min(order.length - 1, Math.max(0, Math.round(offset)));
    return { stage: domStage(s.stage, spinMs ?? 0, special, reduced), center: reduced ? stop : center, lit: c.lit, open, locked, shaking, delivered, beam };
  };
  const frameRef = useRef(frame);
  useLayoutEffect(() => {
    frameRef.current = frame;
  });

  const commit = (next: View) => {
    if (sameView(next, viewRef.current)) return;
    viewRef.current = next;
    setView(next);
  };

  // O giro chegou (ou o pular): o estágio muda já, sem esperar o próximo quadro.
  useLayoutEffect(() => {
    live.current = slot;
    commit(frameRef.current(performance.now()));
  }, [slot]);

  useEffect(() => {
    let id = 0;
    const loop = (now: number) => {
      commit(frameRef.current(now));
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  // A trava: as faíscas douradas saem da carta, dentro da moldura.
  useEffect(() => {
    if (!view.locked || reduced) return;
    const parent = particles.current;
    if (parent === null) return;
    const timers: number[] = [];
    const random = rng(special ? 4_421 : 3_307);
    sparks(timers, parent, layout.center, special ? 30 : 22, layout.cardW * (special ? 1.15 : 0.95), random);
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [view.locked, reduced, special, layout]);

  // A entrega: mede o alvo na mesa (a cortina desceu) e solta o voo do ponto em que o giro está.
  useEffect(() => {
    if (!view.delivered || !flies || flight !== null) return;
    const palco = root.current?.closest<HTMLElement>('[data-palco]') ?? null;
    const spunAt = live.current.spunAt ?? performance.now();
    setFlight({ target: measureSlotTarget(palco, delivery, event.player, event.row, event.card.id), elapsedMs: Math.max(0, performance.now() - spunAt - times.revealEnd) });
  }, [view.delivered, flies, flight, delivery, event, times]);

  const { frame: f, window: w, center, cardW, cardH } = layout;
  const raysSize = f.w * 1.5;
  const stampKind = special && view.locked && !reduced && !view.delivered ? 'especial' : null;
  // "USE AGORA!" só na especial que é usada: a devolvida ao cemitério (`RETURNED`) volta sem uso.
  const useNow = special && view.delivered && delivery !== 'GRAVEYARD';
  const hero = faces[stop]?.card ?? event.card;
  return (
    <div ref={root} data-slot-estagio={view.stage} data-slot-especial={special ? '' : undefined} className="absolute inset-0">
      {view.beam && layout.beam ? (
        <div
          ref={(el) => {
            nodes.current.beam = el;
          }}
          data-slot-feixe=""
          className="slot-feixe absolute origin-bottom"
          style={{ left: `${layout.beam.from.x - 2}px`, top: `${layout.beam.from.y - layout.beam.length}px`, height: `${layout.beam.length}px`, opacity: 0 }}
        />
      ) : null}
      <SlotFrame
        lit={view.lit}
        reduced={reduced}
        open={view.open}
        shaking={view.shaking}
        title={SCENE_TITLE.LUCK_SLOT}
        frameRef={(el) => {
          nodes.current.frame = el;
        }}
        ringRef={(el) => {
          nodes.current.ring = el;
        }}
        style={{ left: `${f.left}px`, top: `${f.top}px`, width: `${f.w}px`, height: `${f.h}px`, opacity: 0 }}
        behind={
          <>
            {reduced ? null : (
              <div
                ref={(el) => {
                  nodes.current.rays = el;
                }}
                data-slot-raios=""
                className="slot-raios absolute"
                style={{ left: `${w.x + w.w / 2}px`, top: `${w.y + w.h / 2}px`, width: `${raysSize}px`, height: `${raysSize}px`, opacity: 0 }}
              />
            )}
            {special && !reduced && view.locked ? (
              <div
                ref={(el) => {
                  nodes.current.burst = el;
                }}
                data-slot-explosao=""
                className="slot-explosao absolute"
                style={{ left: `${w.x + w.w / 2}px`, top: `${w.y + w.h / 2}px`, width: `${f.w * 1.25}px`, height: `${f.w * 1.25}px`, opacity: 0 }}
              />
            ) : null}
          </>
        }
      >
        <div data-slot-janela="" className="slot-janela absolute overflow-hidden" style={{ left: `${w.x}px`, top: `${w.y}px`, width: `${w.w}px`, height: `${w.h}px` }}>
          {reduced ? null : (
            <SlotReel
              faces={faces}
              cardW={cardW}
              cardH={cardH}
              pitch={layout.pitch}
              windowH={w.h}
              stripRef={(el) => {
                nodes.current.strip = el;
              }}
              ghostRef={(el) => {
                nodes.current.ghost = el;
              }}
            />
          )}
          <span aria-hidden="true" className="slot-janela-sombra absolute inset-0" />
        </div>
        {stampKind ? (
          <div
            ref={(el) => {
              nodes.current.stamp = el;
            }}
            data-slot-carimbo="especial"
            className="slot-carimbo slot-carimbo--especial absolute font-madeira uppercase leading-none"
            style={{ left: `${w.x + w.w / 2}px`, top: `${w.y + w.h * 0.78}px`, opacity: 0 }}
          >
            CARTA ESPECIAL!
          </div>
        ) : null}
      </SlotFrame>
      {/* A carta revelada: a do centro do rolo, por cima da janela, que cresce e brilha (e fica, na escolha). */}
      <div
        ref={(el) => {
          nodes.current.hero = el;
        }}
        data-slot-centro=""
        data-slot-heroi=""
        data-card-id={order[view.center]}
        data-slot-indice={view.center}
        data-carta-sorteada={view.locked ? event.card.id : undefined}
        className="absolute"
        style={{ left: `${center.x - cardW / 2}px`, top: `${center.y - cardH / 2}px`, width: `${cardW}px`, height: `${cardH}px`, opacity: 0 }}
      >
        <div
          ref={(el) => {
            nodes.current.heroBody = el;
          }}
          className="relative size-full"
        >
          {reduced ? null : (
            <div
              ref={(el) => {
                nodes.current.glow = el;
              }}
              data-slot-brilho=""
              className="slot-brilho absolute"
              style={{ opacity: 0 }}
            />
          )}
          <div className="relative size-full">
            <Card card={hero} size="field" animated={false} ghost />
          </div>
        </div>
      </div>
      <div ref={particles} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" />
      {useNow ? (
        <div
          data-slot-carimbo="use"
          className="slot-carimbo slot-carimbo--use absolute font-madeira uppercase leading-none"
          style={{ left: `${center.x}px`, top: `${center.y + cardH * 0.62}px` } as CSSProperties}
        >
          USE AGORA!
        </div>
      ) : null}
      {flight && flies ? (
        <SlotDelivery
          delivery={delivery}
          target={flight.target}
          from={center}
          cardW={cardW}
          card={event.card}
          durationMs={times.flyEnd - times.revealEnd}
          elapsedMs={flight.elapsedMs}
        />
      ) : null}
    </div>
  );
}
