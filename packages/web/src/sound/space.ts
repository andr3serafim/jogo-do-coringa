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

/** A sala sobre `ctx`, ligada a `out`: quem quiser reverberação liga um envio em `input`. */
export function createSpace(ctx: BaseAudioContext, out: AudioNode): { input: AudioNode } {
  const length = Math.round((TAIL_SECONDS + PRE_DELAY_SECONDS) * ctx.sampleRate);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  // Os dois canais com ruído diferente: a cauda abre no estéreo.
  fillChannel(impulse.getChannelData(0), ctx.sampleRate);
  fillChannel(impulse.getChannelData(1), ctx.sampleRate);
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  convolver.connect(out);
  return { input: convolver };
}
