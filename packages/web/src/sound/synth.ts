// O sintetizador dos sons (Fase C, fatia 1). Só entra por `import()` dinâmico, depois do primeiro gesto (ver `controller.ts`),
// e por isso mora num chunk à parte. Tudo sai de código: osciladores, ruído filtrado e envelopes curtos do Web Audio, sem
// arquivo de áudio e sem licença a conferir. Cada pista é uma receita de poucas vozes (um tom ou uma rajada de ruído); todas
// passam por um volume geral moderado e por um compressor que faz de limitador, então nada fura o teto.
//
// Os sons premium (spec 2026-12-09-sons-premium §5.3): as receitas ganham um terceiro bloco, a amostra gravada (`sample`, do banco que
// chega depois, `setBank`); cada `play` sorteia um desvio pequeno de altura e de volume (nunca do instante, que segue a animação); e
// toda pista manda um pouco de si à sala compartilhada (`space.ts`), pelo envio dela (`SEND`).
import { HEAL_MOTION } from '../model/heal-motion.ts';
import { DRAW } from '../model/initiative-draw.ts';
import { INTRO } from '../model/intro.ts';
import { SCENE_MOMENTS } from '../model/scene-moments.ts';
import { REEL, SLOT_AT, reelTicks } from '../model/slot-motion.ts';
import { SUPER_STEAL_MOTION } from '../model/super-steal-motion.ts';
import { ROW_EXIT, TABLE_MOTION } from '../model/table-motion.ts';
import type { Cue } from '../model/sound.ts';
import type { BankName, SampleBank } from './bank.ts';
import type { Synth } from './controller.ts';
import { createSpace } from './space.ts';

export { bankUrls, loadBank } from './bank.ts';

/** Volume geral, antes do limitador. */
const MASTER_GAIN = 0.8;
/** O "zero" dos envelopes: uma rampa exponencial não chega a 0 de verdade. */
const SILENCE = 0.0001;
/** Subida padrão até o pico, em s: curta, mas sem o clique de um degrau. */
const ATTACK = 0.005;
/** O ruído branco é um buffer só, repetido; cada rajada começa num ponto diferente dele. */
const NOISE_SECONDS = 0.5;

/** O que toda voz tem: quando começa, quanto dura, quão alto fica e por onde passa a frequência. */
interface Voice {
  /** Atraso em relação ao instante da pista, em s. */
  at?: number;
  /** Duração, em s: o envelope sobe até o pico e desce a quase zero nela. */
  length: number;
  /** Volume do pico (0 a 1, por voz). */
  peak: number;
  /** Subida até o pico, em s. */
  attack?: number;
  /** Frequência em Hz no começo (a do oscilador; no ruído, a de corte do filtro). */
  from: number;
  /** Frequência no fim; sem ela a frequência fica parada. */
  to?: number;
}

interface ToneSpec extends Voice {
  wave: OscillatorType;
}

interface NoiseSpec extends Voice {
  filter: BiquadFilterType;
  /** Ressonância do filtro; padrão 1. */
  q?: number;
}

/** Uma amostra gravada: uma variação sorteada do banco, tocada inteira (ou até `length`). Sem banco carregado, ela não soa. */
interface SampleSpec {
  bank: BankName;
  /** Atraso em relação ao instante da pista, em s. */
  at?: number;
  /** Volume (0 a 1, por voz). */
  peak: number;
  /** Velocidade (e altura) da gravação; padrão 1. */
  rate?: number;
  /** Corte de um passa-baixas que amacia os agudos, em Hz; sem ele, a gravação passa inteira. */
  lowpass?: number;
  /** Duração máxima, em s: a gravação some em 20 ms até ela. */
  length?: number;
}

/** Os blocos de que as receitas são feitas. */
interface Voices {
  tone(spec: ToneSpec): void;
  noise(spec: NoiseSpec): void;
  sample(spec: SampleSpec): void;
}

/** Faz a frequência de `param` ir de `from` a `to` ao longo da voz (parada, se não há `to`). */
function glide(param: AudioParam, start: number, voice: Voice): void {
  param.setValueAtTime(voice.from, start);
  if (voice.to !== undefined && voice.to !== voice.from) param.exponentialRampToValueAtTime(voice.to, start + voice.length);
}

/** O envelope do volume: de quase zero ao pico e de volta a quase zero. */
function envelope(param: AudioParam, start: number, voice: Voice): void {
  param.setValueAtTime(SILENCE, start);
  param.exponentialRampToValueAtTime(voice.peak, start + (voice.attack ?? ATTACK));
  param.exponentialRampToValueAtTime(SILENCE, start + voice.length);
}

/** Agenda o fim da fonte; quando ela acaba, solta a voz do resto da cadeia (o navegador recolhe os nós). */
function stopAt(source: AudioScheduledSourceNode, voiceOut: AudioNode, end: number): void {
  source.stop(end);
  source.onended = () => voiceOut.disconnect();
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Um tom: um oscilador com envelope. */
function playTone(ctx: AudioContext, out: AudioNode, spec: ToneSpec): void {
  const start = ctx.currentTime + (spec.at ?? 0);
  const osc = ctx.createOscillator();
  osc.type = spec.wave;
  glide(osc.frequency, start, spec);
  const gain = ctx.createGain();
  envelope(gain.gain, start, spec);
  osc.connect(gain).connect(out);
  osc.start(start);
  stopAt(osc, gain, start + spec.length);
}

/** Uma rajada de ruído: o ruído branco passa por um filtro (que pode varrer a frequência) e por um envelope. */
function playNoise(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer, spec: NoiseSpec): void {
  const start = ctx.currentTime + (spec.at ?? 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = spec.filter;
  filter.Q.value = spec.q ?? 1;
  glide(filter.frequency, start, spec);
  const gain = ctx.createGain();
  envelope(gain.gain, start, spec);
  source.connect(filter).connect(gain).connect(out);
  source.start(start, Math.random() * NOISE_SECONDS);
  stopAt(source, gain, start + spec.length);
}

/** Quanto a amostra leva para sumir quando é cortada antes do fim (`length`). */
const SAMPLE_FADE = 0.02;

/** Toca `buffer` com o volume e a velocidade dados; devolve quando a voz acaba. */
function playSample(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer, spec: SampleSpec, rate: number, peak: number): number {
  const start = ctx.currentTime + (spec.at ?? 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const length = Math.min(buffer.duration / rate, spec.length ?? Infinity);
  const end = start + length;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, start);
  if (spec.length !== undefined && spec.length < buffer.duration / rate) {
    gain.gain.setValueAtTime(peak, Math.max(start, end - SAMPLE_FADE));
    gain.gain.linearRampToValueAtTime(0, end);
  }
  let chain: AudioNode = source;
  if (spec.lowpass !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.lowpass;
    chain = chain.connect(filter);
  }
  chain.connect(gain).connect(out);
  source.start(start);
  stopAt(source, gain, end);
  return end;
}

const ATK = SCENE_MOMENTS.ABSOLUTE_ATTACK;
const DEF = SCENE_MOMENTS.ABSOLUTE_DEFENSE;
const EXO = SCENE_MOMENTS.EXODIA;
const DEV = SCENE_MOMENTS.DEVASTATION;
const NOPE = SCENE_MOMENTS.DEVASTATION_CANCELED;
const RP = SCENE_MOMENTS.REFLECT_PLAYED;
const RT = SCENE_MOMENTS.REFLECT_TRIGGERED;
const RC = SCENE_MOMENTS.REFLECT_CANCELED;
const RES = SCENE_MOMENTS.RESURRECTED;
const FIN = SCENE_MOMENTS.FINAL_BLOW;
/** Quanto cada carta leva para chegar à ponta do espelho (o voo da cena). */
const MIRROR_CARD_MS = 220;
/** Um instante da cena (ms desde o começo dela), em segundos de pista. */
const s = (ms: number): number => ms / 1000;

/** O sino de vidro: parciais agudas e longas, sem alma de metal. */
function glassBell({ tone, noise }: Voices, at: number): void {
  tone({ wave: 'sine', from: 1319, at, length: 0.8, peak: 0.2 });
  tone({ wave: 'sine', from: 2637, at, length: 0.6, peak: 0.12 });
  tone({ wave: 'sine', from: 3951, at, length: 0.4, peak: 0.07 });
  noise({ filter: 'highpass', from: 5000, at, length: 0.06, peak: 0.2 });
}

/** O vidro que quebra: o chiado agudo que desce, e um tinido solto. */
function glassBreak({ tone, noise }: Voices, at: number): void {
  noise({ filter: 'highpass', from: 5200, to: 2600, at, length: 0.5, peak: 0.22 });
  tone({ wave: 'triangle', from: 3136, to: 1568, at, length: 0.3, peak: 0.1 });
}

/** A ida do cometa, igual com ou sem dano: a carga, o sopro, o tempo lento, e a batida no espelho, com o sino e o impacto. */
function cometWay(voices: Voices): void {
  const { tone, noise } = voices;
  const charge = s(RT.launchAt);
  noise({ filter: 'lowpass', from: 180, to: 520, attack: charge * 0.85, length: charge, peak: 0.2 });
  tone({ wave: 'sine', from: 55, to: 110, attack: charge * 0.85, length: charge, peak: 0.16 });
  noise({ filter: 'bandpass', from: 600, to: 1800, q: 1, at: s(RT.launchAt), attack: 0.2, length: s(RT.slowAt - RT.launchAt) + 0.05, peak: 0.2 });
  const slow = s(RT.slowUntil - RT.slowAt);
  tone({ wave: 'sawtooth', from: 90, to: 70, at: s(RT.slowAt), attack: 0.1, length: slow, peak: 0.08 });
  noise({ filter: 'lowpass', from: 500, to: 300, at: s(RT.slowAt), attack: 0.1, length: slow, peak: 0.1 });
  glassBell(voices, s(RT.mirrorHitAt));
  tone({ wave: 'sine', from: 120, to: 32, at: s(RT.mirrorHitAt), length: 0.5, peak: 0.42 });
  noise({ filter: 'lowpass', from: 3000, to: 200, at: s(RT.mirrorHitAt), length: 0.4, peak: 0.32 });
}

/** Uma nota de trompa (as fanfarras do Slot): o corpo em triângulo, o metal num dente de serra baixo e a oitava, com a subida de um sopro. */
function brass({ tone }: Voices, hz: number, at: number, length: number, peak: number): void {
  tone({ wave: 'triangle', from: hz, at, attack: 0.03, length, peak });
  tone({ wave: 'sawtooth', from: hz, at, attack: 0.045, length: length * 0.85, peak: peak * 0.35 });
  tone({ wave: 'triangle', from: hz * 2, at, attack: 0.03, length: length * 0.7, peak: peak * 0.3 });
}

/** Uma nota dedilhada, de alaúde: o ataque seco, a oitava que some antes e o corpo que decai. */
function pluck({ tone }: Voices, hz: number, at: number, peak: number): void {
  tone({ wave: 'triangle', from: hz, at, attack: 0.004, length: 0.45, peak });
  tone({ wave: 'triangle', from: hz * 2, at, attack: 0.003, length: 0.18, peak: peak * 0.4 });
  tone({ wave: 'sine', from: hz * 3, at, attack: 0.002, length: 0.08, peak: peak * 0.25 });
}

/** O coro: duas vozes de seno quase juntas (o batimento delas é o "ah" de muitas gargantas), que entram devagar. */
function choir({ tone }: Voices, hz: number, at: number, length: number, peak: number): void {
  tone({ wave: 'sine', from: hz * 0.996, at, attack: length * 0.4, length, peak });
  tone({ wave: 'sine', from: hz * 1.004, at, attack: length * 0.45, length, peak: peak * 0.8 });
}

/** Um golpe de tímpano: o grave que afina para baixo e a pele que estala. */
function timpani({ tone, noise }: Voices, at: number, peak: number): void {
  tone({ wave: 'sine', from: 98, to: 68, at, length: 0.5, peak });
  noise({ filter: 'lowpass', from: 700, to: 120, at, length: 0.16, peak: peak * 0.5 });
}

/** O intervalo médio do coração na desaceleração do Slot, em s: ele bate tantas vezes quantas couberem nela. */
const HEARTBEAT_S = 0.6;

/** As notas das fanfarras, em Ré modal com quintas abertas (sem terça: soa antigo, de torre, e não de cassino). */
const D2 = 73.42;
const D3 = 146.83;
const A3 = 220;
const D4 = 293.66;
const A4 = 440;
const D5 = 587.33;
const A5 = 880;

/**
 * As receitas, uma por pista. Todas até 600 ms, menos a `espada` (até 1,2 s) e as das cenas raras, que acompanham a cena inteira
 * com as vozes nos instantes dela (`SCENE_MOMENTS`). Timbres livres (spec §9): o que importa é
 * curto, original e sem pico. Golpes mais pesados são mais graves, mais longos e mais cheios.
 */
const RECIPES: Record<Cue, (voices: Voices) => void> = {
  // O oponente encontrado (spec 2026-12-22-busca-casual §2.3): dois tambores de chamada, quatro notas que sobem e um brilho na última. Precisa
  // chamar quem largou o celular na mesa: é mais longa e mais aberta que as pistas das jogadas.
  oponente: ({ tone }) => {
    for (const at of [0, 0.2]) tone({ wave: 'sine', from: 130, to: 55, at, length: 0.22, peak: 0.5 });
    [587, 740, 880, 1175].forEach((from, i) => {
      tone({ wave: 'triangle', from, at: 0.42 + i * 0.1, length: i === 3 ? 0.7 : 0.2, peak: 0.22 });
    });
    tone({ wave: 'sine', from: 3520, at: 0.72, length: 0.5, peak: 0.05 });
  },
  // A sua carta sai da mão (sub-projeto 6 §8): o sopro do papel no voo, e o estalo e a batida seca quando ela assenta (depois do recuo e da mola).
  // Sons premium (§5.4): a gravação do voo e a do cartão que assenta por cima; a síntese vira o corpo (um "tum" grave e macio) e o ar.
  carta: ({ tone, noise, sample }) => {
    const land = (TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs) / 1000;
    sample({ bank: 'voo', peak: 0.22, lowpass: 8000 });
    noise({ filter: 'bandpass', from: 900, to: 2200, q: 0.6, length: 0.22, peak: 0.1, attack: 0.08 });
    sample({ bank: 'assenta', at: land, peak: 0.3, lowpass: 9000 });
    noise({ filter: 'bandpass', from: 1800, to: 700, q: 0.8, at: land, length: 0.05, peak: 0.16 });
    tone({ wave: 'sine', from: 150, to: 80, at: land, length: 0.09, peak: 0.3 });
  },
  // A sua especial que vai à mesa em curva (2026-12-12): o mesmo sopro e o mesmo assentar, no toque da vaga (o fim do voo de `ROW_EXIT`).
  'carta-curva': ({ tone, noise, sample }) => {
    const land = (ROW_EXIT.liftAtMs + ROW_EXIT.flightMs) / 1000;
    sample({ bank: 'voo', peak: 0.22, lowpass: 8000 });
    noise({ filter: 'bandpass', from: 900, to: 2200, q: 0.6, length: 0.22, peak: 0.1, attack: 0.08 });
    sample({ bank: 'assenta', at: land, peak: 0.3, lowpass: 9000 });
    noise({ filter: 'bandpass', from: 1800, to: 700, q: 0.8, at: land, length: 0.05, peak: 0.16 });
    tone({ wave: 'sine', from: 150, to: 80, at: land, length: 0.09, peak: 0.3 });
  },
  // A carta que cai no destino (a do Bot, as do Equipar): o estalo e a batida seca quando ela assenta.
  pouso: ({ tone, noise, sample }) => {
    const land = TABLE_MOTION.dropMs / 1000;
    sample({ bank: 'assenta', at: land, peak: 0.3, lowpass: 9000 });
    noise({ filter: 'bandpass', from: 1800, to: 800, q: 0.8, at: land, length: 0.05, peak: 0.16 });
    tone({ wave: 'sine', from: 160, to: 85, at: land, length: 0.09, peak: 0.28 });
  },
  // A fusão dos 2 Ases no Roubo S+ (spec 2026-12-03-roubo-s-mais §6.3): duas notas que deslizam uma para a outra e viram uma só, e um
  // brilho curto de ouro quando colidem, junto do selo (`SUPER_STEAL_MOTION.glideMs`: o som começa tanto antes da colisão).
  fusao: ({ tone, noise }) => {
    const lock = SUPER_STEAL_MOTION.glideMs / 1000;
    tone({ wave: 'triangle', from: 440, to: 660, attack: 0.05, length: lock, peak: 0.12 });
    tone({ wave: 'triangle', from: 880, to: 660, attack: 0.05, length: lock, peak: 0.1 });
    tone({ wave: 'sine', from: 1320, at: lock, length: 0.22, peak: 0.16 });
    noise({ filter: 'highpass', from: 4200, at: lock, length: 0.05, peak: 0.16 });
  },
  // A carta do oponente vira e cresce no centro da mesa, no momento da especial dele (bloco A dos pontos do playtest): um sopro de papel
  // que sobe e um estalo curto quando ela fica de frente.
  momento: ({ tone, noise, sample }) => {
    sample({ bank: 'vira', peak: 0.25, lowpass: 9000 });
    noise({ filter: 'bandpass', from: 700, to: 2600, q: 0.7, length: 0.2, peak: 0.14, attack: 0.06 });
    noise({ filter: 'bandpass', from: 2400, to: 1400, q: 1, at: 0.2, length: 0.05, peak: 0.2 });
    tone({ wave: 'sine', from: 200, to: 140, at: 0.2, length: 0.08, peak: 0.16 });
  },
  // A compra chega em leque: quatro estalos de papel, um a cada carta (o leque do Equipar compra quatro).
  compra: ({ noise, sample }) => {
    for (let i = 0; i < 4; i++) {
      const at = (i * TABLE_MOTION.fanStaggerMs) / 1000;
      sample({ bank: 'leque', at, peak: 0.2, lowpass: 8000 });
      noise({ filter: 'bandpass', from: 2400 - i * 200, to: 1200, q: 1, at, length: 0.05, peak: 0.14 });
    }
  },
  // A carta se parte no estouro, depois do tremor (sub-projeto 6 §8): um estalo agudo que varre para baixo, o papel que rasga e um rangido grave.
  quebra: ({ tone, noise, sample }) => {
    const burst = TABLE_MOTION.crackShakeMs / 1000;
    sample({ bank: 'racha', at: burst, peak: 0.3, lowpass: 8000 });
    noise({ filter: 'highpass', from: 2600, to: 700, at: burst, length: 0.18, peak: 0.26 });
    noise({ filter: 'bandpass', from: 3200, q: 1.5, at: burst + 0.07, length: 0.05, peak: 0.2 });
    noise({ filter: 'bandpass', from: 1600, to: 4200, q: 0.7, at: burst + 0.02, length: 0.14, peak: 0.12 });
    tone({ wave: 'sawtooth', from: 320, to: 70, at: burst, length: 0.22, peak: 0.16 });
  },
  'golpe-leve': ({ tone, noise, sample }) => {
    sample({ bank: 'baque-leve', peak: 0.35, lowpass: 7000 });
    tone({ wave: 'sine', from: 180, to: 90, length: 0.12, peak: 0.5 });
    noise({ filter: 'lowpass', from: 1500, to: 600, length: 0.06, peak: 0.3 });
  },
  'golpe-medio': ({ tone, noise, sample }) => {
    sample({ bank: 'baque-medio', peak: 0.4, lowpass: 7000 });
    tone({ wave: 'sine', from: 140, to: 60, length: 0.2, peak: 0.5 });
    tone({ wave: 'triangle', from: 280, to: 120, length: 0.1, peak: 0.2 });
    noise({ filter: 'lowpass', from: 1800, to: 400, length: 0.12, peak: 0.3 });
  },
  'golpe-forte': ({ tone, noise, sample }) => {
    sample({ bank: 'baque-forte', peak: 0.45, lowpass: 6000 });
    tone({ wave: 'sine', from: 110, to: 38, length: 0.38, peak: 0.5 });
    tone({ wave: 'sawtooth', from: 90, to: 40, length: 0.3, peak: 0.15 });
    noise({ filter: 'lowpass', from: 2200, to: 250, length: 0.25, peak: 0.4 });
  },
  // Um toque curto para mensagem do oponente.
  chat: ({ tone }) => {
    tone({ wave: 'sine', from: 880, to: 740, attack: 0.01, length: 0.24, peak: 0.14 });
  },
  // A sua vez: dois toques de sino, o segundo uma quinta acima. Sons premium (§5.4): mais macios, com um parcial inarmônico baixo (o metal
  // de um sino de verdade, ×2,76) e a sala, em vez do seno puro e seco.
  vez: ({ tone }) => {
    tone({ wave: 'sine', from: 660, attack: 0.008, length: 0.3, peak: 0.16 });
    tone({ wave: 'sine', from: 660 * 2.76, attack: 0.004, length: 0.14, peak: 0.03 });
    tone({ wave: 'sine', from: 990, at: 0.1, attack: 0.008, length: 0.4, peak: 0.14 });
    tone({ wave: 'sine', from: 990 * 2.76, at: 0.1, attack: 0.004, length: 0.16, peak: 0.025 });
  },
  // Vitória: um arpejo que sobe, em sol maior, e termina numa nota mais longa.
  vitoria: ({ tone }) => {
    [392, 494, 587, 784].forEach((hz, i, notes) => {
      tone({ wave: 'triangle', from: hz, at: i * 0.08, length: i === notes.length - 1 ? 0.34 : 0.26, peak: 0.2 });
    });
  },
  // Derrota: três notas que descem, sobre um grave que afunda.
  derrota: ({ tone }) => {
    [330, 262, 196].forEach((hz, i) => tone({ wave: 'sine', from: hz, at: i * 0.13, length: 0.3, peak: 0.2 }));
    tone({ wave: 'sine', from: 110, to: 55, length: 0.55, peak: 0.25 });
  },
  // O relógio nos últimos 5 s: dois tiques agudos e secos.
  urgencia: ({ tone }) => {
    tone({ wave: 'sine', from: 1200, length: 0.05, peak: 0.15 });
    tone({ wave: 'sine', from: 1200, at: 0.13, length: 0.05, peak: 0.15 });
  },
  // A espada da iniciativa (sub-projeto 6 §10): o zunido do voo, ruído num passa-faixa que sobe de 400 a 2200 Hz, e, quando ela
  // crava (aos 0,8 s), um tinido de lâmina (1318 e 1976 Hz, uma quinta acima).
  espada: ({ tone, noise }) => {
    noise({ filter: 'bandpass', from: 400, to: 2200, q: 2, attack: 0.2, length: 0.45, peak: 0.22 });
    noise({ filter: 'bandpass', from: 900, to: 2600, q: 3, at: 0.35, attack: 0.15, length: 0.4, peak: 0.12 });
    tone({ wave: 'triangle', from: 1318, at: 0.8, length: 0.25, peak: 0.2 });
    tone({ wave: 'sine', from: 1976, at: 0.8, length: 0.2, peak: 0.12 });
  },
  // A fita de cordel: um estalo de papel (ruído passa-altas a 2500 Hz) e um segundo, mais curto, logo atrás.
  fita: ({ noise, sample }) => {
    sample({ bank: 'pano', peak: 0.26, lowpass: 8000 });
    noise({ filter: 'highpass', from: 2500, length: 0.05, peak: 0.18 });
    noise({ filter: 'highpass', from: 3000, at: 0.05, length: 0.04, peak: 0.12 });
  },
  // A quadra formada: um acorde curto de dó maior (523, 659 e 784 Hz), as vozes entrando de 40 em 40 ms.
  quadra: ({ tone }) => {
    [523, 659, 784].forEach((hz, i) => tone({ wave: 'triangle', from: hz, at: i * 0.04, length: 0.5 - i * 0.04, peak: 0.16 }));
  },
  // O Ataque Absoluto (sub-projeto 6 §10): um ronco que cresce enquanto a aura junta energia, o estrondo grave quando os J entram
  // no Coringa, a carga aguda da bola e o impacto do feixe no instante da inversão.
  'ataque-absoluto': ({ tone, noise }) => {
    const prep = s(ATK.transformAt - ATK.barsIn);
    tone({ wave: 'sine', from: 55, at: s(ATK.barsIn), attack: prep, length: prep + 0.15, peak: 0.22 });
    tone({ wave: 'sawtooth', from: 70, to: 140, at: s(ATK.barsIn), attack: prep, length: prep + 0.15, peak: 0.09 });
    noise({ filter: 'lowpass', from: 200, to: 700, at: s(ATK.barsIn), attack: prep - 0.05, length: prep + 0.15, peak: 0.12 });
    tone({ wave: 'sine', from: 90, to: 40, at: s(ATK.transformAt), length: 0.5, peak: 0.32 });
    noise({ filter: 'lowpass', from: 1800, to: 200, at: s(ATK.transformAt), length: 0.4, peak: 0.2 });
    const charge = s(ATK.hitAt - ATK.ballAt);
    tone({ wave: 'sawtooth', from: 200, to: 900, at: s(ATK.ballAt), attack: charge, length: charge + 0.02, peak: 0.08 });
    noise({ filter: 'bandpass', from: 600, to: 4000, q: 1.2, at: s(ATK.ballAt), attack: charge - 0.04, length: charge + 0.02, peak: 0.12 });
    tone({ wave: 'sine', from: 110, to: 34, at: s(ATK.hitAt), length: 0.6, peak: 0.4 });
    tone({ wave: 'sawtooth', from: 80, to: 35, at: s(ATK.hitAt), length: 0.45, peak: 0.14 });
    noise({ filter: 'lowpass', from: 2600, to: 180, at: s(ATK.hitAt), length: 0.5, peak: 0.34 });
  },
  // A Defesa Absoluta: o ronco da muralha, o zunido do escudo caindo e o baque dele no chão, um tinido de metal em cada Q que
  // crava, e o clangor da trava (um acorde de metal, sol e ré, sobre um grave) no instante da inversão.
  'defesa-absoluta': ({ tone, noise }) => {
    const rise = s(DEF.shieldLandsAt - 340 - DEF.barsIn);
    noise({ filter: 'lowpass', from: 300, to: 150, at: s(DEF.barsIn), attack: rise * 0.6, length: rise, peak: 0.2 });
    tone({ wave: 'sine', from: 50, at: s(DEF.barsIn), attack: rise * 0.6, length: rise + 0.05, peak: 0.15 });
    noise({ filter: 'bandpass', from: 400, to: 1800, q: 1.5, at: s(DEF.shieldLandsAt - 340), attack: 0.3, length: 0.34, peak: 0.12 });
    tone({ wave: 'sine', from: 120, to: 45, at: s(DEF.shieldLandsAt), length: 0.4, peak: 0.38 });
    noise({ filter: 'lowpass', from: 2000, to: 250, at: s(DEF.shieldLandsAt), length: 0.3, peak: 0.3 });
    for (const ms of DEF.queensAt) {
      tone({ wave: 'triangle', from: 1175, at: s(ms), length: 0.3, peak: 0.16 });
      tone({ wave: 'sine', from: 1760, at: s(ms), length: 0.22, peak: 0.1 });
      noise({ filter: 'bandpass', from: 5000, q: 2, at: s(ms), length: 0.03, peak: 0.15 });
    }
    tone({ wave: 'triangle', from: 784, at: s(DEF.lockAt), length: 0.9, peak: 0.2 });
    tone({ wave: 'sine', from: 1175, at: s(DEF.lockAt), length: 0.7, peak: 0.14 });
    tone({ wave: 'sine', from: 1568, at: s(DEF.lockAt), length: 0.5, peak: 0.1 });
    tone({ wave: 'sine', from: 90, to: 45, at: s(DEF.lockAt), length: 0.4, peak: 0.25 });
  },
  // O Juízo Final (a cena `EXODIA`, spec 2026-12-09 §6.5), nos instantes da cinemática: um baque grave a cada K, o zumbido do
  // portal que rasga, o ronco do Lusacan saindo, o rugido (ruído grave que desce), a sucção antes do sopro, o sopro de fogo que
  // cresce até a câmera, o estrondo no impacto (no instante da inversão) e o acorde grave que desce junto com a vida do perdedor.
  exodia: ({ tone, noise }) => {
    for (const ms of EXO.kingsAt) {
      tone({ wave: 'sine', from: 130, to: 48, at: s(ms), length: 0.28, peak: 0.36 });
      noise({ filter: 'lowpass', from: 1400, to: 200, at: s(ms), length: 0.16, peak: 0.2 });
    }
    tone({ wave: 'sawtooth', from: 55, to: 82, at: s(EXO.portalAt), attack: 0.12, length: 0.7, peak: 0.12 });
    noise({ filter: 'bandpass', from: 300, to: 1400, q: 2, at: s(EXO.portalAt), attack: 0.05, length: 0.5, peak: 0.15 });
    const emerge = s(EXO.roarAt - EXO.emergeAt);
    noise({ filter: 'lowpass', from: 150, to: 480, at: s(EXO.emergeAt), attack: emerge * 0.9, length: emerge, peak: 0.2 });
    tone({ wave: 'sine', from: 40, to: 58, at: s(EXO.emergeAt), attack: emerge * 0.9, length: emerge + 0.05, peak: 0.16 });
    tone({ wave: 'sawtooth', from: 170, to: 65, at: s(EXO.roarAt), attack: 0.04, length: 0.8, peak: 0.16 });
    tone({ wave: 'sine', from: 95, to: 50, at: s(EXO.roarAt), attack: 0.04, length: 0.8, peak: 0.3 });
    noise({ filter: 'lowpass', from: 1000, to: 220, at: s(EXO.roarAt), attack: 0.04, length: 0.8, peak: 0.3 });
    const inhale = s(EXO.breathAt - EXO.roarAt);
    noise({ filter: 'bandpass', from: 2600, to: 700, q: 1.2, at: s(EXO.roarAt), attack: inhale * 0.9, length: inhale, peak: 0.1 });
    const breath = s(EXO.videoEnd - EXO.breathAt);
    noise({ filter: 'lowpass', from: 500, to: 3200, at: s(EXO.breathAt), attack: s(EXO.hitAt - EXO.breathAt), length: breath, peak: 0.3 });
    tone({ wave: 'sawtooth', from: 70, to: 48, at: s(EXO.breathAt), attack: 0.1, length: breath, peak: 0.08 });
    tone({ wave: 'sine', from: 110, to: 30, at: s(EXO.hitAt), length: 0.8, peak: 0.42 });
    tone({ wave: 'sawtooth', from: 80, to: 35, at: s(EXO.hitAt), length: 0.5, peak: 0.14 });
    noise({ filter: 'lowpass', from: 2800, to: 160, at: s(EXO.hitAt), length: 0.7, peak: 0.34 });
    for (const hz of [196, 233, 294]) tone({ wave: 'triangle', from: hz, to: hz / 2, at: s(EXO.drainAt), length: 0.8, peak: 0.13 });
  },
  // A Devastação: o ronco da terra que cresce até a fenda, o estalo dela, o estrondo do chão que se abre (no instante da inversão), e
  // o entulho que cai e a poeira que assenta logo depois.
  devastacao: ({ tone, noise }) => {
    const rise = s(DEV.openAt);
    noise({ filter: 'lowpass', from: 120, to: 380, attack: rise * 0.85, length: rise, peak: 0.24 });
    tone({ wave: 'sine', from: 42, to: 58, attack: rise * 0.85, length: rise, peak: 0.2 });
    noise({ filter: 'highpass', from: 2600, to: 900, at: s(DEV.crackAt), length: 0.09, peak: 0.4 });
    tone({ wave: 'sawtooth', from: 300, to: 80, at: s(DEV.crackAt), length: 0.12, peak: 0.18 });
    tone({ wave: 'sine', from: 90, to: 28, at: s(DEV.openAt), length: 0.8, peak: 0.45 });
    tone({ wave: 'sawtooth', from: 70, to: 30, at: s(DEV.openAt), length: 0.6, peak: 0.14 });
    noise({ filter: 'lowpass', from: 2400, to: 120, at: s(DEV.openAt), length: 0.8, peak: 0.38 });
    noise({ filter: 'bandpass', from: 1800, to: 500, q: 1, at: s(DEV.openAt) + 0.2, length: 0.5, peak: 0.16 });
    noise({ filter: 'bandpass', from: 1400, to: 400, q: 1, at: s(DEV.openAt) + 0.45, length: 0.35, peak: 0.1 });
    noise({ filter: 'lowpass', from: 400, to: 120, at: s(DEV.openAt) + 0.1, attack: 0.05, length: 1.2, peak: 0.14 });
  },
  // A cancelada: o mesmo ronco, um estalo curto da fenda que começa, e tudo morre quando ela para. Sem estrondo.
  'devastacao-cancelada': ({ tone, noise }) => {
    const rise = s(NOPE.stopAt);
    noise({ filter: 'lowpass', from: 120, to: 300, attack: rise * 0.8, length: rise, peak: 0.22 });
    tone({ wave: 'sine', from: 42, to: 54, attack: rise * 0.8, length: rise, peak: 0.18 });
    noise({ filter: 'highpass', from: 2600, to: 1400, at: s(NOPE.crackAt), length: 0.09, peak: 0.25 });
  },
  // O espelho que se forma: um tinido em cada carta que chega à ponta, e o sino de vidro.
  'reflect-armado': (voices) => {
    for (const ms of RP.cardsAt) voices.tone({ wave: 'triangle', from: 1568, at: s(ms + MIRROR_CARD_MS), length: 0.12, peak: 0.12 });
    glassBell(voices, s(RP.mirrorAt));
  },
  // O cometa: a ida, o sopro que sobe na volta, o baque no retrato e o vidro que quebra.
  'reflect-cometa': (voices) => {
    cometWay(voices);
    const { tone, noise } = voices;
    noise({ filter: 'bandpass', from: 900, to: 3200, q: 1, at: s(RT.mirrorHitAt), attack: 0.25, length: s(RT.returnHitAt - RT.mirrorHitAt), peak: 0.2 });
    tone({ wave: 'sine', from: 100, to: 30, at: s(RT.returnHitAt), length: 0.45, peak: 0.45 });
    noise({ filter: 'lowpass', from: 2400, to: 160, at: s(RT.returnHitAt), length: 0.4, peak: 0.3 });
    glassBreak(voices, s(RT.returnHitAt));
  },
  // O cometa que se desfaz no espelho: a mesma ida, e depois só o vidro.
  'reflect-segurado': (voices) => {
    cometWay(voices);
    glassBreak(voices, s(RT.returnHitAt));
  },
  // Os dois espelhos que trincam: dois estalos de vidro, um logo depois do outro, sem estrondo.
  'reflect-cancelado': ({ tone, noise }) => {
    for (const at of [s(RC.crackAt), s(RC.crackAt) + 0.09]) {
      noise({ filter: 'highpass', from: 4800, to: 2400, at, length: 0.1, peak: 0.26 });
      tone({ wave: 'triangle', from: 2794, to: 1760, at, length: 0.14, peak: 0.1 });
    }
  },
  // A Ressurreição: o brilho agudo de cada fio, o sopro que abre com o portal, a escala que sobe com a carta, o acorde maior quando a cor volta (o
  // "acorde que sobe" do §10) e o toque da carta que pousa.
  ressurreicao: ({ tone, noise }) => {
    [1568, 1760, 1976, 2349].forEach((hz, i) => tone({ wave: 'sine', from: hz, at: s(RES.threadsAt) + i * 0.09, length: 0.35, peak: 0.07 }));
    noise({ filter: 'bandpass', from: 400, to: 1600, q: 1, at: s(RES.portalAt), attack: 0.4, length: s(RES.riseAt - RES.portalAt) + 0.2, peak: 0.12 });
    const climb = [523, 587, 659, 784, 880];
    climb.forEach((hz, i) => tone({ wave: 'triangle', from: hz, at: s(RES.riseAt) + (i * s(RES.colorAt - RES.riseAt)) / climb.length, length: 0.3, peak: 0.12 }));
    for (const hz of [523, 659, 784, 1047]) tone({ wave: 'triangle', from: hz, at: s(RES.colorAt), length: 1.1, peak: 0.13 });
    tone({ wave: 'sine', from: 2093, at: s(RES.colorAt), length: 0.7, peak: 0.07 });
    tone({ wave: 'sine', from: 180, to: 90, at: s(RES.landAt), length: 0.16, peak: 0.3 });
    noise({ filter: 'bandpass', from: 1800, q: 1.2, at: s(RES.landAt), length: 0.05, peak: 0.18 });
  },
  // A cura (decisoes.md 2026-11-23 (10) e (11); spec da cura §4.5): só quando a vida enche, na chegada da gota à barra (`HEAL_MOTION`;
  // a gota voa muda): o arpejo de mi maior (que a separa da quadra, em dó, e da Ressurreição) e dois brilhos agudos que somem enquanto a
  // barra enche. Baixa (≤ 0,14 por voz): a cura é frequente.
  cura: ({ tone }) => {
    const arrive = s(HEAL_MOTION.arriveAt);
    [659, 831, 988].forEach((hz, i) => tone({ wave: 'triangle', from: hz, at: arrive + i * 0.05, length: 0.45 - i * 0.05, peak: 0.13 }));
    tone({ wave: 'sine', from: 1976, at: arrive, length: 0.35, peak: 0.06 });
    tone({ wave: 'sine', from: 2637, at: arrive + 0.06, length: 0.3, peak: 0.05 });
  },
  // Os efeitos (spec 2026-12-31-efeitos-rpg), curtos e na família da cura: madeira e sopro, sem susto. O Veneno: três bolhas que sobem.
  veneno: ({ tone, noise }) => {
    [196, 247, 311].forEach((hz, i) => tone({ wave: 'sine', from: hz, to: hz * 1.7, at: i * 0.09, attack: 0.012, length: 0.13, peak: 0.2 - i * 0.03 }));
    noise({ filter: 'lowpass', from: 700, to: 220, length: 0.35, peak: 0.07 });
  },
  // A gota do Veneno, na chegada à barra (o voo é mudo, como o da cura): a gota que pinga e o tom que cede.
  'veneno-gota': ({ tone }) => {
    const arrive = s(HEAL_MOTION.arriveAt);
    tone({ wave: 'sine', from: 420, to: 900, at: arrive, attack: 0.008, length: 0.09, peak: 0.2 });
    [330, 311].forEach((hz, i) => tone({ wave: 'triangle', from: hz, to: hz * 0.89, at: arrive + 0.05 + i * 0.09, length: 0.32, peak: 0.12 }));
  },
  // A Morte: dois ossos que batem e o sino surdo por baixo.
  morte: ({ tone, noise }) => {
    [0, 0.08].forEach((at) => noise({ filter: 'bandpass', from: 1500 - at * 3000, q: 6, at, length: 0.05, peak: 0.24 }));
    tone({ wave: 'triangle', from: 147, at: 0.1, attack: 0.012, length: 0.45, peak: 0.16 });
    tone({ wave: 'sine', from: 73, at: 0.1, attack: 0.02, length: 0.5, peak: 0.2 });
  },
  // O Silêncio: um murmúrio que é cortado no meio.
  silencio: ({ tone, noise }) => {
    noise({ filter: 'bandpass', from: 500, to: 900, q: 2, attack: 0.12, length: 0.24, peak: 0.16 });
    tone({ wave: 'sine', from: 170, to: 70, at: 0.24, attack: 0.008, length: 0.16, peak: 0.3 });
  },
  // O gelo que fecha: três cristais, do mais agudo ao mais grave, e o sopro frio.
  gelo: ({ tone, noise }) => {
    [2349, 1976, 1568].forEach((hz, i) => tone({ wave: 'sine', from: hz, at: i * 0.07, length: 0.5 - i * 0.08, peak: 0.07 }));
    noise({ filter: 'highpass', from: 5200, to: 2600, attack: 0.1, length: 0.42, peak: 0.07 });
  },
  // O gelo que quebra: o estalo e os cacos.
  'gelo-quebra': ({ tone, noise }) => {
    noise({ filter: 'highpass', from: 2800, length: 0.07, peak: 0.22 });
    [2637, 3136, 2093, 2794].forEach((hz, i) => tone({ wave: 'sine', from: hz, at: 0.05 + i * 0.045, length: 0.16, peak: 0.06 }));
  },
  // A Purificação: a quinta que abre e o brilho que sobe.
  pureza: ({ tone, noise }) => {
    [523, 784].forEach((hz) => tone({ wave: 'triangle', from: hz, attack: 0.03, length: 0.6, peak: 0.12 }));
    [1568, 2093, 2637].forEach((hz, i) => tone({ wave: 'sine', from: hz, at: 0.08 + i * 0.07, length: 0.36, peak: 0.06 }));
    noise({ filter: 'highpass', from: 4000, to: 7000, attack: 0.15, length: 0.4, peak: 0.04 });
  },
  // O golpe final (bloco B dos pontos do playtest, ponto 15): o golpe comum com congelamento. O estalo seco do contato, quando a mesa
  // congela, e o baque quando ela solta (o do golpe forte, um pouco mais fundo e mais longo).
  'golpe-final': ({ tone, noise }) => {
    noise({ filter: 'highpass', from: 2400, at: s(FIN.contactAt), length: 0.05, peak: 0.3 });
    tone({ wave: 'triangle', from: 880, to: 440, at: s(FIN.contactAt), length: 0.06, peak: 0.12 });
    tone({ wave: 'sine', from: 115, to: 34, at: s(FIN.hitAt), length: 0.5, peak: 0.5 });
    tone({ wave: 'sawtooth', from: 90, to: 38, at: s(FIN.hitAt), length: 0.32, peak: 0.15 });
    noise({ filter: 'lowpass', from: 2400, to: 220, at: s(FIN.hitAt), length: 0.3, peak: 0.4 });
  },
  // A chamada da abertura (o nome da pista é de quando havia o título; decisoes.md 2026-11-25 (2) e 2026-11-26 (4)): a subida e, quando o
  // Coringa pousa (junto do pulo dele), o baque e a chamada (quinta e oitava abertas, em Ré, com um brilho que chega um instante depois).
  'abertura-titulo': ({ tone, noise }) => {
    const hit = s(INTRO.revealAt - INTRO.revealCueAt);
    noise({ filter: 'bandpass', from: 700, to: 3400, q: 1.2, attack: hit * 0.85, length: hit + 0.04, peak: 0.22 });
    tone({ wave: 'sine', from: 98, to: 44, at: hit, length: 0.5, peak: 0.48 });
    noise({ filter: 'lowpass', from: 3000, to: 240, at: hit, length: 0.3, peak: 0.3 });
    tone({ wave: 'triangle', from: 293.66, at: hit, length: 0.9, peak: 0.2 });
    tone({ wave: 'triangle', from: 440, at: hit, length: 0.9, peak: 0.16 });
    tone({ wave: 'triangle', from: 587.33, at: hit + 0.06, length: 0.9, peak: 0.14 });
    tone({ wave: 'sine', from: 1174.66, at: hit + 0.12, length: 0.7, peak: 0.08 });
    noise({ filter: 'highpass', from: 6000, at: hit, length: 0.07, peak: 0.16 });
  },
  // A abertura com os decks (spec 2026-12-22-busca-casual §2.4): o baque surdo dos dois panos que se encontram, com um sopro de tecido.
  'peleja-pano': ({ tone, noise }) => {
    tone({ wave: 'sine', from: 95, to: 45, attack: 0.012, length: 0.25, peak: 0.45 });
    noise({ filter: 'lowpass', from: 900, to: 180, length: 0.16, peak: 0.12 });
  },
  // Os dois Coringas que batem: o baque grave, a lasca de metal que cai e o tinido que fica.
  'peleja-choque': ({ tone, noise }) => {
    tone({ wave: 'sine', from: 110, to: 36, attack: 0.012, length: 0.5, peak: 0.5 });
    noise({ filter: 'lowpass', from: 2400, to: 200, length: 0.2, peak: 0.26 });
    tone({ wave: 'square', from: 1900, to: 1300, attack: 0.012, length: 0.35, peak: 0.03 });
    tone({ wave: 'sine', from: 2650, attack: 0.012, length: 0.5, peak: 0.07 });
  },
  // O sorteio da iniciativa. A espada que sai do placar: o aço que desliza e abre num tinido fino, sobre um grave que vem à frente com ela, e a
  // roda de madeira que assenta por baixo (aos 0,5 s).
  'sorteio-sobe': ({ tone, noise }) => {
    noise({ filter: 'bandpass', from: 1800, to: 5200, q: 3, attack: 0.16, length: 0.34, peak: 0.12 });
    tone({ wave: 'sine', from: 2637, at: 0.2, attack: 0.03, length: 0.6, peak: 0.05 });
    tone({ wave: 'sine', from: 60, to: 98, attack: 0.3, length: 0.55, peak: 0.16 });
    tone({ wave: 'sine', from: 105, to: 46, at: 0.5, attack: 0.01, length: 0.26, peak: 0.34 });
    noise({ filter: 'lowpass', from: 1100, to: 180, at: 0.5, length: 0.12, peak: 0.16 });
  },
  // O giro: a lâmina que corta o ar, forte na largada e morrendo com a freada, e o bordão de tensão por baixo.
  'sorteio-giro': ({ tone, noise }) => {
    const length = s(DRAW.stopAt - DRAW.spinAt - DRAW.windMs);
    noise({ filter: 'bandpass', from: 2400, to: 320, q: 1.4, attack: 0.12, length: length * 0.6, peak: 0.13 });
    tone({ wave: 'sawtooth', from: 73.42, attack: length * 0.8, length, peak: 0.024 });
    tone({ wave: 'sine', from: 73.42, to: 110, attack: length * 0.85, length, peak: 0.1 });
  },
  // A tacha que a ponta cruza: a lingueta de ferro e a madeira. Na freada, mais grave, mais cheia e sozinha.
  'sorteio-tique': ({ tone, noise }) => {
    tone({ wave: 'square', from: 440, to: 340, length: 0.042, peak: 0.08 });
    noise({ filter: 'bandpass', from: 2400, q: 3, length: 0.022, peak: 0.44 });
  },
  'sorteio-tique-lento': ({ tone, noise, sample }) => {
    sample({ bank: 'toque', peak: 0.17, lowpass: 6000, length: 0.12 });
    tone({ wave: 'triangle', from: 330, to: 240, length: 0.07, peak: 0.14 });
    noise({ filter: 'bandpass', from: 1500, q: 3, length: 0.035, peak: 0.24 });
  },
  // A ponta para no seu lado: o baque, o tinido da lâmina (a mesma quinta da `espada`) e a chamada de trompa em ré, aberta, que sobe.
  'sorteio-seu': (voices) => {
    const { tone, noise } = voices;
    tone({ wave: 'sine', from: 110, to: 42, attack: 0.008, length: 0.36, peak: 0.42 });
    noise({ filter: 'lowpass', from: 1800, to: 200, length: 0.12, peak: 0.22 });
    tone({ wave: 'triangle', from: 1318, length: 0.5, peak: 0.1 });
    tone({ wave: 'sine', from: 1976, length: 0.4, peak: 0.07 });
    brass(voices, A3, 0.06, 0.13, 0.12);
    for (const [hz, peak] of [[D4, 0.13], [A4, 0.1], [D5, 0.07]] as const) brass(voices, hz, 0.19, 0.62, peak);
  },
  // No lado dele: o mesmo baque e o mesmo tinido, e duas notas baixas que descem. Não é derrota: é aviso.
  'sorteio-dele': (voices) => {
    const { tone, noise } = voices;
    tone({ wave: 'sine', from: 110, to: 42, attack: 0.008, length: 0.36, peak: 0.42 });
    noise({ filter: 'lowpass', from: 1800, to: 200, length: 0.12, peak: 0.22 });
    tone({ wave: 'triangle', from: 1318, length: 0.4, peak: 0.09 });
    tone({ wave: 'sine', from: 1976, length: 0.3, peak: 0.06 });
    brass(voices, D4, 0.06, 0.16, 0.1);
    for (const [hz, peak] of [[A3, 0.12], [D3, 0.1]] as const) brass(voices, hz, 0.21, 0.55, peak);
  },
  // Os sons novos (spec dos sons premium §5.4). O baralho reembaralhado: a gravação do embaralhar, e um sopro de papel por baixo (o que
  // fica sem o banco).
  embaralhar: ({ noise, sample }) => {
    sample({ bank: 'embaralha', peak: 0.26, lowpass: 8500, length: 0.55 });
    noise({ filter: 'bandpass', from: 1200, to: 2600, q: 0.7, attack: 0.15, length: 0.45, peak: 0.08 });
  },
  // As cartas que vão ao cemitério: o pano que arrasta, o papel que some (mais lento e grave que o voo) e um sopro grave que desce.
  descarte: ({ tone, noise, sample }) => {
    sample({ bank: 'pano', peak: 0.2, lowpass: 7000 });
    sample({ bank: 'voo', at: 0.05, peak: 0.14, rate: 0.85, lowpass: 6000 });
    noise({ filter: 'lowpass', from: 900, to: 250, attack: 0.05, length: 0.35, peak: 0.12 });
    tone({ wave: 'sine', from: 140, to: 70, length: 0.3, peak: 0.1 });
  },
  // O Mausoléu: um grave escuro que cresce e some, e um sino distante (sol, com o parcial de metal e a quinta) que a sala carrega.
  mausoleu: ({ tone, noise }) => {
    tone({ wave: 'sine', from: 55, to: 45, attack: 0.15, length: 1.1, peak: 0.22 });
    tone({ wave: 'triangle', from: 110, attack: 0.2, length: 0.9, peak: 0.06 });
    noise({ filter: 'lowpass', from: 300, to: 120, attack: 0.2, length: 1, peak: 0.1 });
    tone({ wave: 'sine', from: 392, at: 0.12, length: 1, peak: 0.07 });
    tone({ wave: 'sine', from: 392 * 2.76, at: 0.12, length: 0.6, peak: 0.03 });
    tone({ wave: 'sine', from: 587, at: 0.12, length: 0.9, peak: 0.04 });
  },
  // O foco: um roçar de papel quase inaudível. Seco (sem sala), curto, e o mais baixo de todos: soa toda hora.
  'ui-foco': ({ noise, sample }) => {
    sample({ bank: 'roca', peak: 0.1, lowpass: 7000, length: 0.1 });
    noise({ filter: 'bandpass', from: 3000, to: 2200, q: 1.5, length: 0.05, peak: 0.05 });
  },
  // O clique: um toque de madeira curto, como o carimbo que afunda.
  'ui-clique': ({ tone, noise, sample }) => {
    sample({ bank: 'toque', peak: 0.18, lowpass: 9000, length: 0.12 });
    tone({ wave: 'sine', from: 900, to: 600, length: 0.05, peak: 0.08 });
    noise({ filter: 'bandpass', from: 2500, q: 2, length: 0.02, peak: 0.08 });
  },
  // As telas fora da partida: o papel e a madeira da mesa, com uma nota dedilhada das fanfarras (Ré e Lá, sem terça) por baixo. A entrada: a
  // carta que vira, o toque na madeira e a quinta que sobe.
  'menu-entra': (voices) => {
    const { tone, sample } = voices;
    sample({ bank: 'vira', peak: 0.26, lowpass: 8500 });
    sample({ bank: 'toque', at: 0.08, peak: 0.16, lowpass: 7000, length: 0.12 });
    tone({ wave: 'sine', from: 150, to: 80, at: 0.08, length: 0.1, peak: 0.24 });
    pluck(voices, D4, 0.08, 0.1);
    pluck(voices, A4, 0.15, 0.09);
  },
  // A volta: a carta que recolhe, mais lenta, e uma nota só, embaixo.
  'menu-volta': (voices) => {
    voices.sample({ bank: 'voo', peak: 0.2, rate: 0.9, lowpass: 7000 });
    voices.tone({ wave: 'sine', from: 130, to: 75, at: 0.06, length: 0.09, peak: 0.16 });
    pluck(voices, A3, 0.06, 0.09);
  },
  // A escolha: a carta que assenta na mesa.
  'menu-escolhe': (voices) => {
    voices.sample({ bank: 'assenta', peak: 0.28, lowpass: 8500 });
    voices.tone({ wave: 'sine', from: 160, to: 90, length: 0.09, peak: 0.22 });
    pluck(voices, D4, 0.02, 0.06);
  },
  // A chave: o trinco de madeira, com a nota de cima ao ligar e a de baixo ao desligar.
  'menu-liga': (voices) => {
    voices.sample({ bank: 'toque', peak: 0.22, lowpass: 9000, length: 0.12 });
    pluck(voices, A4, 0.01, 0.07);
  },
  'menu-desliga': (voices) => {
    voices.sample({ bank: 'toque', peak: 0.22, rate: 0.8, lowpass: 7000, length: 0.14 });
    pluck(voices, A3, 0.01, 0.07);
  },
  // Os guizos: sete batidas de latão miúdas, cada vez mais juntas e mais baixas, e a oitava que fica.
  guizos: (voices) => {
    const { tone, noise } = voices;
    [0, 0.07, 0.13, 0.2, 0.25, 0.31, 0.38].forEach((at, i) => {
      const peak = 0.06 * (1 - i * 0.09);
      const hz = [2349, 2637, 2489, 2794, 2349, 2637, 2489][i]!;
      tone({ wave: 'sine', from: hz, at, length: 0.16, peak });
      tone({ wave: 'sine', from: hz * 1.51, at, length: 0.1, peak: peak * 0.5 });
      noise({ filter: 'bandpass', from: 5200, q: 3, at, length: 0.025, peak: peak * 0.8 });
    });
    pluck(voices, A4, 0.06, 0.09);
    pluck(voices, D5, 0.15, 0.1);
  },
  // A chamada da busca: os dois tambores do `oponente`, mais baixos, e a trompa que pergunta (Ré, Lá).
  busca: (voices) => {
    for (const at of [0, 0.2]) voices.tone({ wave: 'sine', from: 125, to: 55, at, length: 0.22, peak: 0.34 });
    brass(voices, D4, 0.36, 0.22, 0.09);
    brass(voices, A4, 0.54, 0.6, 0.1);
  },
  // O Slot da Sorte (spec 2026-12-16), no clima da mesa: um relicário de madeira e ferro, e não uma máquina de cassino. Quem toca é a cena,
  // nos instantes do giro (`SLOT_AT`). A alavanca: o rangido da madeira e a catraca de ferro enquanto ela desce, o baque pesado no batente
  // (com o tinido do trinco) e a mola que treme depois.
  'slot-alavanca': ({ tone, noise }) => {
    noise({ filter: 'bandpass', from: 520, to: 340, q: 4, attack: 0.04, length: 0.12, peak: 0.12 });
    [0, 0.03, 0.06].forEach((at, i) => noise({ filter: 'bandpass', from: 2600 - i * 300, q: 5, at, length: 0.018, peak: 0.16 }));
    const hit = 0.08;
    tone({ wave: 'sine', from: 110, to: 42, at: hit, length: 0.32, peak: 0.45 });
    noise({ filter: 'lowpass', from: 1400, to: 160, at: hit, length: 0.14, peak: 0.3 });
    tone({ wave: 'triangle', from: 330, to: 250, at: hit, length: 0.12, peak: 0.1 });
    tone({ wave: 'sine', from: 1480, at: hit + 0.01, length: 0.16, peak: 0.04 });
    noise({ filter: 'bandpass', from: 900, to: 700, q: 8, at: hit + 0.05, attack: 0.02, length: 0.3, peak: 0.05 });
  },
  // O giro inteiro, do clique a `pauseEnd`. Um tique por carta que cruza o centro (`reelTicks`): a lingueta de ferro (a única voz quadrada,
  // uma por carta) e a batida na madeira; na desaceleração, mais graves e mais baixos, para o coração ficar na frente. A tensão sobe no giro
  // rápido (o vento do rolo e um bordão); o coração bate na desaceleração, espaçando com o rolo; e a pausa quase alinhada é silêncio.
  // Todos os instantes vêm de `SLOT_AT` e `reelTicks`: a especial gira igual até a pausa, e a mesma receita serve às duas.
  'slot-giro': ({ tone, noise }) => {
    const fast = s(SLOT_AT.fastEnd);
    const slow = s(SLOT_AT.decelEnd);
    for (const ms of reelTicks(REEL.cards - 1, false)) {
      const at = s(ms);
      const late = at >= fast;
      tone({ wave: 'square', from: late ? 260 : 420, to: late ? 190 : 330, at, length: late ? 0.035 : 0.022, peak: late ? 0.03 : 0.04 });
      noise({ filter: 'bandpass', from: late ? 1300 : 2300, q: 4, at, length: late ? 0.03 : 0.018, peak: late ? 0.09 : 0.12 });
    }
    noise({ filter: 'lowpass', from: 220, to: 900, attack: fast * 0.85, length: fast + 0.1, peak: 0.08 });
    tone({ wave: 'sawtooth', from: 55, to: 82, attack: fast * 0.9, length: fast + 0.1, peak: 0.05 });
    tone({ wave: 'sine', from: 110, to: 165, attack: fast * 0.9, length: fast + 0.1, peak: 0.05 });
    tone({ wave: 'sine', from: 41, at: fast, attack: 0.3, length: slow - fast, peak: 0.08 });
    // Um "tum-tum" a cada ~0,6 s da desaceleração, espaçando junto com o rolo; o último acaba antes de ele parar.
    const beats = Math.max(3, Math.round((slow - fast) / HEARTBEAT_S));
    for (let i = 0; i < beats; i++) {
      const at = fast + (0.03 + 0.72 * (i / (beats - 1)) ** 1.3) * (slow - fast);
      tone({ wave: 'sine', from: 64, to: 40, at, length: 0.16, peak: 0.42 });
      noise({ filter: 'lowpass', from: 260, to: 80, at, length: 0.08, peak: 0.14 });
      tone({ wave: 'sine', from: 56, to: 36, at: at + 0.17, length: 0.13, peak: 0.3 });
    }
  },
  // A trava: o baque seco do rolo que assenta, a madeira e o trinco. Curta e quase sem sala.
  'slot-trava': ({ tone, noise }) => {
    tone({ wave: 'sine', from: 125, to: 40, length: 0.24, peak: 0.5 });
    noise({ filter: 'lowpass', from: 1800, to: 140, length: 0.08, peak: 0.34 });
    noise({ filter: 'bandpass', from: 950, q: 2.5, length: 0.035, peak: 0.22 });
    tone({ wave: 'triangle', from: 440, to: 300, length: 0.05, peak: 0.08 });
  },
  // A fanfarra da numérica, logo depois do baque: duas notas curtas de trompa (lá, ré) e o acorde aberto que fica, com o coro e um tímpano.
  'slot-fanfarra': (voices) => {
    brass(voices, A3, 0.04, 0.16, 0.13);
    brass(voices, D4, 0.16, 0.16, 0.13);
    const hold = 0.3;
    for (const [hz, peak] of [[D3, 0.1], [D4, 0.12], [A4, 0.1], [D5, 0.08]] as const) brass(voices, hz, hold, 0.85, peak);
    choir(voices, A4, hold, 0.95, 0.05);
    choir(voices, D5, hold, 0.9, 0.04);
    timpani(voices, hold, 0.3);
  },
  // A da especial: o rufar que cresce, a chamada de três notas subindo, o acorde aberto em quatro oitavas sobre um estrondo grave, o coro
  // mais alto, o sino da torre e um segundo tímpano. Mais longa e mais cheia, e ainda acaba antes da batida do Slot.
  'slot-fanfarra-especial': (voices) => {
    const { tone, noise } = voices;
    noise({ filter: 'lowpass', from: 160, to: 520, attack: 0.3, length: 0.42, peak: 0.16 });
    tone({ wave: 'sine', from: 55, to: 62, attack: 0.3, length: 0.42, peak: 0.12 });
    brass(voices, A3, 0.06, 0.14, 0.12);
    brass(voices, D4, 0.18, 0.14, 0.12);
    brass(voices, A4, 0.3, 0.14, 0.12);
    const hold = 0.42;
    for (const [hz, peak] of [[D2, 0.1], [D3, 0.1], [D4, 0.11], [A4, 0.1], [D5, 0.09], [A5, 0.05]] as const) brass(voices, hz, hold, 1.3, peak);
    tone({ wave: 'sine', from: 70, to: 32, at: hold, length: 0.7, peak: 0.4 });
    choir(voices, A4, hold, 1.35, 0.06);
    choir(voices, D5, hold + 0.1, 1.25, 0.05);
    choir(voices, A5, hold + 0.2, 1.15, 0.03);
    tone({ wave: 'sine', from: D5, at: hold, length: 1.2, peak: 0.06 });
    tone({ wave: 'sine', from: D5 * 2.76, at: hold, length: 0.6, peak: 0.025 });
    timpani(voices, hold, 0.34);
    timpani(voices, hold + 0.5, 0.22);
  },
};

/**
 * Quanto de cada pista vai à sala (spec dos sons premium §5.3): o frequente quase seco (o ouvido cansa da cauda que se repete), os golpes
 * e os sinos um pouco mais, as cenas bem mais, e o que é celestial (a Ressurreição, a abertura) o máximo.
 */
const SEND: Record<Cue, number> = {
  carta: 0.06,
  'carta-curva': 0.06,
  pouso: 0.05,
  momento: 0.08,
  fusao: 0.2,
  compra: 0.04,
  quebra: 0.08,
  'golpe-leve': 0.1,
  'golpe-medio': 0.1,
  'golpe-forte': 0.12,
  vez: 0.15,
  chat: 0.08,
  vitoria: 0.25,
  derrota: 0.25,
  urgencia: 0.04,
  espada: 0.2,
  fita: 0.06,
  quadra: 0.2,
  'ataque-absoluto': 0.25,
  'defesa-absoluta': 0.25,
  exodia: 0.25,
  devastacao: 0.25,
  'devastacao-cancelada': 0.2,
  'reflect-armado': 0.3,
  'reflect-cometa': 0.25,
  'reflect-segurado': 0.25,
  'reflect-cancelado': 0.2,
  ressurreicao: 0.4,
  cura: 0.15,
  veneno: 0.12,
  'veneno-gota': 0.15,
  morte: 0.25,
  silencio: 0.04,
  gelo: 0.3,
  'gelo-quebra': 0.2,
  pureza: 0.35,
  'golpe-final': 0.2,
  'abertura-titulo': 0.4,
  'peleja-pano': 0.1,
  'peleja-choque': 0.25,
  embaralhar: 0.05,
  descarte: 0.08,
  mausoleu: 0.4,
  'ui-foco': 0,
  'ui-clique': 0,
  // O Slot: os tiques e a trava quase secos (a madeira perto), o coração e a alavanca um pouco mais, as fanfarras na sala, a especial cheia.
  'slot-alavanca': 0.1,
  'slot-giro': 0.08,
  'slot-trava': 0.06,
  'slot-fanfarra': 0.3,
  'slot-fanfarra-especial': 0.4,
  oponente: 0.25,
  'menu-entra': 0.1,
  'menu-volta': 0.08,
  'menu-escolhe': 0.05,
  'menu-liga': 0.04,
  'menu-desliga': 0.04,
  guizos: 0.2,
  busca: 0.25,
  'sorteio-sobe': 0.2,
  'sorteio-giro': 0.12,
  'sorteio-tique': 0.05,
  'sorteio-tique-lento': 0.12,
  'sorteio-seu': 0.3,
  'sorteio-dele': 0.25,
};

/** Os desvios de cada `play` (spec §5.3): altura da síntese ±2%, da amostra ±3%; volume só para baixo (o pico da receita é o teto). */
const SYNTH_PITCH = 0.02;
const SYNTH_DROP_DB = 1;
const SAMPLE_PITCH = 0.03;
const SAMPLE_DROP_DB = 1.5;
/** A mesma pista disparada de novo antes disto (s) soa 6 dB abaixo (spec §5.5). */
const REPEAT_SECONDS = 0.04;
const REPEAT_GAIN = 0.5;

const fromDb = (db: number): number => 10 ** (db / 20);

/** Quanto o corte leva para zerar o que está soando. */
const CUT_SECONDS = 0.08;

export interface SynthOptions {
  /** O banco de amostras, se já carregou; sem ele as pistas tocam só a síntese. */
  bank?: SampleBank;
  /** O sorteio dos desvios (os testes fixam). */
  random?: () => number;
}

/** O sintetizador sobre `ctx`: a cadeia de saída (sala, volume geral e limitador) é montada uma vez, e cada pista liga as vozes nela. */
export function createSynth(ctx: AudioContext, options: SynthOptions = {}): Required<Synth> {
  const random = options.random ?? Math.random;
  let bank = options.bank ?? null;
  const master = ctx.createGain();
  master.gain.value = MASTER_GAIN;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  master.connect(limiter).connect(ctx.destination);
  const space = createSpace(ctx, master);

  const noise = noiseBuffer(ctx);
  /** Um desvio em [-spread, +spread], como fator. */
  const swing = (spread: number) => 1 + (random() * 2 - 1) * spread;
  /** Uma queda de 0 a `db` decibéis, como fator. */
  const drop = (db: number) => fromDb(-random() * db);
  // Cada pista passa por um ganho próprio (e manda à sala por outro), para o corte (`cut`) zerar o que ainda soa sem mexer no volume
  // geral. Os dois ficam na lista até a última voz da pista acabar.
  // Quando a pista acaba (ou é cortada), os dois se soltam da cadeia: numa sessão de horas, nada se acumula a cada toque.
  const live: Array<{ bus: GainNode; send: GainNode | null; end: number }> = [];
  const lastPlayed = new Map<Cue, number>();
  const release = ({ bus, send }: { bus: GainNode; send: GainNode | null }) => {
    bus.disconnect();
    send?.disconnect();
  };
  const prune = () => {
    for (let i = live.length - 1; i >= 0; i--) {
      if (live[i]!.end > ctx.currentTime) continue;
      release(live[i]!);
      live.splice(i, 1);
    }
  };
  return {
    play: (cue) => {
      prune();
      const now = ctx.currentTime;
      const previous = lastPlayed.get(cue);
      lastPlayed.set(cue, now);
      const bus = ctx.createGain();
      bus.gain.value = previous !== undefined && now - previous < REPEAT_SECONDS ? REPEAT_GAIN : 1;
      bus.connect(master);
      // A pista seca (a de UI) nem cria envio.
      let send: GainNode | null = null;
      if (SEND[cue] > 0) {
        send = ctx.createGain();
        send.gain.value = SEND[cue];
        bus.connect(send).connect(space.input);
      }
      // Um desvio por pista, igual para todas as vozes dela: a receita continua afinada consigo mesma.
      const pitch = swing(SYNTH_PITCH);
      const level = drop(SYNTH_DROP_DB);
      let end = now;
      const track = (spec: Voice) => {
        end = Math.max(end, now + (spec.at ?? 0) + spec.length);
      };
      const vary = <T extends Voice>(spec: T): T => ({
        ...spec,
        from: spec.from * pitch,
        ...(spec.to === undefined ? {} : { to: spec.to * pitch }),
        peak: spec.peak * level,
      });
      RECIPES[cue]({
        tone: (spec) => {
          track(spec);
          playTone(ctx, bus, vary(spec));
        },
        noise: (spec) => {
          track(spec);
          playNoise(ctx, bus, noise, vary(spec));
        },
        sample: (spec) => {
          const buffer = bank?.pick(spec.bank) ?? null;
          if (buffer === null) return;
          const rate = (spec.rate ?? 1) * swing(SAMPLE_PITCH);
          end = Math.max(end, playSample(ctx, bus, buffer, spec, rate, spec.peak * drop(SAMPLE_DROP_DB)));
        },
      });
      live.push({ bus, send, end });
    },
    cut: () => {
      const now = ctx.currentTime;
      const cut = live.splice(0);
      for (const { bus, send } of cut) {
        for (const gain of send === null ? [bus.gain] : [bus.gain, send.gain]) {
          gain.cancelScheduledValues?.(now);
          gain.setValueAtTime(gain.value, now);
          gain.linearRampToValueAtTime(0, now + CUT_SECONDS);
        }
      }
      // A cauda que a sala já guardou também some, e o que foi cortado se solta depois do fade.
      space.silence(CUT_SECONDS);
      globalThis.setTimeout(() => cut.forEach(release), CUT_SECONDS * 1000 + 50);
    },
    setBank: (loaded) => {
      bank = loaded;
    },
  };
}

export default createSynth;
