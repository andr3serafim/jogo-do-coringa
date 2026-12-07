import { Component, type ContextType, type RefObject } from 'react';
import { collectedAceTarget } from '../../model/table-motion.ts';
import { FxLayerContext } from './FxLayer.tsx';
import type { Run } from './useBeatPlayer.ts';

export type MausoleumPoses = ReadonlyMap<string, DOMRect>;

interface Props {
  run: Run;
  poses: RefObject<MausoleumPoses>;
}

/** Mede as cartas no quadro antigo, antes que a view final mova Ases e alvos. */
export class MausoleumOrigins extends Component<Props> {
  static contextType = FxLayerContext;
  declare context: ContextType<typeof FxLayerContext>;

  getSnapshotBeforeUpdate({ run }: Props): MausoleumPoses | null {
    if (run === this.props.run) return null;
    const stage = this.context.layer()?.parentElement;
    const poses = new Map<string, DOMRect>();
    if (!stage) return poses;
    for (const beat of this.props.run.beats) {
      const { event } = beat;
      const targetId = beat.graveImpactAtMs === undefined ? undefined : collectedAceTarget(event);
      if (targetId !== undefined) {
        const target = stage.querySelector(`[data-card-id="${CSS.escape(targetId)}"]`);
        if (target) poses.set(targetId, target.getBoundingClientRect());
      }
      if (beat.kind !== 'mausoleum' || beat.durationMs === 0 || event.type !== 'MausoleumActivated' || !event.aces) continue;
      const own = this.props.run.state?.view.me === event.player;
      const backs = stage.querySelectorAll(`[data-campo="${event.player}"] .area-mao [data-verso]`);
      event.aces.forEach(({ id }, i) => {
        const card = own ? stage.querySelector(`[data-mao] [data-card-id="${CSS.escape(id)}"]`) : backs[backs.length - event.aces!.length + i];
        if (card) poses.set(id, card.getBoundingClientRect());
      });
    }
    return poses;
  }

  componentDidUpdate(_prev: Props, _state: unknown, poses: MausoleumPoses | null) {
    if (poses) this.props.poses.current = poses;
  }

  render() {
    return null;
  }
}
