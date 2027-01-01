// A consulta de ataques especiais na mesa (spec 2026-12-15-consulta-especiais): o carimbo ao lado da mão, sempre aceso na partida online e
// no treino, abre a lista fixa das combinações. Ele não manda jogada: o toque nele durante as batidas é dele (`data-sem-pulo`), e as cartas
// da mão seguem fora dessa exceção. O tutorial e o replay não o mostram (`tutorial.test.tsx`, `replay-screen.test.tsx`).
import { EFFECT_RULES } from '@coringa/engine';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SPECIALS_GUIDE_SECTIONS, SPECIALS_GUIDE_WILD } from '../../src/model/specials-guide-copy.ts';
import { DEFAULT_PREFS, savePrefs, type Prefs } from '../../src/model/storage.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { PC_QUERY } from '../../src/ui/table/History.tsx';
import { SpecialsGuideButton } from '../../src/ui/table/SpecialsGuide.tsx';
import { busy, cleanup, emit, HIT, MINE, mount, THEIRS, TURN, ATTACK } from './anim-harness.tsx';
import { memoryStore } from './support.tsx';

afterEach(cleanup);

const NAME = 'Consultar ataques especiais';
const button = () => screen.getByRole('button', { name: NAME });
const names = SPECIALS_GUIDE_SECTIONS.flatMap((section) => section.items.map((combo) => combo.name));

async function openGuide(m: ReturnType<typeof mount>) {
  await act(async () => {
    await m.user.click(button());
  });
  return screen.getByRole('dialog', { name: 'Ataques especiais' });
}

describe('a consulta de ataques especiais', () => {
  it.each([
    ['online', undefined],
    ['treino', 'medio' as const],
  ])('na partida %s, o carimbo fica ao lado da mão, aceso e fora da lista de cartas', (_mode, training) => {
    mount(MINE, { training });
    const guide = button();
    expect(guide).not.toBeDisabled();
    expect(guide).not.toHaveAttribute('aria-disabled');
    expect(guide.closest('[data-sem-pulo]')).not.toBeNull();
    expect(guide).toHaveAttribute('title', NAME);
    const hand = screen.getByRole('list', { name: 'Sua mão' });
    expect(hand).not.toContainElement(guide);
    for (const card of hand.querySelectorAll('[data-card-id]')) expect(card.closest('[data-sem-pulo]')).toBeNull();
  });

  it('abaixo do PC, o carimbo mora no canto esquerdo do trilho de madeira', () => {
    mount(MINE, { training: 'medio' });
    const band = screen.getByRole('region', { name: 'Situação da rodada' });
    expect(band).toContainElement(button());
    // Flutua à esquerda, fora das colunas (o aviso do relógio vai para a direita: `center-band.test.tsx`).
    expect(button().closest('.absolute')?.className).toContain('left-3');
  });

  it('no PC, o carimbo fica no canto da faixa de baixo, fora do trilho', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PC_QUERY, addEventListener() {}, removeEventListener() {} }));
    try {
      mount(MINE, { training: 'medio' });
      expect(screen.getByRole('region', { name: 'Situação da rodada' })).not.toContainElement(button());
      expect(button().closest('[data-faixa-baixo]')).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('com a mão vazia, o carimbo continua lá', () => {
    mount({ ...MINE, self: { ...MINE.self, hand: [] } }, { training: 'medio' });
    expect(button()).toBeInTheDocument();
  });

  it('abre a lista das 13 combinações com o rodapé do Selvagem, e o Fechar fecha', async () => {
    const m = mount({ ...THEIRS, config: { ...THEIRS.config, effects: EFFECT_RULES } }, { training: 'medio' });
    const dialog = await openGuide(m);
    for (const name of names) expect(within(dialog).getByRole('heading', { name })).toBeInTheDocument();
    expect(within(dialog).getByText(SPECIALS_GUIDE_WILD)).toBeInTheDocument();
    await act(async () => {
      await m.user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    });
    expect(screen.queryByRole('dialog', { name: 'Ataques especiais' })).not.toBeInTheDocument();
  });

  it('na partida sem os cinco efeitos, a parte deles não aparece', async () => {
    const dialog = await openGuide(mount(THEIRS, { training: 'medio' }));
    expect(within(dialog).queryByRole('heading', { name: 'Veneno' })).toBeNull();
    expect(within(dialog).getByRole('heading', { name: 'Reflect' })).toBeInTheDocument();
  });

  it('durante as batidas, o toque no carimbo abre a consulta (não é engolido pelo pulo)', async () => {
    const m = mount(THEIRS, { training: 'medio' });
    emit(m, THEIRS, [TURN, ATTACK, HIT]);
    expect(busy(m.container)).toBe(true);
    const dialog = await openGuide(m);
    expect(dialog).toBeInTheDocument();
    // O diálogo mora no palco: o toque nele (o Fechar, a rolagem) também é dele, e as batidas seguem.
    expect(busy(m.container)).toBe(true);
    await act(async () => {
      await m.user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    });
    expect(screen.queryByRole('dialog', { name: 'Ataques especiais' })).not.toBeInTheDocument();
    expect(busy(m.container)).toBe(true);
  });
});

describe('a moldura da consulta', () => {
  function openWith(prefs: Partial<Prefs>) {
    const store = memoryStore();
    savePrefs(store, { ...DEFAULT_PREFS, ...prefs });
    render(
      <MenuThemeProvider store={store}>
        <SpecialsGuideButton effects />
      </MenuThemeProvider>,
    );
    fireEvent.click(button());
    const dialog = screen.getByRole('dialog', { name: 'Ataques especiais' });
    return { dialog, frame: dialog.querySelector('[data-moldura]') };
  }

  it.each([
    ['green', 'feltro-oponente', 'feltro-voce'],
    ['pink', 'feltro-voce', 'feltro-oponente'],
  ] as const)('no tema %s, o pano é o feltro do campo da mesma cor, com o grão', (menuTheme, cloth, other) => {
    const { frame } = openWith({ menuTheme });
    expect(frame).toHaveClass('feltro', cloth);
    expect(frame).not.toHaveClass(other);
    expect(frame?.querySelector('[data-grao]')).not.toBeNull();
  });

  it('entra com a gelatina', () => {
    const { dialog } = openWith({});
    expect(dialog).toHaveClass('consulta-entra');
    expect(dialog).not.toHaveClass('consulta-entra-parada');
    // O estouro da gelatina passa da caixa: o diálogo nunca rola de lado.
    expect(dialog).toHaveClass('overflow-x-hidden');
  });

  it('o clique no fundo escuro, fora do pano, fecha; dentro do pano, não', () => {
    const { dialog, frame } = openWith({});
    fireEvent.pointerDown(frame!, { clientX: 20, clientY: 20 });
    fireEvent.click(frame!, { clientX: 20, clientY: 20 });
    expect(screen.getByRole('dialog', { name: 'Ataques especiais' })).toBeInTheDocument();
    // O ::backdrop entrega o toque ao próprio <dialog>, fora da caixa dele.
    fireEvent.pointerDown(dialog, { clientX: 20, clientY: 20 });
    fireEvent.click(dialog, { clientX: 20, clientY: 20 });
    expect(screen.queryByRole('dialog', { name: 'Ataques especiais' })).not.toBeInTheDocument();
  });

  it('a rolagem é a fina e discreta', () => {
    expect(openWith({}).dialog).toHaveClass('consulta-rolagem');
  });

  it('com o movimento reduzido, só esmaece', () => {
    const { dialog } = openWith({ reduceMotion: true });
    expect(dialog).toHaveClass('consulta-entra-parada');
    expect(dialog).not.toHaveClass('consulta-entra');
  });
});
