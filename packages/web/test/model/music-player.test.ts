// O tocador da música de fundo (spec 2026-12-10-musica-de-fundo §4.2), com um contexto de áudio falso: o que importa é qual faixa começa,
// em loop, qual é apagada, e que nenhuma falha (rede, decodificação) escapa.
import { describe, expect, it } from 'vitest';
import { DEFAULT_MUSIC_VOLUME, musicGain, TRACK_LEVEL } from '../../src/model/music.ts';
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

const URLS = { calma: 'calma.m4a', animada: 'jiga.m4a', tensa: 'batalha.m4a', menu: 'menu.m4a' };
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
    music.setTrack('calma');
    await flush();
    expect(playing(sources)).toEqual(['calma.m4a']);
    expect(sources[0]!.loop).toBe(true);
  });

  it('a tensa apaga a calma (que para no fim da transição) e começa a batalha', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setTrack('calma');
    await flush();
    music.setTrack('tensa');
    await flush();
    expect(playing(sources)).toEqual(['batalha.m4a']);
    expect(sources[0]!.stoppedAt).toBeGreaterThan(10);
  });

  it('pedidos seguidos antes de carregar tocam só o último', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setTrack('calma');
    music.setTrack('tensa');
    music.setTrack('calma');
    await flush();
    expect(playing(sources)).toEqual(['calma.m4a']);
  });

  it('o mesmo clima de novo não recomeça a faixa', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setTrack('calma');
    await flush();
    music.setTrack('calma');
    await flush();
    expect(sources).toHaveLength(1);
  });

  it('null apaga a música', async () => {
    const { ctx, sources } = fakeContext();
    const music = createMusic(ctx, URLS, fetchFile);
    music.setTrack('calma');
    await flush();
    music.setTrack(null);
    expect(playing(sources)).toEqual([]);
  });

  it('a decodificação recusada (o navegador sem AAC) não lança e nada toca', async () => {
    const { ctx, sources } = fakeContext({ failDecode: true });
    const music = createMusic(ctx, URLS, fetchFile);
    expect(() => music.setTrack('calma')).not.toThrow();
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

  it('na mesa, a faixa seguinte já vem baixada; do menu, nenhuma: quem só olha as telas não baixa a música da partida', async () => {
    const music = createMusic(fakeContext().ctx, URLS, fetchFile);
    fetched.length = 0;
    music.setTrack('menu');
    await flush();
    expect(fetched).toEqual(['menu.m4a']);
    music.setTrack('calma');
    await flush();
    expect(fetched).toEqual(['menu.m4a', 'calma.m4a', 'jiga.m4a']);
    music.setTrack('animada');
    await flush();
    expect(fetched).toEqual(['menu.m4a', 'calma.m4a', 'jiga.m4a', 'batalha.m4a']);
  });

  it('o tema do menu soa mais alto que a música da mesa, e do silêncio entra logo: ele abre com uma virada', async () => {
    const rise = async (track: 'menu' | 'calma') => {
      const { ctx, gains } = fakeContext();
      createMusic(ctx, URLS, fetchFile).setTrack(track);
      await flush();
      return gains.at(-1)!.gain.ramps[0]!;
    };
    const [menu, table] = [await rise('menu'), await rise('calma')];
    expect(menu.to).toBe(TRACK_LEVEL.menu);
    expect(table.to).toBe(1);
    expect(menu.at - 10).toBeLessThanOrEqual(0.2);
    expect(table.at - 10).toBeGreaterThan(1);
  });

  it('nem no volume máximo o tema passa da escala', () => {
    expect(musicGain(1) * TRACK_LEVEL.menu).toBeLessThan(1);
  });
});
