# Busca casual, etapa 3 (tela de busca) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement
> this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a pessoa toca em Buscar, espera vendo dicas, encontra um desconhecido na tela "André × Duda" e cai direto na mesa.

**Architecture:**
- Uma `QueueSession` pura (socket, relógio e timers por parâmetro) fala com `/api/queue/ws` e publica um retrato; a tela só o desenha.
- A rota `/buscar` chega por `import()`. Achado o par e recebido o assento, ela guarda o token e troca o endereço por `/s/<código>`: daí em
  diante é a sala de hoje, com três diferenças quando `room.origin` é `'QUEUE'` (sem lobby, sem convite, outro botão no fim).
- A intenção de buscar (tocou agora? com que aviso?) passa entre telas por um módulo em memória: recarregar a página a apaga, e é isso que
  distingue uma busca nova de uma recarga.

**Tech Stack:** React 19, Vite, Tailwind v4, Vitest com Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-busca-casual-design.md` (§2.1 a §2.3, §2.5, §4.2 e §7)

**Referência visual aprovada:** `docs/superpowers/specs/2026-12-22-busca-casual-direcoes/fonte.html`: funções `espera()` e `achou()`, o CSS
delas e o vetor `DICAS`. Medidas, cores, tempos e curvas saem dali; não invente outros.

**Depende de:** etapa 1 na `main`.

## Global Constraints

- Mensagens, comentários e textos em pt-BR; identificadores em inglês. Imports relativos com `.ts`/`.tsx`.
- `packages/web` não importa `@coringa/protocol/schemas` nem `node:*`. JavaScript inicial ≤ **205 KB** gzip: só a rota, os textos do painel
  Buscar e a intenção entram nele.
- Tempos: dica **8 s**; carta do oponente **2,4 s**; aviso de demora aos **30 s**. Os 15 s e os 3 min vêm do servidor (`deadlineAt`, `endsAt`),
  nunca de constante da web.
- Cabe sem rolar, de lado e para baixo, em 360×640, 375×667 e 390×844. PC: duas colunas a partir de 900 px. Alvo de toque ≥ 44 px.
- Fotossensibilidade: nenhuma inversão nestas telas. Com movimento reduzido, nada gira nem desliza.
- Arte só original. Só entram de fora as bandeiras, com licença livre em `packages/web/LICENSES.md`.
- O id do navegador e a localidade não vão a URL, log, diagnóstico copiável nem histórico de partidas.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Branch `feat/busca-tela`, em worktree próprio a partir da `main`.

## Review Focus

1. **Voltar do navegador**, depois da partida, de cancelar ou de ir ao treino: não pode cair em `/buscar` e pôr a pessoa na fila sem pedir (Task 4).
2. **Recarregar durante a espera:** volta à fila sem contar como busca nova (Tasks 2 e 4).
3. **O oponente não chega à sala (4010):** hoje a web acharia que é versão velha e recarregaria a página; tem que voltar à busca (Task 6).
4. **A rede cai com o par já formado:** o "Jogar" de um par morto não pode ficar na tela (Task 2).
5. **Apelido de 20 letras largas sem espaço (`WWWWWWWWWWWWWWWWWWWW`):** encolhe até caber, sem cortar nem rolar de lado (Task 5).

## Arquivos

| Arquivo (em `packages/web/`) | Papel |
|---|---|
| `src/model/queue-session.ts` (novo) | Conexão com a fila e o retrato dela |
| `src/model/queue-intent.ts` (novo) | Se a busca é nova e que aviso ela mostra |
| `src/model/queue-copy.ts` (novo) | Textos da espera, do encontro e dos encerramentos |
| `src/model/search-tips.ts` (novo) | As dicas e o sorteio |
| `src/model/place.ts` (novo) | Nome do país, do estado e arquivo da bandeira |
| `src/model/fit-text.ts` (novo) | Quebra e tamanho do apelido |
| `src/ui/screens/Search.tsx` + `src/ui/search/{Waiting,TipsPanel,Found,search.css}` (novos) | A rota `/buscar` |
| `src/ui/versus/NameStamp.tsx` (novo) | O apelido em carimbo, que a etapa 4 também usa |
| `src/ui/{useWakeLock,useDocumentTitle}.ts` (novos) | Tela acesa e título da aba |
| `public/bandeiras/*.svg` (novos), `LICENSES.md` | Bandeiras |
| `src/app/{router.ts,App.tsx,queue-api.ts,reload-once.ts}` | Rota, porta da fila, recarga única |
| `src/ui/screens/{PlayOnline,RoomGate}.tsx`, `src/model/{session,storage,sound}.ts`, `src/sound/synth.ts` | Mudanças no que existe |

---

### Task 1: Intenção, id do navegador e textos

**Files:**
- Create: `src/model/queue-intent.ts`, `src/model/queue-copy.ts`
- Modify: `src/model/storage.ts`, `src/app/router.ts`
- Test: `test/model/queue-intent.test.ts`, `test/model/storage.test.ts`, `test/ui/router.test.tsx`

**Interfaces — Produces:**

```ts
// queue-intent.ts (estado do módulo, em memória)
export type QueueNotice = 'NO_SHOW';
export function requestSearch(intent: { fresh: boolean; notice?: QueueNotice }): void
/** `true` uma vez só, no primeiro `enter` depois de um toque; depois, e numa página recarregada, `false`. */
export function takeFresh(): boolean
export function currentNotice(): QueueNotice | null
export function forgetIntent(): void                         // testes e saída da tela
// storage.ts: chave `coringa:navegador`, 32 hexadecimais; valor inválido é refeito
export function loadBrowserId(store: KeyValueStore, randomBytes: (n: number) => Uint8Array): string
// router.ts
Route |= { name: 'search' }                                  // '/buscar'
// queue-copy.ts
export type WaitStage = 'searching' | 'slow';
export const SLOW_AT_MS = 30_000;
export function waitStage(elapsedMs: number): WaitStage
export function clockText(ms: number): string                // 12_000 → '0:12'; 175_000 → '2:55'
```

**Textos fechados** (os demais, já no protótipo, vão iguais):

| Situação | Título | Linha |
|---|---|---|
| Espera | Procurando oponente… | |
| 30 s | Procurando oponente… | Está demorando. Pode não haver ninguém agora. |
| `retry` | Procurando oponente… | O oponente não respondeu. Procurando outro… |
| Aviso `NO_SHOW` | Procurando oponente… | O oponente não chegou. Procurando outro… |
| Sem rede | Reconectando… | |
| `TIMEOUT` | Ninguém apareceu desta vez | Você procurou por 3 minutos. |
| `NO_ANSWER` | Você saiu da busca | Você não respondeu a tempo. |
| `FULL` | Muita gente buscando agora | Tente em instantes. |
| `DAY_LIMIT` | A busca atingiu o limite de hoje | Volte mais tarde ou chame um amigo pelo link. |
| `BAD_NICKNAME` | Escolha outro apelido | Este não pode ser usado na busca. |
| `REFUSED` | Não deu para buscar agora | Tente de novo em instantes. |

`connecting` mostra a tela de espera inteira, com o relógio em 0:00. Uma linha por vez: o aviso (`retry` ou `NO_SHOW`) vale por 8 s e só então dá
lugar à dos 30 s, se ela já couber. O destaque de "Sair e treinar" aos 30 s não espera o aviso.

- [ ] **Step 1: Testes que falham:** `requestSearch({ fresh: true })` faz `takeFresh()` dar `true` e depois `false`; sem pedido, `false`;
  `loadBrowserId` devolve o mesmo valor em duas leituras, casa `/^[0-9a-f]{32}$/` e refaz `'x'`; `parseRoute('/buscar')` é
  `{ name: 'search' }`; `waitStage(29_999)` é `'searching'` e `waitStage(30_000)` é `'slow'`; `clockText(175_000)` é `'2:55'`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/queue-intent.test.ts test/model/storage.test.ts test/ui/router.test.tsx` → FAIL.
- [ ] **Step 3: Implementar.** O sorteio vem de `crypto.getRandomValues` na casca, e não de `randomUUID`, que não existe em `http://` na rede local.
- [ ] **Step 4:** o mesmo comando → PASS. **Step 5: Commit** `feat(web): rota /buscar, textos e intenção da busca`.

---

### Task 2: `QueueSession`

**Files:**
- Create: `src/model/queue-session.ts`, `src/app/queue-api.ts`
- Test: `test/model/queue-session.test.ts`

**Interfaces:**
- Consumes: `QueueClientMessage`, `QueueServerMessage`, `QueuePlayer`, `QueueEndReason`, `CLOSE`, `PING_INTERVAL_MS`, `PONG_TIMEOUT_MS`,
  `RECONNECT_DELAYS_MS`, `SLOW_RETRY_MS` (protocolo); `takeFresh` (Task 1).
- Produces:

```ts
export type QueueSnapshot =
  | { kind: 'connecting' }                                    // antes do primeiro `waiting`
  | { kind: 'reconnecting' }
  | { kind: 'waiting'; since: number; endsAt: number; retry: boolean }     // já no relógio local
  | { kind: 'found'; match: string; me: QueuePlayer; opponent: QueuePlayer; deadlineAt: number; confirmed: boolean }
  | { kind: 'seat'; code: string; token: string; playerId: PlayerId; nickname: string }
  | { kind: 'ended'; reason: QueueEndReason }
  | { kind: 'stopped'; reason: 'OTHER_TAB' | 'PROTOCOL' | 'LIMITED' | 'REFUSED' };
export interface QueueSocket { send(data: string): void; close(): void; onopen: (() => void) | null;
  onmessage: ((data: unknown) => void) | null; onclose: ((code: number) => void) | null }
export interface QueueSessionDeps {
  open(): QueueSocket; now(): number; setTimer(fn: () => void, ms: number): unknown; clearTimer(handle: unknown): void;
  random(): number; takeFresh(): boolean;
}
export class QueueSession {
  constructor(deps: QueueSessionDeps, player: { nickname: string; look?: Look; browser: string })
  subscribe(listener: () => void): () => void
  snapshot(): QueueSnapshot
  confirm(): void                                             // só vale em `found`, uma vez
  restart(): void                                             // depois de `ended` ou `stopped`
  wake(): void                                                // aba à vista ou rede de volta
  dispose(): void                                             // fecha o socket e apaga os timers
}
// queue-api.ts
export interface QueueApi { connect(player: { nickname: string; look?: Look }): QueueSession }
export function createQueueApi(options: { store: KeyValueStore; server?: string }): QueueApi
```

- [ ] **Step 1: Testes que falham**, com socket e timers falsos no próprio arquivo:
  - `enter` só sai no `onopen`, com `protocol: PROTOCOL_VERSION` e o `fresh` de `takeFresh()`; a reconexão manda `fresh: false`.
  - `relógio`: `waiting` com `serverNow` 5 s à frente do relógio local dá `since` e `endsAt` locais corrigidos em 5 s; o mesmo no `found`.
  - `par`: `found` → `confirm()` manda `{ t: 'confirm', match }` uma vez e vira `confirmed: true`; a segunda chamada não manda nada.
  - `o par falha`: `waiting` com `retry: true` depois do `found` → `kind: 'waiting'`, `retry: true`.
  - `cai com o par formado`: `onclose(1006)` em `found` → `reconnecting`, nunca `found`; `confirm()` ali não manda nada.
  - `assento`: `seat` seguido de `onclose(1000)` continua `seat`. `ended` seguido de `onclose(1000)` continua `ended`, sem reconectar.
  - `fechamentos`: 4009 → `OTHER_TAB`; 4001 → `PROTOCOL`; 4029 → `LIMITED`; 4003, 1000 sem mensagem antes e qualquer outro de
    `FINAL_CLOSE_CODES` → `REFUSED`; 1006 e 4008 reconectam com `RECONNECT_DELAYS_MS`; 1008 espera `SLOW_RETRY_MS`.
  - `ping` a cada 15 s; o texto `pong` não muda o retrato; `wake()` sem `pong` em 2 s derruba o socket e reconecta.
  - `mensagem desconhecida ou JSON quebrado` é ignorada.
  - `dispose()` fecha o socket, não deixa timer e não avisa mais ninguém.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/queue-session.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Não reaproveite o `RoomClient`: ele carrega `ack`, `seq` e token. O endereço é `/api/queue/ws`, sem parâmetro.
- [ ] **Step 4:** o mesmo comando → PASS. **Step 5: Commit** `feat(web): conexão com a fila da busca`.

---

### Task 3: As dicas

**Files:**
- Create: `src/model/search-tips.ts`, `src/ui/search/TipsPanel.tsx`
- Test: `test/model/search-tips.test.ts`, `test/ui/tips-panel.test.tsx`

**Interfaces — Produces:**

```ts
export type TipFigure = Rank | FaceKind | 'WILD' | 'SHIELD' | 'SWORD';
export interface SearchTip { id: string; name: string; when?: string; text: string; cards: readonly TipFigure[] }
export const SEARCH_TIPS: readonly SearchTip[]
export function shuffleTips(tips: readonly SearchTip[], random: () => number): SearchTip[]
export const TIP_MS = 8_000;
export function TipsPanel(props: { look: Look; reduced: boolean; random?: () => number }): ReactNode
```

- [ ] **Step 1: Testes que falham, do modelo:**
  - as sete combinações saem de `SPECIALS_GUIDE_SECTIONS`: `name`, `when`, `effect` e `cards` iguais aos de lá, sem cópia do texto. A única
    exceção é a Defesa Absoluta, cortada em "…só o Ataque Absoluto fura.";
  - ids únicos; nenhum texto passa de 160 caracteres; o sorteio devolve todas uma vez;
  - os números das outras são os do motor, jogando a situação com as funções dele, e não relendo constante: 2 J dão × 3 e 2 Q dão × 3; no
    máximo 4 J nos Bônus; quadra soma o valor mais uma vez; quina abre o Slot; 2 K na Guarda ligam a cura; limite de 4 especiais na mão;
    Defender dobra a Defesa base; a 3ª numérica recolhida ergue o Mausoléu temporário.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3: Implementar** com os textos aprovados do vetor `DICAS`, letra por letra. **Compra extra:** só entra se `RULES_VERSION` da `main` já for
  20 ou mais quando esta tarefa rodar; se não for, fique com 24 dicas e registre a pendência no PR.
- [ ] **Step 4: Testes que falham, do painel:** troca aos 8 s; as setas trocam na hora e zeram os 8 s; com o ponteiro ou o foco dentro do painel,
  não troca; não há `aria-live`; com `reduced`, a barra não anima e a troca continua; as cartas ficam dentro de um `LooksProvider` com o `look`.
- [ ] **Step 5: Implementar `TipsPanel`** e rodar os dois arquivos → PASS. As cartas são as da mesa (`Card`), com `aria-hidden`: o nome já diz tudo.
- [ ] **Step 6: Commit** `feat(web): dicas do jogo na espera`.

---

### Task 4: A espera

**Files:**
- Create: `src/ui/screens/Search.tsx`, `src/ui/search/Waiting.tsx`, `src/ui/search/search.css`, `src/ui/useWakeLock.ts`, `src/app/reload-once.ts`
- Modify: `src/app/App.tsx`, `src/ui/screens/PlayOnline.tsx`, `src/ui/screens/RoomGate.tsx` (só passa a usar o `reload-once.ts`)
- Test: `test/ui/search.test.tsx`, `test/ui/play-online.test.tsx`

**Interfaces:**
- Consumes: Tasks 1, 2 e 3.
- Produces:

```ts
export interface SearchProps { queue: QueueApi; store: KeyValueStore; reload?: () => void; marks?: KeyValueStore }
export function Search(props: SearchProps): ReactNode
AppProps.queue?: QueueApi                                     // os testes trocam
export function useWakeLock(active: boolean): void            // pede de novo ao voltar à aba; sem suporte ou recusado, silêncio
export function reloadOnce(marks: KeyValueStore | null, reload: () => void): void   // sai do RoomGate, com o teste dela
```

- [ ] **Step 1: Testes que falham, de `/jogar`:** o apelido fica no alto e serve à busca e à criação; "Buscar" sem apelido mostra `NICKNAME_ERROR` e não
  navega; com apelido, salva, chama `requestSearch({ fresh: true })` e vai a `/buscar`; "Seu país e estado aparecem para o oponente" está à
  vista; "Primeira vez? Aprenda jogando" só aparece com `loadTutorialState` nulo e leva a `/tutorial`.
- [ ] **Step 2: Testes que falham, da espera** (com um `QueueApi` falso):
  - sem apelido guardado, `/buscar` vira `/jogar` com `replace`, sem abrir conexão;
  - aos 30 s, a linha de demora e o botão "Sair e treinar"; antes dele, só "Cancelar" e os dois links;
  - Cancelar, treinar e chamar um amigo chamam `dispose()` e levam a `/jogar`, `/treinar` e `/jogar`. **Toda saída de `/buscar`**, inclusive as dos
    encerramentos, usa `replace`: depois dela, o Voltar não abre conexão nova;
  - `retry` e o aviso `NO_SHOW` mostram a linha da tabela por 8 s; ela some no `found` seguinte;
  - a aba que volta a ficar à vista e o evento `online` chamam `wake()`; desmontada, não chamam mais;
  - cada `ended` mostra título e linha da tabela; "Buscar de novo" chama `requestSearch({ fresh: true })` e `restart()`; `BAD_NICKNAME` oferece
    "Trocar apelido", que leva a `/jogar`;
  - `OTHER_TAB`: "A busca está aberta em outra aba" e "Usar aqui"; `PROTOCOL`: `reloadOnce`, e depois a tela "Atualize a página" de hoje;
    `LIMITED`: `TOO_MANY` e "Tentar de novo"; `REFUSED`: a linha da tabela, "Tentar de novo" e "Treinar com o bot";
  - `seat`: `saveSeat` com token, assento e apelido, e só então `navigate('/s/<código>', { replace: true })`; o histórico não guarda `/buscar`;
  - desmontar fecha a conexão; em `StrictMode`, uma conexão viva só, e o `fresh` não se perde na primeira montagem;
  - a linha de estado é `role="status"`; o relógio, não.
- [ ] **Step 3:** rodar → FAIL.
- [ ] **Step 4: Implementar.** `Search` por `lazyScreen` no `App`, com `title="Buscar oponente"`. Ao entrar em `waiting`, pedir o pedaço da mesa
  (`import('./RoomGate.tsx')`) e as cenas (`loadScenes`), sem esperar. Visual e medidas da função `espera()` do protótipo; o painel de criar sala perde
  o campo de apelido, que subiu.
- [ ] **Step 5:** `pnpm --filter @coringa/web exec vitest run test/ui/search.test.tsx test/ui/play-online.test.tsx test/ui/room-gate.test.tsx` → PASS.
- [ ] **Step 6: Commit** `feat(web): Buscar oponente em Jogar online e a tela de espera`.

---

### Task 5: "André × Duda"

**Files:**
- Create: `src/ui/search/Found.tsx`, `src/ui/versus/NameStamp.tsx`, `src/ui/useDocumentTitle.ts`, `src/model/place.ts`, `src/model/fit-text.ts`,
  `public/bandeiras/*.svg`
- Modify: `src/ui/screens/Search.tsx`, `src/model/sound.ts`, `src/sound/synth.ts`, `src/dev/audicao.ts`, `LICENSES.md`
- Test: `test/ui/found.test.tsx`, `test/model/place.test.ts`, `test/model/fit-text.test.ts`, `test/model/synth.test.ts`

**Interfaces — Produces:**

```ts
// place.ts
export function countryName(code: string): string | null      // Intl.DisplayNames pt-BR; código inválido → null
export function regionName(place: Place): string | null       // BR: lista própria das 27 siglas; resto: `region`
export function flagUrl(code: string): string | null          // '/bandeiras/br.svg'
// fit-text.ts
export function splitNickname(nickname: string): string[]     // > 11 letras com espaço: 2 linhas, no espaço mais perto do meio
export function fitFontPx(measuredPx: number, boxPx: number, maxPx: number, minPx: number): number
// NameStamp.tsx
export function NameStamp(props: { nickname: string; side: 'me' | 'opponent'; maxPx: number }): ReactNode
// Found.tsx
export function Found(props: { snapshot: Extract<QueueSnapshot, { kind: 'found' }>; now: () => number; reduced: boolean; onConfirm(): void }): ReactNode
// sound.ts
Cue |= 'oponente'
```

- [ ] **Step 1: Testes que falham, dos modelos:** `countryName('BR')` é `'Brasil'`, `countryName('??')` é `null`; `regionName({ country: 'BR', region:
  'Sao Paulo', regionCode: 'SP' })` é `'São Paulo'`; de Portugal, devolve `region`; sem região, `null`; as 27 siglas têm nome;
  `splitNickname('Dona Mariquinha 1974')` são duas linhas, `splitNickname('W'.repeat(20))` é uma; `fitFontPx(400, 200, 68, 16)` é 34, e nunca passa
  de `maxPx` nem desce de `minPx`.
- [ ] **Step 2: Testes que falham, da tela:**
  - título "Oponente encontrado!", os dois apelidos, cada um com a localidade do seu lado; sem `place`, a linha não existe; bandeira que não
    carrega some e o nome do país fica;
  - o botão JOGAR recebe o foco, mostra os segundos de `deadlineAt` e, tocado, chama `onConfirm` uma vez e dá lugar a "Esperando Duda…";
  - a pista `oponente` toca uma vez e a vibração é `[60, 60, 120]`, uma por `match`: o par seguinte toca de novo, um redesenho não;
  - `found` chama `requestLook` com a aparência do oponente (e a sua), uma vez por `match`: a confirmação serve de pré-carga para a mesa;
  - o título da aba vira "Oponente encontrado!" e volta ao de antes ao desmontar;
  - o aviso é lido uma vez só pelo leitor de tela, com os dois apelidos; com `reduced`, nenhuma animação.
- [ ] **Step 3:** rodar → FAIL.
- [ ] **Step 4: Implementar.** Visual e tempos da função `achou()`. O `NameStamp` mede o texto de verdade (`useLayoutEffect`, `ResizeObserver` e
  `document.fonts.ready`), e não por letra. O mínimo de 16 px garante as 20 letras "W" em 360 px; se não garantir, quebre a palavra em duas linhas.
- [ ] **Step 5: Bandeiras.** Copiar as 3×2 do pacote `country-flag-icons` para `public/bandeiras/`, em minúsculas. Antes, abrir o arquivo de licença
  do pacote (esperado: MIT); se não for livre, parar e perguntar ao autor. Registrar pacote, versão e licença em `LICENSES.md`. O pacote não
  vira dependência. São arquivos servidos, nunca importados: o Vite embutiria os pequenos no JavaScript.
- [ ] **Step 6: Som.** Receita `oponente` com as notas do protótipo: dois graves de 130 a 55 Hz e 587, 740, 880 e 1175 Hz. Completar as tabelas por
  pista de `audicao.ts` e `synth.test.ts`.
- [ ] **Step 7:** rodar os quatro arquivos de teste → PASS. **Step 8: Commit** `feat(web): tela do oponente encontrado, com localidade e som`.

---

### Task 6: A sala da busca na web

**Files:**
- Modify: `src/model/session.ts`, `src/ui/screens/RoomGate.tsx`
- Test: `test/ui/room-gate.test.tsx`, `test/model/session.test.ts`

**Interfaces — Produces:** `StopReason |= 'NO_SHOW'`, e `stopReasonFor(4010) === 'NO_SHOW'`.

- [ ] **Step 1: Testes que falham:**
  - `room` em `LOBBY` com `origin: 'QUEUE'` mostra "Preparando a partida…" (`role="status"`), sem "Estou pronto", convite ou "Sair"; sem `origin`, o
    lobby de hoje;
  - fechamento 4010: apaga o assento, chama `requestSearch({ fresh: false, notice: 'NO_SHOW' })` e vai a `/buscar` com `replace`; o `reload` **não** é
    chamado;
  - na partida da busca, o menu não tem "Copiar link da sala", e o painel de fim tem "Buscar outro oponente", que chama
    `requestSearch({ fresh: true })` e vai a `/buscar`; na sala por link, os dois seguem como hoje;
  - um código final desconhecido continua `PROTOCOL`.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. O `PlayTable` já aceita `inviteLink` ausente e `newRoomLabel`: nada muda nele.
- [ ] **Step 4:** rodar → PASS. **Step 5: Commit** `feat(web): a sala da busca abre sem lobby e volta à busca`.

---

### Task 7: E2E, conferência e PR

**Files:**
- Create: `e2e/busca.spec.ts`
- Modify: `playwright.config.ts` (o `testMatch` do projeto `desktop`), `packages/web/CLAUDE.md`, a spec

- [ ] **Step 1: Testes E2E.** O `afterEach` fecha todos os contextos: a fila é uma só, e um resto parearia com o teste seguinte. Um `beforeEach` abre uma
  busca e confere que ela fica esperando; se achar alguém, o teste anterior vazou.
  - `dois desconhecidos`: os dois buscam, veem os apelidos, tocam em Jogar e chegam ao Equipar sem lobby; um desiste, "Buscar outro oponente" volta
    a `/buscar`; o Voltar do navegador depois disso não abre `/buscar`. `axe` na espera, no encontro e em `/jogar`.
  - `uma pessoa cancela`: a outra, que chega depois, continua esperando; o Voltar de quem cancelou não a põe na fila.
  - `um não responde`: quem confirmou lê "O oponente não respondeu. Procurando outro…" depois dos 15 s.
  - `medidas`: `expectNoHorizontalScroll` e nenhuma rolagem vertical em 360×640, 375×667 e 390×844, na espera, aos 30 s e no encontro, este com
    dois apelidos de 20 letras `W`.
- [ ] **Step 2:** rodar só este arquivo com `pnpm e2e` → PASS. O resto fica na CI.
- [ ] **Step 3: Conferência no navegador**, com duas abas anônimas: capturas da espera, dos 30 s, do encontro e do fim da busca, em 390×844 e 1440×900,
  ao lado do protótipo. Ouvir o som do encontro. Mandar as capturas ao autor.
- [ ] **Step 4:** no `CLAUDE.md` da web, só o que o código não mostra: bandeiras em `public/`, nunca importadas; a intenção da busca é em memória
  de propósito; teste que abre `/buscar` precisa fechar o contexto. Na spec, estado "etapa 3 implementada".
- [ ] **Step 5:** advisor, `git push` (o pre-push roda o `pnpm check`) e PR para a `main`. Esperado: `check` e `e2e` verdes, e o smoke dentro de 205 KB.
- [ ] **Step 6:** no PR, para o autor: ouvir o som no celular, conferir a localidade real depois do deploy e escolher o horário divulgado.
