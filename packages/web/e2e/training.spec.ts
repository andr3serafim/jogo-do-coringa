// E2E do treino (spec §2.6, §9.2 item 3) e da mesa em situações que o sorteio online não deixa fixar: sem servidor e com semente,
// a partida contra o bot é sempre a mesma. Aqui entram também as conferências de navegador real que o jsdom não faz: algarismos
// tabulares, foco preso nos diálogos, o menu a ~960 px e a mesa num PC de pouca altura.
import { expect, test, type Page } from '@playwright/test';
import {
  actionBar,
  ATTACK_BUTTON,
  axe,
  band,
  equipByUi,
  equipPanel,
  expectWhollyInView,
  failOnConsoleErrors,
  menuButton,
  openDialog,
  openMenu,
  orderPanel,
  placar,
  playUntil,
  roundHeading,
  roundNumber,
  table,
} from './helpers.ts';

/** Treino com semente fixa e nível Médio: a distribuição, as jogadas do bot e os danos são sempre os mesmos (o `?nivel=` pula a escolha). */
const TRAINING = '/treino?semente=e2e2631-1&nivel=medio';
/**
 * A semente do teste do axe por estado (regras de 2026-10-31): com as numéricas da rodada 1 na Defesa, a rodada 3 é sua (você
 * escolhe "Atacar primeiro"), a mão tem J, Q e K (o Reflect na reação ao ataque do Bot) e a Defesa perde carta no ataque dele; a ordem
 * da rodada 5 também é sua. Achada simulando o treino como o E2E o joga (de novo com as especiais no Equipar do começo, regras 19).
 */
const AXE_TRAINING = '/treino?semente=e2e-axe-2618&nivel=medio';

const history = (page: Page) => page.getByRole('complementary', { name: 'Histórico da partida' });
const levelGroup = (page: Page) => page.getByRole('group', { name: 'Nível do bot' });
const lives = async (page: Page) => (await page.locator('[data-hp]').allInnerTexts()).map(Number);

test('treino: três rodadas determinísticas pela interface, sem relógio', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await page.goto(TRAINING);
  await expect(table(page)).toBeVisible();
  await expect(roundHeading(page)).toHaveText('Rodada 1');
  await expect(band(page)).toContainText('Treino · Médio, sem relógio');
  await expect(page.getByRole('timer')).toHaveCount(0);
  // No placar, você à esquerda e o Bot à direita (sub-projeto 6 §3).
  expect(await lives(page), 'a sua vida e a do Bot').toEqual([500, 500]);

  // Rodada 1 e 2 (Equipar): quantas numéricas vêm é da semente. Na 2, com o Selvagem na mão, a compra reduzida (regra 15) dá 3 cartas,
  // e só uma é numérica.
  await expect(equipPanel(page)).toContainText('Faltam 3 cartas');
  await axe(page);
  expect(await equipByUi(page)).toBe(3);
  await expect(roundHeading(page)).toHaveText('Rodada 2');
  await expect(equipPanel(page)).toContainText('Falta 1 carta');
  expect(await equipByUi(page)).toBe(1);
  await expect(roundHeading(page)).toHaveText('Rodada 3');
  await expect(history(page)).toContainText('Bot confirmou o Equipar');

  // Rodada 3 (Ataque): o Bot tem a iniciativa e ataca primeiro (regras 16: a outra opção é Defender, e ele tem dano). Na vez dele o
  // Bot rouba duas numéricas suas com os A (o dano e a cura do Roubo, E3), põe o 9♦ na Defesa e o 8♦ no Ataque, e ataca com o J do
  // Equipar do começo, onde também pôs uma Q (regras 25: até uma de cada tipo).
  await expect(history(page)).toContainText('Bot escolheu atacar primeiro');
  await expect(history(page)).toContainText('Bot roubou 9♦ da fileira de Ataque de você com A♠');
  // Você passa a janela de reação, o golpe dele resolve, e você ataca depois.
  await actionBar(page).getByRole('button', { name: 'Passar', exact: true }).click();
  await expect(history(page)).toContainText('Ataque de Bot: 50 contra 0 → 50 de dano');
  // A sua Defesa estava vazia: o 10♥ do Bot fica no Ataque (regra 8, decisoes.md 2026-11-30 (1)).
  await expect(history(page)).toContainText('Defesa vazia: 10♥ de Bot fica no Ataque');
  await expect(actionBar(page).getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
  // O cadeado (decisoes.md 2026-11-30 (3)): o 10♥ ficou no turno do Bot e segue até o fim do turno seguinte, o seu.
  const locks = page.locator('[data-cadeado-fica]');
  await expect(locks).toHaveCount(1);
  await expect(locks.first()).toHaveAccessibleName('Defesa vazia: a carta fica.');
  await expect(page.locator('[data-fileira="p2:ATK"] [data-cadeado-fica="EMPTY_DEFENSE"]')).toHaveCount(1);
  await axe(page);
  await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) >= 4);
  // O seu 7♠ e 7♣ (14) contra o 9♦ que o Bot roubou, dobrado pela Q dele (18): não passa nada.
  await expect(history(page)).toContainText('Ataque de você: 14 contra 18 → 0 de dano');
  await expect(history(page)).toContainText('Bot causou mais dano (50 × 0) e segue com a iniciativa');
  await expect.poll(() => lives(page)).toEqual([433, 500]);
  // O cadeado do 10♥ saiu com o fim do seu turno.
  await expect(page.locator('[data-fileira="p2:ATK"] [data-cadeado-fica]')).toHaveCount(0);

  guard.expectClean();
});

test('treino sem nível: a escolha vem antes da mesa; escolher "Fácil" abre a mesa com a faixa do nível, e o próximo treino já vem com o Fácil focado', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await page.goto('/treino?semente=e2e2631-1');
  await expect(levelGroup(page)).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  // Do mais fácil ao mais difícil, cada um com a sua linha; sem nível guardado, o Médio (o padrão) vem focado.
  await expect(levelGroup(page).getByRole('button')).toHaveText([/^Fácil\s*Erra bastante: bom para aprender$/, /^Médio\s*Pensa só na jogada da vez$/, /^Difícil\s*Pensa nas próximas rodadas$/]);
  await expect(page.getByRole('button', { name: 'Médio' })).toBeFocused();
  await axe(page);

  await page.getByRole('button', { name: 'Fácil' }).click();
  await expect(table(page)).toBeVisible();
  await expect(levelGroup(page)).toHaveCount(0);
  await expect(band(page)).toContainText('Treino · Fácil, sem relógio');
  const menu = await openMenu(page);
  await expect(menu.getByText('Treino · Fácil')).toBeVisible();

  // Outra visita: o último nível escolhido (guardado em `coringa:nivel`) vem focado.
  await page.goto('/treino?semente=e2e2631-1');
  await expect(page.getByRole('button', { name: 'Fácil' })).toBeFocused();
  guard.expectClean();
});

test('axe em cada estado da mesa: mão, janela de reação com o Reflect, cemitério (com o chip e o diálogo) e a mão com J, Q e K', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await page.goto(AXE_TRAINING);
  await expect(table(page)).toBeVisible();
  // As numéricas da rodada 1 vão para a Defesa: o ataque do Bot na rodada 3 gasta uma delas, que vai ao cemitério por mão dele, e é
  // isso que marca as cartas no cemitério (o que sai do seu campo por ataque seu, o Ataque Absoluto incluído, não fica marcado).
  await equipByUi(page, /defesa/i);
  await expect(roundHeading(page)).toHaveText('Rodada 2');
  await equipByUi(page);
  await expect(roundHeading(page)).toHaveText('Rodada 3');
  const hand = page.getByRole('list', { name: 'Sua mão' });

  // Rodada 3, sua vez: você escolhe "Atacar primeiro" (a ordem não sai mais sozinha, decisoes.md 2026-11-02 (9)), e então a mão (J, Q e K)
  // em botões e o botão principal, de duas linhas. O Reflect só responde a um ataque (F2): na sua vez ele não aparece.
  await orderPanel(page).getByRole('button', { name: 'Atacar primeiro' }).click();
  const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
  await expect(attack).toBeEnabled();
  await expect(actionBar(page).getByRole('button', { name: /^Lançar Reflect / })).toHaveCount(0);
  await expect(hand.getByRole('button', { name: /^Q, Bônus de defesa, de / })).toBeVisible();
  await expect(hand.getByRole('button', { name: /^K, Guarda, de / })).toBeVisible();
  await axe(page);
  await attack.click();

  // Antes, o K que o Bot põe na Guarda abre uma janela sem resposta. Com carta na mão ela não passa sozinha (autor, 2026-12-15): é o
  // Passar.
  const pass = actionBar(page).getByRole('button', { name: 'Passar', exact: true });
  await expect(page.locator('[data-gatilho]')).toContainText(/Bot pôs 1 K na Guarda/);
  await pass.click();

  // A janela de reação: o Bot declara o ataque dele (sem relógio) e a barra oferece "Lançar Reflect" (K + J +
  // Q da mão) e "Passar".
  await expect(page.locator('[data-gatilho]')).toContainText(/Bot declarou ataque/);
  await expect(pass).toBeEnabled();
  await expect(actionBar(page).getByRole('button', { name: /^Lançar Reflect / })).toBeVisible();
  await axe(page);
  await pass.click();

  // Rodada 4: o cemitério já tem cartas (as que saíram das fileiras), sem o selo "novo" (retirado em 2026-12-16). Depois, o diálogo.
  await expect(roundHeading(page)).toHaveText('Rodada 4');
  const graveyard = page.getByRole('button', { name: /^Cemitério \d+, a de cima é / });
  await expect(graveyard).toHaveText(/^Cemitério \d+$/);
  await axe(page);
  const dialog = await openDialog(graveyard, page.getByRole('dialog', { name: 'Cemitério' }));
  await axe(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Cemitério \d+, a de cima é / })).toBeVisible();

  // Rodada 5: a escolha da ordem é sua (o painel espera o jogador, e a tela fica parada para o axe), e depois a mão
  // tem J, Q e K, de novo em botões.
  await equipByUi(page);
  await expect(roundHeading(page)).toHaveText('Rodada 5');
  const first = orderPanel(page).getByRole('button', { name: 'Atacar primeiro' });
  await expect(first).toBeVisible();
  await first.focus();
  await axe(page);
  await first.click();
  await expect(attack).toBeEnabled();
  await expect(hand.getByRole('button', { name: /^J, Bônus de ataque, de / })).toBeVisible();
  await expect(hand.getByRole('button', { name: /^Q, Bônus de defesa, de / }).first()).toBeVisible();
  await expect(hand.getByRole('button', { name: /^K, Guarda, de / })).toBeVisible();
  await axe(page);
  guard.expectClean();
});

test('algarismos tabulares: a largura de "111" é a de "888" na vida e nos totais das fileiras (tnum da fonte)', async ({ page }) => {
  await page.goto(TRAINING);
  await expect(table(page)).toBeVisible();
  // Mede com a fonte de texto já carregada, e confere que é mesmo a Archivo (uma fonte de reserva daria um "passa" sem sentido).
  const measured = await page.evaluate(async () => {
    await document.fonts.ready;
    const archivo = [...document.fonts].filter((face) => face.family.includes('Archivo') && face.status === 'loaded').length;
    const widthOf = (selector: string, text: string): { family: string; width: number } => {
      const sample = document.querySelector(selector);
      if (!sample?.parentElement) throw new Error(`sem ${selector} na mesa`);
      const probe = sample.cloneNode() as HTMLElement;
      probe.removeAttribute('data-hp');
      probe.removeAttribute('data-total');
      probe.textContent = text;
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      sample.parentElement.append(probe);
      const rect = probe.getBoundingClientRect();
      const family = getComputedStyle(probe).fontFamily;
      probe.remove();
      return { family, width: rect.width };
    };
    return {
      archivo,
      life: [widthOf('[data-hp]', '111'), widthOf('[data-hp]', '888')],
      total: [widthOf('[data-total]', '111'), widthOf('[data-total]', '888')],
    };
  });
  expect(measured.archivo, 'a Archivo carregou').toBeGreaterThan(0);
  for (const pair of [measured.life, measured.total]) {
    expect(pair[0]!.family).toContain('Archivo');
    expect(pair[0]!.width).toBeGreaterThan(0);
    expect(pair[0]!.width).toBeCloseTo(pair[1]!.width, 1);
  }
});

test.describe('diálogos', () => {
  test('o foco fica preso no menu e no resumo das regras: Tab e Shift+Tab nunca chegam à mesa', async ({ page }) => {
    await page.goto(TRAINING);
    await expect(table(page)).toBeVisible();

    /**
     * Aperta a tecla `presses` vezes e confere que o foco nunca para num elemento FORA do diálogo de cima (a mesa, por exemplo). O
     * Chromium deixa o Tab passar do último controle de um diálogo modal para a interface do navegador (`document.activeElement` vira o
     * corpo da página) e o traz de volta ao primeiro: isso vale uma vez seguida, nunca duas. Devolve os controles distintos que o
     * foco visitou DENTRO do diálogo: um diálogo com o foco parado num só botão não prova nada, então quem chama confere que foram vários.
     */
    const stayInside = async (key: 'Tab' | 'Shift+Tab', presses: number): Promise<Set<string>> => {
      const visited = new Set<string>();
      let onBody = 0;
      for (let i = 0; i < presses; i += 1) {
        await page.keyboard.press(key);
        const where = await page.evaluate(() => {
          // O diálogo de cima é o último aberto (o resumo das regras é irmão do menu, aberto depois dele).
          const open = [...document.querySelectorAll('dialog[open]')].at(-1);
          const active = document.activeElement;
          if (!active || active === document.body) return { body: true, inside: false, what: 'o corpo da página' };
          const what = `${active.tagName.toLowerCase()} "${active.getAttribute('aria-label') ?? active.textContent?.trim().slice(0, 30) ?? ''}"`;
          return { body: false, inside: open?.contains(active) === true, what };
        });
        onBody = where.body ? onBody + 1 : 0;
        expect(onBody, `${key} #${i + 1}: o foco ficou fora da página por mais de um Tab`).toBeLessThanOrEqual(1);
        if (!where.body) {
          expect(where.inside, `${key} #${i + 1}: o foco foi para ${where.what}, fora do diálogo`).toBe(true);
          visited.add(where.what);
        }
      }
      return visited;
    };

    const menu = await openMenu(page);
    expect((await stayInside('Tab', 12)).size, 'o Tab percorre os controles do menu').toBeGreaterThanOrEqual(2);
    expect((await stayInside('Shift+Tab', 12)).size, 'o Shift+Tab também').toBeGreaterThanOrEqual(2);

    await page.getByRole('button', { name: 'Resumo das regras' }).click();
    const rules = page.getByRole('dialog', { name: 'Resumo das regras' });
    await expect(rules).toBeVisible();
    expect((await stayInside('Tab', 12)).size, 'o Tab percorre os controles do resumo').toBeGreaterThanOrEqual(2);
    expect((await stayInside('Shift+Tab', 12)).size, 'o Shift+Tab também').toBeGreaterThanOrEqual(2);
    await axe(page);

    // Esc fecha o de cima e o foco volta ao botão que o abriu.
    await page.keyboard.press('Escape');
    await expect(rules).toBeHidden();
    await expect(page.getByRole('button', { name: 'Resumo das regras' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });
});

test.describe('largura de tablet, ~960 px', () => {
  test.use({ viewport: { width: 960, height: 700 } });

  test('o menu abre pelo botão do campo e chega a "Desistir" e ao "Resumo das regras"', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.goto(TRAINING);
    await expect(table(page)).toBeVisible();
    // O histórico é uma gaveta e o menu mora no cabeçalho do campo do oponente (em toda tela desde decisoes.md 2026-11-26 (8)).
    await expect(history(page).getByRole('button', { name: 'Menu da partida' })).toBeHidden();
    const button = menuButton(page);
    await expect(button).toHaveCount(1);
    await expect(button).toBeVisible();
    const menu = await openMenu(page);
    const concede = menu.getByRole('button', { name: 'Desistir', exact: true });
    await concede.scrollIntoViewIfNeeded();
    await expect(concede).toBeInViewport();
    await menu.getByRole('button', { name: 'Resumo das regras' }).click();
    await expect(page.getByRole('dialog', { name: 'Resumo das regras' })).toBeVisible();
    await page.keyboard.press('Escape');

    await concede.click();
    await expect(page.getByRole('dialog', { name: 'Desistir da partida?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(menu).toBeVisible();
    guard.expectClean();
  });
});

// Notebooks comuns: 1366×768 (janela de 657 px), 1440×900 (800 px) e 1920×1080 a 125% (730 px). Na sua vez o foco vai para o
// painel de baixo, e a mesa não pode rolar a vida e o nome do oponente nem o botão do menu para fora da vista.
for (const size of [
  { width: 1366, height: 657 },
  { width: 1440, height: 800 },
  { width: 1536, height: 730 },
]) {
  test.describe(`PC de pouca altura, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size });

    test('na sua vez (Equipar, Ataque e reação) a vida e o nome do oponente, o menu, a mão e o botão principal ficam à vista', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await page.goto(TRAINING);
      await expect(table(page)).toBeVisible();
      // A vida e o nome do oponente moram no placar do topo (sub-projeto 6 §3).
      const top = {
        'a vida do oponente': placar(page).locator('[data-lado="oponente"] [data-hp]'),
        'o nome do oponente': placar(page).getByRole('heading', { name: 'Bot' }),
        'o botão do menu': menuButton(page),
      };
      const hand = page.getByRole('list', { name: 'Sua mão' });

      // Rodada 1, Equipar: o painel com os destinos.
      await expect(equipPanel(page).getByText('Faltam 3 cartas')).toBeVisible();
      const destinations = equipPanel(page).getByRole('list', { name: 'Destinos' });
      await expectWhollyInView(page, { ...top, 'a mão': hand, 'os destinos do Equipar': destinations });
      // A página em si nunca rola.
      expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBe(0);
      await equipByUi(page);
      await expect(roundHeading(page)).toHaveText('Rodada 2');

      // O menu abre sem rolar nada.
      const menu = await openMenu(page);
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await equipByUi(page);

      // Rodada 3: o Bot ataca primeiro (regras 16). A janela de reação ao ataque dele: o gatilho com a prévia (só para o leitor de tela,
      // decisoes.md 2026-11-28 (7)) e o Passar.
      await expect(roundHeading(page)).toHaveText('Rodada 3');
      // Até o ataque, o Bot pensa 1,2 s em cada jogada (a nuvem de pensamento) e rouba duas vezes, com as cenas: mais que os 15 s de praxe.
      await expect(page.locator('[data-gatilho]')).toHaveClass(/sr-only/, { timeout: 30_000 });
      await expect(page.locator('[data-gatilho]')).toContainText(/Bot declarou ataque/);
      const pass = actionBar(page).getByRole('button', { name: 'Passar', exact: true });
      await expect(pass).toBeEnabled();
      await expectWhollyInView(page, { ...top, 'a mão': hand, 'o Passar': pass });
      await axe(page);
      await pass.click();

      // A sua vez de atacar: a mão e o botão principal, com a prévia.
      const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
      await expect(attack).toBeEnabled();
      await expectWhollyInView(page, { ...top, 'a mão': hand, 'o botão Atacar': attack });
      await attack.click();
      guard.expectClean();
    });
  });
}
