// O módulo das cenas refeitas no sub-projeto 6 (§12): os desenhos ficam num chunk à parte, fora do JavaScript inicial, e a mesa
// o pré-carrega quando monta (`loadScenes`), para a primeira cena não esperar a rede. Enquanto ele não chega (ou se falhar), a
// sobreposição mostra o painel de antes, com o título.
import type { PlayerId, RulesConfig } from '@coringa/engine';
import type { Names } from '@coringa/sim/text';
import { useSyncExternalStore, type ComponentType } from 'react';
import type { Cut } from '../../model/final-judgment.ts';
import type { FieldTarget, RisingInfo, SlotDelivery } from '../../model/effects.ts';
import type { LuckSlotDrawnEvent } from '../../model/slot-motion.ts';
import type { SceneCast } from '../../model/scene-cast.ts';
import type { Beat, SceneKind } from '../../model/timeline.ts';
import type { SceneBox } from './scene-box.ts';
import type { SuperStealMomentProps } from './SuperStealMoment.tsx';
import type { CollectedSpecialFlightProps, MausoleumMomentProps } from './MausoleumMoment.tsx';
import type { TrioThreadsProps } from './TrioThreads.tsx';
import type { ExtraDrawNoteProps } from './ExtraDrawNote.tsx';

/**
 * O que a cena da roleta (`LUCK_SLOT`) desenha: a fase do player (`intro`, `wait`, `spin`), o relógio do giro (`spunAt`, já deslocado pelo
 * pular: `performance.now() − spunAt` é o tempo do giro), se é a especial, para onde a carta vai, o movimento reduzido, o alvo do último pular,
 * o evento e a config da `view` (as faces do rolo). A ordem do rolo e a pool são calculadas dentro da cena.
 */
export interface SceneSlot {
  stage: 'intro' | 'wait' | 'spin';
  spunAt: number | null;
  special: boolean;
  delivery: SlotDelivery;
  reduced: boolean;
  skippedTo: number | null;
  /** A partida é jogada nesta mesa (online, treino, tutorial): o giro vibra. No replay, não (o replay não é jogada). */
  live: boolean;
  event: LuckSlotDrawnEvent;
  config: RulesConfig;
}

/** O que cada cena recebe da sobreposição. */
export interface SceneProps {
  beat: Beat;
  names: Names;
  reduced: boolean;
  /** O jogador deste lado da tela: a cena se espelha quando é o oponente que joga. */
  me: PlayerId;
  /** O golpe absorvido já acendeu (o feixe do Ataque Absoluto acertou). */
  hitLanded: boolean;
  box: SceneBox;
  /** A fileira das cenas de campo (a Devastação); `null` nas outras, ou sem ela. */
  field: FieldTarget | null;
  /** As cartas que fizeram a jogada (o Reflect e os Absolutos); `null` ou nada nas outras, ou sem elas na mesa. */
  cast?: SceneCast | null;
  /** O que a mesa diz da Ressurreição; `null` ou nada nas outras. */
  rising?: RisingInfo | null;
  /**
   * Quanto tempo (ms) passou desde o começo de `beat` no relógio das batidas, o da inversão (`useBeatPlayer`). A cena monta quando a
   * cortina sobe, e numa CPU lenta isso atrasa: quem precisa do relógio da inversão (o vídeo do Juízo Final) acerta o seu por aqui.
   */
  sinceBeat?: (beat: Beat) => number;
  /** A roleta do Slot da Sorte (`SceneSlot`); `null` ou nada nas outras. */
  slot?: SceneSlot | null;
}

export type SceneModule = Partial<Record<SceneKind, ComponentType<SceneProps>>>;

let loaded: SceneModule | null = null;
/** Os momentos com desenho próprio, que chegam no mesmo chunk: a Lâmina do Roubo S+ (a camada do momento a desenha quando ela já chegou). */
export interface MomentDrawings {
  BuffStolen: ComponentType<SuperStealMomentProps>;
  MausoleumActivated: ComponentType<MausoleumMomentProps>;
  CollectedSpecialFlight: ComponentType<CollectedSpecialFlightProps>;
  TrioThreads: ComponentType<TrioThreadsProps>;
  ExtraDrawNote: ComponentType<ExtraDrawNoteProps>;
}
let drawings: MomentDrawings | null = null;
let pending: Promise<SceneModule> | null = null;
/** A pré-carga do vídeo do Juízo Final, que chega no mesmo chunk. */
let prefetchVideo: ((cut: Cut, reduced: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();

/** Carrega o módulo das cenas uma vez só. Uma falha (a rede caiu) deixa tentar de novo na próxima chamada. */
export function loadScenes(): Promise<SceneModule> {
  pending ??= import('../scenes/index.ts').then(
    (module) => {
      loaded = module.SCENES;
      drawings = { BuffStolen: module.SuperStealMoment, MausoleumActivated: module.MausoleumMoment, CollectedSpecialFlight: module.CollectedSpecialFlight, TrioThreads: module.TrioThreads, ExtraDrawNote: module.ExtraDrawNote };
      prefetchVideo = module.prefetchFinalJudgment;
      for (const listener of listeners) listener();
      return module.SCENES;
    },
    () => {
      pending = null;
      return {};
    },
  );
  return pending;
}

/**
 * Pede o vídeo do Juízo Final de um corte (com movimento reduzido, só o quadro parado), pelo chunk das cenas: a mesa chama quando
 * uma Guarda chega ao limite, e o replay quando a partida acabou no Juízo Final (spec 2026-12-09 §6.2). Sem o chunk, nada.
 */
export function prefetchFinalJudgmentVideo(cut: Cut, reduced: boolean): void {
  void loadScenes().then(() => prefetchVideo?.(cut, reduced));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => loaded;

/** As cenas carregadas, ou `null` enquanto o módulo não chegou. */
export const useScenes = (): SceneModule | null => useSyncExternalStore(subscribe, snapshot, snapshot);

const drawingsSnapshot = () => drawings;

/** Os momentos com desenho próprio, ou `null` enquanto o chunk das cenas não chegou. */
export const useMomentDrawings = (): MomentDrawings | null => useSyncExternalStore(subscribe, drawingsSnapshot, drawingsSnapshot);

/** Esquece o chunk carregado, como se ele ainda não tivesse chegado. Só para os testes. */
export function forgetScenes(): void {
  loaded = null;
  drawings = null;
  prefetchVideo = null;
  pending = null;
}
