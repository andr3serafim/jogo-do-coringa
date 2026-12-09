// O portão de fotossensibilidade da cinemática do Juízo Final (spec 2026-12-09 §7). Recebe a luminância de cada quadro do vídeo
// (a tela toda e uma grade 3 × 3), simula o que a tela mostra (o vídeo, a inversão do palco na janela declarada, as trocas da
// cortina fora do vídeo) e reprova o vídeo que pisca. Puro: roda no Node (a renderização) e nos testes.
//
// - Troca: uma variação de 0,1 ou mais, numa direção, em que o lado escuro fica abaixo de 0,8 (o limiar de flash das WCAG).
//   Oscilações menores que 0,1 não contam e não quebram a subida ou a descida em curso.
// - Reprova: mais de 3 trocas numa janela de 1 s (as do vídeo numa região, mais o liga e o desliga da inversão, mais as de fora);
//   um salto de mais de 0,25 entre quadros seguidos (as bordas da inversão são o liga e o desliga, contados à parte); a chama
//   apagada em volta da inversão (inverter uma tela escura daria um clarão; o vídeo e o timer da inversão podem andar alguns
//   quadros descolados).
// - A trava de flash pode pular a inversão (outra cena inverteu há menos de 2 s): o vídeo também tem que passar sem ela.

/** A luminância relativa (0 a 1) de um quadro: a média da tela toda e a de cada célula da grade 3 × 3, em ordem de leitura. */
export interface FrameLuma {
  whole: number;
  cells: readonly number[];
}

export interface GateInput {
  fps: number;
  /** Cada quadro como o vídeo é e como fica com o `invert(1)` do palco. */
  frames: readonly { plain: FrameLuma; inverted: FrameLuma }[];
  /** A inversão do palco, em ms desde o começo do vídeo; `null` se a cena não inverte. */
  inversion: { atMs: number; holdMs: number } | null;
  /** As trocas da tela fora do vídeo (a cortina cheia que sobe, que passa à de baixo do placar, que desce), em ms desde o começo dele. */
  outsideSwitchesMs: readonly number[];
}

export interface GateReport {
  ok: boolean;
  problems: string[];
  /** As trocas da tela toda, com a inversão: as do vídeo, o liga e o desliga e as de fora, em ordem. */
  transitionsMs: number[];
}

const TRANSITION = 0.1;
const DARK_LIMIT = 0.8;
const MAX_JUMP = 0.25;
const MAX_PER_SECOND = 3;
const LIT_FLAME = 0.25;
/** Quanto o vídeo pode estar atrás da cena quando a inversão chega: 1/24 s de tolerância do acerto, mais a do decodificador. */
const SYNC_SLACK_MS = 125;

const REGIONS = ['tela', ...Array.from({ length: 9 }, (_, i) => `célula ${i + 1}`)];

const valueOf = (luma: FrameLuma, region: number): number => (region === 0 ? luma.whole : luma.cells[region - 1]!);
const round = (x: number) => Math.round(x * 100) / 100;

/**
 * Os instantes das trocas de uma série, em quadros. Segue a subida ou a descida em curso a partir do extremo oposto; uma volta
 * de 0,1 ou mais a partir do extremo é uma troca. `resets` são os quadros em que a conta recomeça (as bordas da inversão).
 */
function transitionFrames(series: readonly number[], resets: ReadonlySet<number>): number[] {
  const found: number[] = [];
  let trend = 0;
  let low = series[0] ?? 0;
  let high = low;
  series.forEach((v, i) => {
    if (i === 0) return;
    if (resets.has(i)) {
      trend = 0;
      low = high = v;
      return;
    }
    if (trend >= 0 && v > high) high = v;
    if (trend <= 0 && v < low) low = v;
    const rose = trend <= 0 && v - low >= TRANSITION;
    const fell = trend >= 0 && high - v >= TRANSITION;
    if (rose) {
      if (Math.min(v, low) < DARK_LIMIT) found.push(i);
      trend = 1;
      high = v;
    } else if (fell) {
      if (Math.min(v, high) < DARK_LIMIT) found.push(i);
      trend = -1;
      low = v;
    }
  });
  return found;
}

/** A janela de 1 s com mais trocas: o começo dela e quantas há. */
function busiestSecond(timesMs: readonly number[]): { fromMs: number; count: number } {
  const sorted = [...timesMs].sort((a, b) => a - b);
  let best = { fromMs: 0, count: 0 };
  sorted.forEach((t, i) => {
    let count = 0;
    for (let j = i; j < sorted.length && sorted[j]! < t + 1000; j++) count++;
    if (count > best.count) best = { fromMs: t, count };
  });
  return best;
}

/** Confere uma das duas sequências (com a inversão, ou sem ela). */
function checkSequence(input: GateInput, inversion: GateInput['inversion'], label: string): { problems: string[]; transitionsMs: number[] } {
  const { fps, frames } = input;
  const msOf = (frame: number) => (frame * 1000) / fps;
  const inverted = (frame: number) => inversion !== null && msOf(frame) >= inversion.atMs && msOf(frame) < inversion.atMs + inversion.holdMs;
  const borders = new Set<number>();
  frames.forEach((_, i) => {
    if (i > 0 && inverted(i) !== inverted(i - 1)) borders.add(i);
  });
  const switches = [...input.outsideSwitchesMs, ...(inversion ? [inversion.atMs, inversion.atMs + inversion.holdMs] : [])];
  const problems: string[] = [];
  let wholeTransitions: number[] = [];

  REGIONS.forEach((name, region) => {
    const shown = frames.map((f, i) => valueOf(inverted(i) ? f.inverted : f.plain, region));
    const times = [...transitionFrames(shown, borders).map(msOf), ...switches];
    if (region === 0) wholeTransitions = [...times].sort((a, b) => a - b);
    const busiest = busiestSecond(times);
    if (busiest.count > MAX_PER_SECOND) {
      problems.push(`${label}${name}: ${busiest.count} trocas em 1 s a partir de ${Math.round(busiest.fromMs)} ms`);
    }
    for (let i = 1; i < shown.length; i++) {
      const jump = Math.abs(shown[i]! - shown[i - 1]!);
      if (jump > MAX_JUMP && !borders.has(i)) {
        problems.push(`${label}${name}: salto de ${round(jump)} no quadro ${i} (${Math.round(msOf(i))} ms)`);
      }
    }
  });

  if (inversion !== null) {
    // O vídeo e o timer da inversão não andam colados: o vídeo pode estar um pouco atrás da cena quando o palco inverte, e o
    // timer pode disparar atrasado. A chama tem de estar acesa em toda a inversão, com `SYNC_SLACK_MS` de folga dos dois lados.
    const from = inversion.atMs - SYNC_SLACK_MS;
    const to = inversion.atMs + inversion.holdMs + SYNC_SLACK_MS;
    const around = frames.map((f, i) => ({ i, lit: f.plain.whole })).filter(({ i }) => msOf(i) >= from && msOf(i) <= to);
    const dark = around.length === 0 ? [{ i: -1, lit: 0 }] : around.filter(({ lit }) => lit < LIT_FLAME);
    if (dark.length > 0) {
      const at = dark.map(({ i }) => i).join(', ');
      problems.push(`${label}a chama não está acesa em volta da inversão (quadros ${at}; mínimo ${LIT_FLAME} de ${from} a ${to} ms)`);
    }
  }
  return { problems, transitionsMs: wholeTransitions };
}

export function checkFlashes(input: GateInput): GateReport {
  const main = checkSequence(input, input.inversion, '');
  const problems = [...main.problems];
  if (input.inversion !== null) problems.push(...checkSequence(input, null, 'sem inversão: ').problems);
  return { ok: problems.length === 0, problems, transitionsMs: main.transitionsMs };
}
