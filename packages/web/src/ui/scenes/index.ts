// A porta do chunk das cenas refeitas no sub-projeto 6 (§12): o mapa cena → desenho. Só entra por `loadScenes`
// (`ui/anim/scenes-loader.ts`); quem não está aqui segue com o painel de antes.
import type { SceneModule } from '../anim/scenes-loader.ts';
import { AbsoluteAttack } from './AbsoluteAttack.tsx';
import { AbsoluteDefense } from './AbsoluteDefense.tsx';
import { Devastation } from './Devastation.tsx';
import { FinalBlow } from './FinalBlow.tsx';
import { FinalJudgment } from './FinalJudgment.tsx';
import { LuckSlot } from './LuckSlot.tsx';
import { ReflectCanceled } from './ReflectCanceled.tsx';
import { ReflectPlayed } from './ReflectPlayed.tsx';
import { ReflectTriggered } from './ReflectTriggered.tsx';
import { Resurrection } from './Resurrection.tsx';

/** A Lâmina do Roubo S+ (spec 2026-12-03-roubo-s-mais §8.1) também mora aqui, fora do JavaScript inicial: a mesa a recebe com as cenas. */
export { SuperStealMoment } from '../anim/SuperStealMoment.tsx';
export { CollectedSpecialFlight, MausoleumMoment } from '../anim/MausoleumMoment.tsx';
/** Os fios de luz da trinca que vale uma Compra extra (regras 20). */
export { TrioThreads } from '../anim/TrioThreads.tsx';
export { ExtraDrawNote } from '../anim/ExtraDrawNote.tsx';
/** O vídeo do Juízo Final baixado antes da cena (spec 2026-12-09 §6.2): a mesa o pede por `prefetchFinalJudgmentVideo`. */
export { prefetchFinalJudgment } from './final-judgment-media.ts';

export const SCENES: SceneModule = {
  ABSOLUTE_ATTACK: AbsoluteAttack,
  ABSOLUTE_DEFENSE: AbsoluteDefense,
  DEVASTATION: Devastation,
  DEVASTATION_CANCELED: Devastation,
  REFLECT_PLAYED: ReflectPlayed,
  REFLECT_TRIGGERED: ReflectTriggered,
  REFLECT_CANCELED: ReflectCanceled,
  RESURRECTED: Resurrection,
  FINAL_BLOW: FinalBlow,
  EXODIA: FinalJudgment,
  LUCK_SLOT: LuckSlot,
};
