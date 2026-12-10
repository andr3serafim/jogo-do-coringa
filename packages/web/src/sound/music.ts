// O tocador da música de fundo (spec 2026-12-10-musica-de-fundo §4.2). Chunk à parte: só chega quando a partida pede uma faixa, com o
// contexto de áudio já tocando (`controller.ts`). Toca no mesmo `AudioContext` dos efeitos, mas com saída própria: volume fixo, abaixo
// dos efeitos, e fora do limitador deles.
//
// As faixas são loops prontos (o ponto de emenda e a mistura da volta já estão no arquivo; `music/LEIAME.md`): basta o `loop` da fonte. A
// troca de clima é cruzada; a faixa nova chega por `fetch` e `decodeAudioData`, e a outra é buscada logo depois, para a primeira troca
// já ser cruzada. Uma falha (rede, navegador que não decodifica AAC) deixa a música muda, sem erro.
import { DEFAULT_MUSIC_VOLUME, musicGain, type Mood } from '../model/music.ts';
import type { Music } from './controller.ts';

/** A troca de clima: a faixa velha desce e a nova sobe em tanto tempo, em s. */
const CROSSFADE = 2;
/** A primeira faixa sobe do silêncio, e a última apaga, neste tempo, em s. */
const FADE_IN = 1.5;
const FADE_OUT = 1.5;
/** O volume escolhido muda suave, sem estalo, nesta constante de tempo (s). */
const VOLUME_GLIDE = 0.05;
/** O abaixar das cenas fortes: até esta fração, em tanto tempo; segura e volta. */
const DUCK_LEVEL = 0.3;
const DUCK_DOWN = 0.25;
const DUCK_HOLD = 3;
const DUCK_UP = 1.5;

const MOODS: readonly Mood[] = ['calma', 'tensa'];
/** O arquivo de cada clima, em `music/`. */
const FILE: Record<Mood, string> = { calma: './music/calma.m4a', tensa: './music/batalha.m4a' };

interface Track {
  mood: Mood;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** As URLs das faixas, como o Vite as serve (só o texto da URL entra no chunk). */
export function musicUrls(): Partial<Record<Mood, string>> {
  const served = import.meta.glob<string>('./music/*.m4a', { query: '?url', import: 'default', eager: true });
  return Object.fromEntries(MOODS.flatMap((mood) => (served[FILE[mood]] ? [[mood, served[FILE[mood]]]] : [])));
}

export function createMusic(
  ctx: BaseAudioContext,
  urls: Partial<Record<Mood, string>> = musicUrls(),
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Music {
  const out = ctx.createGain();
  // O volume da saída: bem baixo por padrão, só de fundo, sem cobrir os efeitos (que saem a 0,8 pelo limitador); o menu o ajusta.
  out.gain.value = musicGain(DEFAULT_MUSIC_VOLUME);
  out.connect(ctx.destination);
  const ducker = ctx.createGain();
  ducker.connect(out);

  const buffers = new Map<Mood, Promise<AudioBuffer | null>>();
  let wanted: Mood | null = null;
  let playing: Track | null = null;

  /** A faixa decodificada, uma vez só; a que falhou sai do cache, e o próximo pedido tenta de novo. */
  function load(mood: Mood): Promise<AudioBuffer | null> {
    const cached = buffers.get(mood);
    if (cached) return cached;
    const url = urls[mood];
    const pending = (async () => {
      if (url === undefined) return null;
      const response = await fetchFile(url);
      if (!response.ok) throw new Error(`faixa recusada: ${url}`);
      return ctx.decodeAudioData(await response.arrayBuffer());
    })().catch(() => {
      buffers.delete(mood);
      return null;
    });
    buffers.set(mood, pending);
    return pending;
  }

  function fadeOut(track: Track, seconds: number): void {
    const now = ctx.currentTime;
    const { gain } = track.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + seconds);
    track.source.stop(now + seconds + 0.05);
  }

  function start(mood: Mood, buffer: AudioBuffer, fadeIn: number): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + fadeIn);
    source.connect(gain);
    gain.connect(ducker);
    source.start();
    playing = { mood, source, gain };
  }

  return {
    setMood(mood) {
      if (mood === wanted) return;
      wanted = mood;
      const crossing = playing !== null;
      if (playing !== null) {
        fadeOut(playing, mood === null ? FADE_OUT : CROSSFADE);
        playing = null;
      }
      if (mood === null) return;
      void load(mood).then((buffer) => {
        // Outro clima foi pedido enquanto esta carregava, ou ela já está tocando (dois pedidos do mesmo clima no ar).
        if (buffer === null || wanted !== mood || playing?.mood === mood) return;
        try {
          start(mood, buffer, crossing ? CROSSFADE : FADE_IN);
        } catch {
          // A música é enfeite: um nó recusado nunca derruba a partida.
        }
        for (const other of MOODS) if (other !== mood) void load(other);
      });
    },
    setVolume(volume) {
      out.gain.setTargetAtTime(musicGain(volume), ctx.currentTime, VOLUME_GLIDE);
    },
    duck() {
      const now = ctx.currentTime;
      const { gain } = ducker;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(DUCK_LEVEL, now + DUCK_DOWN);
      gain.linearRampToValueAtTime(DUCK_LEVEL, now + DUCK_DOWN + DUCK_HOLD);
      gain.linearRampToValueAtTime(1, now + DUCK_DOWN + DUCK_HOLD + DUCK_UP);
    },
  };
}
