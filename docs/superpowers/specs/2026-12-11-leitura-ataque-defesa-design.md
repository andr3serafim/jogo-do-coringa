# Leitura de ataque e defesa, e a quadra explicada — design

Data: 2026-12-11. Tamanho: mudança pequena (só `packages/web`, componentes e estilos da mesa).
Canvas das direções: https://claude.ai/artifact/8Ae5VXjFGNsQ8hL696dcB8 (quadro "A" mostra a escolha final).

## Intenção

No Equipar, o jogador planeja olhando os totais de Ataque e Defesa dos dois campos. Hoje a coluna de totais mostra só figura + número
(escudo, espada | espada, escudo, por causa do espelho), com as duas figuras no mesmo ouro e os números iguais: o jogador "fica procurando o
que é o quê". O selo "QUADRA +3" não tem dica, e quem é novo não sabe o que é.

## Objetivos

- Ataque e defesa se distinguem de relance, por cor, palavra e figura, nos dois campos.
- A quadra se explica sozinha: um selo com figura e o bônus, e um balão com a regra ao tocar/passar o mouse.
- O destaque de quem lidera continua, mais discreto.

## Fora do escopo

- Mudar o espelho dos campos (decisão do autor, 2026-12-08: o Ataque fica perto do centro).
- Prévia do confronto (a direção B) ou linhas ligando as fileiras (C).
- Qualquer mudança de regra ou de motor.

## Abordagens consideradas

- **A — Identidade forte (escolhida):** a coluna de totais vira um selo colorido com a palavra. Barata, mantém o espelho.
- B — O duelo na madeira: a faixa do centro faz a conta ATQ → DEF ao vivo, com prévia ao arrastar. Mais útil para planejar, mas mais trabalho
  e disputa o centro com a espada da iniciativa.
- C — Linhas de confronto: colchetes ligando cada ataque à defesa que ele enfrenta. Por causa do espelho, as linhas se cruzam e apertam o
  celular.

Para a quadra: Q1 (texto "+3 · 4 iguais"), Q2 (colchete sobre as cartas) e **Q3 (selo com figura, escolhida)**. O balão vale para qualquer uma.

O autor escolheu A + Q3.

## O desenho

### 1. O selo do total (`Row.tsx`)

- A figura + número viram um selo: fundo vermelho (`--color-vermelho`) no Ataque e azul (`--color-azul`) na Defesa, contorno de tinta,
  a sombra dura dos selos da mesa (sem desfoque). Em cima, a palavra pequena em papel, "ATAQUE" / "DEFESA", em caixa alta; embaixo, figura + total.
  O `sr-only` atual sai, porque a palavra fica visível.
- Papel sobre o vermelho dá cerca de 8,7:1 e sobre o azul cerca de 5,4:1. O azul segue nunca como cor de texto (regra do token): aqui é
  fundo.
- O selo cabe na coluna atual do total (66 px no celular, `pc:w-28` no PC). Se "ATAQUE" não couber no celular a 9 px, abrevia-se para "ATQ" / "DEF"
  só no celular (decisão do construtor, conferida no celular de 360 px).
- O que o total já faz continua igual: a contagem na batida, o crescer/encolher e o ouro da subida (`data-subiu`), a desolação e a liderança.
- As vagas vazias ganham o tracejado na cor da fileira (vermelho/azul, claro e translúcido), além da figura de linha que já têm (2026-12-10).

### 2. A liderança, discreta (`LeadFigure`)

- A regra não muda: Ataque contra Ataque, Defesa contra Defesa, só o estritamente maior, e só no momento da luta (`ATTACK_MAIN` e `REACTION`).
- O medalhão de ouro grande atrás da figura sai. No lugar, a própria figura fica em ouro: a lâmina da espada e o corpo do escudo em ouro
  (`--color-ouro`, contorno de tinta; a cruz do escudo vira tinta). Sem `filter` nem sombra com desfoque, pela regra de desempenho da mesa; o
  realce é a cor, mais um aro de 1 px de ouro, se a figura sumir no vermelho.
- O sopro ao passar a liderar (escala e opacidade) continua, agora na figura. O brilho que passa (`data-brilho-lider`) continua se couber na
  figura sem medalhão; senão sai (decisão do construtor, dizendo qual).
- `data-lider` continua marcando o elemento, para os testes e o e2e que já o usam.

### 3. O selo da quadra (Q3) e o balão

- O selo "QUADRA +3" vira a figura de quatro cartas num disco de ouro (desenho novo em `icons.tsx`, no traço da mesa) seguida de "+3" em ouro.
  Com duas quadras na fileira, dois "+N" (como hoje).
- O selo é um botão com a dica e o balão das marcas do Coringa (`useMarkTip` + `TipCard`): abre ao passar o mouse e ao focar (dica), e ao
  tocar ou apertar Enter (balão). O nome acessível é "Quadra de 3, mais 3 no Ataque".
- Texto do balão (pt-BR, em `model/copy.ts`):
  - título: "Quadra de 3", com "+3 no Ataque" (ou "na Defesa");
  - "4 cartas de valor 3 nesta fileira (4 ou mais iguais formam a quadra). O valor delas soma uma vez ao total." (o número é o de cartas
    daquele valor na fileira);
  - "Cada quadra nova dá 1 Ressurreição.";
  - "Se ficarem menos de 4, a quadra e o bônus somem."
- O contorno de ouro nas cartas da quadra (já existe, `quad` no `TableCard`) continua.
- "Novo" (decisão minha, para conferir): o chip `NovoChip` aparece no selo quando a quadra acaba de se formar, até o jogador passar o mouse ou
  tocar, no mesmo esquema do "novo" da vida e do cemitério. Não guarda "primeira quadra da vida" entre partidas.

### 4. A carta que sai da fileira vai ao cemitério à vista

Pedido do autor (2026-12-11): quando uma carta sai das fileiras, o jogador novo precisa ver que ela sai da mesa e vai ao cemitério, de um
jeito fluido, sem parecer artificial. Hoje o voo dura 360 ms e a carta encolhe e apaga desde o primeiro quadro: lê-se "sumiu".

Direções consideradas (canvas, terceira fileira): 1, voo legível; 2, voo e carimbo com o motivo; 3, câmera lenta com balão nas primeiras
vezes. O autor escolheu **o voo da 1 com o véu escuro da 3**, sem o balão nem o carimbo. Aprovado no quadro "Saída final" do canvas, já com
o desfoque de 1 px e 25% mais rápido.

- **Quando** (escopo fechado no plano, 2026-12-11):

  | Evento | De onde vem | Voo em curva | Véu |
  |---|---|---|---|
  | `CardsRemovedFromRow` | a carta da frente gasta no ataque (`combat.ts`, as duas do golpe) | sim | sim, um véu só para as saídas seguidas |
  | `CardsRemovedFromRow` | a última da fileira cheia de quem rouba (Roubo) | sim | sim |
  | `CardsRemovedFromRow` | a última trocada pela Ressurreição | sim | sim |
  | `CardsPlaced` com `replaced` | a última trocada no Equipar | sim | não: a revelação do Equipar pousa muitas cartas, e o véu as esconderia |

  J, Q, K e Ás que vão ao cemitério seguem como hoje.
- **O véu:** a mesa escurece (`rgba(10,6,4,.58)` com desfoque de 1 px) antes de a carta sair e clareia depois do pouso. Ficam acima dele
  as cartas que saem e o cemitério. As que saem ganham um aro de ouro discreto enquanto voam. Toda a saída dura ~1,96 s, com o véu
  entrando em ~18% e saindo a partir de ~86% desse tempo.
- **O voo:** a carta descola da fileira com a face para cima, cresce até 1,12 e ganha sombra (sobe em direção à câmera), inclina até 11°
  para o lado do cemitério e faz uma curva de Bézier contínua até a pilha (sobe e desce na pilha quando parte do seu campo; cai em
  curva quando parte do campo de cima). O tempo é suavizado sem parada (`0.7 · smoothstep + 0.3 · t`): a carta nunca para no meio. O
  voo dura 720 ms; a segunda carta da mesma batida parte 96 ms depois. A inclinação se mantém no ar e se desfaz só no pouso.
- **O pouso:** a carta achata (`scale(1.06, .9)`) e volta em 176 ms; sobe a poeira que já existe (`lapide-poeira`) com 2 grãos; e cinco
  morcegos de 10 × 6 px, de tinta com contorno de papel a 55%, batendo as asas (`scaleY` 1 → 0,3 a cada 88 ms), escapam da pilha em leque
  para cima e somem em ~656 ms. O contador do cemitério dá o pulo de ouro.
- **As que ficam:** a fileira fecha o buraco andando (o `layout` que já existe), sob o véu.
- **Movimento reduzido:** a carta esmaecendo no lugar, como hoje; sem véu, voo, morcegos nem poeira. (Na execução, o véu saiu do movimento
  reduzido: escurecer a mesa é troca claro ↔ escuro, que o inviolável de fotossensibilidade do `packages/web/CLAUDE.md` proíbe ali. Com
  movimento, o véu passa pela mesma trava de flash da cortina e da faixa.)
- **O tempo (decisão do autor na revisão final):** a batida da saída (`ROW_EXIT_MS`, 1,33 s, no protocolo) fica fora do teto de decisão, como
  a cura, e dá folga ao relógio em `stepAllowanceMs`: o servidor e o bot do treino esperam o pouso. Sem isso, contra o bot, o voo era
  espremido no teto de 1 s (0,2–0,3 s) ou cortado pela jogada dele, 600 ms depois do golpe.
- **Desempenho (decisão do construtor, medindo):** o desfoque do véu entra só se não custar caro num celular modesto (CPU 4× no
  DevTools, como a fatia 5 mediu). Se custar, fica só o escuro.
- O resto das saídas (o K da Guarda que estoura, a Armadilha, o Roubo, as cenas) não muda.

## Restrições

- Só `packages/web`, sem tocar no motor nem nas partidas de referência. A saída mexe em `src/model` (linha do tempo, movimento) e em
  `src/ui/anim`: pelo `check-level` é nível completo, então `pnpm check` antes do push (o pre-push o roda). A CI roda tudo.
- Movimento reduzido: sem sopro nem brilho, só a cor.
- Textos em pt-BR; identificadores em inglês.
- Os testes que leem `data-quadra`, `data-total` e `data-lider` são atualizados junto, sem perder o que conferem.

## Para o construtor decidir

- O tamanho exato do selo e da palavra no celular de 360 px e no PC, e a abreviação ATQ/DEF se faltar espaço.
- Se o brilho que passa sobrevive sem o medalhão.
- O desenho fino da figura de quatro cartas (pode partir do esboço do canvas).
