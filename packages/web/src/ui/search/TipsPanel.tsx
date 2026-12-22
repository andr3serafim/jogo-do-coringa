// O painel "Você sabia?" da espera (spec 2026-12-22-busca-casual §2.2): as dicas em ordem sorteada, uma a cada 8 s, com as setas para trocar
// na hora. Para de trocar com o ponteiro em cima ou com o foco do teclado dentro dele. Nada aqui é região viva: a troca não pode atropelar o
// aviso de oponente encontrado.
import type { Card as EngineCard, Suit } from '@coringa/engine';
import { useEffect, useState } from 'react';
import { TIPS_TITLE } from '../../model/queue-copy.ts';
import { SEARCH_TIPS, shuffleTips, TIP_MS, type TipFigure } from '../../model/search-tips.ts';
import { Card } from '../cards/Card.tsx';
import { DefenseIcon, UprightSwordIcon } from '../table/icons.tsx';

const SUITS: readonly Suit[] = ['espadas', 'copas', 'paus', 'ouros'];

function tipCard(figure: Exclude<TipFigure, 'SHIELD' | 'SWORD'>, index: number): EngineCard {
  const id = `dica-${index}`;
  const suit = SUITS[index % SUITS.length]!;
  if (figure === 'WILD') return { id, kind: 'WILD' };
  return typeof figure === 'number' ? { id, kind: 'NUM', value: figure, suit } : { id, kind: figure, suit };
}

function Figure({ figure, index }: { figure: TipFigure; index: number }) {
  if (figure === 'SHIELD') return <DefenseIcon className="busca-dica-figura" />;
  if (figure === 'SWORD') return <UprightSwordIcon className="busca-dica-figura" />;
  return <Card card={tipCard(figure, index)} size="mini" animated={false} ghost />;
}

function Arrow({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="3.4">
        <path d={path} />
      </svg>
    </button>
  );
}

/** O foco do teclado; o do clique e o do toque numa seta não param as dicas. */
function keyboardFocus(target: Element): boolean {
  try {
    return target.matches(':focus-visible');
  } catch {
    return true;
  }
}

export function TipsPanel() {
  const [tips] = useState(() => shuffleTips(SEARCH_TIPS, Math.random));
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const move = (by: number) => setIndex((current) => (current + by + tips.length) % tips.length);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => setIndex((current) => (current + 1) % tips.length), TIP_MS);
    return () => clearTimeout(timer);
  }, [index, paused, tips]);

  const tip = tips[index]!;
  return (
    <section
      aria-label={TIPS_TITLE}
      className="busca-painel"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(keyboardFocus(event.target))}
      onBlur={() => setFocused(false)}
    >
      <div className="busca-painel-tit">
        <h2 className="textura">{TIPS_TITLE}</h2>
        <div className="busca-setas">
          <Arrow label="Dica anterior" path="M15 5l-7 7 7 7" onClick={() => move(-1)} />
          <Arrow label="Próxima dica" path="M9 5l7 7-7 7" onClick={() => move(1)} />
        </div>
      </div>
      <div className="busca-dica" key={tip.id}>
        <div className="busca-dica-cartas" aria-hidden="true">
          {tip.cards.map((figure, i) => (
            <Figure key={i} figure={figure} index={i} />
          ))}
        </div>
        <h3>{tip.name}</h3>
        <p>
          {tip.when ? <b>{tip.when}. </b> : null}
          {tip.text}
        </p>
      </div>
      <div className="busca-dica-tempo" aria-hidden="true">
        {paused ? null : <i key={index} style={{ animationDuration: `${TIP_MS}ms` }} />}
      </div>
    </section>
  );
}
