# Ajustes depois dos testes: selos, jogadas e alvos só com arte (2026-11-30)

Origem: `decisoes.md` 2026-11-30 (5), itens (2) a (4). O item (1) (as especiais) é só medição até aqui:
`docs/memoria/notas/medicao-especiais.md`.

## 1. O que muda

| # | Onde (hoje) | Vira |
| --- | --- | --- |
| A | Desfazer e Recomeçar do Equipar: `Seal` (selo redondo de 44 px, a seta que gira), `EquipPanel.tsx` | `TileButton tone="papel"` (64 / 72 px), com `UndoIcon` / `ResetIcon` no `MAIN_ICON` |
| B | A lista "Jogadas" da especial tocada: `<button className={SECONDARY}>{option.label}</button>`, `ActionBar.tsx` | `TileButton tone="especial"` (tinta, como o Reflect e a Devastação), uma figura por jogada (§3) |
| C | Os alvos da Armadilha e do Sacrifício (K, J, Q ou Selvagem do oponente): `TwoLine`, `ActionBar.tsx` (`TargetList`) | `TileButton tone="papel"`, como os alvos do Roubo, com a figura da direção escolhida (§4) |

Fica como está (ele não marcou): a escolha da fileira na Ressurreição (`GraveyardDialog`, `RowButton`), os menus e diálogos, os controles do
replay, o "pular" da dica.

## 2. Regras que não mudam

- **Nomes acessíveis iguais** aos de hoje (os testes e os E2E acham os botões por eles): Desfazer e Recomeçar seguem `UNDO_LABEL` /
  `RESET_LABEL`; cada jogada segue o `option.label` (com o "como J: …" do Selvagem); cada alvo segue `targetButtonText` + o efeito
  (`aria-labelledby` nos dois `span` `sr-only`, como no `TileButton`). O nome vai também para a dica do mouse (`title`).
- **Sem texto à vista** (2026-11-28 (5)): o "2" de "Pôr 2 K" e o dano da Armadilha só no leitor de tela e no mouse, como a prévia do Atacar
  (aceito por ele na pergunta). A dica flutuante "Quebrando o K antes" do alvo apontado segue como é.
- A figura é desenho original, no traço das figuras da mesa (`icons.tsx`: forma cheia de tinta com contorno de papel, ouro e vermelho), sem
  naipe (2026-11-28 (10)). `aria-hidden`.
- Nada de `filter` nem sombra com desfoque. Alvo de toque ≥ 44 px (o quadrado tem 64).
- O selo deixa de girar no toque: o `TileButton` afunda como os outros botões de jogada. As classes `.carimbo-selo` e o `Seal` saem se não
  sobrar uso (`grep`).

## 3. As figuras das jogadas (B)

Já existem e valem como estão: Bônus de ataque = `AttackBuffIcon` (a espada com o "+"); Bônus de defesa = `DefenseBuffIcon` (o escudo com o
"+"); Pôr na Guarda / Pôr N K = `GuardIcon` (a torre). Novas, em direções para ele escolher pelas fotos:

| Jogada | Direção 1 | Direção 2 |
| --- | --- | --- |
| Armadilha (A) | a armadilha de mandíbulas, aberta, dentes de papel | o laço de corda, com o nó de ouro |
| Sacrifício (J abate J, Q abate Q) | a adaga de pé com a gota vermelha | duas lâminas que se cruzam e se partem juntas |
| Roubar para o seu Ataque / Defesa | a mão que agarra a carta, com o disco da fileira de destino (espada / escudo) no canto | o gancho que puxa a carta, com o mesmo disco |

- **Selvagem** ("como J: …", "como Q: …", "como A: …"): a figura do papel, com uma estrela vermelha pequena no canto (o Selvagem).
- **Pergunta a ele, nas fotos (botões que ficariam iguais no toque):**
  - **Pôr 1 K / Pôr 2 K / Pôr 3 K:** com vários K na mão há uma opção por quantidade (`PLAY_K:${count}`); sem o número seriam torres
    idênticas. Foto com e sem o número num selo pequeno no canto (como o selo das Ressurreições; fonte de texto, `tabular-nums`). Na pergunta
    ele aceitou o "2" só no leitor de tela, sem ver que os botões ficariam iguais.
  - **Selvagem no Sacrifício:** "como J: Sacrifício" e "como Q: Sacrifício" (`SACRIFICE:J` / `SACRIFICE:Q`) seriam a mesma figura com a
    estrela. Foto com o disco da zona que ele atinge (a espada com "+" / o escudo com "+") no canto.

## 4. As figuras dos alvos (C)

Reprovadas e fora: a miniatura da carta com a letra e o naipe e o disco da zona (2026-11-28 (7)); a letra partida ao meio (2026-11-28 (10)).
A figura agora parte da **zona** do alvo (o que se perde), não da letra:

- **Direção a, "a mira":** a figura da zona do alvo (a torre da Guarda, a espada com "+", o escudo com "+") dentro de uma mira vermelha.
- **Direção b, "o golpe":** a figura da jogada fechando sobre a figura da zona (nas fotos, com a figura da direção 1 de §3: a mandíbula
  na Armadilha, a adaga no Sacrifício; segue a que ele escolher em B).
- **Direção c, "riscado":** a figura da zona com o risco vermelho por cima, o mesmo risco do Anular o Reflect (`CancelReflectIcon`).
- Fora: a figura da zona partida (parecida demais com a letra partida reprovada).
- O alvo Selvagem leva a estrela vermelha no canto, nas três.
- Dois alvos iguais (dois J na zona) têm a mesma figura: o efeito é o mesmo; o nome diz qual.

## 5. Layout (A)

Com o Desfazer e o Recomeçar a 64 / 72 px, a linha do Equipar fica com 2 × 64 + 140 + 2 × 16 ≈ 300 px no celular e 2 × 72 + 156 + 2 × 12 ≈
324 px no PC (hoje 44 + 140 + 44 + vãos). No PC a coluna dos botões tem 30% da faixa (a 1024 px, uns 307 px): a linha nova quebra onde hoje
cabe. O script das fotos varre 1024 → 1600 px e acha a largura em que o Desfazer e o Recomeçar saem da mesma linha (o `top` dos dois),
hoje e com os quadrados, nos dois estados (destinos e Confirmar largo). A ele vai "quebrava abaixo de X, passa a quebrar abaixo de Y", e
ele decide se o vão (`gap-4` no celular, `gap-3` no PC) cai para o `--botao-vao`.

## 5b. O escolhido (`decisoes.md` 2026-11-30 (6) e (7))

- Armadilha: as mandíbulas **de perfil** (de lado). Sacrifício (2026-11-30 (10)): pela carta que abate, a **espada em chamas** (J) ou o **escudo com a chama** (Q); a Armadilha refeita mais realista, com dentes grandes. Roubo: a **máscara de
  ladrão** com a espada (para o Ataque) ou o escudo (para a Defesa) embaixo.
- Alvos: a **mira** vermelha com só a figura dentro: a espada (J), o escudo (Q), a torre (K); sem o "+" e sem a estrela do Selvagem.
- Selvagem nas jogadas: sem marca própria (a estrela saiu, 2026-11-30 (8)). Pôr N K com o número no selo; o Sacrifício do Selvagem sem disco (a espada e o escudo já o separam).
- A quebra da linha do Equipar entre 1024 e 1136 px é aceita.
- Nenhuma legenda à vista (as das fotos eram só da foto); o nome no leitor de tela e na dica do mouse.

## 5c. Refeito em 2026-11-30 (11)

Nos botões novos, a espada, o escudo e a torre viram as letras J, Q e K (bônus com o "+"; a mira dos alvos com a letra; a máscara do Roubo
com J ou Q). A Armadilha é a armadilha de urso de frente com o A acima; o Sacrifício, o pentagrama com o J ou a Q. Substitui o que §5b diz
dessas figuras.

## 6. Ordem

1. Fotos das direções de B e C, desenhadas sobre a mesa de verdade (dev server, Playwright), no celular e no PC. Ele escolhe.
2. Código: A, depois B e C com as figuras escolhidas. Testes de UI reescritos onde descrevem o texto à vista; os E2E pelo nome não mudam.
3. Fotos do implementado (390, 1024, 1280), `pnpm check`, `pnpm e2e` pela CI, PR.
