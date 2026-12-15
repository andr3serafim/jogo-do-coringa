// A consulta de ataques especiais (spec 2026-12-15-consulta-especiais): o carimbo de tinta ao lado da mão abre a lista fixa das combinações,
// no mesmo `Modal` do resumo das regras. Não é regra de jogo: o texto é o de `specials-guide-copy.ts`.
//
// O carimbo nunca apaga (vale fora da sua vez, com a mão vazia e durante as batidas). Ele e o diálogo levam `data-sem-pulo`: não mandam
// jogada, e sem a marca o primeiro toque durante uma batida (abrir, Fechar, rolar) só a pularia. A marca nunca vai num ancestral da mão (o
// `Stage` procura por `closest`).
//
// As cartas da lista são as do jogo (`Card` mini, com o relevo da mesa), sempre no Cordel, qualquer que seja o deck, e sem animação nem
// `layoutId` (não voam da mesa). Só desenho: o nome e o texto da linha dizem a combinação.
import type { Card as EngineCard, FaceKind } from '@coringa/engine';
import { useId, useState, type ReactNode } from 'react';
import { CLOSE_LABEL } from '../../model/copy.ts';
import {
  SPECIALS_GUIDE_LABEL,
  SPECIALS_GUIDE_SECTIONS,
  SPECIALS_GUIDE_TITLE,
  SPECIALS_GUIDE_WILD,
  type SpecialCombo,
  type SpecialComboId,
} from '../../model/specials-guide-copy.ts';
import { Card } from '../cards/Card.tsx';
import { CORDEL_LOOKS, LooksContext } from '../cards/looks-context.ts';
import {
  AbsoluteAttackIcon,
  AbsoluteDefenseIcon,
  DevastateIcon,
  FinalJudgmentIcon,
  FortressIcon,
  GuideIcon,
  ReflectIcon,
  SuperStealIcon,
} from './icons.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';
import { Modal } from './Modal.tsx';

const FIGURE = 'size-10 tablet:size-11';

const FIGURES: Record<SpecialComboId, ReactNode> = {
  REFLECT: <ReflectIcon className={FIGURE} />,
  DEVASTATION: <DevastateIcon className={FIGURE} />,
  SUPER_STEAL: <SuperStealIcon className={FIGURE} />,
  MAUSOLEUM: <MausoleumIcon className={FIGURE} />,
  ABSOLUTE_ATTACK: <AbsoluteAttackIcon className={FIGURE} />,
  ABSOLUTE_DEFENSE: (
    <>
      <AbsoluteDefenseIcon className={FIGURE} />
      <FortressIcon className="absolute -bottom-1.5 -right-2 size-6" />
    </>
  ),
  FINAL_JUDGMENT: <FinalJudgmentIcon className={FIGURE} />,
};

/** As minis se sobrepõem um pouco, como um leque na mesa. */
const OVERLAP = 'ml-[calc(var(--mini-w)*-0.4)]';

function faceCard(id: string, kind: FaceKind, index: number): EngineCard {
  return { id, kind, suit: index % 2 === 0 ? 'espadas' : 'copas' };
}

function ComboCards({ combo }: { combo: SpecialCombo }) {
  return (
    <span aria-hidden="true" className="flex items-center">
      {combo.cards.map((kind, index) => (
        <span key={index} className={index > 0 ? OVERLAP : ''}>
          <Card card={faceCard(`guia-${combo.id}-${index}`, kind, index)} size="mini" animated={false} />
        </span>
      ))}
      {combo.orLast ? (
        <>
          <span className="mx-1 text-xs font-extrabold text-madeira">ou</span>
          <Card card={faceCard(`guia-${combo.id}-ou`, combo.orLast, combo.cards.length)} size="mini" animated={false} />
        </>
      ) : null}
    </span>
  );
}

function ComboRow({ combo }: { combo: SpecialCombo }) {
  return (
    <li className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-t border-dashed border-tinta/30 py-2.5 first:border-t-0 tablet:grid-cols-[3.75rem_9.5rem_minmax(0,1fr)] tablet:gap-x-4">
      <span aria-hidden="true" className="carimbo carimbo-tinta row-span-2 grid size-14 place-items-center self-start tablet:row-span-1 tablet:size-15 tablet:self-center">
        <span className="relative">{FIGURES[combo.id]}</span>
      </span>
      <ComboCards combo={combo} />
      <div className="col-start-2 tablet:col-start-3">
        <h4 className="font-madeira text-base uppercase leading-tight">{combo.name}</h4>
        <p className="text-xs font-extrabold uppercase tracking-wide text-vermelho">{combo.when}</p>
        <p className="mt-0.5 leading-snug">{combo.effect}</p>
      </div>
    </li>
  );
}

function SpecialsGuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const titleId = useId();
  const sectionId = useId();
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} className="w-[min(94vw,46rem)]">
      <LooksContext.Provider value={CORDEL_LOOKS}>
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="textura font-madeira text-2xl uppercase leading-tight">
              {SPECIALS_GUIDE_TITLE}
            </h2>
            <button type="button" onClick={onClose} className="carimbo carimbo-papel min-h-11 shrink-0 px-4 py-1.5 font-bold">
              {CLOSE_LABEL}
            </button>
          </div>
          {SPECIALS_GUIDE_SECTIONS.map((section, index) => (
            <section key={section.title} aria-labelledby={`${sectionId}-${index}`} className="flex flex-col">
              <h3 id={`${sectionId}-${index}`} className="font-madeira text-base uppercase tracking-wide text-vermelho">
                {section.title}
              </h3>
              <ul role="list" className="flex flex-col">
                {section.items.map((combo) => (
                  <ComboRow key={combo.id} combo={combo} />
                ))}
              </ul>
            </section>
          ))}
          <div className="flex items-center gap-3 border-t-[3px] border-tinta pt-3">
            <span aria-hidden="true">
              <Card card={{ id: 'guia-selvagem', kind: 'WILD' }} size="mini" animated={false} />
            </span>
            <p>{SPECIALS_GUIDE_WILD}</p>
          </div>
        </div>
      </LooksContext.Provider>
    </Modal>
  );
}

/** O carimbo que abre a consulta, e a consulta. */
export function SpecialsGuideButton() {
  const [open, setOpen] = useState(false);
  return (
    // O invólucro (sem caixa: `contents`) leva o `data-sem-pulo` do carimbo e do diálogo, que mora no palco: o Fechar e a rolagem da lista durante
    // as batidas são deles. Nunca um ancestral da mão.
    <span data-sem-pulo className="contents">
      <button
        type="button"
        aria-label={SPECIALS_GUIDE_LABEL}
        title={SPECIALS_GUIDE_LABEL}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="carimbo carimbo-tinta grid size-12 flex-none place-items-center pc:size-14"
      >
        <GuideIcon className="size-8 pc:size-9" />
      </button>
      <SpecialsGuideDialog open={open} onClose={() => setOpen(false)} />
    </span>
  );
}
