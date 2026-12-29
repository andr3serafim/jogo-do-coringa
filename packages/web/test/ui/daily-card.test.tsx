// A Carta do dia (progressão, §5): a fila, virar, e tudo o que pode dar errado no caminho. Quem diz se há carta é sempre o banco.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Won } from '../../src/model/progress.ts';
import { DEFAULT_PREFS, savePrefs } from '../../src/model/storage.ts';
import type { DailyCard as Card, Turn } from '../../src/model/wallet.ts';
import { DailyCard, FLIP_MS } from '../../src/ui/coins/DailyCard.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import { won } from '../achievements-fixtures.ts';
import { dailyCard, FRAME, prize, walletOf } from '../wallet-fixtures.ts';
import { flush } from './account-harness.tsx';
import { cueLog } from './sound-harness.tsx';
import { memoryStore, seriousViolations } from './support.tsx';

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => void vi.useRealTimers());

const CLOSED = 'A de hoje você já virou. Volte amanhã para virar a próxima.';
const MOVED = 'A fila já tinha andado. A carta de hoje é esta.';
const turnOf = (number: number, card: Card, coins = 5, items = {}): Turn => ({ card: { number, ...prize(coins, items) }, wallet: walletOf({ card }), achievements: [] });
/** A 7ª carta, com as medalhas que ela deu. */
const seventhWith = (...achievements: Won[]): Turn => ({ ...turnOf(7, dailyCard(7, false), 30), achievements });
const HOUSE = won('da-casa', 10);

function setup(card: Card, { reduceMotion = false } = {}) {
  const store = memoryStore();
  savePrefs(store, { ...DEFAULT_PREFS, reduceMotion });
  let answer: (turn: Turn | null) => void = () => undefined;
  const onTurn = vi.fn<(card: number) => Promise<Turn | null>>(() => new Promise((resolve) => (answer = resolve)));
  const { played, Sound } = cueLog();
  const panel = (now: Card) => (
    <Sound>
      <MenuThemeProvider store={store}>
        <DailyCard card={now} onTurn={onTurn} onTurned={(wallet) => show(wallet.card!)} />
      </MenuThemeProvider>
    </Sound>
  );
  const view = render(panel(card));
  function show(now: Card) {
    view.rerender(panel(now));
  }
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
      await flush();
    });
  };
  const respond = async (turn: Turn | null) => {
    await act(async () => {
      answer(turn);
      await flush();
    });
  };
  return { ...view, played, onTurn, wait, respond, show: (now: Card) => act(() => show(now)), user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

const section = () => screen.getByRole('region', { name: 'Carta do dia' });
const slots = () => within(section()).getAllByRole('listitem').map((slot) => slot.textContent);
const names = () => slots().map((text) => /^Carta \d+: [^,]*, (?:virada hoje|virada|pronta para virar|fechada)/.exec(text)?.[0]);
const button = () => within(section()).queryByRole('button');
const said = () => within(section()).getByRole('status');
const notices = () => [...section().querySelectorAll('.cq-aviso')].map((notice) => notice.textContent);

describe('a fila', () => {
  it('diz o prêmio e o estado de cada carta, e quantas faltam para a moldura', async () => {
    const { container } = setup(dailyCard(9, true));
    expect(names()).toEqual([
      'Carta 1: 5 guizos, virada',
      'Carta 2: 3 guizos, virada',
      'Carta 3: 5 guizos, pronta para virar',
      'Carta 4: 3 guizos, fechada',
      'Carta 5: 10 guizos, fechada',
      'Carta 6: 3 guizos, fechada',
      'Carta 7: 30 guizos, fechada',
    ]);
    expect(button()).toHaveAccessibleName('Virar a carta');
    expect(said()).toHaveTextContent('Uma por dia. Faltar não perde nada: você continua de onde parou.');
    expect(section()).toHaveTextContent('Moldura do Almanaque9 de 28 cartas. Só sai daqui.');
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('já virada hoje: sem botão, e ela continua à vista', () => {
    setup(dailyCard(10, false));
    expect(button()).toBeNull();
    expect(names()[2]).toBe('Carta 3: 5 guizos, virada hoje');
    expect(said()).toHaveTextContent(CLOSED);
  });

  it('depois da 28ª, o prêmio extra são guizos, e a conta recomeça', () => {
    setup(dailyCard(28, true));
    expect(section()).toHaveTextContent('Mais 60 guizos0 de 28 cartas.');
    expect(section()).not.toHaveTextContent('Só sai daqui');
  });

  it('um prêmio extra que esta web não conhece não aparece', () => {
    setup(dailyCard(9, true, { bonus: { every: 28, in: 19, prize: prize(0, { broa: 1 }) } }));
    expect(section()).not.toHaveTextContent('de 28 cartas');
  });
});

describe('virar', () => {
  it('pede a próxima, espera o banco, gira a mesma carta e só então conta', async () => {
    const m = setup(dailyCard(9, true));
    const inside = section().querySelectorAll('.cd-dentro')[2];
    await m.user.click(button()!);
    expect(m.onTurn).toHaveBeenCalledExactlyOnceWith(10);
    expect(button()).toBeDisabled();
    expect(names()[2]).toBe('Carta 3: 5 guizos, pronta para virar');
    expect(m.played).toEqual([]);

    await m.respond(turnOf(10, dailyCard(10, false)));
    expect(m.played).toEqual(['momento']);
    expect(names()[2]).toBe('Carta 3: 5 guizos, virada hoje');
    expect(section()).toHaveTextContent('9 de 28 cartas');
    expect(said()).not.toHaveTextContent('+5');

    await m.wait(FLIP_MS);
    expect(section().querySelectorAll('.cd-dentro')[2]).toBe(inside);
    expect(said()).toHaveTextContent('+5 guizos. Volte amanhã para virar a próxima.');
    expect(m.played).toEqual(['momento', 'guizos']);
    expect(said()).toHaveFocus();
    expect(button()).toBeNull();
    expect(section()).toHaveTextContent('10 de 28 cartas');
  });

  it('a própria carta também vira ao toque, e dois toques são um pedido só', async () => {
    const m = setup(dailyCard(9, true));
    const card = section().querySelector('[data-estado="hoje"] .cd-carta')!;
    fireEvent.click(card);
    fireEvent.click(card);
    fireEvent.click(button()!);
    expect(m.onTurn).toHaveBeenCalledExactlyOnceWith(10);
    await m.respond(turnOf(10, dailyCard(10, false)));
    fireEvent.click(section().querySelectorAll('.cd-carta')[3]!);
    expect(m.onTurn).toHaveBeenCalledOnce();
  });

  it('a 7ª diz que a fila recomeça; a 28ª dá a moldura', async () => {
    const seventh = setup(dailyCard(13, true));
    await seventh.user.click(button()!);
    await seventh.respond(turnOf(14, dailyCard(14, false), 30));
    await seventh.wait(FLIP_MS);
    expect(said()).toHaveTextContent('+30 guizos. Amanhã a fila recomeça.');
    seventh.unmount();

    const last = setup(dailyCard(27, true));
    expect(names()[6]).toBe('Carta 7: 30 guizos e a Moldura do Almanaque, pronta para virar');
    await last.user.click(button()!);
    await last.respond(turnOf(28, dailyCard(28, false), 30, FRAME));
    await last.wait(FLIP_MS);
    expect(said()).toHaveTextContent('+30 guizos e a Moldura do Almanaque, que já está na sua mochila. Amanhã a fila recomeça.');
    expect(section()).toHaveTextContent('28 de 28 cartas');
  });

  it('com menos movimento, ela troca na hora', async () => {
    const m = setup(dailyCard(9, true), { reduceMotion: true });
    await m.user.click(button()!);
    await m.respond(turnOf(10, dailyCard(10, false)));
    expect(said()).toHaveTextContent('+5 guizos.');
    expect(m.played).toEqual(['guizos']);
  });

  it('no dia seguinte, com a tela aberta, a próxima fica pronta', async () => {
    const m = setup(dailyCard(9, true));
    await m.user.click(button()!);
    await m.respond(turnOf(10, dailyCard(10, false)));
    await m.wait(FLIP_MS);
    m.show(dailyCard(10, true));
    expect(said()).toHaveTextContent('Uma por dia.');
    expect(button()).toHaveAccessibleName('Virar a carta');
    expect(names()[3]).toBe('Carta 4: 3 guizos, pronta para virar');
  });
});

describe('a medalha que a carta deu', () => {
  it('aparece embaixo do recado só depois do giro, na mesma região que recebe o foco', async () => {
    const m = setup(dailyCard(6, true));
    await m.user.click(button()!);
    await m.respond(seventhWith(HOUSE));
    await m.wait(FLIP_MS - 100);
    expect(notices()).toEqual([]);
    await m.wait(100);
    expect(notices()).toEqual(['Da casa+10 guizosNova medalha de bronze']);
    expect(said()).toHaveTextContent(/^\+30 guizos\. Amanhã a fila recomeça\.Da casa/);
    expect(said()).toHaveFocus();
    expect(button()).toBeNull();
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('com menos movimento, vem na hora', async () => {
    const m = setup(dailyCard(6, true), { reduceMotion: true });
    await m.user.click(button()!);
    await m.respond(seventhWith(HOUSE));
    expect(notices()).toHaveLength(1);
  });

  it('duas são dois avisos, um embaixo do outro, sem lista; a que esta página não conhece fica fora', async () => {
    const m = setup(dailyCard(6, true));
    await m.user.click(button()!);
    await m.respond(seventhWith(HOUSE, won('inventada', 99), won('da-casa', 30, { step: 2, medal: 'prata' })));
    await m.wait(FLIP_MS);
    expect(notices()).toEqual(['Da casa+30 guizosNova medalha de prata', 'Da casa+10 guizosNova medalha de bronze']);
    expect(button()).toBeNull();
  });

  it('se a resposta se perdeu e a carta é a de hoje, vem na segunda tentativa', async () => {
    const m = setup(dailyCard(6, true));
    await m.user.click(button()!);
    await m.respond(null);
    expect(notices()).toEqual([]);
    await m.user.click(button()!);
    await m.respond(seventhWith(HOUSE));
    await m.wait(FLIP_MS);
    expect(notices()).toHaveLength(1);
  });

  it('some quando o dia vira', async () => {
    const m = setup(dailyCard(6, true));
    await m.user.click(button()!);
    await m.respond(seventhWith(HOUSE));
    await m.wait(FLIP_MS);
    m.show(dailyCard(7, true));
    expect(notices()).toEqual([]);
  });

  it.each([
    ['há outra hoje', dailyCard(7, true)],
    ['a de hoje também já foi', dailyCard(8, false)],
  ])('a carta que outro aparelho virou noutro dia não a mostra: %s', async (_, card) => {
    const m = setup(dailyCard(6, true));
    await m.user.click(button()!);
    await m.respond({ ...turnOf(7, card, 30), achievements: [HOUSE] });
    await m.wait(FLIP_MS);
    expect(said()).toHaveFocus();
    expect(notices()).toEqual([]);
  });
});

describe('quando não dá certo', () => {
  it('sem resposta, a carta continua dela; tentar de novo manda o mesmo número e comemora', async () => {
    const m = setup(dailyCard(9, true));
    await m.user.click(button()!);
    await m.respond(null);
    expect(m.played).toEqual([]);
    expect(said()).toHaveTextContent('Sem conexão agora. A carta continua sua, e nada se perdeu.');
    expect(names()[2]).toBe('Carta 3: 5 guizos, pronta para virar');
    expect(button()).toHaveAccessibleName('Tentar de novo');
    expect(button()).toHaveFocus();
    await m.user.click(button()!);
    expect(m.onTurn.mock.calls).toEqual([[10], [10]]);
    // Ela tinha virado, e só a resposta se perdeu: hoje mesmo, vale a comemoração.
    await m.respond(turnOf(10, dailyCard(10, false)));
    await m.wait(FLIP_MS);
    expect(said()).toHaveTextContent('+5 guizos. Volte amanhã para virar a próxima.');
  });

  it.each([
    ['já tinha sido virada em outro dia, e há outra hoje', turnOf(10, dailyCard(10, true)), MOVED, 'Carta 4: 3 guizos, pronta para virar'],
    ['não era a da vez', { card: null, wallet: walletOf({ card: dailyCard(10, true) }), achievements: [] }, MOVED, 'Carta 4: 3 guizos, pronta para virar'],
    ['foi virada ontem, e a de hoje também já foi', turnOf(10, dailyCard(11, false)), CLOSED, 'Carta 4: 3 guizos, virada hoje'],
  ])('a carta %s: mostra a fila de agora, sem comemorar', async (_, turn, text, fourth) => {
    const m = setup(dailyCard(9, true));
    await m.user.click(button()!);
    await m.respond(turn);
    expect(said()).toHaveTextContent(text);
    expect(said()).toHaveFocus();
    expect(section()).not.toHaveTextContent('+5 guizos.');
    expect(m.played).toEqual([]);
    expect(names()[3]).toBe(fourth);
    if (text === MOVED) {
      await m.user.click(button()!);
      expect(m.onTurn).toHaveBeenLastCalledWith(11);
    }
  });
});
