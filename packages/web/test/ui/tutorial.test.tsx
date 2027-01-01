// O tutorial (`/tutorial`, spec 2026-12-23-cinco-melhorias §1): a mesa do treino contra o Fácil na semente do tutorial, com uma frase curta por
// jogada e a carta certa acesa. O bot joga por timers, então os testes usam timers falsos; a semente é a do tutorial, sempre a mesma partida.
//
// O módulo da sala local é importado aqui, no topo, antes de qualquer timer falso (como no `training.test.tsx`): o `import()` da tela
// sai do cache de módulos na hora. Os testes da tela passam o `load` (um `Spy` que guarda a sala e as opções); o da rota usa o `App`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TUTORIAL_SEED } from '@coringa/sim/tutorial';
import type { StateMessage } from '@coringa/protocol';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App.tsx';
import { getDiagnosticContext } from '../../src/app/diagnostic-context.ts';
import * as localRoomModule from '../../src/model/local-room.ts';
import { DEFAULT_PREFS, loadTutorialState, savePrefs } from '../../src/model/storage.ts';
import { PC_QUERY } from '../../src/ui/table/History.tsx';
import Tutorial from '../../src/ui/screens/Tutorial.tsx';
import type { LocalRoomModule } from '../../src/ui/screens/local-game.tsx';
import { FakeConnection, scenarioAt, stateMessage } from '../fixtures.ts';
import { ATTACK_BUTTON, fakeApi, memoryStore, roomMessage, seriousViolations, startsWith } from './support.tsx';

const EQUIP_HINT = /^Ponha o \d+ no Ataque: toque na espada\.$/;
const DEFENSE_HINT = /^Agora o \d+ na Defesa: toque no escudo\.$/;
const CONFIRM_HINT = 'Confirme para revelar as cartas dos dois.';
const ORDER_HINT = /^Ataque primeiro\. Defender dobra a sua Defesa/;
const J_HINT = /^Jogue o J: seu Ataque dobra, de \d+ para \d+\.$/;
const WILD_HINT = 'O Selvagem vale como J, Q ou A.';
const END_HINT = /^Você também vence com 4 K na Guarda/;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/tutorial');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

/** Timers falsos, com o `jest` global que a Testing Library e o user-event usam para andar o relógio dentro do `act`. */
function fakeClock() {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  const advance = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };
  vi.stubGlobal('jest', { advanceTimersByTime: advance });
  return { advance, user: userEvent.setup({ advanceTimers: advance }) };
}

/** Deixa o `import()` dinâmico e a criação da sala acontecerem. */
const settle = () => act(async () => vi.dynamicImportSettled());

/** Uma `load` que guarda as salas criadas e as opções de cada uma. Tem que ser estável: é dependência do efeito. */
function capture() {
  const rooms: localRoomModule.LocalRoom[] = [];
  const options: localRoomModule.LocalRoomOptions[] = [];
  class Spy extends localRoomModule.LocalRoom {
    constructor(opts: localRoomModule.LocalRoomOptions) {
      super(opts);
      rooms.push(this);
      options.push(opts);
    }
  }
  const load = (): Promise<LocalRoomModule> => Promise.resolve({ ...localRoomModule, LocalRoom: Spy });
  return { rooms, options, load };
}

/** Abre o tutorial direto (sem rota), com a sala observada. */
async function openTutorial(store = memoryStore()) {
  const clock = fakeClock();
  const captured = capture();
  const view = render(<Tutorial store={store} load={captured.load} />);
  await settle();
  return { ...clock, ...captured, store, view };
}

const hintPanel = () => screen.getByRole('region', { name: 'Dica' });
const hint = () => within(hintPanel());
/** O nome de tudo o que está aceso agora: as cartas (o item da mão, do Equipar ou da fileira) e os botões. */
const glowing = () =>
  [...document.querySelectorAll<HTMLElement>('[data-acesa]')].map((el) => (el.matches('li') ? el.querySelector('[data-card-id]')! : el)).map((el) => el.getAttribute('aria-label') ?? el.textContent ?? '');
/** O texto do painel (vazio sem dica). */
const hintText = () => hintPanel().querySelector('[aria-live]')!.textContent;
const band = () => within(screen.getByRole('region', { name: 'Situação da rodada' }));

type Clock = Pick<ReturnType<typeof fakeClock>, 'advance' | 'user'>;

/** O Confirmar, ou o primeiro destino da carta da vez: o que o painel do Equipar oferece agora, já destravado. */
function equipStep(): HTMLElement | null {
  const panel = screen.queryByRole('region', { name: 'Equipar' });
  if (panel === null) return null;
  const list = within(panel).queryByRole('list', { name: 'Destinos' });
  const button = list === null ? within(panel).queryByRole('button', { name: 'Confirmar' }) : within(list).getAllByRole('button')[0]!;
  return button !== null && !(button as HTMLButtonElement).disabled ? button : null;
}

/** Um Equipar pela interface: o primeiro destino de cada carta e o Confirmar, em passos curtos (o Bot pensa, o `state` chega, as batidas tocam). */
async function equipByUi({ advance, user }: Clock) {
  for (let t = 0; t < 10_000 && equipStep() === null; t += 100) advance(100);
  for (let i = 0; i < 9; i++) {
    const step = equipStep()!;
    const confirming = step.textContent?.includes('Confirmar');
    await user.click(step);
    if (confirming) return;
  }
}

/** Até a escolha da ordem chegar (a revelação do 2º Equipar e as faixas, com o ritmo de leitura de 2026-12-14). */
function untilOrder({ advance }: Clock) {
  for (let t = 0; t < 10_000 && screen.queryByRole('region', { name: 'Escolha da ordem' }) === null; t += 100) advance(100);
}

/** Os dois Equipares do começo (o bot confirma o dele sozinho), até a escolha da ordem com a mesa quieta. */
async function toOrder(clock: Clock) {
  await equipByUi(clock);
  await equipByUi(clock);
  untilOrder(clock);
  // Até as batidas acabarem: o clique que termina uma batida é engolido pelo palco.
  for (let t = 0; t < 4_000; t += 250) clock.advance(250);
  expect(screen.getByRole('region', { name: 'Escolha da ordem' })).toBeInTheDocument();
}

/** Escolhe "Atacar primeiro" e deixa as batidas passarem: a vez de atacar. */
async function toAttack(clock: Clock) {
  await clock.user.click(screen.getByRole('button', { name: startsWith('Atacar primeiro') }));
  clock.advance(5_000);
  expect(screen.getByRole('button', { name: ATTACK_BUTTON })).toBeInTheDocument();
}

/** Desiste pelo menu: a partida acaba na hora, com a vitória do Bot. */
async function concede(clock: Clock) {
  await clock.user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
  const menu = within(screen.getByRole('dialog', { name: 'Menu da partida' }));
  await clock.user.click(menu.getByRole('button', { name: 'Desistir' }));
  await clock.user.click(within(screen.getByRole('dialog', { name: 'Desistir da partida?' })).getByRole('button', { name: 'Confirmar' }));
  clock.advance(5_000);
  expect(screen.getByRole('dialog', { name: 'Bot venceu' })).toBeInTheDocument();
}

describe('/tutorial: a rota e a partida', () => {
  it('abre por import() sob demanda, com "Carregando…" até a tela chegar, e desenha a mesa com a faixa "Tutorial, sem relógio"', async () => {
    fakeClock();
    render(<App api={fakeApi()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Carregando…');
    await settle();
    expect(await screen.findByRole('main', { name: 'Mesa' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Campo de Bot' })).toBeInTheDocument();
    expect(band().getByText('Tutorial, sem relógio')).toBeInTheDocument();
    expect(screen.queryByText(/^Treino/)).not.toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    // A consulta de ataques especiais é só da partida e do treino (spec 2026-12-15-consulta-especiais).
    expect(screen.queryByRole('button', { name: 'Consultar ataques especiais' })).not.toBeInTheDocument();
  });

  it('a primeira partida é a da semente do tutorial contra o Fácil, mesmo com ?semente= e ?nivel= na URL', async () => {
    window.history.replaceState(null, '', '/tutorial?semente=outra&nivel=dificil');
    const { rooms, options } = await openTutorial();
    expect(rooms).toHaveLength(1);
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ seed: TUTORIAL_SEED, level: 'facil', effects: false });
    // É a mesma mão de um treino aberto direto na semente do tutorial.
    const direct = new localRoomModule.LocalRoom({ seed: TUTORIAL_SEED, level: 'facil', effects: false, now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
    direct.connect();
    expect(rooms[0]!.state!.view.self.pending.map((card) => card.id)).toEqual(direct.state!.view.self.pending.map((card) => card.id));
    direct.close();
  });

  it('o menu da partida diz "Tutorial", e o diagnóstico leva a semente do tutorial', async () => {
    const { user } = await openTutorial();
    await user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    expect(within(screen.getByRole('dialog', { name: 'Menu da partida' })).getByText('Tutorial')).toBeInTheDocument();
    expect(getDiagnosticContext()?.code).toBe(`TUTORIAL, semente ${TUTORIAL_SEED}, nivel facil, partida 1`);
  });

  it('o import da sala local que não chega mostra a falha, com "Recarregar" e "Voltar ao início", e não deixa timer', async () => {
    const { user } = fakeClock();
    const reload = vi.fn();
    render(<Tutorial store={memoryStore()} load={() => Promise.reject<LocalRoomModule>(new Error('sem rede'))} reload={reload} />);
    await settle();
    expect(screen.getByRole('heading', { name: 'Não deu para carregar o tutorial' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Recarregar' }));
    expect(reload).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Voltar ao início' }));
    expect(window.location.pathname).toBe('/');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('no modo estrito a sala é uma só, e sair da tela solta a sala: o bot não joga mais', async () => {
    const { advance } = fakeClock();
    const { rooms, load } = capture();
    const view = render(
      <StrictMode>
        <Tutorial store={memoryStore()} load={load} />
      </StrictMode>,
    );
    await settle();
    expect(screen.getAllByRole('region', { name: 'Dica' })).toHaveLength(1);
    expect(rooms.filter((room) => room.room?.status === 'PLAYING')).toHaveLength(1);
    const room = rooms.find((candidate) => candidate.room?.status === 'PLAYING')!;
    view.unmount();
    const seq = room.state!.seq;
    advance(10_000);
    // O bot teria confirmado o Equipar dele em 1,2 s.
    expect(room.state!.seq).toBe(seq);
  });
});

describe('/tutorial: o painel da dica', () => {
  it('abre mandando a primeira carta para o Ataque, com a carta e a espada acesas, e sem "Entendi" (a frase sai com a jogada)', async () => {
    await openTutorial();
    expect(hintText()).toMatch(EQUIP_HINT);
    expect(hint().queryByRole('button', { name: 'Entendi' })).not.toBeInTheDocument();
    expect(hint().getByRole('button', { name: 'Pular o tutorial' })).toBeInTheDocument();
    const value = /\d+/.exec(hintText())![0];
    expect(glowing()).toEqual([expect.stringMatching(new RegExp(`^${value} de `)), 'Equipar ataque']);
  });

  it('a frase anda com o rascunho: a Defesa, o Confirmar, e de volta com o Desfazer', async () => {
    const { user } = await openTutorial();
    const equip = within(screen.getByRole('region', { name: 'Equipar' }));
    await user.click(equip.getByRole('button', { name: 'Equipar ataque' }));
    expect(hintText()).toMatch(DEFENSE_HINT);
    expect(glowing()).toContain('Equipar defesa');
    await user.click(equip.getByRole('button', { name: 'Desfazer' }));
    expect(hintText()).toMatch(EQUIP_HINT);
    while (equip.queryByRole('list', { name: 'Destinos' })) await user.click(equip.getByRole('button', { name: 'Equipar ataque' }));
    expect(hintText()).toBe(CONFIRM_HINT);
    expect(glowing()).toEqual(['Confirmar']);
  });

  it('tocar outra numérica muda a frase e a carta acesa: o destino põe a carta de que a frase fala', async () => {
    const { user } = await openTutorial();
    const cards = within(screen.getByRole('list', { name: 'Suas numéricas' })).getAllByRole('button');
    const second = cards[1]!.getAttribute('aria-label')!;
    await user.click(cards[1]!);
    expect(hintText()).toBe(`Ponha o ${/^\d+/.exec(second)![0]} no Ataque: toque na espada.`);
    expect(glowing()).toEqual([second, 'Equipar ataque']);
    await user.click(screen.getByRole('button', { name: 'Equipar ataque' }));
    expect(within(screen.getByRole('group', { name: 'Sua fileira de ataque' })).getByRole('img', { name: new RegExp(`^${second}`) })).toBeInTheDocument();
  });

  it('a região é aria-live="polite", montada mesmo sem dica (vazia e fora da vista), e só o texto está nela', async () => {
    const clock = await openTutorial();
    const live = hintPanel().querySelector('[aria-live]')!;
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).not.toContainElement(hint().getByRole('button', { name: 'Pular o tutorial' }));
    await equipByUi(clock);
    // Sem dica valendo, a região segue lá, vazia: o texto da próxima entra numa região que o leitor de tela já conhece.
    expect(hintPanel().querySelector('[aria-live]')).toBe(live);
    expect(live).toBeEmptyDOMElement();
    expect(live.parentElement).toHaveClass('sr-only');
    expect(glowing()).toEqual([]);
  });

  it('do 2º Equipar ao primeiro ataque: a ordem, e o J com a conta, cada uma na sua vez', async () => {
    const clock = await openTutorial();
    await equipByUi(clock);
    for (let t = 0; t < 10_000 && equipStep() === null; t += 100) clock.advance(100);
    // O 2º Equipar do começo também é guiado.
    expect(hintText()).toMatch(/^(Ponha|Agora|Confirme)/);
    await equipByUi(clock);
    untilOrder(clock);
    for (let t = 0; t < 4_000; t += 250) clock.advance(250);
    expect(hintText()).toMatch(ORDER_HINT);
    expect(glowing()).toEqual(['Atacar primeiro']);

    await toAttack(clock);
    expect(hintText()).toMatch(J_HINT);
    expect(glowing()).toEqual([expect.stringMatching(/^J, Bônus de ataque/)]);
    // O toque na carta traz as jogadas dela à barra, e a jogada também acende.
    await clock.user.click(within(screen.getByRole('list', { name: 'Sua mão' })).getByRole('button', { name: /^J, Bônus de ataque/ }));
    const play = within(screen.getByRole('list', { name: 'Jogadas' })).getAllByRole('button').find((el) => el.hasAttribute('data-acesa'))!;
    const [, before, after] = /de (\d+) para (\d+)/.exec(hintText())!;
    await clock.user.click(play);
    clock.advance(5_000);
    // A jogada feita leva a frase; o total é o que ela prometeu.
    expect(hintText()).not.toMatch(J_HINT);
    expect(screen.getByRole('group', { name: 'Sua fileira de ataque' }).querySelector('[data-total]')).toHaveTextContent(after!);
    expect(Number(after)).toBe(2 * Number(before));
  });

  it('a sugestão é só um convite: quem ataca direto ataca, e a frase do J não volta', async () => {
    const clock = await openTutorial();
    await toOrder(clock);
    await toAttack(clock);
    expect(hintText()).toMatch(J_HINT);
    await clock.user.click(screen.getByRole('button', { name: ATTACK_BUTTON }));
    clock.advance(1_000);
    expect(hintText()).not.toMatch(J_HINT);
    expect(clock.rooms[0]!.state!.view.phase.kind).not.toBe('ATTACK_MAIN');
  });

  it('"Pular o tutorial" esconde o painel e o contorno, grava skipped e a partida segue sem dicas', async () => {
    const clock = await openTutorial();
    await clock.user.click(hint().getByRole('button', { name: 'Pular o tutorial' }));
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
    expect(glowing()).toEqual([]);
    expect(loadTutorialState(clock.store)).toBe('skipped');

    // A partida segue: o Equipar confirma, a escolha da ordem vem e o ataque também, e nenhuma dica reaparece.
    await toOrder(clock);
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
    await toAttack(clock);
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
    expect(glowing()).toEqual([]);
    expect(loadTutorialState(clock.store)).toBe('skipped');
  });

  it('a dica do fim vai DENTRO do painel de fim (o diálogo modal deixa o resto da página inerte): o texto e o link, e done já gravado', async () => {
    const clock = await openTutorial();
    expect(loadTutorialState(clock.store)).toBeNull();
    await concede(clock);
    const dialog = within(screen.getByRole('dialog', { name: 'Bot venceu' }));
    expect(dialog.getByText(END_HINT)).toBeInTheDocument();
    const friend = dialog.getByRole('link', { name: 'Jogar com um amigo' });
    expect(friend).toHaveAttribute('href', '/jogar');
    // Fora do diálogo (onde, no navegador, tudo fica inerte) não há dica nenhuma: nem a do Equipar, que ninguém marcou, nem a do fim.
    expect(hint().queryByText(END_HINT)).not.toBeInTheDocument();
    expect(hint().queryByText(EQUIP_HINT)).not.toBeInTheDocument();
    expect(hint().queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-dica-nota]')).toHaveLength(1);
    expect(glowing()).toEqual([]);
    expect(loadTutorialState(clock.store)).toBe('done');
  });

  it('a dica do fim entra na descrição do diálogo: o leitor de tela a lê junto com o motivo ao abrir', async () => {
    const clock = await openTutorial();
    await concede(clock);
    const dialog = screen.getByRole('dialog', { name: 'Bot venceu' });
    expect(dialog).toHaveAccessibleDescription(/Você desistiu.*Você também vence com 4 K na Guarda/);
  });

  it('o tutorial só fica concluído quando a dica do fim aparece no diálogo (nem antes, nem se foi pulado)', async () => {
    const clock = await openTutorial();
    await clock.user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    await clock.user.click(within(screen.getByRole('dialog', { name: 'Menu da partida' })).getByRole('button', { name: 'Desistir' }));
    await clock.user.click(within(screen.getByRole('dialog', { name: 'Desistir da partida?' })).getByRole('button', { name: 'Confirmar' }));
    // As batidas do fim ainda tocam: o painel de fim (e a dica dentro dele) espera a mesa ficar quieta.
    expect(screen.queryByRole('dialog', { name: 'Bot venceu' })).not.toBeInTheDocument();
    expect(loadTutorialState(clock.store)).toBeNull();
    clock.advance(5_000);
    expect(screen.getByRole('dialog', { name: 'Bot venceu' })).toBeInTheDocument();
    expect(loadTutorialState(clock.store)).toBe('done');
  });

  it('pulado, a dica do fim não aparece e o valor guardado segue skipped', async () => {
    const clock = await openTutorial();
    await clock.user.click(hint().getByRole('button', { name: 'Pular o tutorial' }));
    await concede(clock);
    expect(document.querySelector('[data-dica-nota]')).toBeNull();
    expect(loadTutorialState(clock.store)).toBe('skipped');
  });

  it('recolher o painel de fim ("Ver a mesa") leva a nota junto, e nenhuma dica volta', async () => {
    const clock = await openTutorial();
    await concede(clock);
    await clock.user.click(within(screen.getByRole('dialog', { name: 'Bot venceu' })).getByRole('button', { name: 'Ver a mesa' }));
    expect(document.querySelector('[data-dica-nota]')).toBeNull();
    expect(hint().queryByRole('button')).not.toBeInTheDocument();
    expect(loadTutorialState(clock.store)).toBe('done');
  });

  it('depois da dica do fim, nem a revanche traz dica nenhuma', async () => {
    const clock = await openTutorial();
    await concede(clock);
    await clock.user.click(within(screen.getByRole('dialog', { name: 'Bot venceu' })).getByRole('button', { name: 'Revanche' }));
    clock.advance(5_000);
    expect(screen.getByRole('region', { name: 'Equipar' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
    expect(glowing()).toEqual([]);
  });

  it('"Jogar com um amigo", dentro do painel de fim, leva a Jogar online', async () => {
    const clock = await openTutorial();
    await concede(clock);
    await clock.user.click(within(screen.getByRole('dialog', { name: 'Bot venceu' })).getByRole('link', { name: 'Jogar com um amigo' }));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('cada Equipar começa com as suas fileiras à vista (os campos rolam por dentro no celular)', async () => {
    const scrolled = vi.fn<(this: Element, arg?: boolean | ScrollIntoViewOptions) => void>();
    Element.prototype.scrollIntoView = scrolled;
    try {
      await openTutorial();
      expect(scrolled).toHaveBeenCalledOnce();
      expect(scrolled.mock.contexts[0]).toBe(screen.getByRole('group', { name: 'Sua fileira de defesa' }));
      expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('recarregar recomeça as dicas na mesma partida e mantém o coringa:tutorial', async () => {
    const store = memoryStore();
    const first = await openTutorial(store);
    await first.user.click(hint().getByRole('button', { name: 'Pular o tutorial' }));
    expect(loadTutorialState(store)).toBe('skipped');
    first.view.unmount();
    vi.useRealTimers();

    const second = await openTutorial(store);
    expect(second.options[0]).toMatchObject({ seed: TUTORIAL_SEED });
    expect(hintText()).toMatch(EQUIP_HINT);
    expect(glowing()).toHaveLength(2);
    // O que ficou guardado segue valendo até o fim da próxima rodada do tutorial.
    expect(loadTutorialState(store)).toBe('skipped');
  });

  it('o painel não prende o foco: nada o recebe ao abrir, e o Tab sai dele nos dois sentidos', async () => {
    const { user } = await openTutorial();
    // O foco da vez vai ao painel de baixo (o Equipar), e não à dica.
    expect(hintPanel()).not.toContainElement(document.activeElement as HTMLElement);
    const skip = hint().getByRole('button', { name: 'Pular o tutorial' });
    skip.focus();
    await user.tab();
    expect(hintPanel()).not.toContainElement(document.activeElement as HTMLElement);
    skip.focus();
    await user.tab({ shift: true });
    expect(hintPanel()).not.toContainElement(document.activeElement as HTMLElement);
    expect(hintPanel().closest('dialog')).toBeNull();
    expect(hintPanel()).not.toHaveAttribute('aria-modal');
  });

  it('"Pular" devolve o foco ao painel de baixo', async () => {
    const { user } = await openTutorial();
    await user.click(hint().getByRole('button', { name: 'Pular o tutorial' }));
    expect(screen.getByRole('region', { name: 'Equipar' })).toHaveFocus();
  });

  it('a frase nova espera as batidas: chega com a mesa quieta, junto com o que acende', async () => {
    const clock = await openTutorial();
    await equipByUi(clock);
    await equipByUi(clock);
    untilOrder(clock);
    // A escolha da ordem chegou, com a cena do começo da rodada ainda em curso.
    const stage = document.querySelector('[data-palco]')!;
    expect(stage).toHaveAttribute('data-ocupado', 'true');
    expect(hintText()).toBe('');
    expect(glowing()).toEqual([]);
    for (let t = 0; t < 4_000; t += 250) clock.advance(250);
    expect(stage).not.toHaveAttribute('data-ocupado');
    expect(hintText()).toMatch(ORDER_HINT);
    expect(glowing()).toEqual(['Atacar primeiro']);
  });
});

describe('/tutorial: a ordem é sempre sua escolha', () => {
  const ordering = (room: localRoomModule.LocalRoom) => room.state!.view.phase.kind === 'ORDER_CHOICE';

  it('"Atacar primeiro" não sai sozinho: bem depois das batidas e dos 3 s nada é enviado, a frase segue no painel e não há barra', async () => {
    const clock = await openTutorial();
    const room = clock.rooms[0]!;
    await toOrder(clock);
    const seq = room.state!.seq;
    const order = screen.getByRole('region', { name: 'Escolha da ordem' });
    expect(order.querySelector('[data-auto-barra]')).toBeNull();
    expect(within(order).queryByText(/sai sozinho/)).not.toBeInTheDocument();
    expect(within(order).queryByText(/Escolha quando quiser/)).not.toBeInTheDocument();
    expect(within(order).getByRole('button', { name: 'Atacar primeiro' })).toBeInTheDocument();
    expect(within(order).queryByText(/prazo/)).not.toBeInTheDocument();

    clock.advance(60_000);
    expect(ordering(room)).toBe(true);
    expect(room.state!.seq).toBe(seq);
    expect(screen.getByRole('region', { name: 'Escolha da ordem' })).toBeInTheDocument();
    expect(hintText()).toMatch(ORDER_HINT);
    expect(glowing()).toEqual(['Atacar primeiro']);
    // A escolha à mão segue valendo.
    await toAttack({ advance: clock.advance, user: clock.user });
    expect(room.state!.view.phase.kind).toBe('ATTACK_MAIN');
  });

  it('depois de "Pular o tutorial" a ordem continua sendo escolha do jogador (o tutorial inteiro, e não só as dicas)', async () => {
    const clock = await openTutorial();
    const room = clock.rooms[0]!;
    await clock.user.click(hint().getByRole('button', { name: 'Pular o tutorial' }));
    await toOrder(clock);
    clock.advance(60_000);
    expect(ordering(room)).toBe(true);
    expect(screen.getByRole('region', { name: 'Escolha da ordem' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
  });
});

describe('/tutorial: a rolagem da vez de atacar (celular e tablet) e a dica do painel', () => {
  type ScrollIntoView = (this: Element, arg?: boolean | ScrollIntoViewOptions) => void;
  /** A geometria de um celular de 360 × 640 com os campos no topo: a janela dos campos vai até 317, e a sua fileira está em 422..478. */
  const RECTS: Record<string, [number, number]> = { campos: [0, 317], 'p1:ATK': [422, 478], 'p2:DEF': [161, 217] };
  const originalRect = Element.prototype.getBoundingClientRect;
  let scrollSpy: ReturnType<typeof vi.fn<ScrollIntoView>>;
  /** As vezes em que a fileira de Ataque foi trazida ao pé da janela (o painel da dica também chama `scrollIntoView`: fica de fora). */
  const rowScrolls = () => scrollSpy.mock.contexts.filter((el) => el.hasAttribute('data-fileira')).map((el) => el.getAttribute('data-fileira'));

  beforeEach(() => {
    scrollSpy = vi.fn<ScrollIntoView>();
    Element.prototype.scrollIntoView = scrollSpy;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const key = this.hasAttribute('data-campos') ? 'campos' : (this.getAttribute('data-fileira') ?? '');
      const [top, bottom] = RECTS[key] ?? [0, 0];
      return { top, bottom, left: 0, right: 360, width: 360, height: bottom - top, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    };
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    Element.prototype.getBoundingClientRect = originalRect;
  });

  /** Uma sala roteirizada no lugar da `LocalRoom`: o teste entrega os `state`s (e a época de cada um), sem bot nem motor. */
  function scripted(first: StateMessage) {
    const rooms: FakeConnection[] = [];
    class Scripted extends FakeConnection {
      constructor() {
        super({ playerId: 'p1' });
        rooms.push(this);
      }
      override connect(): void {
        super.connect();
        const seat = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });
        this.emitRoom(roomMessage({ status: 'PLAYING', seats: [seat('p1', 'Você'), seat('p2', 'Bot')] }));
        this.emitState(first);
      }
    }
    const load = (): Promise<LocalRoomModule> => Promise.resolve({ ...localRoomModule, LocalRoom: Scripted as unknown as typeof localRoomModule.LocalRoom });
    return { rooms, load };
  }

  /** Sua vez de atacar com o Selvagem na mão, ou a vez do oponente. */
  const turn = (mine: boolean) =>
    scenarioAt({
      phase: mine ? 'MAIN' : 'WAITING',
      self: { hand: ['WILD'], attackRow: [5], defenseRow: [3] },
    }).view;

  it('a dica não segura a rolagem (mora acima da mão), e a que só conta algo fica à vista até o "Entendi", mesmo com a vez dele', async () => {
    const { rooms, load } = scripted(stateMessage(turn(true), { seq: 1, epoch: 2 }));
    render(<Tutorial store={memoryStore()} load={load} />);
    await screen.findByRole('main', { name: 'Mesa' });
    // A rolagem sai num efeito, que pode vir logo depois de a mesa aparecer.
    await waitFor(() => expect(rowScrolls()).toEqual(['p1:ATK']));
    expect(hintText()).toMatch(/^Ataque: \d+ contra a Defesa/);
    act(() => rooms[0]!.emitState(stateMessage(turn(false), { seq: 2, epoch: 3 })));
    expect(hintText()).toBe(WILD_HINT);
    act(() => rooms[0]!.emitState(stateMessage(turn(true), { seq: 3, epoch: 4 })));
    expect(hintText()).toBe(WILD_HINT);
    // "Entendi" esvazia o painel, e o foco vai ao painel de baixo: não cai na página.
    const gotIt = hint().getByRole('button', { name: 'Entendi' });
    await userEvent.setup().click(gotIt);
    expect(gotIt).not.toBeInTheDocument();
    expect(hintText()).toBe('');
    expect(screen.getByRole('region', { name: 'Ações' })).toHaveFocus();
  });
});

describe('/tutorial: o lugar do painel', () => {
  it('logo antes da mão, no fluxo, sem camada nem posição fixa, e é um só', async () => {
    await openTutorial();
    const panel = hintPanel();
    expect(screen.getAllByRole('region', { name: 'Dica' })).toHaveLength(1);
    expect(panel.parentElement).toBe(document.querySelector('[data-faixa-baixo]'));
    // A partida do tutorial começa sem especial nenhuma: a mão é a figura vazia.
    expect(panel.nextElementSibling).toContainElement(screen.getByRole('img', { name: 'Sua mão está vazia' }));
    expect(panel.closest('aside')).toBeNull();
    // Fora dos campos que rolam: não os empurra nem cobre as fileiras.
    expect(document.querySelector('[data-campos]')).not.toContainElement(panel);
    expect(panel.className).not.toMatch(/\b(?:max-pc:|pc:)?(?:fixed|absolute|sticky|z-)/);
  });

  it('o painel não tem nenhuma aria-live aninhada na lista do histórico (cada região é uma)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PC_QUERY, addEventListener() {}, removeEventListener() {} }));
    await openTutorial();
    const lists = within(screen.getByRole('region', { name: 'Linhas do histórico', hidden: true }));
    expect(lists.queryByRole('region', { name: 'Dica' })).not.toBeInTheDocument();
  });
});

describe('/tutorial: o que acende é parado', () => {
  it('as regras do [data-acesa] e do painel não têm animação nem transição, nem @keyframes, e não dependem de movimento reduzido', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles.css'), 'utf8');
    const start = css.indexOf('li[data-acesa] {');
    expect(start).toBeGreaterThan(-1);
    // O bloco do destaque vai até o comentário do arranjo dos campos, que vem logo depois.
    const block = css.slice(start, css.indexOf('Arranjo dos campos', start));
    expect(block).toContain('[data-acesa]::after');
    expect(block).not.toMatch(/animation|transition|@keyframes|prefers-reduced-motion/);
  });
});

describe('/tutorial: acessibilidade', () => {
  // O axe usa timers de verdade (o bot joga por eles, 1,2 s, e a mesa continua válida): estes testes não usam o relógio falso.
  it('axe: a mesa com a dica do Equipar não tem violações sérias', async () => {
    const { container } = render(<Tutorial store={memoryStore()} load={capture().load} />);
    await screen.findByRole('main', { name: 'Mesa' });
    // A dica entra no desenho seguinte ao primeiro: a região viva já está na página.
    expect(await hint().findByText(EQUIP_HINT)).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('axe: a mesa com a dica do fim (dentro do painel de fim, com o link) não tem violações sérias', async () => {
    const user = userEvent.setup();
    const { container } = render(<Tutorial store={memoryStore()} load={capture().load} />);
    await screen.findByRole('main', { name: 'Mesa' });
    await user.click(screen.getAllByRole('button', { name: 'Menu da partida' })[0]!);
    await user.click(within(screen.getByRole('dialog', { name: 'Menu da partida' })).getByRole('button', { name: 'Desistir' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Desistir da partida?' })).getByRole('button', { name: 'Confirmar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bot venceu' }, { timeout: 10_000 });
    expect(within(dialog).getByText(END_HINT)).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('axe: a tela de falha não tem violações sérias', async () => {
    const { container } = render(
      <Tutorial store={memoryStore()} load={() => Promise.reject<LocalRoomModule>(new Error('sem rede'))} />,
    );
    await screen.findByRole('heading', { name: 'Não deu para carregar o tutorial' });
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('o tutorial e a aparência (decks e raças, fatia 1)', () => {
  it('com a preferência fantasy, o tutorial fica em cordel (as dicas falam das cartas de cordel)', async () => {
    const store = memoryStore();
    savePrefs(store, { ...DEFAULT_PREFS, look: { deck: 'bestiario', race: 'egipcio' } });
    await openTutorial(store);
    await settle();
    expect(document.querySelectorAll('[data-card-id]').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-card-id] img')).toBeNull();
  });
});
