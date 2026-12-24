// E2E do arranjo da coluna dos especiais no PC (sub-projeto 5, F5): no notebook de 1536 × 695 do autor (mesa compacta, altura
// abaixo de 1060 px), a Guarda, os buffs e as marcas de estado ("Ataque Absoluto armado", "1 Ressurreição
// disponível") não podem encolher, se sobrepor nem sair do campo. É o que o jsdom não prova: a conta de verdade do flex e do grid.
//
// A partida vem de `fixtures/especiais.json`, uma entrada de "partidas anteriores" com o replay de uma partida greedy × greedy do
// simulador (semente `layout-1188`, config padrão das regras de 2026-10-31), escolhida por juntar tudo isso no passo 99: no seu campo
// a Guarda, 4 J (Ataque Absoluto armado) e 4 Q (na regra 7 os Q ficam: a fixture foi continuada a partir do passo 85); no do Bot, uma
// Ressurreição. Com o Reflect reativo (F2), a zona do Reflect só existe
// na janela de reação e nenhuma partida a junta com o resto: ela saiu da conta. O replay abre direto em `/partidas/especiais`.
import { expect, test, type Page } from '@playwright/test';
import { failOnConsoleErrors, mockAccount, replayControl, replayCounter } from './helpers.ts';
import { fixtureText } from './fixtures.ts';

const FIXTURE = fixtureText('especiais');
const STEP = 99;

interface Box {
  top: number;
  bottom: number;
  right: number;
}
interface ColumnBoxes {
  field: Box;
  zones: Array<Box & { label: string; cards: Box[] }>;
  /** `touchable`: o centro de cada figura recebe o toque dela (e não a fileira, que no campo do oponente vem depois na árvore). */
  state: (Box & { left: number; centered: boolean; touchable: boolean }) | null;
  /** O vão das fileiras: do fim das vagas ao começo dos totais, do alto da primeira fileira ao pé da última. */
  gap: { left: number; right: number; top: number; bottom: number };
}

/** As caixas da coluna dos especiais de cada campo (o do oponente primeiro), lidas no navegador. */
function columnBoxes(page: Page): Promise<ColumnBoxes[]> {
  return page.evaluate(() => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, right: r.right };
    };
    const rect = (el: Element) => el.getBoundingClientRect();
    return [...document.querySelectorAll('.campo')].map((field) => {
      const column = field.querySelector('.campo-zonas');
      const zones = column ? [...column.querySelectorAll(':scope > .campo-zona')] : [];
      const state = column?.querySelector(':scope > .campo-estado') ?? null;
      return {
        field: box(field),
        zones: zones.map((zone) => ({
          ...box(zone),
          label: zone.querySelector('.zona-titulo')?.textContent ?? '',
          cards: [...zone.querySelectorAll('li')].map(box),
        })),
        state: state
          ? {
              ...box(state),
              left: rect(state).left,
              centered: getComputedStyle(state).position === 'absolute',
              touchable: [...state.querySelectorAll('[data-marca]')].every((mark) => {
                const r = rect(mark);
                return mark.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
              }),
            }
          : null,
        gap: (() => {
          const rows = [...field.querySelectorAll('[data-fileira]')];
          return {
            left: Math.max(...rows.map((row) => rect(row.querySelector('ul')!.lastElementChild!).right)),
            right: Math.min(...rows.map((row) => rect(row.lastElementChild!).left)),
            top: Math.min(...rows.map((row) => rect(row).top)),
            bottom: Math.max(...rows.map((row) => rect(row).bottom)),
          };
        })(),
      };
    });
  });
}

async function openAtStep(page: Page): Promise<void> {
  await mockAccount(page, { signedIn: true, games: FIXTURE });
  await page.goto('/partidas/especiais');
  await page.getByRole('combobox', { name: 'Rodada' }).selectOption('21');
  const next = replayControl(page, 'Próximo passo');
  for (let i = 0; i < 20; i++) {
    const text = (await replayCounter(page).textContent()) ?? '';
    const step = Number(/^Passo (\d+)/.exec(text)?.[1]);
    if (step >= STEP) break;
    await next.click();
  }
  await expect(replayCounter(page)).toHaveText(new RegExp(`^Passo ${STEP} de \\d+$`));
}

for (const viewport of [
  { width: 1536, height: 695 },
  { width: 1366, height: 657 },
  { width: 1440, height: 920 },
  { width: 1488, height: 900 },
  { width: 1915, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`especiais no PC de ${viewport.width} × ${viewport.height}: Guarda, buffs e marcas sem encolher nem se sobrepor`, async ({
    page,
  }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize(viewport);
    await openAtStep(page);

    const fields = await columnBoxes(page);
    expect(fields).toHaveLength(2);
    for (const { field, zones, state, gap } of fields) {
      let floor = field.top;
      for (const zone of zones) {
        // Uma zona começa depois da anterior e cabe as próprias cartas inteiras.
        expect(zone.top, `${zone.label} começa depois da zona de cima`).toBeGreaterThanOrEqual(floor - 0.5);
        for (const card of zone.cards) {
          expect(card.top, `carta de ${zone.label} dentro da zona`).toBeGreaterThanOrEqual(zone.top - 0.5);
          expect(card.bottom, `carta de ${zone.label} dentro da zona`).toBeLessThanOrEqual(zone.bottom + 0.5);
          // Os 4 J e os 4 Q cabem na largura do campo (na regra 7 os 4 Q ficam na mesa depois do escudo): antes, a coluna de 228 px
          // deixava a quarta carta 13 px para fora, sob o histórico.
          expect(card.right, `carta de ${zone.label} dentro do campo`).toBeLessThanOrEqual(field.right + 0.5);
        }
        floor = zone.bottom;
      }
      // No PC largo, os efeitos ativos moram no vão entre as vagas e os totais, rente ao topo (pedido do autor, 2026-12-07).
      if (state?.centered) {
        expect(state.left, 'os efeitos começam depois das vagas').toBeGreaterThanOrEqual(gap.left - 0.5);
        expect(state.right, 'os efeitos acabam antes dos totais').toBeLessThanOrEqual(gap.right + 0.5);
        // No do oponente, o alto do campo é da faixa do turno: os efeitos começam na primeira fileira, nos dois campos.
        expect(state.top, 'os efeitos começam na primeira fileira').toBeGreaterThanOrEqual(gap.top - 0.5);
        expect(state.bottom, 'os efeitos não passam das fileiras').toBeLessThanOrEqual(gap.bottom + 0.5);
        expect(state.touchable, 'cada efeito recebe o próprio toque').toBe(true);
      } else if (state) {
        expect(state.top, 'as marcas ficam abaixo das zonas').toBeGreaterThanOrEqual(floor - 0.5);
        // Uma ou duas linhas de placa (bloco A do playtest, ponto 6: o medalhão e a linha do que a marca faz), nunca um bloco esticado até
        // o fim da coluna.
        expect(state.bottom - state.top, 'as marcas têm a altura das placas').toBeLessThanOrEqual(88);
        floor = state.bottom;
      }
      expect(floor, 'a coluna cabe no campo').toBeLessThanOrEqual(field.bottom + 0.5);
    }
    guard.expectClean();
  });
}

// Abaixo de 56rem de contêiner as zonas ficam lado a lado, sem a coluna: nenhuma carta do campo (fileiras e bônus, com os 4 J e os 4 Q do
// passo 99) passa da borda direita dele, e a página não rola de lado.
for (const viewport of [
  { width: 1024, height: 768 },
  { width: 1100, height: 700 },
]) {
  test(`especiais no PC de ${viewport.width} × ${viewport.height}: nenhuma carta passa da borda do campo`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize(viewport);
    await openAtStep(page);
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll('.campo')].flatMap((field) => {
        const right = field.getBoundingClientRect().right;
        return [...field.querySelectorAll('li')].filter((card) => card.getBoundingClientRect().right > right + 0.5).map((card) => card.textContent);
      }),
    );
    expect(overflow, 'cartas fora do campo').toEqual([]);
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(scroll, 'a página não rola de lado').toBeLessThanOrEqual(client);
    guard.expectClean();
  });
}

// A faixa de baixo no PC (a mão e os botões) fica no mínimo, colada no pé da tela, quando os campos rolam por dentro (tela baixa, ou as
// marcas de estado e as zonas crescendo a coluna dos especiais). O que desce além da caixa (a carta sem jogada, 8 px; o fio de ouro da que
// joga, 4 px, que respira; a faísca do Atacar armado) contava como rolagem do `<main>`, e a barra aparecia, fixa ou piscando no ritmo da
// respiração das cartas. No treino da semente dos E2E, a 1366 × 657, o primeiro Equipar tem o J sem jogada na mão e os campos rolando.
test('a mesa no PC de 1366 × 657, com os campos rolando: a página não ganha barra de rolagem', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await page.setViewportSize({ width: 1366, height: 657 });
  await page.goto('/treino?semente=e2e2631-1&nivel=medio');
  const main = page.getByRole('main', { name: 'Mesa' });
  await expect(main.locator('li[data-sem-jogada]')).toHaveCount(1);
  const fieldsScroll = await page.evaluate(() => {
    const fields = document.querySelector('[data-campos]');
    return fields ? fields.scrollHeight - fields.clientHeight : 0;
  });
  expect(fieldsScroll, 'os campos rolam por dentro (a faixa de baixo no mínimo)').toBeGreaterThan(0);
  // Um ciclo inteiro da respiração das cartas (3,6 s): a barra não pode aparecer em nenhum instante.
  const samples = await page.evaluate(async () => {
    const el = document.querySelector('main');
    const out: Array<{ over: number; bar: number }> = [];
    for (let i = 0; i < 40 && el; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      out.push({ over: el.scrollHeight - el.clientHeight, bar: el.offsetWidth - el.clientWidth });
    }
    return out;
  });
  expect(samples.filter(({ over, bar }) => over > 0 || bar > 0), 'instantes com a página rolando').toEqual([]);
  guard.expectClean();
});

// A tela do autor (1915 × 900, 2026-12-03): com o limite da mesa compacta em 900 px, a de 900 px ficava na mesa grande, que pede ~910 px, e
// os campos rolavam 10 px já no primeiro Equipar (a barra aparecia ao lado deles). As cartas crescem com a tela (spec 2026-12-23-mesa-maior), e a
// mesa compacta vai até 1059 px: nem ela, nem a grande logo acima, podem rolar.
for (const viewport of [
  { width: 1915, height: 900 },
  { width: 1366, height: 905 },
  { width: 1915, height: 920 },
  { width: 1920, height: 1059 },
  { width: 1920, height: 1060 },
]) {
  test(`a mesa no PC de ${viewport.width} × ${viewport.height}, no primeiro Equipar: os campos não rolam`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize(viewport);
    await page.goto('/treino?semente=e2e2631-1&nivel=medio');
    const main = page.getByRole('main', { name: 'Mesa' });
    await expect(main.locator('li[data-sem-jogada]')).toHaveCount(1);
    const over = await page.evaluate(() => {
      const fields = document.querySelector('[data-campos]');
      return fields ? fields.scrollHeight - fields.clientHeight : -1;
    });
    expect(over, 'os campos não rolam').toBe(0);
    guard.expectClean();
  });
}

// A carta da fileira cresce com a tela do PC (aprovado pelo autor, 2026-12-23): 84 px na tela dele, e os 48 de sempre no notebook baixo.
for (const { viewport, card } of [
  { viewport: { width: 1366, height: 657 }, card: 48 },
  { viewport: { width: 1915, height: 900 }, card: 84 },
]) {
  test(`a mesa no PC de ${viewport.width} × ${viewport.height}: a carta da fileira tem ${card} px`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize(viewport);
    await page.goto('/treino?semente=e2e2631-1&nivel=medio');
    const slot = page.locator('[data-fileira] [data-vaga]').first();
    await expect(slot).toBeVisible();
    expect(Math.round((await slot.boundingBox())!.width)).toBe(card);
    guard.expectClean();
  });
}

// A nuvem de pensamento (pedido do autor, 2026-12-22): no canto de cima, à direita, do retrato do oponente, inteira e por cima de tudo. O balão
// de antes ficava no campo dele, atrás da fita das batidas, que desce logo abaixo do placar. O Bot pensa 1,2 s: a medida sai no mesmo quadro em
// que a nuvem aparece, sem as animações.
for (const viewport of [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1366, height: 657 },
  { width: 1915, height: 920 },
]) {
  test(`a nuvem de pensamento em ${viewport.width} × ${viewport.height}: no canto do retrato do oponente, inteira e à vista`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.setViewportSize(viewport);
    await page.goto('/treino?semente=e2e2631-1&nivel=medio');
    const handle = await page.waitForFunction(() => {
      const cloud = document.querySelector<HTMLElement>('[data-pensando]');
      const drawing = cloud?.querySelector('svg');
      const body = cloud?.querySelector('path');
      if (!cloud || !drawing || !body) return null;
      // O surgimento inteiro, de 10 em 10 ms, recomeçado aqui para não depender do quadro em que a nuvem foi vista: em nenhum instante ela
      // passa da borda da mesa (o excesso do estalo dava 1 px de rolagem de lado). Depois, no fim, para medir o lugar dela.
      const main = document.querySelector('main')!;
      const sideScroll = () => main.scrollWidth - main.clientWidth;
      cloud.style.animation = 'none';
      cloud.getBoundingClientRect();
      cloud.style.animation = '';
      const surge = cloud.getAnimations();
      const surgeScroll: number[] = [];
      for (const animation of surge) {
        animation.pause();
        const end = Number(animation.effect!.getComputedTiming().endTime);
        for (let ms = 0; ms < end; ms += 10) {
          animation.currentTime = ms;
          surgeScroll.push(sideScroll());
        }
        animation.finish();
      }
      const box = (el: Element) => {
        const { top, bottom, left, right } = el.getBoundingClientRect();
        return { top, bottom, left, right };
      };
      const at = box(drawing);
      // O selo "×N" mais largo que aparece e a insígnia da Defesa Absoluta acima dele, com as classes da mesa: a semente não chega a eles.
      const seal = document.createElement('span');
      seal.dataset.seloSequencia = '';
      seal.className = 'absolute -bottom-1.5 -right-2 z-20 border-2 border-papel px-1 font-texto text-[10px] font-extrabold leading-tight tabular-nums pc:text-[13px]';
      seal.textContent = '×10';
      cloud.before(seal);
      const sealAt = box(seal);
      seal.remove();
      const insignia = document.createElement('span');
      insignia.className = 'absolute h-[20px] w-[17px] pc:h-[32px] pc:w-[27px] bottom-[9px] pc:bottom-3 pc-baixo:h-[26px] pc-baixo:w-[22px] -right-2 pc:-right-3';
      document.querySelector('[data-retrato="oponente"]')!.append(insignia);
      const insigniaAt = box(insignia);
      insignia.remove();
      // O que está por cima no meio da nuvem: ela não pega o toque, então liga só para perguntar.
      cloud.style.pointerEvents = 'auto';
      const onTop = document.elementFromPoint((at.left + at.right) / 2, at.top + (at.bottom - at.top) * 0.45);
      cloud.style.pointerEvents = '';
      return {
        cloud: at,
        body: box(body),
        seal: sealAt,
        insignia: insigniaAt,
        portrait: box(document.querySelector('[data-retrato="oponente"]')!),
        hud: box(document.querySelector('[data-placar]')!),
        surgeScroll,
        sideScroll: sideScroll(),
        visible: onTop !== null && cloud.contains(onTop),
      };
    });
    const { cloud, body, seal, insignia, portrait, hud, surgeScroll, sideScroll, visible } = (await handle.jsonValue())!;
    expect(visible, 'nada por cima da nuvem').toBe(true);
    expect(cloud.left, 'do lado direito do retrato').toBeGreaterThan(portrait.left);
    // O corpo passa da moldura, para cima e para fora; a caixa dele não conta o contorno (até 1,5 px).
    expect(body.right, 'passa da borda direita do retrato').toBeGreaterThan(portrait.right + 4);
    expect(body.top, 'passa da borda de cima do retrato').toBeLessThan(portrait.top - 2);
    expect(body.top - 1.5, 'inteira na tela').toBeGreaterThanOrEqual(0);
    expect(cloud.right, 'inteira na tela').toBeLessThanOrEqual(viewport.width);
    expect(sideScroll, 'a mesa não ganha rolagem de lado').toBe(0);
    expect(surgeScroll.length, 'o surgimento foi medido').toBeGreaterThan(20);
    expect(Math.max(...surgeScroll), 'nem no pico do surgimento').toBe(0);
    // O selo mora fixo no pé do retrato, longe da nuvem (o rabo incluído), e a insígnia fica acima dele.
    expect(seal.top, 'o selo embaixo da nuvem').toBeGreaterThanOrEqual(cloud.bottom);
    expect(seal.bottom, 'o selo no placar').toBeLessThanOrEqual(hud.bottom);
    expect(insignia.bottom, 'a insígnia acima do selo').toBeLessThanOrEqual(seal.top + 0.5);
    expect(insignia.top + 1.5, 'a insígnia embaixo do corpo da nuvem').toBeGreaterThanOrEqual(body.bottom);
    // A fita das batidas começa onde o placar acaba.
    expect(cloud.bottom, 'dentro do placar, acima da fita').toBeLessThanOrEqual(hud.bottom);
    guard.expectClean();
  });
}
