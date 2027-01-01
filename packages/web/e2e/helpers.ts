// Peças dos testes E2E (spec §9.2): o guarda de console (inclusive CSP), a conferência de rolagem lateral, o axe, a queda
// controlada do WebSocket e o jogador que reage à tela.
//
// O sorteio online não é controlável pela interface (e, mesmo com a semente do servidor de teste, os prazos correm no
// relógio real), então nada aqui conta cartas: o que o jogador faz vem do que a tela oferece.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContextOptions, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import type { Rpc } from './bank-rpc.ts';

// ---------------------------------------------------------------------------------------------
// Console, rolagem e acessibilidade

export interface ConsoleGuard {
  /** O que o navegador reportou como erro até agora (console, exceção da página e violação de CSP, que o Chromium registra como erro). */
  readonly errors: readonly string[];
  /** Falha o teste se houve algum erro. */
  expectClean(): void;
}

/** Junta os erros do console e as exceções da página; `expectClean()` no fim (ou em cada passo) falha com a lista. */
export function failOnConsoleErrors(page: Page): ConsoleGuard {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
  });
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  return {
    errors,
    expectClean: () => expect(errors, 'erros no console do navegador').toEqual([]),
  };
}

/**
 * A página não rola de lado: nem o documento, nem o `<main>` (a mesa corta o excesso com `overflow-x: hidden`, que esconderia a
 * rolagem do documento), e nenhuma carta de fileira passa da borda da janela.
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const main = document.querySelector('main');
    const outside = [...document.querySelectorAll<HTMLElement>('[data-card-id]')]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && (rect.right > doc.clientWidth + 0.5 || rect.left < -0.5);
      })
      .map((el) => el.getAttribute('aria-label') ?? el.dataset.cardId ?? '?');
    return {
      width: doc.clientWidth,
      document: doc.scrollWidth - doc.clientWidth,
      body: document.body.scrollWidth - doc.clientWidth,
      main: main ? main.scrollWidth - main.clientWidth : 0,
      outside,
    };
  });
  expect(overflow, 'rolagem lateral').toEqual({ width: overflow.width, document: 0, body: 0, main: 0, outside: [] });
}

/** As barras que contam o tempo de uma dica e do Jogar (`search.css`): duram o que o relógio dura, e não são a entrada de nada. */
const CLOCK_BARS = ['busca-enche', 'achou-esvazia'];

/** Espera as animações com fim acabarem, menos as barras de tempo. */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(
    (bars) =>
      document
        .getAnimations()
        .every((one) => one.effect?.getComputedTiming().iterations === Infinity || bars.includes((one as CSSAnimation).animationName)),
    CLOCK_BARS,
    { timeout: 5_000 },
  );
}

/**
 * O axe sobre a tela aberta: nenhuma violação `serious` ou `critical` (spec §7), com todas as regras ligadas. Ele junta o resultado numa página
 * em branco, que abre e fecha no mesmo contexto. Quem anda o relógio (`clock.runFor`, que roda em todas as páginas do contexto) enquanto ele
 * olha passa `samePage`: sem ela, o relógio às vezes pega essa página fechando, e o teste cai com "Target page … has been closed".
 */
export async function axe(page: Page, { samePage = false } = {}): Promise<void> {
  // As batidas (opacidade, movimento) mudam o contraste que o axe calcula: ele olha a tela parada. Uma animação infinita (um
  // spinner de amanhã) nunca para: só as que têm fim contam. Antes, a mesa sem batida: com o ritmo de leitura (2026-12-14) a virada da
  // rodada passa dos 5 s, e o que se espera é o estado, nunca o tempo (fora da mesa não há palco, e nada espera).
  await expect(page.locator('[data-palco][data-ocupado]')).toHaveCount(0);
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).setLegacyMode(samePage).analyze();
  const blocking = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => {
      const where = violation.nodes.map((node) => `${node.target.join(' ')} ${node.html.slice(0, 200)}`).join(' || ');
      return `${violation.impact}: ${violation.id} (${violation.help}) em ${where}`;
    });
  expect(blocking, 'violações de acessibilidade').toEqual([]);
}

/**
 * Espera a mesa parar (sem batida e sem animação com fim) e confere que cada lugar está À VISTA POR INTEIRO: dentro da janela e
 * de todo contêiner que rola por dentro (o `toBeInViewport()` padrão aceita qualquer pedaço, e a vida cortada ao meio passaria),
 * e com o meio não coberto (um aviso ou a mão por cima esconderiam o lugar sem tirá-lo da janela).
 */
export async function expectWhollyInView(page: Page, places: Record<string, Locator>): Promise<void> {
  await expect(page.locator('[data-palco]:not([data-ocupado])')).toHaveCount(1);
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.effect?.getComputedTiming().iterations === Infinity));
  for (const [what, place] of Object.entries(places)) {
    const seen = await place.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      // 1 px de folga para o arredondamento do navegador.
      const inside = (outer: { top: number; bottom: number }) => rect.top >= outer.top - 1 && rect.bottom <= outer.bottom + 1;
      let clippedBy: string | null = inside({ top: 0, bottom: window.innerHeight }) ? null : 'a janela';
      for (let parent = el.parentElement; parent && clippedBy === null; parent = parent.parentElement) {
        const overflow = getComputedStyle(parent).overflowY;
        if ((overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden') && !inside(parent.getBoundingClientRect())) {
          clippedBy = `o contêiner ${parent.tagName.toLowerCase()} que rola`;
        }
      }
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return { box: `${Math.round(rect.top)}..${Math.round(rect.bottom)}`, clippedBy, covered: hit === null || !el.contains(hit) };
    });
    expect(seen.clippedBy, `${what} (${seen.box}) está inteiro à vista`).toBeNull();
    expect(seen.covered, `o meio de ${what} (${seen.box}) não está coberto`).toBe(false);
  }
}

// ---------------------------------------------------------------------------------------------
// Quem abre o jogo

/** O navegador de quem nunca jogou: o de sempre dos testes, sem a marca do tutorial pulado (`playwright.config.ts`). */
export function noviceState(): BrowserContextOptions['storageState'] {
  const state = test.info().project.use.storageState;
  if (typeof state !== 'object') throw new Error('o storageState do playwright.config.ts mudou de forma');
  return { ...state, origins: state.origins.map((one) => ({ ...one, localStorage: one.localStorage.filter(({ name }) => name !== 'coringa:tutorial') })) };
}

// ---------------------------------------------------------------------------------------------
// Lugares da tela

export const table = (page: Page): Locator => page.getByRole('main', { name: 'Mesa' });
export const band = (page: Page): Locator => page.getByRole('region', { name: 'Situação da rodada' });
/** O placar de luta no topo (sub-projeto 6 §3): os retratos, as vidas, a rodada e o relógio. */
export const placar = (page: Page): Locator => page.getByRole('region', { name: 'Placar' });
export const roundHeading = (page: Page): Locator => placar(page).getByRole('heading', { name: /^Rodada \d+$/ });
export const equipPanel = (page: Page): Locator => page.getByRole('region', { name: 'Equipar' });
export const actionBar = (page: Page): Locator => page.getByRole('region', { name: 'Ações' });
export const orderPanel = (page: Page): Locator => page.getByRole('region', { name: 'Escolha da ordem' });
/** Marca a vida inicial em Jogar online ou no treino. O convite vem com 300, e as partidas longas destes testes foram escolhidas com 500. */
export const chooseHp = (page: Page, hp: number): Promise<void> => page.getByRole('group', { name: 'Vida inicial' }).getByText(String(hp)).click();
/** O painel de fim da partida (o único `<dialog>` aberto nessa hora). */
export const endPanel = (page: Page): Locator => page.getByRole('dialog').filter({ hasText: 'Fim da partida' });
/** O botão do menu que está à vista (há um no cabeçalho do oponente, no celular, e outro no histórico, no PC). */
export const menuButton = (page: Page): Locator => page.getByRole('button', { name: 'Menu da partida' });

/**
 * Abre um diálogo pelo botão `trigger`. Um toque na mesa durante as batidas só as pula e não vira clique (spec §4.1: o gesto que
 * pulou não aciona o botão que estava embaixo), então o clique que cai numa batida é refeito até o diálogo abrir. O jogador de
 * verdade faz o mesmo.
 */
export async function openDialog(trigger: Locator, dialog: Locator): Promise<Locator> {
  await expect(async () => {
    // Com o diálogo já aberto (a abertura demorou mais que a espera de uma tentativa) o botão está inerte: não clica de novo.
    if (!(await dialog.isVisible())) await trigger.click({ timeout: 2_000 });
    await expect(dialog).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  return dialog;
}

/** Abre o menu da partida. */
export const openMenu = (page: Page): Promise<Locator> => openDialog(menuButton(page), page.getByRole('dialog', { name: 'Menu da partida' }));

/**
 * O botão principal da barra. O nome é o título e a prévia juntos ("Atacar 27 × 3 · dano 24", "Encerrar turno Sua fileira de Ataque
 * está vazia"): o axe exige que o texto visível seja trecho contínuo do nome. "Atacar primeiro" é da escolha da ordem, e não casa.
 */
export const ATTACK_BUTTON = /^Atacar(?! primeiro| em segundo)/;
export const END_TURN_BUTTON = /^Encerrar turno/;

/**
 * O placar cabe na tela (sub-projeto 6 §3): no máximo `maxHeight` de altura, as duas barras de vida (e o relógio, quando há prazo)
 * inteiras dentro da largura, e a página sem rolagem de lado.
 */
export async function expectHudFits(page: Page, maxHeight: number): Promise<void> {
  const width = page.viewportSize()!.width;
  const hud = await placar(page).boundingBox();
  expect(hud, 'o placar tem caixa').not.toBeNull();
  expect(hud!.height, 'a altura do placar').toBeLessThanOrEqual(maxHeight + 0.5);
  const parts = [...(await placar(page).getByRole('meter').all()), ...(await placar(page).getByRole('timer').all())];
  expect(parts.length, 'as duas barras (e o relógio, se houver)').toBeGreaterThanOrEqual(2);
  for (const part of parts) {
    const box = await part.boundingBox();
    const name = (await part.getAttribute('aria-label')) ?? '?';
    expect(box, `"${name}" tem caixa`).not.toBeNull();
    expect(box!.x, `"${name}" começa dentro da tela`).toBeGreaterThanOrEqual(-0.5);
    expect(box!.x + box!.width, `"${name}" acaba dentro da tela`).toBeLessThanOrEqual(width + 0.5);
  }
  await expectNoHorizontalScroll(page);
}

/** O número da rodada que o placar mostra. */
export async function roundNumber(page: Page): Promise<number> {
  const text = await roundHeading(page).innerText();
  return Number(/\d+/.exec(text)?.[0]);
}

/** Os ids das cartas da sua mão, na ordem: identifica a mão sem depender de quais cartas vieram no sorteio. */
export function handIds(page: Page): Promise<string[]> {
  return page.getByRole('list', { name: 'Sua mão' }).locator('[data-card-id]').evaluateAll((cards) => cards.map((card) => (card as HTMLElement).dataset.cardId ?? ''));
}

// ---------------------------------------------------------------------------------------------
// O replay (`/partidas/<id>`): o do treino e o da partida online têm a mesma tela

/** O contador "Passo n de N" do visualizador. */
export const replayCounter = (page: Page): Locator => page.getByText(/^Passo \d+ de \d+$/);
/** Um controle do visualizador, pelo nome ("Início", "Passo anterior", "Próximo passo", "Tocar", "Pausar"). */
export const replayControl = (page: Page, name: string): Locator => page.getByRole('button', { name, exact: true });

/** O que o contador diz agora: o passo e o total de passos do replay. */
export async function replaySteps(page: Page): Promise<{ step: number; total: number }> {
  const match = /^Passo (\d+) de (\d+)$/.exec((await replayCounter(page).innerText()).trim());
  expect(match, 'o contador "Passo n de N"').not.toBeNull();
  return { step: Number(match![1]), total: Number(match![2]) };
}

/** Uma partida de "partidas anteriores" para o replay: o `id` dela e as partidas da conta (`fixtureText`). */
export interface ReplayGame {
  id: string;
  fixture: string;
}

/** Abre o replay de `game` parado no passo `step` (a rodada `round` é o atalho até perto dele). */
export async function openAt(page: Page, round: number, step: number, game: ReplayGame): Promise<void> {
  await mockAccount(page, { signedIn: true, games: game.fixture });
  await page.goto(`/partidas/${game.id}`);
  await page.getByRole('combobox', { name: 'Rodada' }).selectOption(String(round));
  const next = replayControl(page, 'Próximo passo');
  for (let i = 0; i < 30; i++) {
    const text = (await replayCounter(page).textContent()) ?? '';
    if (Number(/^Passo (\d+)/.exec(text)?.[1]) >= step) break;
    await next.click();
  }
  await expect(replayCounter(page)).toHaveText(new RegExp(`^Passo ${step} de \\d+$`));
  await expect(page.locator('[data-palco]:not([data-ocupado])')).toHaveCount(1);
}

/** A partir daqui, a própria página anota, a cada quadro, se a tela inverteu: as consultas de fora poderiam cair entre duas trocas. */
export async function watchInversion(page: Page): Promise<() => Promise<boolean>> {
  await page.evaluate(() => {
    const flags = window as unknown as { inverteu: boolean };
    flags.inverteu = false;
    const look = () => {
      if (document.querySelector('[data-palco][data-invertido]')) flags.inverteu = true;
      requestAnimationFrame(look);
    };
    look();
  });
  return () => page.evaluate(() => (window as unknown as { inverteu: boolean }).inverteu);
}

// ---------------------------------------------------------------------------------------------
// Jogar pela interface

/**
 * Equipar pelos destinos oferecidos (o primeiro de cada carta, ou o primeiro que casa com `preferred`) e Confirmar. Quem não
 * recebeu numéricas não tem o que confirmar: o servidor envia o Equipar vazio por ele (no começo, com especiais na mão, só o Confirmar,
 * sem equipá-las). Devolve quantas cartas foram montadas.
 */
/** O cabeçalho do painel do Equipar com `left` numéricas por pôr (o `equipLeftText` da web). */
export const equipLeft = (left: number): string => (left === 1 ? 'Falta 1 carta' : `Faltam ${left} cartas`);

export async function equipByUi(page: Page, preferred?: RegExp): Promise<number> {
  const panel = equipPanel(page);
  const destinations = panel.getByRole('list', { name: 'Destinos' });
  const none = panel.getByText('Você não recebeu numéricas nesta rodada');
  const confirm = panel.getByRole('button', { name: 'Confirmar', exact: true });
  await expect(destinations.or(none).or(confirm)).toBeVisible();
  if (await none.isVisible()) return 0;
  // Sem numéricas, no começo e com especiais na mão (regras 19), o painel só tem o Confirmar: confirma sem equipá-las.
  if (!(await destinations.isVisible())) {
    await confirm.click();
    return 0;
  }

  const total = Number(/Faltam? (\d+) cartas?/.exec(await panel.innerText())?.[1]);
  expect(total, 'o painel do Equipar diz quantas cartas faltam montar').toBeGreaterThan(0);
  for (let placed = 0; placed < total; placed += 1) {
    await expect(panel.getByText(equipLeft(total - placed))).toBeVisible();
    await destinations.getByRole('button', preferred ? { name: preferred } : {}).first().click();
  }
  await panel.getByRole('button', { name: 'Confirmar', exact: true }).click();
  return total;
}

/**
 * A janela de reação, do lado de quem responde: ou o passe automático (só `PASS` legal e a mão vazia: a barra diz "passando"), ou ele passa
 * à mão (há resposta possível, ou há carta na mão). Devolve qual dos dois aconteceu.
 *
 * O aviso do passe automático nasce junto com o `state` e fica até a janela fechar, e o servidor só a fecha depois do piso de 2 s;
 * a espera pelo aviso (5 s) é bem maior que isso. Só sem o aviso, com o botão ainda lá, passa à mão.
 */
export async function answerReaction(page: Page): Promise<'auto' | 'manual'> {
  const bar = actionBar(page);
  const auto = bar.getByText('Sem resposta possível; passando');
  const pass = bar.getByRole('button', { name: 'Passar', exact: true });
  await expect(auto.or(pass)).toBeVisible();
  if (await auto.waitFor({ timeout: 5_000 }).then(() => true, () => false)) return 'auto';
  await pass.click({ timeout: 3_000 });
  return 'manual';
}

export interface PlayOptions {
  /** Tempo máximo até o predicado ficar verdadeiro (padrão 60 s). */
  timeoutMs?: number;
  /**
   * Na escolha da ordem: `click` escolhe a primeira oferta (padrão); `leave` deixa o painel para o teste, que escolhe quando quiser (desde
   * 2026-11-02 a ordem não sai sozinha).
   */
  order?: 'click' | 'leave';
}

/**
 * Uma jogada oferecida agora pela interface, a primeira de cada painel, ou `null` se não há nenhuma. O botão que some no meio da
 * conferência (o `state` seguinte chegou) conta como nenhum: o `isEnabled` de um elemento que já saiu esperaria o tempo de ação
 * inteiro e lançaria (a falha intermitente do E2E online na CI), então ele tem prazo curto e o erro vira "nenhuma". Erros de
 * clique também.
 */
export async function playOnce(page: Page, options: PlayOptions = {}): Promise<string | null> {
  const attempt = async (name: string, button: Locator): Promise<string | null> => {
    if (!(await button.isVisible())) return null;
    if (!(await button.isEnabled({ timeout: 1_000 }).catch(() => false))) return null;
    return button.click({ timeout: 2_000 }).then(() => name, () => null);
  };

  const equip = equipPanel(page);
  const destination = equip.getByRole('list', { name: 'Destinos' }).getByRole('button').first();
  const confirm = equip.getByRole('button', { name: 'Confirmar', exact: true });
  const order = orderPanel(page).getByRole('button').first();
  // As janelas da Ressurreição (ponto 16) e da Compra extra (regras 24): o `playOnce` passa, como passa a reação.
  const keep = page.getByRole('region', { name: 'Janela da Ressurreição' }).getByRole('button', { name: /^(Guardar|Dispensar)$/ });
  const dismiss = page.getByRole('region', { name: 'Compra extra' }).getByRole('button', { name: 'Dispensar', exact: true });
  const bar = actionBar(page);
  const pass = bar.getByRole('button', { name: 'Passar', exact: true });
  const attack = bar.getByRole('button', { name: ATTACK_BUTTON });
  const endTurn = bar.getByRole('button', { name: END_TURN_BUTTON });

  return (
    (await attempt('destino do Equipar', destination)) ??
    (await attempt('Confirmar o Equipar', confirm)) ??
    (options.order === 'leave' ? null : await attempt('ordem', order)) ??
    (await attempt('Guardar a Ressurreição', keep)) ??
    (await attempt('Dispensar a Compra extra', dismiss)) ??
    (await attempt('Passar', pass)) ??
    (await attempt('Atacar', attack)) ??
    (await attempt('Encerrar turno', endTurn))
  );
}

/**
 * Joga escolhendo a primeira jogada que a interface oferece até `predicate` ficar verdadeiro. Não conta cartas nem supõe o
 * sorteio: se ninguém tem o que fazer (a vez é do oponente), espera. Falha, com o resumo da faixa central, se estourar o prazo.
 */
export async function playUntil(page: Page, predicate: (page: Page) => Promise<boolean>, options: PlayOptions = {}): Promise<void> {
  const deadline = Date.now() + (options.timeoutMs ?? 60_000);
  let lastMove = 'nada ainda';
  while (!(await predicate(page))) {
    if (Date.now() > deadline) {
      const where = await band(page).innerText().catch(() => '(sem faixa central)');
      throw new Error(`playUntil: o predicado não ficou verdadeiro a tempo. Última jogada: ${lastMove}. Faixa central: ${where.replaceAll('\n', ' | ')}`);
    }
    const move = await playOnce(page, options);
    if (move === null) await page.waitForTimeout(100);
    else lastMove = move;
  }
}

// ---------------------------------------------------------------------------------------------
// Queda controlada da conexão

export interface SocketControl {
  /** Derruba a conexão aberta dos dois lados e recusa as seguintes (a página fica "sem rede") até `release()`. */
  drop(): Promise<void>;
  /** Volta a deixar as conexões novas passarem direto ao servidor. */
  release(): void;
}

/**
 * Põe a conexão da sala da página sob controle. O `context.setOffline(true)` do Chromium NÃO derruba um WebSocket já aberto
 * (conferido no Playwright 1.64: nenhum `close` e nenhum "Reconectando…" em 8 s), então a queda é feita pelo `routeWebSocket`:
 * `drop()` fecha a conexão (1011, que o cliente trata como queda e reconecta) e as tentativas seguintes são fechadas na hora
 * até `release()`. Precisa ser chamado antes de a página abrir a sala.
 */
export async function controlSocket(page: Page): Promise<SocketControl> {
  let blocked = false;
  let live: { toPage: WebSocketRoute; toServer: WebSocketRoute } | null = null;
  await page.routeWebSocket(/\/api\/rooms\/[A-Z0-9]+\/ws$/, (route) => {
    if (blocked) {
      void route.close({ code: 1011, reason: 'e2e: sem rede' });
      return;
    }
    live = { toPage: route, toServer: route.connectToServer() };
  });
  return {
    async drop() {
      blocked = true;
      const open = live;
      live = null;
      if (open === null) throw new Error('controlSocket: não há conexão aberta para derrubar');
      await open.toPage.close({ code: 1011, reason: 'e2e: queda' });
      await open.toServer.close();
    },
    release() {
      blocked = false;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// A conta

const ACCOUNTS_URL = 'https://ixzazahwpjkhyhbemieo.supabase.co';
const PHOTO_URL = 'https://lh3.googleusercontent.com/a/foto';

interface AccountOptions {
  /** A pessoa desiste na tela do Google. */
  cancel?: boolean;
  /** O serviço não responde. */
  down?: boolean;
  /** A página já abre com a conta aberta, sem passar pelo Google. */
  signedIn?: boolean;
  /** O apelido na conta (padrão: Duda). */
  nickname?: string;
  /** O e-mail da conta (padrão: maria@exemplo.test). */
  email?: string;
  /** As partidas da conta, da mais nova para a mais velha (ou o texto de `fixtureText`). */
  games?: string | Record<string, unknown>[];
  /** O que `/api/nickname` responde à reserva (padrão: o apelido pedido, reservado). */
  claim?: () => { status: number; json?: object };
  /** O que `my_progress` responde a cada pergunta (padrão: nada, e a tela fica sem o nível). */
  progress?: () => object | null;
  /** O que `record_training` responde a cada vitória no treino, com o `id` e o nível dela (padrão: o limite do dia já gasto). */
  training?: (win: { id: string; level: string }) => object;
  /** O que `my_wallet` responde (padrão: nada; sem guizos no `progress`, ninguém pergunta). */
  wallet?: () => object | null;
  /** O que `turn_card` responde, com o número pedido. */
  turn?: (card: number) => object | null;
  /** O que `my_achievements` responde (padrão: desligadas). */
  achievements?: () => unknown;
  /** O que `my_mail` responde (padrão: 0). */
  mail?: () => number;
  /** O que `game_friend` responde no fim da partida (padrão: nada, e não há botão). Só com `friends` ligado no `progress`. */
  gameFriend?: () => string;
  /** O que `my_letters` responde (padrão: nenhuma carta). */
  letters?: () => object;
  /** O que `take_gift` responde, com o id da carta. */
  take?: (letter: string) => object;
  /** A conta está bloqueada: o banco recusa tudo dela, menos as partidas, e o servidor do jogo não a deixa jogar. */
  blocked?: () => boolean;
  /** Quem responde às funções do banco no lugar de tudo o que está acima (`bankRpc`, o SQL de verdade). */
  rpc?: Rpc;
}

/** O status que a API do Supabase dá a cada código do Postgres, a quem está na conta. */
function statusOf(code: string): number {
  if (code === '42501') return 403;
  if (code === '42883') return 404;
  if (code === '23505') return 409;
  return code.startsWith('55') || (code.startsWith('P0') && code !== 'P0001') ? 500 : 400;
}

/** Tudo o que o banco responde passando por quem está na conta: bloqueada, ela não recebe nada daqui. */
const ACCOUNT_RPC =
  /\/rpc\/(my_|wear|buy|take_gift|turn_card|record_training|dismiss_losses|admin_|friend_|(new|find|ask|answer|remove|bar|invite)_friend|(accept|dismiss|undo)_invite|cancel_request|unbar|set_doors|game_friend|ask_rival)/;

/**
 * O Google e o Supabase de mentira, com o banco em memória: nenhum teste fala com o projeto real. A pessoa se chama Maria Souza no Google e
 * Duda no jogo. Devolve os caminhos pedidos ao serviço, na ordem.
 */
export async function mockAccount(page: Page, options: AccountOptions = {}): Promise<{ calls: string[] }> {
  const calls: string[] = [];
  const games = typeof options.games === 'string' ? (JSON.parse(options.games) as Record<string, unknown>[]) : (options.games ?? []);
  let rows = games.map((data) => ({ id: String(data.id), data }));
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    aud: 'authenticated',
    email: options.email ?? 'maria@exemplo.test',
    app_metadata: {},
    user_metadata: { full_name: 'Maria Souza', avatar_url: PHOTO_URL, apelido: options.nickname ?? 'Duda' } as Record<string, unknown>,
    created_at: '2026-12-23T00:00:00Z',
  };
  const session = () => {
    const expires_in = 3600;
    return { access_token: 'e30.e30.e2e', refresh_token: 'e2e', token_type: 'bearer', expires_in, expires_at: Math.floor(Date.now() / 1000) + expires_in, user };
  };
  if (options.signedIn) {
    // Uma vez por aba: sair da conta e recarregar não entra de novo.
    await page.addInitScript((text) => {
      if (sessionStorage.getItem('e2e:conta') !== null) return;
      sessionStorage.setItem('e2e:conta', '1');
      localStorage.setItem('coringa:conta', text);
    }, JSON.stringify(session()));
  }
  // A reserva é do servidor do jogo, que no E2E não tem banco.
  const refused = { status: 403, json: { error: 'ACCOUNT_BLOCKED', message: 'esta conta está bloqueada' } };
  await page.route(/\/api\/rooms(\/[^/]+\/join)?$/, (route) => (options.blocked?.() ? route.fulfill(refused) : route.fallback()));
  await page.route('**/api/nickname', (route) => {
    if (options.blocked?.()) return route.fulfill(refused);
    const { nickname } = route.request().postDataJSON() as { nickname: string };
    return route.fulfill(options.claim?.() ?? { json: { nickname } });
  });
  await page.route(`${PHOTO_URL}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#7da7c9"/></svg>' }),
  );
  await page.route(`${ACCOUNTS_URL}/**`, async (route) => {
    const url = new URL(route.request().url());
    calls.push(url.pathname);
    if (url.pathname === '/auth/v1/authorize') {
      const back = new URL(url.searchParams.get('redirect_to')!);
      if (options.cancel) back.searchParams.set('error', 'access_denied');
      else back.searchParams.set('code', 'e2e');
      await route.fulfill({ contentType: 'text/html', body: `<!doctype html><script>location.replace(${JSON.stringify(back.href)})</script>` });
    } else if (options.down) {
      await route.abort();
    } else if (options.blocked?.() && ACCOUNT_RPC.test(url.pathname)) {
      await route.fulfill({ status: 400, json: { code: 'BLOCK', message: 'esta conta está bloqueada' }, headers });
    } else if (url.pathname === '/auth/v1/token') {
      await route.fulfill({ json: session(), headers });
    } else if (url.pathname === '/auth/v1/user' && route.request().method() === 'PUT') {
      Object.assign(user.user_metadata, (route.request().postDataJSON() as { data: object }).data);
      await route.fulfill({ json: user, headers });
    } else if (options.rpc !== undefined && url.pathname.startsWith('/rest/v1/rpc/')) {
      const answer = await options.rpc(url.pathname.slice('/rest/v1/rpc/'.length), (route.request().postDataJSON() ?? {}) as Record<string, unknown>);
      if ('code' in answer) await route.fulfill({ status: statusOf(answer.code), json: { code: answer.code, message: 'recusado', details: null, hint: null }, headers });
      else await route.fulfill({ json: answer.out, headers });
    } else if (url.pathname === '/rest/v1/rpc/my_progress') {
      await route.fulfill({ json: options.progress?.() ?? null, headers });
    } else if (url.pathname === '/rest/v1/rpc/record_training') {
      await route.fulfill({ json: options.training?.(route.request().postDataJSON() as { id: string; level: string }) ?? { xp: 0 }, headers });
    } else if (url.pathname === '/rest/v1/rpc/my_wallet') {
      await route.fulfill({ json: options.wallet?.() ?? null, headers });
    } else if (url.pathname === '/rest/v1/rpc/turn_card') {
      await route.fulfill({ json: options.turn?.((route.request().postDataJSON() as { card: number }).card) ?? null, headers });
    } else if (url.pathname === '/rest/v1/rpc/my_achievements') {
      await route.fulfill({ json: options.achievements?.() ?? null, headers });
    } else if (url.pathname === '/rest/v1/rpc/my_mail') {
      await route.fulfill({ json: options.mail?.() ?? 0, headers });
    } else if (url.pathname === '/rest/v1/rpc/game_friend') {
      await route.fulfill({ json: options.gameFriend?.() ?? null, headers });
    } else if (url.pathname === '/rest/v1/rpc/my_letters') {
      await route.fulfill({ json: options.letters?.() ?? { letters: [], coins: null }, headers });
    } else if (url.pathname === '/rest/v1/rpc/take_gift') {
      await route.fulfill({ json: options.take?.((route.request().postDataJSON() as { letter: string }).letter) ?? null, headers });
    } else if (url.pathname.startsWith('/rest/v1/rpc/admin_')) {
      // Como o banco a quem não administra. O 204 do fim diria "sem resposta", e a tela ofereceria tentar de novo.
      await route.fulfill({ status: 403, json: { code: '42501', message: 'permission denied for function' }, headers });
    } else if (url.pathname === '/rest/v1/partidas') {
      const method = route.request().method();
      const id = url.searchParams.get('id')?.replace(/^eq\./, '');
      if (method === 'GET') {
        await route.fulfill({ json: rows, headers });
      } else if (method === 'POST') {
        const game = route.request().postDataJSON() as (typeof rows)[number];
        const fresh = rows.every((row) => row.id !== game.id);
        if (fresh) rows = [{ id: game.id, data: game.data }, ...rows].slice(0, 10);
        await route.fulfill({ status: 201, json: fresh ? [{ id: game.id }] : [], headers });
      } else {
        if (method === 'DELETE') rows = id === undefined ? [] : rows.filter((row) => row.id !== id);
        else if (method === 'PATCH') {
          const { data } = route.request().postDataJSON() as (typeof rows)[number];
          rows = rows.map((row) => (row.id === id && row.data.replay === undefined ? { ...row, data } : row));
        }
        await route.fulfill({ status: 204, headers });
      }
    } else {
      await route.fulfill({ status: 204, headers });
    }
  });
  return { calls };
}
