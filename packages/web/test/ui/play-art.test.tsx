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
    // A letra (J, Q, K, A) é desenho dentro do SVG; fora dele, nenhum texto. A exceção são os rótulos do Roubo (pedido do autor,
    // 2026-12-10 e 2026-12-11), que o teste do Roubo confere: tirados eles, o resto segue mudo.
    const drawn = el.cloneNode(true) as HTMLElement;
    for (const label of drawn.querySelectorAll('[data-rotulo-captura]')) label.remove();
    for (const node of drawn.querySelectorAll('span')) expect(node.textContent).toBe('');
  });

  it('uma figura só, sem marca do Selvagem nem disco', () => {
    for (const key of ['PLAY_J', 'SACRIFICE:J', 'SACRIFICE:Q', 'TRAP']) {
      expect(art(key).querySelectorAll('svg')).toHaveLength(1);
      expect(art(key).querySelector('[data-selvagem], [data-disco-zona]')).toBeNull();
    }
  });

  it('a marca do canto (decisoes.md 2026-12-02 (2); o contorno, 2026-12-11): o mesmo "+" vermelho contornado de papel no J, na Q e no K, sem o "^^" verde', () => {
    for (const [key, count] of [['PLAY_J', null], ['PLAY_Q', null], ['PLAY_K:1', null], ['PLAY_K:2', 2]] as const) {
      expect(art(key, count).querySelectorAll('[data-mais]')).toHaveLength(1);
      expect(art(key, count).querySelector('[data-mais] path[stroke="var(--color-papel)"]')).not.toBeNull();
      expect(art(key, count).querySelector('[stroke="var(--color-cura)"]')).toBeNull();
    }
  });

  it('o Roubo: "ROUBAR P/" (pedido do autor, 2026-12-31), a espada em pé de prata (Ataque) ou o escudo azul (Defesa) e o nome da fileira embaixo', () => {
    // Os rótulos são texto HTML do botão, fora do desenho (pedido do autor, 2026-12-10 e 2026-12-11): no SVG de 24 eles não cabiam legíveis.
    const labels = (el: Element) => [...el.querySelectorAll('[data-rotulo-captura]')].map((label) => label.textContent);
    const atk = art('STEAL:ATK');
    expect(labels(atk)).toEqual(['ROUBAR P/', 'ATAQUE']);
    expect(atk.querySelector('[data-captura="ATK"]')).not.toBeNull();
    expect(atk.querySelectorAll('text')).toHaveLength(0);
    expect(atk.querySelector('svg[data-arte="roubo-ataque"] [data-traco="espada"]')).not.toBeNull();
    expect(atk.querySelector('[data-traco="escudo"]')).toBeNull();
    const def = art('STEAL:DEF');
    expect(labels(def)).toEqual(['ROUBAR P/', 'DEFESA']);
    expect(def.querySelector('[data-captura="DEF"]')).not.toBeNull();
    expect(def.querySelectorAll('text')).toHaveLength(0);
    expect(def.querySelector('svg[data-arte="roubo-defesa"] [data-traco="escudo"]')).not.toBeNull();
    expect(def.querySelector('[data-traco="espada"]')).toBeNull();
  });

  it('o Roubo S+ (spec 2026-12-03-roubo-s-mais §8, a Lâmina): duas cartas A sobrepostas e o selo S+ de tinta e ouro no canto', () => {
    const el = art('SUPER_STEAL');
    // As letras são traço, não `<text>`: o contorno sai igual em todo navegador.
    expect(el.querySelectorAll('text')).toHaveLength(0);
    expect(el.querySelectorAll('[data-traco="carta"]')).toHaveLength(2);
    expect(el.querySelectorAll('[data-selo-s-mais]')).toHaveLength(1);
  });

  it('o número de K: só com mais de uma opção de K', () => {
    expect(art('PLAY_K:2', 2).querySelector('[data-conta-k]')).toHaveTextContent('2');
    expect(kingCountOf(play('PLAY_K:1'), [play('PLAY_K:1')])).toBeNull();
    expect(kingCountOf(play('PLAY_K:2'), [play('PLAY_K:1'), play('PLAY_K:2')])).toBe(2);
    expect(kingCountOf(play('TRAP'), [play('PLAY_K:1'), play('PLAY_K:2'), play('TRAP')])).toBeNull();
  });
});
