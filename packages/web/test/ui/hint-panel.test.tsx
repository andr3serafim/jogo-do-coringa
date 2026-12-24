// O painel da dica sozinho (spec 2026-12-23-cinco-melhorias §1): a frase, "Entendi" só na que não pede jogada, "Pular", a região viva sempre
// montada (e vazia no primeiro desenho), a espera das batidas e o foco que não cai na página quando o painel esvazia. A dica do fim mora
// no painel de fim (`EndHintNote`).
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { END_HINT } from '../../src/model/tutorial-copy.ts';
import type { Hint } from '../../src/model/tutorial.ts';
import { AnimContext, IDLE_ANIM } from '../../src/ui/anim/context.ts';
import { EndHintNote, HintPanel, type HintPanelProps } from '../../src/ui/table/HintPanel.tsx';
import { seriousViolations } from './support.tsx';

/** Uma que pede jogada (acende a carta e o botão) e duas que só contam o que aconteceu. */
const ASK: Hint = { id: 'playK', text: 'Jogue o K: ele segura um golpe inteiro.', lit: { cards: ['k1'], button: 'PLAY_K:1', action: null } };
const TELL: Hint = { id: 'wild', text: 'O Selvagem vale como J, Q ou A.', lit: null };
const NEXT: Hint = { id: 'initiativeCap', text: 'Com a iniciativa, só 1 J e 1 Q por turno.', lit: null };

function mount(props: Partial<HintPanelProps> = {}) {
  const onGotIt = vi.fn();
  const onSkip = vi.fn();
  const all: HintPanelProps = { hint: TELL, onGotIt, onSkip, ...props };
  /** Com `busy`, a mesa está nas batidas. */
  const tree = (next: Partial<HintPanelProps>, busy: boolean) => (
    <AnimContext value={{ ...IDLE_ANIM, busy }}>
      <HintPanel {...all} {...next} />
    </AnimContext>
  );
  const view = render(tree({}, false));
  const rerender = (next: Partial<HintPanelProps>, busy = false) => view.rerender(tree(next, busy));
  return { ...view, onGotIt, onSkip, rerender };
}

const panel = () => screen.getByRole('region', { name: 'Dica' });
const live = () => panel().querySelector('[aria-live]')!;
const noop = () => undefined;

describe('<HintPanel />', () => {
  it('a que só conta algo tem "Entendi"; a que pede jogada, não (ela sai com a jogada); "Pular" está nas duas', () => {
    const view = mount();
    expect(within(panel()).getByText(TELL.text)).toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: 'Entendi' })).toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: 'Pular o tutorial' })).toHaveTextContent('Pular');
    view.rerender({ hint: ASK });
    expect(within(panel()).getByText(ASK.text)).toBeInTheDocument();
    expect(within(panel()).queryByRole('button', { name: 'Entendi' })).not.toBeInTheDocument();
    expect(within(panel()).getByRole('button', { name: 'Pular o tutorial' })).toBeInTheDocument();
  });

  it('"Entendi" e "Pular o tutorial" chamam o que lhes cabe', async () => {
    const user = userEvent.setup();
    const { onGotIt, onSkip } = mount();
    await user.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(onGotIt).toHaveBeenCalledOnce();
    expect(onSkip).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Pular o tutorial' }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('o painel é uma região "Dica", não modal, e só o texto está na região viva polite', () => {
    mount();
    expect(live()).toHaveAttribute('aria-live', 'polite');
    expect(live()).toHaveAttribute('aria-atomic', 'true');
    expect(live()).not.toContainElement(screen.getByRole('button', { name: 'Entendi' }));
    expect(panel()).not.toHaveAttribute('aria-modal');
    expect(panel().closest('dialog')).toBeNull();
    // Toques nele são só dele (o palco não os usa para pular as batidas).
    expect(panel()).toHaveAttribute('data-sem-pulo');
  });

  it('a região viva monta vazia e a primeira dica entra depois do primeiro desenho (uma região criada já preenchida pode não ser lida)', () => {
    // Sem efeitos (o servidor): o primeiro desenho que o navegador veria. A região viva está lá, vazia, e sem botões.
    const html = renderToString(<HintPanel hint={TELL} onGotIt={noop} onSkip={noop} />);
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain('Selvagem');
    expect(html).not.toContain('Entendi');
    // Com os efeitos (o navegador, depois do primeiro desenho): o texto entra na mesma região.
    mount();
    expect(live()).toHaveTextContent(TELL.text);
    expect(live().parentElement).not.toHaveClass('sr-only');
  });

  it('sem dica, a mesma região viva segue montada, vazia e fora da vista, e o lugar do painel fica reservado (a mão não anda)', () => {
    const view = mount();
    const region = live();
    view.rerender({ hint: null });
    expect(live()).toBe(region);
    expect(region).toBeEmptyDOMElement();
    expect(region.parentElement).toHaveClass('sr-only');
    expect(panel()).toHaveClass('dica-lugar');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('trocar uma dica pela outra mantém os mesmos botões (o foco em "Entendi" fica lá)', () => {
    const view = mount();
    const gotIt = screen.getByRole('button', { name: 'Entendi' });
    gotIt.focus();
    view.rerender({ hint: NEXT });
    expect(screen.getByRole('button', { name: 'Entendi' })).toBe(gotIt);
    expect(gotIt).toHaveFocus();
  });

  describe('durante as batidas', () => {
    it('a dica nova espera a mesa parar', () => {
      const view = mount({ hint: null });
      view.rerender({ hint: ASK }, true);
      expect(live()).toBeEmptyDOMElement();
      view.rerender({ hint: ASK });
      expect(live()).toHaveTextContent(ASK.text);
    });

    it('a que pede jogada some com a jogada em curso; a que só conta algo, já à vista, fica para quem está lendo', () => {
      const view = mount({ hint: ASK });
      view.rerender({ hint: ASK }, true);
      expect(live()).toBeEmptyDOMElement();
      view.rerender({ hint: TELL });
      view.rerender({ hint: TELL }, true);
      expect(live()).toHaveTextContent(TELL.text);
      // Outra que chega no meio das batidas espera, como sempre.
      view.rerender({ hint: NEXT }, true);
      expect(live()).toBeEmptyDOMElement();
    });
  });

  it('"Entendi" que dá lugar a uma dica sem esse botão leva o foco ao painel de baixo', () => {
    const tree = (hint: Hint) => (
      <>
        <HintPanel hint={hint} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>
    );
    const view = render(tree(TELL));
    screen.getByRole('button', { name: 'Entendi' }).focus();
    view.rerender(tree(ASK));
    expect(screen.getByRole('region', { name: 'Painel de baixo' })).toHaveFocus();
  });

  it('esvaziar o painel com o foco nele leva o foco ao painel de baixo da mesa', () => {
    const view = render(
      <>
        <HintPanel hint={TELL} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>,
    );
    screen.getByRole('button', { name: 'Entendi' }).focus();
    view.rerender(
      <>
        <HintPanel hint={null} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>,
    );
    expect(screen.getByRole('region', { name: 'Painel de baixo' })).toHaveFocus();
  });

  it('sem painel de baixo na página (a vez do oponente na ordem, o fim da partida), o foco vai ao título da mesa, e não à página', () => {
    const tree = (hint: HintPanelProps['hint']) => (
      <main aria-label="Mesa">
        <h1 tabIndex={-1}>Mesa da partida</h1>
        <HintPanel hint={hint} onGotIt={noop} onSkip={noop} />
      </main>
    );
    const view = render(tree(TELL));
    screen.getByRole('button', { name: 'Entendi' }).focus();
    view.rerender(tree(null));
    expect(screen.getByRole('heading', { name: 'Mesa da partida' })).toHaveFocus();
  });

  it('com os dois na página, o painel de baixo vem antes do título da mesa', () => {
    const tree = (hint: HintPanelProps['hint']) => (
      <main aria-label="Mesa">
        <h1 tabIndex={-1}>Mesa da partida</h1>
        <HintPanel hint={hint} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </main>
    );
    const view = render(tree(TELL));
    screen.getByRole('button', { name: 'Entendi' }).focus();
    view.rerender(tree(null));
    expect(screen.getByRole('region', { name: 'Painel de baixo' })).toHaveFocus();
  });

  it('esvaziar o painel sem o foco nele não mexe no foco', () => {
    const view = render(
      <>
        <button type="button">outro</button>
        <HintPanel hint={TELL} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>,
    );
    screen.getByRole('button', { name: 'outro' }).focus();
    view.rerender(
      <>
        <button type="button">outro</button>
        <HintPanel hint={null} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'outro' })).toHaveFocus();
  });

  it('o painel que sai inteiro com o foco nele ("Pular") também leva o foco ao painel de baixo', () => {
    const view = render(
      <>
        <HintPanel hint={TELL} onGotIt={noop} onSkip={noop} />
        <section data-painel tabIndex={-1} aria-label="Painel de baixo" />
      </>,
    );
    screen.getByRole('button', { name: 'Pular o tutorial' }).focus();
    view.rerender(<section data-painel tabIndex={-1} aria-label="Painel de baixo" />);
    expect(screen.getByRole('region', { name: 'Painel de baixo' })).toHaveFocus();
  });

  it('axe: sem violações sérias, com e sem dica', async () => {
    const { container, rerender } = mount({ hint: ASK });
    expect(await seriousViolations(container)).toEqual([]);
    rerender({ hint: null });
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('<EndHintNote />', () => {
  it('a dica do fim e o link "Jogar com um amigo" para Jogar online, sem "Entendi" nem "Pular"', async () => {
    const user = userEvent.setup();
    render(<EndHintNote onShown={noop} />);
    const note = document.querySelector<HTMLElement>('[data-dica-nota]')!;
    expect(note).toHaveTextContent(END_HINT);
    const link = within(note).getByRole('link', { name: 'Jogar com um amigo' });
    expect(link).toHaveAttribute('href', '/jogar');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    window.history.replaceState(null, '', '/tutorial');
    await user.click(link);
    expect(window.location.pathname).toBe('/jogar');
  });

  it('avisa que apareceu uma vez por montagem (é aí que o tutorial fica concluído)', () => {
    const onShown = vi.fn();
    const view = render(<EndHintNote onShown={onShown} />);
    expect(onShown).toHaveBeenCalledOnce();
    view.rerender(<EndHintNote onShown={onShown} />);
    expect(onShown).toHaveBeenCalledOnce();
  });

  it('axe: sem violações sérias', async () => {
    const { container } = render(<EndHintNote onShown={noop} />);
    expect(await seriousViolations(container)).toEqual([]);
  });
});
