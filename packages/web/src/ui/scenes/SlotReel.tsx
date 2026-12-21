// O rolo vertical do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Roleta vertical"): uma carta grande no centro da janela,
// com frações da anterior em cima e da seguinte embaixo. As cartas são as da pool do evento, na ordem de `reelOrder`, vestidas na aparência
// do dono (a cena as embrulha no `LookZone`). A cena move a fita por `translate`, escrito direto no elemento a cada quadro (`stripRef`):
// o React não redesenha as cartas a cada quadro.
//
// O "desfoque" do giro rápido é uma faixa de cópias translúcidas (`ghostRef`, só opacidade e `translate`), sem `filter`. As cartas são
// cópias (`ghost`): o `data-card-id` fica só na carta do centro, que é da cena, para nenhum seletor da carta da mesa pegar o rolo.
import type { Card as EngineCard } from '@coringa/engine';
import type { Ref } from 'react';
import { Card } from '../cards/Card.tsx';

export interface SlotReelProps {
  /** As cartas na ordem do rolo (`reelOrder`); `null` num id fora do baralho, que vira um verso. */
  faces: ReadonlyArray<{ id: string; card: EngineCard | null }>;
  /** A largura e a altura da carta, e o passo entre uma e a seguinte, em px. */
  cardW: number;
  cardH: number;
  pitch: number;
  /** A altura da janela, em px: a carta 0 começa no centro. */
  windowH: number;
  stripRef: Ref<HTMLDivElement>;
  ghostRef: Ref<HTMLDivElement>;
}

export function SlotReel({ faces, cardW, cardH, pitch, windowH, stripRef, ghostRef }: SlotReelProps) {
  const top = (windowH - cardH) / 2;
  const at = (index: number) => ({ top: `${index * pitch}px`, width: `${cardW}px`, height: `${cardH}px` });
  // Um giro de roleta: a última carta da ordem também aparece acima da primeira, para a janela não começar com um buraco em cima.
  const wrap = faces.at(-1);
  return (
    <>
      <div ref={ghostRef} aria-hidden="true" data-slot-rastro="" className="absolute inset-x-0" style={{ top: `${top}px`, opacity: 0 }}>
        {faces.map(({ id }, index) => (
          <div key={`${index}-${id}`} className="slot-rastro absolute left-1/2 -translate-x-1/2" style={at(index)} />
        ))}
      </div>
      <div ref={stripRef} aria-hidden="true" data-slot-rolo="" className="absolute inset-x-0" style={{ top: `${top}px` }}>
        {wrap ? (
          <div data-rolo-volta="" className="absolute left-1/2 -translate-x-1/2" style={at(-1)}>
            <Face card={wrap.card} />
          </div>
        ) : null}
        {faces.map(({ id, card }, index) => (
          <div key={`${index}-${id}`} data-rolo-carta={id} data-slot-indice={index} className="absolute left-1/2 -translate-x-1/2" style={at(index)}>
            <Face card={card} />
          </div>
        ))}
      </div>
    </>
  );
}

function Face({ card }: { card: EngineCard | null }) {
  if (card === null) return <span className="slot-verso block size-full" />;
  return <Card card={card} size="field" animated={false} ghost />;
}
