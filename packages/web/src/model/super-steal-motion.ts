// Os instantes da Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1, §8 e §8.1, D10 e D11). Puro: sem React nem DOM. A
// soma das fases é o `SUPER_STEAL_MS` do protocolo, que dá a folga do relógio; quem desenha é `ui/anim/SuperStealMoment.tsx`, dos dois lados.
import { SUPER_STEAL_MS } from '@coringa/protocol';
import type { Cue } from './sound.ts';
import { TABLE_MOTION } from './table-motion.ts';

/**
 * As fases, em ms, na ordem:
 *
 * - `riseMs`: os 2 Ases sobem da mão, lado a lado. Acaba no estalo do sopro da carta (`carta`, depois do recuo e da mola).
 * - `fuseMs`: os Ases deslizam um para o outro e viram uma carta só, de borda de ouro, com o selo S+ (sem luz: a 2ª rodada do autor).
 * - `strikeMs`: a carta fundida voa em arco até o alvo, acelerando, e bate: a mesa treme (`shakePx`, `shakeMs`) e um relâmpago estala no
 *   ponto do golpe. No fim dela, a mesa muda (`impactAtMs` da batida).
 * - `landMs`: a viagem (`travelMs`): a carta roubada atravessa a mesa num voo próprio até os Bônus de quem roubou, e o Ás fundido vai ao
 *   cemitério.
 */
const riseMs = TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs;
const fuseMs = 800;
const strikeMs = 250;
const travelMs = 800;
/** O encaixe dos Ases (o selo aparece), nesta fração da fusão. */
const LOCK_AT = 0.68;
/**
 * `glideMs`: o som da fusão desliza tanto antes do encaixe (as 2 notas viram uma), para o brilho dele bater junto do selo sem passar do teto
 * dos sons. `shakePx` e `shakeMs`: o tremor moderado da mesa no golpe.
 */
export const SUPER_STEAL_MOTION = {
  riseMs,
  fuseMs,
  strikeMs,
  travelMs,
  glideMs: 340,
  shakePx: 6,
  shakeMs: 300,
  landMs: SUPER_STEAL_MS - riseMs - fuseMs - strikeMs,
} as const;

/**
 * O começo de cada fase, desde o começo da batida; `lockAt` é o encaixe dos Ases, `impactAt` o golpe e `arriveAt` a chegada da carta roubada
 * aos Bônus de quem roubou.
 */
export const SUPER_STEAL_AT = {
  fuseAt: riseMs,
  lockAt: riseMs + Math.round(fuseMs * LOCK_AT),
  strikeAt: riseMs + fuseMs,
  impactAt: riseMs + fuseMs + strikeMs,
  arriveAt: riseMs + fuseMs + strikeMs + travelMs,
} as const;

/**
 * Os sons de dentro da animação, desde o começo da batida (o sopro da carta é o da batida, `cueOf`): a fusão, que desliza até o encaixe, e o
 * pouso, que bate `dropMs` depois de começar, quando a carta roubada chega.
 */
export function superStealCues(): { cue: Cue; atMs: number }[] {
  return [
    { cue: 'fusao', atMs: SUPER_STEAL_AT.lockAt - SUPER_STEAL_MOTION.glideMs },
    { cue: 'pouso', atMs: SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs },
  ];
}
