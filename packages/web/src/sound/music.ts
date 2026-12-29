// O tocador da música de fundo (spec 2026-12-10-musica-de-fundo §4.2). Chunk à parte: só chega quando uma tela pede uma faixa, com o
// contexto de áudio já tocando (`controller.ts`). Toca no mesmo `AudioContext` dos efeitos, mas com saída própria: volume fixo, abaixo
// dos efeitos, e fora do limitador deles.
//
// As faixas são loops prontos (o ponto de emenda e a mistura da volta já estão no arquivo; `music/LEIAME.md`): basta o `loop` da fonte. A
// troca de clima é cruzada; a faixa nova chega por `fetch` e `decodeAudioData`, e na mesa a seguinte é buscada logo depois, para a primeira troca
// já ser cruzada. Uma falha (rede, navegador que não decodifica AAC) deixa a música muda, sem erro.
import { DEFAULT_MUSIC_VOLUME, musicGain, TRACK_LEVEL, type Track } from '../model/music.ts';
import type { Music } from './controller.ts';

/** A troca de clima: a faixa velha desce e a nova sobe em tanto tempo, em s. */
const CROSSFADE = 2;
/** A primeira faixa sobe do silêncio, e a última apaga, neste tempo, em s. */
const FADE_IN = 1.5;
/** O tema do menu abre com uma virada de zabumba e palmas: subindo devagar, ela se perderia. */
const MENU_FADE_IN = 0.15;
const FADE_OUT = 1.5;
/** O volume escolhido muda suave, sem estalo, nesta constante de tempo (s). */
const VOLUME_GLIDE = 0.05;
/** O abaixar das cenas fortes: até esta fração, em tanto tempo; segura e volta. */
const DUCK_LEVEL = 0.3;
const DUCK_DOWN = 0.25;
const DUCK_HOLD = 3;
const DUCK_UP = 1.5;

/** O arquivo de cada faixa, em `music/`. */
const FILE: Record<Track, string> = { calma: './music/calma.m4a', animada: './music/jiga.m4a', tensa: './music/batalha.m4a', menu: './music/menu.m4a' };
const TRACKS = Object.keys(FILE) as Track[];
/** A faixa que vem a seguir, buscada de antemão. Do menu, nenhuma: quem só olha as telas não baixa a música da partida. */
const NEXT: Partial<Record<Track, Track>> = { calma: 'animada', animada: 'tensa' };

interface Playing {
  track: Track;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** As URLs das faixas, como o Vite as serve (só o texto da URL entra no chunk). */
export function musicUrls(): Partial<Record<Track, string>> {
  const served = import.meta.glob<string>('./music/*.m4a', { query: '?url', import: 'default', eager: true });
  return Object.fromEntries(TRACKS.flatMap((track) => (served[FILE[track]] ? [[track, served[FILE[track]]]] : [])));
}

export function createMusic(
  ctx: BaseAudioContext,
  urls: Partial<Record<Track, string>> = musicUrls(),
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Music {
  const out = ctx.createGain();
  // O volume da saída: bem baixo por padrão, só de fundo, sem cobrir os efeitos (que saem a 0,8 pelo limitador); o menu o ajusta.
  out.gain.value = musicGain(DEFAULT_MUSIC_VOLUME);
  out.connect(ctx.destination);
  const ducker = ctx.createGain();
  ducker.connect(out);

  const buffers = new Map<Track, Promise<AudioBuffer | null>>();
  let wanted: Track | null = null;
  let playing: Playing | null = null;

  /** A faixa decodificada, uma vez só; a que falhou sai do cache, e o próximo pedido tenta de novo. */
  function load(track: Track): Promise<AudioBuffer | null> {
    const cached = buffers.get(track);
    if (cached) return cached;
    const url = urls[track];
    const pending = (async () => {
      if (url === undefined) return null;
      const response = await fetchFile(url);
      if (!response.ok) throw new Error(`faixa recusada: ${url}`);
      return ctx.decodeAudioData(await response.arrayBuffer());
    })().catch(() => {
      buffers.delete(track);
      return null;
    });
    buffers.set(track, pending);
    return pending;
  }

  function fadeOut(old: Playing, seconds: number): void {
    const now = ctx.currentTime;
    const { gain } = old.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + seconds);
    old.source.stop(now + seconds + 0.05);
  }

  function start(track: Track, buffer: AudioBuffer, fadeIn: number): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(TRACK_LEVEL[track], now + fadeIn);
    source.connect(gain);
    gain.connect(ducker);
    source.start();
    playing = { track, source, gain };
  }

  return {
    setTrack(track) {
      if (track === wanted) return;
      wanted = track;
      const crossing = playing !== null;
      if (playing !== null) {
        fadeOut(playing, track === null ? FADE_OUT : CROSSFADE);
        playing = null;
      }
      if (track === null) return;
      void load(track).then((buffer) => {
        // Outra faixa foi pedida enquanto esta carregava, ou ela já está tocando (dois pedidos da mesma faixa no ar).
        if (buffer === null || wanted !== track || playing?.track === track) return;
        try {
          start(track, buffer, crossing ? CROSSFADE : track === 'menu' ? MENU_FADE_IN : FADE_IN);
        } catch {
          // A música é enfeite: um nó recusado nunca derruba a partida.
        }
        const next = NEXT[track];
        if (next !== undefined) void load(next);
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
