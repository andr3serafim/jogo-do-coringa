/// <reference types="node" />
// E2E (spec §9.2, §9.3): Chromium contra o `wrangler dev` servindo a web construída (API e interface na mesma origem, porta
// 8787). Local: `pnpm e2e` (reaproveita um servidor já no ar). CI: `CI=true` sobe um servidor novo, com o build novo, e a suíte corre em
// partes (`--shard`), cada uma na sua máquina.
//
// `retries: 0` de propósito: um teste que só passa na segunda tentativa tem um defeito que a CI estaria escondendo.
import { defineConfig, devices } from '@playwright/test';

const PORT = 8787;
// Por IP, e não `localhost`: o servidor escuta só em IPv4, e o `localhost` do Linux pode resolver para `::1` primeiro.
const HOST = '127.0.0.1';

/*
 * O limite de criação de salas do Worker (`CREATE_LIMITER`, no `wrangler.jsonc`) é de 10 por minuto por IP, e o E2E usa um IP só:
 * uma execução cria 27 salas (uma no `amigos.spec.ts`, uma no `tela-cheia.spec.ts`, uma no `sair.spec.ts`, seis no `amigos-convite.spec.ts`, quatro no `convite.spec.ts`, três no `peleja.spec.ts`, cinco no `nivel.spec.ts`, quatro no `online.spec.ts`, a prévia do link, a partida inteira, o chat e o replay, e uma por tamanho de tela no
 * `mobile.spec.ts`; o treino e o tutorial jogam contra o bot no próprio navegador e não criam sala). Reaproveitar um servidor
 * já no ar (`reuseExistingServer`) ou repetir tudo (`--repeat-each`) soma salas no mesmo minuto e pode estourar o limite (429
 * ao criar): para repetir, rode a execução inteira de novo, que sobe um servidor com o limitador zerado.
 */

/**
 * Semente do sorteio online: o Worker deste servidor sorteia a partida `n` com `<semente>-<n>` (`wrangler dev --var`; no
 * `wrangler.jsonc` a var é vazia e nunca vai para a produção). Com `e2e2631` (a partida 1 é `e2e2631-1`, a mesma semente do
 * treino dos E2E), a primeira partida passa das duas rodadas de Equipar (Ana recebe 3 numéricas e Duda 4 na primeira), nenhuma
 * vida chega perto de zero e a partida dura até a desistência. A semente mudou no sub-projeto 5 (o baralho com 8 Ás muda todas as
 * distribuições): era `e2e`, e `e2e2631-1` é a primeira que cumpre a história dos E2E do treino (3 e 2 numéricas, o Bot com a
 * iniciativa escolhendo atacar em segundo, o Reflect na rodada 3 e J, Q e K na rodada 5). Os testes ainda
 * reagem ao que está na tela, porque os prazos e o relógio do runner continuam reais. Para reaproveitar um servidor que você já
 * subiu à mão, suba com `--var E2E_SEED:e2e2631`: o `online.spec.ts` confere a distribuição e avisa se a semente não valeu.
 */
const E2E_SEED = 'e2e2631';

export default defineConfig({
  testDir: './e2e',
  retries: 0,
  // Para a suíte inteira, numa máquina só. Na CI ela corre em partes, e quem manda é o `--global-timeout` do `check.yml`. Era 10: a
  // execução da CI já levava ~545 s (2026-11-17), e a abertura do jogo (`abertura.spec.ts`) somou ~40 s. Era 13: a CI chegou a 12,7 min
  // (2026-12-11), e a saída de fileira ao cemitério ganhou 1,33 s de folga por golpe, que o bot do treino espera. Era 17: a main já
  // estourava os 1020 s em 2026-12-16 (150 passados, 2 sem rodar) e o Slot da Sorte somou ~2,3 min. Era 22: com as regras 19 (a 2ª
  // rodada de Equipar confirmada à mão, a janela da Ressurreição só na rodada 6) e o bot pensando 1,2 s, a CI passou dos 1320 s
  // (2026-12-22, 159 passados em 22 min). Era 27: a suíte já levava 25 a 26,5 min, conforme a máquina, e uma execução foi cortada no fim
  // (2026-12-24, 186 passados, 2 sem rodar).
  globalTimeout: 1_860_000,
  // Prazos de verdade (3 s da ordem automática, 2 s do passe, reconexão com espera): cada teste tem folga larga.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  // Na CI o `github` põe cada falha (o teste e a mensagem) nas anotações da run, que a API pública mostra sem login: o log do Actions
  // pede login, e o E2E já falhou de forma intermitente sem dizer onde.
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://${HOST}:${PORT}`,
    // Sem teto, um clique que espera para sempre (botão coberto, diálogo modal) só cairia no limite do teste inteiro.
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    // Sem trace nem vídeo: o trace guardaria o corpo das respostas e os frames do WebSocket, e neles vai o token do assento.
    trace: 'off',
    video: 'off',
    screenshot: 'only-on-failure',
    // A abertura do jogo (a logo e a intro, ~5 s) toca sempre que a página abre no Início. Os testes abrem direto no menu: esta
    // marca no armazenamento a desliga (`introSkipped`, no `storage.ts`), em todo contexto, inclusive os de `browser.newContext()`.
    // Só o `abertura.spec.ts` a tira, para ver a abertura tocar. A mesma marca desliga a abertura com os decks, antes da partida: só o
    // `peleja.spec.ts` a vê. A do tutorial faz de todo contexto alguém que já jogou: sem ela, a mesa online traria as dicas da primeira partida
    // (`noviceState` a tira). A da tela cheia dispensa a pergunta antes de cada partida: só o `tela-cheia.spec.ts` a vê.
    storageState: { cookies: [], origins: [{ origin: `http://${HOST}:${PORT}`, localStorage: [{ name: 'coringa:abertura', value: 'pular' }, { name: 'coringa:tutorial', value: 'skipped' }, { name: 'coringa:tela-cheia', value: 'never' }] }] },
  },
  projects: [
    {
      name: 'desktop',
      testMatch: ['abertura.spec.ts', 'online.spec.ts', 'training.spec.ts', 'replay.spec.ts', 'sound.spec.ts', 'tutorial.spec.ts', 'drag.spec.ts', 'layout.spec.ts', 'scenes.spec.ts', 'fluidez.spec.ts', 'moment.spec.ts', 'resurrection.spec.ts', 'extra-draw.spec.ts', 'mausoleum.spec.ts', 'slot.spec.ts', 'power.spec.ts', 'looks.spec.ts', 'menu-verde.spec.ts', 'blocked.spec.ts', 'skill-tip.spec.ts', 'effects.spec.ts', 'busca.spec.ts', 'peleja.spec.ts', 'conta.spec.ts', 'nivel.spec.ts', 'guizos.spec.ts', 'conquistas.spec.ts', 'colecao.spec.ts', 'loja.spec.ts', 'correio.spec.ts', 'painel.spec.ts', 'convite.spec.ts', 'amigos.spec.ts', 'amigos-convite.spec.ts', 'tela-cheia.spec.ts', 'sair.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      testMatch: ['mobile.spec.ts', 'drag.spec.ts', 'tela-cheia.spec.ts', 'sair.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: `pnpm --filter @coringa/web build && pnpm --filter @coringa/server exec wrangler dev --ip ${HOST} --port ${PORT} --var E2E_SEED:${E2E_SEED}`,
    url: `http://${HOST}:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { WRANGLER_SEND_METRICS: 'false' },
    stdout: process.env.CI ? 'pipe' : 'ignore',
    stderr: 'pipe',
  },
});
