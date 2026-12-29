// A música de fundo na mesa e nas chaves (spec 2026-12-10-musica-de-fundo): a mesa pede a calma ao abrir, a animada quando a
// vida de alguém chega à metade, a tensa quando a vida mostrada
// de alguém cai abaixo de 10%, e nenhuma no fim da partida ou ao sair; a chave "Música" grava a preferência e liga ou desliga só a música.
// O `SoundContext` é um falso que anota o que lhe pediram; o harness é o de `anim-harness.tsx`.
import type { GameEvent } from '@coringa/engine';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { Mood } from '../../src/model/music.ts';
import { loadPrefs } from '../../src/model/storage.ts';
import { Options } from '../../src/ui/screens/Options.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import type { ViewSpec } from '../fixtures.ts';
import { advance, cleanup, connect, emit, THEIRS, type MountOptions } from './anim-harness.tsx';
import { memoryStore } from './support.tsx';

afterEach(cleanup);

function fakeSound() {
  const moods: (Mood | null | undefined)[] = [];
  const musicOn: boolean[] = [];
  const volumes: number[] = [];
  const api: SoundApi = {
    play() {},
    setEnabled() {},
    cut() {},
    music: (mood) => void moods.push(mood),
    setMusicEnabled: (on) => void musicOn.push(on),
    setMusicVolume: (volume) => void volumes.push(volume),
  };
  return { api, moods, musicOn, volumes, last: () => moods.at(-1) };
}

function mountTable(spec: ViewSpec = THEIRS, options: MountOptions = {}) {
  const base = connect(spec, options);
  const sound = fakeSound();
  const store = memoryStore();
  const rendered = render(
    <SoundContext value={sound.api}>
      <PlayTable session={base.session} store={store} />
    </SoundContext>,
  );
  return { ...base, ...rendered, sound, store };
}

function run(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 50) advance(50);
}

const strike = (damage: number): GameEvent => ({ type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: damage + 10, defense: 10, damage });
// A vida inicial das fixtures é 300: em 150 anima, abaixo de 30 é tensa; a animada volta a partir de 45, e a calma, de 180.
const withLife = (self: number, opponent = 300): ViewSpec => ({ ...THEIRS, self: { ...THEIRS.self, hp: self }, opponent: { ...THEIRS.opponent, hp: opponent } });

describe('a mesa pede a faixa do clima', () => {
  it('ao abrir, com a vida alta, a calma', () => {
    const m = mountTable(withLife(300));
    expect(m.sound.last()).toBe('calma');
  });

  it('o golpe que leva a vida abaixo de 10% troca para a tensa, que fica enquanto ela segue baixa', () => {
    const m = mountTable(withLife(100));
    expect(m.sound.last()).toBe('animada');
    emit(m, withLife(20), [strike(80)]);
    run(3_000);
    expect(m.sound.last()).toBe('tensa');
    // Uma cura pequena (até 40, abaixo de 15%) não a tira.
    emit(m, withLife(40), []);
    run(500);
    expect(m.sound.last()).toBe('tensa');
  });

  it('a vida baixa do oponente também conta', () => {
    const m = mountTable(withLife(300, 20));
    expect(m.sound.last()).toBe('tensa');
  });

  it('o golpe que leva qualquer um dos dois à metade da vida anima a música, só quando ele aparece', () => {
    const m = mountTable(withLife(230));
    expect(m.sound.last()).toBe('calma');
    emit(m, withLife(150), [strike(80)]);
    expect(m.sound.last()).toBe('calma');
    run(3_000);
    expect(m.sound.last()).toBe('animada');
    m.unmount();

    expect(mountTable(withLife(300, 150)).sound.last()).toBe('animada');
  });

  it('a vida que volta desfaz a troca: a 15%, a animada; a 60%, a calma', () => {
    const m = mountTable(withLife(20));
    expect(m.sound.last()).toBe('tensa');
    emit(m, withLife(45), []);
    run(500);
    expect(m.sound.last()).toBe('animada');
    emit(m, withLife(180), []);
    run(500);
    expect(m.sound.last()).toBe('calma');
  });

  it('no fim da partida, nenhuma', () => {
    const m = mountTable(withLife(300));
    const result = { kind: 'WIN', winner: 'p2', reason: 'FORFEIT' } as const;
    emit(m, { ...withLife(300), phase: { kind: 'GAME_OVER', result } }, [{ type: 'GameOver', result }]);
    run(3_000);
    expect(m.sound.last()).toBeNull();
  });

  it('ao sair da mesa, ela devolve a música às telas', () => {
    const m = mountTable(withLife(300));
    m.unmount();
    expect(m.sound.last()).toBeUndefined();
  });
});

describe('a chave "Música"', () => {
  it('no menu da partida: vem ligada; desligar chama setMusicEnabled(false) e grava music: false', async () => {
    const m = mountTable(THEIRS);
    expect(m.sound.musicOn.at(-1)).toBe(true);
    await m.user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    const toggle = within(screen.getByRole('dialog', { name: 'Menu da partida' })).getByRole('switch', { name: 'Música' });
    expect(toggle).toBeChecked();
    await m.user.click(toggle);
    expect(m.sound.musicOn.at(-1)).toBe(false);
    expect(loadPrefs(m.store).music).toBe(false);
  });

  it('no menu da partida, a barra do volume: vem em 50%; mover chama setMusicVolume e grava musicVolume', async () => {
    const m = mountTable(THEIRS);
    expect(m.sound.volumes.at(-1)).toBe(0.5);
    await m.user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    const bar = within(screen.getByRole('dialog', { name: 'Menu da partida' })).getByRole('slider', { name: 'Volume da música' });
    expect(bar).toHaveValue('50');
    expect(bar).toHaveAttribute('aria-valuetext', '50%');
    fireEvent.change(bar, { target: { value: '25' } });
    expect(m.sound.volumes.at(-1)).toBe(0.25);
    expect(loadPrefs(m.store).musicVolume).toBe(0.25);
  });

  it('nas Opções, a barra do volume grava musicVolume e chama setMusicVolume, sem mexer no resto', () => {
    const sound = fakeSound();
    const store = memoryStore();
    render(
      <SoundContext value={sound.api}>
        <Options store={store} />
      </SoundContext>,
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Volume da música' }), { target: { value: '80' } });
    expect(sound.volumes).toEqual([0.8]);
    expect(loadPrefs(store)).toMatchObject({ sound: true, music: true, musicVolume: 0.8 });
  });

  it('nas Opções: desligar chama setMusicEnabled(false), grava music: false e deixa o som como estava', async () => {
    const sound = fakeSound();
    const store = memoryStore();
    const user = userEvent.setup();
    render(
      <SoundContext value={sound.api}>
        <Options store={store} />
      </SoundContext>,
    );
    const toggle = screen.getByRole('switch', { name: 'Música' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(sound.musicOn).toEqual([false]);
    expect(loadPrefs(store)).toMatchObject({ sound: true, music: false });
  });
});
