// E2E do Slot da Sorte no replay (PR 2, a animação): a roleta abre, gira sozinha (o replay gira 1 s depois de quando o GIRAR apareceria), para na
// carta do evento e entrega, sem rolar de lado e sem inverter a tela, no PC baixo (1366 × 657) e no celular em pé (360 × 640). É o que o
// jsdom não prova: o chunk das cenas de verdade, a caixa medida, a ordem em que a página mostra as coisas e o toque que pula.
//
// Os dois problemas da prévia do PR 1 têm teste aqui: o total e o "+X" que apareciam antes da entrega (Problema 1) e o Slot que tocava
// depois da faixa da rodada seguinte (Problema 2, a ordem do motor, corrigida em `cfe1dafd`).
//
// As partidas vêm de `fixtures/slot-da-sorte.json`, gravada por `packages/sim/scripts/fixture-slot.ts` (config padrão, regras 18):
// - `slot-numerica`, greedy × greedy (semente `slot-89`): a jogada do passo 56 (rodada 12) é a sua Ressurreição, que forma a quina de 10 no
//   Ataque, e no mesmo passo o Slot sorteia o 5 de ouros e a rodada 13 começa (`Resurrected`, `LuckSlotDrawn`, `RoundStarted`).
// - `slot-especial`, greedy × greedy (semente `slot-2828`), vista do assento de p2 (`seat: 'p2'`): no passo 93 (rodada 22), o Equipar forma a
//   sua quina de 10 no Ataque e o Slot sorteia o K de copas, usado na hora, sem escolha: vai à sua Guarda e abre a reação do Bot
//   (`LuckSlotDrawn`, `LuckSpecialUsed`, `GuardPlayed`, `ReactionWindowOpened`). A especial só sai a quem tem o Mausoléu: em 3 000 sementes
//   nenhuma saiu a p1, e esta é a primeira sem escolha de p2.
//
// O passo n do replay mostra as batidas da jogada n − 1: parado no passo 56, o "Próximo passo" toca a jogada 56.
//
// O GIRAR de verdade (o botão do dono, no treino) não tem E2E: em 300 sementes, nenhum treino em que o jogador joga como o `playOnce`
// (`helpers.ts`) abre um Slot dele até a rodada 15 (ele põe toda numérica no Ataque e ataca em todo turno, então a carta da frente sai a cada
// rodada e a quina não se forma, e a partida acaba cedo). O GIRAR fica com os testes de componente (`SlotControl`, a mesa) e a prévia do autor.
import AxeBuilder from '@axe-core/playwright';
import { applyAction, attackPower, createGame, type GameEvent, type GameState, type PlayerId, type Replay } from '@coringa/engine';
import { SLOT_BOT_WAIT_MS, SLOT_INTRO_MS, SLOT_SPECIAL_EXTRA_MS, SLOT_SPIN_MS } from '@coringa/protocol';
import { expect, test, type Page } from '@playwright/test';
import { fixtureText } from './fixtures.ts';
import { expectNoHorizontalScroll, failOnConsoleErrors, openAt, replayControl, watchInversion } from './helpers.ts';

const SLOTS = fixtureText('slot-da-sorte');
const NUMERIC = { id: 'slot-numerica', fixture: SLOTS, round: 12, step: 56 };
const SPECIAL = { id: 'slot-especial', fixture: SLOTS, round: 22, step: 93 };

type Drawn = Extract<GameEvent, { type: 'LuckSlotDrawn' }>;

/** A jogada `step` da partida `id` da fixture, pelo motor: o seu Slot nela (o do assento da fixture), os eventos e o estado depois. */
function playedAt(id: string, step: number): { drawn: Drawn; events: GameEvent[]; after: GameState } {
  const game = (JSON.parse(SLOTS) as Array<{ id: string; seat: PlayerId; replay: Replay }>).find((entry) => entry.id === id)!;
  const created = createGame(game.replay.config, game.replay.seed, game.replay.players);
  if (!created.ok) throw new Error(created.error.message);
  let state = created.state;
  for (const [i, { player, action }] of game.replay.steps.slice(0, step + 1).entries()) {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(`o passo ${i} da fixture ${id} não vale na regra de agora: ${result.error.message}`);
    state = result.state;
    if (i < step) continue;
    const drawn = result.events.find((event): event is Drawn => event.type === 'LuckSlotDrawn' && event.player === game.seat);
    if (!drawn) throw new Error(`a jogada ${step} da fixture ${id} não tem Slot seu`);
    return { drawn, events: result.events, after: state };
  }
  throw new Error(`a fixture ${id} não chega ao passo ${step}`);
}

/** O tempo de mesa de um Slot no replay, do começo da cena à entrega, com folga para a batida antes dele (a Ressurreição) e a máquina lenta. */
const SLOT_TABLE_MS = SLOT_INTRO_MS + SLOT_BOT_WAIT_MS + SLOT_SPIN_MS + SLOT_SPECIAL_EXTRA_MS;
const SLOT_WAIT = { timeout: SLOT_TABLE_MS + 10_000 };

/** O que a página anotou, na ordem: cada mudança de um dos valores vigiados, com o instante (`performance.now()`). */
interface Mark {
  t: number;
  what: 'cena' | 'faixa' | 'estagio' | 'cortina' | 'total' | 'selo' | 'rolo';
  value: string | null;
}

/**
 * A partir daqui, a própria página anota, num `MutationObserver`, cada mudança da cena (`data-cena`), da faixa (`data-faixa`), do estágio do
 * Slot, da cortina, do total do seu Ataque, do selo do prêmio à vista (o retido, invisível, não conta) e do rolo. As
 * consultas de fora poderiam cair entre duas trocas: um estágio curto (a espera de 1 s) passaria sem ser visto.
 */
async function record(page: Page): Promise<() => Promise<Mark[]>> {
  await page.evaluate(() => {
    const marks: Array<{ t: number; what: string; value: string | null }> = [];
    (window as unknown as { marcas: typeof marks }).marcas = marks;
    const last = new Map<string, string | null>();
    const note = (what: string, value: string | null) => {
      if (last.has(what) && last.get(what) === value) return;
      last.set(what, value);
      marks.push({ t: performance.now(), what, value });
    };
    const look = () => {
      note('cena', document.querySelector('[data-camada-cena]')?.getAttribute('data-cena') ?? null);
      note('faixa', document.querySelector('[data-camada-faixa]')?.getAttribute('data-faixa') ?? null);
      note('estagio', document.querySelector('[data-slot-estagio]')?.getAttribute('data-slot-estagio') ?? null);
      note('cortina', document.querySelector('[data-cortina][data-ativa]') ? 'ativa' : null);
      note('total', document.querySelector('[data-fileira="p1:ATK"] [data-total]')?.textContent ?? null);
      const seal = document.querySelector('[data-selos="p1:ATK"] [data-premio-slot]:not([data-premio-retido]):not([data-desfazendo])');
      note('selo', seal?.getAttribute('data-premio-id') ?? null);
      note('rolo', document.querySelector('[data-slot-rolo]') ? 'sim' : null);
    };
    look();
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-cena', 'data-faixa', 'data-slot-estagio', 'data-ativa', 'data-premio-retido'],
    });
  });
  return () => page.evaluate(() => (window as unknown as { marcas: Mark[] }).marcas);
}

/** Os valores de `what`, na ordem, sem os `null`. */
const valuesOf = (marks: readonly Mark[], what: Mark['what']): string[] => marks.filter((m) => m.what === what && m.value !== null).map((m) => m.value!);
/** O instante da primeira marca de `what` com `value`. */
const firstAt = (marks: readonly Mark[], what: Mark['what'], value: string | RegExp): number => {
  const mark = marks.find((m) => m.what === what && m.value !== null && (typeof value === 'string' ? m.value === value : value.test(m.value)));
  expect(mark, `a página mostrou ${what} = ${String(value)}`).toBeDefined();
  return mark!.t;
};

/** Toca a jogada parada e espera a mesa ficar quieta depois do Slot (a cena dele, o giro e a entrega). */
async function playStep(page: Page): Promise<void> {
  await replayControl(page, 'Próximo passo').click();
  await expect(page.locator('[data-slot-estagio]')).toHaveCount(1, SLOT_WAIT);
}

async function settle(page: Page): Promise<void> {
  await expect(page.locator('[data-slot-estagio]')).toHaveCount(0, SLOT_WAIT);
  await expect(page.locator('[data-palco]:not([data-ocupado])')).toHaveCount(1, SLOT_WAIT);
}

/** Um toque na área dos campos, longe dos controles do replay (que não pulam: `data-sem-pulo`). Depois do giro, cai na superfície do pular. */
async function tapTable(page: Page): Promise<void> {
  const box = (await page.locator('[data-campos]').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** A moldura inteira dentro da janela. */
async function expectFrameInView(page: Page): Promise<void> {
  const frame = (await page.locator('[data-slot-moldura]').boundingBox())!;
  const window = page.viewportSize()!;
  expect(frame.x, 'a moldura não sai pela esquerda').toBeGreaterThanOrEqual(0);
  expect(frame.y, 'a moldura não sai por cima').toBeGreaterThanOrEqual(0);
  expect(frame.x + frame.width, 'a moldura não sai pela direita').toBeLessThanOrEqual(window.width);
  expect(frame.y + frame.height, 'a moldura não sai por baixo').toBeLessThanOrEqual(window.height);
}

/** O axe com a cena na tela: nenhuma violação `serious` ou `critical` (a camada da cena é `aria-hidden`; o controle do Slot fica fora dela). */
async function axeNow(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.impact}: ${violation.id} (${violation.help}) em ${violation.nodes.map((node) => node.target.join(' ')).join(' || ')}`);
  expect(blocking, 'violações de acessibilidade durante a cena').toEqual([]);
}

// O que depende do tamanho da tela (a moldura inteira na janela, sem rolar de lado, o axe) roda nos dois; o resto (a ordem, as contas, a
// cortina, o pulo e o movimento reduzido) é o mesmo em qualquer tamanho e roda só no celular: cada Slot ocupa ~9 s de mesa, e o E2E da CI
// já encosta no limite de tempo.
for (const viewport of [
  { width: 1366, height: 657 },
  { width: 360, height: 640 },
]) {
  test.describe(`${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('replay: o Slot abre, gira sozinho, para na sorteada e entrega', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      const { drawn } = playedAt(NUMERIC.id, NUMERIC.step);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      const marks = await record(page);
      await playStep(page);
      // A espera: no replay ninguém gira, e não há GIRAR.
      await expect(page.locator('[data-slot-estagio="esperando"]')).toHaveCount(1, SLOT_WAIT);
      await expect(page.getByRole('button', { name: /Girar o Slot da Sorte/ })).toHaveCount(0);
      await expectFrameInView(page);
      await expectNoHorizontalScroll(page);
      await axeNow(page);
      // O giro, sozinho: o rolo corre.
      await expect(page.locator('[data-slot-estagio="girando"]')).toHaveCount(1, SLOT_WAIT);
      await expect(page.locator('[data-slot-rolo]')).toHaveCount(1);
      await expect(page.getByRole('button', { name: /Girar o Slot da Sorte/ })).toHaveCount(0);
      // A trava, na carta do evento.
      await expect(page.locator('[data-carta-sorteada]')).toHaveAttribute('data-carta-sorteada', drawn.card.id, SLOT_WAIT);
      await expectFrameInView(page);
      await expectNoHorizontalScroll(page);
      await settle(page);
      const stages = [...new Set(valuesOf(await marks(), 'estagio'))];
      expect(stages, 'os estágios da roleta, na ordem').toEqual(['abrindo', 'esperando', 'girando', 'revelada', 'entrega']);
      guard.expectClean();
    });

    test('a especial: CARTA ESPECIAL! e USE AGORA!', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      const { drawn, events, after } = playedAt(SPECIAL.id, SPECIAL.step);
      expect(drawn.card.kind, 'a fixture sorteia um K').toBe('K');
      // Sem escolha: o K vai à Guarda na hora, e a partida não para na escolha do Slot.
      expect(events.some((event) => event.type === 'LuckSpecialUsed' && event.outcome === 'EQUIPPED'), 'o K é usado na hora').toBe(true);
      expect(after.phase.kind, 'sem a escolha do Slot').not.toBe('LUCK_SLOT');
      await openAt(page, SPECIAL.round, SPECIAL.step, SPECIAL);
      const inverted = await watchInversion(page);
      await playStep(page);
      await expect(page.locator('[data-slot-especial]')).toHaveCount(1);
      await expect(page.locator('[data-slot-carimbo="especial"]')).toHaveText('CARTA ESPECIAL!', SLOT_WAIT);
      await expect(page.locator('[data-carta-sorteada]')).toHaveAttribute('data-carta-sorteada', drawn.card.id);
      await expect(page.locator('[data-slot-explosao]')).toHaveCount(1);
      await expectFrameInView(page);
      await expect(page.locator('[data-slot-carimbo="use"]')).toHaveText('USE AGORA!', SLOT_WAIT);
      await expectNoHorizontalScroll(page);
      await settle(page);
      // O K pousa na sua Guarda.
      await expect(page.getByRole('region', { name: 'Seu campo' }).getByRole('list', { name: 'Guarda' }).locator(`[data-card-id="${drawn.card.id}"]`)).toBeVisible();
      expect(await inverted(), 'a especial não inverte a tela').toBe(false);
      guard.expectClean();
    });

  });
}

test.describe('360 × 640: a ordem, as contas, a cortina e o pulo', () => {
  test.use({ viewport: { width: 360, height: 640 } });

    test('o total e o "+X" só mudam na entrega', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      const { drawn, after } = playedAt(NUMERIC.id, NUMERIC.step);
      const me = after.players.find((player) => player.id === 'p1')!;
      const withPrize = String(attackPower(me));
      const withoutPrize = String(attackPower({ ...me, luckPrizes: (me.luckPrizes ?? []).filter((prize) => prize.card.id !== drawn.card.id) }));
      expect(withPrize, 'o prêmio muda o total').not.toBe(withoutPrize);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      const marks = await record(page);
      await playStep(page);
      await settle(page);
      const all = await marks();
      const delivery = firstAt(all, 'estagio', 'entrega');
      const before = all.filter((m) => m.t < delivery);
      // Durante a Ressurreição e o giro, o total não conta o prêmio, e o selo dele não está à vista.
      expect(valuesOf(before, 'total'), 'o total antes da entrega').not.toContain(withPrize);
      expect(valuesOf(before, 'selo'), 'o selo do prêmio antes da entrega').toEqual([]);
      const spinning = all.filter((m) => m.t >= firstAt(all, 'estagio', 'girando') && m.t < delivery);
      expect(valuesOf(spinning, 'total'), 'o total muda no giro').toEqual([]);
      const lastBefore = before.filter((m) => m.what === 'total').at(-1)?.value;
      expect(lastBefore, 'o total no giro: a fileira com a carta ressuscitada, sem o prêmio').toBe(withoutPrize);
      // Depois da entrega: o total novo e o selo do prêmio.
      await expect(page.locator('[data-fileira="p1:ATK"] [data-total]')).toHaveText(withPrize);
      await expect(page.locator(`[data-selos="p1:ATK"] [data-premio-id="${drawn.card.id}"]:not([data-premio-retido])`)).toBeVisible();
      guard.expectClean();
    });

    test('o Slot toca antes da faixa da rodada seguinte', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      const marks = await record(page);
      await playStep(page);
      await settle(page);
      await expect(page.locator(`[data-camada-faixa][data-faixa^="Rodada ${NUMERIC.round + 1} · "]`)).toHaveCount(1, SLOT_WAIT);
      const all = await marks();
      const slot = firstAt(all, 'cena', 'LUCK_SLOT');
      const ribbon = firstAt(all, 'faixa', new RegExp(`^Rodada ${NUMERIC.round + 1} · `));
      expect(slot, 'o Slot vem antes da faixa da rodada seguinte').toBeLessThan(ribbon);
      // E a faixa não sobe com a roleta aberta: só depois da entrega.
      expect(ribbon, 'a faixa da rodada sobe depois da entrega').toBeGreaterThan(firstAt(all, 'estagio', 'entrega'));
      guard.expectClean();
    });

    test('sem inversão, e a tela não pisca', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      const inverted = await watchInversion(page);
      const marks = await record(page);
      await playStep(page);
      await settle(page);
      expect(await inverted(), 'o Slot (e a Ressurreição antes dele) não inverte a tela').toBe(false);
      const all = await marks();
      const start = firstAt(all, 'cena', 'LUCK_SLOT');
      const end = all.find((m) => m.what === 'cena' && m.t > start && m.value !== 'LUCK_SLOT')?.t ?? Infinity;
      const curtain = all.filter((m) => m.what === 'cortina' && m.t >= start && m.t <= end);
      // A cortina do Slot: sobe uma vez (na abertura da moldura) e desce uma vez (na entrega).
      const rises = curtain.filter((m) => m.value === 'ativa');
      expect(rises, 'a cortina sobe uma vez no Slot').toHaveLength(1);
      const rise = rises[0]!.t;
      expect(curtain.filter((m) => m.value === null && m.t > rise), 'e desce uma vez').toHaveLength(1);
      // Antes dela, só a descida da cortina da Ressurreição, no instante em que o Slot começa: o par claro-escuro-claro leva ~1,1 s.
      const fallen = curtain.filter((m) => m.value === null && m.t < rise);
      expect(fallen.every((m) => m.t - start < 100), 'a descida antes da subida é a da Ressurreição').toBe(true);
      if (fallen.length > 0) expect(rise - fallen[0]!.t, 'a cortina sobe de novo só depois de ~1,1 s').toBeGreaterThan(1_000);
      guard.expectClean();
    });

    test('tocar depois do giro pula para a revelação e depois para a entrega', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      const { drawn } = playedAt(NUMERIC.id, NUMERIC.step);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      await replayControl(page, 'Próximo passo').click();
      // O toque na Ressurreição (o pulo geral) para na espera do Slot, em vez de sumir com a roleta.
      await expect(page.locator('[data-cena="RESURRECTED"]')).toHaveCount(1);
      await tapTable(page);
      await expect(page.locator('[data-slot-estagio="esperando"]')).toHaveCount(1, { timeout: 1_000 });
      // O giro (sozinho, no replay); o 1º toque vai à trava, o 2º à entrega.
      await expect(page.locator('[data-slot-estagio="girando"]')).toHaveCount(1, SLOT_WAIT);
      await tapTable(page);
      await expect(page.locator('[data-slot-estagio="revelada"]')).toHaveCount(1, { timeout: 1_000 });
      await expect(page.locator('[data-carta-sorteada]')).toHaveAttribute('data-carta-sorteada', drawn.card.id);
      await tapTable(page);
      await expect(page.locator('[data-slot-estagio="entrega"]')).toHaveCount(1, { timeout: 1_000 });
      await settle(page);
      await expect(page.locator(`[data-selos="p1:ATK"] [data-premio-id="${drawn.card.id}"]:not([data-premio-retido])`)).toBeVisible();
      guard.expectClean();
    });

    test('movimento reduzido: sem rolo, a carta em cerca de 1 s e sem inversão', async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { drawn } = playedAt(NUMERIC.id, NUMERIC.step);
      await openAt(page, NUMERIC.round, NUMERIC.step, NUMERIC);
      const inverted = await watchInversion(page);
      const marks = await record(page);
      // A carta esmaece no centro: a página anota, quadro a quadro, quando ela fica inteira.
      const shownAt = page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const look = () => {
              const hero = document.querySelector<HTMLElement>('[data-slot-heroi]');
              if (hero && Number(hero.style.opacity) >= 0.99) resolve(performance.now());
              else requestAnimationFrame(look);
            };
            look();
          }),
      );
      await playStep(page);
      // Com movimento reduzido, o giro já é a revelação: sem rolo, a carta esmaece até ficar inteira.
      await expect(page.locator('[data-carta-sorteada]')).toHaveAttribute('data-carta-sorteada', drawn.card.id, SLOT_WAIT);
      const shown = (await shownAt) - firstAt(await marks(), 'estagio', 'revelada');
      expect(shown, 'a carta aparece em cerca de 1 s').toBeGreaterThan(700);
      expect(shown, 'a carta aparece em cerca de 1 s').toBeLessThan(1_500);
      await settle(page);
      const all = await marks();
      expect(valuesOf(all, 'estagio'), 'sem giro').not.toContain('girando');
      expect(valuesOf(all, 'rolo'), 'sem rolo').toEqual([]);
      expect(await inverted(), 'sem inversão').toBe(false);
      guard.expectClean();
    });
});
