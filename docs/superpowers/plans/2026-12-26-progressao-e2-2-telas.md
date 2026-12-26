# E2 da progressão, entrega 2: as telas de nível e XP

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (execução nesta sessão, como o autor pediu em 26/12/2026). Os passos
> usam `- [ ]`.

**Objetivo:** quem está na conta vê o nível, a patente e o XP que ganhou ou perdeu, sabe antes quanto custa sair e tem o apelido reservado.

**Arquitetura:** a web pergunta tudo a `my_progress()` por um `ProgressStore` (um por controlador da conta, como o `GameHistory`), que guarda a última
resposta e avisa as telas. Nenhuma conta de XP mora na web: curva, limites e valores vêm do banco e de `GET /api/xp`. São dois PRs em sequência: a
**Parte A** (nível e XP) pode ir ao ar a qualquer hora; a **Parte B** (a reserva do apelido) só depois da semente dos apelidos.

**Peças:** React, Vite, Tailwind e CSS próprio; `@supabase/supabase-js` por `AuthPort`; Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§3.1 a §3.6) e o protótipo aprovado em
`docs/superpowers/specs/2026-12-26-progressao-telas-direcoes/` (`montar.mjs` tem a marcação e os textos; `novo.css`, o estilo). O contrato do banco
está no plano `2026-12-25-progressao-e2-1-xp-no-banco.md`.

## Regras que valem em toda tarefa

- Nada do jogo espera pela conta, e o convidado joga tudo. Banco fora do ar nunca trava nem esconde a mesa, o Início ou o fim da partida.
- Sem regra na web: nada de curva, limite ou valor de XP escrito no código. As patentes (nome e nível de entrada) são a única tabela, porque são arte e texto.
- `on: false` esconde todo o XP. `nextLoss: null` quer dizer que sair ainda não custa: valem os textos de hoje.
- JavaScript inicial ≤ 205 KB gzip (hoje 173). A Jornada entra por `lazyScreen`; as insígnias, por `import.meta.glob('…webp', { query: '?url' })`.
- Textos em pt-BR, os do protótipo. Números com `tabular-nums`. Animação só com `translate`, `scale` e `opacity`; com movimento reduzido, nenhuma.
- Identificador de conta nunca em log, mensagem de erro, commit ou diagnóstico.
- Testes locais só os relacionados; a suíte inteira roda no pre-push e na CI. Nenhum teste fala com o projeto real.
- Merge, semente dos apelidos, deploy e `leave_on = 1` só com o sim do autor.

## Foco da revisão

1. **Entrou na conta com a sala aberta.** O assento foi criado como convidado: nada de prometer XP. Tarefa 4.
2. **O aviso de saída que volta sempre.** `appliedAt` vem em microssegundos; passar por `Date` corta e o aviso reaparece. O texto vai de volta como veio. Tarefas 2 e 6.
3. **Resposta de outra conta.** Sair e entrar com outra no meio de um pedido: a resposta velha não pode aparecer. Tarefa 2.
4. **Revanche rápida.** O XP da partida 1 chega com a partida 2 no fim: casa por sala e número, nunca pela "última". Tarefa 4.
5. **Celular baixo.** Com o XP, a Revanche e as saídas seguem à vista em 360 × 640. Tarefas 4 e 7.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `src/model/progress.ts` | Os tipos de `my_progress` e o leitor tolerante |
| `src/model/ranks.ts` | As oito patentes: `RANKS`, `rankOf`, `nextRank` |
| `src/model/game-xp.ts` | O que o fim da partida diz sobre o XP, puro |
| `src/model/progress-copy.ts` | Os textos das telas novas |
| `src/app/progress.ts` | `ProgressStore`: pede, guarda, espera uma partida, cala o aviso |
| `src/app/xp-table.ts` | `fetchXpTable`, de `GET /api/xp` |
| `src/ui/progress-context.ts` | `useProgress()` |
| `src/ui/level/{LevelFrame,LevelBar,LeaveNotice}.tsx`, `level.css`, `frames.ts` | O retrato na insígnia, a barra e o aviso |
| `src/ui/screens/Journey.tsx`, `src/ui/level/journey.css` | A tela `/jornada` |
| `src/ui/table/{XpResult.tsx,xp-result.css,useGameXp.ts}` | O XP na faixa do fim |

---

# Parte A: nível e XP (PR próprio)

### Tarefa 1: o contrato na web e as contas de mentira

**Arquivos:** criar `src/model/progress.ts`, `src/model/ranks.ts`, `src/app/xp-table.ts`; mudar `src/app/account.ts` (`AuthPort`), `src/app/supabase.ts`,
`src/app/room-api.ts`, `test/ui/account-harness.tsx`, `e2e/helpers.ts`. Testes: `test/model/progress.test.ts`, `test/model/ranks.test.ts`, `test/model/xp-table.test.ts`.

**Entrega:**

```ts
// model/progress.ts
export type XpReason = 'WIN' | 'LOSS' | 'LEFT' | 'LEFT_FREE' | 'OPPONENT_LEFT' | 'NO_RESULT' | 'TRAINING';
export type XpPool = 'PEOPLE' | 'GUEST' | 'TRAINING';
export interface XpGame { code: string | null; gameNo: number; endedAt: string; appliedAt: string; reason: XpReason; pool: XpPool; fullXp: number; xp: number; levelBefore: number; levelAfter: number }
export interface Progress { on: boolean; xp: number; level: number; have: number; need: number; nextLoss: number | null; nickname: string | null; nicknameFreeAt: string | null; games: XpGame[]; losses: XpGame[] }
export function parseProgress(value: unknown): Progress | null;
// model/ranks.ts
export type RankId = 'aprendiz' | 'escudeiro' | 'cavaleiro' | 'barao' | 'dama' | 'rei' | 'as' | 'coringa';
export interface Rank { id: RankId; name: string; from: number }
export const RANKS: readonly Rank[];
export function rankOf(level: number): Rank;
export function nextRank(level: number): Rank | null;
// app/account.ts, em AuthPort
progress(): Promise<unknown>;
dismissLosses(until: string): Promise<void>;
// app/xp-table.ts
export function fetchXpTable(origin: string, fetchImpl?: typeof fetch): Promise<XpTable | null>;
// app/room-api.ts, em RoomApi (opcional, como `version`)
xpTable?: () => Promise<XpTable | null>;
```

- [ ] **Teste que falha:** `parseProgress` lê uma resposta inteira; recusa `null`, texto, `level` 0, `need` 0 e número quebrado; uma linha estragada em `games` ou `losses` sai e
  as boas ficam; `appliedAt` volta com os microssegundos intactos. `rankOf`: 1 e 4 → Aprendiz, 5 → Escudeiro, 9 → Escudeiro, 10 → Cavaleiro, 15 → Barão, 20 → Dama, 30 → Rei,
  40 → Ás, 50 e 73 → Coringa; `nextRank(9).name` = Cavaleiro, `nextRank(50)` = `null`. `fetchXpTable`: tabela boa; 503, rede caída e número faltando → `null`.
- [ ] **Ver falhar:** `pnpm --filter @coringa/web exec vitest run test/model/progress.test.ts test/model/ranks.test.ts test/model/xp-table.test.ts`.
- [ ] **Código.** No `supabase.ts`: `client.rpc('my_progress')` e `client.rpc('dismiss_losses', { until })`. No `fakeAccount`: opção `progress?: unknown` (padrão `null`, a conta sem
  resposta), com `auth.progress` devolvendo o valor atual de `fake.progress.current`. No `mockAccount`: opção `progress`, e `rpc/my_progress` responde `200` com ela ou com `null`.
- [ ] **Ver passar** e gravar o commit.

### Tarefa 2: o `ProgressStore`

**Arquivos:** criar `src/app/progress.ts`, `src/ui/progress-context.ts`. Teste: `test/model/progress-store.test.ts`.

**Entrega:**

```ts
export interface ProgressSnapshot { status: 'loading' | 'ready' | 'failed'; progress: Progress | null }
export const GAME_WAITS_MS = [300, 1_200, 2_500, 5_000];
export class ProgressStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => ProgressSnapshot;             // o mesmo objeto enquanto nada muda
  refresh(): Promise<Progress | null>;                      // nunca rejeita
  waitForGame(code: string, gameNo: number, live: () => boolean): Promise<XpGame | null>;
  dismissLosses(until: string): void;
}
export function progressOf(controller: AccountController): ProgressStore;
// ui/progress-context.ts: o XP desligado aparece como 'failed', sem `progress`.
export function useProgress(): ProgressSnapshot & { store: ProgressStore | null };
```

- [ ] **Testes que falham:** a resposta boa vira `ready`; a falha vira `failed` e guarda o progresso anterior; a resposta que chega depois de trocar de conta é jogada fora; duas
  respostas fora de ordem ficam com a do pedido mais novo; `waitForGame` acha a linha por sala (sem ligar para maiúscula) e número na 2ª tentativa, para quando `live()` é falso, e
  devolve `null` no fim das esperas; `dismissLosses` tira as linhas na hora e manda o texto **idêntico** ao recebido (`2026-12-26T01:02:03.123456+00:00`); um pedido pendurado conta
  como falha em 10 s.
- [ ] **Ver falhar**, escrever, ver passar, commit. O limite de tempo é o `limited` do `history.ts`: mover para `src/app/limited.ts` e usar nos dois. Sem a fila do `GameHistory`: o XP não espera a gravação do replay.

### Tarefa 3: o Início e a Jornada

**Arquivos:** criar `src/ui/level/{frames.ts,LevelFrame.tsx,LevelBar.tsx,level.css,journey.css}`, `src/ui/screens/Journey.tsx`, `src/model/progress-copy.ts`; mudar `Home.tsx`,
`MiniCard.tsx`, `UserMenu.tsx`, `menu.css`, `account.css`, `copy.ts`, `router.ts`, `App.tsx`, `scripts/smoke.ts`. Testes: `test/ui/home.test.tsx`, `test/ui/account-menu.test.tsx`,
`test/ui/journey.test.tsx`, `test/ui/level.test.tsx`.

**Entrega:**

```tsx
<LevelFrame level={9} size="medium" plate>{conteúdo}</LevelFrame>   // size: 'corner' | 'medium' | 'large' | 'medal' | 'sample'; decorativo (aria-hidden)
<LevelBar have={320} need={400} from={220} />                        // `from`: onde a barra estava; maior que `have` = perda
MiniCardKind += 'journey'                                            // ♣ e a trilha com a bandeira
rota { name: 'journey' }                                             // /jornada
export default function Journey({ loadTable }: { loadTable?: () => Promise<XpTable | null> })
```

- [ ] **Testes que falham.** Início: o convidado segue com três entradas; quem está na conta tem quatro, na ordem Jogar online, Treinar, Jornada, Opções, com `data-itens="4"`; com o
  nível, o avatar se chama "Sua conta: nível 9, Escudeiro" e mostra a placa; sem resposta, o avatar de hoje. Jornada: "Nível 9", "Escudeiro", "320 de 400 XP", "Faltam 80 XP para o
  nível 10, e você vira Cavaleiro."; no 23, "Faltam 200 XP para o nível 24."; as oito patentes com a atual marcada; as linhas ("Vitória com golpe especial" quando `fullXp` é o
  `special` da tabela, "Você saiu", "O adversário saiu · Partida incompleta não vale XP", "Limite do dia contra convidados"); vazia; "Sem resposta" com "Tentar de novo", que pede de
  novo; sem a tabela, a lista de "Quanto vale" some e a explicação fica; o convidado vê o convite e o botão de entrar. Sem violação séria do axe.
- [ ] **Ver falhar**, escrever (marcação e medidas do protótipo; prefixo `nivel-` no lugar de `px-`), ver passar.
- [ ] `smoke.ts`: a marca da Jornada fora do JavaScript inicial. Commit.

### Tarefa 4: o XP no fim da partida

**Arquivos:** criar `src/model/game-xp.ts`, `src/ui/table/{useGameXp.ts,XpResult.tsx,xp-result.css}`; mudar `storage.ts` (`SeatSession.owner?: string | null`), `PlayOnline.tsx`,
`RoomGate.tsx`, `Search.tsx`, `PlayTable.tsx`, `EndPanel.tsx`. Testes: `test/model/game-xp.test.ts`, `test/model/storage.test.ts`, `test/ui/xp-result.test.tsx`, `test/ui/play-online.test.tsx`.

**Quem ganha XP.** Ao criar, entrar ou buscar, o assento guarda `owner`: a conta de quando o pedido saiu, ou `null` para o convidado. `loadSeat` só devolve os campos que conhece:
sem ler `owner` ali, ele some no primeiro `saveLastSeq`.

| Quem está na conta agora | `owner` do assento | O que aparece |
|---|---|---|
| Ninguém | `null` | O que a partida valeria (`/api/xp`) e "Entrar com Google"; sem a tabela, o convite de hoje |
| Ninguém | uma conta, ou sem o campo | Nada |
| Alguém | a mesma, com `level` no próprio assento | "XP a caminho", a linha, ou "O XP desta partida vai aparecer na sua Jornada." |
| Alguém | a mesma sem `level`, ou sem o campo | "XP a caminho" e a linha; se não vier, nada |
| Alguém | `null` ou outra | "Você entrou na conta com a sala aberta: as partidas dela não valem XP. Numa sala nova, já valem." (a frase do protótipo prometia a próxima, mas a revanche segue no mesmo assento) |

**Entrega:**

```ts
export type GameXp =
  | { kind: 'waiting' } | { kind: 'late' } | { kind: 'midway' }
  | { kind: 'guest'; worth: number }
  | { kind: 'line'; line: XpGame; have: number; need: number };
export type SeatOwnership = 'mine' | 'unproven' | 'other';
export function ownershipOf(account: string | null, owner: string | null | undefined, level: number | undefined): SeatOwnership;
export function xpNote(line: XpGame, outcome: Outcome, opponent: string): string | null;
```

- [ ] **Testes que falham:** a tabela acima, linha por linha; a espera começa quando a sala vira `FINISHED`, e não quando o painel aparece; o XP da partida 1 não aparece no fim da
  2; "+100 XP" com "Nível 9 · 320 de 400"; "Nível 9!" e "Você virou Cavaleiro!" quando `levelAfter` passa; "−50 XP" com "Sair antes do fim custa XP"; "+40 XP" com o limite dos
  convidados; "0 XP" com o limite da mesma pessoa; "0 XP" com "Partida incompleta não vale XP"; o treino não mostra nada; a linha `LEFT` vista aqui é calada, mas só se for a mais velha
  por ver.
- [ ] **Ver falhar**, escrever, ver passar. O `EndPanel` ganha `xp?: ReactNode`, entre o carimbo e a história, e `data-xp` na faixa, que liga as medidas do celular baixo. Commit.

### Tarefa 5: a abertura com o nível

**Arquivos:** `src/model/opening.ts` (`OpeningSide.level?: number`, `openingLine`), `Opening.tsx`, `opening.css`, `RoomGate.tsx` (`openingSides`). Testes: `test/model/opening.test.ts`, `test/ui/opening.test.tsx`.

- [ ] **Testes que falham:** com `level`, o lado mostra "Escudeiro, nível 9" e a linha do deck embaixo; sem ele, só o deck, como hoje; a frase do leitor de tela diz "Bia, Escudeiro, nível 9, deck Cordel".
- [ ] Ver falhar, escrever, ver passar, commit.

### Tarefa 6: o custo de desistir e o aviso a quem saiu

**Arquivos:** criar `src/ui/level/LeaveNotice.tsx`; mudar `PlayTable.tsx`, `ConfirmDialog.tsx` (`text: ReactNode`), `GameMenu.tsx` (`concedeWarning?: ReactNode`), `Home.tsx`, `App.tsx` (`Home` recebe `covered`, a abertura do jogo por cima).
Testes: `test/ui/end-and-menu.test.tsx`, `test/ui/leave-notice.test.tsx`.

- [ ] **Testes que falham, Desistir:** `nextLoss` 50 → "Você perde a partida por W.O. e 50 de XP."; 100 e 150 → com a frase do protótipo; outro número → só a primeira frase; `null` ou assento de
  convidado → o texto de hoje; sem resposta nenhuma → "Você perde a partida por W.O. e pode perder XP."; abrir o menu pergunta de novo.
- [ ] **Testes que falham, aviso:** uma saída e duas, com o total, o nível de agora e o que caiu; "Entendi" e o Esc calam com o `appliedAt` da mais nova, sem mexer no texto; não abre com a
  abertura do jogo por cima; não abre sem perda.
- [ ] Ver falhar, escrever, ver passar, commit.

### Tarefa 7: conferir de ponta a ponta e abrir o PR

- [ ] `e2e/nivel.spec.ts`: Início e Jornada em 360 × 640, 390 × 844 e 1366 × 768 (sem rolagem lateral, os quatro itens à vista, axe limpo, console limpo); o aviso de saída, calado de vez; uma
  partida online até a desistência, com o XP chegando na segunda pergunta e a Revanche e as saídas à vista em 360 × 640.
- [ ] Fotos das telas de verdade ao lado do protótipo. `/privacidade`: conferir que o texto segue verdadeiro (o assento guarda, no navegador, de que conta é).
- [ ] Orçamento do JavaScript inicial pelo `smoke`. Advisor. Push e PR.

---

# Parte B: a reserva do apelido (PR próprio, depois da A)

**Trava:** este PR não entra na `main` antes de (1) conferir as palavras barradas nos apelidos que já existem e (2) rodar `select private.seed_nicknames()`, os dois com o sim do autor. Ele publica a `main` por conta própria: entrar é ir ao ar.

### Tarefa 8: a reserva

**Arquivos:** criar `src/model/nickname-claim.ts`, `src/ui/useNicknameClaim.ts`; mudar `room-api.ts` (`claim?`), `PlayOnline.tsx`, `RoomGate.tsx`, `progress-copy.ts`. Testes: `test/model/nickname-claim.test.ts`, `test/ui/play-online.test.tsx`, `test/ui/room-gate.test.tsx`.

```ts
export type Claim =
  | { kind: 'play'; nickname: string }                               // é o confirmado, acabou de ser reservado, ou não há como reservar agora
  | { kind: 'refused'; reason: 'TAKEN' | 'TOO_SOON' | 'BLOCKED' | 'INVALID'; until?: string }
  | { kind: 'kept'; nickname: string };                              // o banco não respondeu: segue com o confirmado
export function claimNickname(typed: string, confirmed: string | null, ask: (nickname: string) => Promise<NicknameResponse>): Promise<Claim>;
```

- São três os lugares que gravam o apelido: buscar e criar (`PlayOnline`) e entrar por link (`RoomGate`). O `#exchange` e o `sync` não o levam (`browserChoices` o deixa de fora).
- "Confirmado" é o `nickname` de `my_progress` ou o da última reserva; nunca o `account.nickname`, que é a cópia nos dados da pessoa e pode ter perdido o dono na semente.
- A reserva vem antes de criar, entrar ou buscar, e espera no máximo 2 s. Entrar por link passa por `info`, reserva e `join`, no mesmo limite de 60 por minuto.

- [ ] **Testes que falham:** o confirmado não pergunta de novo; o novo pergunta e grava a cópia; `TAKEN`, `TOO_SOON` (com a data) e `BLOCKED` ficam no campo, com o foco, e nada é criado; banco fora com
  um confirmado → o campo volta a ele e o aviso diz "Você joga como Bia"; banco fora sem confirmado → joga com o digitado, sem dizer que é dele; o convidado não pergunta nada.
- [ ] Ver falhar, escrever, ver passar. `packages/web/CLAUDE.md` (o apelido sai da regra do `useKeep`) e `/privacidade` (o apelido solto fica guardado 30 dias). Commit.

### Tarefa 9: conferir e abrir o PR

- [ ] E2E no `conta.spec.ts`: recusado, trocado há pouco e banco fora, em 360 × 640. Advisor. PR com a trava escrita no corpo.

---

# A virada (só com o autor)

1. Palavras barradas nos apelidos da semente, lidas sem copiar nada para fora do banco.
2. `select private.seed_nicknames()`.
3. Merge das Partes A e B e `pnpm deploy:server`, na pasta principal.
4. Uma partida online até o fim, com a conta; conferir o XP na tela e em `xp_log`.
5. `leave_on = 1`, com a cópia de antes e a de depois.
