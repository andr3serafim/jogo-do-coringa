// A Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1 e §8, D10), dos dois lados. Os instantes são os de
// `SUPER_STEAL_MOTION`; quem a monta é a camada do momento (`MomentLayer`), no começo da batida.
//
// 1. Subir: os 2 Ases saem da mão de quem roubou, retos, lado a lado (os seus, do lugar deles; os do oponente, dos versos, virando).
// 2. Fundir: deslizam um para o outro e viram uma carta só, com a borda de ouro e o selo S+.
// 3. Colidir: a carta fundida voa reta até o J ou a Q roubados, com as linhas de ouro atrás, e bate (traços de papel no ponto do golpe).
// 4. Pousar: a carta roubada (a de verdade, pelo `layoutId`) atravessa a mesa até os Bônus de quem roubou; a fundida vai ao cemitério.
//
// - As cartas daqui são cópias (`Card` com `ghost`). As de verdade esperam: a roubada fica no lugar até o golpe (`delaysOf`) e os Ases
//   ficam escondidos até a fundida chegar ao cemitério (`landingsOf`, `snap`).
// - A placa é da vítima (`momentPlate`), do começo ao golpe; quem roubou tem a faixa.
// - O som: o sopro é o da batida (`cueOf`); a fusão e o pouso, daqui (`superStealCues`). O pulo e a desmontagem os calam.
// - Com movimento reduzido: nenhuma cópia, só a placa; a mesa muda sem voo.
// - Só `transform` e `opacity` animam; a borda de ouro e o selo entram por opacidade e escala (sem clarão nem inversão).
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
/** Os traços de papel do golpe: quantos e o raio (px). */
const STROKES = 6;
const STROKE_PX = 26;
const STROKE_MS = 260;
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
    const timers = [
      window.setTimeout(() => setPhase('fuse'), SUPER_STEAL_AT.fuseAt),
      window.setTimeout(() => setPhase('strike'), SUPER_STEAL_AT.strikeAt),
      window.setTimeout(() => setPhase('land'), SUPER_STEAL_AT.impactAt),
      window.setTimeout(() => finish.current(), SUPER_STEAL_AT.impactAt + exitMs),
      ...superStealCues().map(({ cue, atMs }) => window.setTimeout(() => voice.current.play(cue), atMs)),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [exitMs]);

  // De onde os Ases saem e até onde sobem, antes do primeiro quadro: os seus, do lugar deles na mão (escondidos, à espera do cemitério);
  // os do oponente, da mão dele (os versos).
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
    // Os seus Ases de verdade ainda estão no lugar deles na mão (o voo do `layoutId` espera o golpe): as cópias saem dali. Se não estiverem
    // dentro da mão (já no cemitério), saem do meio dela.
    const inHand = (box: DOMRect): boolean =>
      handBox !== null && Math.abs(box.left + box.width / 2 - (handBox.left + handBox.width / 2)) <= handBox.width / 2 && Math.abs(box.top + box.height / 2 - (handBox.top + handBox.height / 2)) <= handBox.height / 2;
    const real = own ? event.aces.map((ace) => stage?.querySelector(`[data-card-id="${CSS.escape(ace.id)}"]`)?.getBoundingClientRect() ?? null) : [];
    const found = real.length === 2 && real.every((box) => box !== null && box.width > 0 && inHand(box));
    const from = event.aces.map((_, i) => (found ? local(real[i]!) : handAt)) as [Point, Point];
    const origin = found ? { x: (from[0].x + from[1].x) / 2, y: (from[0].y + from[1].y) / 2 } : handAt;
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

  useEffect(() => () => moves.current.forEach((move) => move?.cancel()), []);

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
              {i === 0 ? (
                // As linhas de ouro: atrás da carta fundida, na direção do voo (o `rotate` é fixo; só a opacidade anima).
                <div ref={lines} data-lamina-linhas className="absolute left-0 top-0 opacity-0">
                  {[-12, 0, 12].map((dy) => (
                    <span key={dy} className="absolute right-0 h-[3px] w-20 -translate-y-1/2 rounded-full bg-ouro" style={{ top: `${dy}px` }} />
                  ))}
                </div>
              ) : null}
              <AceFace ace={ace} own={own} gold={i === 0} sealRef={i === 0 ? seal : undefined} />
            </div>
          ))}
      {reduced ? null : (
        <>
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
