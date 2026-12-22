// "André × Duda" (spec 2026-12-22-busca-casual §2.3): o oponente encontrado, de onde ele é e os 15 s para tocar em Jogar. O toque prova que há
// alguém ali. Você no rosa e ele no verde; no celular ele fica em cima, como na mesa.
import type { Place, QueuePlayer } from '@coringa/protocol';
import { useEffect, useRef, useState } from 'react';
import { countryName, flagUrl, regionName } from '../../model/place.ts';
import { clockText, FOUND_TITLE, PLAY_LABEL, waitingFor } from '../../model/queue-copy.ts';
import type { QueueSnapshot } from '../../model/queue-session.ts';
import { requestLook } from '../cards/LooksProvider.tsx';
import { vibrate } from '../haptics.ts';
import { StampButton } from '../menu/parts.tsx';
import { useSound } from '../sound-context.ts';
import { useDocumentTitle } from '../useDocumentTitle.ts';
import { useMediaQuery } from '../useMediaQuery.ts';
import { NameStamp } from '../versus/NameStamp.tsx';
import { useNow } from './Waiting.tsx';
import './search.css';

const VIBRATION = [60, 60, 120];

function PlaceLine({ place }: { place: Place | undefined }) {
  const [broken, setBroken] = useState(false);
  const country = place ? countryName(place.country) : null;
  if (!place || country === null) return null;
  const flag = flagUrl(place.country);
  const region = regionName(place);
  return (
    <div className="achou-lugar" data-localidade>
      {flag !== null && !broken ? <img src={flag} alt="" onError={() => setBroken(true)} /> : null}
      <p>
        <b>{country}</b>
        {region !== null ? <small>{region}</small> : null}
      </p>
    </div>
  );
}

function Corner({ player, side, maxPx }: { player: QueuePlayer; side: 'me' | 'opponent'; maxPx: number }) {
  return (
    <section className="achou-canto" data-lado={side} aria-label={side === 'me' ? 'Você' : 'Oponente'}>
      <div className="achou-nome">
        <NameStamp nickname={player.nickname} side={side} maxPx={maxPx} />
      </div>
      <PlaceLine place={player.place} />
    </section>
  );
}

/** O botão com o tempo que resta; tocado, a espera pelo toque do outro. */
function Confirm({ snapshot, reduced, onConfirm }: FoundProps) {
  const now = useNow();
  const { deadlineAt, confirmed, opponent } = snapshot;
  const [total] = useState(() => Math.max(0, deadlineAt - now));
  const button = useRef<HTMLDivElement>(null);
  const waiting = useRef<HTMLParagraphElement>(null);
  // O botão que tinha o foco some no toque: o foco passa a quem ficou no lugar.
  useEffect(() => {
    if (confirmed) waiting.current?.focus({ preventScroll: true });
    else button.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [confirmed]);

  if (confirmed) {
    return (
      <div className="achou-jogar">
        <p ref={waiting} role="status" tabIndex={-1} className="achou-espera">
          {waitingFor(opponent.nickname.split(' ')[0]!)}
        </p>
      </div>
    );
  }
  return (
    <div ref={button} className="achou-jogar">
      <StampButton tone="gold" onClick={onConfirm}>
        {PLAY_LABEL}
        {/* Muda a cada segundo: o leitor de tela já ouviu o prazo no aviso. */}
        <span className="achou-resta" aria-hidden="true">
          {clockText(deadlineAt - now + 999)}
        </span>
      </StampButton>
      {reduced ? null : (
        <div className="achou-barra" data-barra aria-hidden="true">
          <i style={{ animationDuration: `${total}ms` }} />
        </div>
      )}
    </div>
  );
}

export interface FoundProps {
  snapshot: Extract<QueueSnapshot, { kind: 'found' }>;
  reduced: boolean;
  onConfirm: () => void;
}

export function Found({ snapshot, reduced, onConfirm }: FoundProps) {
  const { match, me, opponent, deadlineAt } = snapshot;
  const sound = useSound();
  const wide = useMediaQuery('(width >= 700px)');
  const short = useMediaQuery('(height < 560px)');
  const maxPx = short ? 44 : wide ? 92 : 64;
  useDocumentTitle(FOUND_TITLE);

  // Uma vez por par: o modo estrito e um redesenho não tocam de novo.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (announced.current === match) return;
    announced.current = match;
    sound.play('oponente');
    vibrate(VIBRATION);
    requestLook(me.look);
    requestLook(opponent.look);
  }, [match, sound, me.look, opponent.look]);

  const [seconds] = useState(() => Math.max(0, Math.round((deadlineAt - Date.now()) / 1000)));
  return (
    <main className="achou" data-movimento-reduzido={reduced ? '' : undefined}>
      <svg width="0" height="0" focusable="false" aria-hidden="true" className="absolute">
        <filter id="textura-aspera">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves={2} result="ruido" />
          <feDisplacementMap in="SourceGraphic" in2="ruido" scale="2.4" />
        </filter>
      </svg>
      <p role="alert" className="sr-only">
        {`${FOUND_TITLE} ${me.nickname} contra ${opponent.nickname}. Toque em ${PLAY_LABEL} em até ${seconds} segundos.`}
      </p>
      <h1 className="achou-titulo">
        <span className="textura">{FOUND_TITLE}</span>
      </h1>
      <Corner player={opponent} side="opponent" maxPx={maxPx} />
      <div className="achou-versus" aria-hidden="true">
        <span>×</span>
      </div>
      <Corner player={me} side="me" maxPx={maxPx} />
      <Confirm key={match} snapshot={snapshot} reduced={reduced} onConfirm={onConfirm} />
    </main>
  );
}
