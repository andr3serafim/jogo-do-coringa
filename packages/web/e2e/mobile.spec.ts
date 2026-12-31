// E2E de celular (spec §9.2 item 2, §3.2): a entrada e a mesa em 390 × 844 (o projeto `mobile`) e em 360 × 740, sem rolagem de
// lado e com alvos de toque de pelo menos 44 px nos botões. A mesa vem do treino com semente, que não precisa de servidor para
// montar fileiras cheias (7 cartas por fileira cabem em 360 px).
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  ATTACK_BUTTON,
  axe,
  equipByUi,
  equipPanel,
  actionBar,
  expectHudFits,
  expectNoHorizontalScroll,
  expectWhollyInView,
  failOnConsoleErrors,
  noviceState,
  openMenu,
  orderPanel,
  placar,
  playUntil,
  roundHeading,
  roundNumber,
  table,
} from './helpers.ts';

const TRAINING = '/treino?semente=e2e2631-1&nivel=medio';
/**
 * A semente da mesa do Equipar à fileira cheia (compra reduzida da regra 15): a rodada 3 é sua com o cemitério vazio (você escolhe a
 * ordem), e a ordem da rodada 5 também, já com a fileira de Ataque cheia (8 cartas). Achada simulando o treino como o E2E o joga (de novo
 * com as especiais no Equipar do começo, regras 19).
 */
const FULL_ROW_TRAINING = '/treino?semente=e2e-movel-13&nivel=medio';
const MIN_TARGET = 44;

/** Todo botão que `buttons` encontra tem pelo menos 44 × 44 px (`boundingBox`). Devolve quantos conferiu: zero seria uma conferência vazia. */
async function expectTouchTargets(buttons: Locator): Promise<number> {
  // O alvo se mede com a mesa parada: o voo da compra (sub-projeto 6 §8) encolhe a carta enquanto ela chega do monte. As animações sem fim
  // (a mão que respira, o brilho da quadra) não contam.
  await buttons.page().waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity),
  );
  const found = await buttons.all();
  expect(found.length, 'há botões para conferir').toBeGreaterThan(0);
  for (const button of found) {
    const box = await button.boundingBox();
    const name = (await button.getAttribute('aria-label')) ?? (await button.innerText()).replaceAll('\n', ' ');
    expect(box, `"${name}" tem caixa`).not.toBeNull();
    expect(box!.width, `largura de "${name}"`).toBeGreaterThanOrEqual(MIN_TARGET - 0.5);
    expect(box!.height, `altura de "${name}"`).toBeGreaterThanOrEqual(MIN_TARGET - 0.5);
  }
  return found.length;
}

/**
 * Troca o código sorteado da sala, no elemento, pelo mais largo que o sorteio pode dar (o W é a letra mais larga da fonte dos títulos) e
 * confere que ele cabe. Com o código sorteado, só alguns estouravam a largura (o `XMJSW7`, na CI), e o teste passava ou falhava por sorte.
 */
async function expectWidestCodeFits(code: Locator): Promise<void> {
  const overflow = await code.evaluate((el) => {
    const drawn = [...el.childNodes].find((node) => /^[A-Z0-9]{6}$/.test(node.nodeValue ?? ''));
    if (!drawn) throw new Error('o elemento não mostra o código da sala');
    drawn.nodeValue = 'WWWWWW';
    return el.scrollWidth - el.clientWidth;
  });
  expect(overflow, 'o código mais largo cabe na caixa dele').toBe(0);
  await expectNoHorizontalScroll(code.page());
}

/**
 * O alvo do botão do cemitério (spec §3.2). O botão em si é só o texto "Cemitério 3": ele é esticado sobre a caixa inteira por um
 * `::after` (`after:inset-0`), e é a caixa que tem de medir pelo menos 44 × 44 px. A guarda é geométrica: a caixa mede o mínimo, e o
 * clique no centro, no desenho da carta de cima e perto dos quatro cantos cai no botão (`elementFromPoint`).
 */
async function expectGraveyardTarget(page: Page): Promise<void> {
  const target = await page.getByRole('button', { name: /^Cemitério / }).evaluate((button) => {
    const box = button.parentElement!;
    const rect = box.getBoundingClientRect();
    const inside = (x: number, y: number) => document.elementFromPoint(x, y) === button;
    const card = box.firstElementChild!.getBoundingClientRect();
    const margin = 3; // fora da borda de 1,5 px da caixa
    return {
      name: button.getAttribute('aria-label'),
      width: rect.width,
      height: rect.height,
      buttonWidth: button.getBoundingClientRect().width,
      hits: {
        centro: inside(rect.left + rect.width / 2, rect.top + rect.height / 2),
        carta: inside(card.left + card.width / 2, card.top + card.height / 2),
        cantoSuperiorEsquerdo: inside(rect.left + margin, rect.top + margin),
        cantoSuperiorDireito: inside(rect.right - margin, rect.top + margin),
        cantoInferiorEsquerdo: inside(rect.left + margin, rect.bottom - margin),
        cantoInferiorDireito: inside(rect.right - margin, rect.bottom - margin),
      },
    };
  });
  expect(target.width, `largura da caixa de "${target.name}"`).toBeGreaterThanOrEqual(MIN_TARGET - 0.5);
  expect(target.height, `altura da caixa de "${target.name}"`).toBeGreaterThanOrEqual(MIN_TARGET - 0.5);
  expect(target.buttonWidth, 'o botão é só o texto, menor que a caixa: o alvo vem do ::after').toBeLessThan(target.width);
  expect(target.hits, `onde o clique cai em "${target.name}"`).toEqual({
    centro: true,
    carta: true,
    cantoSuperiorEsquerdo: true,
    cantoSuperiorDireito: true,
    cantoInferiorEsquerdo: true,
    cantoInferiorDireito: true,
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 360, height: 740 },
]) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: size });

    test('a entrada: início, lobby e entrada na sala não rolam de lado e têm alvos de toque grandes', async ({ page, browser }) => {
      const guard = failOnConsoleErrors(page);

      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Jogo do Coringa' })).toBeVisible();
      await page.getByRole('link', { name: 'Jogar online' }).click();
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page.getByRole('main').getByRole('button'));
      await axe(page);

      await page.getByLabel('Seu apelido').fill('Ana');
      await page.getByRole('button', { name: 'Criar sala' }).click();
      await expect(page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
      // O código (espaçado) é o candidato a estourar a largura.
      await expectNoHorizontalScroll(page);
      await expectWidestCodeFits(page.getByText(/^[A-Z0-9]{6}$/));
      await expectTouchTargets(page.getByRole('main').getByRole('button'));
      await axe(page);

      // Quem recebe o link, e nunca jogou, vê o objetivo e o botão de aceitar sem rolar.
      const guestContext = await browser.newContext({ storageState: noviceState() });
      try {
        const guest = await guestContext.newPage();
        const guestGuard = failOnConsoleErrors(guest);
        await guest.goto(page.url());
        await expect(guest.getByRole('heading', { name: 'Ana te desafiou' })).toBeVisible();
        await expectNoHorizontalScroll(guest);
        await expectTouchTargets(guest.getByRole('main').getByRole('button'));
        await axe(guest);
        await guest.setViewportSize({ width: 360, height: 640 });
        const accept = guest.getByRole('button', { name: 'Aceitar o desafio' });
        const box = (await accept.boundingBox())!;
        expect(box.y + box.height, 'o botão está à vista no celular pequeno').toBeLessThanOrEqual(640);

        // Os dois na sala: "Conectado" não passa por baixo da marca do pronto (a 360 px, passava).
        await guest.setViewportSize(size);
        await guest.getByLabel('Seu apelido').fill('Duda');
        await accept.click();
        await expect(page.getByRole('heading', { name: 'Duda aceitou!' })).toBeVisible();
        for (const each of [page, guest]) {
          const seats = each.getByRole('list', { name: 'Jogadores' }).getByRole('listitem');
          await expect(seats).toHaveCount(2);
          for (const seat of await seats.all()) {
            const presence = seat.getByText('Conectado', { exact: true });
            expect(await presence.evaluate((el) => el.scrollWidth - el.clientWidth), 'a presença cabe na coluna dela').toBeLessThanOrEqual(0);
          }
          await expectNoHorizontalScroll(each);
          await expectTouchTargets(each.getByRole('main').getByRole('button'));
          await axe(each);
        }
        guestGuard.expectClean();
      } finally {
        await guestContext.close();
      }
      guard.expectClean();
    });

    test('a mesa: do Equipar à fileira cheia, sem rolagem de lado e com alvos de toque grandes na barra', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await page.goto(FULL_ROW_TRAINING);
      await expect(table(page)).toBeVisible();
      await expect(roundHeading(page)).toHaveText('Rodada 1');
      await expect(equipPanel(page)).toBeVisible();

      // O botão do menu e o do histórico são os dois botões fixos do cabeçalho do campo.
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page.getByRole('button', { name: 'Menu da partida' }));
      await expectTouchTargets(page.getByRole('button', { name: /^Histórico/ }));
      // O Equipar: destinos, Desfazer e Recomeçar.
      await expectTouchTargets(equipPanel(page).getByRole('button'));
      await axe(page);
      await equipByUi(page);

      // Rodadas 2 e 3: o painel do Equipar e, depois, a barra de ataque.
      await expect(roundHeading(page)).toHaveText('Rodada 2');
      await expectTouchTargets(equipPanel(page).getByRole('button'));
      await equipByUi(page);
      await expect(roundHeading(page)).toHaveText('Rodada 3');
      await orderPanel(page).getByRole('button', { name: 'Atacar primeiro' }).click();
      await expect(actionBar(page).getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
      await expectTouchTargets(actionBar(page).getByRole('button'));
      await expectGraveyardTarget(page); // vazio: "Cemitério vazio"
      await expectNoHorizontalScroll(page);
      await axe(page);

      // Até a rodada 5: a fileira de Ataque já está cheia (8 cartas) e a escolha da ordem é sua.
      await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) >= 5, { order: 'leave' });
      const first = orderPanel(page).getByRole('button', { name: 'Atacar primeiro' });
      await expect(first).toBeVisible();
      await first.focus();
      await expect(page.getByRole('group', { name: 'Sua fileira de ataque' }).locator('[data-card-id]')).toHaveCount(8);
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(orderPanel(page).getByRole('button'));
      await expectGraveyardTarget(page); // com cartas: "Cemitério 1, a de cima é ..."
      await axe(page);

      // A fileira de Ataque cheia (8 cartas, o limite desde o sub-projeto 5): a mesa mais larga, e nada rola de lado.
      await first.click();
      const attackRow = page.getByRole('group', { name: 'Sua fileira de ataque' }).locator('[data-card-id]');
      await playUntil(page, async () => (await attackRow.count()) >= 8);
      await expect(attackRow).toHaveCount(8);
      await expectNoHorizontalScroll(page);
      await axe(page);

      // O menu abre por cima da mesa e também cabe.
      const menu = await openMenu(page);
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(menu.getByRole('button'));
      await axe(page);

      // O resumo das regras é o diálogo com mais texto: abre por cima do menu, cabe na largura e não rola de lado (spec §7).
      await menu.getByRole('button', { name: 'Resumo das regras' }).click();
      const rules = page.getByRole('dialog', { name: 'Resumo das regras' });
      await expect(rules).toBeVisible();
      await expectNoHorizontalScroll(page);
      const box = await rules.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, left: rect.left, right: rect.right, window: window.innerWidth };
      });
      expect(box.scrollWidth, 'o resumo das regras não rola de lado').toBeLessThanOrEqual(box.clientWidth);
      expect(box.left, 'o resumo das regras começa dentro da janela').toBeGreaterThanOrEqual(0);
      expect(box.right, 'o resumo das regras termina dentro da janela').toBeLessThanOrEqual(box.window);
      await expectTouchTargets(rules.getByRole('button'));
      await axe(page);
      guard.expectClean();
    });
  });
}

for (const width of [360, 390, 430]) {
  test(`o placar cabe a ${width} px com vidas de 3 dígitos, sem rolar de lado (sub-projeto 6 §3)`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto(TRAINING);
    await expect(table(page)).toBeVisible();
    await expect(placar(page).locator('[data-hp]')).toHaveText(['500', '500']);
    await expectHudFits(page, 64);
    guard.expectClean();
  });
}

test.describe('celular baixo, 360 × 640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('o Selvagem no Equipar do começo (regras 26): o toque abre os papéis J e Q, e ele entra no escolhido', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.goto(TRAINING);
    await expect(table(page)).toBeVisible();
    // A mão desta semente é só o Selvagem.
    const wild = page.getByRole('button', { name: /^Coringa Selvagem/ });
    const roles = equipPanel(page).getByRole('list', { name: 'Jogadas' }).getByRole('button');
    await wild.click({ force: true });
    await expect(roles).toHaveCount(2);
    await expectTouchTargets(equipPanel(page).getByRole('button'));
    await expectNoHorizontalScroll(page);
    // Sem o axe aqui: a letra dos botões J e Q é desenho (`aria-hidden`), e ele a lê como texto à vista fora do nome (label-content-name-mismatch).

    await roles.first().click();
    await expect(wild).toHaveCount(0);
    await expect(page.locator('[data-campo="p1"] [data-rascunho]')).toHaveCount(1);
    await axe(page);
    await equipByUi(page);
    await expect(roundHeading(page)).toHaveText('Rodada 2');
    await expect(page.locator('[data-campo="p1"] [aria-label^="Coringa Selvagem como J"]')).toHaveCount(1);
    await expectNoHorizontalScroll(page);
    guard.expectClean();
  });

  test('na sua vez de atacar, a sua fileira de Ataque, a Defesa do Bot (o alvo) e o botão principal ficam à vista', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.goto(TRAINING);
    await expect(table(page)).toBeVisible();
    await equipByUi(page);
    await expect(roundHeading(page)).toHaveText('Rodada 2');

    // O Equipar rola os campos até a carta posta. Antes de confirmar, eles voltam ao topo (como depois de recarregar a página):
    // é a chegada da vez de atacar que tem de trazer as fileiras.
    const panel = equipPanel(page);
    // A compra reduzida (regra 15): com o Selvagem na mão, a rodada 2 traz uma numérica só.
    await expect(panel.getByText('Falta 1 carta')).toBeVisible();
    for (const left of ['Falta 1 carta']) {
      await expect(panel.getByText(left)).toBeVisible();
      await panel.getByRole('list', { name: 'Destinos' }).getByRole('button').first().click();
    }
    await page.evaluate(() => {
      document.querySelector('section[aria-label="Seu campo"]')!.parentElement!.scrollTop = 0;
    });
    await panel.getByRole('button', { name: 'Confirmar', exact: true }).click();

    await expect(roundHeading(page)).toHaveText('Rodada 3');
    // O Bot ataca primeiro (regras 16): você passa a janela de reação, e a vez de atacar chega.
    await actionBar(page).getByRole('button', { name: 'Passar', exact: true }).click();
    const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
    await expect(attack).toBeEnabled();
    await expectWhollyInView(page, {
      'a sua fileira de Ataque': page.getByRole('group', { name: 'Sua fileira de ataque' }),
      'a fileira de Defesa do Bot': page.getByRole('group', { name: 'Fileira de defesa de Bot' }),
      'o botão Atacar': attack,
    });
    await expectNoHorizontalScroll(page);
    guard.expectClean();
  });
});

test('a gaveta do histórico fechada não deixa parada de Tab invisível, e aberta o teclado alcança a lista', async ({ page }) => {
  await page.goto(TRAINING);
  await expect(table(page)).toBeVisible();
  await expect(equipPanel(page)).toBeVisible();

  const stopHere = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const box = el.getBoundingClientRect();
      return {
        what: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? el.tagName,
        inHistory: el.closest('aside[aria-label="Histórico da partida"]') !== null,
        seen: box.width > 1 && box.height > 1 && getComputedStyle(el).visibility !== 'hidden',
      };
    });

  // Um giro inteiro do Tab (e mais um pouco): nenhuma parada dentro da gaveta fechada, e todas elas à vista.
  const stops: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    const stop = await stopHere(page);
    if (stop === null) continue;
    expect(stop.inHistory, `parada dentro da gaveta fechada: "${stop.what}"`).toBe(false);
    expect(stop.seen, `parada invisível: "${stop.what}"`).toBe(true);
    stops.push(stop.what);
  }
  expect(new Set(stops).size, 'o Tab passou por vários controles da mesa').toBeGreaterThan(3);

  // Aberta, a gaveta é o único lugar do Tab com "Fechar" e a lista rolável (focável por causa da rolagem).
  const toggle = page.getByRole('button', { name: /^Histórico/ });
  await toggle.click();
  const drawer = page.getByRole('complementary', { name: 'Histórico da partida' });
  await expect(drawer.getByRole('button', { name: 'Fechar o histórico' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('region', { name: 'Linhas do histórico' })).toBeFocused();
  await axe(page);

  // Esc fecha, o foco volta ao botão do cabeçalho, e a gaveta fechada segue sem paradas.
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const stop = await stopHere(page);
    expect(stop?.inHistory ?? false, `parada dentro da gaveta fechada: "${stop?.what}"`).toBe(false);
  }
});
