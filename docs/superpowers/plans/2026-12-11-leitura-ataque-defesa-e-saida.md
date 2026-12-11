# Leitura de ataque e defesa, quadra explicada e saída ao cemitério — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ataque e Defesa se leem de relance (selos com cor e palavra), a quadra se explica sozinha (selo com figura + balão), e a carta
que sai da fileira vai ao cemitério à vista (voo em curva, véu escuro, poeira e morcegos).

**Architecture:** Parte 1 (tarefas 1–3) é só a coluna do total em `Row.tsx` e as figuras de `icons.tsx`. Parte 2 (tarefas 4–7) estende o
caminho que já existe para as cartas que saem: a linha do tempo dá à saída de fileira uma batida própria (`model/timeline.ts`), o
movimento puro diz quais cartas voam em curva e quando o véu sobe (`model/table-motion.ts`, `model/exit-curve.ts`), e a camada de efeitos
desenha o voo (`Leaving.tsx`) e o véu (`ExitVeil.tsx`).

**Tech Stack:** React 19 + Tailwind 4 (`packages/web`), Web Animations API (`element.animate`), Vitest + Testing Library, Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-12-11-leitura-ataque-defesa-design.md` (seções 1–4; canvas: https://claude.ai/artifact/8Ae5VXjFGNsQ8hL696dcB8,
quadros "A — Identidade forte" e "Saída final").

## Global Constraints

- Textos, comentários e mensagens de commit em pt-BR; identificadores em inglês.
- Só `packages/web`. Nada no motor, nada nas partidas de referência, `RULES_VERSION` intocado.
- `TABLE_MOTION.exitMs` (360) **não muda**: `Moment.tsx` e `landingsOf` dependem dele. Os tempos da saída de fileira são constantes novas.
- Cores pelos tokens: `--color-vermelho` #b8261c, `--color-azul` #2f5fb0, `--color-ouro` #f5c238, `--color-tinta` #17120f, `--color-papel` #f1f0ea.
  O azul nunca como cor de texto (só fundo e desenho).
- Na mesa, sem `filter` e sem sombra com desfoque em elementos que ficam parados; o único desfoque permitido é o `backdrop-filter: blur(1px)`
  do véu, e só se passar na medição da tarefa 7.
- Movimento reduzido: sem voo, sem sopro, sem morcegos, sem poeira; fica a cor e o esmaecer.
- Partículas vivas na mesa ≤ 60 (§11 do sub-projeto 6).
- Nível do `check-level`: completo (mexe em `src/model` e `src/ui/anim`). Antes do push: `pnpm check`. Nunca `--no-verify`.

## Review Focus

- Movimento reduzido no meio da saída de fileira: o véu aparece sem desfoque, a carta esmaece no lugar, nenhum morcego nasce.
- Pulo (`cut`) ou `resync` no meio do voo: véu, cópias, morcegos e poeira somem na hora, e a carta de verdade volta a aparecer.
- Corrida com teto (`decisionPending` ou `catchUp`): o voo encolhe junto com a batida e nunca passa do fim dela.
- Reconexão (não ao vivo, `leaving` vazio): nenhum véu, nenhum voo.
- Guarda de 4 K quebrada e duas saídas de fileira na mesma corrida: partículas ≤ 60.

---

## Parte 1 — A leitura do total e a quadra

### Task 1: O selo do total (Ataque vermelho, Defesa azul, com a palavra)

**Files:**
- Modify: `packages/web/src/ui/table/Row.tsx` (coluna do total, linhas ~207–229; as vagas, ~190–199)
- Modify: `packages/web/src/styles.css` (classes `.selo-total`, `.selo-total--atk`, `.selo-total--def`, `.vaga--atk`, `.vaga--def`)
- Test: `packages/web/test/ui/row-seal.test.tsx` (novo)

**Interfaces:**
- Produces: o selo é um `span` com `data-selo-total="ATK" | "DEF"`, contendo a palavra visível (`data-selo-palavra`), a figura e o
  `[data-total]` de hoje. `data-total` e `data-fileira` continuam onde os testes os procuram.

- [ ] **Step 1: Write the failing test** (`row-seal.test.tsx`, montando a mesa como `table.test.tsx` faz)

```tsx
it('o total do Ataque vem num selo vermelho com a palavra ATAQUE, e o da Defesa num azul com DEFESA', () => {
  const row = screen.getByRole('group', { name: 'Sua fileira de ataque' });
  const seal = row.querySelector('[data-selo-total="ATK"]')!;
  expect(seal).toHaveClass('selo-total--atk');
  expect(seal.querySelector('[data-selo-palavra]')).toHaveTextContent('Ataque');
  expect(seal.querySelector('[data-total]')).not.toBeNull();
  const def = screen.getByRole('group', { name: 'Sua fileira de defesa' }).querySelector('[data-selo-total="DEF"]')!;
  expect(def).toHaveClass('selo-total--def');
  expect(def.querySelector('[data-selo-palavra]')).toHaveTextContent('Defesa');
});
it('a palavra visível substitui o sr-only: o total não é anunciado duas vezes', () => {
  expect(screen.getByRole('group', { name: 'Sua fileira de ataque' }).querySelector('.sr-only')).toBeNull();
});
it('as vagas vazias levam o tracejado da cor da fileira', () => {
  expect(screen.getByRole('group', { name: 'Sua fileira de ataque' }).querySelector('[data-vaga]')).toHaveClass('vaga--atk');
});
```

- [ ] **Step 2: Run it to verify it fails** — `pnpm --filter @coringa/web exec vitest run test/ui/row-seal.test.tsx` → FAIL (sem `data-selo-total`).

- [ ] **Step 3: Implement the seal in `Row.tsx` and `styles.css`**
  - Selo: `CAPTION[kind]` vira a palavra visível (`text-[9px] font-extrabold uppercase tracking-[0.1em]`, em papel); embaixo, figura +
    total. Fundo vermelho (ATK) ou azul (DEF), `border-[1.5px] border-tinta rounded-[6px]`, sombra dura `0 2px 0 var(--color-tinta)`.
  - Largura: cabe nos 66 px do celular e no `pc:w-28`. Se "ATAQUE" não couber a 9 px no celular de 360 px, a palavra vira "ATQ"/"DEF"
    abaixo de `pc` (dois `span`, um `pc:hidden`, outro `hidden pc:inline`).
  - O selo da quadra (hoje `data-quadra`) continua embaixo do selo, por enquanto (a tarefa 3 o troca).
  - Vagas: `vaga--atk` (`border-color: color-mix(in oklab, #ff9682 60%, transparent)`), `vaga--def` (`color-mix(in oklab, #a0beff 65%, transparent)`).

- [ ] **Step 4: Run it and the table suites** — `pnpm --filter @coringa/web exec vitest run test/ui/row-seal.test.tsx test/ui/table.test.tsx test/ui/animation.test.tsx` → PASS.

- [ ] **Step 5: Look at it** — `pnpm dev`, mesa no celular de 360 px e no PC: o selo não estoura a coluna e não empurra a fileira.

- [ ] **Step 6: Commit** — `feat(web): o total de Ataque e Defesa num selo com cor e palavra`

### Task 2: A liderança em ouro discreto na própria figura

**Files:**
- Modify: `packages/web/src/ui/table/icons.tsx` (`RowAttackIcon`, `DefenseIcon`: prop `lead?: boolean`)
- Modify: `packages/web/src/ui/table/Row.tsx` (`LeadFigure`)
- Modify: `packages/web/src/styles.css` (`.lider-total` sai de `LeadFigure`; a classe pode ficar se outro lugar a usa — conferir com grep)
- Test: `packages/web/test/ui/row-seal.test.tsx`

**Interfaces:**
- Consumes: o selo da tarefa 1.
- Produces: `RowAttackIcon({ className, lead })` e `DefenseIcon({ className, marked, lead })`. Com `lead`, a lâmina da espada e o corpo do
  escudo são `var(--color-ouro)` com contorno de tinta, e a cruz do escudo vira tinta. `data-lider` passa a morar no `svg` da figura.

- [ ] **Step 1: Write the failing test**

```tsx
it('quem lidera ganha a figura em ouro, sem medalhão atrás', () => {
  // A mesa no Ataque (ATTACK_MAIN), o seu Ataque maior que o do Bot.
  const lead = screen.getByRole('group', { name: 'Sua fileira de ataque' }).querySelector('[data-lider]')!;
  expect(lead.tagName.toLowerCase()).toBe('svg');
  expect(lead.querySelector('path')).toHaveAttribute('fill', 'var(--color-ouro)');
  expect(document.querySelector('.lider-total')).toBeNull();
});
```

- [ ] **Step 2: Run it to verify it fails** — FAIL (o `data-lider` está no medalhão).

- [ ] **Step 3: Implement** — `LeadFigure` deixa de desenhar o medalhão e passa `lead` à figura; o sopro (`animate` de `scale`/`opacity`)
  e o `data-brilho-lider` vão para a figura. Se o brilho não couber sem o medalhão, ele sai (anotar a decisão no commit). Sem `filter`.
  Se a lâmina em ouro sumir sobre o vermelho do selo, um aro de 1 px de ouro (`stroke`) em volta da figura.

- [ ] **Step 4: Run** — `vitest run test/ui/row-seal.test.tsx test/ui/animation.test.tsx` → PASS, incluindo os testes do sopro
  (`animation.test.tsx` ~2259–2353, que procuram `[data-lider]` e o `animate` nele).

- [ ] **Step 5: Commit** — `feat(web): a liderança em ouro discreto na espada e no escudo`

### Task 3: O selo da quadra com figura, balão e "novo"

**Files:**
- Modify: `packages/web/src/ui/table/icons.tsx` (`QuadIcon`: quatro cartas de papel num disco de ouro, caixa de 24)
- Create: `packages/web/src/ui/table/QuadSeal.tsx` (o botão com a dica e o balão, como `MarkFigure.tsx`)
- Create: `packages/web/src/ui/table/quad-news.ts` (as quadras que acabaram de se formar e ainda não foram vistas)
- Modify: `packages/web/src/model/copy.ts` (`quadSealName`, `quadSealText`)
- Modify: `packages/web/src/ui/table/Row.tsx` (troca o `data-quadra` antigo pelo `QuadSeal`)
- Test: `packages/web/test/model/quad-copy.test.ts` (novo), `packages/web/test/ui/quad-seal.test.tsx` (novo)

**Interfaces:**
- Produces:
  - `quadSealName(value: number, row: 'ATK' | 'DEF'): string` → `"Quadra de 3 · +3 no Ataque"` / `"… na Defesa"`.
  - `quadSealText(value: number, count: number): string` → as três frases do balão, juntas por espaço:
    `"${count} cartas de valor ${value} nesta fileira (4 ou mais iguais formam a quadra). O valor delas soma uma vez ao total. Cada quadra nova dá 1 Ressurreição. Se ficarem menos de 4, a quadra e o bônus somem."`
  - `QuadSeal({ id, value, count, row, fresh, onSeen })`: `button` com `data-quadra={value}`, `aria-label` = nome + texto, `useMarkTip(id, ref)`
    e `TipCard` com `name`/`text` acima; mostra `QuadIcon` + `+{value}` em ouro e, com `fresh`, o `NovoChip`.
  - `useQuadNews(rowKey: string, quads: readonly number[]): { fresh: ReadonlySet<number>; seen: (value: number) => void }`: no primeiro
    desenho nada é novo; um valor que entra em `quads` depois é novo até `seen(value)` (ponteiro entra, toque ou foco); sai de `quads`, sai do conjunto.

- [ ] **Step 1: Write the failing copy test**

```ts
expect(quadSealName(3, 'ATK')).toBe('Quadra de 3 · +3 no Ataque');
expect(quadSealName(7, 'DEF')).toBe('Quadra de 7 · +7 na Defesa');
expect(quadSealText(3, 5)).toMatch(/^5 cartas de valor 3 nesta fileira/);
expect(quadSealText(3, 4)).toContain('Cada quadra nova dá 1 Ressurreição.');
```

- [ ] **Step 2: Write the failing seal tests** (`quad-seal.test.tsx`)
  - `'o selo mostra a figura e +3, e o nome acessível diz a regra'`: `getByRole('button', { name: /Quadra de 3 · \+3 no Ataque/ })`.
  - `'passar o mouse abre a dica; tocar abre o balão'`: mesmos gestos e asserções do teste de `MarkFigure` que já existe.
  - `'a quadra que se forma ganha o novo, que some quando o jogador passa o mouse'`: monta sem quadra, emite um estado com quatro 3
    (`QuadFormed`), `[data-marca-novo]` presente; `pointerEnter` no selo → ausente.
  - `'duas quadras na fileira: dois selos'`.
  - `'a quadra que já estava no primeiro desenho não é nova'`.

- [ ] **Step 3: Run them to verify they fail** — `vitest run test/model/quad-copy.test.ts test/ui/quad-seal.test.tsx` → FAIL.

- [ ] **Step 4: Implement** `quadSealName`/`quadSealText` em `copy.ts`, `useQuadNews` em `quad-news.ts` (um `useRef` com os valores do
  desenho anterior; estado local com o conjunto novo), `QuadIcon`, `QuadSeal`, e a troca em `Row.tsx` (`count` = quantas cartas daquele
  valor há em `counted.attackRow`/`defenseRow`).

- [ ] **Step 5: Run** — os dois testes novos e `test/ui/table.test.tsx test/ui/animation.test.tsx` (o `QuadFormed acende as quatro cartas` segue) → PASS.

- [ ] **Step 6: Commit** — `feat(web): o selo da quadra com figura, balão da regra e novo`

---

## Parte 2 — A carta que sai da fileira vai ao cemitério à vista

### Task 4: A batida da saída de fileira e o que voa em curva

**Files:**
- Modify: `packages/web/src/model/table-motion.ts` (constante `ROW_EXIT`; `Leaving` ganha `curve`; `leavingOf`)
- Modify: `packages/web/src/model/timeline.ts` (duração das batidas de `CardsRemovedFromRow`)
- Test: `packages/web/test/model/table-motion.test.ts`, `packages/web/test/model/timeline.test.ts`

**Interfaces:**
- Produces:
  - `export const ROW_EXIT = { beatMs: 1330, staggerMs: 96, veilInMs: 207, liftAtMs: 127, flightMs: 720, settleMs: 176, veilOutMs: 280, tiltDeg: 11, bats: 5, batMs: 656, flapMs: 88 } as const;`
    (os tempos aprovados no quadro "Saída final", contados do início do véu).
  - `Leaving` vira `{ startMs: number; shatter: boolean; curve?: { pace: number; veil: { fromMs: number; toMs: number } | null } }`.
    `pace` = duração real da corrida de saídas ÷ `ROW_EXIT.beatMs` (1 sem teto; < 1 com teto). `veil` = do início da primeira batida da
    corrida ao fim da última (`null` no `CardsPlaced`).
- Regras:
  - Na linha do tempo, uma corrida de k batidas seguidas de `CardsRemovedFromRow` dura `ROW_EXIT.beatMs` no total: as k−1 primeiras
    duram `staggerMs`; a última, `beatMs − staggerMs·(k−1)`. Com `reducedMotion`, cada uma segue `BEAT_MS.move` (300).
  - O teto (`decisionPending`, `catchUp`) escala essas batidas como as outras (elas não são `uncapped`).
  - `leavingOf`: as cartas de `CardsRemovedFromRow` ganham `curve` com `veil`; as `replaced` de `CardsPlaced` ganham `curve` com `veil: null`
    e `pace: 1`. As outras saídas não mudam.
  - `shiftDelaysOf`: nas saídas com curva, as vizinhas esperam a carta descolar antes de fechar o buraco:
    `touchMs(beat) + (ROW_EXIT.liftAtMs + 0.35 · ROW_EXIT.flightMs) · pace` (≈ 379 ms sem teto), em vez de `touchMs(beat)`.

- [ ] **Step 1: Write the failing tests**
  - timeline: `'as duas saídas do golpe dividem uma batida de 1330 ms: a 1ª dura 96, a 2ª 1234'`; `'uma saída sozinha dura 1330'`;
    `'com movimento reduzido, a saída de fileira dura 300'`; `'com decisão pendente, a saída encolhe com o resto da corrida'`.
  - table-motion: `'a carta da frente gasta voa em curva com véu do início da 1ª saída ao fim da 2ª'` (`curve.veil` igual nas duas
    cartas, `pace` 1); `'a trocada no Equipar voa em curva sem véu'`; `'o K da Guarda segue estourando, sem curva'`;
    `'com teto, pace é a razão entre a duração real e 1330'`; `'as vizinhas da carta gasta esperam 379 ms para fechar o buraco'`.

- [ ] **Step 2: Run to verify they fail** — `vitest run test/model/timeline.test.ts test/model/table-motion.test.ts` → FAIL.

- [ ] **Step 3: Implement** — em `timeline.ts`, no passo que já ajusta `baseMs` depois de montar `items` (perto dos ajustes de
  `SUPER_STEAL_MS` e `MOMENT_TAIL_MS`), percorra as corridas de `CardsRemovedFromRow` e ajuste `baseMs`. Em `table-motion.ts`, `leavingOf`
  agrupa as batidas seguidas de `CardsRemovedFromRow` para achar `veil` e `pace`.

- [ ] **Step 4: Run** — as duas suítes e `test/ui/table-motion.test.ts test/ui/leaving.test.tsx` → PASS.

- [ ] **Step 5: Commit** — `feat(web): a saída de fileira ganha batida própria e voo em curva na linha do tempo`

### Task 5: A curva do voo (puro)

**Files:**
- Create: `packages/web/src/model/exit-curve.ts`
- Test: `packages/web/test/model/exit-curve.test.ts`

**Interfaces:**
- Consumes: `ROW_EXIT.tiltDeg`.
- Produces: `exitCurveFrames(dx: number, dy: number): Keyframe[]` — 25 quadros com `offset`, `transform` e `boxShadow`, para tocar com
  `easing: 'linear'` (a suavização já está nos quadros).

O algoritmo (o que o quadro aprovado usa; a assinatura não o determina):

```ts
// Bézier cúbica de (0,0) a (dx,dy). Sobe primeiro (descola), arqueia e desce na pilha.
const p1 = [0.02 * dx, -46 - 0.3 * Math.max(0, -dy)];
const p2 = [0.7 * dx, dy - 100];
// Tempo suavizado sem parada: começa e chega com velocidade, nunca para no meio.
const ease = (t) => 0.7 * (3 * t * t - 2 * t ** 3) + 0.3 * t;
const ss = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
// Para cada quadro i de 0 a 24: t = i/24; u = ease(t); (x, y) = bézier(u);
// lift = sin(π·min(1, 1.05u)); scale = 1 + 0.12·lift;
// rotate = sign(dx)·tiltDeg·ss(0, .3, u)·(1 − ss(.82, 1, u));
// boxShadow = `0 0 0 2px rgba(245,194,56,${0.8·min(1, 3·lift)}), 0 ${2 + 12·lift}px ${3 + 14·lift}px rgba(0,0,0,.5)`.
```

- [ ] **Step 1: Write the failing test**

```ts
const frames = exitCurveFrames(298, -61);
expect(frames).toHaveLength(25);
expect(frames[0]!.transform).toBe('translate(0px, 0px) rotate(0deg) scale(1)');
expect(frames.at(-1)!.transform).toBe('translate(298px, -61px) rotate(0deg) scale(1)');
const tilts = frames.map((f) => Number(/rotate\((-?[\d.]+)deg/.exec(String(f.transform))![1]));
expect(Math.max(...tilts)).toBeCloseTo(11, 0);
expect(Math.min(...exitCurveFrames(-120, 80).map((f) => Number(/rotate\((-?[\d.]+)deg/.exec(String(f.transform))![1])))).toBeCloseTo(-11, 0);
// A curva sobe antes de seguir: o ponto mais alto passa acima da origem e do destino.
const ys = frames.map((f) => Number(/translate\([^,]+, (-?[\d.]+)px/.exec(String(f.transform))![1]));
expect(Math.min(...ys)).toBeLessThan(-61);
expect(frames.every((f) => f.opacity === undefined)).toBe(true); // nunca apaga no caminho
```

- [ ] **Step 2: Run to verify it fails** — `vitest run test/model/exit-curve.test.ts` → FAIL.
- [ ] **Step 3: Implement** `exitCurveFrames` (números com 1 casa; `0` sem sinal negativo).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(web): a curva do voo da carta que sai da fileira`

### Task 6: O voo, o pouso, a poeira e os morcegos (`Leaving.tsx`)

**Files:**
- Modify: `packages/web/src/ui/anim/Leaving.tsx`
- Modify: `packages/web/src/ui/anim/Stage.tsx` (`instant`, linha ~342)
- Modify: `packages/web/src/styles.css` (`.morcego`, `@keyframes morcego-voo-1..5`, `@keyframes bate-asa`)
- Modify: `packages/web/src/ui/table/CenterBand.tsx` (marca o número do cemitério com `data-cemiterio-conta`, se ainda não houver marca)
- Test: `packages/web/test/ui/leaving.test.tsx`

**Interfaces:**
- Consumes: `Leaving.curve` (tarefa 4), `exitCurveFrames` (tarefa 5), `ROW_EXIT`.
- Regras:
  - Carta com `curve`: **sempre** voa a cópia, mesmo quando a carta de verdade segue na mesa como topo do cemitério. A de verdade chega lá
    sem transição (`instant` no `Stage` passa a valer também para `run.leaving.get(id)?.curve` enquanto `busy`) e fica escondida até o pouso
    + o assentar.
  - Tempos, todos × `pace`: o voo parte em `startMs + liftAtMs`, dura `flightMs`; no fim, o assentar (`scale(1.06, .9)` → `scale(1)`, `settleMs`,
    `ease-out`) na posição da pilha; a cópia sai e a de verdade aparece no fim do assentar.
  - No pouso: a poeira de hoje (`dust`) e `ROW_EXIT.bats` morcegos (`span[data-morcego]` com um `svg` 10 × 6, o desenho do quadro aprovado:
    tinta com contorno de papel a 55%), cada um com o voo `morcego-voo-N` em leque para cima (`batMs`) e as asas `bate-asa` (`flapMs`,
    `infinite alternate`). Os morcegos de uma batida partem com 32 ms entre si e saem da página no fim. Contam no limite de partículas.
    E o número do cemitério (`[data-cemiterio-conta]`) dá o pulo de ouro: `scale` 1 → 1,45 → 1 e cor `--color-ouro` no meio, 320 ms.
  - Movimento reduzido: sem curva, sem morcegos, sem poeira: a cópia esmaece no lugar como hoje.
  - `cut` e `state` novo: `clear()` tira também os morcegos.

- [ ] **Step 1: Write the failing tests** (`leaving.test.tsx`, com o `animate` falso que já existe)
  - `'a carta da frente gasta, mesmo sendo o topo do cemitério, voa a cópia em curva'`: emite `CardsRemovedFromRow` de uma carta que
    acaba no topo; `[data-saindo-id]` existe; a chamada de `animate` dela tem 25 quadros, `easing: 'linear'`, `duration: 720`; a carta de
    verdade está `visibility: hidden`.
  - `'a carta de verdade aparece só depois do pouso e do assentar'`: `advance(127 + 720 + 176 - 1)` → escondida; `advance(1)` → visível.
  - `'no pouso nascem 5 morcegos e a poeira, e saem da página depois'`.
  - `'no pouso, o número do cemitério dá o pulo'` (uma chamada de `animate` no `[data-cemiterio-conta]` em `127 + 720`).
  - `'com movimento reduzido: sem curva e sem morcegos'`.
  - `'o pulo no meio do voo tira cópia e morcegos e devolve a carta'`.
  - `'uma Guarda de 4 K quebrada e duas saídas de fileira na mesma corrida: partículas ≤ 60'`.
  - `'com teto (pace 0,5), o voo dura 360'`.

- [ ] **Step 2: Run to verify they fail** — `vitest run test/ui/leaving.test.tsx` → FAIL.
- [ ] **Step 3: Implement** — um método `curve(copy, real, from, grave, leaving)` ao lado de `exit` e `shatter`; os morcegos num método
  `bats(grave, layer, atMs)` ao lado de `dust`.
- [ ] **Step 4: Run** — `vitest run test/ui/leaving.test.tsx test/ui/table-motion.test.tsx test/ui/animation.test.tsx test/ui/bursts.test.tsx` → PASS.
- [ ] **Step 5: Commit** — `feat(web): a carta que sai da fileira descola, voa em curva e cai no cemitério com poeira e morcegos`

### Task 7: O véu escuro que destaca a saída

**Files:**
- Create: `packages/web/src/ui/anim/ExitVeil.tsx`
- Modify: `packages/web/src/ui/anim/Stage.tsx` (monta `ExitVeil` dentro do `FxLayer`, **antes** de `Leaving`, para as cópias ficarem por cima)
- Modify: `packages/web/src/styles.css` (`.veu-saida`)
- Test: `packages/web/test/ui/exit-veil.test.tsx` (novo)

**Interfaces:**
- Consumes: `run.leaving` (os `curve.veil` distintos), `measureSceneBox(palco)` (`hudBottom`, `graveyard()`), `ROW_EXIT`.
- Produces: `ExitVeil({ run, cut, reduced }: { run: Run; cut: boolean; reduced: boolean })`. Um `div[data-veu-saida]`, `aria-hidden`,
  `pointer-events-none`, do `hudBottom` ao fim do palco (o placar e a vida ficam claros, como na cortina das cenas), fundo
  `rgba(10, 6, 4, .58)`, `backdrop-filter: blur(1px)` fora do movimento reduzido. O cemitério fica claro por um furo:
  `mask-image: radial-gradient(...)` centrado no retângulo do `[data-cemiterio]` medido no início do véu, com raio = metade da diagonal + 8 px
  e borda suave de 10 px. A opacidade sobe em `veilInMs` a partir de `veil.fromMs`, fica, e desce em `veilOutMs` a partir de `veil.toMs`
  (× `pace`). Não usa a cortina das cenas (`data-cortina`, `z-50`, que cobriria as cópias e trava o `useBeatPlayer`).

- [ ] **Step 1: Write the failing tests**
  - `'a saída do golpe escurece a mesa uma vez, com um furo no cemitério'`: um `[data-veu-saida]` só, mesmo com duas saídas; o
    `mask-image` cita o centro do cemitério.
  - `'o véu desce depois do fim da corrida de saídas e sai da página'`.
  - `'a troca no Equipar não escurece a mesa'`.
  - `'na reconexão (não ao vivo) não há véu'`.
  - `'o pulo tira o véu na hora'`.
  - `'com movimento reduzido, o véu vem sem desfoque'`.

- [ ] **Step 2: Run to verify they fail** — `vitest run test/ui/exit-veil.test.tsx` → FAIL.
- [ ] **Step 3: Implement** `ExitVeil` (componente de classe ou função com o mesmo cuidado de `Leaving`: só age quando `run` muda; limpa no `cut`).
- [ ] **Step 4: Run** — `vitest run test/ui/exit-veil.test.tsx test/ui/leaving.test.tsx test/ui/animation.test.tsx` → PASS.
- [ ] **Step 5: Measure the blur** — `pnpm dev`, partida contra o bot no DevTools com CPU 4× e celular de 360 px; gravar o desempenho de
  uma saída do golpe. Se o quadro passar de 16 ms por causa do `backdrop-filter`, tire o desfoque (fica só o escuro) e diga no commit.
- [ ] **Step 6: Commit** — `feat(web): o véu escuro que destaca a carta indo ao cemitério`

### Task 8: Verificação final

- [ ] **Step 1:** `pnpm check` na raiz → tudo verde (lint, typecheck, testes de todos os pacotes).
- [ ] **Step 2:** `pnpm --filter @coringa/web e2e` (ou o comando de e2e do `package.json` da web) → verde, incluindo `e2e/power.spec.ts`.
- [ ] **Step 3:** Partida real no `pnpm dev`, celular de 360 px e PC: os selos, a liderança na luta, a quadra com balão e "novo", e uma
  saída do golpe com véu, curva, poeira e morcegos; repetir com movimento reduzido ligado.
- [ ] **Step 4:** Revisão com o advisor antes do push (memória do projeto), depois push da branch e PR para a `main`, com os jobs `check` e
  `e2e` verdes antes do merge.
