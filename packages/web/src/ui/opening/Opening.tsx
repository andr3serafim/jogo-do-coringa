// A abertura com os decks (spec 2026-12-22-busca-casual §2.4): antes da partida 1 de uma sala online, os dois panos fecham a tela, as cartas
// de cada deck chegam de costas e viram, os dois Coringas batem no meio e a faixa abre com o "Hora do Duelo!". No fim, a mesa.
//
// Os instantes moram no modelo (`model/opening.ts`), e o CSS (`opening.css`) os lê pelas variáveis que esta tela entrega. Daqui saem o som, o
// fim e o pulo. O fim é um temporizador do total, nunca o fim de uma animação: a mesa abre mesmo se o CSS não animar.
import type { Card as EngineCard, Suit as SuitName } from '@coringa/engine';
import type { Look } from '@coringa/protocol';
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { BACK_CLASS } from '../../looks/catalog.ts';
import { loadPack } from '../../looks/load.ts';
import { skipsIntro } from '../../model/intro.ts';
import { artOf } from '../../model/looks.ts';
import {
  OPENING,
  OPENING_BANNER,
  OPENING_SKIP,
  openingFan,
  openingLine,
  openingLookText,
  openingPlan,
  type OpeningSide,
} from '../../model/opening.ts';
import { rankLevelText } from '../../model/progress-copy.ts';
import { Card } from '../cards/Card.tsx';
import { LooksProvider } from '../cards/LooksProvider.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { TitleRibbon } from '../level/TitleRibbon.tsx';
import { useSound } from '../sound-context.ts';
import { useMediaQuery } from '../useMediaQuery.ts';
import { NameStamp } from '../versus/NameStamp.tsx';
import './opening.css';

/** Variáveis de CSS no `style` (o React as põe pelo CSSOM, que a CSP do site deixa passar). */
const cssVars = (values: Record<`--${string}`, string | number>): CSSProperties => values as CSSProperties;

/** `impactAt` → `--peleja-impact-at: 2900ms`. */
const TIMES = cssVars(
  Object.fromEntries(Object.entries(OPENING).map(([name, ms]) => [`--peleja-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, `${ms}ms`])),
);

/** O naipe de cada posição do leque; o do meio é o Coringa. */
const SUITS: readonly SuitName[] = ['copas', 'espadas', 'ouros', 'paus', 'copas'];

function fanCards(look: Look): EngineCard[] {
  return openingFan(look).map((value, i) =>
    value === 'WILD' ? { id: 'peleja-coringa', kind: 'WILD' } : { id: `peleja-${value}`, kind: 'NUM', value, suit: SUITS[i]! },
  );
}

/** A arte das cinco cartas chegou e está pronta para pintar. O que é desenhado em código (Cordel, Bufão) já está. */
async function artReady(look: Look): Promise<void> {
  await Promise.all(
    fanCards(look).map(async (card) => {
      const art = artOf(card, look);
      if (art === null) return;
      const url = (await loadPack(art.pack))[art.key];
      if (url === undefined) return;
      const image = new Image();
      image.src = url;
      await image.decode();
    }),
  );
}

type SideName = 'me' | 'opponent';

/**
 * Que leques aparecem. Na cena inteira, quem não tem a arte pronta quando as cartas entram fica sem leque até o fim: uma carta que mudasse de
 * face no meio do voo estragaria a cena. No quadro parado, o leque só entra pronto.
 */
function useFans(sides: Record<SideName, OpeningSide>, still: boolean, fanReady: (look: Look) => Promise<void>): Record<SideName, boolean> {
  const [shown, setShown] = useState<Record<SideName, boolean>>({ me: !still, opponent: !still });
  useEffect(() => {
    let live = true;
    const ready: Record<SideName, boolean> = { me: false, opponent: false };
    for (const name of ['me', 'opponent'] as const) {
      fanReady(sides[name].look).then(
        () => {
          ready[name] = true;
          if (live && still) setShown((before) => ({ ...before, [name]: true }));
        },
        () => undefined,
      );
    }
    const timer = still ? undefined : window.setTimeout(() => setShown({ ...ready }), OPENING.cardsAt);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [sides, still, fanReady]);
  return shown;
}

function Field({ side, name, fan, maxPx }: { side: OpeningSide; name: SideName; fan: boolean; maxPx: number }) {
  return (
    <div className="peleja-campo" data-lado={name}>
      <div className="peleja-quem">
        <div className="peleja-nome">
          <NameStamp nickname={side.nickname} side={name} maxPx={maxPx} />
        </div>
        {side.level === undefined ? (
          <p className="peleja-deck">{openingLookText(side.look)}</p>
        ) : (
          <div className="peleja-deck peleja-nivel">
            <LevelFrame level={side.level} size="medal" frame={side.frame}>
              {side.level}
            </LevelFrame>
            <p>
              <TitleRibbon title={side.title} />
              <b>{rankLevelText(side.level)}</b>
              <small>{openingLookText(side.look)}</small>
            </p>
          </div>
        )}
      </div>
      <LooksProvider look={side.look}>
        <div className="peleja-leque" data-sem-arte={fan ? undefined : ''}>
          {fanCards(side.look).map((card, index) => {
            const i = index - 2;
            return (
              <div
                key={card.id}
                className="peleja-posto"
                data-centro={i === 0 ? '' : undefined}
                style={cssVars({ '--i': i, '--longe': i * i, '--ordem': index, '--lado': Math.sign(i), zIndex: 4 - Math.abs(i) } as Record<`--${string}`, number>)}
              >
                <div className="peleja-voo">
                  <div className="peleja-avanco">
                    <div className="peleja-gira">
                      <div className="peleja-frente">
                        <Card card={card} size="mini" animated={false} ghost />
                      </div>
                      <div className={`peleja-costas border-2 ${BACK_CLASS[side.look.deck]}`} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </LooksProvider>
    </div>
  );
}

const SPARKS = Array.from({ length: 14 }, (_, i) => cssVars({ '--volta': `${i * 25.7}deg`, '--passo': i % 3 }));

export interface OpeningProps {
  me: OpeningSide;
  opponent: OpeningSide;
  /** Movimento reduzido (o sistema ou o menu do jogo): o quadro parado. Lido uma vez, ao abrir. */
  reduced: boolean;
  /** A abertura acabou (sozinha ou pulada). Chamado uma vez. */
  onDone(): void;
  /** Quando a arte do leque de uma aparência está pronta (os testes trocam). */
  fanReady?: (look: Look) => Promise<void>;
}

export function Opening({ me, opponent, reduced, onDone, fanReady = artReady }: OpeningProps) {
  const sound = useSound();
  const lineId = useId();
  // A cena é a de quando abriu: um `room` novo ou a preferência trocada no meio não a recomeçam.
  const [plan] = useState(() => openingPlan(reduced));
  const [sides] = useState(() => ({ me, opponent }));
  const fans = useFans(sides, plan.variant === 'still', fanReady);
  const roomy = useMediaQuery('(orientation: landscape) and (height >= 560px)');
  const skipButton = useRef<HTMLButtonElement>(null);
  const over = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const timers = useRef<number[]>([]);
  const finish = useCallback(() => {
    if (over.current) return;
    over.current = true;
    for (const timer of timers.current) window.clearTimeout(timer);
    onDoneRef.current();
  }, []);

  useEffect(() => {
    const running = plan.cues.map(({ at, cue }) => window.setTimeout(() => sound.play(cue), at));
    running.push(window.setTimeout(finish, plan.total));
    timers.current = running;
    return () => {
      for (const timer of running) window.clearTimeout(timer);
    };
  }, [plan, sound, finish]);

  // O tema do menu se cala para os Coringas baterem; a mesa que vem depois pede a faixa dela.
  useEffect(() => {
    sound.music(null);
    return () => sound.music(undefined);
  }, [sound]);

  const skip = useCallback(() => {
    if (over.current) return;
    sound.cut();
    finish();
  }, [sound, finish]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A tecla que já vinha apertada (o Enter do Pronto) não é um pedido para pular.
      if (event.repeat || !skipsIntro(event)) return;
      event.preventDefault();
      skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

  // O foco no botão faz o leitor de tela dizer a frase, que o descreve.
  useEffect(() => skipButton.current?.focus({ preventScroll: true }), []);

  const maxPx = roomy ? 68 : 44;
  return (
    <main
      className="peleja"
      data-peleja={plan.variant}
      style={TIMES}
      onClick={(event) => {
        // O segundo clique de um duplo clique em Jogar ou Pronto cai aqui: não pula.
        if (event.detail <= 1) skip();
      }}
    >
      <svg width="0" height="0" focusable="false" aria-hidden="true" className="absolute">
        <filter id="textura-aspera">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves={2} result="ruido" />
          <feDisplacementMap in="SourceGraphic" in2="ruido" scale="2.4" />
        </filter>
      </svg>
      <h1 id={lineId} className="sr-only">
        {openingLine(sides.me, sides.opponent)}
      </h1>
      <div className="peleja-cena" aria-hidden="true">
        <div className="peleja-chao">
          <Field side={sides.opponent} name="opponent" fan={fans.opponent} maxPx={maxPx} />
          <Field side={sides.me} name="me" fan={fans.me} maxPx={maxPx} />
          <div className="peleja-trilho" />
        </div>
        {plan.variant === 'full' ? (
          <div className="peleja-choque">
            {SPARKS.map((style, i) => (
              <i key={i} style={style} />
            ))}
          </div>
        ) : null}
        <div className="peleja-faixa">
          <span>
            <b className="textura">{OPENING_BANNER}</b>
          </span>
        </div>
      </div>
      <button ref={skipButton} type="button" className="peleja-pular" aria-describedby={lineId}>
        {OPENING_SKIP}
      </button>
    </main>
  );
}
