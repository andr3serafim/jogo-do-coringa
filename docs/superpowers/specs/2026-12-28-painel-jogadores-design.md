# Painel de jogadores

**Estado:** a primeira versão (o que ela mostra e faz) foi aprovada pelo autor em 2026-12-28. Este texto e o protótipo esperam a aprovação dele.
O que está marcado com **[P]** é proposta deste documento, e ele pode trocar.

**A referência visual** é `2026-12-28-painel-jogadores-prototipo/prototipo.html` (abre sozinho no navegador, com jogadores inventados). No visual vale
o protótipo; nas regras, este texto. `Panel.tsx.txt` e `panel.css.txt` são a fonte dele, feita com as peças do menu; `banco-rascunho.sql` é o
banco do §4, provado num Postgres descartável. Os três são rascunho: servem de ponto de partida, não de código pronto.

**Depende de:** guizos no ar (PRs 123 e 125, com `coins_on` ligado). Antes disso, nada daqui se constrói nem se aplica no banco.

## 1. Para quê

O autor quer saber quem joga e premiar alguém de vez em quando, sem escrever SQL. Hoje dar guizos já existe (`private.deliver`, motivo `GIFT`), mas
à mão, no editor do Supabase, com o id da conta copiado de outra tela.

**Objetivos**

- Ver, numa tela, cada conta: apelido, nível, partidas, vitórias, tempo online, guizos e quando jogou.
- Dar guizos a uma pessoa com um motivo, que ela lê na Jornada.
- Só a conta do autor entra, e quem garante isso é o banco.

**Fora desta versão:** liberar decks (hoje todos são livres), pets (ainda não existem), dar itens, tirar guizos, mexer em XP ou nível, trocar apelido,
bloquear ou excluir conta, busca e filtros, gráficos, mais de um administrador com permissões diferentes, aviso ao jogador na hora do presente.

**O que seria um fracasso mesmo funcionando:** outra pessoa ver a lista; um presente sair duas vezes por causa de um toque repetido ou da rede; o autor
dar guizos à pessoa errada sem ter como perceber antes.

## 2. As abordagens

| | O que é | Troca | |
|---|---|---|---|
| **A** | Uma página do próprio jogo, `/painel`, que fala com o banco por função | O endereço é público, mas os dados não: sem a permissão, o banco recusa | **Escolhida** |
| B | Um site separado, só do autor | Mais um deploy, mais um login e mais uma chave para cuidar, por uma lista de poucas contas | |
| C | Continuar no editor do Supabase, com consultas prontas | Nada a construir, mas é fácil errar a conta ou o valor, e não serve no celular | |

Dentro da A, os pedidos vão direto ao banco, com a sessão de quem entrou, como na Jornada. Passar pelo servidor do jogo não daria nada a mais e poria
a chave secreta dele, que abre o banco inteiro, no caminho de um pedido vindo da web.

## 3. O que o autor vê

### 3.1 A lista

`/painel`, com o fundo e o papel do menu. Uma linha por conta, quem jogou por último primeiro: a insígnia do nível com a inicial do apelido, o apelido,
quando jogou e o saldo de guizos. A conta do autor traz "Você". Conta sem apelido aparece como "Sem apelido", nunca com o nome do Google nem o e-mail.

### 3.2 A ficha

Tocar na linha abre a ficha embaixo dela, uma de cada vez: partidas, vitórias, tempo online e o dia em que a conta foi criada.

- **Partidas:** recibos com vitória ou derrota. As sem resultado não contam.
- **Tempo online:** a soma da duração de todas as partidas online da conta, também as sem resultado. O treino não entra, e a ficha diz isso.
- Os recibos existem desde 25/12/2026: o que foi jogado antes não aparece.

### 3.3 Dar guizos

1. **Dar guizos** abre o formulário na ficha: quatro atalhos (10, 50, 100, 300), a quantidade (de 1 a 1.000 **[P]**) e o motivo (de 1 a 60 letras **[P]**).
2. Enquanto ele escreve, a prévia mostra a linha que o jogador vai ler na Jornada: "Presente", o dia, o motivo e o valor.
3. O botão não dá nada ainda: troca para a pergunta "Dar 50 guizos a Zé Trinca? O saldo vai de 210 para 260.", com **Sim, dar** e **Voltar**.
4. Depois do sim, a ficha diz "Pronto: 50 guizos para Zé Trinca." e o saldo da linha muda para o que o banco devolveu.

Não há desfazer na tela **[P]**: um engano se acerta à mão, como o `supabase/LEIAME.md` já explica. O saldo do jogador pode ter mudado desde que a lista
abriu; por isso o número final é sempre o do banco.

### 3.4 Quando não dá

| O que houve | A tela |
|---|---|
| Convidado, ou conta sem a permissão | A mesma tela de endereço que não existe (`NotFound`). Nada diz que há um painel |
| A lista não chegou | "Não deu para buscar os jogadores agora.", com **Tentar de novo** |
| O presente não teve resposta | "Sem resposta. Tentar de novo não paga duas vezes.", com o formulário como estava. Tentar repete o mesmo pedido |
| Guizos desligados | A lista aparece sem saldo, e o botão **Dar guizos** não |

**[P]** Nenhuma tela do jogo leva ao `/painel`: o autor guarda o endereço. Se a sessão dele tiver vencido, ele entra pelo Início e volta.

## 4. O banco

Uma migração, provada em rascunho (`banco-rascunho.sql`): os 187 testes de banco da branch dos guizos passaram com ela, mais um que cobre as recusas abaixo.

- **`private.admins`**: a conta de quem administra. Nasce **vazia**: o repositório é público, então nem id nem e-mail entram na migração. A linha do autor
  entra à mão, no editor do Supabase, depois de aplicar. Fechada à API, como as outras de `private`.
- **`private.wallet_log.note`**: o motivo escrito, só nos presentes do painel. Não vai na `source`, que tem limite de 100 e é o que impede pagar duas vezes.
- **`private.deliver`** ganha `note` no fim. Tem que ser `drop` e `create`: um `create or replace` com um argumento a mais criaria uma segunda função,
  e as chamadas de hoje ficariam ambíguas. Refaça o `revoke` dela.
- **`private.admin()`**: quem pede, ou recusa com `42501`. É a primeira linha das duas funções abaixo.
- **`admin_players()`** devolve `{ total, players: [{ id, me, nickname, createdAt, level, coins, games, wins, minutes, lastPlayed }] }`, até 200 contas. Só lê:
  não paga recibo pendente. O nome do Google e o e-mail não saem do banco.
- **`admin_give_coins(player, gift, coins, note)`** devolve `{ coins }`, o saldo novo. Confere os limites de novo (`22023`), recusa com os guizos desligados
  (`55000`) ou se a conta não existe mais (`P0002`), trava o perfil e chama `deliver` com a fonte `autor:<gift>`.
- **`gift`** é um id que a web sorteia quando a pergunta do passo 3 aparece e guarda até ter resposta. Repetir o mesmo não paga de novo e devolve o
  saldo. Voltar e mudar algo sorteia outro.
- **`my_wallet`** passa a mandar `note` em cada linha do extrato (`null` nas outras).

## 5. A web

- Rota `painel` no `router.ts`, com a tela em `lazyScreen`: nada dela no JavaScript inicial.
- Leitura e recusa no molde do que já existe: os pedidos no `AuthPort` (`app/supabase.ts`), o tempo limite e a conta que mudou no caminho como em
  `app/wallet.ts`, e a resposta conferida em `model/`, como em `model/wallet.ts`. Aqui a recusa `42501` precisa se distinguir da falta de resposta.
- Os textos num arquivo próprio, fora do `progress-copy.ts`.
- Na Jornada, a linha "Presente" mostra o motivo depois da data, como a prévia. Sem motivo, fica como hoje.
- As peças: `MenuScreen`, `MenuPanel`, `MenuField`, `StampButton`, `LevelFrame` e `Coins`. A linha da lista é um botão com `aria-expanded`.
- `/privacidade`: já diz que quem administra vê o registro, os guizos e os prêmios. Falta só dizer que um presente guarda também o motivo escrito.

## 6. Os testes

- **Banco:** as três recusas de entrada (sem sessão, conta comum, tabela lida direto), a soma das partidas e do tempo, o presente repetido que paga uma vez,
  os limites, os guizos desligados, a conta excluída, e o motivo que chega ao `my_wallet` do jogador e a mais ninguém.
- **Tela:** convidado e conta comum veem o `NotFound`; a pergunta antes de dar; o mesmo `gift` ao tentar de novo e outro ao mudar o valor; o saldo do banco
  na linha; o motivo na Jornada.
- **À vista:** celular de 390 px e PC de 1366 × 768, nos dois temas.

## 7. A ordem para pôr no ar

1. Guizos no ar e conferidos.
2. Cópia de segurança nova, como manda o `supabase/LEIAME.md`; a migração; o verificador de segurança; outra cópia e o ensaio de restauração.
3. A linha do autor em `private.admins`, à mão, por ele.
4. O deploy da web, quando ele pedir.
5. A prova: ele abre `/painel`, dá 10 guizos à própria conta e lê o motivo na Jornada. Depois, abre `/painel` numa janela anônima e vê o endereço que não existe.

## 8. Depois

Cada um destes espera o que falta existir, e entra como mais um bloco da ficha: dar itens (o `deliver` já aceita), liberar decks (quando eles
passarem a abrir por nível, progressão §10) e ver pets (progressão §9).
