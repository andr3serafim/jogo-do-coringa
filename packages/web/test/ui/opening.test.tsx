// A abertura com os decks (spec 2026-12-22-busca-casual §2.4): o que ela mostra, quando acaba, o que a pula, o som e a arte que não chegou. O
// relógio é o falso do Vitest; o jsdom não anima o CSS, então os instantes são conferidos pelas variáveis entregues a ele e pelo texto do CSS.
import type { Look } from '@coringa/protocol';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPacks } from '../../src/looks/load.ts';
import { OPENING, OPENING_REDUCED_MS, openingPlan, type OpeningSide } from '../../src/model/opening.ts';
import type { Cue } from '../../src/model/sound.ts';
import { Opening } from '../../src/ui/opening/Opening.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { seriousViolations } from './support.tsx';

const CSS = readFileSync(resolve(import.meta.dirname, '../../src/ui/opening/opening.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const CELESTIAL: Look = { deck: 'celestial', race: 'egipcio' };
const HUMANO: Look = { deck: 'humano', race: 'real' };

interface MountOptions {
  reduced?: boolean;
  strict?: boolean;
  fanReady?: (look: Look) => Promise<void>;
  /** O meu nível; sem ele, joguei como convidado. */
  level?: number;
  /** O que mais cada lado traz. */
  mine?: Partial<OpeningSide>;
  theirs?: Partial<OpeningSide>;
}

function mount({ reduced = false, strict = false, fanReady = () => Promise.resolve(), level, mine, theirs }: MountOptions = {}) {
  const played: Cue[] = [];
  const cut = vi.fn();
  const music = vi.fn();
  const sound: SoundApi = {
    play: (cue) => void played.push(cue),
    setEnabled: () => {},
    cut,
    music,
    setMusicEnabled: () => {},
    setMusicVolume: () => {},
  };
  const onDone = vi.fn();
  const scene = (
    <SoundContext value={sound}>
      <Opening me={{ nickname: 'André', look: CELESTIAL, level, ...mine }} opponent={{ nickname: 'Duda', look: HUMANO, ...theirs }} reduced={reduced} onDone={onDone} fanReady={fanReady} />
    </SoundContext>
  );
  const view = render(strict ? <StrictMode>{scene}</StrictMode> : scene);
  return { ...view, played, cut, music, onDone, main: screen.getByRole('main') };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const side = (main: HTMLElement, name: 'me' | 'opponent') => main.querySelector<HTMLElement>(`.peleja-campo[data-lado='${name}']`)!;
const fan = (main: HTMLElement, name: 'me' | 'opponent') => side(main, name).querySelector<HTMLElement>('.peleja-leque')!;

beforeEach(() => {
  resetPacks();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('o que ela mostra', () => {
  it('os dois lados, com o apelido, o deck e a raça, cinco cartas de cada e a faixa', async () => {
    const { main } = mount();
    await wait(0);
    expect(side(main, 'me')).toHaveTextContent('AndréCelestial · Coringa Egípcio');
    expect(side(main, 'opponent')).toHaveTextContent('DudaHumano · Coringa Corte Real');
    for (const name of ['me', 'opponent'] as const) expect(fan(main, name).querySelectorAll('.peleja-frente')).toHaveLength(5);
    expect(main.querySelectorAll('[data-card-id]')).toHaveLength(0);
    expect(main.querySelector('.peleja-faixa')).toHaveTextContent('Hora do Duelo!');
  });

  it('quem está na conta traz a insígnia com o número e a patente; o convidado, só o deck', async () => {
    const { main } = mount({ level: 9 });
    await wait(0);
    expect(side(main, 'me').querySelector('.nivel-retrato')).toHaveAttribute('data-patente', 'escudeiro');
    expect(side(main, 'me')).toHaveTextContent('André9Escudeiro, nível 9Celestial · Coringa Egípcio');
    expect(side(main, 'opponent').querySelector('.nivel-retrato')).toBeNull();
    expect(screen.getByRole('button', { name: 'Toque para pular' })).toHaveAccessibleDescription(/^André, Escudeiro, nível 9, deck Celestial, contra Duda, deck Humano\./);
  });

  it('os dois com a moldura e o título em uso: a fita fica acima da patente', async () => {
    const { main } = mount({ level: 9, mine: { frame: 'moldura-borboleta', title: 'titulo-carta-na-manga' }, theirs: { level: 24, frame: 'moldura-casa', title: 'titulo-lenda-de-cordel' } });
    await wait(0);
    expect(side(main, 'me').querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-borboleta');
    expect(side(main, 'me')).toHaveTextContent('André9Carta na MangaEscudeiro, nível 9Celestial · Coringa Egípcio');
    expect(side(main, 'opponent').querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-casa');
    expect(side(main, 'opponent').querySelector('.lj-titulo')).toHaveTextContent('Lenda de Cordel');
  });

  it('contra um convidado, ou com o que a web não conhece, nada muda', async () => {
    const { main } = mount({ level: 9, mine: { frame: 'moldura-nova', title: 'titulo-novo' }, theirs: { frame: 'moldura-casa', title: 'titulo-cem-risos' } });
    await wait(0);
    expect(side(main, 'me').querySelector('.nivel-retrato')).toHaveAttribute('data-patente', 'escudeiro');
    expect(side(main, 'opponent').querySelector('.nivel-retrato')).toBeNull();
    expect(main.querySelector('.lj-titulo')).toBeNull();
  });

  it('o leitor de tela ouve uma frase só, com o foco no botão de pular; a cena é só para os olhos', async () => {
    const { main, container } = mount();
    await wait(0);
    const skip = screen.getByRole('button', { name: 'Toque para pular' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAccessibleDescription('André, deck Celestial, contra Duda, deck Humano. Hora do Duelo!');
    expect(main.querySelector('.peleja-cena')).toHaveAttribute('aria-hidden', 'true');
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('entrega ao CSS os instantes do modelo, e o CSS não tem tempo nenhum escrito à mão', async () => {
    const { main } = mount();
    await wait(0);
    expect(main.style.getPropertyValue('--peleja-impact-at')).toBe(`${OPENING.impactAt}ms`);
    expect(CSS.match(/(?<![\w.-])[\d.]+m?s\b/g) ?? []).toEqual([]);
    // Toda variável de tempo que o CSS lê existe, e sem reserva: um nome errado tiraria a animação inteira, em silêncio.
    const used = new Set([...CSS.matchAll(/var\((--peleja-[\w-]+-(?:ms|at))/g)].map((match) => match[1]!));
    expect(used.size).toBeGreaterThan(20);
    for (const name of used) expect(main.style.getPropertyValue(name), name).toMatch(/^\d+ms$/);
  });

  it('o CSS só anima posição, giro, escala e opacidade, e nada inverte nem mistura cor', () => {
    expect(CSS).not.toMatch(/invert\(|mix-blend-mode|animation[^;]*infinite/);
    for (const [, body] of CSS.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)) {
      const properties = [...body!.matchAll(/^\s*([\w-]+):/gm)].map((match) => match[1]!);
      expect(properties.length).toBeGreaterThan(0);
      for (const property of properties) expect(['transform', 'translate', 'scale', 'rotate', 'opacity', 'animation-timing-function']).toContain(property);
    }
  });
});

describe('o fim e o pulo', () => {
  it('acaba sozinha no tempo do protocolo, uma vez, também no modo estrito', async () => {
    const { onDone, cut } = mount({ strict: true });
    await wait(OPENING.total - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    await wait(5_000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(cut).not.toHaveBeenCalled();
  });

  it.each<[string, (main: HTMLElement) => void]>([
    ['um toque em qualquer lugar', (main) => fireEvent.click(main, { detail: 1 })],
    ['o botão', () => fireEvent.click(screen.getByRole('button'))],
    ['uma tecla', () => fireEvent.keyDown(window, { key: 'Enter' })],
  ])('%s pula na hora, corta o som e não toca mais nada', async (_name, skip) => {
    const { main, onDone, cut, played } = mount();
    await wait(1_000);
    skip(main);
    skip(main);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(cut).toHaveBeenCalledTimes(1);
    const before = played.length;
    await wait(10_000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(played).toHaveLength(before);
  });

  it('o segundo clique de um duplo clique em Pronto, a tecla que já vinha apertada e um atalho não pulam', async () => {
    const { main, onDone } = mount();
    await wait(50);
    fireEvent.click(main, { detail: 2 });
    fireEvent.keyDown(window, { key: 'Enter', repeat: true });
    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'Shift' });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('desmontada no meio, não avisa nem toca mais nada', async () => {
    const { unmount, onDone, played } = mount();
    await wait(500);
    const before = played.length;
    unmount();
    await wait(10_000);
    expect(onDone).not.toHaveBeenCalled();
    expect(played).toHaveLength(before);
  });
});

describe('o som', () => {
  it('as pistas do plano, nos instantes delas', async () => {
    const { played } = mount();
    await wait(OPENING.impactAt - 11);
    expect(played).not.toContain('peleja-choque');
    await wait(1);
    expect(played.at(-1)).toBe('peleja-choque');
    await wait(5_000);
    expect(played).toEqual(openingPlan(false).cues.map(({ cue }) => cue));
  });
});

describe('com movimento reduzido', () => {
  it('um quadro parado, mudo, com tudo à vista, e mais curto', async () => {
    const { main, onDone, played } = mount({ reduced: true });
    await wait(0);
    expect(main).toHaveAttribute('data-peleja', 'still');
    expect(fan(main, 'me')).not.toHaveAttribute('data-sem-arte');
    await wait(OPENING_REDUCED_MS - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(played).toEqual([]);
  });

  it('o leque sem a arte pronta não aparece, e entra se ela chegar', async () => {
    let arrive = () => {};
    const { main } = mount({ reduced: true, fanReady: (look) => (look.deck === 'humano' ? new Promise<void>((done) => (arrive = done)) : Promise.resolve()) });
    await wait(0);
    expect(fan(main, 'me')).not.toHaveAttribute('data-sem-arte');
    expect(fan(main, 'opponent')).toHaveAttribute('data-sem-arte');
    arrive();
    await wait(0);
    expect(fan(main, 'opponent')).not.toHaveAttribute('data-sem-arte');
  });
});

describe('a arte que não chegou', () => {
  it('na hora de as cartas entrarem, o lado sem arte fica só com o apelido e o deck, até o fim', async () => {
    let arrive = () => {};
    const { main, onDone } = mount({ fanReady: (look) => (look.deck === 'humano' ? new Promise<void>((done) => (arrive = done)) : Promise.resolve()) });
    await wait(OPENING.cardsAt);
    expect(fan(main, 'me')).not.toHaveAttribute('data-sem-arte');
    expect(fan(main, 'opponent')).toHaveAttribute('data-sem-arte');
    expect(side(main, 'opponent')).toHaveTextContent('DudaHumano · Coringa Corte Real');
    arrive();
    await wait(500);
    expect(fan(main, 'opponent')).toHaveAttribute('data-sem-arte');
    await wait(OPENING.total);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('o pacote que falha dos dois lados não quebra a cena', async () => {
    const { main, onDone } = mount({ fanReady: () => Promise.reject(new Error('sem rede')) });
    await wait(OPENING.cardsAt);
    for (const name of ['me', 'opponent'] as const) expect(fan(main, name)).toHaveAttribute('data-sem-arte');
    await wait(OPENING.total);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('a música', () => {
  it('o tema do menu se cala enquanto ela dura, e a música é devolvida quando ela sai', () => {
    const { music, unmount } = mount();
    expect(music).toHaveBeenCalledExactlyOnceWith(null);
    unmount();
    expect(music).toHaveBeenLastCalledWith(undefined);
  });
});
