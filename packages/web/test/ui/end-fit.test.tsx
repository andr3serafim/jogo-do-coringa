// @vitest-environment jsdom
// O fim da partida numa tela baixa: o que sai do painel quando os botões não cabem. O jsdom não mede nada: as alturas são postas aqui, e quem mede de
// verdade é o `e2e/nivel.spec.ts`.
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryTexts } from '../../src/model/match-story.ts';
import { EndPanel, type EndPanelProps } from '../../src/ui/table/EndPanel.tsx';

const STORY: StoryTexts = { turn: { title: 'A virada', text: 'Na rodada 7, você passou à frente.' }, biggest: { value: 148, text: 'seu, na rodada 9' }, damage: [512, 420], comeback: null };
const nothing = () => undefined;
const PANEL: EndPanelProps = {
  outcome: { gameNo: 1, result: { kind: 'WIN', winner: 'p1', reason: 'HP' }, cause: 'NORMAL', durationMs: 60_000 },
  score: { p1: 1, p2: 0 },
  me: 'p1',
  names: { self: 'Bia', opponent: 'Caio' },
  mineWants: false,
  theirsWants: false,
  away: false,
  disabled: false,
  onRematch: nothing,
  onNewRoom: nothing,
  onHome: nothing,
  onReview: nothing,
  story: STORY,
  xp: <p>+100 XP</p>,
};

/** O painel tem 600 px. Onde os botões acabam com tudo à vista, e quanto cada coisa que sai devolve. */
let bottom = 0;
const GIVES = { virada: 50, historia: 90, folga: 100 };

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.tagName === 'DIALOG' ? 600 : 0;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const step = this.closest<HTMLElement>('[data-faixa]')?.dataset.aperto as keyof typeof GIVES | undefined;
    return this.matches('[data-saidas]') ? new DOMRect(0, 0, 100, bottom - (step === undefined ? 0 : GIVES[step])) : new DOMRect();
  });
});
afterEach(() => vi.restoreAllMocks());

const step = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-faixa]')!.dataset.aperto;

describe('o fim da partida que não cabe', () => {
  it.each([
    ['cabe: nada sai', 600, undefined],
    ['passa um pouco: sai "A virada"', 640, 'virada'],
    ['passa mais: sai a história inteira', 680, 'historia'],
    ['ainda passa: a faixa também aperta', 695, 'folga'],
    ['nem assim caberia: nada sai, e o painel rola', 900, undefined],
  ])('%s', (_what, natural, expected) => {
    bottom = natural;
    expect(step(render(<EndPanel {...PANEL} />).container)).toBe(expected);
  });

  it('o que chega depois faz a conta de novo, e o que sai devolve a história', () => {
    bottom = 600;
    const { container, rerender } = render(<EndPanel {...PANEL} />);
    bottom = 640;
    rerender(<EndPanel {...PANEL} friend={<p>Pedir amizade</p>} />);
    expect(step(container)).toBe('virada');
    bottom = 600;
    rerender(<EndPanel {...PANEL} />);
    expect(step(container)).toBeUndefined();
  });

  it('a janela que cresce devolve a história: sem ela, nem o painel nem a faixa mudam de tamanho', async () => {
    bottom = 640;
    const { container } = render(<EndPanel {...PANEL} />);
    expect(step(container)).toBe('virada');
    bottom = 600;
    window.dispatchEvent(new Event('resize'));
    await vi.waitFor(() => expect(step(container)).toBeUndefined());
  });

  it('sem a linha do XP, o painel fica como sempre foi', () => {
    bottom = 640;
    expect(step(render(<EndPanel {...PANEL} xp={undefined} />).container)).toBeUndefined();
  });
});
