// E2E da busca de oponente (spec 2026-12-22-busca-casual): dois desconhecidos se acham, confirmam e jogam; quem cancela sai da fila; quem não
// responde perde a vez. A fila do servidor é uma só: um contexto esquecido aberto parearia com o teste seguinte.
//
// As medidas usam uma fila de mentira (`routeWebSocket`): não gastam o limite de conexões por minuto e escolhem o que a tela mostra.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { axe, endPanel, equipPanel, expectNoHorizontalScroll, failOnConsoleErrors, openMenu, settled, table, type ConsoleGuard } from './helpers.ts';

interface Player {
  page: Page;
  console: ConsoleGuard;
}

const contexts: BrowserContext[] = [];

async function newPlayer(browser: Browser): Promise<Player> {
  const context = await browser.newContext();
  contexts.push(context);
  const page = await context.newPage();
  return { page, console: failOnConsoleErrors(page) };
}

async function closeAll(): Promise<void> {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
}

test.afterEach(closeAll);

const waiting = (page: Page) => page.getByRole('heading', { level: 1, name: 'Procurando oponente…' });
const found = (page: Page) => page.getByRole('heading', { level: 1, name: 'Oponente encontrado!' });
const play = (page: Page) => page.getByRole('button', { name: 'Jogar', exact: true });

/** Pelo caminho de quem joga: Jogar online, o apelido e Buscar. */
async function search(page: Page, nickname: string): Promise<void> {
  await page.goto('/jogar');
  await page.getByLabel('Seu apelido').fill(nickname);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page).toHaveURL(/\/buscar$/);
}

/** A espera de verdade: o servidor respondeu, e o relógio anda. */
async function expectQueued(page: Page): Promise<void> {
  await expect(waiting(page)).toBeVisible();
  await expect(page.getByText('0:02', { exact: true })).toBeVisible();
}

test.describe('com a fila do servidor', () => {
  // A fila começa vazia: se a sonda achar alguém, o teste anterior deixou um contexto aberto.
  test.beforeEach(async ({ browser }) => {
    const probe = await newPlayer(browser);
    await search(probe.page, 'Sonda');
    await expectQueued(probe.page);
    await closeAll();
  });

  test('dois desconhecidos se acham, jogam sem lobby, e o fim leva a outra busca', async ({ browser }) => {
    const ana = await newPlayer(browser);
    const duda = await newPlayer(browser);

    await test.step('Ana busca e espera', async () => {
      await ana.page.goto('/jogar');
      await axe(ana.page);
      await search(ana.page, 'Ana');
      await expectQueued(ana.page);
      await axe(ana.page);
    });

    await test.step('Duda busca, e os dois se veem', async () => {
      await search(duda.page, 'Duda');
      for (const [player, other] of [
        [ana, 'Duda'],
        [duda, 'Ana'],
      ] as const) {
        await expect(found(player.page)).toBeVisible();
        await expect(player.page.getByRole('region', { name: 'Oponente' })).toContainText(other);
        await expect(play(player.page)).toBeFocused();
        await expect(player.page).toHaveTitle('Oponente encontrado!');
      }
      await axe(ana.page);
    });

    await test.step('os dois tocam em Jogar e caem no Equipar, sem lobby', async () => {
      await play(ana.page).click();
      await expect(ana.page.getByRole('status')).toHaveText('Esperando Duda…');
      await play(duda.page).click();
      for (const { page } of [ana, duda]) {
        await expect(table(page)).toBeVisible();
        await expect(equipPanel(page)).toBeVisible();
        await expect(page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
        await expect(page).not.toHaveTitle('Oponente encontrado!');
      }
    });

    await test.step('os dois conversam: o servidor barra link e ofensa, e dá para silenciar', async () => {
      const button = (page: Page) => page.getByRole('button', { name: /^Chat/ });
      const field = (page: Page) => page.getByRole('textbox', { name: 'Mensagem' });
      const balloon = (page: Page) => page.locator('[data-fala]');
      const say = async (page: Page, text: string) => {
        await field(page).fill(text);
        await field(page).press('Enter');
      };
      await button(ana.page).click();
      await say(ana.page, 'joga em www.exemplo.com');
      await expect(ana.page.getByRole('alert')).toHaveText('Aqui não passam links, e-mails nem telefones.');
      await expect(field(ana.page)).toHaveValue('joga em www.exemplo.com');
      await axe(ana.page);
      await say(ana.page, 'que b.o.s.t.a de carta');
      await expect(ana.page.getByRole('alert')).toHaveText('Essa mensagem não passa aqui. Escreva de outro jeito.');
      await say(ana.page, 'Boa sorte!');
      await expect(field(ana.page)).toHaveValue('');
      await expect(balloon(duda.page)).toContainText('Boa sorte!');
      await balloon(duda.page).getByRole('button').click();
      await duda.page.getByRole('button', { name: 'Silenciar Ana' }).click();
      await expect(duda.page.getByRole('log')).toHaveText('Você silenciou Ana.');
      await axe(duda.page);
      await say(ana.page, 'Oi?');
      await expect(ana.page.getByRole('log')).toContainText('Oi?');
      // A resposta da Duda volta depois do "Oi?" pela mesma conexão: quando ela aparece, o "Oi?" já chegou.
      await say(duda.page, 'Aqui');
      await expect(duda.page.getByRole('log').getByRole('listitem')).toHaveText('Você: Aqui');
      await expect(balloon(duda.page)).toHaveCount(0);
      for (const { page } of [ana, duda]) await button(page).click();
      await expect(button(duda.page)).toHaveAccessibleName('Chat');
    });

    await test.step('Ana desiste e busca outro; o Voltar vai à sala, e não à fila', async () => {
      const menu = await openMenu(ana.page);
      await expect(menu.getByRole('button', { name: 'Copiar link da sala' })).toHaveCount(0);
      await ana.page.getByRole('button', { name: 'Desistir', exact: true }).click();
      await ana.page.getByRole('button', { name: 'Confirmar', exact: true }).click();
      await expect(endPanel(duda.page)).toContainText('Você venceu');
      await endPanel(duda.page).getByRole('button', { name: 'Voltar ao início' }).click();
      await expect(duda.page).toHaveURL(/:\d+\/$/);
      await endPanel(ana.page).getByRole('button', { name: 'Buscar outro oponente' }).click();
      await expect(ana.page).toHaveURL(/\/buscar$/);
      await expectQueued(ana.page);
      await ana.page.goBack();
      await expect(ana.page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
      await ana.page.goBack();
      await expect(ana.page).toHaveURL(/\/jogar$/);
    });

    ana.console.expectClean();
    duda.console.expectClean();
  });

  test('quem cancela sai da fila, e o Voltar não o põe de volta', async ({ browser }) => {
    const ana = await newPlayer(browser);
    const duda = await newPlayer(browser);
    await search(ana.page, 'Ana');
    await expectQueued(ana.page);
    await ana.page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(ana.page).toHaveURL(/\/jogar$/);

    await search(duda.page, 'Duda');
    await expectQueued(duda.page);
    await ana.page.goBack();
    await expect(ana.page).not.toHaveURL(/\/buscar$/);
    await expect(duda.page.getByText('0:05', { exact: true })).toBeVisible();
    await expect(waiting(duda.page)).toBeVisible();
  });

  test('um não responde: quem confirmou continua na fila e lê o porquê', async ({ browser }) => {
    const ana = await newPlayer(browser);
    const duda = await newPlayer(browser);
    await search(ana.page, 'Ana');
    await expectQueued(ana.page);
    await search(duda.page, 'Duda');
    await play(ana.page).click();
    await expect(waiting(ana.page)).toBeVisible({ timeout: 25_000 });
    await expect(ana.page.getByRole('status')).toHaveText('O oponente não respondeu. Procurando outro…');
    await expect(duda.page.getByRole('heading', { level: 1, name: 'Você saiu da busca' })).toBeVisible();
    await axe(duda.page);
  });

});

const SIZES = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
];

for (const viewport of SIZES) {
  test(`cabe sem rolar em ${viewport.width}×${viewport.height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport });
    contexts.push(context);
    const page = await context.newPage();
    let send: (message: object) => void = () => undefined;
    await page.routeWebSocket(/\/api\/queue\/ws/, (route) => {
      send = (message) => route.send(JSON.stringify(message));
      route.onMessage((text) => {
        if (text === 'ping') route.send('pong');
        else wait(0);
      });
    });
    const wait = (elapsedMs: number) => {
      const now = Date.now();
      send({ t: 'waiting', since: now - elapsedMs, endsAt: now + 100_000, serverNow: now });
    };
    const fits = async (what: string) => {
      await expectNoHorizontalScroll(page);
      const extra = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
      expect(extra, `rolagem para baixo: ${what}`).toBeLessThanOrEqual(0);
    };

    await search(page, 'W'.repeat(20));
    await expect(waiting(page)).toBeVisible();
    // A dica mais longa também cabe: passa por todas.
    for (let i = 0; i < 25; i++) {
      await fits(`dica ${i + 1}`);
      await page.getByRole('button', { name: 'Próxima dica' }).click();
    }

    wait(31_000);
    await expect(page.getByRole('button', { name: 'Sair e treinar' })).toBeVisible();
    await fits('a demora');

    // O apelido mais largo, e o mais alto: duas linhas curtas, com a letra grande.
    for (const nickname of ['W'.repeat(20), 'Lucas Santos', 'Ana Beatriz S']) {
      const now = Date.now();
      const player = { nickname, place: { country: 'BR', region: 'Rio Grande do Norte', regionCode: 'RN' } };
      send({ t: 'found', match: nickname, me: player, opponent: player, deadlineAt: now + 15_000, serverNow: now });
      await expect(page.getByRole('region', { name: 'Você' })).toContainText(nickname.split(' ')[0]!.slice(0, 10));
      await settled(page);
      await fits(`o encontro de ${nickname}`);
      // Nada sai da tela nem fica embaixo do título, do medalhão ou do botão.
      const covered = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const over = ['.achou-titulo', '.achou-versus', '.achou-jogar'].map((name) => ({ name, at: box(document.querySelector(name)!) }));
        return [...document.querySelectorAll('.nome-carimbo, .achou-lugar')].flatMap((el) => {
          const at = box(el);
          const hits = over.filter((o) => at.left < o.at.right && at.right > o.at.left && at.top < o.at.bottom && at.bottom > o.at.top).map((o) => o.name);
          return at.left < 0 || at.right > innerWidth ? [...hits, 'fora da tela'] : hits;
        });
      });
      expect(covered, nickname).toEqual([]);
    }

    send({ t: 'ended', reason: 'TIMEOUT' });
    await expect(page.getByRole('heading', { level: 1, name: 'Ninguém apareceu desta vez' })).toBeVisible();
    await fits('o fim');
  });
}
