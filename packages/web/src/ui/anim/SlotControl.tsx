// O controle do Slot da Sorte na mesa (spec `2026-12-16-slot-da-sorte-design.md`, "Web"): o botão GIRAR do dono e, para o oponente, quem vai
// girar. Mora fora da sobreposição das cenas (que é `aria-hidden`) e no JavaScript inicial: o botão funciona mesmo sem o chunk das cenas,
// que desenha a roleta. Depois do giro, uma superfície transparente cobre a mesa: o toque nela é o pular do giro (a trava, depois a
// entrega), e não chega à barra de jogadas nem à mão.
//
// "GIRAR" e "{nome} vai girar…" ficam à vista: é exceção pedida pela spec à regra do texto na mesa, como os títulos das cenas. O botão e a
// superfície levam `data-sem-pulo`: o palco não engole o clique deles nem pula as batidas por eles.
//
// O temporizador do GIRAR (prévia do autor, 2026-12-21): um anel em volta do botão esvazia até o giro automático, e os segundos que faltam
// ficam num número curto, sem frase. O prazo é o do player (`slot.auto`, o timer que gira sozinho), nunca um relógio próprio. O anel só
// esvazia (nada pisca); com movimento reduzido, desce em degraus de 1 s, sem animação. O nome do botão diz o tempo, sem `aria-live`.
// O anel anda pelo navegador (Web Animations), uma animação só, acertada uma vez no prazo: as viradas dos segundos mexem só no número.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { SLOT_WAIT_MS } from '@coringa/protocol';
import { SLOT_HAPTICS, SLOT_SCENE } from '../../model/slot-motion.ts';
import { vibrate } from '../haptics.ts';

export interface SlotControlProps {
  /**
   * A fase do Slot no player: o GIRAR aparece na espera (`wait`); depois do giro, a superfície do pular. `auto`: o prazo do giro
   * automático, no relógio de `performance.now()` (`at`), e a espera inteira (`totalMs`).
   */
  slot: { stage: 'intro' | 'wait' | 'spin'; auto: { at: number; totalMs: number } | null };
  /** O Slot é de quem vê esta mesa. */
  mine: boolean;
  /** O nome de quem gira, para o oponente; `null` no replay (sem texto de espera). */
  ownerName: string | null;
  /** O GIRAR é deste aparelho: o Slot é seu e a mesa avisa o servidor (no replay, não). */
  spinnable: boolean;
  reduced: boolean;
  onSpin: () => void;
  onSkip: () => void;
}

export function SlotControl({ slot, mine, ownerName, spinnable, reduced, onSpin, onSkip }: SlotControlProps) {
  const button = useRef<HTMLButtonElement>(null);
  const waiting = slot.stage === 'wait';
  // O foco vai ao GIRAR quando ele aparece: Enter e Espaço giram na hora.
  useEffect(() => {
    if (waiting && spinnable) button.current?.focus();
  }, [waiting, spinnable]);
  const auto = waiting && spinnable ? slot.auto : null;
  const left = useCountdown(auto);
  const ring = useDrainingRing(reduced ? null : auto);
  const totalSeconds = auto === null ? 1 : Math.max(1, Math.ceil(auto.totalMs / 1000));
  return (
    <section aria-label="Giro do Slot da Sorte" data-slot-controle className="pointer-events-none absolute inset-0 z-[60]">
      {waiting && spinnable ? (
        <div className="absolute inset-x-0 bottom-[14%] flex justify-center">
          <span className="relative inline-flex">
          {auto !== null && left !== null ? (
            <svg aria-hidden="true" data-girar-relogio className="pointer-events-none absolute -inset-[7px] size-[calc(100%+14px)] overflow-visible">
              <rect x="2" y="2" rx="6" pathLength={100} className="girar-anel-trilho" style={RING_BOX} />
              <rect
                ref={ring}
                data-girar-anel
                x="2"
                y="2"
                rx="6"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={reduced ? String(Math.round((100 * (totalSeconds - left)) / totalSeconds)) : '0'}
                className="girar-anel"
                style={RING_BOX}
              />
            </svg>
          ) : null}
          <button
            ref={button}
            type="button"
            data-sem-pulo
            data-girar
            data-pulsa={reduced ? undefined : ''}
            aria-label={left === null ? 'Girar o Slot da Sorte' : `Girar o Slot da Sorte, gira sozinho em ${left} s`}
            onClick={() => {
              // O pulso curto da alavanca, só para quem clicou (o giro automático e o do oponente não vibram por aqui).
              vibrate(SLOT_HAPTICS.lever);
              onSpin();
            }}
            style={reduced ? undefined : ({ '--girar-pulso': `${SLOT_SCENE.pulseMs}ms`, '--girar-pulsos': Math.ceil(SLOT_WAIT_MS / SLOT_SCENE.pulseMs) } as CSSProperties)}
            className="pointer-events-auto border-[3px] border-tinta bg-ouro px-8 py-3 font-madeira text-3xl uppercase leading-none text-tinta shadow-[4px_4px_0_var(--color-tinta)] pc:text-4xl"
          >
            GIRAR
          </button>
          {auto !== null && left !== null ? (
            <span
              aria-hidden="true"
              data-girar-segundos
              className="pointer-events-none absolute -right-4 -top-4 grid size-9 place-items-center rounded-full border-[3px] border-tinta bg-papel font-texto text-lg font-extrabold leading-none text-tinta tabular-nums pc:size-10 pc:text-xl"
            >
              {left}
            </span>
          ) : null}
          </span>
        </div>
      ) : null}
      {waiting && !mine && ownerName !== null ? (
        <div className="absolute inset-x-0 bottom-[14%] flex justify-center">
          <p role="status" data-slot-espera className="border-[3px] border-papel bg-tinta px-5 py-2 text-lg font-bold text-papel pc:text-xl">
            {ownerName} vai girar…
          </p>
        </div>
      ) : null}
      {slot.stage === 'spin' ? (
        // O teclado pula pelo Esc (o palco o trata); a superfície é só do toque.
        <div aria-hidden="true" data-sem-pulo data-slot-toque onClick={onSkip} className="pointer-events-auto absolute inset-0" />
      ) : null}
    </section>
  );
}

/** O retângulo do anel, 2 px para dentro da caixa do relógio (a geometria do SVG 2 pelo CSS, que aceita `calc`). */
const RING_BOX: CSSProperties = { width: 'calc(100% - 4px)', height: 'calc(100% - 4px)' };

/**
 * O temporizador até `auto.at`: os segundos que faltam (arredondados para cima, no mínimo 1), trocados na virada de cada segundo. O prazo
 * novo começa cheio: o player o arma no instante em que a espera começa; a primeira virada confere o relógio e corrige o que tiver montado
 * atrasado. Sem prazo, nada.
 */
function useCountdown(auto: { at: number; totalMs: number } | null): number | null {
  const at = auto?.at ?? null;
  const totalMs = auto?.totalMs ?? 0;
  const fresh = { at, left: at === null ? null : Math.max(1, Math.ceil(totalMs / 1000)) };
  const [count, setCount] = useState(fresh);
  if (count.at !== at) setCount(fresh);
  const shown = count.at === at ? count : fresh;
  useEffect(() => {
    if (at === null) return;
    // Cada virada agenda a seguinte, para quando faltarem `left − 1` segundos inteiros (já, se o número na tela estiver atrasado).
    let id = 0;
    const next = (left: number) => {
      id = window.setTimeout(
        () => {
          const now = Math.max(1, Math.ceil((at - performance.now()) / 1000));
          setCount({ at, left: now });
          if (now > 1) next(now);
        },
        Math.max(0, at - (left - 1) * 1000 - performance.now()),
      );
    };
    next(Math.max(1, Math.ceil(totalMs / 1000)));
    return () => window.clearTimeout(id);
  }, [at, totalMs]);
  return shown.left;
}

/**
 * O anel que esvazia até `auto.at`: uma animação do navegador, criada uma vez por prazo, com a duração da espera e o `currentTime` no
 * quanto dela já passou (o anel montado no meio da espera começa do ponto certo). Nada a mexe depois: mudar o atraso de uma animação CSS em
 * curso a adiantava (o anel acabava em ~3 s). Sem prazo ou com movimento reduzido (`null`), nada; sem `animate` (jsdom), nada.
 */
function useDrainingRing(auto: { at: number; totalMs: number } | null) {
  const ring = useRef<SVGRectElement>(null);
  const at = auto?.at ?? null;
  const totalMs = auto?.totalMs ?? 0;
  useLayoutEffect(() => {
    const el = ring.current;
    if (at === null || !el || typeof el.animate !== 'function') return;
    const animation = el.animate([{ strokeDashoffset: '0' }, { strokeDashoffset: '100' }], { duration: totalMs, easing: 'linear', fill: 'forwards' });
    animation.currentTime = Math.min(totalMs, Math.max(0, totalMs - (at - performance.now())));
    return () => animation.cancel();
  }, [at, totalMs]);
  return ring;
}
