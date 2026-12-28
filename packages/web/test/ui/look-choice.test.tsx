// O seletor da aparência (decks e raças, fatia 1, Task 5): dois grupos de rádio no molde do HpChoice, a trava do Cordel e a amostra.
import { DEFAULT_LOOK, RACE_IDS, type Look } from '@coringa/protocol';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LOOK_DECK_LABEL, LOOK_LOCK_NOTE, LOOK_RACE_LABEL } from '../../src/model/copy.ts';
import type { LooksValue } from '../../src/ui/cards/looks-context.ts';
import { LookChoice } from '../../src/ui/LookChoice.tsx';
import { seriousViolations } from './support.tsx';

const PACKS: LooksValue['packs'] = {
  bestiario: { '02': '/arte/02-morcego.webp', '10': '/arte/10-dragao.webp' },
  egipcio: { Q: '/arte/q-escudo.webp', J: '/arte/j-khopesh.webp', K: '/arte/k-mascara.webp' },
};

/** O seletor controlado, como o Início e o menu o usam: o valor mora em quem chama. */
function Harness({ initial = DEFAULT_LOOK, onChange, note }: { initial?: Look; onChange?: (look: Look) => void; note?: string }) {
  const [look, setLook] = useState<Look>(initial);
  return (
    <LookChoice
      value={look}
      note={note}
      packs={PACKS}
      onChange={(next) => {
        setLook(next);
        onChange?.(next);
      }}
    />
  );
}

const deck = () => within(screen.getByRole('group', { name: LOOK_DECK_LABEL }));
const race = () => within(screen.getByRole('group', { name: LOOK_RACE_LABEL }));

describe('o seletor da aparência', () => {
  it('os dois grupos, com os nomes de cada opção', () => {
    render(<Harness />);
    expect(deck().getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toEqual([
      'Cordel',
      'Bestial',
      'Celestial',
      'Humano',
      'Egípcio',
    ]);
    expect(race().getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toEqual([
      'Bufão',
      'Bestial',
      'Celestial',
      'Corte Real',
      'Egípcio',
    ]);
    expect(deck().getByRole('radio', { name: 'Cordel' })).toBeChecked();
    expect(race().getByRole('radio', { name: 'Bufão' })).toBeChecked();
  });

  // Os pares (autor, 2026-12-28): a opção de mesmo lugar nos dois grupos é da mesma raça, no DOM e no pano.
  it('cada deck fica casado com o Coringa da raça dele, sem raça de fora nem repetida', () => {
    render(<Harness />);
    const pairOf = (radio: HTMLElement) => radio.closest('label')?.getAttribute('data-par');
    expect(race().getAllByRole('radio').map(pairOf)).toEqual(deck().getAllByRole('radio').map(pairOf));
    const races = race().getAllByRole('radio').map((radio) => (radio as HTMLInputElement).value);
    expect([...races].sort()).toEqual([...RACE_IDS].sort());
    expect(screen.getAllByRole('radio')).toHaveLength(2 * RACE_IDS.length);
  });

  it('o pano acende só com o par completo; a mistura segue valendo e não acende nenhum', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { container } = render(<Harness initial={{ deck: 'humano', race: 'real' }} onChange={onChange} />);
    const lit = () => [...container.querySelectorAll('[data-completo]')].map((pano) => pano.getAttribute('data-par'));
    expect(lit()).toEqual(['humano']);
    await user.click(race().getByRole('radio', { name: 'Bestial' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'humano', race: 'bestial' });
    expect(lit()).toEqual([]);
  });

  it('os panos ficam fora do leitor de tela', () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('.pares-panos')).toHaveAttribute('aria-hidden', 'true');
  });

  it('escolher o Bestial avisa com a aparência nova', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await user.click(deck().getByRole('radio', { name: 'Bestial' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'bestiario', race: 'bufao' });
    expect(deck().getByRole('radio', { name: 'Bestial' })).toBeChecked();
  });

  it('as setas trocam a opção do grupo', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    deck().getByRole('radio', { name: 'Cordel' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(deck().getByRole('radio', { name: 'Bestial' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'bestiario', race: 'bufao' });
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'celestial', race: 'bufao' });
  });

  it('o espaço marca a opção focada', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial={{ deck: 'bestiario', race: 'bufao' }} onChange={onChange} />);
    race().getByRole('radio', { name: 'Egípcio' }).focus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'bestiario', race: 'egipcio' });
  });

  it('com o Cordel, o Egípcio fica desligado e a linha que diz por quê é só do leitor de tela', () => {
    render(<Harness />);
    expect(race().getByRole('radio', { name: 'Egípcio' })).toBeDisabled();
    expect(screen.getByText(LOOK_LOCK_NOTE)).toHaveClass('sr-only');
  });

  it('o toque no Egípcio travado abre o balão com o motivo; o rádio segue desligado', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const label = race().getByRole('radio', { name: 'Egípcio' }).closest('label')!;
    expect(label).toHaveAttribute('data-barrado');
    await user.click(label);
    expect(document.querySelector('[data-dica-marca][data-tipo="balao"]')).toHaveTextContent(LOOK_LOCK_NOTE);
    expect(race().getByRole('radio', { name: 'Egípcio' })).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(LOOK_LOCK_NOTE, { selector: 'p' })).toBeInTheDocument();
    expect(race().getByRole('radio', { name: 'Bufão' }).closest('label')).not.toHaveAttribute('data-barrado');
  });

  it('fora do Cordel, o Egípcio liga e a linha some', () => {
    render(<Harness initial={{ deck: 'celestial', race: 'bufao' }} />);
    expect(race().getByRole('radio', { name: 'Egípcio' })).toBeEnabled();
    expect(screen.queryByText(LOOK_LOCK_NOTE)).not.toBeInTheDocument();
  });

  it('voltar ao Cordel com o Egípcio marcado devolve o Bufão (a trava)', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial={{ deck: 'bestiario', race: 'egipcio' }} onChange={onChange} />);
    await user.click(deck().getByRole('radio', { name: 'Cordel' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'cordel', race: 'bufao' });
    expect(race().getByRole('radio', { name: 'Bufão' })).toBeChecked();
  });

  // Fatia 2, Minor 6: passar pelo Cordel não desfaz a raça escolhida enquanto o seletor está aberto.
  it('Bestial + Egípcio → Cordel → Celestial devolve o Egípcio', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial={{ deck: 'bestiario', race: 'egipcio' }} onChange={onChange} />);
    await user.click(deck().getByRole('radio', { name: 'Cordel' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'cordel', race: 'bufao' });
    await user.click(deck().getByRole('radio', { name: 'Celestial' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'celestial', race: 'egipcio' });
    expect(race().getByRole('radio', { name: 'Egípcio' })).toBeChecked();
  });

  it('o Bufão escolhido fora do Cordel também é o que volta depois dele', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial={{ deck: 'bestiario', race: 'egipcio' }} onChange={onChange} />);
    await user.click(race().getByRole('radio', { name: 'Bufão' }));
    await user.click(deck().getByRole('radio', { name: 'Cordel' }));
    await user.click(deck().getByRole('radio', { name: 'Celestial' }));
    expect(onChange).toHaveBeenLastCalledWith({ deck: 'celestial', race: 'bufao' });
  });

  // Fatia 2, Minor 7: a linha da trava descreve o grupo Coringa (o leitor de tela a ouve ao entrar no grupo).
  it('com o Cordel, o grupo Coringa tem a linha da trava como descrição; fora dele, nenhuma', () => {
    const { rerender } = render(<LookChoice value={DEFAULT_LOOK} onChange={() => undefined} packs={PACKS} />);
    expect(screen.getByRole('group', { name: LOOK_RACE_LABEL })).toHaveAccessibleDescription(LOOK_LOCK_NOTE);
    rerender(<LookChoice value={{ deck: 'celestial', race: 'bufao' }} onChange={() => undefined} packs={PACKS} />);
    expect(screen.getByRole('group', { name: LOOK_RACE_LABEL })).toHaveAccessibleDescription('');
  });

  it('a amostra: 2, 10, Q, J e K, com arte quando os pacotes vêm prontos', () => {
    const { container, rerender } = render(<LookChoice value={DEFAULT_LOOK} onChange={() => undefined} packs={PACKS} />);
    const sample = () => container.querySelectorAll('[data-amostra] > *');
    expect(sample()).toHaveLength(5);
    expect(container.querySelectorAll('[data-amostra] img')).toHaveLength(0);
    rerender(<LookChoice value={{ deck: 'bestiario', race: 'egipcio' }} onChange={() => undefined} packs={PACKS} />);
    expect([...container.querySelectorAll('[data-amostra] img')].map((img) => img.getAttribute('src'))).toEqual([
      '/arte/02-morcego.webp',
      '/arte/10-dragao.webp',
      '/arte/q-escudo.webp',
      '/arte/j-khopesh.webp',
      '/arte/k-mascara.webp',
    ]);
    // No celular ficam só o 2, o 10 e o K: o CSS esconde estas duas.
    expect([...container.querySelectorAll('.amostra-larga img')].map((img) => img.getAttribute('src'))).toEqual([
      '/arte/q-escudo.webp',
      '/arte/j-khopesh.webp',
    ]);
  });

  // Revisão da branch (Important 3): com `data-card-id`, as cartas da amostra do menu entravam em todo seletor das cartas da mesa (e o teste
  // da troca no treino podia passar só por elas).
  it('as cartas da amostra são cópias: sem data-card-id, fora dos seletores das cartas da mesa', () => {
    const { container } = render(<LookChoice value={{ deck: 'bestiario', race: 'egipcio' }} onChange={() => undefined} packs={PACKS} />);
    expect(container.querySelectorAll('[data-amostra] img')).toHaveLength(5);
    expect(container.querySelectorAll('[data-card-id]')).toHaveLength(0);
  });

  it('a nota de quem chama aparece embaixo', () => {
    render(<Harness note="Por enquanto vale no treino." />);
    expect(screen.getByText('Por enquanto vale no treino.')).toBeInTheDocument();
  });

  it('o axe limpo', async () => {
    const { container } = render(<Harness initial={{ deck: 'bestiario', race: 'egipcio' }} note="Uma nota." />);
    expect(await seriousViolations(container)).toEqual([]);
  });
});
