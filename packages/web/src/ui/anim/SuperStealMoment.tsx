// A Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1, §8 e §8.1, D10 e D11), dos dois lados. Os instantes são os de
// `SUPER_STEAL_MOTION`; quem a monta é a camada do momento (`MomentLayer`), no começo da batida.
//
// 1. Subir: os 2 Ases saem da mão de quem roubou, retos, lado a lado (os do oponente saem dos versos, virando).
// 2. Fundir: deslizam um para o outro e viram uma carta só, com a borda de ouro e o selo S+ (sem luz).
// 3. Colidir: a carta fundida voa em arco até o J ou a Q roubados, acelerando, e bate: a mesa treme e um relâmpago estala no ponto do golpe.
// 4. Viajar: a carta roubada (a de verdade, pelo `layoutId`, no voo próprio de `flightsOf`) atravessa a mesa até os Bônus de quem roubou;
//    a fundida vai ao cemitério.
//
// - As cartas daqui são cópias (`Card` com `ghost`). As de verdade esperam: a roubada fica no lugar até o golpe (`delaysOf`) e os Ases
//   ficam escondidos até a fundida chegar ao cemitério (`landingsOf`, `snap`).
// - A placa é da vítima (`momentPlate`), do começo ao golpe; quem roubou tem a faixa.
// - O som: o sopro é o da batida (`cueOf`); a fusão e o pouso, daqui (`superStealCues`). O pulo e a desmontagem os calam.
// - Com movimento reduzido: nenhuma cópia, nem tremor, nem relâmpago, só a placa; a mesa muda sem voo.
// - Só `transform`, `translate`, `scale` e `opacity` animam; nada clareia a tela (o relâmpago é pequeno, cor de papel).
import type { PlayerView, SpecialCard } from '@coringa/engine';
import type { Names } from '@coringa/sim/text';
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { momentPlate } from '../../model/copy.ts';
import { SUPER_STEAL_AT, SUPER_STEAL_MOTION, superStealCues } from '../../model/super-steal-motion.ts';
import { TABLE_MOTION } from '../../model/table-motion.ts';
import type { Beat } from '../../model/timeline.ts';
import { Card } from '../cards/Card.tsx';
import { useSound } from '../sound-context.ts';
import { MomentBack } from './Moment.tsx';
import { shakeFrames } from './particles.ts';

type Phase = 'rise' | 'fuse' | 'strike' | 'land';

/** A escala das cartas no ar, sobre o tamanho da mão: no PC (a partir de 768 px de mesa) e no celular. */
const SCALE = { pc: 1, phone: 1.1 } as const;
const PC_MIN_PX = 768;
/** De onde os Ases do oponente saem: o tamanho deles nos versos da mão dele. */
const FROM_SCALE = 0.35;
/** Até onde os Ases sobem: esta fração do caminho da mão de quem roubou até o centro dos campos. */
const RISE_TOWARD_CENTER = 0.5;
/** Lado a lado, na subida, e sobrepostos pela metade, no meio da fusão (em larguras de carta, do centro de cada um ao meio). */
const SIDE_BY_SIDE = 0.56;
const HALF_OVER = 0.25;
/** O arco do golpe: o ponto de controle sobe esta fração da distância (no mínimo `ARC_MIN_PX`) acima do mais alto dos dois pontos. */
const ARC_LIFT = 0.3;
const ARC_MIN_PX = 48;
/** Quantos trechos retos desenham o arco (os quadros-chave do voo). */
const ARC_STEPS = 8;
/** O relâmpago do golpe: quanto dura. */
const BOLT_MS = 180;
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
/** O golpe acelera até bater: sai devagar e chega no máximo. */
const EASE_STRIKE = 'cubic-bezier(0.6, 0, 0.9, 0.3)';

interface Point {
  x: number;
  y: number;
}

interface Geometry {
  /** De onde cada Ás sai (o centro, na camada) e com que escala. */
  from: [Point, Point];
  fromScale: number;
  /** O meio dos 2 Ases no alto da subida, e a escala no ar. */
  top: Point;
  scale: number;
  /** A largura da carta da mão (px), sem escala. */
  width: number;
}

export interface SuperStealMomentProps {
  beat: Beat;
  view: PlayerView;
  names: Names;
  reduced: boolean;
  onDone: () => void;
}

const fmt = (n: number): string => n.toFixed(1);
const at = (p: Point, scale: number, flip = 0): string => `translate(${fmt(p.x)}px, ${fmt(p.y)}px) scale(${scale.toFixed(3)}) rotateY(${flip}deg)`;

export function SuperStealMoment({ beat, view, names, reduced, onDone }: SuperStealMomentProps) {
  const event = beat.event;
  if (event.type !== 'BuffStolen') throw new Error('a Lâmina é só do Roubo S+');
  const sound = useSound();
  const root = useRef<HTMLDivElement>(null);
  const aces = useRef<(HTMLDivElement | null)[]>([]);
  const seal = useRef<HTMLDivElement>(null);
  const bolt = useRef<HTMLDivElement>(null);
  /** O ponto do golpe (o centro do alvo, na camada), onde o voo da carta fundida termina. */
  const struck = useRef<Point | null>(null);
  const moves = useRef<(Animation | undefined)[]>([]);
  const [plate] = useState(() => momentPlate(event, view, names));
  const [phase, setPhase] = useState<Phase>('rise');
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  /** O centro dos campos, onde fica a placa (na faixa do monte, fora do caminho das cartas e dos Bônus). */
  const [center, setCenter] = useState<Point | null>(null);
  const own = event.player === view.me;
  const exitMs = reduced ? 0 : TABLE_MOTION.exitMs;
  const palco = () => root.current?.closest('[data-palco]') ?? null;
  /** O centro de um retângulo da tela, no sistema da camada. */
  const local = (box: DOMRect): Point => {
    const from = root.current!.getBoundingClientRect();
    return { x: box.left + box.width / 2 - from.left, y: box.top + box.height / 2 - from.top };
  };
  const play = (keyframes: Keyframe[], el: Element | null | undefined, ms: number, easing: string, delay = 0) => {
    moves.current.push(el?.animate?.(keyframes, { duration: ms, delay, easing, fill: 'forwards' }));
  };

  // Os instantes e os sons, contados da montagem (o começo da batida).
  const finish = useRef(onDone);
  const voice = useRef(sound);
  useEffect(() => {
    finish.current = onDone;
    voice.current = sound;
  }, [onDone, sound]);
  useEffect(() => {
    const cues = superStealCues();
    // A camada só sai depois do Ás fundido chegar ao cemitério e do último som (com movimento reduzido ele não voa, mas sair no golpe calaria
    // o pouso).
    const endMs = Math.max(SUPER_STEAL_AT.impactAt + exitMs, ...cues.map(({ atMs }) => atMs));
    const timers = [
      window.setTimeout(() => setPhase('fuse'), SUPER_STEAL_AT.fuseAt),
      window.setTimeout(() => setPhase('strike'), SUPER_STEAL_AT.strikeAt),
      window.setTimeout(() => setPhase('land'), SUPER_STEAL_AT.impactAt),
      ...cues.map(({ cue, atMs }) => window.setTimeout(() => voice.current.play(cue), atMs)),
      window.setTimeout(() => finish.current(), endMs),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [exitMs]);

  // De onde os Ases saem e até onde sobem, antes do primeiro quadro: do meio da mão de quem roubou (os do oponente, como versos).
  useLayoutEffect(() => {
    const layer = root.current;
    if (layer === null) return;
    const stage = palco();
    const fields = stage?.querySelector('[data-campos]');
    const center = local((fields ?? layer).getBoundingClientRect());
    setCenter(center);
    if (reduced) return;
    const hand = stage?.querySelector(own ? '[data-mao]' : `[data-campo="${event.player}"] .area-mao`);
    const handBox = hand?.getBoundingClientRect() ?? null;
    // As cópias saem do meio da mão: os seus Ases de verdade já estão na lápide, à espera do golpe (o `layoutId` os leva para lá).
    const origin = handBox ? local(handBox) : { x: center.x, y: own ? layer.getBoundingClientRect().height : 0 };
    const top = { x: origin.x + (center.x - origin.x) * RISE_TOWARD_CENTER, y: origin.y + (center.y - origin.y) * RISE_TOWARD_CENTER };
    const width = (aces.current[0]?.querySelector('[data-lamina-face]')?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
    setGeometry({
      from: [origin, origin],
      fromScale: own ? 1 : FROM_SCALE,
      top,
      scale: layer.getBoundingClientRect().width >= PC_MIN_PX ? SCALE.pc : SCALE.phone,
      width,
    });
  }, [event.aces, event.player, own, reduced]);

  // 1. A subida: retos, lado a lado (os do oponente viram de costas para a frente).
  useLayoutEffect(() => {
    if (geometry === null || reduced) return;
    const { from, fromScale, top, scale, width } = geometry;
    const flip = own ? 0 : 180;
    aces.current.forEach((el, i) => {
      const side = (i === 0 ? -1 : 1) * SIDE_BY_SIDE * width * scale;
      play(
        [
          { transform: at(from[i]!, fromScale, flip), opacity: own ? 1 : 0.5 },
          { transform: at({ x: top.x + side, y: top.y }, scale), opacity: 1 },
        ],
        el,
        SUPER_STEAL_MOTION.riseMs,
        EASE_OUT,
      );
    });
  }, [geometry, own, reduced]);

  // 2. A fusão: deslizam até a metade, encaixam no meio, e o segundo some na carta só, que ganha a borda de ouro e o selo S+.
  useEffect(() => {
    if (phase !== 'fuse' || geometry === null || reduced) return;
    const { top, scale, width } = geometry;
    const ms = SUPER_STEAL_MOTION.fuseMs;
    aces.current.forEach((el, i) => {
      const sign = i === 0 ? -1 : 1;
      play(
        [
          { transform: at({ x: top.x + sign * SIDE_BY_SIDE * width * scale, y: top.y }, scale), opacity: 1 },
          { transform: at({ x: top.x + sign * HALF_OVER * width * scale, y: top.y }, scale), opacity: 1, offset: 0.65 },
          { transform: at(top, scale), opacity: i === 0 ? 1 : 0 },
        ],
        el,
        ms,
        'ease-in-out',
      );
    });
    play([{ opacity: 0 }, { opacity: 0, offset: 0.65 }, { opacity: 1 }], root.current?.querySelector('[data-lamina-ouro]'), ms, 'ease-out');
    play([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(0)', opacity: 0, offset: 0.7 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.88 }, { transform: 'scale(1)', opacity: 1 }], seal.current, ms, 'ease-out');
  }, [phase, geometry, reduced]);

  // 3. O golpe: a carta fundida voa em arco até a carta roubada (ainda nos Bônus da vítima), acelerando; no impacto, a mesa treme e o
  // relâmpago estala no ponto do golpe.
  useEffect(() => {
    if (phase !== 'strike' || geometry === null || reduced) return;
    const stage = palco();
    const target = stage?.querySelector(`[data-card-id="${CSS.escape(event.card.id)}"]`);
    if (!target) return;
    const { top, scale, width } = geometry;
    const box = target.getBoundingClientRect();
    const hit = local(box);
    struck.current = hit;
    const end = width > 0 ? box.width / width : 1;
    const ms = SUPER_STEAL_MOTION.strikeMs;
    // O arco: uma curva de Bézier quadrática, com o ponto de controle acima do meio do caminho.
    const lift = Math.max(ARC_MIN_PX, Math.hypot(hit.x - top.x, hit.y - top.y) * ARC_LIFT);
    const control = { x: (top.x + hit.x) / 2, y: Math.min(top.y, hit.y) - lift };
    const path = Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
      const t = i / ARC_STEPS;
      const u = 1 - t;
      const p = { x: u * u * top.x + 2 * u * t * control.x + t * t * hit.x, y: u * u * top.y + 2 * u * t * control.y + t * t * hit.y };
      return { transform: at(p, scale + (end - scale) * t) };
    });
    play(path, aces.current[0], ms, EASE_STRIKE);
    if (bolt.current !== null) {
      bolt.current.style.translate = `${fmt(hit.x)}px ${fmt(hit.y)}px`;
      play([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 0, scale: 1.1 }], bolt.current, BOLT_MS, 'linear', ms);
    }
    // O tremor das cenas, nos campos, morrendo de `shakePx` a zero; sem `fill`, para não prender um `transform` nos campos depois.
    moves.current.push(
      stage?.querySelector('[data-campos]')?.animate?.(shakeFrames(SUPER_STEAL_MOTION.shakePx, 0), { duration: SUPER_STEAL_MOTION.shakeMs, delay: ms, easing: 'linear' }),
    );
  }, [phase, geometry, reduced, event.card.id]);

  // 4. Depois do golpe: a fundida segue ao cemitério e some (o `translate` se soma ao `transform` do voo, parado no alvo). O caminho parte do
  // ponto do golpe, não de onde a carta está agora: numa máquina lenta, o timer do impacto chega antes do último quadro do voo, e a conta
  // feita do meio do caminho se somaria ao fim dele, passando do cemitério.
  useEffect(() => {
    const el = aces.current[0];
    if (phase !== 'land' || reduced || el == null) return;
    const grave = palco()?.querySelector('[data-cemiterio]')?.getBoundingClientRect();
    const from = struck.current ?? local(el.getBoundingClientRect());
    const to = grave ? local(grave) : null;
    const dx = to ? to.x - from.x : 0;
    const dy = to ? to.y - from.y : 24;
    play([{ translate: '0px 0px', opacity: 1 }, { translate: `${fmt(dx)}px ${fmt(dy)}px`, opacity: 0 }], el, exitMs, 'cubic-bezier(0.4, 0, 0.6, 1)');
  }, [phase, reduced, exitMs]);

  useEffect(() => () => moves.current.forEach((move) => move?.cancel()), []);

  // A placa é do começo ao golpe: some no impacto.
  const plateShown = plate !== null && phase !== 'land';
  return (
    <div
      ref={root}
      aria-hidden="true"
      data-momento={event.type}
      data-fase={phase}
      data-reduzido={reduced ? 'true' : undefined}
      className="pointer-events-none absolute inset-0 z-[55] overflow-hidden"
    >
      {reduced
        ? null
        : event.aces.map((ace, i) => (
            <div
              key={ace.id}
              ref={(el) => {
                aces.current[i] = el;
              }}
              data-lamina-as
              data-lamina-fundida={i === 0 ? '' : undefined}
              className="momento-carta absolute left-0 top-0"
              style={{ opacity: 0, zIndex: 2 - i, visibility: geometry === null ? 'hidden' : undefined }}
            >
              <AceFace ace={ace} own={own} gold={i === 0} sealRef={i === 0 ? seal : undefined} />
            </div>
          ))}
      {reduced ? null : (
        // O relâmpago do golpe: pequeno, cor de papel, em volta do ponto do impacto (discreto, sem clarear a tela).
        <div ref={bolt} data-lamina-raio className="absolute left-0 top-0 z-[3] opacity-0">
          <svg aria-hidden="true" viewBox="-24 -24 48 48" className="absolute size-12 -translate-x-1/2 -translate-y-1/2" fill="none">
            {[-50, 70, 190].map((angle) => (
              <path
                key={angle}
                d="M5 0l6 -3 2 4 7 -3"
                transform={`rotate(${angle})`}
                stroke="var(--color-papel)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>
        </div>
      )}
      {plate === null ? null : (
        <div
          data-placa-momento
          data-visivel={plateShown ? 'true' : undefined}
          className={`absolute left-1/2 top-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 border-[3px] border-tinta bg-papel px-3 py-1.5 text-center text-tinta shadow-[3px_3px_0_var(--color-tinta)] transition-opacity duration-150 ease-out ${plateShown ? 'opacity-100' : 'opacity-0'}`}
          style={center ? { left: `${fmt(center.x)}px`, top: `${fmt(center.y)}px` } : undefined}
        >
          <p className="font-madeira text-[15px] uppercase leading-tight pc:text-xl">{plate.title}</p>
          {plate.consequence === null ? null : (
            <p className="font-texto text-[13px] font-bold leading-snug tabular-nums pc:text-[15px]">{plate.consequence}</p>
          )}
        </div>
      )}
    </div>
  );
}

interface AceFaceProps {
  ace: SpecialCard;
  own: boolean;
  /** A que vira a carta fundida: a borda de ouro e o selo S+ entram nela. */
  gold: boolean;
  sealRef?: Ref<HTMLDivElement>;
}

/** Um Ás no ar: a face (e o verso, para virar, se veio da mão do oponente), com a borda de ouro e o selo da fusão por cima. */
function AceFace({ ace, own, gold, sealRef }: AceFaceProps) {
  return (
    <div data-lamina-face className="momento-face absolute left-0 top-0" style={{ translate: '-50% -50%' }}>
      <Card card={ace} size="hand" animated={false} ghost />
      {own ? null : <MomentBack />}
      {gold ? (
        <>
          <span data-lamina-ouro aria-hidden="true" className="absolute inset-0 rounded-[3px_5px_4px_6px] border-[3px] border-ouro opacity-0" />
          <div
            ref={sealRef}
            data-lamina-selo
            aria-hidden="true"
            className="absolute -right-3 -top-3 grid size-8 place-items-center rounded-full border-[3px] border-ouro bg-tinta font-madeira text-[13px] leading-none text-ouro opacity-0"
          >
            S+
          </div>
        </>
      ) : null}
    </div>
  );
}
