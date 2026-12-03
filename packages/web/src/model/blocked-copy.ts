// O texto curto do botão barrado por regra (spec `2026-12-02-botao-barrado-balao-design.md` §4): o balão, a dica e o fim do nome
// acessível. Os códigos são os do motor (`blockedActions`); nenhuma regra mora aqui.
import type { BlockReason } from '@coringa/engine';

/** `role` é o papel posto nos Bônus (J ou Q); o escudo não depende dele. */
export function blockedText(reason: BlockReason, role: 'J' | 'Q' | null, opponent: string, buffLimit: number): string {
  switch (reason) {
    case 'BUFF_LIMIT':
      return role === 'J' ? `Ataque Absoluto: os ${buffLimit} J já estão nos Bônus.` : `Os ${buffLimit} ${role} já estão nos Bônus.`;
    case 'INITIATIVE_LIMIT':
      return `Com a iniciativa: só 1 ${role} por turno.`;
    case 'TARGET_PROTECTED':
      return `${opponent} está com o escudo.`;
  }
}

/** A Ressurreição sem fileira: as duas cheias, com a última de cada uma na quadra. */
export const RESURRECT_BOTH_PROTECTED_TEXT = 'As quadras protegem as duas fileiras.';
