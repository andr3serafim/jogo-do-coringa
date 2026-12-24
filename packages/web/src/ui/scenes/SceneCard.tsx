// A carta de uma cena rara (spec 2026-12-23-cinco-melhorias §4): a que foi jogada de verdade, vestida como o dono a vê na mesa (a arte da raça
// dele, ou a carta simples do Bufão e a de imagem que ainda não chegou). Sem ela (`sceneCast` devolve `null`), o retângulo com a letra. O lugar e
// o voo são da cena.
import type { CSSProperties } from 'react';
import type { SceneCast } from '../../model/scene-cast.ts';
import { Card } from '../cards/Card.tsx';
import { LookZone } from '../cards/LooksProvider.tsx';

export interface SceneCardProps {
  cast: SceneCast | null | undefined;
  /** Qual das cartas da cena. */
  index: number;
  /** O papel dela: a letra, e o que o Selvagem virou. */
  letter: 'K' | 'J' | 'Q';
  /** O tamanho, em px. */
  w: number;
  h: number;
  /** A cor da letra sem a carta. */
  tone?: string;
}

export function SceneCard({ cast, index, letter, w, h, tone = 'text-tinta' }: SceneCardProps) {
  const card = cast?.cards[index];
  if (!cast || !card) {
    return (
      <span
        className={`grid place-items-center rounded-[2px] border-[2.5px] border-tinta bg-papel font-madeira leading-none ${tone}`}
        style={{ width: `${w}px`, height: `${h}px`, fontSize: `${Math.round(w * 0.5)}px` }}
      >
        {letter}
      </span>
    );
  }
  return (
    <LookZone owner={cast.owner}>
      {/* O tamanho `mini` lê estas medidas: a carta e os sinais dela seguem o tamanho da cena. */}
      <span className="block" style={{ '--mini-w': `${w}px`, '--mini-h': `${h}px` } as CSSProperties}>
        <Card card={card} size="mini" as={card.kind === 'WILD' && letter !== 'K' ? letter : undefined} ghost animated={false} />
      </span>
    </LookZone>
  );
}
