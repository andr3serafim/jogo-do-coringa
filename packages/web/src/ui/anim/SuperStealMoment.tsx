// A Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1 e §8, D10), dos dois lados. Os instantes são os de
// `SUPER_STEAL_MOTION`; quem a monta é a camada do momento (`MomentLayer`), no começo da batida.
//
// 1. Subir: os 2 Ases saem da mão de quem roubou, retos, lado a lado (os seus, do lugar deles; os do oponente, dos versos, virando).
// 2. Fundir: deslizam um para o outro e viram uma carta só, com a borda de ouro e o selo S+.
// 3. Colidir: a carta fundida voa reta até o J ou a Q roubados, com as linhas de ouro atrás, e bate (traços de papel no ponto do golpe).
// 4. Viajar: a carta roubada (a de verdade, pelo `layoutId`, no voo próprio de `flightsOf`) atravessa a mesa até os Bônus de quem
//    roubou, com o contorno de ouro (`[data-viagem]`) e o rastro de luz daqui; a fundida vai ao cemitério.
// 5. Chegar: o pulso de luz em volta da carta, nos Bônus de quem roubou.
//
// - As cartas daqui são cópias (`Card` com `ghost`). As de verdade esperam: a roubada fica no lugar até o golpe (`delaysOf`) e os Ases
//   ficam escondidos até a fundida chegar ao cemitério (`landingsOf`, `snap`).
// - A placa é da vítima (`momentPlate`), do começo ao golpe; quem roubou tem a faixa.
// - O som: o sopro é o da batida (`cueOf`); a fusão e o pouso, daqui (`superStealCues`). O pulo e a desmontagem os calam.
// - Com movimento reduzido: nenhuma cópia, só a placa; a mesa muda sem voo.
// - A luz (spec §8.1, D11): o halo e os raios na fusão e o clarão no encaixe, o rastro e o pulso; é CSS (`styles.css`, "A luz da Lâmina"),
//   ligado pelo `data-fase`, menos o rastro, que segue a carta. Só `transform`, `opacity`, `scale` e `rotate` animam; nada cobre a
//   tela (o clarão é do tamanho de 2 cartas, uma subida e uma descida).
import type { PlayerView, SpecialCard } from '@coringa/engine';
import type { Names } from '@coringa/sim/text';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { momentPlate } from '../../model/copy.ts';
import { SUPER_STEAL_AT, SUPER_STEAL_MOTION, superStealCues } from '../../model/super-steal-motion.ts';
import { TABLE_MOTION } from '../../model/table-motion.ts';
import type { Beat } from '../../model/timeline.ts';
import { Card } from '../cards/Card.tsx';
import { useSound } from '../sound-context.ts';
import { MomentBack } from './Moment.tsx';

type Phase = 'rise' | 'fuse' | 'strike' | 'land' | 'arrive';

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
/** Os traços de papel do golpe: quantos e o raio (px). */
const STROKES = 6;
const STROKE_PX = 26;
const STROKE_MS = 260;
/** O rastro da viagem: quantos ecos (reusados) e de quantos em quantos quadros sai um, e quanto cada um dura. */
const TRAIL = 8;
const TRAIL_EVERY = 2;
const TRAIL_MS = 320;
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const EASE_IN = 'cubic-bezier(0.5, 0, 0.75, 0)';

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
  const lines = useRef<HTMLDivElement>(null);
  const strokes = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLDivElement>(null);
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
    // A camada só sai depois do pulso da chegada e do último som (com movimento reduzido não há pulso, mas sair antes calaria o pouso).
    const endMs = Math.max(SUPER_STEAL_AT.arriveAt + SUPER_STEAL_MOTION.pulseMs, SUPER_STEAL_AT.impactAt + exitMs, ...cues.map(({ atMs }) => atMs));
    const timers = [
      window.setTimeout(() => setPhase('fuse'), SUPER_STEAL_AT.fuseAt),
      window.setTimeout(() => setPhase('strike'), SUPER_STEAL_AT.strikeAt),
      window.setTimeout(() => setPhase('land'), SUPER_STEAL_AT.impactAt),
      window.setTimeout(() => setPhase('arrive'), SUPER_STEAL_AT.arriveAt),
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
    const handAt = handBox ? local(handBox) : { x: center.x, y: own ? layer.getBoundingClientRect().height : 0 };
    // As cópias saem do meio da mão: os seus Ases de verdade já estão na lápide, à espera do golpe (o `layoutId` os leva para lá).
    const origin = handAt;
    const from: [Point, Point] = [origin, origin];
    const top = { x: origin.x + (center.x - origin.x) * RISE_TOWARD_CENTER, y: origin.y + (center.y - origin.y) * RISE_TOWARD_CENTER };
    const width = (aces.current[0]?.querySelector('[data-lamina-face]')?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
    setGeometry({
      from,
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

  // 3. O golpe: a carta fundida voa reta até a carta roubada (ainda nos Bônus da vítima), com as linhas de ouro na direção do voo; no
  // impacto, os traços de papel no ponto do golpe.
  useEffect(() => {
    if (phase !== 'strike' || geometry === null || reduced) return;
    const target = palco()?.querySelector(`[data-card-id="${CSS.escape(event.card.id)}"]`);
    if (!target) return;
    const { top, scale, width } = geometry;
    const box = target.getBoundingClientRect();
    const hit = local(box);
    const end = width > 0 ? box.width / width : 1;
    const ms = SUPER_STEAL_MOTION.strikeMs;
    play([{ transform: at(top, scale) }, { transform: at(hit, end) }], aces.current[0], ms, EASE_IN);
    const angle = (Math.atan2(hit.y - top.y, hit.x - top.x) * 180) / Math.PI;
    const trail = lines.current;
    if (trail !== null) trail.style.rotate = `${angle.toFixed(1)}deg`;
    play([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], trail, ms, 'linear');
    const burst = strokes.current;
    if (burst !== null) {
      burst.style.translate = `${fmt(hit.x)}px ${fmt(hit.y)}px`;
      Array.from(burst.children).forEach((stroke) =>
        play(
          [
            { transform: `translateX(${STROKE_PX * 0.4}px) scaleX(0.4)`, opacity: 1 },
            { transform: `translateX(${STROKE_PX}px) scaleX(1)`, opacity: 0 },
          ],
          stroke,
          STROKE_MS,
          EASE_OUT,
          ms,
        ),
      );
    }
  }, [phase, geometry, reduced, event.card.id]);

  // 4. Depois do golpe: a fundida segue ao cemitério e some (o `translate` se soma ao `transform` do voo, parado no alvo).
  useEffect(() => {
    const el = aces.current[0];
    if (phase !== 'land' || reduced || el == null) return;
    const grave = palco()?.querySelector('[data-cemiterio]')?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const dx = grave ? grave.left + grave.width / 2 - (box.left + box.width / 2) : 0;
    const dy = grave ? grave.top + grave.height / 2 - (box.top + box.height / 2) : 24;
    play([{ translate: '0px 0px', opacity: 1 }, { translate: `${fmt(dx)}px ${fmt(dy)}px`, opacity: 0 }], el, exitMs, 'cubic-bezier(0.4, 0, 0.6, 1)');
  }, [phase, reduced, exitMs]);

  // 4. A viagem: o rastro segue a carta roubada de verdade (um retângulo por quadro); de dois em dois quadros, um eco de luz fica no lugar
  // dela e esmaece.
  useEffect(() => {
    const pool = trail.current;
    if (phase !== 'land' || reduced || pool === null) return;
    const stolen = palco()?.querySelector(`[data-card-id="${CSS.escape(event.card.id)}"]`);
    if (!stolen) return;
    const until = performance.now() + SUPER_STEAL_MOTION.travelMs;
    let frame = 0;
    let next = 0;
    let raf = requestAnimationFrame(function step(now) {
      if (now > until) return;
      if (frame++ % TRAIL_EVERY === 0) {
        const echo = pool.children[next++ % TRAIL] as HTMLElement | undefined;
        const box = stolen.getBoundingClientRect();
        const center = local(box);
        if (echo) {
          echo.style.width = `${fmt(box.width * 1.3)}px`;
          echo.style.height = `${fmt(box.height * 1.3)}px`;
          echo.style.translate = `${fmt(center.x - box.width * 0.65)}px ${fmt(center.y - box.height * 0.65)}px`;
          play([{ opacity: 0.7, scale: 1 }, { opacity: 0, scale: 0.8 }], echo, TRAIL_MS, 'ease-out');
        }
      }
      raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [phase, reduced, event.card.id]);

  // 5. A chegada: o anel de ouro em volta da carta, já nos Bônus de quem roubou (o CSS o abre pelo `data-fase`).
  useLayoutEffect(() => {
    const ring = pulse.current;
    if (phase !== 'arrive' || reduced || ring === null) return;
    const box = palco()?.querySelector(`[data-card-id="${CSS.escape(event.card.id)}"]`)?.getBoundingClientRect();
    if (!box) return;
    const center = local(box);
    ring.style.width = `${fmt(box.width)}px`;
    ring.style.height = `${fmt(box.height)}px`;
    ring.style.translate = `${fmt(center.x - box.width / 2)}px ${fmt(center.y - box.height / 2)}px`;
  }, [phase, reduced, event.card.id]);

  useEffect(() => () => moves.current.forEach((move) => move?.cancel()), []);

  // A placa é do começo ao golpe: some no impacto e não volta na chegada.
  const plateShown = plate !== null && (phase === 'rise' || phase === 'fuse' || phase === 'strike');
  return (
    <div
      ref={root}
      aria-hidden="true"
      data-momento={event.type}
      data-fase={phase}
      data-reduzido={reduced ? 'true' : undefined}
      className="pointer-events-none absolute inset-0 z-[55] overflow-hidden"
      style={
        {
          '--fusao-ms': `${SUPER_STEAL_MOTION.fuseMs}ms`,
          '--golpe-ms': `${SUPER_STEAL_MOTION.strikeMs}ms`,
          '--pulso-ms': `${SUPER_STEAL_MOTION.pulseMs}ms`,
          '--carta-l': `${geometry?.width ?? 0}px`,
        } as CSSProperties
      }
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
              {i === 0 ? (
                <>
                  {/* A luz da fusão, atrás da carta fundida: o halo e os raios (CSS, pelo `data-fase`). */}
                  <span data-lamina-halo aria-hidden="true" />
                  <span data-lamina-raios aria-hidden="true" />
                  {/* As linhas de ouro: atrás da carta fundida, na direção do voo (o `rotate` é fixo; só a opacidade anima). */}
                  <div ref={lines} data-lamina-linhas className="absolute left-0 top-0 opacity-0">
                    {[-12, 0, 12].map((dy) => (
                      <span key={dy} className="absolute right-0 h-[3px] w-20 -translate-y-1/2 rounded-full bg-ouro" style={{ top: `${dy}px` }} />
                    ))}
                  </div>
                </>
              ) : null}
              <AceFace ace={ace} own={own} gold={i === 0} sealRef={i === 0 ? seal : undefined} />
              {/* O clarão do encaixe, por cima da carta fundida e só em volta dela. */}
              {i === 0 ? <span data-lamina-clarao aria-hidden="true" /> : null}
            </div>
          ))}
      {reduced ? null : (
        <>
          <div ref={trail} data-lamina-rastro className="absolute left-0 top-0 z-[1]">
            {Array.from({ length: TRAIL }, (_, i) => (
              <span key={i} />
            ))}
          </div>
          <div ref={pulse} data-lamina-pulso aria-hidden="true" />
          <div ref={strokes} data-lamina-tracos className="absolute left-0 top-0 z-[3]">
            {Array.from({ length: STROKES }, (_, i) => (
              <span key={i} className="absolute left-0 top-0 h-[3px] w-4 origin-left -translate-y-1/2 bg-papel opacity-0" style={{ rotate: `${(360 / STROKES) * i + 15}deg` }} />
            ))}
          </div>
        </>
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
