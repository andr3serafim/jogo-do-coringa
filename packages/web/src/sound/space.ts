// A sala dos sons (spec dos sons premium §5.3): uma reverberação escura e compartilhada, feita em código. A resposta ao impulso é ruído
// estéreo que decai em ~1,8 s, passado num passa-baixas de um polo (o brilho some primeiro, como numa nave de pedra). Cada pista manda
// a ela um pouco do som (o envio da pista); o frequente quase nada, as cenas raras bem mais.

/** Até onde a cauda chega a −60 dB, em s. */
const TAIL_SECONDS = 1.8;
/** O atraso antes da primeira reflexão, em s: separa o golpe seco da sala. */
const PRE_DELAY_SECONDS = 0.012;
/** O corte do passa-baixas da cauda, em Hz: abaixo daqui, a sala soa escura. */
const DARK_HZ = 3500;

/** Preenche um canal da resposta: silêncio no pré-atraso, depois ruído que decai e escurece. */
function fillChannel(samples: Float32Array, sampleRate: number): void {
  const decay = Math.log(1000) / TAIL_SECONDS;
  const smoothing = 1 - Math.exp((-2 * Math.PI * DARK_HZ) / sampleRate);
  const start = Math.round(PRE_DELAY_SECONDS * sampleRate);
  let filtered = 0;
  for (let i = start; i < samples.length; i++) {
    const t = (i - start) / sampleRate;
    filtered += smoothing * (Math.random() * 2 - 1 - filtered);
    samples[i] = filtered * Math.exp(-decay * t);
  }
}

export interface Space {
  /** Onde os envios das pistas se ligam: a sala de agora (muda depois de `silence`). */
  readonly input: AudioNode;
  /**
   * Cala a cauda em `fadeSeconds` (o pulo de uma cena). Fechar e reabrir o mesmo retorno traria a cauda de volta, porque a reverberação
   * guarda o que ouviu: a sala velha some e se solta, e as pistas seguintes ganham uma sala nova, com a mesma resposta.
   */
  silence(fadeSeconds: number): void;
}

/** A sala sobre `ctx`, ligada a `out` por um retorno próprio: quem quiser reverberação liga um envio em `input`. */
export function createSpace(ctx: BaseAudioContext, out: AudioNode): Space {
  const length = Math.round((TAIL_SECONDS + PRE_DELAY_SECONDS) * ctx.sampleRate);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  // Os dois canais com ruído diferente: a cauda abre no estéreo.
  fillChannel(impulse.getChannelData(0), ctx.sampleRate);
  fillChannel(impulse.getChannelData(1), ctx.sampleRate);
  const build = () => {
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 1;
    convolver.connect(wet).connect(out);
    return { convolver, wet };
  };
  let room = build();
  return {
    get input() {
      return room.convolver;
    },
    silence: (fadeSeconds) => {
      const old = room;
      const now = ctx.currentTime;
      old.wet.gain.cancelScheduledValues?.(now);
      old.wet.gain.setValueAtTime(old.wet.gain.value, now);
      old.wet.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      room = build();
      globalThis.setTimeout(() => {
        old.convolver.disconnect();
        old.wet.disconnect();
      }, fadeSeconds * 1000 + 50);
    },
  };
}
