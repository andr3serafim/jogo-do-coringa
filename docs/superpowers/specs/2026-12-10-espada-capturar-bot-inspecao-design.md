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
- O Roubo S+ (`SUPER_STEAL_DETAIL`), o histórico e as regras seguem dizendo "roubar"/"Roubo". A carta continua sendo o Roubo; só o
  botão de jogada muda. Exceção: a frase do tutorial que manda tocar no botão (`tutorial-copy.ts`, "escolha o Roubo para o seu Ataque ou
  para a sua Defesa") passa a nomeá-lo como ele aparece: "escolha Capturar para o seu Ataque ou para a sua Defesa".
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
- Também cancelam a espera, sem abrir: `pointerup`, `pointercancel` (a rolagem num lugar sem arrasto o dispara), a perda do foco da
  janela, `Esc`, e a carta sumir do DOM ou da `view` antes dos 600 ms.
- Aberta, a carta fica até: toque fora dela, `Esc`, ou o botão fechar (X). Soltar o dedo não fecha. Chegando um `state` novo em que a carta
  já não está, a aberta segue mostrando a foto de quando abriu, até fechar.
- O soltar que abriu a carta nunca vira jogada: o clique que o navegador manda depois é engolido (ouvinte de clique em captura na janela,
  com janela de graça, o mesmo padrão do `useCardDrag`). O engolidor desarma no próximo `pointerdown` ou tecla, para não comer o toque
  no X ou no fundo.
- Ao abrir, um arrasto pendente (antes do limiar) morre: o gesto de arrastar não pode começar por baixo da carta aberta. Conferir no plano
  se o `cancel()` do `useCardDrag` limpa o ponto pendente; os ouvintes da janela seguem vivos mesmo com a página inerte.

### Onde a barra aparece

- A barra e o texto ficam sobre a carta, posicionados pelo retângulo dela. Montados dentro do `dialog[open]` mais próximo da carta (o
  cemitério está na camada de cima: um elemento no `body` ficaria atrás dele); sem diálogo, no `body`.

### A carta grande

- Redesenhada a partir da carta do motor (não um clone do DOM), do jeito que o momento da especial já faz (`Moment.tsx`): `<Card
  size="hand" animated={false} ghost />` (o `ghost` tira o `data-card-id` e esconde do leitor de tela: os testes de arrasto contam
  `[data-card-id]`), ampliada por `scale` numa caixa própria. Sem anel de seleção, marca de "novo" nem foco.
- Vestindo a aparência do dono: `LookZone` com o dono achado pela zona onde a carta está na `view` (como a `Table` faz hoje: a sua mão e
  as suas zonas, você; as do oponente, ele; o cemitério e as pendentes do Equipar, `null`).
- O papel do Selvagem sai da zona, com a mesma regra da mesa (`PlayerField`): nos Bônus de Ataque, J; nos de Defesa, Q; no Reflect, a 2ª
  carta J e a 3ª Q; na mão, o `roleText` da mão (`HAND_ROLE`).
- Zonas procuradas, nesta ordem: `self.hand`, `self.pending`; dos dois jogadores, `attackRow`, `defenseRow`, `attackBuffs`,
  `defenseBuffs`, `guard` e as três cartas do `reflect` (`k`, `j`, `q`); e `view.graveyard`. Id fora delas (as cópias das cenas, sem
  `data-card-id`) não abre nada.
- Efeitos: inclinação 3D seguindo o ponteiro (`perspective` + `rotateX/Y`; reaproveitar `useMenuTilt`, que já tem os 13°/6° da mão, se
  servir) e um reflexo de luz translúcido que corre na face conforme a inclinação (gradiente movido com `translate`/`opacity`, sem
  inversão claro↔escuro; respeita a regra de fotossensibilidade). Uma entrada curta de escala ao abrir.
- Movimento reduzido: sem 3D, sem reflexo em movimento, sem a entrada; a carta só aparece.
- Fica num `<dialog>` aberto com `showModal()`, reaproveitando o `ui/table/Modal.tsx` (sem moldura, fechando no toque fora): entra na
  camada de cima, acima do cemitério e de outros modais; o `Esc` fecha só a inspeção.

### Celular

- O toque longo do sistema não pode competir: `contextmenu` com `preventDefault` nas cartas, `-webkit-touch-callout: none` e
  `user-select: none` nelas.

### Regras do repositório

- Texto à vista na mesa é só para erro ou algo automático; o "Mantenha para inspecionar carta" é exceção pedida pelo autor
  (2026-12-10), só durante o gesto.
- Orçamento de 205 KB gzip do JS inicial: a mesa já está num pedaço carregado sob demanda (as telas entram por `lazy-screen`); o teste
  de fumaça decide se a carta grande precisa de `import()` próprio. Se precisar, o pedaço é pedido aos 150 ms, para a carta não abrir
  atrasada.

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
| A frase do tutorial que manda tocar no botão passa a dizer "Capturar" | Claude (o texto tem de bater com o botão) |
| Carta grande como a do momento da especial (`ghost`, `scale`), dentro do `Modal` existente | Claude (reaproveita o que já existe) |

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
  `Esc` e toque fora fecham; o toque no X depois de abrir não é engolido; carta do cemitério abre por cima do diálogo; um Selvagem nos
  Bônus abre como "J"; a busca na `view` acha cada zona listada; movimento reduzido não aplica transformações.
- Navegador (celular e pc): sem menu do sistema no toque longo; barra e texto legíveis; 3D e reflexo.
