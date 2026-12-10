import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Cue } from '../../src/model/sound.ts';
import { attachUiSounds } from '../../src/ui/ui-sounds.ts';

// Os sons de foco e de clique da interface (spec dos sons premium §5.4 e §5.5): um ouvinte só, no `document`. O relógio é falso, para os
// intervalos (80 ms entre focos, 100 ms do Tab ao foco) não dependerem da máquina.
let clock = 0;
let played: Cue[] = [];
let detach: () => void = () => {};

beforeEach(() => {
  clock = 1000;
  played = [];
  document.body.innerHTML = `
    <div data-mao><ul>
      <li><button data-card-id="c1" id="c1"><span id="c1-face">K</span></button></li>
      <li><button data-card-id="c2" id="c2">Q</button></li>
      <li><button data-card-id="c3" id="c3">J</button></li>
      <li><button data-card-id="c4" id="c4">A</button></li>
      <li><button data-card-id="c5" id="c5">K</button></li>
    </ul></div>
    <button class="carimbo carimbo-botao" id="atacar">Atacar</button>
    <button class="carimbo carimbo-botao" id="travado" disabled>Travado</button>
    <button class="carimbo carimbo-botao" id="barrado" aria-disabled="true">Barrado</button>
    <button id="menu">Menu</button>
    <p id="texto">texto</p>`;
  detach = attachUiSounds(document, { play: (cue) => played.push(cue) }, () => clock);
});

afterEach(() => detach());

const el = (id: string) => document.getElementById(id)!;
/** Um `pointerover` de mouse (o jsdom não tem `PointerEvent`: o tipo do ponteiro entra à mão). */
function hover(target: Element, pointerType = 'mouse') {
  const event = new MouseEvent('pointerover', { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  target.dispatchEvent(event);
}
function leave(target: Element, to: Element | null = document.body) {
  const event = new MouseEvent('pointerout', { bubbles: true, relatedTarget: to });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  target.dispatchEvent(event);
}
const tab = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

describe('ui-foco', () => {
  it('o mouse entrando num botão de jogada toca ui-foco', () => {
    hover(el('atacar'));
    expect(played).toEqual(['ui-foco']);
  });

  it('o mouse entrando numa carta da mão toca ui-foco, também por um filho dela', () => {
    hover(el('c1-face'));
    expect(played).toEqual(['ui-foco']);
  });

  it('o toque (pointerType touch) não toca: no toque não há foco a anunciar', () => {
    hover(el('atacar'), 'touch');
    expect(played).toEqual([]);
  });

  it('fora da mão e dos botões de jogada, e em botão desabilitado ou barrado, não toca', () => {
    hover(el('menu'));
    hover(el('texto'));
    clock += 200;
    hover(el('travado'));
    clock += 200;
    hover(el('barrado'));
    expect(played).toEqual([]);
  });

  it('o foco movido por código não toca', () => {
    el('atacar').focus();
    expect(played).toEqual([]);
  });

  it('o Tab seguido do foco toca', () => {
    tab();
    clock += 30;
    el('atacar').focus();
    expect(played).toEqual(['ui-foco']);
  });

  it('o foco muito depois do Tab já não conta como do Tab', () => {
    tab();
    clock += 500;
    el('atacar').focus();
    expect(played).toEqual([]);
  });

  it('varrer cinco cartas em 50 ms toca uma vez só', () => {
    for (const id of ['c1', 'c2', 'c3', 'c4', 'c5']) {
      hover(el(id));
      clock += 10;
    }
    expect(played).toEqual(['ui-foco']);
  });

  it('voltar ao mesmo elemento sem sair dele não toca de novo; depois de sair, toca', () => {
    hover(el('atacar'));
    clock += 200;
    hover(el('atacar'));
    expect(played).toEqual(['ui-foco']);
    leave(el('atacar'));
    clock += 200;
    hover(el('atacar'));
    expect(played).toEqual(['ui-foco', 'ui-foco']);
  });
});

describe('ui-clique', () => {
  it('o clique num botão toca ui-clique', () => {
    el('atacar').click();
    el('menu').click();
    expect(played).toEqual(['ui-clique', 'ui-clique']);
  });

  it('em botão desabilitado ou barrado, não', () => {
    el('travado').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    el('barrado').click();
    expect(played).toEqual([]);
  });

  it('na carta da mão, não: a carta jogada já tem o som dela', () => {
    el('c1').click();
    expect(played).toEqual([]);
  });

  it('depois de soltar os ouvintes, nada toca', () => {
    detach();
    el('atacar').click();
    hover(el('atacar'));
    expect(played).toEqual([]);
  });
});
