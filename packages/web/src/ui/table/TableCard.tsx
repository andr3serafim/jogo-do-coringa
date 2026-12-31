// Uma carta da mesa ligada ao estado dela: a marca "novo", o alvo e os ouvintes vêm do contexto da mesa.
import type { Card as EngineCard } from '@coringa/engine';
import { Card, type CardProps } from '../cards/Card.tsx';
import { useAnim } from '../anim/context.ts';
import { useTableUi } from './context.ts';
import { DeathIcon } from './effect-icons.tsx';
import './effects.css';

type TableCardProps = Omit<CardProps, 'over' | 'marked' | 'target' | 'onSelect' | 'tabIndex' | 'onSeen' | 'disabled'> & {
  card: EngineCard;
  /** Carta da mão: o toque escolhe a carta (e não o alvo). */
  inHand?: boolean;
  /** Carta da mão sem jogada agora (bloco A dos pontos do playtest, ponto 2): o nome acessível diz. */
  idle?: boolean;
  /** Carta da mão sem jogada agora, barrada por uma regra: o nome acessível diz. */
  barred?: boolean;
};

/** O que a Morte já tirou da numérica: as rachaduras, em três graus, e o selo com a caveira. O número grande segue o valor de agora. */
function Fallen({ card, falling }: { card: EngineCard; falling: boolean }) {
  if (card.kind !== 'NUM' || card.printed === undefined) return null;
  const lost = card.printed - card.value;
  const zero = lost === card.printed;
  return (
    <>
      <span aria-hidden="true" className="carta-morte" data-grau={zero || lost >= 5 ? 3 : lost >= 3 ? 2 : 1} />
      <span aria-hidden="true" data-caiu="" className="carta-caiu" data-zero={zero ? '' : undefined}>
        <DeathIcon />−{lost}
      </span>
      {falling ? (
        <span aria-hidden="true" data-caindo="" className="carta-caindo">
          −1
        </span>
      ) : null}
    </>
  );
}

/** A numérica como a linha do tempo a mostra: o número só cai na batida da Morte, e não quando o estado chega. */
function shownCard(card: EngineCard, ahead: number): EngineCard {
  if (ahead === 0 || card.kind !== 'NUM' || card.printed === undefined) return card;
  const { printed, ...rest } = card;
  const value = (card.value + ahead) as typeof card.value;
  return value === printed ? { ...rest, value } : { ...rest, value, printed };
}

export function TableCard({ card: real, inHand = false, idle = false, barred = false, ...rest }: TableCardProps) {
  const ui = useTableUi();
  const anim = useAnim();
  const death = anim.death(real.id);
  const card = shownCard(real, death.ahead);
  const marked = ui.marked.has(card.id);
  const target = ui.targetIds.has(card.id);
  const targetNote = ui.tableTargets?.get(card.id);
  const draft = ui.draftIds.has(card.id);
  const { onSelectCard, onExplainCard, onSelectTarget, onSeen } = ui;
  let onSelect: (() => void) | undefined;
  if (inHand) {
    if (onSelectCard) onSelect = () => onSelectCard(card.id);
    else if (onExplainCard) onSelect = () => onExplainCard(card.id);
  } else if (target && onSelectTarget) {
    onSelect = () => onSelectTarget(card.id);
  }
  return (
    <Card
      {...rest}
      card={card}
      marked={marked}
      target={target}
      targetNote={targetNote}
      draft={draft}
      idle={idle}
      barred={barred}
      onSelect={onSelect}
      disabled={ui.locked}
      // O alvo da Armadilha e do Sacrifício na mesa é pequeno e fica antes da mão na ordem do DOM: o teclado usa a lista de alvos da barra
      // (mão → alvos → barra, spec §3.4), e o clique do mouse e o toque continuam valendo aqui. O do Roubo só se escolhe na mesa
      // (`tableTargets`, decisoes.md 2026-12-01 (11)): entra no Tab, e o foco vem a ele.
      tabIndex={!inHand && onSelect && targetNote === undefined ? -1 : undefined}
      onSeen={onSeen ? () => onSeen(card.id) : undefined}
      over={<Fallen card={card} falling={death.now && !anim.reduced} />}
    />
  );
}
