// Os instantes finos do Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Web"): a abertura, o giro, a trava, a revelação e a
// entrega. Os tempos que o relógio e o Bot esperam (`SLOT_*_MS`) moram no protocolo; estes ficam dentro deles, e um teste amarra o fim
// de cada um às constantes de lá. A cena, o palco, os sons e a vibração leem daqui; o CSS só lê a cadência por variável. Puro: sem React
// nem DOM.
//
// A web não decide nada do sorteio: a carta, a pool e a quina vêm do evento `LuckSlotDrawn`. O rolo só desenha uma ordem determinística
// das cartas da pool que termina na sorteada, a mesma nos dois aparelhos.
import { buildDeck, nextInt, seedRng, shuffle, type Card, type GameEvent, type RulesConfig } from '@coringa/engine';

/** O evento do sorteio do Slot. */
export type LuckSlotDrawnEvent = Extract<GameEvent, { type: 'LuckSlotDrawn' }>;

/**
 * A abertura, em ms desde o começo da batida: as 5 cartas da quina pulsam uma a uma (`pulseStepMs` entre elas, `pulseMs` cada pulso; o da
 * quinta acaba antes da cortina), o feixe sai da quina, a cortina sobe, a moldura abre como portal e o GIRAR aparece (`buttonAt`, o fim de
 * `SLOT_INTRO_MS`).
 */
export const SLOT_INTRO_AT = { pulseStepMs: 160, pulseMs: 440, beamAt: 800, curtainAt: 1_100, frameOpenAt: 1_200, buttonAt: 1_600 } as const;

/**
 * O giro da numérica, em ms desde o clique (`SLOT_SPIN_MS`): rápido até `fastEnd`, desacelera carta a carta até `decelEnd`, pausa quase
 * alinhada até `pauseEnd`, passa do ponto, volta e trava em `lockAt`, cresce e brilha até `revealEnd`, o número voa ao contador
 * (`flyEnd`), o contador conta (`countEnd`) e a batida acaba (`end`). O suspense mora no fim (prévia do autor, 2026-12-21): a desaceleração
 * longa, as últimas cartas passando devagar, uma a uma, e a hesitação do quase-acerto antes de passar do ponto.
 */
export const SLOT_AT = { fastEnd: 1_100, decelEnd: 3_400, pauseEnd: 4_000, lockAt: 4_400, revealEnd: 5_000, flyEnd: 5_450, countEnd: 5_900, end: 6_000 } as const;

/**
 * O giro da especial (`SLOT_SPIN_MS + SLOT_SPECIAL_EXTRA_MS`): a pausa e a revelação em câmera lenta. "CARTA ESPECIAL!" carimba em
 * `lockAt`, e "USE AGORA!" entra em `revealEnd`, com o voo da carta à zona de uso até `flyEnd`.
 */
export const SLOT_SPECIAL_AT = { fastEnd: 1_100, decelEnd: 3_400, pauseEnd: 4_300, lockAt: 4_700, revealEnd: 5_600, flyEnd: 6_300, end: 6_600 } as const;

/** Com movimento reduzido, sem giro: a carta aparece num esmaecer (`fadeMs`), a entrega é direta, e a batida acaba em `end`. */
export const SLOT_REDUCED = { fadeMs: 1_000, end: 2_000 } as const;

/**
 * O rolo: quantas cartas passam (`cards`), quantas desaceleram uma a uma no fim (`decelCards`), o quanto a pausa fica antes do alinhamento
 * (`nearMiss`, em cartas), o quanto passa do ponto (`overshoot`) e a aceleração do clique (`accelMs`).
 */
export const REEL = { cards: 30, decelCards: 12, nearMiss: 0.15, overshoot: 0.2, accelMs: 150 } as const;

/** A vibração (`navigator.vibrate`): o GIRAR, cada carta da desaceleração e a especial. */
export const SLOT_HAPTICS = { lever: 15, tick: 8, special: [60, 40, 90] } as const;

/**
 * As velas e as luzes da moldura: elementos pequenos, só opacidade. Acendem uma por vez, num passo global de `stepMs` (entre todas, uma troca
 * por passo: ≤ 3 por segundo), e ficam acesas até a moldura fechar.
 */
export const SLOT_LIGHTS = { candles: 4, lights: 12, stepMs: 350 } as const;

/** Quando a `i`-ésima (0, 1, …) acende, em ms desde o começo da batida: primeiro as velas, depois as luzes, a partir de `frameOpenAt`. */
export function lightOnAt(i: number): number {
  return SLOT_INTRO_AT.frameOpenAt + i * SLOT_LIGHTS.stepMs;
}

export type SlotTimes = typeof SLOT_AT | typeof SLOT_SPECIAL_AT;

/** Os instantes do giro: a numérica ou a especial. */
export const slotTimes = (special: boolean): SlotTimes => (special ? SLOT_SPECIAL_AT : SLOT_AT);

/**
 * A ordem do rolo: embaralhamentos da pool, com a semente do próprio evento, até `length` posições, parando na sorteada. Devolve
 * `length + 1` ids: a posição `length − 1` é a sorteada, e a última é a fração de baixo. Com outra carta na pool, as duas vizinhas da
 * sorteada são outras, para o rolo não parecer parar antes nem depois.
 */
export function reelOrder(event: LuckSlotDrawnEvent, length: number = REEL.cards): string[] {
  const { card } = event;
  const pool = event.pool.length > 0 ? event.pool : [card.id];
  const rng = seedRng(`slot|${event.player}|${event.row}|${event.value}|${card.id}|${event.pool.join(',')}`);
  const ids: string[] = [];
  while (ids.length < length + 1) ids.push(...shuffle(rng, pool));
  ids.length = length + 1;
  ids[length - 1] = card.id;
  const others = pool.filter((id) => id !== card.id);
  if (others.length > 0) {
    for (const at of [length - 2, length]) {
      if (at >= 0 && ids[at] === card.id) ids[at] = others[nextInt(rng, others.length)]!;
    }
  }
  return ids;
}

/**
 * As faces das cartas do rolo, pelo baralho da config: os ids da pool são do baralho, e o cemitério de antes pode já não ter a carta (o 2º
 * Slot do passo). Um id fora do baralho (não acontece: a pool vem do mesmo baralho) fica de fora.
 */
export function poolCards(ids: readonly string[], config: RulesConfig): Card[] {
  const deck = new Map(buildDeck(config).map((card) => [card.id, card] as const));
  return ids.flatMap((id) => {
    const card = deck.get(id);
    return card ? [card] : [];
  });
}

/** A velocidade constante do giro rápido (cartas por ms), para chegar a `stop − decelCards` em `fastEnd` depois da aceleração. */
function fastSpeed(stop: number, times: SlotTimes): number {
  return Math.max(0, stop - REEL.decelCards) / (times.fastEnd - REEL.accelMs / 2);
}

/**
 * O expoente da desaceleração `1 − (1 − u)^n`: a inclinação dela no começo é `n`, então com `n = v·T/D` (a velocidade do giro rápido, a
 * duração e a distância da desaceleração) a velocidade segue contínua em `fastEnd`, sem tranco. Com as constantes de hoje, n ≈ 3,2. Nunca
 * abaixo de 1 (só num rolo mais curto que `decelCards`): abaixo disso a curva aceleraria no fim, em vez de frear.
 */
function decelPower(stop: number, times: SlotTimes): number {
  const distance = stop - REEL.nearMiss - Math.max(0, stop - REEL.decelCards);
  return Math.max(1, (fastSpeed(stop, times) * (times.decelEnd - times.fastEnd)) / distance);
}

/**
 * Quantas cartas o rolo já andou em `t` (ms desde o giro), fracionário: acelera em `accelMs`, gira constante até `fastEnd` (onde faltam
 * `decelCards`), desacelera numa curva de saída com a velocidade contínua (`decelPower`) até `stop − nearMiss` em `decelEnd`, pausa quase
 * alinhado, passa até `stop + overshoot` no meio entre `pauseEnd` e `lockAt`, volta e assenta em `stop` na trava. `stop` é a posição da
 * sorteada (`length − 1` de `reelOrder`).
 */
export function reelOffset(t: number, stop: number, special: boolean): number {
  const times = slotTimes(special);
  const base = Math.max(0, stop - REEL.decelCards);
  if (t <= 0) return 0;
  if (t < times.fastEnd) {
    const v = fastSpeed(stop, times);
    return t < REEL.accelMs ? (v * t * t) / (2 * REEL.accelMs) : base - v * (times.fastEnd - t);
  }
  const near = stop - REEL.nearMiss;
  if (t < times.decelEnd) {
    const u = (t - times.fastEnd) / (times.decelEnd - times.fastEnd);
    return base + (near - base) * (1 - (1 - u) ** decelPower(stop, times));
  }
  if (t < times.pauseEnd) return near;
  if (t >= times.lockAt) return stop;
  // Passa do ponto e volta: sobe até o pico no meio, desce e assenta na trava.
  const peak = stop + REEL.overshoot;
  const half = (times.lockAt - times.pauseEnd) / 2;
  const u = t - times.pauseEnd;
  if (u <= half) return peak - (peak - near) * (1 - u / half) ** 2;
  const q = (u - half) / half;
  return stop + REEL.overshoot * (1 - q * q * (3 - 2 * q));
}

/**
 * Os instantes (ms desde o giro) em que cada carta antes da sorteada cruza o centro: as cartas 1 … `stop − 1`. Na desaceleração os
 * intervalos crescem, carta a carta (os cliques e a vibração). A sorteada fica com a trava.
 */
export function reelTicks(stop: number, special: boolean): number[] {
  const times = slotTimes(special);
  const v = fastSpeed(stop, times);
  const base = Math.max(0, stop - REEL.decelCards);
  const near = stop - REEL.nearMiss;
  const n = decelPower(stop, times);
  const ticks: number[] = [];
  for (let k = 1; k < stop; k++) {
    if (k <= base) {
      // Na aceleração, `v·t²/(2·accelMs)`; depois, constante até `fastEnd`.
      const accelEnd = (v * REEL.accelMs) / 2;
      ticks.push(k <= accelEnd ? Math.sqrt((2 * k * REEL.accelMs) / v) : times.fastEnd - (base - k) / v);
    } else {
      const u = 1 - (1 - (k - base) / (near - base)) ** (1 / n);
      ticks.push(times.fastEnd + u * (times.decelEnd - times.fastEnd));
    }
  }
  return ticks;
}

export type SlotStage = 'spinning' | 'decel' | 'pause' | 'lock' | 'reveal' | 'deliver' | 'done';

/** O estágio do giro em `t` (ms desde o giro). Com movimento reduzido, sem giro: a revelação esmaece e a entrega é direta. */
export function slotStage(t: number, special: boolean, reduced: boolean): SlotStage {
  if (reduced) return t < SLOT_REDUCED.fadeMs ? 'reveal' : t < SLOT_REDUCED.end ? 'deliver' : 'done';
  const times = slotTimes(special);
  if (t < times.fastEnd) return 'spinning';
  if (t < times.decelEnd) return 'decel';
  if (t < times.pauseEnd) return 'pause';
  if (t < times.lockAt) return 'lock';
  if (t < times.revealEnd) return 'reveal';
  if (t < times.end) return 'deliver';
  return 'done';
}

/**
 * O alvo do toque (ou do Esc) no giro, em ms desde o giro: antes da trava, a trava; antes do fim da revelação, a entrega; depois, `null`
 * (o toque não faz nada). Vale só no aparelho de quem tocou e nunca muda o resultado.
 */
export function slotSkipTo(t: number, special: boolean): number | null {
  const times = slotTimes(special);
  if (t < times.lockAt) return times.lockAt;
  if (t < times.revealEnd) return times.revealEnd;
  return null;
}

/** O valor de `data-slot-estagio`: um vocabulário só para o DOM. */
export type SlotDomStage = 'abrindo' | 'esperando' | 'girando' | 'revelada' | 'entrega';

const DOM_STAGE: Record<SlotStage, SlotDomStage> = {
  spinning: 'girando',
  decel: 'girando',
  pause: 'girando',
  lock: 'revelada',
  reveal: 'revelada',
  deliver: 'entrega',
  done: 'entrega',
};

/** O estágio do DOM: a abertura, a espera do GIRAR e, no giro, o de `slotStage`. */
export function domStage(player: 'intro' | 'wait' | 'spin', t: number, special: boolean, reduced: boolean): SlotDomStage {
  if (player === 'intro') return 'abrindo';
  if (player === 'wait') return 'esperando';
  return DOM_STAGE[slotStage(t, special, reduced)];
}

/**
 * Os tempos de dentro da cena desenhada (a roleta), em ms: o feixe que sai da quina (`beamMs` para crescer, `beamOutMs` para sumir depois
 * de a moldura abrir), o portal que abre (`portalMs`), a moldura que fecha sob a cortina (`closeMs`, terminando quando ela desce), o tremor
 * da trava (`shakeMs`; o da especial, `specialShakeMs`, e a oscilação dele, `wobblePerMs`, em radianos por ms), o crescer da carta
 * revelada (`growMs`; o da especial, `specialGrowMs`), a saída dela na entrega (`heroOutMs`), o giro do anel de runas e dos raios
 * (`ringDegPerMs`, `raysDegPerMs`, em graus por ms), o carimbo que bate (`stampMs`), a explosão da especial (`burstMs`), o atraso de cada
 * rastro do voo (`trailStaggerMs`) e o pulso do GIRAR (`pulseMs`, um ciclo, só `scale`). Quase todos são lidos pelo relógio da cena, no
 * JavaScript; o `pulseMs` chega ao CSS pelo `SlotControl`, por variável. Nenhum mora no CSS.
 */
export const SLOT_SCENE = {
  beamMs: 260,
  beamOutMs: 360,
  portalMs: 420,
  closeMs: 220,
  shakeMs: 180,
  specialShakeMs: 320,
  wobblePerMs: 0.11,
  growMs: 320,
  specialGrowMs: 576,
  heroOutMs: 180,
  ringDegPerMs: 0.06,
  raysDegPerMs: 0.018,
  stampMs: 220,
  burstMs: 700,
  trailStaggerMs: 45,
  pulseMs: 1_100,
} as const;

/** Quando a moldura começa a fechar, em ms desde o giro: termina na descida da cortina (`curtainDownAt`), com a entrega à vista. */
export function frameCloseAt(special: boolean, reduced: boolean): number {
  const curtainDownAt = reduced ? SLOT_REDUCED.fadeMs : slotTimes(special).revealEnd;
  return Math.max(0, curtainDownAt - SLOT_SCENE.closeMs);
}

/**
 * Quantas velas e luzes acendem, somadas, com `lit` já acesas em `beatMs` (ms desde o começo da batida) e a última acesa em `lastAt` (no
 * relógio da tela): a próxima só acende no `lightOnAt` dela e a um passo global da anterior, nunca duas no mesmo quadro (a cena que monta
 * atrasada, ou o pulo que leva ao GIRAR, não acende várias de uma vez).
 */
export function nextLit(lit: number, beatMs: number, now: number, lastAt: number): number {
  const total = SLOT_LIGHTS.candles + SLOT_LIGHTS.lights;
  if (lit >= total || beatMs < lightOnAt(lit) || now - lastAt < SLOT_LIGHTS.stepMs) return lit;
  return lit + 1;
}
