// A pilha do centro da mesa vista por quem joga (spec 2026-12-06-ressurreicao-s-mais §6): ela é Mausoléu só para o dono, permanente ou
// temporário; para o outro segue Cemitério, e o Mausoléu dele aparece como figura no campo do dono. A pilha fica cinza só quando a
// coleta de quem vê está travada pelo limite. As regras são do motor (`ownsMausoleum`, `graveyardIsBlocked`); aqui só a leitura delas.
import { graveyardIsBlocked, ownsMausoleum, type PlayerView } from '@coringa/engine';

export interface PileFace {
  /** A pilha é o Mausoléu de quem vê. */
  mausoleum: boolean;
  /** A rodada até cujo fim a coleta de quem vê está travada; `undefined` sem trava. */
  blockedThrough: number | undefined;
}

export type PileView = Pick<PlayerView, 'config' | 'round' | 'mausoleum' | 'self'>;

export function pileFor(view: PileView): PileFace {
  return {
    mausoleum: ownsMausoleum(view, view.self),
    blockedThrough: graveyardIsBlocked(view, view.self) ? view.self.collectionBlockedThroughRound : undefined,
  };
}
