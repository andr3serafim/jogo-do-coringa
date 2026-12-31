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
    <a class="menu-item" id="entrada" href="/jogar"><span id="entrada-nome">Jogar online</span></a>
    <a class="carimbo menu-escolha" id="escolha" href="/treino">Jogar com o bot</a>
    <button class="carimbo menu-nivel" id="nivel">Fácil</button>
    <a class="carimbo menu-voltar" id="inicio" href="/">Início</a>
    <a id="privacidade" href="/privacidade">Privacidade</a>
    <details><summary id="extrato">Por onde andaram os guizos</summary></details>
    <label id="rotulo"><input type="radio" name="vida" id="vida" />300</label>
    <label><input type="checkbox" role="switch" id="chave" />Som</label>
    <input type="range" id="volume" /><input type="text" id="apelido" />
    <p id="texto">texto</p>`;
  for (const link of document.querySelectorAll('a')) link.addEventListener('click', (event) => event.preventDefault());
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

  it('o mouse entrando numa entrada do menu ou num nível do treino toca ui-foco; num link comum, não', () => {
    for (const id of ['entrada-nome', 'escolha', 'nivel', 'privacidade']) {
      hover(el(id));
      clock += 200;
    }
    expect(played).toEqual(['ui-foco', 'ui-foco', 'ui-foco']);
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

// As telas fora da partida (spec 2026-12-29-som-fora-da-partida): a entrada, a volta, a escolha e a chave têm som próprio.
describe('os sons do menu', () => {
  it('a entrada do Início e a do Treinar abrem com menu-entra, também por um filho dela', () => {
    el('entrada-nome').click();
    el('escolha').click();
    expect(played).toEqual(['menu-entra', 'menu-entra']);
  });

  it('o link para o Início toca menu-volta, e os outros links e o resumo que abre, ui-clique', () => {
    el('inicio').click();
    el('privacidade').click();
    el('extrato').click();
    expect(played).toEqual(['menu-volta', 'ui-clique', 'ui-clique']);
  });

  it('escolher uma opção pelo rótulo toca menu-escolhe uma vez só, e a já escolhida, nada', () => {
    el('rotulo').click();
    el('rotulo').click();
    expect(played).toEqual(['menu-escolhe']);
  });

  it('a chave toca menu-liga ao ligar e menu-desliga ao desligar', () => {
    el('chave').click();
    el('chave').click();
    expect(played).toEqual(['menu-liga', 'menu-desliga']);
  });

  it('a barra de volume e o campo de texto são mudos', () => {
    for (const id of ['volume', 'apelido']) el(id).dispatchEvent(new Event('change', { bubbles: true }));
    expect(played).toEqual([]);
  });

  it('depois de soltar os ouvintes, nada toca', () => {
    detach();
    el('entrada').click();
    el('rotulo').click();
    expect(played).toEqual([]);
  });
});
