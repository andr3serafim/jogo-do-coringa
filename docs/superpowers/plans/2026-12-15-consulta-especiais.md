# Consulta de ataques especiais — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um carimbo ao lado da mão abre, na partida online e no treino, a consulta fixa das 7 combinações especiais com as figuras e as
cartas do jogo.

**Architecture:** o texto mora num módulo de copy próprio (`model/specials-guide-copy.ts`, como `tutorial-copy.ts`). O botão
(`SpecialsGuideButton`) e o diálogo entram direto, sem `lazy`: o JavaScript inicial mede 159,7 KB de 205 KB (smoke de 2026-12-15). O botão
fica na `Table` numa faixa junto da `Hand` (fora da lista de cartas) e só aparece fora do tutorial e do replay.

**Tech Stack:** React, Tailwind, Vitest + Testing Library, Playwright (e2e de layout).

**Spec:** `docs/superpowers/specs/2026-12-15-consulta-especiais-design.md`

## Global Constraints

- Textos em pt-BR exatamente como na spec; identificadores em inglês.
- Sem regra de jogo na web: a lista é fixa.
- Botão: `carimbo carimbo-tinta`, quadrado, só figura, nome no `aria-label` e `title` = "Consultar ataques especiais"; nunca `disabled`;
  `data-sem-pulo` (não manda jogada).
- Diálogo: `Modal` com título "Ataques especiais" e "Fechar" (`carimbo carimbo-papel`) no topo.
- Cartas da lista: o `Card` em `size="mini"`, `animated={false}`, dentro de um invólucro `aria-hidden`, com ids próprios (`guia-…`), sempre
  no Cordel (`<LooksContext.Provider value={CORDEL_LOOKS}>`), qualquer que seja o deck. Naipes alternados espadas/copas, como no quadro.
- `data-sem-pulo` só no botão, nunca num ancestral da mão (o `closest` isentaria as cartas do pulo das batidas).
- JavaScript inicial ≤ 205 KB gzip (`pnpm --filter @coringa/web smoke`).
- Nunca `--no-verify`; mudança de componente e copy: os hooks bastam, mas a estrutura da `Table` muda, então rodar `pnpm check` antes do push.

## Review Focus

- Mão vazia: o botão continua lá (a `Hand` retorna cedo nesse caso) — teste na Task 2.
- Toque durante as batidas: o primeiro toque abre a consulta, não só pula a batida — teste na Task 2 (`data-sem-pulo`).
- Foco automático da barra: a primeira jogada continua recebendo o foco, não o botão — coberto pelos testes existentes do `PlayTable`; rodar
  `test/ui` inteiro na Task 2.
- Largura da mão no PC e sobreposição no celular com 4 cartas: o botão não espreme as cartas nem sai da faixa — e2e `layout.spec.ts` e
  olhar no navegador na Task 3.
- Celular com 4 especiais: o botão tira largura da lista e as cartas se sobrepõem mais; o valor no canto continua à vista — olhar no
  navegador na Task 3.

---

### Task 1: Texto da consulta, amarrado à config

**Files:**
- Create: `packages/web/src/model/specials-guide-copy.ts`
- Test: `packages/web/test/model/specials-guide-copy.test.ts`

**Interfaces:**
- Produces:
  - `export type SpecialComboId = 'REFLECT' | 'DEVASTATION' | 'SUPER_STEAL' | 'MAUSOLEUM' | 'ABSOLUTE_ATTACK' | 'ABSOLUTE_DEFENSE' | 'FINAL_JUDGMENT'`
  - `export interface SpecialCombo { id: SpecialComboId; name: string; cards: readonly FaceKind[]; orLast?: FaceKind; when: string; effect: string }`
    (o naipe das minis sai do índice no componente: pares espadas, ímpares copas)
    (`cards` na ordem da spec; Devastação: `['K','A','J']` com `orLast: 'Q'`; Ataque Absoluto: quatro `'J'`, etc.)
  - `export const SPECIALS_GUIDE_SECTIONS: readonly { title: 'Da mão' | 'No campo'; items: readonly SpecialCombo[] }[]`
  - `export const SPECIALS_GUIDE_LABEL = 'Consultar ataques especiais'`, `SPECIALS_GUIDE_TITLE = 'Ataques especiais'`,
    `SPECIALS_GUIDE_WILD` (o rodapé da spec).

- [ ] **Step 1: Write the failing test** — `specials-guide-copy.test.ts`:
  - as 7 entradas, na ordem e nas seções da spec (ids e `name`);
  - cada `when` e `effect` igual ao texto da spec (tabela `it.each`);
  - números amarrados ao `DEFAULT_CONFIG`: Ataque Absoluto tem `buffLimit` cartas J e `when` contém `${buffLimit} J`; Defesa Absoluta o
    mesmo com Q; o efeito dos dois contém `× ${buffLimit + 1}`; Juízo Final tem `exodiaGuard` cartas K e `when` `${exodiaGuard} K na Guarda`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/specials-guide-copy.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** escrever o módulo com os textos exatos da spec.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5:** commit `feat(web): texto da consulta de ataques especiais`.

### Task 2: O botão e o diálogo, na mesa

**Files:**
- Create: `packages/web/src/ui/table/SpecialsGuide.tsx` (o botão e o diálogo)
- Modify: `packages/web/src/ui/table/icons.tsx` (`GuideIcon`: livro aberto com o espelho; `FinalJudgmentIcon`: a torre da Guarda com
  contorno de ouro e a porta `#b48cff`)
- Modify: `packages/web/src/ui/table/Table.tsx` (a faixa da mão)
- Modify: `packages/web/src/ui/table/Hand.tsx` (só a classe da raiz, se a faixa pedir)
- Test: `packages/web/test/ui/specials-guide.test.tsx`; acrescentar uma asserção em `test/ui/tutorial.test.tsx` e em
  `test/ui/replay-screen.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`SPECIALS_GUIDE_SECTIONS`, `SPECIALS_GUIDE_LABEL`, `SPECIALS_GUIDE_TITLE`, `SPECIALS_GUIDE_WILD`).
- Produces: `export function SpecialsGuideButton(): ReactNode` (estado `open` interno); `Table` o renderiza quando `!replay && !tutorial`.

- [ ] **Step 1: Write the failing tests** — `specials-guide.test.tsx`, com `mount` do `anim-harness`:
  - online (`mount(MINE)`) e treino (`mount(MINE, { training: 'medio' })`): `getByRole('button', { name: 'Consultar ataques especiais' })`
    existe, não tem `disabled` nem `aria-disabled`, tem `data-sem-pulo`, e não está dentro da lista "Sua mão"; cada carta da mão tem
    `closest('[data-sem-pulo]') === null`;
  - mão vazia (`self.hand: []`): o botão existe;
  - na vez dele (`THEIRS`): o botão existe e abre;
  - clicar abre `findByRole('dialog', { name: 'Ataques especiais' })` com os 7 nomes da spec e o rodapé do Selvagem; "Fechar" fecha;
  - durante as batidas (`emit` de um evento, `busy` verdadeiro): clicar no botão abre o diálogo (o toque não é engolido).
  - tutorial e replay: nos testes existentes, `queryByRole('button', { name: 'Consultar ataques especiais' })` é `null`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/ui/specials-guide.test.tsx` → FAIL.
- [ ] **Step 3:** implementar.
  - Faixa na `Table`: um `div` (`flex w-full items-center`, e no PC `pc:w-auto pc:min-w-0 pc:max-w-full pc:justify-self-center`) vira o item
    da grade no lugar da raiz da `Hand`; dentro, o botão (`flex-none`, com folga à esquerda no celular) e a `Hand`. Na raiz `[data-mao]`
    ficam `w-full`, `pc:w-[var(--mao-natural)]` e `pc:max-w-full`; entra `min-w-0`; sai `pc:justify-self-center` (passa ao invólucro). O
    invólucro existe sempre; sem o botão, a faixa mede o mesmo de hoje.
  - Botão: tamanho do `MenuButton` (alvo de 44 px ou mais), `GuideIcon`.
  - Diálogo: `Modal` com `className` mais largo que o padrão (`w-[min(94vw,46rem)]`), as duas seções, cada linha em grade: figura num
    quadrado `carimbo-tinta` (sem sombra de toque, só figura), as minis (sobrepostas; "ou" antes do `orLast`), nome, `when` em vermelho,
    `effect`. Figuras por id: `ReflectIcon`, `DevastateIcon`, `SuperStealIcon`, `MausoleumIcon`, `AbsoluteAttackIcon`,
    `AbsoluteDefenseIcon` com `FortressIcon` pequeno no canto, `FinalJudgmentIcon`.
- [ ] **Step 4:** o teste novo → PASS; depois `pnpm --filter @coringa/web exec vitest run test/ui` → PASS (foco, mão, arrasto, tutorial).
- [ ] **Step 5:** commit `feat(web): consulta de ataques especiais ao lado da mão`.

### Task 3: Conferir orçamento, layout e aparência

**Files:** nenhum novo, salvo correções.

- [ ] **Step 1:** `pnpm --filter @coringa/web smoke` → "JavaScript inicial" ≤ 205 KB gzip.
- [ ] **Step 2:** `pnpm e2e -- layout.spec.ts` → PASS.
- [ ] **Step 3:** no navegador (`/treino?semente=consulta&nivel=facil`), PC 1440×900 e celular 375×812: a faixa com 0 e 4 especiais,
  o diálogo aberto, com um deck de arte escolhido (as minis seguem Cordel); e `/tutorial` sem o botão.
- [ ] **Step 4:** `pnpm check` → PASS. Commit das correções, se houver.
