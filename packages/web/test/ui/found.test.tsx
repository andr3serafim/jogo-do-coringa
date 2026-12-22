// "André × Duda" (spec 2026-12-22-busca-casual §2.3): os dois lados, a localidade, o botão com o tempo, o som, a vibração e o título da aba.
import type { QueuePlayer } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueueSnapshot } from '../../src/model/queue-session.ts';
import { requestLook } from '../../src/ui/cards/LooksProvider.tsx';
import { Found } from '../../src/ui/search/Found.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { seriousViolations } from './support.tsx';

vi.mock('../../src/ui/cards/LooksProvider.tsx', async (original) => ({
  ...(await original<typeof import('../../src/ui/cards/LooksProvider.tsx')>()),
  requestLook: vi.fn(),
}));

const START = 1_800_000_000_000;
const vibrate = vi.fn((pattern: number | number[]) => pattern !== 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.mocked(requestLook).mockClear();
  vibrate.mockClear();
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
  document.title = 'Jogo do Coringa';
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'vibrate');
});

type FoundSnapshot = Extract<QueueSnapshot, { kind: 'found' }>;

const ANA: QueuePlayer = { nickname: 'Ana', place: { country: 'BR', region: 'Sao Paulo', regionCode: 'SP' }, look: { deck: 'celestial', race: 'egipcio' } };
const DUDA: QueuePlayer = { nickname: 'Duda', place: { country: 'PT', region: 'Lisboa' }, look: { deck: 'humano', race: 'real' } };

const pair = (extra: Partial<FoundSnapshot> = {}): FoundSnapshot => ({
  kind: 'found',
  match: 'm1',
  me: ANA,
  opponent: DUDA,
  deadlineAt: START + 15_000,
  confirmed: false,
  ...extra,
});

function setup(snapshot = pair(), { reduced = false, strict = false } = {}) {
  const play = vi.fn();
  const sound = { play } as unknown as SoundApi;
  const onConfirm = vi.fn();
  const tree = (next: FoundSnapshot) => {
    const node = (
      <SoundContext value={sound}>
        <Found snapshot={next} reduced={reduced} onConfirm={onConfirm} />
      </SoundContext>
    );
    return strict ? <StrictMode>{node}</StrictMode> : node;
  };
  const view = render(tree(snapshot));
  return { play, onConfirm, ...view, update: (next: FoundSnapshot) => view.rerender(tree(next)) };
}

const side = (name: string) => within(screen.getByRole('region', { name }));

describe('os dois lados', () => {
  it('o título, os apelidos e cada localidade do seu lado, com a bandeira', () => {
    const { container } = setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Oponente encontrado!' })).toBeVisible();
    expect(side('Você').getByText('Ana')).toBeVisible();
    expect(side('Você').getByText('Brasil')).toBeVisible();
    expect(side('Você').getByText('São Paulo')).toBeVisible();
    expect(side('Oponente').getByText('Duda')).toBeVisible();
    expect(side('Oponente').getByText('Portugal')).toBeVisible();
    expect(side('Oponente').getByText('Lisboa')).toBeVisible();
    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual(['/bandeiras/pt.svg', '/bandeiras/br.svg']);
  });

  it('sem localidade, a linha não existe; só com o país, sem o estado', () => {
    const { container } = setup(pair({ opponent: { nickname: 'Duda' }, me: { nickname: 'Ana', place: { country: 'BR' } } }));
    expect(side('Oponente').queryByText(/desconhecid/i)).toBeNull();
    expect(container.querySelectorAll('[data-localidade]')).toHaveLength(1);
    expect(side('Você').getByText('Brasil').parentElement).toHaveTextContent(/^Brasil$/);
  });

  it('a bandeira que não carrega some, e o nome do país fica', () => {
    const { container } = setup();
    fireEvent.error(container.querySelector('img[src="/bandeiras/pt.svg"]')!);
    expect(container.querySelector('img[src="/bandeiras/pt.svg"]')).toBeNull();
    expect(side('Oponente').getByText('Portugal')).toBeVisible();
  });

  it('o leitor de tela ouve um aviso só, com os dois apelidos', () => {
    setup(pair({ opponent: { nickname: 'Dona Mariquinha 1974' } }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('Oponente encontrado! Ana contra Dona Mariquinha 1974.');
  });
});

describe('o Jogar', () => {
  it('recebe o foco, mostra os segundos do servidor e vai até zero', () => {
    setup();
    const button = screen.getByRole('button', { name: /^Jogar/ });
    expect(button).toHaveFocus();
    expect(button).toHaveTextContent('0:15');
    act(() => vi.advanceTimersByTime(3_000));
    expect(button).toHaveTextContent('0:12');
    act(() => vi.advanceTimersByTime(20_000));
    expect(button).toHaveTextContent('0:00');
  });

  it('tocado, confirma; confirmado, dá lugar à espera pelo oponente', () => {
    const { onConfirm, update } = setup(pair({ opponent: { nickname: 'Dona Mariquinha 1974' } }));
    fireEvent.click(screen.getByRole('button', { name: /^Jogar/ }));
    expect(onConfirm).toHaveBeenCalledOnce();
    update(pair({ opponent: { nickname: 'Dona Mariquinha 1974' }, confirmed: true }));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Esperando Dona…');
  });
});

describe('o aviso', () => {
  it.each([false, true])('o som e a vibração, uma vez por par (modo estrito: %s)', (strict) => {
    const { play, update } = setup(pair(), { strict });
    expect(play).toHaveBeenCalledExactlyOnceWith('oponente');
    expect(vibrate).toHaveBeenCalledExactlyOnceWith([60, 60, 120]);
    update(pair({ confirmed: true }));
    expect(play).toHaveBeenCalledOnce();
    update(pair({ match: 'm2' }));
    expect(play).toHaveBeenCalledTimes(2);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('pede a arte dos dois uma vez por par: a confirmação serve de pré-carga da mesa', () => {
    const { update } = setup();
    update(pair({ confirmed: true }));
    expect(vi.mocked(requestLook).mock.calls).toEqual([[ANA.look], [DUDA.look]]);
  });

  it('o título da aba muda, e volta ao sair', () => {
    const { unmount } = setup();
    expect(document.title).toBe('Oponente encontrado!');
    unmount();
    expect(document.title).toBe('Jogo do Coringa');
  });

  it('com movimento reduzido, a tela se marca parada e a barra não corre', () => {
    const { container } = setup(pair(), { reduced: true });
    expect(container.querySelector('[data-movimento-reduzido]')).not.toBeNull();
    expect(container.querySelector('[data-barra]')).toBeNull();
  });

  it('axe: sem violações sérias', async () => {
    const { container } = setup();
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });
});
