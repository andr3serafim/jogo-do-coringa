// As marcas do golpe no campo (spec 2026-12-14-impacto-no-combate §2, §3, §4; spec 2026-12-23-cinco-melhorias §2): no contato da carta que cruza
// a mesa, o fio e o rasgo da espada no campo de quem apanhou, a piscada clara do oponente (só com a licença da trava) e o escudo-fantasma no
// campo de quem defendeu. Só ao vivo e sem movimento reduzido (`blow.layers`); numa batida curta, as peças encolhem (`fitPiece`), menos o escudo-fantasma, que dura além dela. Só transform e opacidade, pelo navegador (Web Animations), uma vez por
// golpe: a forma mora no CSS; os instantes, em `model/blow-motion.ts`. Arte original (o escudo é desenho nosso).
import { useEffect, useRef, useState } from 'react';
import type { PlayerId } from '@coringa/engine';
import { BLOW_MS, FLASH_PEAK, fitPiece, GHOST_PEAK, STRIKE_MS } from '../../model/blow-motion.ts';
import { useAnim } from './context.ts';

/** Quanto o escudo-fantasma fica montado: o contato, o começo e a duração dele, além da batida (autor, 2026-12-21). */
const GHOST_END_MS = STRIKE_MS.contact + BLOW_MS.ghost.startMs + BLOW_MS.ghost.durationMs;

export function BlowMarks({ player }: { player: PlayerId }) {
  const { blow, shining, beatMs, reduced } = useAnim();
  const contactMs = blow?.contactMs ?? 0;
  const mine = blow !== null && blow.layers && blow.defender === player;
  const cut = mine && blow.sword && (blow.kind === 'hit' || blow.kind === 'hurt');
  const ghost = useLingeringGhost(mine && (blow.kind === 'guarded' || blow.kind === 'blocked') ? blow.id : null, reduced);
  const flash = shining !== null && shining.light === 'flash' && shining.defender === player;
  if (!cut && ghost === null && !flash) return null;
  return (
    <div aria-hidden="true" data-marcas-golpe className="marcas-golpe">
      {cut ? <Cut key={`corte-${blow.id}`} beatMs={beatMs} contactMs={contactMs} /> : null}
      {ghost !== null ? <Ghost key={`escudo-${ghost}`} contactMs={contactMs} /> : null}
      {flash ? <Flash key={`clarao-${shining.serial}`} onAt={shining.onAt} /> : null}
    </div>
  );
}

/**
 * O escudo-fantasma do golpe defendido segue montado até terminar (`GHOST_END_MS`), mesmo depois de a batida acabar ou ser pulada: ele dura
 * mais que a batida sem atrasar o jogo. Um golpe defendido novo troca o de antes (outra `key`); com movimento reduzido, nada.
 */
function useLingeringGhost(id: number | null, reduced: boolean): number | null {
  // `expired`: o último escudo que já terminou; o mesmo golpe, se ainda estiver no ar, não o monta de novo.
  const [ghost, setGhost] = useState<{ shown: number | null; expired: number | null }>({ shown: null, expired: null });
  if (id !== null && id !== ghost.shown && id !== ghost.expired) setGhost({ shown: id, expired: ghost.expired });
  useEffect(() => {
    const shown = ghost.shown;
    if (shown === null) return;
    const timer = setTimeout(() => setGhost((current) => (current.shown === shown ? { shown: null, expired: shown } : current)), GHOST_END_MS);
    return () => clearTimeout(timer);
  }, [ghost.shown]);
  return reduced ? null : ghost.shown;
}

type Timing = { startMs: number; durationMs: number };

/** Anima o elemento uma vez, ao montar (cada golpe monta de novo pela `key`). O instante pode vir de uma função, lida na montagem. */
function useOnce<T extends Element>(frames: Keyframe[], timing: Timing | (() => Timing), easing: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const { startMs, durationMs } = typeof timing === 'function' ? timing() : timing;
    const animation = ref.current?.animate?.(frames, { duration: durationMs, delay: startMs, easing, fill: 'both' });
    return () => animation?.cancel();
    // Uma vez por montagem: o golpe seguinte é outra `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

/** O fio (corre da esquerda à direita) e o rasgo que se abre ao longo dele, no recorte do campo, a 21°. */
function Cut({ beatMs, contactMs }: { beatMs: number; contactMs: number }) {
  const edge = useOnce<HTMLSpanElement>(
    [
      { opacity: 1, transform: 'scaleX(0)', offset: 0 },
      { opacity: 1, transform: 'scaleX(1)', offset: 0.7 },
      { opacity: 0, transform: 'scaleX(1)', offset: 1 },
    ],
    fitPiece('edge', beatMs, contactMs),
    'cubic-bezier(.2,.8,.2,1)',
  );
  const tear = useOnce<HTMLSpanElement>(
    [
      { opacity: 0, transform: 'scaleY(0.1)', offset: 0 },
      { opacity: 1, transform: 'scaleY(1.15)', offset: 0.2 },
      { opacity: 0.9, transform: 'scaleY(0.8)', offset: 0.55 },
      { opacity: 0, transform: 'scaleY(0.1)', offset: 1 },
    ],
    fitPiece('tear', beatMs, contactMs),
    'ease-out',
  );
  return (
    <span className="marcas-golpe-recorte">
      <span className="marcas-golpe-giro">
        <span ref={tear} data-rasgo className="marca-rasgo" />
        <span ref={edge} data-corte className="marca-corte" />
      </span>
    </span>
  );
}

/** A piscada clara do campo dele: uma só, curta, no máximo 38% (a trava de flash concedeu o par). */
function Flash({ onAt }: { onAt: number }) {
  // A partir do instante que a trava gravou (`onAt`), e não da montagem.
  const ref = useOnce<HTMLSpanElement>(
    [
      { opacity: 0, offset: 0 },
      { opacity: FLASH_PEAK, offset: 0.3 },
      { opacity: 0, offset: 1 },
    ],
    () => ({ startMs: onAt - performance.now(), durationMs: BLOW_MS.flash.durationMs }),
    'linear',
  );
  return <span ref={ref} data-piscada className="marca-piscada" />;
}

/** O escudo-fantasma de quem defendeu: surge devagar, sobe um pouco e se desfaz, no meio do campo. Nada pulsa. */
function Ghost({ contactMs }: { contactMs: number }) {
  const ref = useOnce<HTMLSpanElement>(
    [
      { opacity: 0, transform: 'translateY(6px) scale(0.94)', offset: 0 },
      { opacity: GHOST_PEAK, transform: 'translateY(0) scale(1)', offset: 0.3 },
      { opacity: GHOST_PEAK * 0.9, transform: 'translateY(-3px) scale(1.01)', offset: 0.7 },
      { opacity: 0, transform: 'translateY(-8px) scale(1.02)', offset: 1 },
    ],
    { startMs: contactMs + BLOW_MS.ghost.startMs, durationMs: BLOW_MS.ghost.durationMs },
    'ease-out',
  );
  return (
    <span ref={ref} data-fantasma className="marca-fantasma">
      <svg viewBox="0 0 96 106" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id="fantasma-fumaca" cx="50%" cy="42%" r="62%">
            <stop offset="0" stopColor="#0a1219" stopOpacity="0.72" />
            <stop offset="0.65" stopColor="#0d1a24" stopOpacity="0.5" />
            <stop offset="1" stopColor="#0d1a24" stopOpacity="0.18" />
          </radialGradient>
        </defs>
        <path d="M48 4 L88 18 Q90 66 48 102 Q6 66 8 18 Z" fill="url(#fantasma-fumaca)" stroke="var(--color-espectral)" strokeOpacity="0.55" strokeWidth="2" />
        <path d="M48 16 L77 26 Q77 62 48 90 Q19 62 19 26 Z" fill="none" stroke="var(--color-espectral)" strokeOpacity="0.22" strokeWidth="1.5" />
        <path d="M48 16 L48 90" stroke="var(--color-espectral)" strokeOpacity="0.18" strokeWidth="1.5" />
      </svg>
    </span>
  );
}
