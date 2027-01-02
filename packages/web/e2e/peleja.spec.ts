// E2E da abertura com os decks (spec 2026-12-22-busca-casual §2.4), numa sala por link. Os outros testes não a veem (a marca do
// `playwright.config.ts`); aqui ela toca, e o sorteio da iniciativa (spec 2026-12-29-sorteio-iniciativa) vem depois dela, por cima da mesa.
// Três salas só: o limite é de 10 por minuto.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { axe, equipPanel, failOnConsoleErrors, table, type ConsoleGuard } from './helpers.ts';

/** O prazo do Equipar (`server/src/core/timing.ts`). */
const FULL_EQUIP_S = 40;

const contexts: BrowserContext[] = [];

interface Player {
  page: Page;
  console: ConsoleGuard;
  /** O endereço de cada pedido que terminou (o relógio falso esconde os da própria página). */
  finished: string[];
}

async function newPlayer(browser: Browser, prefs: { look: { deck: string; race: string }; reduceMotion?: boolean }): Promise<Player> {
  // Sem a marca do armazenamento: como para quem joga.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  contexts.push(context);
  const page = await context.newPage();
  await page.addInitScript((kept) => {
    localStorage.setItem('coringa:prefs', JSON.stringify(kept));
    // A pergunta da tela cheia é do `tela-cheia.spec.ts`.
    localStorage.setItem('coringa:tela-cheia', 'never');
    // Quando a cena entrou e saiu, no relógio da página.
    const marks = { in: 0, out: 0 };
    (window as unknown as { __peleja: typeof marks }).__peleja = marks;
    new MutationObserver(() => {
      const on = document.querySelector('[data-peleja]') !== null;
      if (on && marks.in === 0) marks.in = performance.now();
      if (!on && marks.in !== 0 && marks.out === 0) marks.out = performance.now();
    }).observe(document, { childList: true, subtree: true });
  }, prefs);
  const finished: string[] = [];
  page.on('requestfinished', (request) => void finished.push(request.url()));
  return { page, console: failOnConsoleErrors(page), finished };
}

test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

const scene = (page: Page) => page.locator('[data-peleja]');
const draw = (page: Page) => page.locator('[data-sorteio]');
const lobby = (page: Page) => page.getByRole('heading', { name: 'Sala de espera' });
const ready = (page: Page) => page.getByRole('button', { name: 'Estou pronto' });
const secondsLeft = async (page: Page) => Number.parseInt(await page.getByRole('timer').innerText(), 10);

/** Os dois na Sala de espera, o amigo já pronto, com a arte dos dois lados já pedida. */
async function openRoom(host: Player, hostName: string, guest: Player, guestName: string): Promise<void> {
  await host.page.goto('/jogar');
  await host.page.getByLabel('Seu apelido').fill(hostName);
  await host.page.getByRole('button', { name: 'Criar sala' }).click();
  await expect(lobby(host.page)).toBeVisible();
  await guest.page.goto(host.page.url());
  await guest.page.getByLabel('Seu apelido').fill(guestName);
  await guest.page.getByRole('button', { name: 'Aceitar o desafio' }).click();
  await expect(ready(guest.page)).toHaveAttribute('aria-pressed', 'true');
  await expect(host.page.getByText('Conectado', { exact: true })).toHaveCount(2);
  // O pedaço da cena e a arte chegaram: sem eles, a mesa abre direto ou o leque não aparece.
  for (const { finished } of [host, guest]) {
    let before = -1;
    await expect
      .poll(() => {
        const quiet = finished.length === before;
        before = finished.length;
        return quiet && finished.some((url) => /\/Opening-[^/]+\.js$/.test(url));
      }, { intervals: [400] })
      .toBe(true);
  }
}

/** O que se cobre ou sai da tela, com as cartas paradas no leque; vazio se tudo cabe. A folga é a das molduras inclinadas. */
function misfits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const overlap = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right, innerWidth) - Math.max(a.left, b.left, 0) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
    const cards = [...document.querySelectorAll('.peleja-frente')].map((card) => card.getBoundingClientRect());
    const others: [string, DOMRect][] = [['a faixa', box('.peleja-faixa')], ['o aviso', box('.peleja-pular')], ...cards.map((card, i): [string, DOMRect] => [`a carta ${i}`, card])];
    for (const side of ['opponent', 'me']) {
      const name = box(`.peleja-campo[data-lado='${side}'] .nome-carimbo`);
      // O deck, ou a linha do nível de quem está na conta, que já o traz.
      const deck = box(`.peleja-campo[data-lado='${side}'] :is(.peleja-deck, .peleja-nivel)`);
      if (overlap(name, deck)) found.push(`${side}: o apelido e o deck`);
      for (const [what, mine] of [['o apelido', name], ['o deck', deck]] as const) {
        if (mine.left < 0 || mine.top < 0 || mine.right > innerWidth || mine.bottom > innerHeight) found.push(`${side}: ${what} sai da tela`);
        for (const [other, theirs] of others) if (overlap(mine, theirs)) found.push(`${side}: ${what} e ${other}`);
      }
      const size = Number.parseFloat(getComputedStyle(document.querySelector(`.peleja-campo[data-lado='${side}'] .nome-carimbo`)!).fontSize);
      if (size < 16) found.push(`${side}: a letra do apelido tem ${size}px`);
    }
    cards.forEach((card, i) => {
      if (card.left < 0 || card.right > innerWidth || card.top < 0 || card.bottom > innerHeight) found.push(`a carta ${i} sai da tela`);
    });
    return found;
  });
}

test('a abertura cabe em toda tela; quem pula vai à mesa sem encurtar a do outro, e recarregar não a repete', async ({ browser }) => {
  const ana = await newPlayer(browser, { look: { deck: 'celestial', race: 'egipcio' } });
  const duda = await newPlayer(browser, { look: { deck: 'humano', race: 'real' }, reduceMotion: true });
  // O relógio da página da Ana, para segurar a cena enquanto a tela muda de tamanho.
  await ana.page.clock.install();
  await openRoom(ana, 'W'.repeat(20), duda, 'Lucas Santos');
  await ready(ana.page).click();

  // As duas cenas correm ao mesmo tempo: a da Ana é segurada enquanto a Duda olha a dela, ou acabaria antes.
  const held = (async () => {
    await expect(scene(ana.page)).toHaveAttribute('data-peleja', 'full');
    // As cartas já entraram, em tempo de verdade.
    await ana.page.waitForFunction(() => document.querySelector('.peleja-voo')?.getAnimations().length === 0);
    await ana.page.clock.pauseAt(await ana.page.evaluate(() => Date.now() + 100));
  })();
  const skipped = test.step('com "Reduzir animações", um quadro parado; uma tecla leva à mesa', async () => {
    await expect(scene(duda.page)).toHaveAttribute('data-peleja', 'still');
    // Numa leitura só: o quadro dura 2,6 s.
    const still = await duda.page.evaluate(() => ({
      moving: document.getAnimations().length,
      focus: document.activeElement?.textContent,
      chat: [...document.querySelectorAll('[data-chat-botao]')].filter((one) => one.getClientRects().length > 0).length,
    }));
    expect(still).toEqual({ moving: 0, focus: 'Toque para pular', chat: 0 });
    await duda.page.keyboard.press('Space');
    await expect(scene(duda.page)).toHaveCount(0);
    // O sorteio da iniciativa, também parado; outra tecla leva à mesa.
    await expect(draw(duda.page)).toHaveAttribute('data-sorteio', 'still');
    await duda.page.keyboard.press('Space');
    await expect(draw(duda.page)).toHaveCount(0);
    await expect(equipPanel(duda.page)).toBeVisible();
    await expect(duda.page.getByRole('button', { name: 'Chat', exact: true })).toBeVisible();
  });
  await Promise.all([held, skipped]);

  await test.step('do outro lado ela segue, e cabe em toda tela', async () => {
    await expect(scene(ana.page)).toHaveCount(1);
    await expect(ana.page.locator('.peleja-leque[data-sem-arte]')).toHaveCount(0);
    // O fim do CSS: as cartas no leque, a faixa aberta, nada de saída.
    await ana.page.evaluate(() => {
      for (const one of document.getAnimations()) one.cancel();
    });
    for (const [width, height] of [[360, 640], [375, 667], [390, 844], [844, 390], [667, 375], [1440, 900]] as const) {
      await ana.page.setViewportSize({ width, height });
      await expect.poll(() => misfits(ana.page), { message: `${width}×${height}` }).toEqual([]);
    }
    // O axe usa temporizadores: o relógio parado anda de 1 em 1 ms enquanto ele olha.
    let looking = true;
    const looked = axe(ana.page, { samePage: true }).finally(() => (looking = false));
    while (looking) await ana.page.clock.runFor(1);
    await looked;
    await expect(scene(ana.page)).toHaveCount(1);
  });

  await test.step('recarregar no meio abre a mesa direto', async () => {
    await ana.page.clock.resume();
    await ana.page.reload();
    await expect(table(ana.page)).toBeVisible();
    await expect(scene(ana.page)).toHaveCount(0);
    await expect(draw(ana.page)).toHaveCount(0);
  });
  ana.console.expectClean();
  duda.console.expectClean();
});

/** O servidor do E2E não tem banco: o que cada assento traria da conta entra no caminho, como ele o mandaria. */
async function dressSeats(page: Page, cards: Record<string, { level: number; frame: string; title: string }>): Promise<void> {
  await page.routeWebSocket(/\/api\/rooms\/[A-Z0-9]+\/ws$/, (route) => {
    route.connectToServer().onMessage((message) => {
      const data = JSON.parse(String(message)) as { seats?: { nickname: string }[] };
      data.seats = data.seats?.map((seat) => ({ ...seat, ...cards[seat.nickname] }));
      route.send(JSON.stringify(data));
    });
  });
}

test('com a conta dos dois, a abertura traz a moldura e o título de cada um, e cabe em toda tela', async ({ browser }) => {
  const [long, wide] = ['Maria Aparecida Lima', 'W'.repeat(20)] as const;
  const cards = {
    [long]: { level: 24, frame: 'moldura-casa', title: 'titulo-lenda-de-cordel' },
    [wide]: { level: 50, frame: 'moldura-eclipse', title: 'titulo-quem-ri-por-ultimo' },
  };
  const maria = await newPlayer(browser, { look: { deck: 'cordel', race: 'bufao' } });
  const other = await newPlayer(browser, { look: { deck: 'celestial', race: 'egipcio' } });
  await dressSeats(maria.page, cards);
  await maria.page.clock.install();
  await openRoom(maria, long, other, wide);
  await ready(maria.page).click();
  await expect(scene(maria.page)).toHaveAttribute('data-peleja', 'full');
  await maria.page.waitForFunction(() => document.querySelector('.peleja-voo')?.getAnimations().length === 0);
  await maria.page.clock.pauseAt(await maria.page.evaluate(() => Date.now() + 100));
  await maria.page.evaluate(() => {
    for (const one of document.getAnimations()) one.cancel();
  });
  await expect(maria.page.getByRole('button', { name: 'Toque para pular' })).toHaveAccessibleDescription(
    `${long}, Lenda de Cordel, Dama, nível 24, deck Cordel, contra ${wide}, Quem Ri por Último, Coringa, nível 50, deck Celestial. Hora do Duelo!`,
  );
  for (const [side, card] of [['me', cards[long]!], ['opponent', cards[wide]!]] as const) {
    await expect(maria.page.locator(`.peleja-campo[data-lado='${side}'] [data-moldura='${card.frame}']`)).toBeVisible();
  }
  for (const [width, height] of [[360, 640], [375, 667], [390, 844], [844, 390], [667, 375], [1366, 768]] as const) {
    await maria.page.setViewportSize({ width, height });
    await expect.poll(() => misfits(maria.page), { message: `${width}×${height}` }).toEqual([]);
  }
  maria.console.expectClean();
  other.console.expectClean();
});

test('a abertura e o sorteio da iniciativa tocam inteiros dos dois lados, com o mesmo resultado, sem comer o relógio do Equipar', async ({ browser }) => {
  const ana = await newPlayer(browser, { look: { deck: 'cordel', race: 'bufao' } });
  const duda = await newPlayer(browser, { look: { deck: 'bestiario', race: 'egipcio' } });
  await openRoom(ana, 'Ana', duda, 'Duda');
  await ready(ana.page).click();
  await expect(ana.page.getByRole('button', { name: 'Toque para pular' })).toHaveAccessibleDescription('Ana, deck Cordel, contra Duda, deck Bestial. Hora do Duelo!');
  const winners = await Promise.all(
    [ana, duda].map(async ({ page, console: guard }) => {
      await expect(draw(page)).toHaveAttribute('data-sorteio', 'full');
      const winner = await draw(page).getAttribute('data-vencedor');
      await expect(draw(page)).toHaveCount(0);
      await expect(equipPanel(page)).toBeVisible();
      // A espada cravou no retrato de quem a ponta escolheu.
      await expect(page.locator(`[data-espada][data-iniciativa='${winner}']`)).toBeVisible();
      // O prazo inteiro do Equipar da rodada 1, menos o que o teste demorou a olhar. Sem a folga das duas cenas, seriam 30 s ou menos.
      expect(await secondsLeft(page)).toBeGreaterThanOrEqual(FULL_EQUIP_S - 3);
      const { in: from, out: to } = await page.evaluate(() => (window as unknown as { __peleja: { in: number; out: number } }).__peleja);
      expect(to - from).toBeGreaterThan(4_300);
      expect(to - from).toBeLessThan(6_000);
      guard.expectClean();
      return winner;
    }),
  );
  // Quem é "você" de um lado é o oponente do outro.
  expect([...winners].sort()).toEqual(['oponente', 'voce']);
});
