// O pano do Início (autor, 2026-12-28): "Ter regra no repositório para sempre acrescentar a trama nova quando um deck for criado". A trama sai da
// lista de decks; estes testes reprovam o deck novo que entrar em `DECK_IDS` sem emblema, com o emblema de outro ou fora do pano.
import { DECK_IDS } from '@coringa/protocol';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MenuScreen } from '../../src/ui/menu/MenuScreen.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { DECK_SHAPE } from '../../src/ui/LookEmblem.tsx';
import { memoryStore } from './support.tsx';

function screenOf(home: boolean) {
  const { container } = render(
    <MenuThemeProvider store={memoryStore()}>
      <MenuScreen home={home}>
        <p>conteúdo</p>
      </MenuScreen>
    </MenuThemeProvider>,
  );
  return container;
}

describe('a trama do pano do Início', () => {
  it.each(DECK_IDS)('o deck %s tem um emblema desenhado, só dele', (deck) => {
    const drawn = renderToStaticMarkup(<svg>{DECK_SHAPE[deck]}</svg>);
    expect(drawn).toMatch(/<(path|circle|ellipse|rect|polygon)\b/);
    for (const other of DECK_IDS) if (other !== deck) expect(renderToStaticMarkup(<svg>{DECK_SHAPE[other]}</svg>)).not.toBe(drawn);
  });

  it('todo deck está no pano: no tom, o mesmo número de vezes, e com o relevo dele', () => {
    const cloth = screenOf(true).querySelector('.menu-fundo')!;
    expect(cloth).toHaveAttribute('aria-hidden', 'true');
    const woven = [...cloth.querySelectorAll<SVGElement>('[data-emblema-trama]')].map((emblem) => emblem.dataset.emblemaTrama);
    expect(new Set(woven)).toEqual(new Set(DECK_IDS));
    for (const deck of DECK_IDS) {
      const times = woven.filter((id) => id === deck).length;
      expect(times).toBe(woven.length / DECK_IDS.length);
      expect(cloth.querySelector(`#relevo-${deck}`)).not.toBeNull();
      expect(cloth.querySelectorAll(`use[href="#relevo-${deck}"]`)).toHaveLength(times);
    }
  });

  it('o pano é do Início: as outras telas do menu seguem com o fundo de papel', () => {
    const other = screenOf(false);
    expect(other.querySelector('.menu-pano')).toBeNull();
    expect(other.querySelector('.menu-grao')).not.toBeNull();
  });
});
