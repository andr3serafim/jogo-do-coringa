// A figura de cada jogada da carta tocada (decisoes.md 2026-11-30 (5) a (7)): a figura pela chave, a estrela do Selvagem, o disco da zona no
// Sacrifício do Selvagem e o número de K só quando há mais de uma opção de K (sem eles, botões diferentes seriam iguais no toque).
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { kingCountOf, type CardPlay } from '../../src/model/plays.ts';
import { PlayArt } from '../../src/ui/table/PlayArt.tsx';

const play = (key: string): CardPlay => ({ key, label: key, targets: null, make: () => ({ type: 'PASS' }) });

const art = (key: string, wild = false, kingCount: number | null = null) =>
  render(<PlayArt play={play(key)} wild={wild} kingCount={kingCount} />).container.querySelector('[data-arte-jogada]')!;

describe('PlayArt', () => {
  it.each([
    ['PLAY_J', 'buff-ataque'],
    ['PLAY_Q', 'buff-defesa'],
    ['PLAY_K:1', 'guarda'],
    ['TRAP', 'armadilha'],
    ['SACRIFICE:J', 'sacrificio'],
    ['STEAL:ATK', 'roubo-ataque'],
    ['STEAL:DEF', 'roubo-defesa'],
  ])('%s → a figura %s, só desenho', (key, figure) => {
    const el = art(key);
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.querySelector(`[data-arte="${figure}"]`)).not.toBeNull();
    expect(el.textContent).toBe('');
  });

  it('o Selvagem leva a estrela; no Sacrifício, também o disco da zona que atinge', () => {
    expect(art('PLAY_J', true).querySelector('[data-selvagem]')).not.toBeNull();
    expect(art('PLAY_J', false).querySelector('[data-selvagem]')).toBeNull();
    expect(art('SACRIFICE:J', true).querySelector('[data-disco-zona] [data-arte="buff-ataque"]')).not.toBeNull();
    expect(art('SACRIFICE:Q', true).querySelector('[data-disco-zona] [data-arte="buff-defesa"]')).not.toBeNull();
    expect(art('SACRIFICE:Q', false).querySelector('[data-disco-zona]')).toBeNull();
  });

  it('o número de K: só com mais de uma opção de K', () => {
    expect(art('PLAY_K:2', false, 2).querySelector('[data-conta-k]')).toHaveTextContent('2');
    expect(kingCountOf(play('PLAY_K:1'), [play('PLAY_K:1')])).toBeNull();
    expect(kingCountOf(play('PLAY_K:2'), [play('PLAY_K:1'), play('PLAY_K:2')])).toBe(2);
    expect(kingCountOf(play('TRAP'), [play('PLAY_K:1'), play('PLAY_K:2'), play('TRAP')])).toBeNull();
  });
});
