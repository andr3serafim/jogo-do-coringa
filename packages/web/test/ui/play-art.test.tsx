// A figura de cada jogada da carta tocada (decisoes.md 2026-11-30 (5) a (11)): a figura pela chave (o Sacrifício pela carta que abate, J ou Q)
// e o número de K só quando há mais de uma opção de K (sem ele, as torres seriam iguais no toque).
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { kingCountOf, type CardPlay } from '../../src/model/plays.ts';
import { PlayArt } from '../../src/ui/table/PlayArt.tsx';

const play = (key: string): CardPlay => ({ key, label: key, targets: null, make: () => ({ type: 'PASS' }) });

const art = (key: string, kingCount: number | null = null) =>
  render(<PlayArt play={play(key)} kingCount={kingCount} />).container.querySelector('[data-arte-jogada]')!;

describe('PlayArt', () => {
  it.each([
    ['PLAY_J', 'letra-J'],
    ['PLAY_Q', 'letra-Q'],
    ['PLAY_K:1', 'letra-K'],
    ['TRAP', 'armadilha'],
    ['SACRIFICE:J', 'sacrificio-j'],
    ['SACRIFICE:Q', 'sacrificio-q'],
    ['STEAL:ATK', 'roubo-ataque'],
    ['STEAL:DEF', 'roubo-defesa'],
    ['SUPER_STEAL', 'roubo-s-mais'],
  ])('%s → a figura %s, só desenho', (key, figure) => {
    const el = art(key);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.querySelector(`[data-arte="${figure}"]`)).not.toBeNull();
    // A letra (J, Q, K, A) é desenho dentro do SVG; fora dele, nenhum texto.
    for (const node of el.querySelectorAll('span')) expect(node.textContent).toBe('');
  });

  it('uma figura só, sem marca do Selvagem nem disco', () => {
    for (const key of ['PLAY_J', 'SACRIFICE:J', 'SACRIFICE:Q', 'TRAP']) {
      expect(art(key).querySelectorAll('svg')).toHaveLength(1);
      expect(art(key).querySelector('[data-selvagem], [data-disco-zona]')).toBeNull();
    }
  });

  it('a marca do canto (decisoes.md 2026-12-02 (2)): o mesmo "+" vermelho no J, na Q e no K, sem o "^^" verde', () => {
    for (const [key, count] of [['PLAY_J', null], ['PLAY_Q', null], ['PLAY_K:1', null], ['PLAY_K:2', 2]] as const) {
      expect(art(key, count).querySelector('path[stroke="var(--color-vermelho)"]')).not.toBeNull();
      expect(art(key, count).querySelector('[stroke="var(--color-cura)"]')).toBeNull();
    }
  });

  it('o Roubo: o "ROUBAR" com as espadas de prata (Ataque) ou o escudo azul (Defesa), sem a letra', () => {
    const atk = art('STEAL:ATK');
    expect(atk.querySelector('text')).toHaveTextContent('ROUBAR');
    expect(atk.querySelectorAll('text')).toHaveLength(1);
    expect(atk.querySelector('path[fill="var(--color-prata)"]')).not.toBeNull();
    const def = art('STEAL:DEF');
    expect(def.querySelectorAll('text')).toHaveLength(1);
    expect(def.querySelector('path[fill="var(--color-azul)"]')).not.toBeNull();
  });

  it('o Roubo S+ (spec 2026-12-03-roubo-s-mais §8, a Lâmina): duas cartas A sobrepostas e o selo S+ de tinta e ouro no canto', () => {
    const el = art('SUPER_STEAL');
    expect([...el.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['A', 'A', 'S+']);
    expect(el.querySelectorAll('rect[fill="var(--color-papel)"]')).toHaveLength(2);
    expect(el.querySelector('[data-selo-s-mais] circle[fill="var(--color-tinta)"][stroke="var(--color-ouro)"]')).not.toBeNull();
  });

  it('o número de K: só com mais de uma opção de K', () => {
    expect(art('PLAY_K:2', 2).querySelector('[data-conta-k]')).toHaveTextContent('2');
    expect(kingCountOf(play('PLAY_K:1'), [play('PLAY_K:1')])).toBeNull();
    expect(kingCountOf(play('PLAY_K:2'), [play('PLAY_K:1'), play('PLAY_K:2')])).toBe(2);
    expect(kingCountOf(play('TRAP'), [play('PLAY_K:1'), play('PLAY_K:2'), play('TRAP')])).toBeNull();
  });
});
