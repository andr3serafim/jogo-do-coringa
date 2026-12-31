// E2E do tutorial (spec 2026-12-23-cinco-melhorias §1): `/tutorial` é uma partida de treino de verdade contra o bot Fácil, na semente do
// tutorial, com uma frase curta por jogada e a carta certa acesa. Sem servidor e sem sala (a partida roda no navegador), e a semente fixa dá
// sempre o mesmo começo: você tem a iniciativa na rodada 3, um J e um A na mão, e o primeiro golpe tira 50.
//
// Aqui entram as conferências que o jsdom não faz: seguir só o que acende até o primeiro golpe, o axe com o contraste da tinta de verdade, o
// diálogo modal do fim (que deixa o resto inerte) com a dica do fim DENTRO dele, e a conta de que, no celular de 360 × 640, a frase fica inteira
// à vista sem esconder a mão, a barra nem as suas fileiras.
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  actionBar,
  ATTACK_BUTTON,
  axe,
  band,
  endPanel,
  equipPanel,
  expectNoHorizontalScroll,
  expectWhollyInView,
  failOnConsoleErrors,
  noviceState,
  openMenu,
  orderPanel,
  playUntil,
  roundHeading,
  roundNumber,
  table,
} from './helpers.ts';

const TUTORIAL_KEY = 'coringa:tutorial';

// eslint-disable-next-line no-empty-pattern -- o Playwright lê os nomes da desestruturação, e aqui não se usa nenhum
test.use({ storageState: async ({}, use) => use(noviceState()) });

const END_HINT = 'Você também vence com 4 K na Guarda. Gostou? Chame alguém para uma sala.';

/** O painel da dica: uma região "Dica" com a frase numa região viva (`polite`) e o "Pular o tutorial". */
const hintPanel = (page: Page): Locator => page.getByRole('region', { name: 'Dica' });
const hintText = (page: Page): Locator => hintPanel(page).locator('[aria-live="polite"]');
const gotIt = (page: Page): Locator => hintPanel(page).getByRole('button', { name: 'Entendi', exact: true });
const skip = (page: Page): Locator => hintPanel(page).getByRole('button', { name: 'Pular o tutorial', exact: true });
/** O que a dica acende: as cartas e o botão da jogada sugerida. */
const glowing = (page: Page): Locator => page.locator('[data-acesa]');
const row = (page: Page, kind: 'ataque' | 'defesa'): Locator => page.getByRole('group', { name: `Sua fileira de ${kind}` });
const hand = (page: Page): Locator => page.getByRole('list', { name: 'Sua mão' });
/** O lugar da mão: no 1º Equipar da partida ela está vazia, e é uma figura. */
const handPlace = (page: Page): Locator => hand(page).or(page.getByRole('img', { name: 'Sua mão está vazia' }));
const theirHp = (page: Page): Locator => page.locator('[data-lado="oponente"] [data-hp]');
const history = (page: Page): Locator => page.getByRole('complementary', { name: 'Histórico da partida' });

/** O que o tutorial guardou no navegador (`done`, `skipped` ou nada). */
const stored = (page: Page): Promise<string | null> => page.evaluate((key) => localStorage.getItem(key), TUTORIAL_KEY);

/** Espera a mesa parar (sem batida): um toque durante as batidas só as pula e não vira clique no botão que está embaixo (spec §4.1). */
const settle = (page: Page): Promise<void> => expect(page.locator('[data-palco]:not([data-ocupado])')).toHaveCount(1);

/** Abre o tutorial e espera a mesa, a faixa "Tutorial, sem relógio" e a primeira frase. */
async function openTutorial(page: Page): Promise<void> {
  await page.goto('/tutorial');
  await expect(table(page)).toBeVisible();
  await expect(roundHeading(page)).toHaveText('Rodada 1');
  await expect(band(page)).toContainText('Tutorial, sem relógio');
  await expect(hintText(page)).toHaveText(/^Ponha o \d+ no Ataque: toque na espada\.$/);
}

/** O Equipar seguindo a dica: a carta e o destino acesos, um toque por carta, até o Confirmar aceso. */
async function equipByGlow(page: Page, each: () => Promise<void> = async () => undefined): Promise<void> {
  const panel = equipPanel(page);
  await expect(hintText(page)).toHaveText(/^(Ponha|Agora|Confirme)/);
  for (let i = 0; i < 9; i += 1) {
    const text = await hintText(page).innerText();
    const button = panel.locator('button[data-acesa]');
    await expect(button).toHaveCount(1);
    if (text.startsWith('Confirme')) {
      await button.click();
      return;
    }
    const [, value, name] = /o (\d+) n[ao] (Ataque|Defesa)/.exec(text)!;
    await expect(panel.locator('li[data-acesa] [data-card-id]')).toHaveAccessibleName(new RegExp(`^${value} de `));
    await expect(button).toHaveAccessibleName(name === 'Ataque' ? 'Equipar ataque' : 'Equipar defesa');
    await each();
    await button.click();
    await expect(hintText(page)).not.toHaveText(text);
  }
  throw new Error('o Equipar guiado não chegou ao Confirmar');
}

/** A jogada acesa: a carta da mão e a opção dela na barra. As cartas da mão respiram: `force` pula só a espera pela caixa parada. */
async function playGlowingCard(page: Page): Promise<void> {
  await hand(page).locator('li[data-acesa] button').click({ force: true });
  await actionBar(page).locator('button[data-acesa]').click();
}

/** Os dois Equipares do começo e a escolha da ordem da rodada 3, que é sua. */
async function glowToOrder(page: Page, each?: () => Promise<void>): Promise<void> {
  await equipByGlow(page, each);
  await expect(roundHeading(page)).toHaveText('Rodada 2');
  await settle(page);
  await equipByGlow(page, each);
  await expect(roundHeading(page)).toHaveText('Rodada 3');
  await expect(hintText(page)).toHaveText(/^Ataque primeiro\./);
  await settle(page);
}

test('a tela inicial convida (o selo no Treinar, "Aprender jogando" em ouro) e leva ao tutorial', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await page.goto('/');
  // Enquanto o tutorial não foi feito nem pulado, a carta do Treinar leva o selo (decisoes.md 2026-11-18 (2) e (5)).
  const practice = page.getByRole('link', { name: 'Treinar' });
  await expect(practice.locator('[data-selo-tutorial]')).toHaveCount(1);
  expect(await stored(page)).toBeNull();
  await axe(page);
  await practice.click();
  await expect(page).toHaveURL(/\/treinar$/);
  const learn = page.getByRole('link', { name: 'Aprender jogando' });
  await expect(learn).toHaveAttribute('data-tom', 'gold');
  await axe(page);

  await learn.click();
  await expect(page).toHaveURL(/\/tutorial$/);
  await expect(table(page)).toBeVisible();
  await expect(hintPanel(page)).toBeVisible();
  guard.expectClean();
});

test('tutorial: seguir só o que acende leva do Equipar ao primeiro golpe; depois, "Pular o tutorial"', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await openTutorial(page);
  expect(await stored(page), 'nada guardado antes de acabar ou pular').toBeNull();

  // A frase fica logo acima da mão, fora da gaveta do histórico; ela pede uma jogada, então não tem "Entendi".
  await expect(history(page).getByRole('region', { name: 'Dica' })).toHaveCount(0);
  await expect(gotIt(page)).toHaveCount(0);
  await expect(skip(page)).toBeVisible();
  await expect(glowing(page)).toHaveCount(2);
  await axe(page);

  await glowToOrder(page);
  await expect(glowing(page)).toHaveCount(1);
  // A ordem não sai sozinha no tutorial (nem o "Atacar primeiro" aos 3 s do treino): depois de bem mais que isso, o painel segue
  // lá, sem barra e sem falar em prazo, e a frase também.
  await page.waitForTimeout(4_000);
  await expect(orderPanel(page)).not.toContainText('prazo');
  await expect(orderPanel(page).locator('[data-auto-barra]')).toHaveCount(0);
  await expect(hintText(page)).toHaveText(/^Ataque primeiro\./);
  await expect(orderPanel(page).locator('button[data-acesa]')).toHaveAccessibleName('Atacar primeiro');
  await orderPanel(page).locator('button[data-acesa]').click();

  // Sua vez: o J, com a conta. O toque na carta acesa traz a jogada à barra, também acesa, e o total fica o que a frase prometeu.
  await expect(hintText(page)).toHaveText(/^Jogue o J: seu Ataque dobra, de \d+ para \d+\.$/);
  const doubled = /para (\d+)/.exec(await hintText(page).innerText())![1]!;
  await settle(page);
  await axe(page);
  await playGlowingCard(page);
  await expect(row(page, 'ataque').locator('[data-total]')).toHaveText(doubled);

  // O Roubo: a carta dele acende na mesa, e tocar nela é o alvo.
  await expect(hintText(page)).toHaveText(/^Use o A para roubar o \d+ dele: ele perde \d+\.$/);
  const stolen = Number(/perde (\d+)/.exec(await hintText(page).innerText())![1]);
  await settle(page);
  await playGlowingCard(page);
  await page.locator('[data-campos] li[data-acesa] button').click({ force: true });
  await expect(theirHp(page)).toHaveText(String(500 - stolen));

  // O ataque tira a vida que a frase disse; depois, a frase que só conta algo traz o "Entendi".
  await expect(hintText(page)).toHaveText(/^Ataque: \d+ contra a Defesa \d+ tira \d+ de vida\.$/);
  const damage = Number(/tira (\d+)/.exec(await hintText(page).innerText())![1]);
  expect(damage, 'o primeiro golpe tira vida').toBeGreaterThan(0);
  await settle(page);
  await actionBar(page).locator('button[data-acesa]').click();
  await expect(theirHp(page)).toHaveText(String(500 - stolen - damage));
  await expect(hintText(page)).toHaveText(/^A primeira carta de cada fila foi ao cemitério/);
  await expect(glowing(page)).toHaveCount(0);
  await expect(gotIt(page)).toBeVisible();

  // "Pular o tutorial": o painel e o que acendia somem, o valor fica guardado, e a partida segue sem dica nenhuma.
  await skip(page).click();
  await expect(hintPanel(page)).toHaveCount(0);
  await expect(glowing(page)).toHaveCount(0);
  expect(await stored(page)).toBe('skipped');
  await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) >= 5);
  await expect(hintPanel(page)).toHaveCount(0);
  await expect(glowing(page)).toHaveCount(0);
  expect(await stored(page)).toBe('skipped');

  // Pulado, o selo sai do Treinar e "Aprender jogando" fica de papel (a pessoa já decidiu), e continua lá para quem quiser rever.
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Treinar' }).locator('[data-selo-tutorial]')).toHaveCount(0);
  await page.goto('/treinar');
  const learn = page.getByRole('link', { name: 'Aprender jogando' });
  await expect(learn).toBeVisible();
  await expect(learn).toHaveAttribute('data-tom', 'paper');
  guard.expectClean();
});

test('tutorial, o fim: a dica do fim mora DENTRO do painel de fim (diálogo modal), o leitor de tela a lê ao abrir e "Jogar com um amigo" volta ao início', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await openTutorial(page);

  // Desiste pelo menu (a dica do fim vale em qualquer fim de partida).
  const menu = await openMenu(page);
  await menu.getByRole('button', { name: 'Desistir', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Desistir da partida?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Confirmar', exact: true }).click();

  const end = endPanel(page);
  await expect(end).toBeVisible();
  const note = end.locator('[data-dica-nota]');
  await expect(note).toContainText(END_HINT);
  // O diálogo modal deixa o resto da mesa inerte: a dica do fim não está lá, e a de dentro não tem "Entendi" nem "Pular".
  await expect(end.getByRole('button', { name: 'Entendi' })).toHaveCount(0);
  await expect(end.getByRole('button', { name: 'Pular o tutorial' })).toHaveCount(0);
  // A nota entra na descrição do diálogo: o leitor de tela lê o motivo e a dica juntos quando ele abre.
  await expect(end).toHaveAccessibleDescription(/Você desistiu.*Você também vence com 4 K na Guarda/);
  // O tutorial já conta como feito: a dica do fim apareceu.
  expect(await stored(page)).toBe('done');
  await axe(page);

  // O link leva a Jogar online (sem recarregar a sala: é o treino local); no Início, o Treinar já está sem o selo.
  const friend = note.getByRole('link', { name: 'Jogar com um amigo' });
  await expect(friend).toHaveAttribute('href', '/jogar');
  await friend.click();
  await expect(page).toHaveURL(/\/jogar$/);
  await expect(page.getByRole('heading', { name: 'Jogar online' })).toBeVisible();
  await page.getByRole('link', { name: 'Início' }).click();
  await expect(page.getByRole('link', { name: 'Treinar' }).locator('[data-selo-tutorial]')).toHaveCount(0);
  guard.expectClean();
});

// O celular baixo (spec §3.2): a frase, a mão e a barra moram embaixo, fora dos campos que rolam, e tiram altura deles.
test.describe('celular baixo, 360 × 640', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

  test('do Equipar ao ataque, a frase fica inteira à vista, com a mão, a barra e as suas fileiras', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await openTutorial(page);
    await expect(skip(page)).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
    await axe(page);

    // Cada carta do Equipar: as duas fileiras suas à vista, para ver onde ela cai.
    const top = async () => (await handPlace(page).boundingBox())!.y;
    await glowToOrder(page, async () => {
      const before = await top();
      await expectWhollyInView(page, {
        'a frase': hintPanel(page),
        'os destinos do Equipar': equipPanel(page).getByRole('list', { name: 'Destinos' }),
        'a mão': handPlace(page),
        'a sua fileira de Ataque': row(page, 'ataque'),
        'a sua fileira de Defesa': row(page, 'defesa'),
      });
      expect(await top(), 'a mão não anda').toBe(before);
    });
    await orderPanel(page).locator('button[data-acesa]').click();

    // A vez de atacar: a frase do J, a sua fileira de Ataque (a que vai dobrar), a mão e a barra. Só os campos rolam; a página não.
    await expect(hintText(page)).toHaveText(/^Jogue o J/);
    await settle(page);
    await expectWhollyInView(page, {
      'a frase': hintPanel(page),
      'a mão': hand(page),
      'a barra de ações': actionBar(page),
      'o botão Atacar': actionBar(page).getByRole('button', { name: ATTACK_BUTTON }),
      'a sua fileira de Ataque': row(page, 'ataque'),
    });
    expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight), 'a página não rola').toBe(0);
    await expectNoHorizontalScroll(page);
    await axe(page);

    await skip(page).click();
    await expect(hintPanel(page)).toHaveCount(0);
    await expect(actionBar(page).getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
    guard.expectClean();
  });
});
