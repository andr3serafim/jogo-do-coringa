// O retrato na insígnia da patente e a barra do nível: só desenho; quem diz o nível é o texto ao lado.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RANKS } from '../../src/model/ranks.ts';
import { LevelBar } from '../../src/ui/level/LevelBar.tsx';
import { frameUrl, pieceUrl, wornFrameUrl } from '../../src/ui/level/frames.ts';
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

describe('LevelFrame com moldura', () => {
  const shown = (frame: string | null | undefined) => {
    const root = render(<LevelFrame level={12} size="table" plate frame={frame} />).container.querySelector<HTMLElement>('.nivel-retrato')!;
    return { root, moldura: root.dataset.moldura, patente: root.dataset.patente, src: root.querySelector('.nivel-moldura')?.getAttribute('src') };
  };

  it.each(['moldura-borboleta', 'moldura-eclipse', 'moldura-casa', 'moldura-almanaque'])('%s troca a insígnia, e a placa do nível fica', (id) => {
    const { root, moldura, patente, src } = shown(id);
    expect([moldura, patente]).toEqual([id, undefined]);
    expect(src).toContain(id);
    expect(root.querySelector('.nivel-placa')).toHaveTextContent('12');
  });

  it.each([null, undefined, '', 'moldura-nova', 'titulo-cem-risos', 'ovo'])('%j deixa a insígnia', (id) => {
    const { moldura, patente, src } = shown(id);
    expect([moldura, patente]).toEqual([undefined, 'cavaleiro']);
    expect(src).toMatch(/cavaleiro/);
  });
});

describe('a placa do nível', () => {
  const plate = (level: number, frame?: string) =>
    render(<LevelFrame level={level} size="corner" plate frame={frame} />).container.querySelector<HTMLElement>('.nivel-placa')!;

  it('é do metal da patente, ou da moldura em uso', () => {
    expect(plate(37).style.backgroundImage).toContain('placa-rei');
    expect(plate(37, 'moldura-borboleta').style.backgroundImage).toContain('placa-moldura-borboleta');
    // Uma moldura que a web não conhece fica com a insígnia, e a placa também.
    expect(plate(37, 'moldura-nova').style.backgroundImage).toContain('placa-rei');
  });

  it('do nível 100 em diante, estica', () => {
    expect(plate(99).dataset.tres).toBeUndefined();
    expect(plate(100).dataset.tres).toBe('');
  });

  it('nenhuma patente nem moldura fica sem as peças dela', () => {
    const worn = Object.keys(import.meta.glob('../../src/assets/guizos/moldura-*.webp')).map((path) => path.slice(path.lastIndexOf('/') + 1, -'.webp'.length));
    expect(worn.length).toBeGreaterThan(0);
    const families = [...RANKS.map(({ id, from }) => [id, from, null] as const), ...worn.map((id) => [id, 1, id] as const)];
    for (const [id, level, frame] of families) {
      expect(wornFrameUrl(frame) ?? frameUrl(id as (typeof RANKS)[number]['id'])).toContain(id);
      for (const piece of ['placa', 'correio', 'amigos', 'conta'] as const) expect(pieceUrl(piece, level, frame), `${piece} de ${id}`).toContain(`${piece}-${id}`);
    }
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
