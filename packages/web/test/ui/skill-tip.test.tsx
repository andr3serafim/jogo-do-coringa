// O balão do botão de jogada especial (pedido do autor, 2026-12-31): segurar no celular, parar o mouse no PC ou chegar pelo teclado. Diz o que a
// jogada faz e as cartas que pede; soltar depois de segurar não lança nada.
import { DEFAULT_CONFIG } from '@coringa/engine';
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askedText, skillHelp } from '../../src/model/skill-help.ts';
import { SKILL_HOLD_MS, SKILL_HOVER_MS } from '../../src/ui/tip/useSkillTip.tsx';
import { TileButton } from '../../src/ui/table/controls.tsx';
import { openTip } from '../../src/ui/table/mark-tip.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => openTip(null));
  cleanup();
  vi.useRealTimers();
});

const tip = () => document.querySelector('[data-dica-marca]');
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const touch = { pointerType: 'touch', pointerId: 1, clientX: 20, clientY: 20 };
const release = (el: Element) => {
  fireEvent.pointerUp(el, touch);
  fireEvent.click(el, { detail: 1 });
};
const hold = (el: Element) => {
  fireEvent.pointerDown(el, touch);
  wait(SKILL_HOLD_MS);
};

function mount(props: { blocked?: string; disabled?: boolean } = {}) {
  const onClick = vi.fn();
  const tree = (extra: typeof props) => (
    <>
      <TileButton tone="especial" icon={null} label="Devastar o Ataque" help={skillHelp('devastate-ATK')} onClick={onClick} {...props} {...extra} />
      <p>fora</p>
    </>
  );
  const m = render(tree({}));
  return { onClick, button: screen.getByRole('button'), update: (extra: typeof props) => m.rerender(tree(extra)) };
}

describe('no celular', () => {
  it('segurar abre o balão, e soltar não lança a jogada; ele fica até o toque fora', () => {
    const { button, onClick } = mount();
    fireEvent.pointerDown(button, touch);
    wait(SKILL_HOLD_MS - 1);
    expect(tip()).toBeNull();
    wait(1);
    expect(tip()).toHaveAttribute('data-tipo', 'balao');
    expect(tip()).toHaveTextContent('Devastar o Ataque');
    expect(tip()).toHaveTextContent('Esvazia a fileira de Ataque do oponente. Só o Reflect responde.');
    expect([...tip()!.querySelectorAll('[data-ajuda-carta]')].map((el) => el.getAttribute('data-ajuda-carta'))).toEqual(['K', 'A', 'J']);
    release(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(tip()).not.toBeNull();
    fireEvent.pointerDown(screen.getByText('fora'), touch);
    expect(tip()).toBeNull();
  });

  it('o toque curto lança, sem balão', () => {
    const { button, onClick } = mount();
    fireEvent.pointerDown(button, touch);
    wait(80);
    release(button);
    wait(1000);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tip()).toBeNull();
  });

  it('depois de segurar, o toque seguinte lança e fecha o balão', () => {
    const { button, onClick } = mount();
    hold(button);
    release(button);
    fireEvent.pointerDown(button, touch);
    release(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tip()).toBeNull();
  });

  it('arrastar o dedo cancela: é rolagem', () => {
    const { button } = mount();
    fireEvent.pointerDown(button, touch);
    fireEvent.pointerMove(button, { ...touch, clientY: 40 });
    wait(1000);
    expect(tip()).toBeNull();
  });

  it('o tremor do dedo não cancela', () => {
    const { button } = mount();
    fireEvent.pointerDown(button, touch);
    fireEvent.pointerMove(button, { ...touch, clientX: 25 });
    wait(SKILL_HOLD_MS);
    expect(tip()).not.toBeNull();
  });

  it('o menu do sistema não abre durante o gesto, e fora dele segue como é', () => {
    const { button } = mount();
    const menu = () => {
      const event = createEvent.contextMenu(button);
      fireEvent(button, event);
      return event.defaultPrevented;
    };
    expect(menu()).toBe(false);
    fireEvent.pointerDown(button, touch);
    expect(menu()).toBe(true);
    wait(SKILL_HOLD_MS);
    expect(menu()).toBe(true);
  });
});

describe('no PC', () => {
  const mouse = { pointerType: 'mouse', pointerId: 2 };

  it('parar o mouse abre a dica, sair a fecha, e só passar por cima não abre', () => {
    const { button } = mount();
    expect(button).not.toHaveAttribute('title');
    fireEvent.pointerEnter(button, mouse);
    wait(SKILL_HOVER_MS - 1);
    fireEvent.pointerLeave(button, mouse);
    wait(1000);
    expect(tip()).toBeNull();
    fireEvent.pointerEnter(button, mouse);
    wait(SKILL_HOVER_MS);
    expect(tip()).toHaveAttribute('data-tipo', 'dica');
    fireEvent.pointerLeave(button, mouse);
    expect(tip()).toBeNull();
  });

  it('o clique lança e fecha a dica, mesmo demorado', () => {
    const { button, onClick } = mount();
    fireEvent.pointerEnter(button, mouse);
    wait(SKILL_HOVER_MS);
    fireEvent.pointerDown(button, mouse);
    wait(1000);
    fireEvent.click(button, { detail: 1 });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tip()).toBeNull();
  });

  it('a trava curta fecha a dica: o botão desligado não avisa que o mouse saiu', () => {
    const { button, update } = mount();
    fireEvent.pointerEnter(button, mouse);
    wait(SKILL_HOVER_MS);
    expect(tip()).not.toBeNull();
    update({ disabled: true });
    expect(tip()).toBeNull();
  });
});

describe('trancado', () => {
  const reason = 'Duda está com o escudo.';

  it('segurar mostra tudo e o motivo no pé; o toque curto, só o motivo; nenhum dos dois lança', () => {
    const { button, onClick } = mount({ blocked: reason });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.pointerDown(button, touch);
    release(button);
    expect(tip()).toHaveTextContent(reason);
    expect(tip()).not.toHaveTextContent('Esvazia');
    // O mesmo balão cresce ao segurar.
    hold(button);
    release(button);
    expect(tip()).toHaveTextContent('Esvazia a fileira de Ataque');
    expect(tip()!.querySelector('[data-ajuda-motivo]')).toHaveTextContent(reason);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('o texto', () => {
  const KEYS = [
    'PLAY_J', 'PLAY_Q', 'PLAY_K:1', 'PLAY_K:3', 'TRAP', 'SACRIFICE:J', 'SACRIFICE:Q', 'STEAL:ATK', 'STEAL:DEF', 'SUPER_STEAL', 'FUSE_ACES:0', 'FUSE_ACES:2',
    'devastate-ATK', 'devastate-DEF', 'reflect', 'cancel', 'extra-draw', 'resurrect',
  ];

  it.each(KEYS)('%s tem ajuda, com o que pede', (key) => {
    const help = skillHelp(key)!;
    expect(help.effect).toMatch(/\.$/);
    expect(Boolean(help.cards?.length) !== Boolean(help.asks)).toBe(true);
  });

  it('o leitor de tela recebe o mesmo na descrição', () => {
    const { button } = mount();
    expect(button).toHaveAccessibleName('Devastar o Ataque');
    expect(button).toHaveAccessibleDescription(askedText(skillHelp('devastate-ATK')!));
    expect(askedText(skillHelp('devastate-ATK')!)).toBe('Esvazia a fileira de Ataque do oponente. Só o Reflect responde. Combinação: K + A + J.');
    expect(askedText(skillHelp('TRAP')!)).toMatch(/ Carta: A\.$/);
    expect(askedText(skillHelp('resurrect')!)).toMatch(/ Pede: Uma quadra sua\.$/);
  });

  it('a Guarda pede os K do botão, e o J com os Bônus cheios diz que reativa', () => {
    expect(skillHelp('PLAY_K:3')!.cards).toEqual(['K', 'K', 'K']);
    expect(skillHelp('PLAY_J', true)!.name).toBe('Reativar o Ataque Absoluto');
    expect(skillHelp('PLAY_Q', true)!.name).toBe('Reativar a Defesa Absoluta');
  });

  it('os números batem com a configuração do motor', () => {
    for (const key of ['PLAY_J', 'PLAY_Q', 'PLAY_K:1']) expect(skillHelp(key)!.effect).toContain(`Com ${DEFAULT_CONFIG.buffLimit} `);
  });

  it('chave que não existe fica sem balão', () => {
    expect(skillHelp('toString')).toBeUndefined();
    expect(skillHelp('attack')).toBeUndefined();
  });
});
