import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NameStamp } from '../../src/ui/versus/NameStamp.tsx';

// O jsdom não mede texto. Aqui cada letra mede 0,7 da altura, arredondada em pixels inteiros, como no Linux sem escala.
let room = 0;
const fontPx = (stamp: HTMLElement) => Number.parseFloat(stamp.style.fontSize);
const textWidth = (stamp: HTMLElement) => Math.max(...[...stamp.children].map((line) => line.textContent.length)) * Math.ceil(0.7 * fontPx(stamp));

const stampOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.nome-carimbo')!;
const linesOf = (container: HTMLElement) => [...stampOf(container).children].map((line) => line.textContent);

const stamp = () =>
  render(
    <div>
      <NameStamp nickname="Maria Aparecida Lima" side="me" maxPx={60} />
    </div>,
  );

beforeEach(() => {
  const width = function (this: HTMLElement) {
    return this.classList.contains('nome-carimbo') ? textWidth(this) : room;
  };
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(width);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(width);
});
afterEach(() => vi.restoreAllMocks());

describe('<NameStamp />', () => {
  it('a largura arredondada das letras só encolhe o apelido: ele não se parte com a letra ainda grande', () => {
    // Pela conta, 25,5 px caberiam em 250; arredondadas, as 14 letras medem 252.
    room = 250;
    const { container } = stamp();
    expect(linesOf(container)).toEqual(['Maria', 'Aparecida Lima']);
    expect(textWidth(stampOf(container))).toBeLessThanOrEqual(room + 1);
    expect(fontPx(stampOf(container))).toBeGreaterThan(20);
  });

  it('o que não cabe nem na letra mínima se parte ao meio, e volta a ser um só quando a tela cresce', () => {
    room = 120;
    const { container } = stamp();
    expect(linesOf(container)).toEqual(['Mar', 'ia', 'Apareci', 'da Lima']);
    expect(textWidth(stampOf(container))).toBeLessThanOrEqual(room + 1);
    room = 250;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(linesOf(container)).toEqual(['Maria', 'Aparecida Lima']);
  });
});
