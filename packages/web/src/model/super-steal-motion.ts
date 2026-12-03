// Os instantes da Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1 e §8, D10). Puro: sem React nem DOM. A soma das fases
// é o `SUPER_STEAL_MS` do protocolo, que dá a folga do relógio; quem desenha é `ui/anim/SuperStealMoment.tsx`, dos dois lados.
import { SUPER_STEAL_MS } from '@coringa/protocol';
import type { Cue } from './sound.ts';
import { TABLE_MOTION } from './table-motion.ts';

/**
 * As fases, em ms, na ordem:
 *
 * - `riseMs`: os 2 Ases sobem da mão, lado a lado. Acaba no estalo do sopro da carta (`carta`, depois do recuo e da mola).
 * - `fuseMs`: deslizam um para o outro e viram uma carta só, de borda de ouro, com o selo S+.
 * - `strikeMs`: a carta fundida voa reta até o alvo, com as linhas de ouro, e bate. No fim dela, a mesa muda (`impactAtMs` da batida).
 * - `landMs`: a carta roubada atravessa a mesa e assenta nos Bônus de quem roubou (a mola, `landAfterMs`), e o Ás fundido vai ao cemitério.
 */
const riseMs = TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs;
const fuseMs = 340;
const strikeMs = 280;
export const SUPER_STEAL_MOTION = { riseMs, fuseMs, strikeMs, landMs: SUPER_STEAL_MS - riseMs - fuseMs - strikeMs } as const;

/** O começo de cada fase, desde o começo da batida; `impactAt` é o golpe. */
export const SUPER_STEAL_AT = { fuseAt: riseMs, strikeAt: riseMs + fuseMs, impactAt: riseMs + fuseMs + strikeMs } as const;

/**
 * Os sons de dentro da animação, desde o começo da batida (o sopro da carta é o da batida, `cueOf`): a fusão no começo dela e o pouso, que
 * bate `dropMs` depois de começar, quando a carta roubada assenta.
 */
export function superStealCues(): { cue: Cue; atMs: number }[] {
  return [
    { cue: 'fusao', atMs: SUPER_STEAL_AT.fuseAt },
    { cue: 'pouso', atMs: SUPER_STEAL_AT.impactAt + TABLE_MOTION.landAfterMs - TABLE_MOTION.dropMs },
  ];
}
