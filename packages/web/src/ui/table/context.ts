// O que as cartas da mesa precisam saber da mesa inteira (marcas, alvos, seleção e ouvintes), sem passar tudo
// de mão em mão pelas fileiras e zonas.
import { createContext, useContext } from 'react';
import type { DropKey } from '../../model/drag.ts';
import type { KeptLocks } from '../../model/kept-locks.ts';
import type { MarkZone } from '../../model/marks.ts';
import type { Lit } from '../../model/tutorial.ts';

/** O arrasto das cartas da mão (fatia 5): a mesa diz onde cada carta pode cair e o que a soltura faz. Sem ele, a mão não arrasta. */
export interface HandDrag {
  /** As zonas onde a carta pode cair agora (lida a cada movimento e na soltura, com a lista do último `state`). */
  zones: (cardId: string) => ReadonlySet<DropKey>;
  /** A soltura da carta: a zona válida sob o dedo, ou `null` fora de todas. */
  onDrop: (cardId: string, key: DropKey | null) => void;
}

export interface HandNote {
  cardId: string;
  text: string;
  balloon: string;
}

export interface TableUi {
  /** Ids de carta com a marca "novo". */
  marked: ReadonlySet<string>;
  /** Zonas (a vida) com a marca "novo". */
  zones: ReadonlySet<MarkZone>;
  targetIds: ReadonlySet<string>;
  /**
   * Os alvos que se escolhem só na mesa (o Roubo, decisoes.md 2026-12-01 (11)), cada um com a prévia do efeito: a barra não os lista, e a
   * carta entra na ordem do Tab. Os outros alvos (a Armadilha, o Sacrifício) seguem na lista da barra, e a carta da mesa fica fora do Tab.
   */
  tableTargets?: ReadonlyMap<string, string>;
  /** Controles travados: as cartas que são botão ficam apagadas (`aria-disabled`), sem tirar o foco. */
  locked: boolean;
  /**
   * As cartas da mão com jogada agora (bloco A dos pontos do playtest, ponto 2): as outras ficam apagadas, com o cadeado. Segue a decisão
   * (a lista legal), não o `locked` das batidas. `null` não apaga nada (o replay, o fim da partida).
   */
  liveCards?: ReadonlySet<string> | null;
  /**
   * As cartas sem jogada agora mas com uma barrada por regra: nem em pé nem apagadas, e o toque as escolhe para a barra mostrar o motivo.
   * Só vale com `liveCards`.
   */
  barredCards?: ReadonlySet<string>;
  selectedCardId: string | null;
  /** Ids das cartas pendentes do Equipar que já estão na fileira como rascunho (spec §3.5). */
  draftIds: ReadonlySet<string>;
  onSelectCard?: (id: string) => void;
  /**
   * Fora da sua vez (Equipar, escolha da ordem, vez do oponente), o toque na carta da mão não escolhe: diz por que ela não tem
   * jogada agora (B2). Sem `onSelectCard`, é ele que faz da carta um botão.
   */
  onExplainCard?: (id: string) => void;
  /** O motivo da última carta sem jogada tocada: o longo para o leitor de tela (`text`), o curto no balão; `null` sem balão. */
  handNote?: HandNote | null;
  /** Fecha o balão da mão (toque fora, Esc, rolagem, redimensionar). */
  onCloseNote?: () => void;
  onSelectTarget?: (id: string) => void;
  handDrag?: HandDrag;
  /** O jogador viu a carta ou a zona (`zone:<nome>`): a marca apaga. */
  onSeen?: (key: string) => void;
  /** O que a dica do tutorial acende (`data-acesa`): as cartas e o botão da jogada sugerida. Só um convite: o resto segue valendo. */
  lit?: Lit | null;
  /** O jogador tocou uma numérica do Equipar: a dica do tutorial passa a falar dela. */
  onPickNumeric?: (cardId: string) => void;
  /** As fileiras desoladas (`rowKey`), da sessão (sub-projeto 6 §7.4). */
  desolated: ReadonlySet<string>;
  /** Os cadeados das cartas que ficaram (regra 8), da sessão. */
  kept?: KeptLocks;
}

export const TableUiContext = createContext<TableUi>({
  marked: new Set(),
  zones: new Set(),
  targetIds: new Set(),
  locked: false,
  selectedCardId: null,
  draftIds: new Set(),
  desolated: new Set(),
});

export const useTableUi = (): TableUi => useContext(TableUiContext);

/** O atributo `data-acesa` de um botão de jogada, pela chave que a dica do tutorial acende (`Lit.button`). */
export function useLitButton(): (button: string) => '' | undefined {
  const { lit } = useTableUi();
  return (button) => (lit?.button === button ? '' : undefined);
}
