// O resumo das regras (spec §2.4): uma página estática e curta, num `<dialog>` modal, na moldura de feltro do menu da partida (`FeltDialog`,
// 2026-12-16). O texto está em `copy.ts` e sai da spec 1 §1.6 a §1.8. O "Fechar" fica no topo, ao lado do título: o diálogo é longo, e o
// foco inicial (o primeiro botão) não pode levar a leitura para o fim.
import { useId } from 'react';
import { RULES_LABEL, RULES_SECTIONS } from '../../model/copy.ts';
import { FELT_SECTION_TITLE, FeltDialog } from './FeltDialog.tsx';

export interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function RulesDialog({ open, onClose }: RulesDialogProps) {
  const titleId = useId();
  return (
    <FeltDialog open={open} onClose={onClose} title={RULES_LABEL} titleId={titleId} width="w-[min(94vw,40rem)]">
      {RULES_SECTIONS.map((section) => (
        <section
          key={section.title}
          className="flex flex-col gap-1.5 border-t border-dashed border-papel/25 pt-3 first-of-type:border-t-0 first-of-type:pt-0"
        >
          <h3 className={FELT_SECTION_TITLE}>{section.title}</h3>
          <ul role="list" className="flex list-disc flex-col gap-1.5 pl-5 leading-snug marker:text-ouro">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </FeltDialog>
  );
}
