import type { GameEvent, PlayerId } from '@coringa/engine';
import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { GRAVE_ACE_RETURN_MS, MAUSOLEUM_AT } from '../../model/mausoleum-motion.ts';
import { centerFlightMs, collectedAceTarget, extraCardOf } from '../../model/table-motion.ts';
import type { Beat } from '../../model/timeline.ts';
import { Card } from '../cards/Card.tsx';
import { MomentBack, momentScale } from './Moment.tsx';
import type { MausoleumPoses } from './MausoleumOrigins.tsx';
import { Sparkle } from '../table/MausoleumArt.tsx';
import './MausoleumMoment.css';

export interface MausoleumMomentProps {
  event: Extract<GameEvent, { type: 'MausoleumActivated' }>;
  me: PlayerId;
  poses: RefObject<MausoleumPoses>;
}

interface Point { x: number; y: number }

const center = (rect: DOMRect, layer: DOMRect): Point => ({ x: rect.left + rect.width / 2 - layer.left, y: rect.top + rect.height / 2 - layer.top });
const transformAt = ({ x, y }: Point, scale = 1, flip = 0): string => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(3)}) rotateY(${flip}deg)`;

function orbitFrames(origin: Point, sky: Point, width: number, scale: number, index: number, own: boolean): Keyframe[] {
  const startAngle = Math.PI * (2 * index / 3 - 0.47);
  const radius = width * 1.25;
  const point = (angle: number, shrink = 1): Point => ({ x: sky.x + Math.cos(angle) * radius * shrink, y: sky.y + Math.sin(angle) * radius * 0.62 * shrink });
  const rise = [
    { offset: 0, transform: transformAt(origin, scale, own ? 0 : 180), opacity: 1, easing: 'cubic-bezier(.28,.7,.41,1)' },
    { offset: MAUSOLEUM_AT.rise / MAUSOLEUM_AT.converge, transform: transformAt(point(startAngle)), opacity: 1 },
  ];
  const orbit = Array.from({ length: 32 }, (_, i) => {
    const part = (i + 1) / 32;
    const turns = 1.9 * (1 - (1 - part) ** 1.42);
    return {
      offset: (MAUSOLEUM_AT.rise + part * (MAUSOLEUM_AT.orbit - MAUSOLEUM_AT.rise)) / MAUSOLEUM_AT.converge,
      transform: transformAt(point(startAngle + 2 * Math.PI * turns)),
      opacity: 1,
    };
  });
  const converge = Array.from({ length: 9 }, (_, i) => {
    const part = (i + 1) / 9;
    const shrink = 1 - part * part * (3 - 2 * part);
    return {
      offset: (MAUSOLEUM_AT.orbit + part * (MAUSOLEUM_AT.converge - MAUSOLEUM_AT.orbit)) / MAUSOLEUM_AT.converge,
      transform: transformAt(point(startAngle + 2 * Math.PI * (1.9 + part * 0.21), shrink)),
      opacity: Math.min(1, (1 - part) * 5),
    };
  });
  return [...rise, ...orbit, ...converge];
}

export function MausoleumMoment({ event, me, poses }: MausoleumMomentProps) {
  const root = useRef<HTMLDivElement>(null);
  const own = event.player === me;
  useLayoutEffect(() => {
    const layer = root.current;
    const stage = layer?.closest('[data-palco]');
    const grave = stage?.querySelector('[data-cemiterio]');
    if (!layer || !stage || !grave) return;
    const fields = stage.querySelector('[data-campos]')?.getBoundingClientRect();
    const before = grave.getBoundingClientRect();
    if (fields && (before.top < fields.top || before.bottom > fields.bottom)) grave.scrollIntoView?.({ block: 'nearest' });

    const area = layer.getBoundingClientRect();
    const pile = grave.getBoundingClientRect();
    const landing = center(pile, area);
    // Ases menores no celular: a órbita cabe entre a fita das faixas e a faixa do centro.
    const width = Math.max(30, Math.min(62, area.width * (area.width < 768 ? 0.1 : 0.12)));
    const radiusY = width * 1.25 * 0.62;
    const ribbon = stage.querySelector('[data-camada-faixa]')?.getBoundingClientRect();
    const band = grave.closest('section')?.getBoundingClientRect() ?? pile;
    // A borda de baixo da fita: ela desce do placar com até ~70 px de altura.
    const ceiling = (ribbon ? ribbon.top - area.top + (area.width < 768 ? 58 : 72) : 0) + radiusY + width * 0.7;
    const floor = band.top - area.top - radiusY - width * 0.7 - 4;
    const wanted = landing.y - Math.min(168, area.height * 0.26);
    const sky = { x: landing.x, y: Math.max(width, Math.min(floor, Math.max(ceiling, wanted))) };
    // Quem vê a fusão do oponente não ganha Mausoléu na pilha: a cena termina na figura do campo do dono.
    const owner = own ? null : stage.querySelector(`[data-campo="${event.player}"] [data-placa-estado="mausoleu"]`) ?? stage.querySelector(`[data-campo="${event.player}"] .campo-zonas`);
    const target = owner ? center(owner.getBoundingClientRect(), area) : landing;
    layer.style.setProperty('--mausoleu-x', `${landing.x}px`);
    layer.style.setProperty('--mausoleu-alto', `${sky.y}px`);
    layer.style.setProperty('--mausoleu-chao', `${landing.y}px`);
    layer.style.setProperty('--mausoleu-alvo-x', `${target.x}px`);
    layer.style.setProperty('--mausoleu-alvo-y', `${target.y}px`);
    layer.style.setProperty('--mausoleu-largura', `${width}px`);
    const hand = stage.querySelector(own ? '[data-mao]' : `[data-campo="${event.player}"] .area-mao`);
    const fallback = hand ? center(hand.getBoundingClientRect(), area) : { x: landing.x, y: own ? area.height : 0 };
    const animations: Array<Animation | undefined> = [...layer.querySelectorAll<HTMLElement>('[data-mausoleu-as]')].map((el, i) => {
      const pose = poses.current.get(event.aces![i]!.id);
      const origin = pose ? center(pose, area) : { x: fallback.x + (i - 1) * width * 0.52, y: fallback.y };
      const scale = pose?.width ? pose.width / width : own ? 1 : 0.35;
      return el.animate?.(orbitFrames(origin, sky, width, scale, i, own), { duration: MAUSOLEUM_AT.converge, fill: 'both' });
    });
    // Para o campo do dono, a carta fundida desce até a figura no lugar do feixe.
    const fused = owner ? layer.querySelector<HTMLElement>('.mausoleu-fundido') : null;
    const shift = { x: target.x - sky.x, y: target.y - sky.y };
    const at = (ms: number) => ms / MAUSOLEUM_AT.reveal;
    animations.push(fused?.animate?.([
      { offset: 0, opacity: 0, transform: 'none' },
      { offset: at(MAUSOLEUM_AT.fused), opacity: 0, transform: 'none' },
      { offset: at(MAUSOLEUM_AT.fused + 80), opacity: 1, transform: 'none', easing: 'cubic-bezier(.45,0,.55,1)' },
      { offset: at(MAUSOLEUM_AT.beam), opacity: 1, transform: 'none', easing: 'cubic-bezier(.45,0,.55,1)' },
      { offset: at(MAUSOLEUM_AT.impact), opacity: 1, transform: `translate(${shift.x.toFixed(1)}px, ${shift.y.toFixed(1)}px) scale(.55)` },
      { offset: at(MAUSOLEUM_AT.impact + 120), opacity: 0, transform: `translate(${shift.x.toFixed(1)}px, ${shift.y.toFixed(1)}px) scale(.4)` },
      { offset: 1, opacity: 0, transform: `translate(${shift.x.toFixed(1)}px, ${shift.y.toFixed(1)}px) scale(.4)` },
    ], { duration: MAUSOLEUM_AT.reveal, fill: 'both' }));
    return () => animations.forEach((animation) => animation?.cancel());
  }, [event, own, poses]);

  return (
    <div ref={root} aria-hidden="true" data-fusao-mausoleu={event.source} data-origem={own ? 'mao-propria' : 'mao-oponente'} data-alvo={own ? 'pilha' : 'campo'} className="mausoleu-camada">
      {event.aces ? <>
        <div className="mausoleu-rastro" />
        {event.aces.map((ace) => (
          <div data-mausoleu-as key={ace.id} className="mausoleu-as">
            <div className="mausoleu-as-face"><Card card={ace} size="mini" as={ace.kind === 'WILD' ? 'A' : undefined} animated={false} ghost /></div>
            {own ? null : <div className="mausoleu-as-verso"><MomentBack /></div>}
          </div>
        ))}
        <div className="mausoleu-fundido"><span>A</span><b><Sparkle /></b></div>
        <div className="mausoleu-clarao" />
        <div className="mausoleu-feixe" />
        <div className="mausoleu-impacto" />
        <div className="mausoleu-aureola" />
      </> : null}
      {Array.from({ length: 16 }, (_, i) => {
        const angle = Math.PI * 2 * i / 16;
        return <i key={i} className="mausoleu-faisca" style={{
          '--dx': `${Math.cos(angle) * (48 + 8 * (i % 4))}px`,
          '--dy': `${Math.sin(angle) * (18 + 6 * (i % 5))}px`,
          '--atraso': `${(event.aces ? MAUSOLEUM_AT.reveal : 0) + (i % 4) * 36}ms`,
        } as CSSProperties} />;
      })}
    </div>
  );
}

export interface CollectedSpecialFlightProps {
  beat: Beat;
  poses: RefObject<MausoleumPoses>;
}

/**
 * A carta que entra na mesa sem sair da mão: a especial recolhida por quem vê parte do cemitério; a da Compra extra (a especial e a numérica),
 * do centro da mesa, do tamanho em que apareceu, até a vaga ou, se não coube, o cemitério. O evento normal cuida do pouso ou da reação do alvo.
 */
export function CollectedSpecialFlight({ beat, poses }: CollectedSpecialFlightProps) {
  const ref = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const { event } = beat;
  const extra = extraCardOf(event);
  const card = extra ?? beat.fromGrave;
  const discarded = extra !== null && !(event.type === 'ExtraPlaced' && event.row);
  const bought = extra !== null || beat.fromDeck === true;
  const targetId = collectedAceTarget(event);
  useLayoutEffect(() => {
    const copy = ref.current;
    const layer = copy?.parentElement;
    const stage = layer?.closest('[data-palco]');
    const pile = stage?.querySelector('[data-cemiterio]');
    const source = bought ? (stage?.querySelector('[data-campos]') ?? layer) : pile;
    const id = targetId ?? card?.id;
    const target = discarded ? pile : id ? stage?.querySelector(`[data-card-id="${CSS.escape(id)}"]`) : undefined;
    const lastPose = targetId ? poses.current.get(targetId) : undefined;
    const dst = lastPose ?? target?.getBoundingClientRect();
    if (!copy || !layer || !source || !dst) return;
    const area = layer.getBoundingClientRect();
    const src = source.getBoundingClientRect();
    const from = center(src, area);
    const to = center(dst, area);
    const w = Math.max(20, targetId || discarded ? Math.min(48, dst.width) : dst.width);
    // Do tamanho da carta grande do centro ao da vaga; a do cemitério sai pequena, como sempre.
    const startScale = bought ? ((probe.current?.offsetWidth ?? 0) * momentScale(layer)) / w || 1 : 0.7;
    copy.style.setProperty('--mausoleu-largura', `${w}px`);
    const impact = beat.graveImpactAtMs === undefined ? beat.durationMs : beat.graveImpactAtMs - beat.startMs;
    const duration = targetId ? Math.min(beat.durationMs, impact + GRAVE_ACE_RETURN_MS) : centerFlightMs(beat);
    const arrival = targetId && duration > 0 ? impact / duration : 1;
    const middle = bought ? (1 + startScale) / 2 : 1.15;
    const frames: Keyframe[] = [
      { offset: 0, transform: transformAt(from, startScale), opacity: 1 },
      { offset: arrival / 2, transform: transformAt({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 22 }, middle), opacity: 1 },
      { offset: arrival, transform: transformAt(to, discarded ? 0.7 : 1), opacity: 1 },
    ];
    if (targetId) frames.push({ offset: 1, transform: transformAt(pile ? center(pile.getBoundingClientRect(), area) : from, 0.7), opacity: 0 });
    const motion = copy.animate?.(frames, { duration, fill: 'both' });
    return () => motion?.cancel();
  }, [beat, card, targetId, poses, bought, discarded]);
  if (!card) return null;
  const role = card.kind === 'WILD' ? event.type === 'BuffPlayed' ? event.as : targetId ? 'A' : undefined : undefined;
  return (
    <div aria-hidden="true" className="mausoleu-camada">
      <span ref={probe} className="invisible absolute w-[var(--hand-w)]" />
      <div ref={ref} data-voo-especial-recolhida data-voo-alvo={targetId} className="mausoleu-as">
        <div className="mausoleu-as-face"><Card card={card} size="mini" as={role} animated={false} ghost /></div>
      </div>
    </div>
  );
}
