// O sorteio da iniciativa: antes da rodada 1, a espada do placar sobe para a frente da mesa, gira sobre a roda de duas metades (a sua e a do
// oponente) e a ponta para em quem começa com a iniciativa; depois ela desce e crava no retrato dele, onde mora. O sorteio é o do motor
// (`createGame`, meio a meio), que já chegou na `view`: a cena só o mostra. Puro: os instantes, o giro e as contas da espada; quem desenha é
// `ui/draw/InitiativeDraw.tsx`.
import { INITIATIVE_DRAW_MS } from '@coringa/protocol';
import type { Cue } from './sound.ts';

export type DrawSide = 'voce' | 'oponente';

/** Os instantes (`…At`) e as durações (`…Ms`), em ms desde que a cena aparece. */
export const DRAW = {
  /** O véu escurece a mesa e a espada sai do placar para a frente da tela. */
  veilMs: 300,
  riseMs: 760,
  /** A roda abre por baixo dela, e as placas com os nomes batem na borda. */
  wheelAt: 280,
  wheelMs: 460,
  plateAt: 580,
  plateMs: 240,
  askAt: 460,
  askMs: 260,
  /** O giro: o recuo (`windMs`), a largada e a freada até `stopAt`; depois, o tranco da ponta que assenta. */
  spinAt: 920,
  windMs: 260,
  stopAt: 4_000,
  settleMs: 200,
  /** O resultado: a metade de quem ganhou acende, a outra apaga, e a fita diz quem é. */
  verdictAt: 4_030,
  verdictMs: 280,
  /** A espada desce ao retrato enquanto a roda e o véu saem. */
  leaveAt: 4_880,
  leaveMs: 380,
  flightMs: 820,
  total: INITIATIVE_DRAW_MS,
} as const;

/** Com movimento reduzido: um quadro parado, com a ponta já no resultado. */
export const DRAW_REDUCED_MS = 2_400;

/** As tachas da borda, uma a cada tanto, com a primeira a meio caminho: nenhuma cai em cima da linha das metades. */
export const PIN_STEP = 15;
/** As voltas inteiras, antes da que decide (o autor, 2026-12-29: "um pouco mais de vezes", sem exagero; eram 3). */
const FULL_TURNS = 5;
const WIND_DEG = 26;
const KICK_DEG = 2.6;
/** A largada toma esta fração do giro. */
const LAUNCH = 0.06;
/**
 * A freada soma duas (o autor, 2026-12-29: "começar rápido, diminuindo a velocidade para dar um pouco de suspense"): a do embalo, que é quase
 * toda a velocidade do começo e some cedo, e a de um atrito constante, que sobra no fim. Com ela, a última meia-volta, pela metade de quem
 * perde, dura uns 0,7 s, e a ponta cruza a linha já quase parada.
 */
const BRAKE = { rush: 0.8, power: 3 } as const;

/** Um número em [0, 1) tirado do texto: o mesmo nos dois lados da mesa (o código da sala e o número da partida). */
export function unitFrom(text: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16_777_619);
  hash = Math.imul(hash ^ (hash >>> 15), 2_246_822_507);
  hash = Math.imul(hash ^ (hash >>> 13), 3_266_489_909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

export interface Spin {
  /** O sentido: 1, o do relógio. */
  turn: 1 | -1;
  /** Onde a ponta para, em graus desde o alto (0, o oponente; 180, você), contadas as voltas. */
  end: number;
}

/**
 * Onde a espada para. A ponta sempre acaba de cruzar a linha para o lado de quem ganhou (de 24 a 42 graus depois dela): o fim fica em suspenso,
 * nunca em dúvida, e a lâmina não cobre o rosto. Só a sobra e o sentido variam com o `seed`; o lado é o do motor.
 */
export function drawSpin(winner: DrawSide, seed: string): Spin {
  const turn = unitFrom(`${seed}/sentido`) < 0.5 ? 1 : -1;
  const line = winner === 'voce' ? 90 : 270;
  return { turn, end: turn * (FULL_TURNS * 360 + line + 24 + unitFrom(`${seed}/sobra`) * 18) };
}

const SPIN_MS = DRAW.stopAt - DRAW.spinAt - DRAW.windMs;
/** Na freada, a velocidade (1 no pico) e o que falta andar, com `left` do tempo dela por passar. */
const braking = (left: number): number => BRAKE.rush * left ** BRAKE.power + (1 - BRAKE.rush) * left;
const ahead = (left: number): number => (1 - LAUNCH) * ((BRAKE.rush * left ** (BRAKE.power + 1)) / (BRAKE.power + 1) + ((1 - BRAKE.rush) * left ** 2) / 2);
const AREA = LAUNCH / 2 + ahead(1);

/** Quanto do giro já foi, de 0 a 1: a velocidade sobe reta na largada e cai na freada até zero. */
function spun(s: number): number {
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  if (s < LAUNCH) return (s * s) / (2 * LAUNCH) / AREA;
  return 1 - ahead((1 - s) / (1 - LAUNCH)) / AREA;
}

/** A espada chega deitada sobre a linha das metades: antes do giro, a ponta não é de ninguém. */
export const restDeg = ({ turn }: Spin): number => turn * 90;

/** O ângulo da ponta em `ms` da cena, da espada pousada na roda em diante. */
export function angleAt(spin: Spin, ms: number): number {
  const { turn, end } = spin;
  const wind = (ms - DRAW.spinAt) / DRAW.windMs;
  const rest = restDeg(spin);
  if (wind <= 0) return rest;
  if (wind < 1) return rest - turn * WIND_DEG * Math.sin((wind * Math.PI) / 2);
  const from = rest - turn * WIND_DEG;
  const peak = end + turn * KICK_DEG;
  if (ms <= DRAW.stopAt) return from + (peak - from) * spun((ms - DRAW.spinAt - DRAW.windMs) / SPIN_MS);
  const back = Math.min(1, (ms - DRAW.stopAt) / DRAW.settleMs);
  return peak + (end - peak) * (1 - (1 - back) ** 3);
}

/** A velocidade em `ms`, de 0 a 1 (1, a maior do giro): a força do rastro. */
export function speedAt(ms: number): number {
  const s = (ms - DRAW.spinAt - DRAW.windMs) / SPIN_MS;
  if (s <= 0 || s >= 1) return 0;
  return s < LAUNCH ? s / LAUNCH : braking((1 - s) / (1 - LAUNCH));
}

/** Cada tacha que a ponta cruza: quando, e qual (0 a 23, a partir do alto, no sentido do relógio). */
export function pinHits(spin: Spin): { at: number; pin: number }[] {
  const hits: { at: number; pin: number }[] = [];
  const cell = (deg: number) => Math.floor(deg / PIN_STEP - 0.5);
  let before = cell(angleAt(spin, DRAW.spinAt + DRAW.windMs));
  for (let ms = DRAW.spinAt + DRAW.windMs; ms <= DRAW.stopAt; ms += 1) {
    const now = cell(angleAt(spin, ms));
    if (now === before) continue;
    // A borda cruzada: a de cima da célula, na subida; a de baixo, na descida.
    const pin = spin.turn === 1 ? now : now + 1;
    hits.push({ at: ms, pin: ((pin % 24) + 24) % 24 });
    before = now;
  }
  return hits;
}

/** Os tiques que se ouvem: na parte rápida, um a cada 46 ms no máximo (mais que isso vira zumbido). */
export function spinTicks(spin: Spin): { at: number; speed: number }[] {
  const ticks: { at: number; speed: number }[] = [];
  let last = -Infinity;
  for (const { at } of pinHits(spin)) {
    if (at - last < 46) continue;
    ticks.push({ at, speed: speedAt(at) });
    last = at;
  }
  return ticks;
}

/** As pistas de som, cada uma no instante dela. A da espada é a de sempre: ela crava 800 ms depois, junto do pouso. */
export const drawCues = (winner: DrawSide, spin: Spin): readonly { at: number; cue: Cue }[] => [
  { at: 0, cue: 'sorteio-sobe' },
  { at: DRAW.spinAt + DRAW.windMs, cue: 'sorteio-giro' },
  ...spinTicks(spin).map(({ at, speed }) => ({ at, cue: speed > 0.1 ? ('sorteio-tique' as const) : ('sorteio-tique-lento' as const) })),
  { at: DRAW.stopAt, cue: winner === 'voce' ? 'sorteio-seu' : 'sorteio-dele' },
  { at: DRAW.leaveAt, cue: 'espada' },
];

export const DRAW_TITLE = 'Quem leva a iniciativa?';
export const DRAW_HINT = 'A ponta da espada decide';
export const DRAW_SKIP = 'Toque para pular';
export const drawVerdict = (winner: DrawSide, opponent: string): { title: string; reason: string } =>
  winner === 'voce'
    ? { title: 'A iniciativa é sua!', reason: 'Você escolhe: atacar primeiro ou defender' }
    : { title: `${opponent} leva a iniciativa`, reason: 'É quem escolhe: atacar primeiro ou defender' };
