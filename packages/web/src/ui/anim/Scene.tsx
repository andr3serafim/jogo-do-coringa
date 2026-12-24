// As sobreposições das batidas (spec §4.2, §10.1): a cena (a tela escurece e o título aparece no meio). A faixa virou a fita de
// cordel e mora sob o placar (`Ribbon.tsx`, sub-projeto 6 §4), mas segue as regras daqui. Ficam escondidas do leitor de tela: o
// histórico (região polida) é o registro acessível de tudo o que aconteceu.
//
// Sem pisca-pisca (spec §10.4: nunca mais de 3 trocas claro ↔ escuro por segundo, somando tudo o que estiver na tela):
// as camadas ficam montadas o tempo todo e só trocam de opacidade (esmaecimento de 220 ms, com `ease-out`: U4). A cortina escura da cena (a
// única mudança de luminância de tela inteira além da inversão) não segue a batida de agora: quem a sobe e a desce é o
// `useBeatPlayer`, pela mesma `FlashLock` da inversão, e a faixa também: ela sobe e desce por ele, quando a regra deixa. Entre
// uma faixa e a seguinte só o texto troca, então faixas coladas são UMA subida e UMA descida. No `catchUp`, onde batidas de
// movimento se intercalam com as faixas, `bannerBeatAt` mantém a camada no ar da primeira à última faixa da linha do tempo
// (com o texto da última que passou): uma subida e uma descida por reconexão, e não uma por faixa, o que passaria de 3
// trocas por segundo.
//
// Com movimento reduzido, a cena é o mesmo texto parado que aparece e some (esmaecimento), sem escala nem deslocamento.
//
// As cenas refeitas no sub-projeto 6 (fatia 2: o Ataque e a Defesa Absolutos; fatia 3: a Exódia e a Devastação; fatia 4: o Reflect; fatia 4b: a Ressurreição) têm desenho próprio,
// num módulo carregado sob demanda (`scenes-loader.ts`). Quando ele já chegou, a cena dele toma o lugar do painel; enquanto não
// chega, vale o painel. A cortina começa onde o placar acaba (§7: o placar fica à vista para ver a vida cair), nas cenas que a sobem;
// a Devastação e os Reflects que se anulam acontecem no campo, sem cortina (`FIELD_SCENES`).
//
// As cenas raras (U3 do sub-projeto 5: Ataque Absoluto, Defesa Absoluta, Exódia) são mais longas e têm figura: os quatro J
// entram em leque, os quatro Q formam um muro, os quatro K da Exódia sobem um a um até a cruz; o título carimba (escala, com
// mola) no instante em que a linha do tempo põe a única inversão da cena (`SCENE_INVERT_LEAD_MS`), e raios de xilogravura giram
// devagar atrás do painel. Sem o módulo, a Devastação vale o painel simples, e a cancelada só a fita. As cartas são desenhos (`Card`
// sem `layoutId`), não as da mesa. Nada disso muda a luminância da tela: o
// painel é escuro do começo ao fim, e os raios são traço sobre ele. Com movimento reduzido, tudo já parado no lugar.
import type { PlayerId, SpecialCard, Suit } from '@coringa/engine';
import type { Names } from '@coringa/sim/text';
import * as m from 'motion/react-m';
import { useRef, useState, type ReactNode } from 'react';
import { sceneText, type FieldTarget, type RisingInfo } from '../../model/effects.ts';
import type { SceneCast } from '../../model/scene-cast.ts';
import { RIBBON_SCENES, SCENE_INVERT_LEAD_MS, type Beat, type SceneKind } from '../../model/timeline.ts';
import { Card } from '../cards/Card.tsx';
import { CORDEL_LOOKS, LooksContext } from '../cards/looks-context.ts';
import { useSceneBox } from './scene-box.ts';
import { useScenes, type SceneSlot } from './scenes-loader.ts';

export interface BeatOverlayProps {
  /** A cena que o painel mostra (a de agora, ou a última enquanto a cortina segura). */
  scene: Beat | null;
  /** A cortina escura está no ar (decidido pelo `useBeatPlayer`). */
  curtain: boolean;
  /** Quem a subiu: uma cena (60% de tinta) ou o momento da especial do oponente (o véu leve, 35%). */
  veil?: 'scene' | 'moment';
  /** A cortina cheia do Juízo Final está no ar: a tela toda de tinta, e só com ela o desenho da cena aparece. */
  curtainFull?: boolean;
  /** O relógio das batidas (`useBeatPlayer`), para a cena que monta atrasada. */
  sinceBeat?: (beat: Beat) => number;
  names: Names;
  reduced: boolean;
  /** O jogador deste lado da tela (as cenas com desenho próprio se espelham pelo lado de quem joga). */
  me: PlayerId;
  /** O golpe absorvido pela cena já acendeu. */
  hitLanded: boolean;
  /** A fileira das cenas de campo (a Devastação). */
  field?: FieldTarget | null;
  /** As cartas que fizeram a jogada (o Reflect e os Absolutos). */
  cast?: SceneCast | null;
  /** O que a mesa diz da Ressurreição. */
  rising?: RisingInfo | null;
  /** A roleta do Slot da Sorte, na batida dele. */
  slot?: SceneSlot | null;
}

/** A sobreposição da cena de agora, ou nada (a camada fica, só esmaece). */
export function BeatOverlay(props: BeatOverlayProps) {
  return <SceneLayer {...props} />;
}

function Shield() {
  return (
    <svg viewBox="0 0 24 26" aria-hidden="true" className="mx-auto mb-2 size-12 text-ouro pc:size-16">
      <path
        d="M12 1 L22 4.5 V13 C22 19 17.5 23.5 12 25 C6.5 23.5 2 19 2 13 V4.5 Z"
        fill="currentColor"
        stroke="var(--color-papel)"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

function SceneLayer({
  scene,
  curtain,
  veil = 'scene',
  curtainFull = false,
  sinceBeat,
  names,
  reduced,
  me,
  hitLanded,
  field = null,
  cast = null,
  rising = null,
  slot = null,
}: BeatOverlayProps) {
  const layer = useRef<HTMLDivElement>(null);
  const box = useSceneBox(layer, scene !== null || curtain);
  const scenes = useScenes();
  // A cena com desenho próprio precisa do módulo carregado e da mesa medida; sem um dos dois, vale o painel. O Juízo Final também
  // precisa da cortina cheia (o vídeo cobre a tela toda): recusada pela trava de flash, ele fica no painel. A decisão é do começo da
  // batida: no fim do vídeo a cheia passa à de sempre, e o desenho segue até o fim (a vida escorre, o retrato racha).
  const [judged, setJudged] = useState<Beat | null>(null);
  if (curtainFull && scene?.scene === 'EXODIA' && judged !== scene) setJudged(scene);
  const drawable = scene?.scene && box && (scene.scene !== 'EXODIA' || curtainFull || judged === scene) ? scene.scene : null;
  const Drawn = drawable ? scenes?.[drawable] : undefined;
  // O painel fica montado depois da primeira cena e só esmaece (220 ms), com o texto da última enquanto some: sem troca
  // brusca de luminância, e o esmaecimento é o que o movimento reduzido mantém (texto parado que aparece e some). A cena com
  // desenho próprio não passa pelo painel.
  // As canceladas não têm nome no painel: sem o desenho, só a fita diz o motivo.
  const panelScene = Drawn || (scene?.scene && RIBBON_SCENES.has(scene.scene)) ? null : scene;
  const [last, setLast] = useState<Beat | null>(panelScene);
  // Cada cena nova remonta a figura e o título, para a entrada tocar de novo (duas cenas iguais seguidas também).
  const [seen, setSeen] = useState<Beat | null>(scene);
  const [serial, setSerial] = useState(0);
  if (scene !== null && scene !== seen) {
    setSeen(scene);
    if (panelScene !== null) setLast(panelScene);
    setSerial((n) => n + 1);
  }
  const shown = panelScene ?? last;
  const { title, detail } = shown === null ? { title: '', detail: '' } : sceneText(shown, names);
  const reflect = shown?.scene === 'REFLECT_PLAYED' || shown?.scene === 'REFLECT_TRIGGERED';
  const rare = shown !== null && shown.scene !== null && shown.scene in RARE ? RARE[shown.scene as RareKind] : null;
  return (
    <div
      ref={layer}
      aria-hidden="true"
      data-camada-cena
      data-cena={scene?.scene ?? undefined}
      data-reduzido={reduced ? 'true' : undefined}
      className="pointer-events-none absolute inset-0 z-50 grid place-items-center overflow-hidden px-4"
    >
      <div
        data-cortina
        data-ativa={curtain ? 'true' : undefined}
        data-veu={curtain && veil === 'moment' ? 'momento' : undefined}
        style={{ top: `${box?.hudBottom ?? 0}px` }}
        className={`absolute inset-x-0 bottom-0 ${veil === 'moment' ? 'bg-tinta/35' : 'bg-tinta/60'} transition-[opacity,background-color] duration-[220ms] ease-out ${curtain ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        data-cortina-cheia
        data-ativa={curtainFull ? 'true' : undefined}
        className={`absolute inset-0 bg-tinta transition-opacity duration-[220ms] ease-out ${curtainFull ? 'opacity-100' : 'opacity-0'}`}
      />
      {Drawn && scene && box ? (
        <Drawn
          key={serial}
          beat={scene}
          names={names}
          reduced={reduced}
          me={me}
          hitLanded={hitLanded}
          box={box}
          field={field}
          cast={cast}
          rising={rising}
          sinceBeat={sinceBeat}
          slot={slot}
        />
      ) : null}
      {/* Sempre montado: até o primeiro aparecer é um esmaecimento, não um pulo de opacidade. */}
      <div
        data-painel-cena
        data-ativo={panelScene === null ? undefined : 'true'}
        data-rara={rare ? shown?.scene : undefined}
        className={`relative overflow-hidden border-[5px] border-papel bg-tinta px-6 py-4 text-center text-papel transition-opacity duration-[220ms] ease-out ${panelScene === null ? 'opacity-0' : 'opacity-100'} ${rare ? 'w-[min(92vw,34rem)] py-6' : ''}`}
      >
        {rare ? <Rays reduced={reduced} /> : null}
        {reflect ? <Shield /> : null}
        {rare ? <Figure key={serial} rare={rare} reduced={reduced} /> : null}
        <Stamp key={`titulo-${serial}`} delay={rare?.titleAt ?? 0} reduced={reduced || rare === null}>
          <p className="textura relative font-madeira text-4xl uppercase leading-none pc:text-6xl">{title}</p>
        </Stamp>
        {detail ? <p className="relative mt-2 text-base font-bold pc:text-xl">{detail}</p> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// As cenas raras (U3)

type RareKind = Extract<SceneKind, 'EXODIA' | 'ABSOLUTE_ATTACK' | 'ABSOLUTE_DEFENSE'>;

interface RareScene {
  /** As quatro cartas iguais da figura. */
  kind: 'J' | 'Q' | 'K';
  /** Leque (os J), muro (os Q) ou cruz (os K da Exódia). */
  layout: 'fan' | 'wall' | 'cross';
  /** Segundos entre a entrada de uma carta e a da seguinte. */
  stagger: number;
  /** Segundos até o título carimbar: o instante da inversão da cena (a mesma conta da linha do tempo). */
  titleAt: number;
}

const RARE: Record<RareKind, RareScene> = {
  ABSOLUTE_ATTACK: { kind: 'J', layout: 'fan', stagger: 0.18, titleAt: SCENE_INVERT_LEAD_MS.ABSOLUTE_ATTACK / 1000 },
  ABSOLUTE_DEFENSE: { kind: 'Q', layout: 'wall', stagger: 0.18, titleAt: SCENE_INVERT_LEAD_MS.ABSOLUTE_DEFENSE / 1000 },
  EXODIA: { kind: 'K', layout: 'cross', stagger: 0.3, titleAt: SCENE_INVERT_LEAD_MS.EXODIA / 1000 },
};

const SUITS: readonly Suit[] = ['copas', 'ouros', 'espadas', 'paus'];

/** Onde cada uma das quatro cartas para: deslocamento em larguras de carta (x) e inclinação. */
const PLACES: Record<RareScene['layout'], ReadonlyArray<{ x: number; y: number; rotate: number }>> = {
  fan: [
    { x: -1.1, y: 0.18, rotate: -24 },
    { x: -0.38, y: 0, rotate: -8 },
    { x: 0.38, y: 0, rotate: 8 },
    { x: 1.1, y: 0.18, rotate: 24 },
  ],
  wall: [
    { x: -1.65, y: 0, rotate: 0 },
    { x: -0.55, y: 0, rotate: 0 },
    { x: 0.55, y: 0, rotate: 0 },
    { x: 1.65, y: 0, rotate: 0 },
  ],
  cross: [
    { x: 0, y: -0.85, rotate: 0 },
    { x: -1.1, y: 0, rotate: -6 },
    { x: 1.1, y: 0, rotate: 6 },
    { x: 0, y: 0.85, rotate: 0 },
  ],
};

/** As quatro cartas iguais da figura (com outro id, para não repetir as da mesa). */
function figureCards(rare: RareScene): SpecialCard[] {
  return PLACES[rare.layout].map((_, i) => ({ id: `cena-${rare.kind}-${i}`, kind: rare.kind, suit: SUITS[i]! }));
}

/**
 * As cartas da cena rara: entram uma a uma, com mola; com movimento reduzido, já paradas no lugar. Ficam em cordel, como as seis cenas
 * (spec dos decks e raças, §3): o contexto da figura é o sem aparência.
 */
function Figure({ rare, reduced }: { rare: RareScene; reduced: boolean }) {
  const tall = rare.layout === 'cross';
  const cards = figureCards(rare);
  return (
    <LooksContext.Provider value={CORDEL_LOOKS}>
    <div
      data-figura={rare.layout}
      className={`relative mx-auto mb-3 w-full ${tall ? 'h-[calc(var(--card-w)*3.3)]' : 'h-[calc(var(--card-w)*1.75)]'}`}
    >
      {PLACES[rare.layout].map((place, i) => {
        const card = cards[i]!;
        return (
          <m.div
            key={card.id}
            className="absolute w-(--card-w)"
            style={{
              left: `calc(50% + ${place.x} * var(--card-w) - var(--card-w) / 2)`,
              top: `calc(50% + ${place.y} * var(--card-w) * 1.39 - var(--card-w) * 0.7)`,
            }}
            initial={reduced ? false : { opacity: 0, y: 70, scale: 0.6, rotate: 0 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: place.rotate }}
            transition={reduced ? { duration: 0 } : { delay: i * rare.stagger, type: 'spring', bounce: 0.35, visualDuration: 0.45 }}
          >
            <Card card={card} size="field" animated={false} />
          </m.div>
        );
      })}
    </div>
    </LooksContext.Provider>
  );
}

/** O título que carimba: entra grande e assenta, com mola, no instante da inversão. Sem animação, só aparece. */
function Stamp({ delay, reduced, children }: { delay: number; reduced: boolean; children: ReactNode }) {
  if (reduced) return <div className="relative">{children}</div>;
  return (
    <m.div
      className="relative"
      initial={{ opacity: 0, scale: 1.6, rotate: -5 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ delay, type: 'spring', bounce: 0.45, visualDuration: 0.3 }}
    >
      {children}
    </m.div>
  );
}

/** Raios de xilogravura atrás do painel: cunhas de traço, girando devagar (parados com movimento reduzido). */
function Rays({ reduced }: { reduced: boolean }) {
  const wedges = Array.from({ length: 18 }, (_, i) => {
    const a = (i * 2 * Math.PI) / 18;
    const b = a + Math.PI / 30;
    const point = (angle: number) => `${(Math.cos(angle) * 70).toFixed(2)} ${(Math.sin(angle) * 70).toFixed(2)}`;
    return `M0 0 L${point(a)} L${point(b)} Z`;
  });
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-[200%] -translate-x-1/2 -translate-y-1/2">
      <svg
        viewBox="-50 -50 100 100"
        data-raios
        className={`size-full text-ouro opacity-25 ${reduced ? '' : 'animate-[spin_36s_linear_infinite]'}`}
      >
        {wedges.map((d) => (
          <path key={d} d={d} fill="currentColor" />
        ))}
      </svg>
    </div>
  );
}
