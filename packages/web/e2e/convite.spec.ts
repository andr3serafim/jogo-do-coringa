// O convite a um amigo, de ponta a ponta (spec 2026-12-28-convite-amigo §6): Ana chama, Duda abre o link sem nunca ter jogado, a mesa lhe mostra o
// que tocar até o primeiro golpe e, no fim, um toque já abre a sala do próximo. Só aqui duas pessoas jogam com dicas de um lado só.
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  axe,
  endPanel,
  equipPanel,
  expectNoHorizontalScroll,
  expectWhollyInView,
  failOnConsoleErrors,
  noviceState,
  openMenu,
  playOnce,
  playUntil,
  roundNumber,
  table,
} from './helpers.ts';

const hints = (page: Page): Locator => page.getByRole('region', { name: 'Dica' });
const hand = (page: Page): Locator => page.getByRole('list', { name: 'Sua mão' }).or(page.getByRole('img', { name: 'Sua mão está vazia' }));
const theirHp = (page: Page): Locator => page.locator('[data-lado="oponente"] [data-hp]');

/** Um toque no que a dica acende: o botão, ou a carta da mão que o traz, ou o alvo na mesa. `false` se nada está aceso agora. */
async function touchGlow(page: Page): Promise<boolean> {
  const tap = (one: Locator) => one.click({ force: true, timeout: 2_000 }).then(() => true, () => false);
  for (const button of [page.locator('button[data-acesa]:not([aria-disabled]):not(:disabled)'), page.locator('[data-campos] li[data-acesa] button[data-alvo], [data-campos] [data-alvo][data-acesa]')]) {
    if ((await button.count()) > 0) return tap(button.first());
  }
  const card = page.getByRole('list', { name: 'Sua mão' }).locator('li[data-acesa] button[aria-pressed="false"]');
  return (await card.count()) > 0 ? tap(card.first()) : false;
}

/** Nada pede jogada: a frase na tela, se há uma, só conta algo. */
const quiet = async (page: Page): Promise<boolean> => (await page.locator('[data-acesa]').count()) === 0;

for (const size of [
  { width: 360, height: 640 },
  { width: 1366, height: 768 },
]) {
  test(`de quem nunca jogou ao desafio seguinte, a ${size.width} × ${size.height}`, async ({ browser }) => {
    const [ana, duda] = await Promise.all([
      browser.newContext({ viewport: size }),
      browser.newContext({ viewport: size, storageState: noviceState() }),
    ]);
    try {
      const [host, guest] = await Promise.all([ana.newPage(), duda.newPage()]);
      const guards = [failOnConsoleErrors(host), failOnConsoleErrors(guest)];

      await test.step('Ana cria a sala, com 300 de vida já marcada', async () => {
        await host.goto('/jogar');
        const friend = host.getByRole('region', { name: 'Jogar com um amigo' });
        await expect(friend.getByRole('radio', { name: '300 · padrão' })).toBeChecked();
        await host.getByLabel('Seu apelido').fill('Ana');
        await friend.getByRole('button', { name: 'Criar sala' }).click();
        await expect(host.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
      });

      await test.step('Duda lê o que é e aceita, sem rolar', async () => {
        await guest.goto(host.url());
        await expect(guest.getByRole('heading', { name: 'Ana te desafiou' })).toBeVisible();
        await expect(guest.getByText('Primeira vez? A mesa mostra o que tocar.')).toBeVisible();
        await expect(guest.getByRole('button', { name: 'Aceitar o desafio' })).toBeInViewport({ ratio: 1 });
        await expectNoHorizontalScroll(guest);
        await axe(guest);
        await guest.getByLabel('Seu apelido').fill('Duda');
        await guest.getByRole('button', { name: 'Aceitar o desafio' }).click();
        await host.getByRole('button', { name: 'Estou pronto' }).click();
        for (const page of [host, guest]) await expect(table(page)).toBeVisible();
      });

      await test.step('só Duda vê as dicas, e a frase não esconde a mão nem os botões', async () => {
        await expect(hints(guest)).toContainText(/^Ponha o \d+ no Ataque: toque na espada\./);
        await expect(hints(host)).toHaveCount(0);
        await expectWhollyInView(guest, {
          'a frase': hints(guest),
          'a mão': hand(guest),
          'os destinos do Equipar': equipPanel(guest).getByRole('list', { name: 'Destinos' }),
          'o chat': guest.getByRole('button', { name: 'Chat' }),
        });
        await expectNoHorizontalScroll(guest);
        await axe(guest);
        // O relógio da primeira partida é maior: 90 s no Equipar.
        const left = Number(/\d+/.exec(await guest.getByRole('timer').innerText())![0]);
        expect(left).toBeGreaterThan(40);
      });

      await test.step('seguindo só o que acende, Duda chega ao primeiro golpe', async () => {
        const full = await theirHp(guest).innerText();
        const struck = async (): Promise<boolean> => (await theirHp(guest).innerText()) !== full;
        const deadline = Date.now() + 80_000;
        await Promise.all([
          playUntil(host, struck, { timeoutMs: 85_000 }),
          (async () => {
            while (!(await struck())) {
              if (Date.now() > deadline) throw new Error(`sem golpe a tempo; a dica: ${await hints(guest).innerText()}`);
              // Sem nada aceso (a vez é do outro, ou a dica já passou), Duda joga como qualquer um.
              if (!(await touchGlow(guest)) && (await quiet(guest))) await playOnce(guest);
              await guest.waitForTimeout(150);
            }
          })(),
        ]);
        expect(await roundNumber(guest)).toBeGreaterThanOrEqual(3);
      });

      await test.step('no fim, o painel é o de sempre, o tutorial conta como feito, e um toque abre a sala do próximo', async () => {
        await openMenu(host);
        await host.getByRole('button', { name: 'Desistir', exact: true }).click();
        await host.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
        const end = endPanel(guest);
        await expect(end).toBeVisible();
        await expect(end).not.toContainText('4 K na Guarda');
        expect(await guest.evaluate(() => localStorage.getItem('coringa:tutorial'))).toBe('done');
        await expectWhollyInView(guest, {
          revanche: end.getByRole('button', { name: 'Revanche' }),
          desafiar: end.getByRole('button', { name: 'Desafiar outro amigo' }),
          início: end.getByRole('button', { name: 'Voltar ao início' }),
        });
        await axe(guest);
        const before = guest.url();
        await end.getByRole('button', { name: 'Desafiar outro amigo' }).click();
        await expect(guest.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
        expect(guest.url()).not.toBe(before);
        await expect(guest.getByText('Duda (você)')).toBeVisible();
      });
      for (const guard of guards) guard.expectClean();
    } finally {
      await Promise.all([ana.close(), duda.close()]);
    }
  });
}
