// O controlador e a música de fundo (spec 2026-12-10-musica-de-fundo §4.2): ele guarda o clima pedido e só carrega o tocador com um
// contexto tocando, o som e a música ligados e um clima pedido. O tocador aqui é um falso que anota o que lhe pediram.
import { describe, expect, it } from 'vitest';
import type { Track } from '../../src/model/music.ts';
import { SoundController, type AudioContextLike, type Music, type Synth } from '../../src/sound/controller.ts';

class FakeContext implements AudioContextLike {
  state: AudioContextLike['state'] = 'running';
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

function rig(options: { enabled?: boolean; music?: boolean; volume?: number; failMusic?: boolean; startSuspended?: boolean } = {}) {
  const moods: (Track | null)[] = [];
  const ducks: number[] = [];
  const volumes: number[] = [];
  let musicLoads = 0;
  // Um documento de mentira: só os ouvintes e a visibilidade da aba.
  const target = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
  const player: Music = {
    setTrack: (track) => void moods.push(track),
    duck: () => void ducks.push(moods.length),
    setVolume: (volume) => void volumes.push(volume),
  };
  const synth: Synth = { play() {} };
  const controller = new SoundController(
    {
      createContext() {
        const ctx = new FakeContext();
        if (options.startSuspended) ctx.state = 'suspended';
        return ctx;
      },
      loadSynth: () => Promise.resolve(synth),
      loadMusic() {
        musicLoads += 1;
        return options.failMusic ? Promise.reject(new Error('sem rede')) : Promise.resolve(player);
      },
    },
    options.enabled ?? true,
    options.music ?? true,
    options.volume,
  );
  controller.attach(target);
  return {
    controller,
    moods,
    ducks,
    volumes,
    get musicLoads() {
      return musicLoads;
    },
    /** A aba some (outra aba à frente) ou volta. */
    setVisible(visible: boolean) {
      target.visibilityState = visible ? 'visible' : 'hidden';
      target.dispatchEvent(new Event('visibilitychange'));
    },
    gesture: async () => {
      target.dispatchEvent(new Event('click'));
      await flush();
    },
  };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('SoundController: a música de fundo', () => {
  it('antes de um gesto não carrega nada; o primeiro gesto carrega o tocador e toca o clima já pedido', async () => {
    const r = rig();
    r.controller.music('calma');
    await flush();
    expect(r.musicLoads).toBe(0);
    await r.gesture();
    expect(r.musicLoads).toBe(1);
    expect(r.moods).toEqual(['calma']);
  });

  it('um contexto que nasce suspenso toca a música assim que a retomada do gesto resolve', async () => {
    const r = rig({ startSuspended: true });
    r.controller.music('calma');
    await r.gesture();
    expect(r.moods).toEqual(['calma']);
  });

  it('sem clima pedido, o gesto não carrega o tocador', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music(null);
    await flush();
    expect(r.musicLoads).toBe(0);
  });

  it('as trocas de clima chegam ao tocador, que carrega uma vez só', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music('calma');
    await flush();
    r.controller.music('tensa');
    r.controller.music(null);
    expect(r.musicLoads).toBe(1);
    expect(r.moods).toEqual(['calma', 'tensa', null]);
  });

  it('a chave "Música" desligada apaga a música; religada, volta o clima pedido', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music('tensa');
    await flush();
    r.controller.setMusicEnabled(false);
    r.controller.setMusicEnabled(true);
    expect(r.moods).toEqual(['tensa', null, 'tensa']);
  });

  it('com a música desligada desde o começo, nada carrega', async () => {
    const r = rig({ music: false });
    r.controller.music('calma');
    await r.gesture();
    expect(r.musicLoads).toBe(0);
  });

  it('a chave "Som" é a geral: desligada, a música apaga; religada, volta', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music('calma');
    await flush();
    r.controller.setEnabled(false);
    r.controller.setEnabled(true);
    expect(r.moods).toEqual(['calma', null, 'calma']);
  });

  it('as pistas das cenas fortes abaixam a música; as comuns, não', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music('calma');
    await flush();
    r.controller.play('carta');
    r.controller.play('golpe-leve');
    r.controller.play('sorteio-tique');
    expect(r.ducks).toEqual([]);
    for (const cue of ['exodia', 'devastacao', 'ataque-absoluto', 'defesa-absoluta', 'ressurreicao', 'golpe-final', 'reflect-cometa', 'sorteio-giro'] as const) {
      r.controller.play(cue);
    }
    expect(r.ducks).toHaveLength(8);
  });

  it('a aba escondida apaga a música e a aba de volta a devolve: duas abas do jogo não tocam duas músicas', async () => {
    const r = rig();
    await r.gesture();
    r.controller.music('calma');
    await flush();
    r.setVisible(false);
    r.setVisible(true);
    expect(r.moods).toEqual(['calma', null, 'calma']);
  });

  it('a aba que abre escondida não carrega a música até aparecer', async () => {
    const r = rig();
    r.setVisible(false);
    await r.gesture();
    r.controller.music('calma');
    await flush();
    expect(r.musicLoads).toBe(0);
    r.setVisible(true);
    await flush();
    expect(r.moods).toEqual(['calma']);
  });

  it('o tocador que chega recebe o volume guardado; a barra muda o volume da faixa que toca', async () => {
    const r = rig({ volume: 0.3 });
    r.controller.music('calma');
    await r.gesture();
    expect(r.volumes).toEqual([0.3]);
    r.controller.setMusicVolume(0.9);
    expect(r.volumes).toEqual([0.3, 0.9]);
  });

  it('o volume mudado antes do tocador chegar vale quando ele chega', async () => {
    const r = rig();
    r.controller.setMusicVolume(0.2);
    r.controller.music('calma');
    await r.gesture();
    expect(r.volumes).toEqual([0.2]);
  });

  it('o tocador que não carrega não derruba nada, e o gesto seguinte tenta de novo', async () => {
    const r = rig({ failMusic: true });
    r.controller.music('calma');
    await r.gesture();
    expect(r.musicLoads).toBe(1);
    await r.gesture();
    expect(r.musicLoads).toBe(2);
    expect(r.moods).toEqual([]);
  });

  it('fora da mesa, o tema do menu toca depois do primeiro gesto', async () => {
    const r = rig();
    r.controller.menuMusic(true);
    await flush();
    expect(r.musicLoads).toBe(0);
    await r.gesture();
    expect(r.moods).toEqual(['menu']);
    r.controller.menuMusic(false);
    expect(r.moods).toEqual(['menu', null]);
  });

  it('a mesa manda enquanto está aberta, também no silêncio do fim; quando se fecha, o tema volta', async () => {
    const r = rig();
    r.controller.menuMusic(true);
    await r.gesture();
    r.controller.music('calma');
    r.controller.menuMusic(true);
    r.controller.music(null);
    expect(r.moods.at(-1)).toBeNull();
    expect(r.moods).not.toContain(undefined);
    r.controller.music(undefined);
    expect(r.moods.at(-1)).toBe('menu');
  });

  it('as chaves "Som" e "Música" valem para o tema', async () => {
    const r = rig();
    r.controller.menuMusic(true);
    await r.gesture();
    r.controller.setMusicEnabled(false);
    r.controller.setMusicEnabled(true);
    r.controller.setEnabled(false);
    expect(r.moods).toEqual(['menu', null, 'menu', null]);
  });

  it('entrar na fila e achar o oponente abaixam o tema; navegar, não', async () => {
    const r = rig();
    r.controller.menuMusic(true);
    await r.gesture();
    for (const cue of ['menu-entra', 'menu-volta', 'menu-escolhe', 'ui-clique', 'guizos'] as const) r.controller.play(cue);
    expect(r.ducks).toEqual([]);
    r.controller.play('busca');
    r.controller.play('oponente');
    expect(r.ducks).toHaveLength(2);
  });
});
