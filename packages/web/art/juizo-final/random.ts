// Números aleatórios com semente para a cinemática: a cena é uma função pura do tempo, e duas renderizações dão os mesmos bytes.
// `Math.random` é proibido em `art/juizo-final/`.

/** O gerador mulberry32: rápido, 32 bits de estado, valores em [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
