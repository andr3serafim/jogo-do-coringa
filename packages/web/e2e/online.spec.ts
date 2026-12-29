// E2E online (spec §9.2, item 1): duas pessoas, cada uma no seu navegador, contra o `wrangler dev` servindo a web construída.
// Criar a sala, entrar pelo link, os dois prontos, duas rodadas de Equipar, a escolha da ordem, um ataque com reação, a queda
// e a volta de um lado, desistir, o painel de fim e a revanche. Cada tela passa pelo axe. Um segundo teste, curto, confere o
// replay da partida online (spec do polimento §4.2): "Rever a partida" nas duas telas, o visualizador e a lista com "Sala <código>".
//
// O servidor de teste sobe com `E2E_SEED=e2e2631` (playwright.config.ts), o que fixa só o sorteio da partida: a primeira distribuição
// é sempre a mesma (uma conferência abaixo avisa se não for). Os prazos, o piso de 2 s do passe automático e o relógio do
// runner continuam reais, então o resto do teste só reage ao que está na tela e não conta cartas.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import {
  actionBar,
  answerReaction,
  ATTACK_BUTTON,
  axe,
  controlSocket,
  endPanel,
  END_TURN_BUTTON,
  equipByUi,
  equipPanel,
  expectHudFits,
  failOnConsoleErrors,
  mockAccount,
  handIds,
  openMenu,
  orderPanel,
  placar,
  playUntil,
  replayControl,
  replayCounter,
  replaySteps,
  roundHeading,
  roundNumber,
  settled,
  table,
  type ConsoleGuard,
  type SocketControl,
} from './helpers.ts';

interface Player {
  name: string;
  page: Page;
  console: ConsoleGuard;
}

const contexts: BrowserContext[] = [];

/** Um navegador isolado por jogador (cookies, `localStorage` e o token do assento são de cada um). */
async function newPlayer(browser: Browser, name: string): Promise<Player> {
  const context = await browser.newContext();
  contexts.push(context);
  const page = await context.newPage();
  return { name, page, console: failOnConsoleErrors(page) };
}

// Os contextos criados à mão não são fechados pelo Playwright Test: sem isto as duas sessões (e os WebSockets) vazariam para os testes seguintes.
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

const reconnecting = (page: Page) => page.getByRole('status').filter({ hasText: 'Reconectando…' });
const history = (page: Page) => page.getByRole('complementary', { name: 'Histórico da partida' });
const readyButton = (page: Page) => page.getByRole('button', { name: 'Estou pronto' });

test.describe('casca estática', () => {
  test('/s/<CÓDIGO> e as outras rotas da SPA respondem 200 text/html, com a CSP', async ({ request }) => {
    for (const path of ['/', '/s/ABC234', '/treino', '/qualquer/coisa']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()['content-type'], path).toContain('text/html');
      expect(response.headers()['content-security-policy'], path).toContain("default-src 'self'");
    }
    // A API continua sendo do Worker, em JSON.
    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(health.headers()['content-type']).toContain('application/json');
    expect((await request.get('/api/nada')).status()).toBe(404);
  });

  // No meio de um deploy, a página nova pode pedir um arquivo a um ponto que ainda está na versão velha. A resposta não pode ser a página nem ficar
  // guardada: em 28/12/2026 ficou, por um ano, e o jogo abria em branco.
  test('arquivo que falta em /assets/ é 404 sem cache; o que existe sai com o cache de um ano', async ({ request }) => {
    const script = /\/assets\/index-[^"]+\.js/.exec(await (await request.get('/')).text())?.[0];
    expect(script, 'o script do index.html').toBeTruthy();
    // A navegação (o cabeçalho que o navegador manda ao abrir um endereço) e o pedido de script têm de dar no mesmo.
    const senders: Record<string, string>[] = [{}, { 'sec-fetch-mode': 'navigate' }];
    for (const headers of senders) {
      const found = await request.get(script!, { headers });
      expect(found.status()).toBe(200);
      expect(found.headers()['content-type']).toContain('javascript');
      expect(found.headers()['cache-control']).toContain('immutable');

      const missing = await request.get('/assets/index-nao-existe.js', { headers });
      expect(missing.status()).toBe(404);
      expect(missing.headers()['cache-control']).toBe('no-store');
      expect(missing.headers()['content-type']).not.toContain('text/html');

      const page = await request.get('/s/ABC234', { headers });
      expect(page.status()).toBe(200);
      expect(page.headers()['cache-control']).toContain('max-age=0');
      expect(page.headers()['content-security-policy']).toContain("default-src 'self'");
    }
  });

  // Quem lê a prévia é o aplicativo de mensagens, que só baixa o HTML e a imagem. Aqui passa pela camada de assets de verdade.
  test('o link da sala leva a prévia com quem convidou, sem ficar guardado; a imagem existe', async ({ request }) => {
    const title = async (path: string) => /property="og:title" content="([^"]*)"/.exec(await (await request.get(path)).text())?.[1];
    expect(await title('/')).toBe('Jogo do Coringa');
    expect(await title('/s/ABC234')).toBe('Jogo do Coringa');
    const { code } = (await (await request.post('/api/rooms', { data: { nickname: 'Ana' } })).json()) as { code: string };
    expect(await title(`/s/${code}`)).toBe('Ana te desafiou');
    const page = await request.get(`/s/${code}`);
    expect(page.headers()['cache-control']).toBe('private, no-store');
    expect(page.headers()['content-security-policy']).toContain("default-src 'self'");
    const image = await request.get('/convite.jpg');
    expect(image.headers()['content-type']).toBe('image/jpeg');
  });

  test('uma violação de CSP no console falha o teste: o guarda enxerga o estilo inline que a política barra', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jogo do Coringa' })).toBeVisible();
    guard.expectClean();

    await page.evaluate(() => {
      const style = document.createElement('style');
      style.textContent = 'body { outline: 1px solid red }';
      document.head.append(style);
    });
    await expect.poll(() => guard.errors.length).toBeGreaterThan(0);
    expect(guard.errors.join('\n')).toContain('Content Security Policy');
  });
});

test('duas pessoas jogam uma sala: do lobby ao fim, com queda e revanche', async ({ browser }) => {
  const ana = await newPlayer(browser, 'Ana');
  const duda = await newPlayer(browser, 'Duda');
  // A Duda vê o menu no tema verde (decisoes.md 2026-11-23 (7)): os axe da tela de entrar e da Sala de espera dela conferem o contraste
  // no verde, sem sala a mais (o limite é de 10 por minuto por IP). Só grava se não houver preferência, para não desfazer o que o teste muda.
  await duda.page.addInitScript(() => {
    if (localStorage.getItem('coringa:prefs') === null) localStorage.setItem('coringa:prefs', JSON.stringify({ autoPass: false, menuTheme: 'green' }));
  });
  await ana.page.addInitScript(() => {
    if (localStorage.getItem('coringa:prefs') === null) localStorage.setItem('coringa:prefs', JSON.stringify({ autoPass: false }));
  });
  const players = [ana, duda];
  const opponentOf = (player: Player): Player => (player === ana ? duda : ana);
  const socket: SocketControl = await controlSocket(duda.page);

  await test.step('Ana cria a sala', async () => {
    await ana.page.goto('/');
    await expect(ana.page.getByRole('heading', { name: 'Jogo do Coringa' })).toBeVisible();
    await axe(ana.page);
    // Pelo menu do Início (decisoes.md 2026-11-18 (2)): Jogar online leva aos formulários de criar e entrar.
    await ana.page.getByRole('link', { name: 'Jogar online' }).click();
    await expect(ana.page).toHaveURL(/\/jogar$/);
    await axe(ana.page);
    await ana.page.getByLabel('Seu apelido').fill(ana.name);
    await ana.page.getByRole('button', { name: 'Criar sala' }).click();
    await expect(ana.page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
    await expect(ana.page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
    await axe(ana.page);
  });

  await test.step('Duda abre o link e entra com apelido', async () => {
    // O link que o lobby mostra é o que se manda por mensagem.
    const link = await ana.page.getByText(/^https?:\/\/.+\/s\/[A-Z0-9]{6}$/).innerText();
    expect(link).toMatch(/\/s\/[A-Z0-9]{6}$/);
    await duda.page.goto(link);
    await expect(duda.page.getByRole('heading', { name: /^Entrar na sala [A-Z0-9]{6}$/ })).toBeVisible();
    // O axe de cada tela da Duda confere o contraste no verde (as linhas do Lobby herdavam o papel do tema).
    await expect(duda.page.locator('main.menu[data-tema="green"]')).toBeVisible();
    await axe(duda.page);
    await duda.page.getByLabel('Seu apelido').fill(duda.name);
    await duda.page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(duda.page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
    // Os dois assentos, conectados, nas duas telas.
    for (const player of players) {
      await expect(player.page.getByText('Conectado', { exact: true })).toHaveCount(2);
      await expect(player.page.getByText(ana.name).first()).toBeVisible();
      await expect(player.page.getByText(duda.name).first()).toBeVisible();
    }
    await axe(ana.page);
    await expect(duda.page.locator('main.menu[data-tema="green"]')).toBeVisible();
    await axe(duda.page);
  });

  await test.step('os dois marcam pronto e a partida começa na rodada 1', async () => {
    await readyButton(ana.page).click();
    await expect(readyButton(ana.page)).toHaveAttribute('aria-pressed', 'true');
    await expect(duda.page.getByText(`${ana.name}`).first()).toBeVisible();
    // Com o segundo pronto a partida começa, e o lobby some das duas telas.
    await readyButton(duda.page).click();
    for (const player of players) {
      await expect(table(player.page)).toBeVisible();
      await expect(roundHeading(player.page)).toHaveText('Rodada 1');
      await expect(equipPanel(player.page)).toBeVisible();
    }
  });

  await test.step('rodada 1 (Equipar): o placar com o relógio cabe num celular de 360 px (sub-projeto 6 §3)', async () => {
    const before = duda.page.viewportSize()!;
    await duda.page.setViewportSize({ width: 360, height: 740 });
    await expect(placar(duda.page).getByRole('timer')).toBeVisible();
    await expectHudFits(duda.page, 64);
    await duda.page.setViewportSize(before);
  });

  await test.step('rodada 1 (Equipar): os dois equipam pelos destinos oferecidos e confirmam', async () => {
    await axe(ana.page);
    const [anaPlaced, dudaPlaced] = await Promise.all([equipByUi(ana.page), equipByUi(duda.page)]);
    // A semente do servidor de teste vale: Ana recebe 3 numéricas e Duda 4 (sem isso o servidor não subiu com E2E_SEED=e2e2631).
    expect([anaPlaced, dudaPlaced], 'o Worker de teste sorteia com E2E_SEED=e2e2631').toEqual([3, 4]);
    for (const player of players) await expect(roundHeading(player.page)).toHaveText('Rodada 2');
  });

  await test.step('rodada 2 (Equipar de novo)', async () => {
    await Promise.all([equipByUi(ana.page), equipByUi(duda.page)]);
    for (const player of players) await expect(roundHeading(player.page)).toHaveText('Rodada 3');
  });

  // Rodada 3, a primeira de Ataque: quem tem a iniciativa escolhe a ordem à mão; ela não sai mais sozinha (decisoes.md 2026-11-02 (9)).
  await test.step('a escolha da ordem: quem tem a iniciativa escolhe "Atacar primeiro"', async () => {
    const first = (player: Player) => orderPanel(player.page).getByRole('button', { name: 'Atacar primeiro' });
    await expect.poll(async () => (await first(ana).count()) + (await first(duda).count())).toBe(1);
    const chooser = (await first(ana).count()) === 1 ? ana : duda;
    const waiting = opponentOf(chooser);
    // O outro só vê quem escolhe.
    await expect(orderPanel(waiting.page)).toContainText(`${chooser.name} está escolhendo a ordem`);
    await expect(orderPanel(chooser.page).locator('[data-auto-barra]')).toHaveCount(0);
    // Sem "Escolha quando quiser" (decisoes.md 2026-11-26 (7), ponto 6): o prazo é o relógio do placar.
    await expect(orderPanel(chooser.page)).not.toContainText('Escolha quando quiser');
    await first(chooser).click();
    await expect(first(chooser)).toBeHidden({ timeout: 15_000 });
    await expect(orderPanel(chooser.page)).toBeHidden();
    await expect(orderPanel(waiting.page)).toBeHidden();
    // Com o painel fora, a tela de quem esperava passa pelo axe (ele espera as batidas assentarem).
    await axe(waiting.page);
  });

  /** O botão principal da barra (Atacar ou Encerrar turno): só quem tem a vez de jogar o vê. */
  const mainButton = (player: Player) =>
    actionBar(player.page).getByRole('button', { name: ATTACK_BUTTON }).or(actionBar(player.page).getByRole('button', { name: END_TURN_BUTTON }));
  /** Espera um dos dois ter a vez e devolve quem. */
  const whoActs = async (): Promise<Player> => {
    await expect.poll(async () => (await mainButton(ana).count()) + (await mainButton(duda).count())).toBe(1);
    return (await mainButton(ana).count()) === 1 ? ana : duda;
  };

  await test.step('o primeiro ataque: quem responde tem o Reflect e passa à mão', async () => {
    const attacker = await whoActs();
    // A mão e a barra de quem ataca passam pelo axe antes do clique (na semente, a mão de Duda tem Armadilhas); a vez dele tem 30 s.
    await axe(attacker.page);
    await mainButton(attacker).click();
    // Na semente `e2e`, quem responde tem K + Q + Selvagem: o Reflect responde ao ataque (F2), então o passe é à mão.
    expect(await answerReaction(opponentOf(attacker).page), 'a semente deixa o Reflect na primeira reação').toBe('manual');
  });

  // A queda vem agora, na vez do outro: o relógio do turno (30 s) corre contra quem joga, e quem cai só espera. Se num runner lento ele
  // vencer e o servidor jogar por quem estava na vez, o resto do teste só reage ao que a tela oferecer (as conferências abaixo toleram isso).
  await test.step('B perde a conexão por 3 s e volta: a mesma partida, o aviso aparece e some', async () => {
    const acting = await whoActs();
    // A mão (Q, K, Selvagem) e a barra de quem joga agora, pelo axe, antes de a conexão cair.
    await axe(acting.page);
    const before = { round: await roundNumber(duda.page), hand: await handIds(duda.page) };
    await socket.drop();
    await expect(reconnecting(duda.page)).toBeVisible();
    await expect(ana.page.getByRole('status').filter({ hasText: `${duda.name} caiu` })).toBeVisible();
    await duda.page.waitForTimeout(3_000);
    socket.release();
    await expect(reconnecting(duda.page)).toHaveCount(0);
    await expect(ana.page.getByRole('status').filter({ hasText: `${duda.name} caiu` })).toHaveCount(0);
    // O histórico é gaveta também no PC (decisoes.md 2026-11-26 (8)): fechada, a nota está na lista (e na região viva), fora da vista.
    await expect(history(ana.page).getByText(`${duda.name} voltou`)).toBeAttached();

    // A mesma partida: a mesa, e o lobby não voltou; a rodada nunca volta atrás e, enquanto é a mesma, a mão de Duda é a de antes.
    await expect(table(duda.page)).toBeVisible();
    await expect(duda.page.getByRole('heading', { name: 'Sala de espera' })).toHaveCount(0);
    const round = await roundNumber(duda.page);
    expect(round, 'a rodada não volta atrás').toBeGreaterThanOrEqual(before.round);
    if (round === before.round) expect(await handIds(duda.page)).toEqual(before.hand);
  });

  await test.step('o segundo ataque: quem responde não tem resposta, mas tem carta na mão, e passa à mão', async () => {
    const attacker = await whoActs();
    await mainButton(attacker).click();
    // Agora quem responde só tem A, J e Q sem alvo (o atacante não tem J, Q nem K em campo, e falta o K do Reflect): só `PASS` é
    // legal. Com carta na mão o passe não é automático (autor, 2026-12-15): a janela fica aberta para a carta explicar, até o Passar.
    expect(await answerReaction(opponentOf(attacker).page), 'com carta na mão, a segunda reação espera o Passar').toBe('manual');
  });

  await test.step('o resto da rodada 3 e o começo da seguinte, pelo que a tela oferece', async () => {
    const nextRound = async (page: Page) => (await roundNumber(page).catch(() => 0)) >= 4;
    await Promise.all(players.map((player) => playUntil(player.page, nextRound)));
    await axe(ana.page);
  });

  await test.step('Ana desiste: os dois veem o painel de fim com a causa certa', async () => {
    await openMenu(ana.page);
    await ana.page.getByRole('button', { name: 'Desistir', exact: true }).click();
    await expect(ana.page.getByRole('dialog', { name: 'Desistir da partida?' })).toContainText('Você perde esta partida por W.O.');
    await ana.page.getByRole('button', { name: 'Confirmar', exact: true }).click();

    await expect(endPanel(ana.page)).toBeVisible();
    await expect(endPanel(duda.page)).toBeVisible();
    await expect(endPanel(ana.page)).toContainText('Duda venceu');
    await expect(endPanel(ana.page)).toContainText('Você desistiu');
    await expect(endPanel(ana.page)).toContainText('Ana 0 × 1 Duda');
    await expect(endPanel(duda.page)).toContainText('Você venceu');
    await expect(endPanel(duda.page)).toContainText('Ana desistiu');
    await expect(endPanel(duda.page)).toContainText('Duda 1 × 0 Ana');
    await axe(ana.page);
    await axe(duda.page);
  });

  await test.step('os dois pedem revanche e começa outra partida, na rodada 1', async () => {
    await endPanel(ana.page).getByRole('button', { name: 'Revanche' }).click();
    await expect(endPanel(ana.page)).toContainText(`esperando ${duda.name}`);
    await expect(endPanel(duda.page)).toContainText(`${ana.name} quer revanche`);
    await endPanel(duda.page).getByRole('button', { name: 'Revanche' }).click();

    for (const player of players) {
      await expect(endPanel(player.page)).toBeHidden();
      await expect(roundHeading(player.page)).toHaveText('Rodada 1');
      await expect(equipPanel(player.page)).toBeVisible();
    }
    await axe(ana.page);
    await axe(duda.page);
  });

  for (const player of players) player.console.expectClean();
});

/** Ana cria a sala e Duda entra pelo link. */
async function joinOnlineRoom(ana: Player, duda: Player): Promise<string> {
  await ana.page.goto('/jogar');
  await ana.page.getByLabel('Seu apelido').fill(ana.name);
  await ana.page.getByRole('button', { name: 'Criar sala' }).click();
  await expect(ana.page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
  await expect(ana.page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
  const code = /\/s\/([A-Z0-9]{6})$/.exec(ana.page.url())?.[1];
  if (code === undefined) throw new Error(`o código da sala não está na URL: ${ana.page.url()}`);

  await duda.page.goto(`/s/${code}`);
  await duda.page.getByLabel('Seu apelido').fill(duda.name);
  await duda.page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(duda.page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
  await expect(ana.page.getByText('Conectado', { exact: true })).toHaveCount(2);
  return code;
}

/** Os dois marcam pronto e a partida começa na rodada 1. */
async function startOnlineGame(ana: Player, duda: Player): Promise<string> {
  const code = await joinOnlineRoom(ana, duda);
  await readyButton(ana.page).click();
  await readyButton(duda.page).click();
  for (const player of [ana, duda]) await expect(roundHeading(player.page)).toHaveText('Rodada 1');
  return code;
}

const chatButton = (page: Page) => page.getByRole('button', { name: /^Chat/ });
const talk = (page: Page) => page.getByRole('region', { name: 'Chat' });
const chatLog = (page: Page) => talk(page).getByRole('log');
const chatField = (page: Page) => talk(page).getByRole('textbox', { name: 'Mensagem' });
const balloon = (page: Page) => page.locator('[data-fala] button');

async function sendChat(page: Page, text: string): Promise<void> {
  const field = chatField(page);
  await field.fill(text);
  await field.press('Enter');
  await expect(field).toHaveValue('');
}

/** A conversa aberta não cobre os totais, os botões do campo nem a sua mão, e cabe nela uma fala inteira e o campo de escrever. */
async function expectTalkFits(page: Page): Promise<void> {
  await settled(page);
  const { covered, log, field, width } = await talk(page).evaluate((section) => {
    const parts = [...section.children].map((one) => one.getBoundingClientRect());
    const own = (one: Element) => section.contains(one);
    const targets = [...document.querySelectorAll('[data-total], [data-retrato], [data-chat-botao], .area-ferr button, [aria-label="Sua mão"] button')];
    return {
      covered: targets
        .filter((one) => !own(one))
        .filter((one) => {
          const box = one.getBoundingClientRect();
          return parts.some((part) => box.width > 0 && box.left < part.right - 1 && box.right > part.left + 1 && box.top < part.bottom - 1 && box.bottom > part.top + 1);
        })
        .map((one) => one.getAttribute('aria-label') ?? one.textContent),
      log: section.querySelector('[role="log"]')!.clientHeight,
      field: section.querySelector('textarea')!.getBoundingClientRect().toJSON() as DOMRect,
      width: innerWidth,
    };
  });
  expect(covered, 'a conversa não cobre totais, botões nem a mão').toEqual([]);
  expect(log, 'cabe pelo menos uma fala inteira').toBeGreaterThanOrEqual(44);
  expect(field.height).toBeGreaterThanOrEqual(44);
  expect(field.left).toBeGreaterThanOrEqual(0);
  expect(field.right).toBeLessThanOrEqual(width);
}

test('chat do lobby à mesa: o balão, a conversa sem janela, e a reconexão sem histórico', async ({ browser }) => {
  const ana = await newPlayer(browser, 'Ana');
  const duda = await newPlayer(browser, 'Duda');
  await duda.page.setViewportSize({ width: 390, height: 844 });
  const socket = await controlSocket(duda.page);
  await joinOnlineRoom(ana, duda);
  const message = 'Boa partida! <b>Olá</b>';

  await test.step('no lobby, a mensagem sai do apelido de quem falou', async () => {
    await chatButton(ana.page).click();
    await expect(chatField(ana.page)).toBeFocused();
    await sendChat(ana.page, message);
    await expect(balloon(duda.page)).toContainText(message);
    await expect(chatButton(duda.page)).toHaveAccessibleName('Chat, 1 mensagem não lida');
    await axe(duda.page);
    await expect(balloon(duda.page)).toHaveCount(0);
    await expect(chatButton(duda.page)).toHaveAccessibleName('Chat, 1 mensagem não lida');
    await chatButton(duda.page).click();
    await expect(chatLog(duda.page).getByRole('listitem')).toHaveText(`Ana: ${message}`);
    await axe(duda.page);
    await chatField(ana.page).press('Escape');
    await expect(talk(ana.page)).toHaveCount(0);
    await expect(chatButton(ana.page)).toBeFocused();
  });

  await test.step('a partida começa com o chat fechado e a conversa guardada', async () => {
    await readyButton(ana.page).click();
    await readyButton(duda.page).click();
    for (const { page } of [ana, duda]) {
      await expect(roundHeading(page)).toHaveText('Rodada 1');
      await expect(talk(page)).toHaveCount(0);
    }
    // A tela do autor (2026-12-24): o botão do chat no campo do oponente apertava a linha dele em duas, e os campos rolavam 16 px.
    const before = ana.page.viewportSize()!;
    await ana.page.setViewportSize({ width: 1536, height: 730 });
    await settled(ana.page);
    expect(await ana.page.locator('[data-campos]').evaluate((el) => el.scrollHeight - el.clientHeight), 'os campos não rolam').toBe(0);
    await ana.page.setViewportSize(before);
    await chatButton(duda.page).click();
    await expect(chatLog(duda.page)).toContainText(message);
    await expectTalkFits(duda.page);
    await axe(duda.page);
  });

  await test.step('na mesa, o balão sai do retrato, inteiro na tela, e o toque nele abre a conversa', async () => {
    // Uma frase comprida: o balão fica mais tempo, e as medidas cabem nele também numa máquina lenta.
    const long = 'Vai encarar? Eu guardei a minha melhor carta para agora, e ela combina com tudo o que você acabou de pôr na mesa.';
    await sendChat(duda.page, long);
    await expect(balloon(ana.page)).toContainText(long);
    await settled(ana.page);
    const portrait = (await ana.page.locator('[data-retrato="oponente"]').boundingBox())!;
    const box = (await balloon(ana.page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(portrait.y + portrait.height);
    expect(box.x).toBeLessThan(portrait.x);
    expect(box.x + box.width).toBeLessThanOrEqual(ana.page.viewportSize()!.width);
    // Sem axe aqui: ele leva mais que os 5 s do balão (o do lobby já o confere).
    await balloon(ana.page).click();
    await expect(balloon(ana.page)).toHaveCount(0);
    await expect(chatField(ana.page)).toBeFocused();
    await expectTalkFits(ana.page);
    await axe(ana.page);
  });

  await test.step('a frase que passa da largura do campo quebra a linha, e o campo cresce com ela', async () => {
    const field = chatField(ana.page);
    const height = async () => (await field.boundingBox())!.height;
    const one = await height();
    await field.fill('Esta frase não cabe numa linha só do campo de escrever');
    expect(await height()).toBeGreaterThan(one);
    expect(await field.evaluate((el) => el.scrollHeight - el.clientHeight), 'tudo à vista').toBe(0);
    await expectTalkFits(ana.page);
    await field.fill('');
    expect(await height()).toBe(one);
  });

  await test.step('clicar fora fecha a conversa, e o clique já joga', async () => {
    await Promise.all([equipByUi(ana.page), equipByUi(duda.page)]);
    for (const { page } of [ana, duda]) {
      await expect(roundHeading(page)).toHaveText('Rodada 2');
      await expect(talk(page)).toHaveCount(0);
      await chatButton(page).click();
    }
  });

  await test.step('a queda esvazia a conversa e diz o porquê; a volta a reabre para escrever', async () => {
    await socket.drop();
    await expect(chatLog(duda.page)).not.toContainText(message);
    await expect(talk(duda.page).getByRole('status')).toHaveText('Sem conexão com o chat.');
    socket.release();
    await expect(talk(duda.page).getByRole('status')).toHaveCount(0);
    await expect(talk(ana.page).getByRole('status')).toHaveCount(0);
    await sendChat(ana.page, 'Bem-vinda de volta!');
    await expect(chatLog(duda.page).getByRole('listitem')).toHaveText('Ana: Bem-vinda de volta!');
  });

  await test.step('cabe no PC estreito e no celular pequeno, e cede o lugar ao Histórico', async () => {
    await ana.page.setViewportSize({ width: 1024, height: 768 });
    await duda.page.setViewportSize({ width: 360, height: 640 });
    for (const { page } of [ana, duda]) await expectTalkFits(page);
    await duda.page.getByRole('button', { name: /^Histórico/ }).click();
    await expect(talk(duda.page)).toHaveCount(0);
  });
  for (const { console } of [ana, duda]) console.expectClean();
});

test('partida online terminada: as duas telas oferecem "Rever a partida", o replay anda e a lista mostra a sala com "Rever"', async ({ browser }) => {
  const ana = await newPlayer(browser, 'Ana');
  const duda = await newPlayer(browser, 'Duda');
  const players = [ana, duda];
  for (const player of players) await mockAccount(player.page, { signedIn: true, nickname: player.name });
  const logins: Promise<string | null>[] = [];
  for (const { page } of players) {
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname.startsWith('/api/rooms')) logins.push(request.headerValue('authorization'));
    });
  }
  const code = await startOnlineGame(ana, duda);
  // O login de mentira vai, e não vale para o servidor: a partida corre igual, com os dois como convidados.
  expect(await Promise.all(logins)).toEqual(['Bearer e30.e30.e2e', 'Bearer e30.e30.e2e']);

  // Um Equipar de cada um antes de desistir: o replay tem passos para andar (desistindo logo na largada ele poderia ter zero).
  await Promise.all([equipByUi(ana.page), equipByUi(duda.page)]);
  for (const player of players) await expect(roundHeading(player.page)).toHaveText('Rodada 2');

  await openMenu(ana.page);
  await ana.page.getByRole('button', { name: 'Desistir', exact: true }).click();
  await ana.page.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();

  // O servidor manda o `room` em FINISHED e, logo depois, o `replay`: o botão aparece nas duas telas quando a web o anexa à linha.
  for (const player of players) {
    await expect(endPanel(player.page)).toBeVisible();
    await expect(endPanel(player.page).getByRole('button', { name: 'Rever a partida' })).toBeVisible();
  }
  await axe(ana.page);
  await axe(duda.page);

  // A mensagem que chega com o resultado na tela sai por cima dele, e o toque nela abre a conversa.
  const viewport = duda.page.viewportSize()!;
  await duda.page.setViewportSize({ width: 360, height: 640 });
  // Os quatro botões do fim cabem no celular pequeno: a saída não fica escondida embaixo.
  await expect(endPanel(duda.page).getByRole('button', { name: 'Voltar ao início' })).toBeInViewport({ ratio: 1 });
  await endPanel(ana.page).getByRole('button', { name: 'Ver a mesa' }).click();
  await chatButton(ana.page).click();
  await sendChat(ana.page, 'Boa partida!');
  await balloon(duda.page).click();
  await expect(endPanel(duda.page)).toHaveCount(0);
  await expect(chatLog(duda.page)).toContainText('Boa partida!');
  await expect(chatField(duda.page)).toBeFocused();
  await expectTalkFits(duda.page);
  await duda.page.getByRole('region', { name: 'Resultado da partida' }).getByRole('button', { name: 'Mostrar o resultado' }).click();
  await duda.page.setViewportSize(viewport);

  // Duda (a vencedora) abre o replay: a mesa só de vista, no começo, com passos para andar.
  await endPanel(duda.page).getByRole('button', { name: 'Rever a partida' }).click();
  await expect(duda.page).toHaveURL(/\/partidas\/[0-9a-z-]+$/);
  const replayUrl = duda.page.url();
  await expect(table(duda.page)).toBeVisible();
  await expect(duda.page.getByRole('region', { name: 'Situação da rodada' })).toContainText('Revendo a partida');
  await expect(duda.page.getByRole('region', { name: 'Ações' })).toHaveCount(0);
  const { step, total } = await replaySteps(duda.page);
  expect(step, 'o replay abre no começo').toBe(0);
  expect(total, 'a partida tem passos para ver').toBeGreaterThan(0);
  await expect(replayControl(duda.page, 'Passo anterior')).toHaveAttribute('aria-disabled', 'true');
  await expect(replayControl(duda.page, 'Próximo passo')).not.toHaveAttribute('aria-disabled', 'true');
  await axe(duda.page);

  await replayControl(duda.page, 'Próximo passo').click();
  await expect(replayCounter(duda.page)).toHaveText(`Passo 1 de ${total}`);
  await expect(replayControl(duda.page, 'Passo anterior')).not.toHaveAttribute('aria-disabled', 'true');
  await replayControl(duda.page, 'Passo anterior').click();
  await expect(replayCounter(duda.page)).toHaveText(`Passo 0 de ${total}`);

  // A lista: a partida da sala, com o resultado do assento dele, contra quem, "Sala <código>" e o botão "Rever".
  await duda.page.getByRole('link', { name: 'Voltar à lista' }).click();
  await expect(duda.page).toHaveURL(/\/partidas$/);
  await expect(duda.page.getByRole('heading', { name: 'Partidas anteriores' })).toBeFocused();
  const games = duda.page.getByRole('list').getByRole('listitem');
  await expect(games).toHaveCount(1);
  await expect(games.first()).toContainText('Vitória');
  await expect(games.first()).toContainText(`contra ${ana.name}`);
  await expect(games.first()).toContainText(`Sala ${code}`);
  await expect(games.first().getByRole('button', { name: 'Rever', exact: true })).toBeVisible();
  await axe(duda.page);

  // "Rever" abre a mesma partida, de novo no começo.
  await games.first().getByRole('button', { name: 'Rever', exact: true }).click();
  await expect(duda.page).toHaveURL(replayUrl);
  await expect(replayCounter(duda.page)).toHaveText(`Passo 0 de ${total}`);

  for (const player of players) player.console.expectClean();
});
