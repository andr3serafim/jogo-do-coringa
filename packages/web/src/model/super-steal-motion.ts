// Os instantes da Lâmina, a animação do Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1, §8 e §8.1, D10 e D11). Puro: sem React nem DOM. A
// soma das fases é o `SUPER_STEAL_MS` do protocolo, que dá a folga do relógio; quem desenha é `ui/anim/SuperStealMoment.tsx`, dos dois lados.
import { SUPER_STEAL_MS } from '@coringa/protocol';
import type { Cue } from './sound.ts';
import { TABLE_MOTION } from './table-motion.ts';

/**
 * As fases, em ms, na ordem (D11, 3ª rodada do autor: o Carrossel):
 *
 * - `riseMs`: os 2 Ases sobem da mão, lado a lado (não tão lento: a mola da mesa, `landAfterMs`).
 * - `fuseMs`: a fusão, em 4 tempos. `spinMs`: dão 2 voltas um em volta do outro, num carrossel (o da frente cresce, o de trás fica atrás),
 *   muito rápido. `apartMs`: afastam, sem pressa. `collideMs`: colidem, acelerando: o segundo some no primeiro, que ganha a borda de ouro e
 *   o selo S+, e a mesa treme (`shakePx`, `shakeMs`). `holdMs`: o selo assenta (sem luz).
 * - `strikeMs`: a carta fundida voa em arco até o alvo, acelerando, e bate: o raio estala no ponto do golpe. No fim dela, a mesa muda
 *   (`impactAtMs` da batida).
 * - `landMs`: a viagem (`travelMs`): a carta roubada atravessa a mesa num voo próprio até os Bônus de quem roubou, e o Ás fundido vai ao
 *   cemitério.
 */
const riseMs = TABLE_MOTION.landAfterMs;
const spinMs = 360;
const apartMs = 280;
const collideMs = 110;
const holdMs = 120;
const fuseMs = spinMs + apartMs + collideMs + holdMs;
const strikeMs = 250;
const travelMs = 800;
/**
 * `glideMs`: o som da fusão desliza tanto antes da colisão (as 2 notas viram uma), para o brilho dele bater junto do selo sem passar do teto
 * dos sons. `shakePx` e `shakeMs`: o tremor moderado da mesa na colisão dos Ases.
 */
export const SUPER_STEAL_MOTION = {
  riseMs,
  fuseMs,
  spinMs,
  apartMs,
  collideMs,
  holdMs,
  strikeMs,
  travelMs,
  glideMs: 340,
  shakePx: 6,
  shakeMs: 300,
  landMs: SUPER_STEAL_MS - riseMs - fuseMs - strikeMs,
} as const;

/**
 * O começo de cada fase, desde o começo da batida: `fuseAt` é o giro, `apartAt` o afastar, `collideAt` a corrida da colisão e `lockAt` o
 * encontro (o selo e o tremor); `impactAt` é o golpe e `arriveAt` a chegada da carta roubada aos Bônus de quem roubou.
 */
export const SUPER_STEAL_AT = {
  fuseAt: riseMs,
  apartAt: riseMs + spinMs,
  collideAt: riseMs + spinMs + apartMs,
  lockAt: riseMs + spinMs + apartMs + collideMs,
  strikeAt: riseMs + fuseMs,
  impactAt: riseMs + fuseMs + strikeMs,
  arriveAt: riseMs + fuseMs + strikeMs + travelMs,
} as const;

/**
 * Os sons de dentro da animação, desde o começo da batida (o sopro da carta é o da batida, `cueOf`): a fusão, que desliza até a colisão, e o
 * pouso, que bate `dropMs` depois de começar, quando a carta roubada chega.
 */
export function superStealCues(): { cue: Cue; atMs: number }[] {
  return [
    { cue: 'fusao', atMs: SUPER_STEAL_AT.lockAt - SUPER_STEAL_MOTION.glideMs },
    { cue: 'pouso', atMs: SUPER_STEAL_AT.arriveAt - TABLE_MOTION.dropMs },
  ];
}
