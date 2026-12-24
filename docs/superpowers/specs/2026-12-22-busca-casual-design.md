# Busca casual de partidas

**Estado:** aprovado pelo autor em 2026-12-22, com seis ajustes já incorporados e marcados **[A]**: som ao achar o oponente, limite de 3 min,
sem Workers Paid por enquanto, a tela "André × Duda" com a localidade, dicas durante a espera e a abertura com os decks. O **protótipo das
três telas e os textos das 25 dicas também foram aprovados** em 2026-12-22 e estão marcados **[V]**. As **etapas 1** (servidor), **3** (telas) e **4** (a abertura com os decks) estão implementadas.

**A referência visual** é `2026-12-22-busca-casual-direcoes/prototipo.html` (abre sozinho no navegador; a fonte é `fonte.html`, e o
`montar.mjs` o regera). Onde este texto e o protótipo divergirem no visual, vale o protótipo; nas regras, vale este texto.

Decisão de partida: o jogo se abre a desconhecidos, e quem busca espera numa **tela de espera**. O que está marcado com **[P]** é proposta
deste documento para cumprir um pedido dele ou uma consequência técnica, e ele pode trocar.

## 1. Para quê

O jogo nasceu para amigos, por link. A busca deixa jogar quem não tem com quem. É o primeiro de três projetos: **busca casual → contas
(banco e login com Google) → ranking**. Vem primeiro porque não depende dos outros e mede o maior risco deles: haver gente para jogar.

**Objetivos**

- Achar um oponente com um toque, só com o apelido.
- Nunca prender alguém: a saída para o treino ou para o link está sempre à vista.
- Saber, com números, se há movimento que justifique contas e ranking.

**Fora desta fase:** conta, login, ranking, level, pareamento por nível, notificação push, frases prontas entre desconhecidos,
denúncia, treinar enquanto a busca continua, espectadores.

**O que seria um fracasso mesmo funcionando:** alguém olhar uma tela parada sem saber o que fazer; achar que joga com uma pessoa e ser um
bot; cair numa partida em que o outro nunca aparece.

## 2. O que o jogador vê

### 2.1 Jogar online

O apelido sobe para o topo da tela, comum à busca e à criação de sala. A busca é a ação principal (ouro).

```
  JOGAR ONLINE
  Seu apelido  [ André              ]

  ┌ Buscar oponente ───────────────┐
  │ Jogue com quem estiver online. │
  │ [ BUSCAR ]                     │
  └────────────────────────────────┘
  ┌ Criar sala ────────────────────┐
  │ Vida inicial  300 [500] 800    │
  │ [ Criar sala ]                 │
  └────────────────────────────────┘
  ┌ Entrar numa sala ──────────────┐
```

**[P]** Quem ainda não fez nem pulou o tutorial vê no painel da busca um link "Primeira vez? Aprenda jogando". Ele não bloqueia.

### 2.2 A espera (`/buscar`)

```
  PROCURANDO OPONENTE…
          0:12

   [seu Coringa]   ×   [ ? ]
       ANDRÉ        QUEM SERÁ?

  ┌ VOCÊ SABIA? ─────────── ‹  › ──┐
  │ [K][J][Q]  Reflect             │
  │ Devolve o ataque a quem atacou │
  └────────────────────────────────┘
  [ Cancelar ]

  Enquanto isso, você pode sair da busca e:
  Treinar com o bot  ·  Chamar um amigo
```

- **[A] Dicas do jogo** durante toda a espera: combinações, ataques especiais, efeitos e estratégia. **[P]** Trocam sozinhas a cada 8 s, em
  ordem sorteada e sem repetir, e as setas trocam na hora. As sete combinações saem da consulta de ataques especiais que o jogo já tem, com as
  mesmas cartas desenhadas; as demais (quadra, quina e Slot da Sorte, Fortaleza, Defender, cura…) ganham texto novo, que o autor aprova. Os
  números vêm do motor ou são amarrados a ele por teste: dica errada ensina errado.
- **[V] O duelo:** a sua carta do Coringa diante de uma carta virada, que gira e troca de deck a cada 2,4 s. Com movimento reduzido, fica parada.
- **[V] O painel das dicas** tem altura mínima fixa, para os botões não pularem quando o texto muda, e as cartas usam o deck de quem espera.
  Ele para de trocar sozinho com o ponteiro ou o foco dentro dele.
- **[V] No PC** (a partir de 900 px), duas colunas: o duelo à esquerda, as dicas e os botões à direita. No celular, tudo cabe sem rolar a partir
  de 360 × 640.
- **[V] A dica da Compra extra** depende das regras 20: só entra no sorteio quando elas estiverem na `main`.
- As dicas não são anunciadas pelo leitor de tela a cada troca, para não atropelar o aviso de oponente encontrado.
- Mostra só o tempo decorrido. Sem estimativa nem "pessoas na fila": os dois são baixos ou incertos e só desanimam.
- **[P]** Aos 30 s, o texto muda para "Está demorando. Pode não haver ninguém agora.". **[V]** Ao lado de
  "Cancelar" aparece o botão de ouro "Sair e treinar", e o link vira "Sair da busca e chamar um amigo".
- Treinar e chamar um amigo **saem da busca**. O texto diz isso antes do toque.
- **[A]** Aos **3 min** a busca termina: "Ninguém apareceu desta vez" e "Você procurou por 3 minutos.", com "Buscar de novo", "Treinar com o bot" e "Chamar um amigo".
- Recarregar a página entra de novo, no fim da fila. Abrir `/buscar` sem apelido guardado leva a `/jogar`.
- Queda de rede: "Reconectando…" e nova entrada no fim da fila.
- A tela pede ao navegador que o celular não apague sozinho durante a espera (Screen Wake Lock). Sem suporte, segue sem isso, em silêncio.

### 2.3 Oponente encontrado

```
        OPONENTE ENCONTRADO!

     ANDRÉ     ×     DUDA
    (bandeira)    (bandeira)
      Brasil        Brasil
     São Paulo       Bahia

        [ JOGAR ]   0:12
```

- **[A] A tela "André × Duda"**: os dois apelidos em carimbo, com a fonte e o tratamento do "Vitória"/"Derrota" do fim da partida. Embaixo, a
  bandeira e o nome do país e, em texto pequeno, o estado, se houver.
- **[V] A composição:** a tela dividida em duas, o seu lado rosa e o do oponente verde, com um medalhão de tinta e ouro no meio. No celular, o
  oponente em cima e você embaixo, como na mesa; no PC, você à esquerda. Apelido comprido com espaço quebra em duas linhas, e a letra encolhe
  até caber. Depois do toque em Jogar, o botão dá lugar a "Esperando Duda…".
- **[A] Um som próprio** toca quando o oponente aparece, diferente dos sons da mesa. **[P]** O celular também vibra, onde o navegador deixa. Quem
  desligou o som do jogo não o ouve, mas vê a tela, o título da aba e sente a vibração.
- **[P]** A sua localidade aparece do seu lado, igual à dele: assim cada um vê o que o outro está vendo.
- **[P]** Cada um tem 15 s para tocar em **Jogar**. O toque prova que há alguém ali: uma tela à vista pode estar abandonada, e confirmar
  sozinho deixaria o outro esperando até o W.O.
- Com a página em segundo plano, o título da aba também muda para "Oponente encontrado!".
- Os dois confirmaram: a mesa abre direto no Equipar, sem o lobby e sem "Estou pronto".
- Alguém não confirmou: quem confirmou **mantém o lugar** na fila e lê "O oponente não respondeu. Procurando outro…". Quem não confirmou
  sai e, ao voltar, lê "Você saiu da busca porque não respondeu", com "Buscar de novo".

**Limite aceito:** quem bloqueia o celular ou troca de app pode perder o aviso, porque a conexão cai e o som em segundo plano depende do
navegador. Para esses casos, só push resolveria.

**A localidade**

- É estimada pela Cloudflare a partir do IP, sem pedir permissão de GPS. Pode errar o estado, sobretudo em rede móvel, e uma VPN a muda. Sem
  dado (ou pela rede Tor), a linha some, sem "desconhecido".
- As bandeiras são SVG: no Windows, o Chrome mostra as de emoji como letras ("BR"). Precisam de licença livre, listada em `LICENSES.md`. O nome
  do país vem do navegador, em pt-BR. Os estados do Brasil têm lista própria, com acento.
- **Privacidade [P]:** só país e estado, nunca cidade nem IP. Vão do servidor ao oponente e somem com a busca: não entram na sala, nos
  contadores nem no log. Embaixo do botão Buscar, uma linha avisa: "Seu país e estado aparecem para o oponente".

### 2.4 A abertura com os decks **[A]**

- Ao abrir a mesa, uma cena curta apresenta os dois lados: apelido, deck e raça do Coringa de cada um, com as cartas de verdade se
  enfrentando. Depois dela, o Equipar.
- **[V] A sequência:** os dois panos fecham a mesa; cinco cartas de cada lado chegam de costas e viram, com o Coringa no meio; entram o apelido
  e o nome do deck; os dois Coringas recuam, avançam e batem; a faixa "Hora do Duelo!" abre (era "Começa a peleja!"; pedido do autor, 2026-12-22); as cartas saem para as mãos.
- **[V]** Dura **4,45 s**; com movimento reduzido, um quadro parado de **2,6 s**. O relógio dos dois fica parado até o fim dela, com a folga de cena que o servidor
  já usa. Um toque pula só para quem tocou.
- **[P]** Vale na primeira partida de toda sala online, da busca e por link. Não se repete na revanche nem aparece no treino.
- Quem volta de uma queda no meio dela vai direto para a mesa.
- Se a arte de um deck ainda não chegou, a cena mostra o nome sem ela e não atrasa a partida.
- Valem as regras das cenas: no máximo uma inversão de tela, nada de clarões repetidos; com movimento reduzido, quadro parado.
- **[V]** Os tempos, as distâncias e as curvas são os da função `abertura()` do `fonte.html`. O som e o ritmo ao vivo só foram conferidos em
  quadros parados: o autor os confere de novo no jogo, antes do merge da etapa 4.

### 2.5 A partida e o fim

- Regras, relógio, reconexão de 60 s e W.O. são os de hoje. Vida inicial: a padrão (500).
- **Com chat**, desde 2026-12-24, a pedido do autor (antes, "Sem chat"): texto livre com filtro, links barrados e silenciar
  (`2026-12-24-chat-fala-design.md` §2.4). O item de copiar o convite some do menu da partida: a sala já está cheia.
- O painel de fim mantém a Revanche e troca "Nova sala" por **"Buscar outro oponente"**, que volta a `/buscar`.
- Dois jogadores podem se reencontrar em seguida. Com pouca gente, evitar a repetição só aumentaria a espera.

## 3. Caminhos considerados

**A experiência**

| | Prós | Contras |
|---|---|---|
| **Tela de espera (escolhida pelo autor)** | Simples e clara; a menor das três com pareamento | Com pouca gente, muitos desistem |
| Esperar jogando com o bot | A espera vira jogo | A busca precisa viver durante o treino e interrompê-lo |
| Lista de salas abertas | Sem pareamento | Lista vazia expõe que não há ninguém |

**Onde a fila mora**

| | Prós | Contras |
|---|---|---|
| **Um Durable Object de fila, com WebSocket [P]** | Decide em um lugar só, avisa na hora, hiberna enquanto espera; mesma tecnologia da sala | Um objeto único atende todas as buscas, o que sobra para este volume |
| Perguntar ao servidor a cada poucos segundos | Sem conexão aberta | Gasta requisições durante a espera e atrasa o aviso |
| Banco de dados | Serviria ao ranking | Traz o banco para uma fase que não precisa dele |

## 4. Como funciona

### 4.1 A fila

- Classe nova `Queue`, um objeto só, com migração própria no `wrangler.jsonc` (`v2`). A `Room` não migra.
- Segue a divisão do servidor: a decisão no `core` puro (relógio e sorteio por parâmetro), o `worker` fino. Rota: `GET /api/queue/ws`, com a
  conferência de origem da sala.
- O estado de cada um (apelido, aparência, instante de entrada, par) fica no anexo do próprio socket: sobrevive à hibernação e some com a
  conexão. O objeto guarda no storage só os contadores da §6.
- **Ordem:** o par é sempre os dois mais antigos que podem jogar entre si. Quem confirmou e perdeu o par conserva o instante de entrada.
- **Mensagens do cliente:** `enter` (versão do protocolo, apelido, aparência, id do navegador) e `confirm` (o par). Sair é fechar o socket.
- **Mensagens do servidor:** `waiting`, `found` (par, apelido, localidade e aparência dos dois, prazo), `seat` (código, token, assento) e `ended` (motivo).
- Um alarme só: o mais próximo entre o prazo de confirmação, o limite de 3 min e os 10 s para mandar o `enter`.
- Na hora de formar o par, quem está há mais de 90 s sem sinal sai da fila. São 90 s, e não os 45 s da sala, porque o navegador atrasa o `ping`
  das abas em segundo plano. O par com quem caiu há menos tempo é coberto pelo prazo de 15 s.
- A localidade é lida no Worker e segue ao objeto da fila por um cabeçalho interno, que substitui qualquer um mandado pelo cliente.
- Falha ao criar a sala: os dois voltam à fila nos seus lugares.

### 4.2 A sala da busca

- A fila cria a sala já com os dois assentos e entrega a cada um o seu token. O cliente o guarda como hoje e troca o endereço para
  `/s/<código>`: recarregar, reconectar e o replay funcionam sem caminho novo. A troca **substitui** a entrada do histórico: o Voltar não pode
  cair em `/buscar` e pôr a pessoa na fila sem ela pedir.
- A aparência do oponente vai já no `found`: os segundos da confirmação servem para baixar a arte do deck dele. Sem isso, quem entra por último na
  sala só a conheceria com a abertura já começando.
- **Toda saída de `/buscar`** (cancelar, treinar, chamar um amigo, trocar o apelido) também substitui a entrada do histórico.
- A tela de espera já carrega o pedaço da mesa. Em rede lenta, ele gastaria os 20 s da largada e o relógio do Equipar.
- A sala da busca recusa `join` e, antes da largada, trata o `leave` como quem não chegou. Hoje o `leave` libera o assento, e alguém com o
  código entraria.
- O registro da sala ganha um campo opcional de origem (`QUEUE`), e o `room` o leva ao cliente. Sala sem o campo é a de link.
  `STATE_SCHEMA`, `RULES_VERSION` e o motor não mudam.
- **A largada** acontece quando os dois assentos estão conectados. Não basta criar os dois como "prontos": a largada de hoje desmarca o pronto
  de quem ainda não chegou, e a queda no lobby também.
- **Quem não chega:** se a partida não larga em 20 s, a sala fecha com um código próprio, que entra nos fechamentos finais (senão
  o cliente tentaria reconectar a uma sala apagada). Quem estava nela volta sozinho à busca, no fim da fila, com o aviso "O oponente não
  chegou. Procurando outro…". Não conta como W.O.
- Até largar, a tela é "Preparando a partida…", e não o lobby.
- **O chat passa pelo filtro do servidor** (`CHAT_BLOCKED`), que a sala por link não tem (`2026-12-24-chat-fala-design.md` §4).

### 4.3 Abuso

- Limite por IP próprio para entrar na fila: **[P]** 20 por minuto. Redes móveis dividem o mesmo IP entre muita gente; menos que isso barraria
  inocentes.
- **[P]** Teto de 200 pessoas na fila. Acima dele: "Muita gente buscando agora. Tente em instantes".
- **O mesmo navegador não joga contra si:** um id aleatório guardado nele impede o par. A segunda aba toma o lugar da primeira, como na sala.
  O id não vai a log. Dá para burlar, e sem ranking não há o que ganhar com isso.
- **Apelido:** só na busca, um filtro de termos ofensivos em pt-BR (sem acento, sem caixa, trocas comuns como `0` por `o`), por palavra
  inteira para não barrar nomes comuns, e a recusa de controles de direção de texto. A mensagem pede outro apelido, sem acusar. O filtro
  falha às vezes; bloqueio e denúncia de verdade pedem contas.

## 5. Custo

- **Espera:** quase nada. O `ping` é respondido sem acordar o objeto, e cada busca gasta poucas requisições.
- **Partida:** o mesmo de hoje. No plano grátis cabem cerca de 160 por dia pelas linhas gravadas (spec do servidor §9.4) e, no pior caso
  estimado, 115 pela duração. Confira a duração real no painel antes do lançamento.
- **[A] Sem Workers Paid por enquanto:** o público ainda é pequeno. Estourar o plano grátis gera **erro**, não cobrança, até no meio de uma
  partida, inclusive nas salas por link.
- **[P]** Por isso a busca tem um teto de **80 partidas por dia**, cerca de metade da cota, e a outra metade fica para as salas por link. Acima
  dele: "A busca atingiu o limite de hoje. Volte mais tarde ou chame um amigo pelo link". O dia vira às 21h de Brasília (0h UTC), junto com a
  cota da Cloudflare. O teto reduz o risco, não o elimina: revanches e salas por link não entram na conta.
- Bater o teto com frequência é o sinal para reavaliar o Workers Paid (a partir de US$ 5 por mês).

## 6. Como saber se deu certo

- Contadores **por hora**, gravados no objeto da fila e sem apelido, IP ou id do navegador: buscas; pares; pares sem confirmação; limites de
  3 min; tetos do dia; e a faixa de espera, separada entre quem achou par e quem desistiu.
- **Uma busca** é um toque em Buscar (ou em "Buscar de novo" e "Buscar outro oponente"). Recarga, reconexão e volta automática depois de um
  par que falhou não contam como nova.
- **A conta:** cada partida consome duas buscas, então a taxa é `2 × partidas ÷ buscas`. Só a primeira partida de cada sala conta; a revanche
  tem contador próprio.
- A sala da busca avisa a fila quando a partida larga e quando acaba (com a causa), para contar partidas e abandonos. Se o aviso falhar, a
  partida segue e só o número se perde. O log não serve de fonte: o painel pode não o guardar por quatro semanas.
- **[P]** Depois de quatro semanas de divulgação: se **metade das buscas** vira partida e a espera típica de quem achou par fica **abaixo de 1 min** no horário
  combinado, seguimos para contas. Senão, o problema é público, e ranking não o resolve.
- **[P]** Lançar com horário fixo divulgado (por exemplo, todo dia às 20h), para juntar as pessoas.

## 7. Testes

- **Núcleo da fila:** ordem, par, confirmação, prazo, lugar conservado, mesmo navegador, limite de 3 min, tetos, queda entre `found` e
  `confirm`, falha ao criar a sala.
- **Núcleo da sala:** larga com os dois conectados em qualquer ordem, um cai e volta antes da largada, ninguém chega, chat filtrado, revanche;
  a sala de link segue igual.
- **Worker:** hibernação no meio da espera e do par; origem e limite por IP.
- **Localidade:** sem país, Tor, sem estado, cabeçalho forjado pelo cliente.
- **Web:** dicas amarradas ao motor, estados da espera, segundo plano, Voltar depois da partida, apelido recusado, recarga; axe nas telas novas. A tela entra por `import()`, fora do JavaScript
  inicial.
- **E2E:** duas pessoas se acham, jogam e voltam à busca; uma cancela. A fila é global: cada teste precisa esvaziá-la ao terminar, senão o
  seguinte pareia com um resto.

## 8. Riscos

- **Fila vazia** é o mais provável. A tela de espera não o resolve, só oferece saída; o horário combinado é a principal defesa. Se os números
  mostrarem muita desistência por espera, o próximo passo é esperar jogando com o bot.
- **Jogador novo perdido:** o primeiro desistiu sem entender a mesa. O link do tutorial ajuda, mas não garante.
- **Localidade entre desconhecidos:** mostrar o estado a um estranho expõe um pouco cada jogador. O aviso antes da busca é o mínimo; se alguém
  reclamar, o próximo passo é uma opção de mostrar só o país.
- **Deploy:** derruba quem espera (volta sozinho, no fim da fila), e os que sobem o `STATE_SCHEMA` encerram partidas. Evite o horário combinado.

## 9. Etapas

1. **Servidor** (sem nada visível): a fila, a sala da busca, a localidade, os tetos e os contadores.
   Plano: `docs/superpowers/plans/2026-12-22-busca-casual-1-servidor.md`.
2. **Protótipo** das telas e os textos das dicas: **concluído e aprovado** em 2026-12-22.
3. **Tela de busca** (`docs/superpowers/plans/2026-12-22-busca-casual-3-tela.md`): Jogar online, espera com dicas, "André × Duda", som e fim de partida. O fechamento de quem não chegou (4010)
   precisa de tratamento próprio: hoje a web trata um código final desconhecido como versão velha e recarrega a página.
4. **Abertura com os decks**, na mesa (`docs/superpowers/plans/2026-12-22-busca-casual-4-abertura.md`).

Cada etapa é uma branch e um PR, nesta ordem. A busca só vai ao ar com a etapa 3; a 4 pode sair depois, sem travar o lançamento.

O autor lê os contadores por uma rota protegida por um segredo dele (`wrangler secret`). Sem o segredo configurado, a rota não existe.
