// A abertura (decisoes.md 2026-11-16 (5); sem a logo LUSACAN desde 2026-11-19 (6)): a intro do jogo e o menu. Aqui: o que ela mostra em cada versão, quando termina, o
// que pula (clique, toque, teclas), o som nos instantes dele e o pulo que corta o som. O relógio é o falso do Vitest; o jsdom não anima
// o CSS, então o que a pessoa vê em cada instante é conferido pelas variáveis de tempo que o componente entrega ao CSS.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTRO_SKIP_HINT, INTRO_SKIP_HINT_TOUCH } from '../../src/model/copy.ts';
import { INTRO, INTRO_CUES, INTRO_REDUCED, SKIP_FADE_MS } from '../../src/model/intro.ts';
import type { Cue } from '../../src/model/sound.ts';
import { Intro } from '../../src/ui/intro/Intro.tsx';
import { IntroBoundary } from '../../src/ui/intro/IntroBoundary.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';

function fakeSound() {
  const played: Cue[] = [];
  let cuts = 0;
  const api: SoundApi = {
    play: (cue) => void played.push(cue),
    setEnabled: () => {},
    cut: () => void (cuts += 1),
    music: () => {},
    setMusicEnabled: () => {},
    setMusicVolume: () => {},
  };
  return { api, played, cuts: () => cuts };
}

function mount(options: { reduced?: boolean } = {}) {
  const sound = fakeSound();
  const onDone = vi.fn();
  const onMenu = vi.fn();
  const rendered = render(
    <SoundContext value={sound.api}>
      <Intro reduced={options.reduced ?? false} onMenu={onMenu} onDone={onDone} />
    </SoundContext>,
  );
  const overlay = rendered.container.querySelector<HTMLElement>('[data-abertura]')!;
  return { ...rendered, sound, onDone, onMenu, overlay };
}

/** Anda com o relógio; a promessa do fim da viagem da logo se resolve no meio. */
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('<Intro />: a versão completa', () => {
  it('mostra as quatro cartas dos naipes, a moeda que gira e a logo peça a peça; sem a logo LUSACAN, a aura, o anel e as faíscas', () => {
    const { overlay } = mount();
    expect(overlay).toHaveAttribute('data-abertura', 'completa');
    expect(screen.queryByRole('img', { name: /LUSACAN/ })).toBeNull();
    expect([...overlay.querySelectorAll('[data-naipe]')].map((card) => card.getAttribute('data-naipe'))).toEqual(['espadas', 'copas', 'ouros', 'paus']);
    expect(overlay.querySelectorAll('.abertura-moeda-face')).toHaveLength(2);
    expect(overlay.querySelectorAll('.abertura-moeda-face[data-verso] path')).toHaveLength(4);
    expect([...overlay.querySelectorAll('[data-carta-emblema]')].map((card) => card.getAttribute('data-carta-emblema'))).toEqual(['A-espadas', 'K-ouros', 'Q-copas', 'J-paus']);
    expect([...overlay.querySelectorAll('[data-linha]')].map((line) => line.textContent)).toEqual(['JOGO DO', 'CORINGA']);
    for (const gone of ['.abertura-aura', '.abertura-onda', '.abertura-faisca']) expect(overlay.querySelector(gone)).toBeNull();
  });

  it('as cartas dos naipes levam o fundo da carta do Coringa, entregue ao CSS', () => {
    const { overlay } = mount();
    expect(overlay.style.getPropertyValue('--fundo-carta')).toMatch(/^url\(".*fundo-carta.*\.webp"\)$/);
  });

  it('a cena do jogo é enfeite: o leitor de tela não a lê (o título de verdade é o do menu)', () => {
    const { overlay } = mount();
    expect(overlay.querySelector('.abertura-tema')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('entrega ao CSS os instantes do modelo', () => {
    const { overlay } = mount();
    const time = (name: string) => overlay.style.getPropertyValue(name);
    expect(time('--t-aviso')).toBe(`${INTRO.hintAt}ms`);
    expect(time('--t-tema')).toBe(`${INTRO.themeAt}ms`);
    expect(time('--t-junta')).toBe(`${INTRO.gatherAt}ms`);
    expect(time('--t-vira')).toBe(`${INTRO.flipAt}ms`);
    expect(time('--t-moeda')).toBe(`${INTRO.coinAt}ms`);
    expect(time('--d-moeda')).toBe(`${INTRO.revealAt - INTRO.coinAt}ms`);
    expect(time('--t-pousa')).toBe(`${INTRO.revealAt}ms`);
    expect(time('--t-vai')).toBe(`${INTRO.fadeAt}ms`);
    expect(time('--d-vai')).toBe(`${INTRO.landAt - INTRO.fadeAt}ms`);
    expect(time('--d-some')).toBe(`${INTRO.total - INTRO.landAt}ms`);
    const fan = [...overlay.querySelectorAll<HTMLElement>('.abertura-leque')].map((card) => card.style.getPropertyValue('--t'));
    expect(fan).toEqual(INTRO.fanAts.map((at) => `${at}ms`));
    expect(time('--d-sobe')).toBe(`${INTRO.cardRiseMs}ms`);
    const delays = [...overlay.querySelectorAll<HTMLElement>('[data-naipe]')].map((card) => card.style.getPropertyValue('--d'));
    expect(delays).toEqual(INTRO.cardDelays.map((delay) => `${delay}ms`));
  });

  it('termina sozinha no fim do tempo, uma vez só', async () => {
    const { onDone } = mount();
    await wait(INTRO.total - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    await wait(10_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('toca uma batida por carta do começo, a chamada no instante dela e as outras depois, na ordem', async () => {
    const { sound } = mount();
    const cards: Cue[] = [];
    let now = 0;
    for (const { at } of INTRO_CUES.slice(0, 4)) {
      await wait(at - now - 1);
      expect(sound.played).toEqual(cards);
      await wait(1);
      now = at;
      cards.push('pouso');
      expect(sound.played).toEqual(cards);
    }
    await wait(INTRO.revealCueAt - now - 1);
    expect(sound.played).toEqual(cards);
    await wait(1);
    expect(sound.played).toEqual([...cards, 'abertura-titulo']);
    await wait(INTRO.total - INTRO.revealCueAt);
    expect(sound.played).toEqual(INTRO_CUES.map(({ cue }) => cue));
  });

  it('avisa o menu de que pode entrar, e depois de que a logo pousou', async () => {
    const { onMenu } = mount();
    await wait(INTRO.menuAt - 1);
    expect(onMenu).not.toHaveBeenCalled();
    await wait(1);
    expect(onMenu.mock.calls).toEqual([['sobe']]);
    await wait(INTRO.landAt - INTRO.menuAt);
    expect(onMenu.mock.calls).toEqual([['sobe'], ['pousou']]);
  });
});

describe('<Intro />: o caminho da logo até a do Início', () => {
  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
  let target: DOMRect;

  beforeEach(() => {
    target = rect(500, 40, 400, 336);
    const emblem = document.createElement('div');
    emblem.className = 'menu-emblema';
    emblem.getBoundingClientRect = () => target;
    document.body.append(emblem);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(500);
    const plain = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.matches('[data-abertura]') ? rect(0, 0, 1000, 800) : plain.call(this);
    });
    return () => {
      emblem.remove();
      vi.restoreAllMocks();
    };
  });

  const way = (overlay: HTMLElement) => ['--ate-x', '--ate-y', '--ate-s'].map((name) => overlay.style.getPropertyValue(name));

  it('vai do meio da tela ao meio da logo do Início, no tamanho dela', () => {
    const { overlay } = mount();
    expect(way(overlay)).toEqual(['200px', '-192px', '0.8']);
  });

  it('mede de novo se a janela muda e quando vai partir (a conta pode mudar a altura do Início no meio)', async () => {
    const { overlay } = mount();
    target = rect(400, 40, 300, 252);
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(way(overlay)).toEqual(['50px', '-234px', '0.6']);
    target = rect(400, 20, 250, 210);
    await wait(INTRO.fadeAt);
    expect(way(overlay)).toEqual(['25px', '-275px', '0.5']);
  });
});

describe('<Intro />: o aviso de pular', () => {
  it('é um botão discreto, com o texto das teclas, que já nasce com o foco', () => {
    mount();
    const hint = screen.getByRole('button', { name: INTRO_SKIP_HINT });
    expect(hint).toHaveFocus();
  });

  it('numa tela de toque, diz "Toque para pular"', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} }));
    mount();
    expect(screen.getByRole('button', { name: INTRO_SKIP_HINT_TOUCH })).toBeInTheDocument();
  });
});

describe('<Intro />: pular', () => {
  it('um clique (ou toque) em qualquer ponto pula: esmaece depressa, corta o som e abre o menu', async () => {
    const { overlay, onDone, onMenu, sound } = mount();
    await wait(800);
    fireEvent.click(overlay);
    // O menu aparece inteiro, sem a entrada dele: quem pula quer o menu já.
    expect(onMenu.mock.calls).toEqual([['pronto']]);
    expect(overlay).toHaveAttribute('data-saindo', 'true');
    expect(sound.cuts()).toBe(1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(SKIP_FADE_MS);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each(['Enter', ' ', 'Escape', 'x'])('a tecla %j pula, e o navegador não a usa para mais nada', async (name) => {
    const { onDone } = mount();
    await wait(600);
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    act(() => void window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    await wait(SKIP_FADE_MS);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('um atalho (Ctrl+R) e uma tecla de modificador não pulam nem são engolidos', async () => {
    const { overlay, onDone } = mount();
    const reload = new KeyboardEvent('keydown', { key: 'r', ctrlKey: true, bubbles: true, cancelable: true });
    const shift = new KeyboardEvent('keydown', { key: 'Shift', bubbles: true, cancelable: true });
    act(() => {
      window.dispatchEvent(reload);
      window.dispatchEvent(shift);
    });
    expect(reload.defaultPrevented).toBe(false);
    expect(overlay).not.toHaveAttribute('data-saindo');
    await wait(SKIP_FADE_MS * 2);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('depois do pulo, nenhum som da abertura toca mais', async () => {
    const { overlay, sound, onDone } = mount();
    // No meio das quatro cartas: as duas que faltam não batem.
    await wait(INTRO_CUES[1]!.at);
    fireEvent.click(overlay);
    await wait(INTRO.total);
    expect(sound.played).toEqual(['pouso', 'pouso']);
    expect(sound.cuts()).toBe(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('pular duas vezes é pular uma', async () => {
    const { overlay, onDone, sound } = mount();
    fireEvent.click(overlay);
    fireEvent.click(overlay);
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
    await wait(INTRO.total);
    expect(sound.cuts()).toBe(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('com a abertura já esmaecendo para o menu, o pulo não faz nada (o menu chega no mesmo instante)', async () => {
    const { overlay, onDone, sound } = mount();
    await wait(INTRO.fadeAt);
    fireEvent.click(overlay);
    expect(overlay).not.toHaveAttribute('data-saindo');
    expect(sound.cuts()).toBe(0);
    await wait(INTRO.total - INTRO.fadeAt);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ao sair da tela, deixa de ouvir o teclado', () => {
    const { unmount, onDone } = mount();
    unmount();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    vi.advanceTimersByTime(INTRO.total);
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('<Intro />: com movimento reduzido', () => {
  it('é a versão curta: a logo parada, sem as cartas que sobem, e o menu já pronto por baixo', () => {
    const { overlay, onMenu } = mount({ reduced: true });
    expect(overlay).toHaveAttribute('data-abertura', 'curta');
    expect(overlay.querySelector('.abertura-logo')).not.toBeNull();
    expect(overlay.querySelector('[data-naipe]')).toBeNull();
    expect(onMenu.mock.calls).toEqual([['pronto']]);
    expect(overlay.style.getPropertyValue('--t-pousa')).toBe('');
    expect(overlay.style.getPropertyValue('--t-some')).toBe(`${INTRO_REDUCED.fadeAt}ms`);
    expect(overlay.style.getPropertyValue('--d-some')).toBe(`${INTRO_REDUCED.total - INTRO_REDUCED.fadeAt}ms`);
  });

  it('termina em menos de 2 s, muda', async () => {
    const { onDone, sound } = mount({ reduced: true });
    await wait(INTRO_REDUCED.total - 1);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(sound.played).toEqual([]);
  });

  it('também se pula', async () => {
    const { overlay, onDone } = mount({ reduced: true });
    fireEvent.click(overlay);
    await wait(SKIP_FADE_MS);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('<IntroBoundary />', () => {
  it('se a abertura quebrar ao desenhar, avisa uma vez e não desenha nada: o menu abre em vez de o app cair', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    function Broken(): never {
      throw new Error('a abertura quebrou');
    }
    const { container } = render(
      <IntroBoundary onError={onError}>
        <Broken />
      </IntroBoundary>,
    );
    expect(container).toBeEmptyDOMElement();
    expect(onError).toHaveBeenCalledTimes(1);
    errors.mockRestore();
  });

  it('sem erro, desenha a abertura', () => {
    const onError = vi.fn();
    const { container } = render(
      <IntroBoundary onError={onError}>
        <Intro reduced onMenu={() => {}} onDone={() => {}} />
      </IntroBoundary>,
    );
    expect(container.querySelector('[data-abertura]')).not.toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });
});
