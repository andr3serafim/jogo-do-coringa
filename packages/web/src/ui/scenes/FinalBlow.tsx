// O golpe final (bloco B dos pontos do playtest, ponto 15), refeito na direção A do canvas de 2026-12-08: é o golpe comum, com um
// congelamento no contato. Antes era uma cena rara (tarjas, corte de ouro, inversão, carimbo), e parecia golpe especial.
// 1. a fileira de Ataque de quem bate investe, como em todo golpe (o CSS da `.fileira-golpe`; a batida a acende desde o começo);
// 2. no pico (`contactAt`), a cena congela a investida, carta a carta no pico dela, e o número do golpe aparece grande e parado sob o retrato
//    atingido;
// 3. no impacto (`hitAt`) tudo solta: a investida volta e o número assenta e sobe. O tremor, os respingos de tinta, a Defesa que apara, a vida
//    que zera e o retrato que racha são do palco e do placar (o `hit` da batida), os mesmos do golpe comum.
//
// Sem tarjas, corte, inversão, faíscas nem carimbo: isso fica com as cenas raras. Com movimento reduzido a fileira só realça (nada a congelar)
// e o número só aparece e some, no impacto.
import { useEffect, useRef, useState } from 'react';
import { rowKey } from '../../model/effects.ts';
import { SCENE_MOMENTS } from '../../model/scene-moments.ts';
import { revealRow, type ScenePoint } from '../anim/scene-box.ts';
import type { SceneProps } from '../anim/scenes-loader.ts';
import { useMeasuredBox } from './measured-box.ts';

const T = SCENE_MOMENTS.FINAL_BLOW;
/** A investida da fileira (`@keyframes fileira-investe`, 260 ms): o pico dela, onde o congelamento a segura. */
const LUNGE_NAME = 'fileira-investe';
const LUNGE_PEAK_MS = 94;
/** O número entra no contato e vive até o fim da cena; a fração em que o congelamento solta. */
const NUMBER_MS = T.endAt - T.contactAt;
const RELEASE = (T.hitAt - T.contactAt) / NUMBER_MS;

export function FinalBlow(props: SceneProps) {
  const { event } = props.beat;
  const attacker = props.blow?.attacker ?? (event.type === 'DamageDealt' ? event.attacker : props.me);
  // No celular os campos rolam por dentro: a fileira de quem bate à vista antes da medida.
  const { anchor, measured } = useMeasuredBox(props.box, (palco) => revealRow(palco, attacker, 'ATK'));
  return (
    <div ref={anchor} data-golpe-final="" className="absolute inset-0">
      {measured ? <Blow {...props} box={measured} /> : null}
    </div>
  );
}

function Blow({ beat, me, reduced, box, blow = null }: SceneProps) {
  const { event } = beat;
  const attacker = blow?.attacker ?? (event.type === 'DamageDealt' ? event.attacker : me);
  const target = blow?.target ?? (attacker === me ? 'oponente' : 'voce');
  const damage = event.type === 'DamageDealt' ? event.damage : 0;
  const root = useRef<HTMLDivElement>(null);
  const [contact, setContact] = useState(false);
  const [frozen, setFrozen] = useState(false);

  // O congelamento: no contato, cada carta que investe para no pico dela; no impacto, segue. Se a cena sai antes (o pulo), a investida que
  // ainda está parada segue também (a que o palco já cancelou fica como está).
  useEffect(() => {
    const row = root.current?.closest('[data-palco]')?.querySelector(`[data-fileira="${rowKey(attacker, 'ATK')}"]`);
    let held: Animation[] = [];
    const release = () => {
      held.forEach((motion) => motion.playState === 'paused' && motion.play());
      held = [];
      setFrozen(false);
    };
    const ids = [
      window.setTimeout(() => {
        setContact(true);
        if (reduced || !row) return;
        held = [...row.querySelectorAll('li')].flatMap((li) => li.getAnimations?.() ?? []).filter(isLunge);
        for (const motion of held) {
          motion.pause();
          motion.currentTime = Number(motion.effect?.getTiming().delay ?? 0) + LUNGE_PEAK_MS;
        }
        setFrozen(held.length > 0);
      }, T.contactAt),
      window.setTimeout(release, T.hitAt),
    ];
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const to = box.portrait[target];
  return (
    <div ref={root} data-congelado={frozen ? '' : undefined} data-alvo={target} className="absolute inset-0">
      {contact && damage > 0 ? <FrozenNumber amount={damage} at={to} below={box.hudBottom} left={to.x < box.band.x + box.band.w / 2} reduced={reduced} /> : null}
    </div>
  );
}

const isLunge = (motion: Animation): boolean => 'animationName' in motion && (motion as CSSAnimation).animationName === LUNGE_NAME;

/**
 * O número do golpe, do tamanho do golpe comum (`DamageNumber`), sob o retrato atingido: entra grande e girado no contato, fica parado
 * enquanto a mesa congela, assenta no impacto e sobe. Com movimento reduzido, só aparece no impacto e some.
 */
function FrozenNumber({ amount, at, below, left, reduced }: { amount: number; at: ScenePoint; below: number; left: boolean; reduced: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const big = 'scale(2.4) rotate(-8deg)';
    const motion = ref.current?.animate?.(
      reduced
        ? [{ opacity: 0 }, { opacity: 0, offset: RELEASE }, { opacity: 1, offset: RELEASE + 0.02 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: big },
            { opacity: 1, transform: big, offset: RELEASE },
            { opacity: 1, transform: 'scale(0.92) rotate(-3deg)', offset: RELEASE + 0.06 },
            { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: RELEASE + 0.1 },
            { opacity: 1, transform: 'translateY(-16px) rotate(-3deg)', offset: 0.82 },
            { opacity: 0, transform: 'translateY(-26px) rotate(-3deg)' },
          ],
      { duration: NUMBER_MS, easing: 'ease-out', fill: 'both' },
    );
    return () => motion?.cancel();
  }, [reduced]);
  return (
    <span
      ref={ref}
      data-dano=""
      className={`pointer-events-none absolute z-20 border-2 border-tinta bg-vermelho px-1.5 font-texto text-xl font-extrabold leading-tight tabular-nums text-papel shadow-[3px_3px_0_var(--color-tinta)] pc:border-[3px] pc:px-2 pc:text-3xl ${left ? 'origin-top-left' : 'origin-top-right'}`}
      style={left ? { left: `${Math.max(8, at.x - 24)}px`, top: `${below + 4}px` } : { right: `calc(100% - ${at.x + 24}px)`, top: `${below + 4}px` }}
    >
      −{amount}
    </span>
  );
}
