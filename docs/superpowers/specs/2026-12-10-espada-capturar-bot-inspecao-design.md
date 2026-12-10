# Espada única, "Capturar p/", nível do bot no placar e inspeção de carta

Data: 2026-12-10. Pedido do autor, em quatro partes independentes; cada uma vira um commit. Só `packages/web`: nenhuma regra, motor,
protocolo ou servidor muda.

## Por quê

Polimento da mesa a partir do playtest: o par de espadas cruzadas no Equipar lê mal ao lado do escudo; o botão do Roubo tem o escudo
colado no texto e o autor quer outro verbo; no treino, o placar não diz contra qual nível se joga; e não há como ver uma carta grande
(a arte nova das cartas pede ser vista de perto).

## Fora do escopo (não-metas)

- O botão Atacar, a Ordem e o disco da Devastação seguem com as espadas cruzadas (`AttackIcon`). O total da fileira segue com a
  espada inclinada (`RowAttackIcon`).
- O apelido do assento do bot (`local-room.ts`, `'Bot'`) não muda: ele alimenta histórico, partidas guardadas, replay e textos de leitor
  de tela.
- O Roubo S+ (`SUPER_STEAL_DETAIL`), o histórico, as regras e o tutorial seguem dizendo "roubar"/"Roubo". A carta continua sendo o
  Roubo; só o botão de jogada muda.
- Nada de inspeção por teclado nesta entrega (o leitor de tela já tem o nome completo da carta).

## 1. Espada única em pé

- Figura nova `UprightSwordIcon` (em `ui/table/icons.tsx`), feita do `Sword` que já existe, sem girar, centrada na caixa de 24. Com
  `marked`, a lâmina é de prata (`--color-prata`), como hoje.
- Vale em três lugares, e só neles:
  - destino "Ataque" do Equipar (`EquipPanel`, `destination === 'ATK'`, prata);
  - destino de troca com a última do Ataque (`REPLACE_LAST_ATK`, sem prata, com o disco da troca por cima, como hoje);
  - o "Capturar p/ Ataque" (parte 2), prata.
- `CrossedSwords` segue existindo para o `AttackIcon`.
- Peso visual: a espada em pé é alta e fina; ajustar a escala para pesar o mesmo que o escudo azul no botão, conferindo no navegador
  no tamanho real (celular e pc).

## 2. Botão do Roubo vira "CAPTURAR P/"

- Hoje o `StealIcon` desenha "ROUBAR" como `<text>` dentro da caixa SVG de 24. "CAPTURAR P/" (11 caracteres) não cabe legível ali.
- O rótulo à vista sai do SVG e vira texto HTML no botão, acima da figura, com espaço próprio entre os dois (o escudo deixa de colar no
  texto). Fica `aria-hidden` (o nome acessível vem do `sr-only`, como em todo `TileButton`). Fonte e cor iguais às de hoje
  (`--font-texto`, papel, caixa-alta).
- A figura embaixo: espada única de prata (Ataque) ou escudo azul (Defesa).
- `STEAL_TEXT` passa a "Capturar para o seu Ataque" / "Capturar para a sua Defesa" (nome acessível, `title` e dica do botão). Os
  testes que acham o botão por esse nome são atualizados (`plays.test`, `action-bar.test`, `blocked-buttons.test`, `play-art.test` e o
  que mais o `grep` achar, e2e incluído).
- O "ROUBAR"/"CAPTURAR" é texto à vista por pedido do autor, só neste botão (exceção já registrada para o "ROUBAR"; o verbo muda).

## 3. Nível do bot no placar

- No treino (fora do tutorial), o título do oponente no placar (`FightHud`, o `<h2>` do nome) mostra `Bot (Médio)`; o CSS já põe em
  caixa-alta: **BOT (MÉDIO)**. Nomes dos níveis de `LEVEL_NAME` (Fácil, Médio, Difícil).
- De onde vem: o `Table` já recebe `training` e `tutorial`; ele passa ao `FightHud` o rótulo do oponente. Online, no tutorial e no
  replay, nada muda.
- Só o título visível. "Vida de Bot", os textos de iniciativa do leitor de tela e tudo o mais seguem com `names` (o "Bot").
- Celular: conferir que "BOT (DIFÍCIL)" não corta no placar; se cortar, o `truncate` atual segue valendo (reticências), e a decisão de
  encolher fica com o autor.

## 4. Inspecionar carta segurando

### Comportamento

- Pressionar (mouse, toque ou caneta; ponteiro primário) sobre qualquer carta de face aberta da mesa: a sua mão, as fileiras e zonas dos
  dois, a Guarda, os buffs, o cemitério e as cartas do Equipar. Vale também no replay. Cartas com cadeado também.
- Depois de 150 ms segurando, aparece sobre a própria carta uma barra que enche (`[███░░░]`) com o texto **"Mantenha para inspecionar
  carta"** logo acima. Um toque rápido não mostra nada.
- Aos 600 ms, a carta grande abre. Soltar antes: a barra some e o toque segue normal (escolher, jogar, abrir o cemitério).
- Andar `DRAG_THRESHOLD_PX` (8 px, importado de `useCardDrag`) antes dos 600 ms cancela a inspeção: o gesto é arrasto.
- Aberta, a carta fica até: toque fora dela, `Esc`, ou o botão fechar (X). Soltar o dedo não fecha.
- O soltar que abriu a carta nunca vira jogada: o clique que o navegador manda depois é engolido (ouvinte de clique em captura na janela,
  com janela de graça, o mesmo padrão do `useCardDrag`).
- Ao abrir, um arrasto pendente (antes do limiar) morre: o gesto de arrastar não pode começar por baixo da carta aberta.

### A carta grande

- Redesenhada a partir da `Card` do motor (não um clone do DOM), no tamanho `field` dentro de uma caixa grande (a `field` mede pela
  largura do contêiner, `cqw`), vestindo a aparência do dono: `LookZone` com o dono achado pela zona onde a carta está na `view` (sua mão
  e zonas: você; as do oponente: ele; cemitério e o resto: `null`, igual à mesa hoje). Sem anel de seleção, marcas de "novo", foco ou
  `data-card-id` (os testes de arrasto contam `[data-card-id]`).
- Carta que não está na `view` (as cópias das cenas, sem `data-card-id`) não abre nada.
- Efeitos: inclinação 3D seguindo o ponteiro (`perspective` + `rotateX/Y`, como a mão já faz) e um reflexo de luz translúcido que corre
  na face conforme a inclinação (gradiente movido com `translate`/`opacity`, sem inversão claro↔escuro; respeita a regra de
  fotossensibilidade). Uma entrada curta de escala ao abrir.
- Movimento reduzido: sem 3D, sem reflexo em movimento, sem a entrada; a carta só aparece.
- Fica num `<dialog>` aberto com `showModal()`: entra na camada de cima, acima do cemitério (`GraveyardDialog`) e de outros modais; o
  `Esc` fecha só a inspeção.

### Celular

- O toque longo do sistema não pode competir: `contextmenu` com `preventDefault` nas cartas, `-webkit-touch-callout: none` e
  `user-select: none` nelas.

### Regras do repositório

- Texto à vista na mesa é só para erro ou algo automático; o "Mantenha para inspecionar carta" é exceção pedida pelo autor
  (2026-12-10), só durante o gesto.
- A carta grande e o gesto entram por `import()`/`React.lazy` onde pesarem (orçamento de 205 KB gzip do JS inicial).

### Onde mora (para o plano)

- Núcleo puro e testável em `model/`: achar carta e dono na `view` por id.
- O gesto num gancho próprio (`useCardInspect`), ouvindo `pointerdown` em captura na janela, achando `closest('[data-card-id]')`;
  montado uma vez no `Table` (que tem a `view` e serve treino, online, tutorial e replay).
- A carta grande num componente próprio.

## Decisões (de quem)

| Decisão | Quem |
|---|---|
| Espada única no Equipar (Ataque e troca) e no Capturar p/ Ataque; o resto segue cruzado | autor |
| "CAPTURAR P/" à vista; nome acessível e dica "Capturar para…" | autor |
| Rótulo fora do SVG, em HTML | Claude (não cabe no SVG) |
| Nível só no título do placar, "BOT (MÉDIO)"; tutorial e replay sem nível | autor |
| Inspeção: abre e fica; cartas abertas, incluindo cemitério e cadeado; 3D + reflexo; sem efeitos com movimento reduzido | autor |
| 600 ms para abrir, barra a partir de 150 ms sobre a carta | autor (aceitou a proposta) |
| Carta redesenhada com a aparência do dono | autor (aceitou a proposta) |
| Mesmo gesto no replay; nada de atalho de teclado | Claude |

## Abordagens consideradas

- **Inspeção, desenho da carta grande:** redesenhar a partir do motor (escolhida: nítida, aparência certa, independe do tamanho de origem)
  × clonar o DOM da carta (as cartas `mini` dependem de `--mini-w` do lugar de origem e quebrariam fora dele).
- **Inspeção, onde ligar o gesto:** um gancho só, por delegação em `data-card-id` (escolhida: pega toda carta sem tocar cada lugar)
  × uma prop em cada `Card` (mexe em todo lugar que desenha carta, e o cemitério e o Equipar ficariam de fora fácil).
- **Rótulo do Capturar:** HTML no botão (escolhida) × `<text>` menor no SVG (ilegível com 11 caracteres).
- **Nível do bot:** rótulo só no `FightHud` (escolhida, "só no placar") × mudar o apelido do assento (vazaria para o histórico e as
  partidas guardadas).

## Testes (o que provar)

- Espada: os destinos ATK e REPLACE_LAST_ATK do Equipar e o Capturar p/ Ataque desenham a espada em pé (`data-arte`); o Atacar segue com o
  par cruzado.
- Capturar: o texto à vista é "CAPTURAR P/"; o botão se acha por "Capturar para o seu Ataque/Defesa".
- Bot: no treino, o placar diz "Bot (Médio)"; no tutorial e online, só o nome; "Vida de Bot" não muda.
- Inspeção (unidade, com timers falsos): toque curto ainda joga; segurar 600 ms abre e não joga; andar 8 px cancela e o arrasto segue;
  `Esc` e toque fora fecham; carta do cemitério abre por cima do diálogo; movimento reduzido não aplica transformações.
- Navegador (celular e pc): sem menu do sistema no toque longo; barra e texto legíveis; 3D e reflexo.
