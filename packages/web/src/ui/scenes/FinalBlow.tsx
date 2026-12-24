// O golpe final (bloco B dos pontos do playtest, ponto 15), refeito na direção A do canvas de 2026-12-08: é o golpe comum, com um
// congelamento no contato. Antes era uma cena rara (tarjas, corte de ouro, inversão, carimbo), e parecia golpe especial.
// 1. a primeira carta do Ataque cruza a mesa, como em todo golpe (`StrikeFlight`), e o resto da fileira investe junto do contato: a cena segura
//    a investida do CSS até lá;
// 2. no contato (`contactAt`), a cena congela a investida, carta a carta no pico dela, com a carta parada no campo dele e o número do golpe
//    grande ao lado (os dois do palco);
// 3. no impacto (`hitAt`) tudo solta: a carta e a investida voltam, e o número assenta e sobe. O tremor, os respingos de tinta, a Defesa que
//    apara, a vida que zera e o retrato que racha são do palco e do placar (o `hit` da batida), os mesmos do golpe comum.
//
// Sem tarjas, corte, inversão, faíscas nem carimbo: isso fica com as cenas raras. Com movimento reduzido a fileira só realça (nada a segurar
// nem a congelar) e o número só aparece e some, no impacto.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { rowKey } from '../../model/effects.ts';
import { SCENE_MOMENTS } from '../../model/scene-moments.ts';
import { revealRow } from '../anim/scene-box.ts';
import type { SceneProps } from '../anim/scenes-loader.ts';

const T = SCENE_MOMENTS.FINAL_BLOW;
/** A investida da fileira (`@keyframes fileira-investe`, 260 ms): o pico dela, onde o congelamento a segura. */
const LUNGE_NAME = 'fileira-investe';
const LUNGE_PEAK_MS = 94;

export function FinalBlow({ beat, me, reduced }: SceneProps) {
  const attacker = beat.event.type === 'DamageDealt' ? beat.event.attacker : me;
  const root = useRef<HTMLDivElement>(null);
  const [frozen, setFrozen] = useState(false);

  // No celular os campos rolam por dentro: a fileira de quem bate à vista, antes de o palco medir o golpe.
  useLayoutEffect(() => {
    const palco = root.current?.closest<HTMLElement>('[data-palco]');
    if (palco) revealRow(palco, attacker, 'ATK');
  }, [attacker]);

  // A investida espera no começo, parte a tempo de chegar ao pico no contato, para nele e segue no impacto. Se a cena sai antes (o pulo), a que
  // ainda está parada segue também (a que o palco já cancelou fica como está).
  useEffect(() => {
    const row = root.current?.closest('[data-palco]')?.querySelector(`[data-fileira="${rowKey(attacker, 'ATK')}"]`);
    if (reduced || !row) return;
    const held = [...row.querySelectorAll('li')].flatMap((li) => li.getAnimations?.() ?? []).filter(isLunge);
    const hold = (atMs: number) => {
      for (const motion of held) {
        motion.pause();
        motion.currentTime = Number(motion.effect?.getTiming().delay ?? 0) + atMs;
      }
    };
    const go = () => held.forEach((motion) => motion.playState === 'paused' && motion.play());
    hold(0);
    const ids = [
      window.setTimeout(go, T.contactAt - LUNGE_PEAK_MS),
      window.setTimeout(() => {
        hold(LUNGE_PEAK_MS);
        setFrozen(held.length > 0);
      }, T.contactAt),
      window.setTimeout(() => {
        go();
        setFrozen(false);
      }, T.hitAt),
    ];
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      go();
    };
  }, [attacker, reduced]);

  return <div ref={root} data-golpe-final="" data-congelado={frozen ? '' : undefined} className="absolute inset-0" />;
}

const isLunge = (motion: Animation): boolean => 'animationName' in motion && (motion as CSSAnimation).animationName === LUNGE_NAME;
