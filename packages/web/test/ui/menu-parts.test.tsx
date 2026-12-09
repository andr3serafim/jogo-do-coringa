// As peças do menu no Folheto (spec 2026-11-18-menus-folheto-design.md §4, §6): a inclinação da mini carta (a conta da mão do jogo), o
// movimento reduzido e o campo.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, savePrefs } from '../../src/model/storage.ts';
import { Emblem } from '../../src/ui/menu/Emblem.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { MenuScreen } from '../../src/ui/menu/MenuScreen.tsx';
import { MenuItem } from '../../src/ui/menu/MiniCard.tsx';
import { MenuField } from '../../src/ui/menu/parts.tsx';
import { memoryStore } from './support.tsx';

function item(reduceMotion = false) {
  const store = memoryStore();
  if (reduceMotion) savePrefs(store, { ...DEFAULT_PREFS, reduceMotion: true });
  render(
    <MenuThemeProvider store={store}>
      <MenuScreen>
        <MenuItem to="/jogar" kind="online" name="Jogar online" line="Criar sala ou entrar numa sala" index={0} />
      </MenuScreen>
    </MenuThemeProvider>,
  );
  const link = screen.getByRole('link', { name: /^Jogar online/ });
  return { link, tilt: link.querySelector<HTMLElement>('[data-inclina]')! };
}

describe('a mini carta da linha do menu', () => {
  it('sob o mouse, inclina em 3D (a perspectiva da mão do jogo) com a sombra; ao sair, volta reta', () => {
    const { link, tilt } = item();
    fireEvent.pointerMove(link, { pointerType: 'mouse', clientX: 10, clientY: 10 });
    expect(tilt.style.transform).toMatch(/^perspective\(600px\) rotateX\(.+deg\) rotateY\(.+deg\)$/);
    expect(tilt.style.filter).toMatch(/^drop-shadow/);
    fireEvent.pointerLeave(link, { pointerType: 'mouse' });
    expect(tilt.style.transform).toBe('');
    expect(tilt.style.filter).toBe('');
  });

  it('no toque, sobe 8 px e inclina; ao soltar, volta', () => {
    const { link, tilt } = item();
    fireEvent.pointerDown(link, { pointerType: 'touch' });
    expect(tilt.style.transform).toMatch(/^translateY\(-8px\) perspective\(600px\) rotateY\(.+deg\)$/);
    fireEvent.pointerUp(link, { pointerType: 'touch' });
    expect(tilt.style.transform).toBe('');
  });

  it('com "Reduzir animações" ligada no menu, nada inclina e a raiz pede menos movimento', () => {
    const { link, tilt } = item(true);
    expect(screen.getByRole('main')).toHaveAttribute('data-movimento-reduzido');
    fireEvent.pointerMove(link, { pointerType: 'mouse', clientX: 10, clientY: 10 });
    fireEvent.pointerDown(link, { pointerType: 'touch' });
    expect(tilt.style.transform).toBe('');
  });
});

function emblem(reduceMotion = false) {
  const store = memoryStore();
  if (reduceMotion) savePrefs(store, { ...DEFAULT_PREFS, reduceMotion: true });
  const { container } = render(
    <MenuThemeProvider store={store}>
      <MenuScreen home>
        <Emblem />
      </MenuScreen>
    </MenuThemeProvider>,
  );
  return container.querySelector<HTMLElement>('.menu-emblema-inclina')!;
}

describe('o emblema do Coringa', () => {
  it('as quatro cartas em leque atrás da moeda (A♠, Q♥, J♣, K♦, da esquerda para a direita) e o letreiro "Jogo do Coringa" embaixo', () => {
    const svg = emblem().querySelector('svg.menu-emblema')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    const cards = [...svg.querySelectorAll<SVGGElement>('[data-carta-emblema]')];
    const byPosition = [...cards].sort((a, b) => Number(a.dataset.angulo) - Number(b.dataset.angulo));
    expect(byPosition.map((card) => card.dataset.cartaEmblema)).toEqual(['A-espadas', 'Q-copas', 'J-paus', 'K-ouros']);
    expect(byPosition.map((card) => card.querySelector('text')?.textContent)).toEqual(['A', 'Q', 'J', 'K']);
    // Atrás: as cartas vêm antes da moeda (a espessura é o primeiro círculo), e o Coringa continua por cima dela.
    const coin = svg.querySelector('circle[r="92"]')!;
    for (const card of cards) expect(card.compareDocumentPosition(coin) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(svg.querySelector('g[transform="translate(150 158) scale(3.4) translate(-32 -34)"]')).not.toBeNull();
    // O letreiro é desenho (o nome da tela continua sendo o `<h1>`): as duas linhas, na ordem.
    const title = svg.querySelector('[data-letreiro]')!;
    expect([...title.querySelectorAll('[data-linha]')].map((line) => line.textContent)).toEqual(['JOGO DO', 'CORINGA']);
  });

  it('sob o mouse, inclina em 3D como a mini carta, mas sem a sombra extra; ao sair, volta reto', () => {
    const tilt = emblem();
    fireEvent.pointerMove(tilt, { pointerType: 'mouse', clientX: 10, clientY: 10 });
    expect(tilt.style.transform).toMatch(/^perspective\(600px\) rotateX\(.+deg\) rotateY\(.+deg\)$/);
    expect(tilt.style.filter).toBe('');
    fireEvent.pointerLeave(tilt, { pointerType: 'mouse' });
    expect(tilt.style.transform).toBe('');
  });

  it('no toque, sobe 8 px e inclina; ao soltar, volta', () => {
    const tilt = emblem();
    fireEvent.pointerDown(tilt, { pointerType: 'touch' });
    expect(tilt.style.transform).toMatch(/^translateY\(-8px\) perspective\(600px\) rotateY\(.+deg\)$/);
    fireEvent.pointerUp(tilt, { pointerType: 'touch' });
    expect(tilt.style.transform).toBe('');
  });

  it('com "Reduzir animações" ligada no menu, nada inclina', () => {
    const tilt = emblem(true);
    fireEvent.pointerMove(tilt, { pointerType: 'mouse', clientX: 10, clientY: 10 });
    fireEvent.pointerDown(tilt, { pointerType: 'touch' });
    expect(tilt.style.transform).toBe('');
  });
});

describe('o campo do menu', () => {
  it('liga o rótulo, a dica e o erro, e tem 16 px', () => {
    render(<MenuField label="Seu apelido" hint="De 1 a 20 caracteres." error="Apelido inválido" />);
    const field = screen.getByLabelText('Seu apelido');
    expect(field).toHaveAccessibleDescription('De 1 a 20 caracteres. Apelido inválido');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveClass('text-base');
  });
});
