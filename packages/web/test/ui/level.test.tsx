// O retrato na insígnia da patente e a barra do nível: só desenho; quem diz o nível é o texto ao lado.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RANKS } from '../../src/model/ranks.ts';
import { LevelBar } from '../../src/ui/level/LevelBar.tsx';
import { LevelFrame } from '../../src/ui/level/LevelFrame.tsx';

describe('LevelFrame', () => {
  it('veste a insígnia da patente do nível, com a foto e a placa', () => {
    const { container } = render(
      <LevelFrame level={12} size="corner" plate>
        B
      </LevelFrame>,
    );
    const frame = container.querySelector('.nivel-retrato')!;
    expect(frame).toHaveAttribute('aria-hidden', 'true');
    expect(frame).toHaveAttribute('data-patente', 'cavaleiro');
    expect(frame.querySelector('img')?.getAttribute('src')).toMatch(/cavaleiro.*\.webp/);
    expect(frame.querySelector('.nivel-foto')).toHaveTextContent('B');
    expect(frame.querySelector('.nivel-placa')).toHaveTextContent('12');
  });

  it('cada patente tem a sua imagem', () => {
    const sources = RANKS.map(({ from }) => render(<LevelFrame level={from} size="sample" />).container.querySelector('img')?.getAttribute('src'));
    expect(new Set(sources).size).toBe(RANKS.length);
    expect(sources).not.toContain(undefined);
  });
});

describe('LevelBar', () => {
  const widths = (props: { have: number; need: number; from?: number }) => {
    const { container } = render(<LevelBar {...props} />);
    const [fill, change] = [container.querySelector('i')!, container.querySelector('b')];
    return { fill: fill.style.width, change: change && [change.style.left, change.style.width, change.dataset.perda] };
  };

  it('mostra quanto do nível já foi', () => {
    expect(widths({ have: 320, need: 400 })).toEqual({ fill: '80%', change: null });
  });

  it('marca o pedaço que entrou, depois do ouro, e o que saiu', () => {
    expect(widths({ have: 320, need: 400, from: 220 })).toEqual({ fill: '55%', change: ['55%', '25%', undefined] });
    expect(widths({ have: 200, need: 400, from: 300 })).toEqual({ fill: '50%', change: ['50%', '25%', ''] });
  });

  it('o que veio de outro nível para na ponta da barra', () => {
    expect(widths({ have: 30, need: 400, from: -70 }).change).toEqual(['0%', '7.5%', undefined]);
    expect(widths({ have: 360, need: 400, from: 500 }).change).toEqual(['90%', '10%', '']);
  });
});
