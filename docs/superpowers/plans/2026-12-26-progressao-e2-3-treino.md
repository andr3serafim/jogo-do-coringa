# E2 da progressão, entrega 3: o XP do treino

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta e vence o bot no treino ganha 10, 20 ou 40 de XP, até 100 por dia, e vê isso no fim da partida.

**Arquitetura:** só a web muda, num PR. O banco já tem tudo desde a entrega 1: `record_training(id, level)` está no ar, testada, com os valores, o teto e a
hora do banco. A web a chama no instante em que a partida acaba, pelo `ProgressStore`, e pergunta o nível de novo. Sem migração, sem servidor e sem
cópia do banco.

**Peças:** React, `@supabase/supabase-js` por `AuthPort`, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§3.1, §3.2, §3.6 e E2 no §15.3). O contrato do banco está em
`2026-12-25-progressao-e2-1-xp-no-banco.md`; as telas, em `2026-12-26-progressao-e2-2-telas.md`.

## O que o autor decide

O protótipo aprovado não mostrava o treino. O autor aprovou as sete em 26/12/2026, como recomendadas.

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | O que aparece ao vencer o bot | O mesmo do online: "+40 XP", o nível e a barra; ao subir de nível, a insígnia | Uma coisa só para aprender |
| 2 | Ao perder ou desistir | Nada, como hoje | Derrota no treino vale 0, e um "0 XP" a cada derrota desanima |
| 3 | Com o limite do dia gasto | "0 XP" e "Você chegou ao limite de hoje no treino" | Sem isso, parece defeito |
| 4 | Sem internet no fim do treino | Tenta três vezes (sem rede, uns 7 segundos; com ela travada, até uns 40) e diz: "Não deu para registrar o XP deste treino." Esse XP se perde | Guardar para depois pede uma fila no navegador, por no máximo 40 de XP |
| 5 | O que a Jornada explica | Mais uma frase em "Quanto vale": "No treino, só a vitória vale, e o bot mais difícil paga mais. São até 100 XP por dia." | Os valores 10, 20 e 40 moram no banco: escritos na tela, ficariam errados no dia em que mudassem |
| 6 | A Jornada de quem ainda não tem partida | "Nenhuma ainda. Jogue online até o fim, ou vença no treino, e o XP aparece aqui." | O texto de hoje só fala do online |
| 7 | A `/privacidade` | "De cada vitória no treino que vale XP, guardamos o dia, a hora e quanto ela valeu." | Hoje ela só fala das partidas online |

**Já decidido, não se reabre:** os valores, o teto e a derrota sem XP (§3.1 e §3.2); o tutorial não vale; o servidor não confere o treino (§12.6); o
convidado segue com o convite de hoje, sem número (decisão 7 da entrega 1).

**Não entra:** o XP nos botões de nível do bot (pediria migração e servidor); fila de treinos sem internet; mostrar o nível do bot na lista da Jornada.

**Efeito para saber:** cada treino vencido ocupa uma das 10 linhas de "Últimas partidas". Dez vitórias no Fácil tiram as online da lista, mas não o XP delas.

## Regras que valem em toda tarefa

- Nada espera pelo banco: a mesa, a Revanche e a saída funcionam na hora.
- Nenhum valor de XP no código. O limite de 100 aparece só em texto, como o dos convidados já aparece.
- Só vale vitória (`result.winner === me`) com `cause === 'NORMAL'`, no treino, fora do tutorial e com alguém na conta.
- Identificador de conta nunca em log, erro ou commit. Nenhum teste fala com o projeto real.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é do pre-push e da CI.
- Merge e deploy só com o sim do autor.

## Foco da revisão

1. **O tutorial passa por treino.** Ele também entrega `training` à mesa: olhar só isso daria XP a ele. Tarefa 3.
2. **Pagar duas vezes.** O pedido que estourou o tempo pode já ter pago. O `id` nasce antes da primeira tentativa e é o mesmo em todas. Tarefa 2.
3. **Pagar à conta errada.** O banco paga a quem estiver na conta naquele instante. Trocou de conta entre as tentativas: para, e a volta à primeira conta não repete. Tarefa 2.
4. **Promessa falsa.** "Vai aparecer na sua Jornada" só depois de o banco confirmar um XP maior que zero. Online o servidor guarda o recibo; aqui, ninguém. Tarefa 2.
5. **Zero tem dois sentidos.** O banco responde `{ xp: 0 }` com o limite gasto e com o XP desligado, sem gravar linha. Só `on` os separa. Tarefa 2.

## Arquivos

| Arquivo, em `packages/web` | O que muda |
|---|---|
| `src/app/account.ts`, `src/app/supabase.ts` | `AuthPort.recordTraining` |
| `src/model/progress.ts` | `parseTrainingXp` |
| `src/app/progress.ts` | `ProgressStore.recordTraining` |
| `src/model/game-xp.ts`, `src/ui/table/XpResult.tsx` | Os estados `capped` e `lost` |
| `src/ui/table/useTrainingXp.ts` (novo), `PlayTable.tsx` | O XP do treino no fim. O `useGameXp` não muda: ele acha a partida pelo código da sala, que no treino é `null` |
| `src/model/progress-copy.ts`, `Journey.tsx`, `Privacy.tsx` | Os textos das decisões 3 a 7 |
| `test/ui/account-harness.tsx`, `e2e/helpers.ts` | O banco de mentira responde ao treino |

---

### Tarefa 1: o pedido ao banco

**Arquivos:** `src/app/account.ts`, `src/app/supabase.ts`, `src/model/progress.ts`, `test/ui/account-harness.tsx`, `e2e/helpers.ts`. Teste: `test/model/progress.test.ts`.

**Entrega:**

```ts
// AuthPort. Repetir o mesmo `id` não paga de novo. A resposta vem por validar.
recordTraining(id: string, level: TrainingLevel): Promise<unknown>;
// O XP que entrou; `null` se a resposta não dá para ler.
export function parseTrainingXp(value: unknown): number | null;
```

- [ ] **Teste que falha:** `parseTrainingXp` devolve 40 para `{ xp: 40 }` e 0 para `{ xp: 0 }`; `null` para `null`, `{}`, `{ xp: '40' }`, `{ xp: -1 }` e `{ xp: 1.5 }`.
- [ ] Ver falhar, escrever, ver passar. No `supabase.ts`: `client.rpc('record_training', { id, level })`, com `check` e o `data` de volta.
- [ ] Contas de mentira: `fakeAccount` ganha `recordTraining` (padrão `{ xp: 0 }`); `mockAccount` ganha `training?: () => object` e a rota `/rest/v1/rpc/record_training`. Commit.

### Tarefa 2: registrar, sem pagar duas vezes nem à conta errada

**Arquivos:** `src/app/progress.ts`. Teste: `test/model/progress-store.test.ts`.

**Usa:** `recordTraining` e `parseTrainingXp`, da Tarefa 1. **Entrega:**

```ts
export const TRAINING_WAITS_MS: readonly number[] = [0, 2_000, 5_000];
export type TrainingAnswer =
  | { kind: 'line'; line: XpGame; progress: Progress }
  | { kind: 'capped'; progress: Progress }   // o limite do dia acabou
  | { kind: 'late' }                         // entrou, mas o nível não veio
  | { kind: 'failed' }                       // não entrou
  | { kind: 'off' };                         // XP desligado, ou não dá para saber
recordTraining(id: string, level: TrainingLevel): Promise<TrainingAnswer>;
```

Uma promessa por `id`, num mapa que a troca de conta não esvazia. O dono é o de quando o método foi chamado, conferido antes de cada tentativa e **dentro** do `run`. Cada
pedido passa pelo `limited`. Depois da resposta, um `refresh()`, e lê-se o `getSnapshot()`:

| O banco deu | O `refresh` | Resposta |
|---|---|---|
| mais que 0 | respondeu, e a linha `TRAINING` mais nova tem esse `xp` | `line` |
| mais que 0 | falhou, ou a linha não bate | `late` |
| 0 | há `progress` com `on: true`, mesmo o de antes | `capped` |
| 0 | `on: false`, ou nenhum `progress` | `off` |
| nada, nas três vezes | não pergunta | `failed` |

- [ ] **Testes que falham:** a tabela, linha por linha; duas falhas e um acerto pagam uma vez, com o mesmo `id` nos três pedidos; resposta ilegível conta como falha; chamar duas vezes com o mesmo
  `id` faz um pedido só; trocar de conta durante a espera não faz outro pedido e devolve `failed`; voltar à primeira conta e chamar com o mesmo `id` não pede de novo.
- [ ] Ver falhar, escrever, ver passar, commit.

### Tarefa 3: o XP no fim do treino

**Arquivos:** criar `src/ui/table/useTrainingXp.ts`; mudar `src/model/game-xp.ts`, `src/model/progress-copy.ts`, `XpResult.tsx`, `PlayTable.tsx`. Testes: `test/model/game-xp.test.ts`, `test/ui/training-xp.test.tsx`
(novo), `test/ui/game-xp.test.tsx`.

**Entrega:**

```ts
// GameXp ganha:
  | { kind: 'capped'; level: number; have: number; need: number }
  | { kind: 'lost' }
// `level`: `undefined` online e no tutorial. `gameId`: o da partida guardada (`useRecordPastGame`), que só existe com alguém na conta.
export function useTrainingXp(
  snapshot: SessionSnapshot,
  options: { me: PlayerId; level: TrainingLevel | undefined; gameId: string | null },
): GameXp | null;
```

O `id` do treino é o da partida guardada: tem o formato que o banco pede e é sorteado uma vez por partida. O gancho lembra de que conta e de que `id` é a resposta, e só a mostra se os
dois ainda valem. Enquanto ela não vem, `waiting`. Na `PlayTable`: `gameXp ?? trainingXp`, com `level: tutorial ? undefined : training`.

- [ ] **Testes que falham, modelo:** `xpNote` da linha `TRAINING` que entrou inteira é `null`; da que entrou em parte (30 de 40), "Você chegou ao limite de hoje no treino".
- [ ] **Testes que falham, mesa:** vitória mostra "XP a caminho" e depois "+40 XP" com o nível; o pedido sai no `FINISHED`, antes de o painel abrir, com o nível do bot e o `id` da partida guardada; subir de
  nível mostra "Nível 9!", e ao entrar numa patente, "Você virou Cavaleiro!"; `capped` mostra "0 XP" e a nota; `lost` mostra "Não deu para registrar o XP deste treino."; a Revanche rápida não mostra o XP da partida 1 no fim da 2; no `StrictMode`, um pedido só.
- [ ] **Testes que falham, quando não vale:** derrota, desistência, tutorial vencido e convidado não pedem nada nem mostram a caixa; o convidado segue com o convite de hoje. O teste "o treino não mostra nem pergunta nada",
  de `game-xp.test.tsx`, vira estes casos.
- [ ] Ver falhar, escrever, ver passar, commit.

### Tarefa 4: os textos, a conferência e o PR

**Arquivos:** `progress-copy.ts`, `Journey.tsx`, `Privacy.tsx`, `packages/web/CLAUDE.md`, a spec (§15.3 e o estado no topo), `e2e/nivel.spec.ts`. Testes: `test/ui/journey.test.tsx` e `test/ui/sign-in.test.tsx` (a `/privacidade`).

- [ ] **Testes que falham:** os textos das decisões 5, 6 e 7, como o autor os aprovar. Ver falhar, escrever, ver passar.
- [ ] `packages/web/CLAUDE.md`, "Nível e XP": o treino é o único XP que a web declara; o `id` é o da partida guardada; o tutorial não vale. Na spec: as entregas 1 e 2 no ar, e a 3 com este plano.
- [ ] **E2E em 360 × 640:** vencer um treino pela interface (`playUntil`, com `nivel=facil&vida=300` e semente fixa) e conferir "+10 XP", a Revanche e as saídas à vista, sem rolagem lateral, com axe e console limpos. A
  semente sai de até 10 tentativas locais. Se nenhuma vencer em 100 segundos, este teste não entra: o painel com XP em 360 × 640 já é provado no online, que tem uma saída a mais, e fica a foto conferida à mão.
- [ ] Fotos do fim do treino (ganhou, limite e falha) para o autor. Orçamento do JavaScript inicial pelo `smoke`. Advisor. Push e PR.

## Depois do PR, só com o sim do autor

1. Mesclar com `check` e `e2e` verdes, e publicar.
2. O autor vence um treino no Fácil, no site de verdade, com a conta. Confere-se no banco, só lendo: uma linha `TRAINING` de 10 de XP e o total 10 maior.
