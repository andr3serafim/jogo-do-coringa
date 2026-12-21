// O controle do Slot da Sorte na mesa (spec `2026-12-16-slot-da-sorte-design.md`, "Web"): o botão GIRAR do dono e, para o oponente, quem vai
// girar. Mora fora da sobreposição das cenas (que é `aria-hidden`) e no JavaScript inicial: o botão funciona mesmo sem o chunk das cenas,
// que desenha a roleta. Depois do giro, uma superfície transparente cobre a mesa: o toque nela é o pular do giro (a trava, depois a
// entrega), e não chega à barra de jogadas nem à mão.
//
// "GIRAR" e "{nome} vai girar…" ficam à vista: é exceção pedida pela spec à regra do texto na mesa, como os títulos das cenas. O botão e a
// superfície levam `data-sem-pulo`: o palco não engole o clique deles nem pula as batidas por eles.
import { useEffect, useRef, type CSSProperties } from 'react';
import { SLOT_WAIT_MS } from '@coringa/protocol';
import { SLOT_HAPTICS, SLOT_SCENE } from '../../model/slot-motion.ts';
import { vibrate } from '../haptics.ts';

export interface SlotControlProps {
  /** A fase do Slot no player: o GIRAR aparece na espera (`wait`); depois do giro, a superfície do pular. */
  slot: { stage: 'intro' | 'wait' | 'spin' };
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
  return (
    <section aria-label="Giro do Slot da Sorte" data-slot-controle className="pointer-events-none absolute inset-0 z-[60]">
      {waiting && spinnable ? (
        <div className="absolute inset-x-0 bottom-[14%] flex justify-center">
          <button
            ref={button}
            type="button"
            data-sem-pulo
            data-girar
            data-pulsa={reduced ? undefined : ''}
            aria-label="Girar o Slot da Sorte"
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
