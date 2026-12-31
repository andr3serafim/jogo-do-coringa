// O pedido de amizade na linha do placar, no fim da partida (`useGameFriend`). Ele chega depois do painel, e não pega o foco de ninguém.
import { useEffect, useRef } from 'react';
import type { FriendStep } from './useGameFriend.ts';
import './game-friend.css';

const DONE_TEXT = { sent: 'Pedido de amizade enviado', friends: 'Agora vocês são amigos' } as const;

export interface GameFriendProps {
  step: FriendStep;
  /** O apelido do outro: quem ouve a tela não tem os dois lados à vista. */
  opponent: string;
  onPress: () => void;
}

export function GameFriend({ step, opponent, onPress }: GameFriendProps) {
  const line = useRef<HTMLParagraphElement>(null);
  /** A pessoa tocou no botão: o que fica no lugar dele recebe o foco, que cairia fora do painel. */
  const pressed = useRef(false);
  const done = step === 'sent' || step === 'friends';
  useEffect(() => {
    if (done && pressed.current) line.current?.focus();
  }, [done]);
  if (done) {
    return (
      <p ref={line} tabIndex={-1} data-amizade className="am-fim am-fim-dito">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="4" />
        </svg>
        {DONE_TEXT[step]}
      </p>
    );
  }
  return (
    <p data-amizade className="am-fim">
      <button
        type="button"
        onClick={() => {
          pressed.current = true;
          onPress();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9.5" cy="8" r="4" />
          <path d="M2.5 20.5c.7-4.3 3.3-6.5 7-6.5s6.3 2.2 7 6.5M19 6.5v6.5M15.8 9.8h6.4" />
        </svg>
        <span aria-live="polite">
          {step === 'failed' ? (
            'Não foi. Tentar de novo'
          ) : step === 'accept' ? (
            <>
              Aceitar a amizade <span className="sr-only">de {opponent}</span>
            </>
          ) : (
            <>
              Pedir amizade <span className="sr-only">a {opponent}</span>
            </>
          )}
        </span>
      </button>
    </p>
  );
}
