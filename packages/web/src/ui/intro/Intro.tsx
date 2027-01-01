// A abertura do jogo (decisoes.md 2026-11-16 (5); sem a logo LUSACAN desde 2026-11-19 (6)): as cartas dos quatro naipes sobem, juntam-se, e o
// maço vira a moeda da logo. O Coringa salta dela, as quatro cartas abrem de trás, o letreiro bate, e a logo vai ao lugar dela no menu (autor,
// 2027-01-01; spec 2027-01-01-final-da-abertura-design.md). É uma camada por cima do Início, que já está montado por
// baixo (inerte): nada do menu espera a abertura para carregar.
//
// Os instantes moram no modelo (`model/intro.ts`). O CSS (`intro.css`) faz os gestos e os lê pelas variáveis que esta camada entrega.
// Daqui também saem o som nos instantes dele, o fim e o pulo. Clique, toque e "qualquer tecla" pulam (`skipsIntro`).
// Com movimento reduzido, é a versão curta: a logo parada, já no lugar dela, e um esmaecer.
//
// A logo é a do Início (`menu/Emblem.tsx`), peça a peça, cada uma no próprio `<svg>`: assim só `transform` e `opacity` de elementos HTML se
// mexem, sem redesenhar o SVG a cada quadro (e sem o `transform` de dentro dele, que o Safari trata diferente). Os degradês são os da logo do
// Início, que está transparente por baixo.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Suit as SuitName } from '@coringa/engine';
import { INTRO_SKIP_HINT, INTRO_SKIP_HINT_TOUCH } from '../../model/copy.ts';
import { INTRO, SKIP_FADE_MS, introPlan, skipsIntro, type MenuArrival } from '../../model/intro.ts';
import { CORINGA_BELLS, CORINGA_COLLAR, CORINGA_FACE_LINES, CORINGA_HAT, CORINGA_STRIPES } from '../cards/Coringa.tsx';
import { Suit, isRedSuit, suitPath } from '../cards/Suit.tsx';
import { EMBLEM_BOX, EmblemCoin, EmblemJoker, FAN, FanCard, TITLE_LINES, TitleLine } from '../menu/Emblem.tsx';
import { useSound } from '../sound-context.ts';
import './intro.css';

// O fundo das cartas dos naipes é o da carta do Coringa do deck Humano (pedido do autor, 2026-12-16), pedido aqui, antes de elas subirem.
const ART = import.meta.glob<string>('../../assets/abertura/*.webp', { eager: true, query: '?url', import: 'default' });
const cardBack = ART['../../assets/abertura/fundo-carta.webp']!;
if (typeof Image !== 'undefined') new Image().src = cardBack;

/** As quatro cartas que sobem, na ordem do leque (preto e vermelho alternados). */
const SUITS: readonly SuitName[] = ['espadas', 'copas', 'ouros', 'paus'];

const ms = (value: number): string => `${value}ms`;

/** Variáveis de CSS no `style` (o React as põe pelo CSSOM, que a CSP do site deixa passar). */
const cssVars = (values: CSSProperties & Record<`--${string}`, string | number>): CSSProperties => values;

/** Uma tela de toque não tem "qualquer tecla": o aviso muda. */
function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * O relevo dos naipes (pedido do autor, 2026-12-16), o mesmo dos carimbos: o fio de luz no alto, a face que clareia em cima e o pé mais
 * escuro. Sem a sombra dura embaixo. O CSS (`.abertura-naipe`) os usa como `fill`.
 */
const RELIEF = {
  'abertura-relevo-marfim': ['#ffffff', '#f8f7f2', '#f1f0ea', '#cdcac1'],
  'abertura-relevo-vermelho': ['#e48a82', '#d0594f', '#b8261c', '#8a1b14'],
} as const;

function ReliefDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
      <defs>
        {Object.entries(RELIEF).map(([id, [shine, light, face, foot]]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shine} />
            <stop offset="0.08" stopColor={light} />
            <stop offset="0.7" stopColor={face} />
            <stop offset="1" stopColor={foot} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

const [BOX_X, BOX_Y, BOX_W, BOX_H] = EMBLEM_BOX.split(' ').map(Number) as [number, number, number, number];
/** O meio da moeda no desenho: de trás dele saem as cartas. */
const COIN = { x: 150, y: 150 };
/** Quantas chapas fazem a espessura da moeda que gira. */
const COIN_PLATES = 9;

/** Uma peça da logo, no lugar dela: um `<svg>` do tamanho da logo inteira. */
function Piece({ className, style, children }: { className: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg viewBox={EMBLEM_BOX} className={`abertura-peca ${className}`} style={style} focusable="false">
      {children}
    </svg>
  );
}

/** Uma face da moeda que gira: o aro da logo e, no meio, o que ela leva. */
function CoinFace({ back = false, children }: { back?: boolean; children: ReactNode }) {
  return (
    <div className="abertura-moeda-face" data-verso={back ? '' : undefined}>
      <svg viewBox="56 56 188 188" focusable="false">
        <circle cx="150" cy="150" r="92" fill="url(#emblema-aro)" stroke="var(--color-tinta)" strokeWidth="3.5" />
        <circle cx="150" cy="150" r="87.5" fill="none" stroke="#7a4f0c" strokeOpacity="0.75" strokeWidth="6" strokeDasharray="1.6 5.272" />
        <circle cx="150" cy="150" r="83" fill={back ? 'url(#abertura-verso)' : 'url(#emblema-face)'} stroke="var(--color-tinta)" strokeWidth="2" />
        <circle cx="150" cy="150" r="80.5" fill="none" stroke="#c9952b" strokeWidth="1.6" />
        {children}
      </svg>
    </div>
  );
}

/** Onde cada naipe cai no verso da moeda. */
const SUIT_SPOTS: readonly (readonly [number, number])[] = [
  [0, -38],
  [38, 0],
  [0, 38],
  [-38, 0],
];

/** A moeda que gira: no verso, os quatro naipes do maço; na frente, o Coringa cunhado, de onde ele salta. */
function SpinningCoin() {
  return (
    <div className="abertura-moeda">
      {Array.from({ length: COIN_PLATES }, (_, i) => (
        <i key={i} style={cssVars({ '--z': i / (COIN_PLATES - 1) - 0.5 })} />
      ))}
      <CoinFace back>
        <radialGradient id="abertura-verso" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#54463b" />
          <stop offset="0.55" stopColor="#261d18" />
          <stop offset="1" stopColor="#0d0907" />
        </radialGradient>
        {SUITS.map((suit, i) => (
          <path
            key={suit}
            d={suitPath(suit)}
            fill="url(#emblema-ouro)"
            stroke="#120c08"
            strokeWidth="0.6"
            transform={`translate(${COIN.x + SUIT_SPOTS[i]![0]} ${COIN.y + SUIT_SPOTS[i]![1]}) scale(1.75) translate(-12 -12)`}
          />
        ))}
      </CoinFace>
      <CoinFace>
        <g transform="translate(150 151) scale(2.55) translate(-32 -31.5)" strokeLinejoin="round" strokeLinecap="round" stroke="#6b430c" strokeWidth="1.3" fill="#c8912c">
          <path d={CORINGA_HAT} />
          <path d={CORINGA_STRIPES} fill="none" />
          {CORINGA_BELLS.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.4" fill="#e6b544" />
          ))}
          <circle cx="32" cy="40" r="12" fill="#fff6dc" />
          <path d={CORINGA_FACE_LINES} fill="none" strokeWidth="1.7" />
          <path d={CORINGA_COLLAR} />
        </g>
      </CoinFace>
    </div>
  );
}

/** A logo peça a peça, na ordem de pintura da do Início. */
function Logo() {
  return (
    <div className="abertura-logo">
      <div className="abertura-baque">
        {FAN.map((card, i) => (
          <Piece
            key={card.rank}
            className="abertura-leque"
            style={cssVars({
              '--t': ms(INTRO.fanAts[i]!),
              '--r': `${card.angle}deg`,
              '--dx': `${((COIN.x - card.cx) / BOX_W) * 100}%`,
              '--dy': `${((COIN.y - card.cy) / BOX_H) * 100}%`,
              transformOrigin: `${((card.cx - BOX_X) / BOX_W) * 100}% ${((card.cy - BOX_Y) / BOX_H) * 100}%`,
            })}
          >
            <FanCard {...card} />
          </Piece>
        ))}
        <Piece className="abertura-face">
          <EmblemCoin />
        </Piece>
        <SpinningCoin />
        <Piece className="abertura-coringa">
          <EmblemJoker />
        </Piece>
        {TITLE_LINES.map((line, i) => (
          <Piece key={line.text} className="abertura-linha menu-emblema-letreiro" style={cssVars({ '--t': ms(INTRO.letteringAts[i]!) })}>
            <TitleLine {...line} />
          </Piece>
        ))}
      </div>
    </div>
  );
}

/**
 * O que só a tela sabe: o caminho da logo, do meio até a do Início (`--ate-*`), e o tamanho com que a moeda nasce, o do maço (`--moeda-de`).
 * Sem o Início por baixo, a logo fica no meio.
 */
function measure(layer: HTMLElement): void {
  const logo = layer.querySelector<HTMLElement>('.abertura-logo')!;
  const coin = layer.querySelector<HTMLElement>('.abertura-moeda')!;
  const card = layer.querySelector<HTMLElement>('.abertura-carta');
  const target = document.querySelector('.menu-emblema')?.getBoundingClientRect();
  const screen = layer.getBoundingClientRect();
  if (card !== null && coin.offsetHeight > 0) layer.style.setProperty('--moeda-de', String(card.offsetHeight / coin.offsetHeight));
  if (target === undefined || target.width === 0 || logo.offsetWidth === 0) return;
  layer.style.setProperty('--ate-x', `${target.left + target.width / 2 - screen.left - screen.width / 2}px`);
  layer.style.setProperty('--ate-y', `${target.top + target.height / 2 - screen.top - screen.height / 2}px`);
  layer.style.setProperty('--ate-s', String(target.width / logo.offsetWidth));
}

/** A viagem da logo até o menu acabou (onde não há animação, já acabou). */
async function flightOver(layer: HTMLElement): Promise<void> {
  const flights = layer.querySelector('.abertura-logo')!.getAnimations?.() ?? [];
  await Promise.allSettled(flights.map((flight) => flight.finished));
}

export interface IntroProps {
  /** Movimento reduzido (o sistema ou o menu do jogo): a versão curta. Lido uma vez, ao abrir. */
  reduced: boolean;
  /** O Início pode entrar, e como. */
  onMenu(arrival: MenuArrival): void;
  /** A abertura acabou (sozinha ou pulada): o menu fica livre. Chamado uma vez. */
  onDone(): void;
}

export function Intro({ reduced, onMenu, onDone }: IntroProps) {
  const sound = useSound();
  // A versão é a de quando a abertura abriu: trocar a preferência no meio não a recomeça.
  const [plan] = useState(() => introPlan(reduced));
  const [hint] = useState(() => (isCoarsePointer() ? INTRO_SKIP_HINT_TOUCH : INTRO_SKIP_HINT));
  const [leaving, setLeaving] = useState(false);
  const [landed, setLanded] = useState(false);
  /** `true` do pulo em diante, e desde que ela começa a esmaecer sozinha: daí em diante não há o que pular. */
  const closing = useRef(false);
  const callbacks = useRef({ onMenu, onDone });
  const layer = useRef<HTMLDivElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    callbacks.current = { onMenu, onDone };
  }, [onMenu, onDone]);

  // Mede ao abrir e se a janela muda; outra vez quando a logo vai partir, porque a conta pode ter mudado a altura do Início no meio.
  useLayoutEffect(() => {
    const update = () => measure(layer.current!);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // O relógio da abertura: as pistas de som nos instantes delas e o fim. Depois do pulo, só o esmaecer curto.
  useEffect(() => {
    const done = () => callbacks.current.onDone();
    if (leaving) {
      callbacks.current.onMenu('pronto');
      const timer = window.setTimeout(done, SKIP_FADE_MS);
      return () => window.clearTimeout(timer);
    }
    const timers = plan.cues.map(({ at, cue }) => window.setTimeout(() => sound.play(cue), at));
    timers.push(
      window.setTimeout(() => {
        closing.current = true;
        measure(layer.current!);
      }, plan.fadeAt),
    );
    if (plan.variant === 'completa') {
      timers.push(window.setTimeout(() => callbacks.current.onMenu('sobe'), INTRO.menuAt));
    } else {
      callbacks.current.onMenu('pronto');
    }
    if (plan.variant === 'curta') timers.push(window.setTimeout(done, plan.total));
    // O relógio da página anda um pouco à frente do CSS, e uma tarefa longa aumenta a diferença: a logo só troca de dono quando a viagem acaba de verdade.
    let live = true;
    const land = () => {
      if (!live) return;
      // A do menu aparece por baixo, e a da abertura se desfaz em cima dela.
      setLanded(true);
      callbacks.current.onMenu('pousou');
      timers.push(window.setTimeout(done, INTRO.total - INTRO.landAt));
    };
    if (plan.variant === 'completa') timers.push(window.setTimeout(() => void flightOver(layer.current!).then(land), INTRO.landAt));
    return () => {
      live = false;
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [leaving, plan, sound]);

  const skip = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    sound.cut();
    setLeaving(true);
  }, [sound]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!skipsIntro(event)) return;
      // A tecla é da abertura: o Espaço não rola a página, e o Enter não aciona nada.
      event.preventDefault();
      skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

  // O foco vai ao aviso: o leitor de tela o anuncia, e o Tab não passeia pelo menu coberto.
  useEffect(() => {
    skipButton.current?.focus({ preventScroll: true });
  }, []);

  const full = plan.variant === 'completa';
  const times: Record<`--${string}`, string> = full
    ? {
        '--t-tema': ms(INTRO.themeAt),
        '--d-sobe': ms(INTRO.cardRiseMs),
        '--t-junta': ms(INTRO.gatherAt),
        '--t-vira': ms(INTRO.flipAt),
        '--t-moeda': ms(INTRO.coinAt),
        '--d-moeda': ms(INTRO.revealAt - INTRO.coinAt),
        '--t-pousa': ms(INTRO.revealAt),
        '--d-golpe': ms(INTRO.letteringMs),
        '--t-encosta': ms(INTRO.letteringAts[1] + INTRO.letteringMs),
        '--t-vai': ms(INTRO.fadeAt),
        '--d-vai': ms(INTRO.landAt - INTRO.fadeAt),
      }
    : {};
  const style = cssVars({
    ...times,
    '--t-aviso': ms(plan.hintAt),
    '--t-some': ms(plan.fadeAt),
    '--d-some': ms(plan.total - (full ? INTRO.landAt : plan.fadeAt)),
    '--d-pulo': ms(SKIP_FADE_MS),
    '--fundo-carta': `url("${cardBack}")`,
  });

  return (
    <div ref={layer} data-abertura={plan.variant} data-pousou={landed ? '' : undefined} data-saindo={leaving ? 'true' : undefined} className="abertura" style={style} onClick={skip}>
      <ReliefDefs />
      <div className="abertura-escuro" />
      <div className="abertura-tema" aria-hidden="true">
        {full ? (
          <div className="abertura-palco">
            {SUITS.map((suit, index) => (
              <div key={suit} className="abertura-carta" data-naipe={suit} style={cssVars({ '--i': index, '--d': ms(INTRO.cardDelays[index]!) })}>
                <Suit suit={suit} className={isRedSuit(suit) ? 'abertura-naipe abertura-naipe-vermelho' : 'abertura-naipe'} />
              </div>
            ))}
          </div>
        ) : null}
        <Logo />
      </div>
      <button ref={skipButton} type="button" className="abertura-aviso">
        {hint}
      </button>
    </div>
  );
}
