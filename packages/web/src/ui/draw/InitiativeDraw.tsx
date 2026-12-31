// O sorteio da iniciativa (pedido do autor, 2026-12-29), por cima da mesa que acabou de nascer, antes da rodada 1: a espada do placar sobe para a
// frente da tela, a roda abre por baixo dela, com a metade de cada um no pano do campo dele, a espada gira e a ponta para em quem começa com a
// iniciativa. Depois ela desce, encolhe e crava no retrato de quem ganhou, onde mora; dali em diante quem a desenha é o `InitiativeSword`.
//
// O resultado é o do motor, que já veio na `view`: a cena não sorteia nada. Os instantes, o giro e onde a ponta para são do modelo
// (`model/initiative-draw.ts`); o CSS (`draw.css`) os lê pelas variáveis que saem daqui. A espada se move pelo WAAPI, com os quadros já prontos:
// ela não depende da thread principal. O fim é um temporizador do total, nunca o fim de uma animação.
import type { PlayerView } from '@coringa/engine';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import {
  angleAt,
  DRAW,
  DRAW_HINT,
  DRAW_REDUCED_MS,
  DRAW_SKIP,
  DRAW_TITLE,
  drawCues,
  drawSpin,
  drawVerdict,
  PIN_STEP,
  pinHits,
  restDeg,
  speedAt,
  type DrawSide,
} from '../../model/initiative-draw.ts';
import { LookZone } from '../cards/LooksProvider.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useSound } from '../sound-context.ts';
import { PortraitFace, useOwnPhoto } from '../table/FightHud.tsx';
import { measure } from '../table/InitiativeSword.tsx';
import type { TableNames } from '../table/labels.ts';
import { NameStamp } from '../versus/NameStamp.tsx';
import { BigSword, SwordShade, SWORD_BOX } from './BigSword.tsx';
import './draw.css';

const cssVars = (values: Record<`--${string}`, string | number>): CSSProperties => values as CSSProperties;

/** `verdictAt` → `--sorteio-verdict-at: 4030ms`. */
const TIMES = cssVars(
  Object.fromEntries(Object.entries(DRAW).map(([name, ms]) => [`--sorteio-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, `${ms}ms`])),
);

/** Um quadro a cada tanto: o giro sai de uma conta, e o navegador só liga os pontos. */
const STEP_MS = 1000 / 120;
/** Quanto cada fantasma fica atrás da espada, no giro. */
const GHOSTS = [14, 28] as const;

export interface InitiativeDrawProps {
  view: PlayerView;
  names: TableNames;
  /** De onde saem o sentido e a sobra do giro: o mesmo texto nos dois lados da mesa. */
  seed: string;
  /** Movimento reduzido: o quadro parado, com a ponta no resultado. Lido uma vez, ao abrir. */
  reduced: boolean;
  /** A espada cravou, ou a cena foi pulada. Chamado uma vez. */
  onDone(): void;
}

/** O retrato de cada lado, igual ao do placar. */
function Face({ side, view, won }: { side: DrawSide; view: PlayerView; won: boolean }) {
  const own = useOwnPhoto(side === 'voce');
  const player = side === 'voce' ? view.self : view.opponent;
  return (
    <LookZone owner={player.id}>
      <div className="sorteio-rosto" data-lado={side} data-ganhou={won ? '' : undefined} data-nivel={own?.level}>
        {own === null ? (
          <PortraitFace />
        ) : own.level === undefined ? (
          <span className="placar-foto">
            <AccountPhoto account={own.account} />
          </span>
        ) : (
          <LevelFrame level={own.level} size="large" frame={own.frame}>
            <AccountPhoto account={own.account} />
          </LevelFrame>
        )}
      </div>
    </LookZone>
  );
}

const PINS = Array.from({ length: 360 / PIN_STEP }, (_, i) => (i + 0.5) * PIN_STEP);
const polar = (deg: number, r: number): [number, number] => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];

/** A borda da roda: a madeira do trilho da mesa, com os filetes de ouro e uma tacha a cada 15 graus. */
function Rim({ pins }: { pins: RefObject<SVGGElement | null> }) {
  return (
    <svg viewBox="-120 -120 240 240" className="sorteio-borda">
      <defs>
        <linearGradient id="sorteio-madeira" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a4d2c" />
          <stop offset="0.5" stopColor="#4e2f1c" />
          <stop offset="1" stopColor="#2f1c11" />
        </linearGradient>
        <linearGradient id="sorteio-ouro" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a6" />
          <stop offset="0.45" stopColor="#f5c238" />
          <stop offset="1" stopColor="#a8741c" />
        </linearGradient>
        <radialGradient id="sorteio-tacha" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff3c9" />
          <stop offset="0.45" stopColor="#f5c238" />
          <stop offset="1" stopColor="#8a5a14" />
        </radialGradient>
      </defs>
      <circle r="107" fill="none" stroke="var(--color-tinta)" strokeWidth="25" />
      <circle r="107" fill="none" stroke="url(#sorteio-madeira)" strokeWidth="20" />
      {/* As juntas da madeira, entre as tachas. */}
      {[45, 135, 225, 315].map((deg) => {
        const [x1, y1] = polar(deg, 98);
        const [x2, y2] = polar(deg, 116);
        return <path key={deg} d={`M${x1} ${y1}L${x2} ${y2}`} stroke="var(--color-tinta)" strokeWidth="1.2" opacity="0.65" />;
      })}
      <circle r="116.4" fill="none" stroke="url(#sorteio-ouro)" strokeWidth="2.4" />
      <circle r="97.4" fill="none" stroke="url(#sorteio-ouro)" strokeWidth="2.4" />
      {PINS.map((deg) => {
        const [x, y] = polar(deg, 107);
        return (
          <g key={deg} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
            <circle r="3.9" fill="var(--color-tinta)" />
            <circle r="2.8" fill="url(#sorteio-tacha)" />
          </g>
        );
      })}
      {/* A luz de cada tacha: acende quando a ponta passa por ela, e as da metade que ganhou ficam acesas. */}
      <g ref={pins}>
        {PINS.map((deg) => {
          const [x, y] = polar(deg, 107);
          return (
            <g key={deg} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} opacity="0">
              <circle r="7.5" fill="var(--color-ouro)" opacity="0.35" />
              <circle r="4.4" fill="#ffe9a6" />
              <circle r="2.4" fill="#fffdf3" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** As faíscas da ponta quando a espada para, e as do pouso. */
const SPARKS = Array.from({ length: 12 }, (_, i) => cssVars({ '--volta': `${-66 + i * 12}deg`, '--passo': (i * 5) % 4 }));

function Paper({ title, reason, className }: { title: string; reason: string; className: string }) {
  return (
    <div className={`sorteio-fita ${className}`}>
      <div className="sorteio-fita-borda">
        <div className="sorteio-fita-papel">
          <p>{title}</p>
          <small>{reason}</small>
        </div>
      </div>
    </div>
  );
}

/** Toca `keyframes` em `node`, ou nada onde o navegador não anima (o jsdom dos testes). */
function play(node: Element | null, keyframes: Keyframe[], timing: KeyframeAnimationOptions): Animation | null {
  return node?.animate?.(keyframes, { fill: 'both', ...timing }) ?? null;
}

export function InitiativeDraw({ view, names, seed, reduced, onDone }: InitiativeDrawProps) {
  const sound = useSound();
  // A cena é a de quando abriu.
  const [still] = useState(reduced);
  const [winner] = useState<DrawSide>(() => (view.initiative === view.me ? 'voce' : 'oponente'));
  const [spin] = useState(() => drawSpin(winner, seed));
  const verdict = drawVerdict(winner, names.opponent);

  const centre = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const blade = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const sweep = useRef<HTMLDivElement>(null);
  const ghosts = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<SVGGElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);

  /** O primeiro quadro das animações. */
  const started = useRef<Promise<unknown> | null>(null);
  const over = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  const finish = useCallback(() => {
    if (over.current) return;
    over.current = true;
    onDoneRef.current();
  }, []);

  useLayoutEffect(() => {
    if (still) return;
    const running: (Animation | null)[] = [];
    const spinOf = (from: number, to: number): Keyframe[] => {
      const frames: Keyframe[] = [];
      for (let ms = from; ms < to; ms += STEP_MS) frames.push({ rotate: `${angleAt(spin, ms).toFixed(2)}deg`, offset: (ms - from) / (to - from) });
      frames.push({ rotate: `${spin.end.toFixed(2)}deg`, offset: 1 });
      return frames;
    };
    const from = DRAW.spinAt;
    const to = DRAW.stopAt + DRAW.settleMs;
    const frames = spinOf(from, to);
    const timing = { delay: from, duration: to - from };
    for (const node of [blade.current, shade.current, sweep.current]) running.push(play(node, frames, timing));
    // O rastro aparece com a velocidade.
    const glow = (peak: number): Keyframe[] => Array.from({ length: 41 }, (_, i) => ({ opacity: (peak * speedAt(from + ((to - from) * i) / 40) ** 0.7).toFixed(3), offset: i / 40 }));
    running.push(play(sweep.current, glow(1), timing));
    ghosts.current.forEach((node, i) => {
      const late = { delay: from + GHOSTS[i]!, duration: to - from };
      running.push(play(node, frames, late), play(node, glow(0.34 - i * 0.12), late));
    });
    // No resultado, as tachas da metade que ganhou acendem a partir da ponta, e ficam.
    PINS.forEach((deg, pin) => {
      const mine = deg > 90 && deg < 270;
      if (mine !== (winner === 'voce')) return;
      const away = Math.abs(((deg - spin.end) % 360 + 540) % 360 - 180);
      running.push(play(pins.current?.children[pin] ?? null, [{ opacity: 0 }, { opacity: 1 }], { delay: DRAW.verdictAt + away * 1.6, duration: 160, fill: 'forwards' }));
    });
    // As tachas acendem quando a ponta passa. No giro rápido são tantas que só o rastro se lê: valem as da freada.
    const lights = pins.current?.children;
    for (const { at, pin } of pinHits(spin)) {
      if (speedAt(at) > 0.3 || !lights) continue;
      running.push(play(lights[pin]!, [{ opacity: 1 }, { opacity: 0 }], { delay: at, duration: 380, easing: 'ease-out', fill: 'none' }));
    }

    // A espada sai do placar e, no fim, desce ao retrato: os dois lugares se medem na tela.
    const hud = document.querySelector<HTMLElement>('[data-placar]');
    const at = centre.current?.getBoundingClientRect();
    const unit = (blade.current?.offsetHeight ?? 0) / SWORD_BOX.h;
    if (hud && at && unit > 0) {
      const box = hud.getBoundingClientRect();
      const seat = measure(hud)[winner];
      // A altura da espada no placar é do CSS (`.espada`), por ponto de quebra.
      const probe = document.createElement('div');
      probe.className = 'espada';
      hud.append(probe);
      const small = probe.offsetHeight / SWORD_BOX.h;
      probe.remove();
      const scale = small / unit;
      /** Onde fica o eixo da espada quando o centro dela está em (x, y), girada de `deg`. */
      const pivot = (x: number, y: number, deg: number) => {
        const arm = (SWORD_BOX.pivot - SWORD_BOX.h / 2) * small;
        const rad = (deg * Math.PI) / 180;
        return { x: x - Math.sin(rad) * arm - at.left, y: y + Math.cos(rad) * arm - at.top };
      };
      const rest = restDeg(spin);
      const rise: Keyframe[] = [
        { rotate: '0deg', offset: 0 },
        { rotate: '0deg', offset: 0.1, easing: 'cubic-bezier(0.45, 0, 0.45, 1)' },
        { rotate: `${rest}deg`, offset: 0.86 },
        { rotate: `${rest}deg`, offset: 1 },
      ];
      for (const node of [blade.current, shade.current]) running.push(play(node, rise, { duration: DRAW.riseMs, fill: 'none', composite: 'replace' }));
      const plate = hud.querySelector('[data-placa]')?.getBoundingClientRect() ?? box;
      const start = pivot(plate.left + plate.width / 2, plate.top + plate.height / 2, 0);
      const move = (x: number, y: number, k: number) => ({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})` });
      running.push(
        play(
          mover.current,
          [
            { ...move(start.x, start.y, scale), opacity: 0, offset: 0, easing: 'ease-out' },
            { ...move(start.x, start.y - 6, scale * 1.15), opacity: 1, offset: 0.1, easing: 'cubic-bezier(0.4, 0.05, 0.45, 1)' },
            { ...move(0, 0, 1.16), opacity: 1, offset: 0.74, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
            { ...move(0, 0, 1), opacity: 1, offset: 1 },
          ],
          { duration: DRAW.riseMs, fill: 'backwards' },
        ),
      );
      const end = pivot(box.left + seat.x, box.top + seat.y, seat.angle);
      // Pelo caminho mais curto, mais uma volta no sentido do giro.
      const near = spin.end + ((((seat.angle - spin.end) * spin.turn) % 360) + 360) % 360 * spin.turn;
      const landing = Math.abs(near - spin.end) < 200 ? near + 360 * spin.turn : near;
      const flight = { delay: DRAW.leaveAt, duration: DRAW.flightMs, fill: 'forwards' as const };
      running.push(
        play(
          mover.current,
          [
            { ...move(0, 0, 1), offset: 0, easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
            { ...move(end.x * -0.03, 14, 1.1), offset: 0.18, easing: 'cubic-bezier(0.4, 0.05, 0.6, 0.92)' },
            { ...move(end.x * 0.93, end.y + 26 * scale * unit, scale * 1.55), offset: 0.88, easing: 'cubic-bezier(0.5, 0, 0.8, 0.8)' },
            { ...move(end.x, end.y, scale), offset: 1 },
          ],
          flight,
        ),
      );
      const turn: Keyframe[] = [
        { rotate: `${spin.end}deg`, offset: 0, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { rotate: `${spin.end - spin.turn * 14}deg`, offset: 0.18, easing: 'cubic-bezier(0.4, 0, 0.55, 1)' },
        { rotate: `${landing}deg`, offset: 0.88 },
        { rotate: `${landing}deg`, offset: 1 },
      ];
      running.push(play(blade.current, turn, flight), play(shade.current, turn, flight));
    }
    started.current = running.find((animation) => animation !== null)?.ready ?? null;
    return () => running.forEach((animation) => animation?.cancel());
  }, [still, spin, winner]);

  useEffect(() => {
    skipButton.current?.focus({ preventScroll: true });
    let live = true;
    const timers: number[] = [];
    const run = () => {
      if (!live) return;
      if (!still) for (const { at, cue } of drawCues(winner, spin)) timers.push(window.setTimeout(() => sound.play(cue), at));
      timers.push(window.setTimeout(finish, still ? DRAW_REDUCED_MS : DRAW.total));
    };
    // A mesa nasce no mesmo quadro, e num celular lento ele demora: o som e o fim contam de quando as animações começam de verdade.
    if (started.current === null) run();
    else started.current.then(run, run);
    return () => {
      live = false;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [still, winner, spin, sound, finish]);

  const name = (side: DrawSide): ReactNode => (
    <div className="sorteio-placa" data-lado={side} data-ganhou={side === winner ? '' : undefined}>
      <NameStamp nickname={side === 'voce' ? 'Você' : names.opponent} side={side === 'voce' ? 'me' : 'opponent'} maxPx={40} />
    </div>
  );

  return (
    <div
      data-sorteio={still ? 'still' : 'full'}
      data-vencedor={winner}
      className="sorteio"
      style={{ ...TIMES, ...cssVars({ '--fim': `${spin.end.toFixed(2)}deg`, '--sentido': spin.turn }) }}
      // O segundo clique de um duplo clique em Pular a abertura cai aqui: não pula esta.
      onClick={(event) => {
        if (event.detail <= 1) finish();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') finish();
      }}
    >
      <p role="status" className="sr-only">
        Sorteio da iniciativa. {verdict.title} {verdict.reason}.
      </p>
      <div aria-hidden="true" className="sorteio-cena">
        <div className="sorteio-veu" />
        <div className="sorteio-fitas">
          {still ? null : <Paper title={DRAW_TITLE} reason={DRAW_HINT} className="sorteio-fita--pergunta" />}
          <Paper title={verdict.title} reason={verdict.reason} className="sorteio-fita--resultado" />
        </div>
        <div className="sorteio-centro" ref={centre}>
          <div className="sorteio-roda">
            <div className="sorteio-panos">
              {(['oponente', 'voce'] as const).map((side) => (
                <div key={side} className={`sorteio-metade ${side === 'voce' ? 'feltro-voce' : 'feltro-oponente'}`} data-lado={side} data-ganhou={side === winner ? '' : undefined}>
                  <div className="sorteio-gomos" />
                  <div className="sorteio-luz" />
                  <div className="sorteio-sombra" />
                </div>
              ))}
              <div className="sorteio-pesponto" />
              <div className="sorteio-linha" />
            </div>
            <Rim pins={pins} />
            <div className="sorteio-veio" />
            <Face side="oponente" view={view} won={winner === 'oponente'} />
            <Face side="voce" view={view} won={winner === 'voce'} />
            <div className="sorteio-cubo" />
            {name('oponente')}
            {name('voce')}
          </div>
          <div ref={sweep} className="sorteio-rastro">
            <i />
          </div>
          <div ref={mover} className="sorteio-espada">
            <div ref={shade} className="sorteio-lamina sorteio-lamina--sombra">
              <SwordShade />
            </div>
            {still
              ? null
              : GHOSTS.map((_, i) => (
                  <div
                    key={i}
                    ref={(node) => {
                      ghosts.current[i] = node;
                    }}
                    className="sorteio-lamina sorteio-lamina--fantasma"
                  >
                    <BigSword />
                  </div>
                ))}
            <div ref={blade} data-espada-sorteio="" className="sorteio-lamina">
              <BigSword shine={!still} />
              {still ? null : (
                <div className="sorteio-faiscas">
                  {SPARKS.map((style, i) => (
                    <i key={i} style={style} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <button ref={skipButton} type="button" className="sorteio-pular">
        {DRAW_SKIP}
      </button>
    </div>
  );
}
