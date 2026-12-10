// O tocador da música de fundo (spec 2026-12-10-musica-de-fundo §4.2), com um contexto de áudio falso: o que importa é qual faixa começa,
// em loop, qual é apagada, e que nenhuma falha (rede, decodificação) escapa.
import { describe, expect, it } from 'vitest';
import { DEFAULT_MUSIC_VOLUME, musicGain } from '../../src/model/music.ts';
import { createMusic } from '../../src/sound/music.ts';

class FakeParam {
  value = 1;
  ramps: { to: number; at: number }[] = [];
  targets: number[] = [];
  setTargetAtTime(to: number) {
    this.targets.push(to);
  }
  cancelScheduledValues() {}
  setValueAtTime(value: number) {
    this.value = value;
  }
  linearRampToValueAtTime(to: number, at: number) {
    this.ramps.push({ to, at });
  }
}

class FakeNode {
  connect() {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: { name: string } | null = null;
  loop = false;
  started = false;
  stoppedAt: number | null = null;
  start() {
    this.started = true;
  }
  stop(at: number) {
    this.stoppedAt = at;
  }
}

function fakeContext(options: { failDecode?: boolean } = {}) {
  const sources: FakeSource[] = [];
  const gains: FakeGain[] = [];
  const ctx = {
    currentTime: 10,
    destination: new FakeNode(),
    createGain() {
      const gain = new FakeGain();
      gains.push(gain);
      return gain;
    },
    createBufferSource() {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    decodeAudioData(data: ArrayBuffer) {
      if (options.failDecode) return Promise.reject(new Error('formato não suportado'));
      return Promise.resolve({ name: new TextDecoder().decode(data) });
    },
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources, gains };
}

const URLS = { calma: 'calma.m4a', tensa: 'batalha.m4a' };
const fetched: string[] = [];
const fetchFile = (url: string) => {
  fetched.push(url);
  return Promise.resolve(new Response(url));
};
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise<void>((resolve) => setTimeout(resolve, 0));
};
const playing = (sources: FakeSource[]) => sources.filter((s) => s.started && s.stoppedAt === null).map((s) => s.buffer?.name);

describe('o tocador da música de fundo', () => {
  it('a música nasce no volume padrão, bem baixo (o autor pediu "bem baixinho")', () => {
    const { ctx, gains } = fakeContext();
    createMusic(ctx, URLS, fetchFile);
    expect(gains[0]!.gain.value).toBe(musicGain(DEFAULT_MUSIC_VOLUME));
    expect(gains[0]!.gain.value).toBeLessThan(0.15);
  });

  it('setVolume leva a saída ao ganho do volume escolhido', () => {
    const { ctx, gains } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setVolume(1);
    expect(gains[0]!.gain.targets.at(-1)).toBe(musicGain(1));
    music.setVolume(0);
    expect(gains[0]!.gain.targets.at(-1)).toBe(0);
  });


  it('a calma baixa, decodifica e começa em loop', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setMood('calma');
    await flush();
    expect(playing(sources)).toEqual(['calma.m4a']);
    expect(sources[0]!.loop).toBe(true);
  });

  it('a tensa apaga a calma (que para no fim da transição) e começa a batalha', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setMood('calma');
    await flush();
    music.setMood('tensa');
    await flush();
    expect(playing(sources)).toEqual(['batalha.m4a']);
    expect(sources[0]!.stoppedAt).toBeGreaterThan(10);
  });

  it('pedidos seguidos antes de carregar tocam só o último', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setMood('calma');
    music.setMood('tensa');
    music.setMood('calma');
    await flush();
    expect(playing(sources)).toEqual(['calma.m4a']);
  });

  it('o mesmo clima de novo não recomeça a faixa', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setMood('calma');
    await flush();
    music.setMood('calma');
    await flush();
    expect(sources).toHaveLength(1);
  });

  it('null apaga a música', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setMood('calma');
    await flush();
    music.setMood(null);
    expect(playing(sources)).toEqual([]);
  });

  it('a decodificação recusada (o navegador sem AAC) não lança e nada toca', async () => {
    const { ctx, sources } = fakeContext({ failDecode: true });
    const music = createMusic(ctx, URLS, fetchFile);
    expect(() => music.setMood('calma')).not.toThrow();
    await flush();
    expect(playing(sources)).toEqual([]);
  });

  it('duck abaixa a música e a devolve depois', async () => {
    const { ctx, gains } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.duck();
    const ramps = gains.flatMap((g) => g.gain.ramps);
    expect(ramps.some((r) => r.to < 0.5)).toBe(true);
    expect(ramps.at(-1)?.to).toBe(1);
  });
});
