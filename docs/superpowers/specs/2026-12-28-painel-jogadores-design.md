# Painel de jogadores, correio e bloqueio

**Estado:** o que a primeira versão mostra e faz foi decidido pelo autor em 2026-12-28 e está marcado **[A]**. O que está marcado com **[P]** é proposta
deste documento para cumprir um pedido dele, e ele pode trocar.

**A referência visual** é `2026-12-28-painel-jogadores-prototipo/prototipo.html` (abre sozinho no navegador, com jogadores inventados). A barra de baixo
troca entre o painel e o jogo de quem recebe a carta. No visual vale o protótipo; nas regras, este texto. `Panel.tsx.txt` e `panel.css.txt` são a
fonte dele; `banco-rascunho.sql` e `banco-prova.test.ts.txt` são o banco do §5 e a prova dele. São rascunho: ponto de partida, não código pronto.

**Depende de:** guizos no ar (PR 125 na main e `coins_on` ligado). Antes disso, nada daqui se aplica no banco.

## 1. Para quê

O autor quer saber quem joga, falar com as pessoas, premiar e tirar de circulação quem estraga o jogo, sem escrever SQL.

**Objetivos [A]**

- Ver cada conta: apelido, nível, partidas, vitórias, tempo online, guizos e quando jogou.
- Ver, num resumo, como o jogo foi na semana.
- Mandar uma mensagem ao correio de uma pessoa, com ou sem guizos ou presente.
- Desfazer o que mandou.
- Bloquear e desbloquear uma conta.
- Só a conta do autor entra, e quem garante isso é o banco.

**Fora, por decisão do autor [A]:** o histórico do jogador (últimas partidas, XP e guizos linha a linha).

**Fora desta versão [P]:** liberar decks (hoje todos são livres), pets, tirar guizos sem ser desfazendo uma carta, mexer em XP ou nível, trocar
apelido, resposta do jogador, carta para todos de uma vez, busca e filtros, aviso fora do jogo (e-mail ou notificação), ligar e desligar XP e guizos pela tela.

**O que seria um fracasso mesmo funcionando:** outra pessoa ver a lista; um presente entrar duas vezes por um toque repetido ou pela rede; desfazer deixar
alguém com saldo negativo; o banco fora do ar impedir gente de jogar por causa do bloqueio.

## 2. As abordagens

| | O que é | Troca | |
|---|---|---|---|
| **A** | Uma página do próprio jogo, `/painel`, que fala com o banco por função | O endereço é público, mas os dados não: sem a permissão, o banco recusa | **Escolhida [A]** |
| B | Um site separado, só do autor | Mais um deploy, mais um login e mais uma chave para cuidar, por uma lista de poucas contas | |
| C | Continuar no editor do Supabase | Nada a construir, mas é fácil errar a conta, e não serve no celular | |

**O presente vai dentro da carta [P].** A alternativa era ter dois botões, "Dar guizos" e "Mandar mensagem". Um caminho só é mais simples para o autor,
e a pessoa sempre sabe por que ganhou. Quem recebe toca em **Pegar**, e até lá desfazer não mexe no saldo de ninguém.

## 3. O painel (`/painel`)

### 3.1 Últimos 7 dias

| Linha | A conta |
|---|---|
| Contas novas | Criadas nos últimos 7 dias |
| Jogaram | Contas com partida online ou treino que valeu XP |
| Voltaram | De quem jogou entre 14 e 7 dias atrás, quantos jogaram nos últimos 7 |
| Partidas online | Cada partida uma vez, mesmo com duas contas |
| Acabaram com alguém saindo | Das de cima, as que têm quem saiu. Acima de 1 em cada 10, em vermelho: é o ponto de rever do §14 da progressão |

Partida entre dois convidados não deixa recibo, e a tela diz isso. O total com convidados segue só no log do servidor do jogo, que dura 7 dias.

### 3.2 A lista e a ficha

Uma linha por conta, quem jogou por último primeiro: a insígnia do nível com a inicial, o apelido, quando jogou e o saldo. A do autor traz "Você", e a
bloqueada, o selo "Bloqueada". Sem apelido aparece como "Sem apelido", nunca com o nome do Google nem o e-mail.

Tocar na linha abre a ficha embaixo dela, uma de cada vez: partidas (com vitória ou derrota), vitórias, tempo online (a soma de todas as partidas
online), treinos vencidos (os que valeram XP; os outros não chegam ao banco), a criação da conta, os botões e as 5 últimas cartas. Quem não tem
partida nem treino no banco aparece como "Sem partida registrada". Os recibos existem desde 25/12/2026.

### 3.3 Escrever carta

1. A mensagem, de 1 a 300 letras, é obrigatória. Texto puro: endereço não vira link.
2. O presente é opcional: até 1.000 guizos, com atalhos, e um ovo surpresa. A Moldura do Almanaque não entra, porque a Carta do dia promete que ela "só
   sai daqui". O que pode ir mora em `letter_items`, no banco.
3. **Mandar carta** troca para a pergunta "Mandar esta carta a Zé Trinca? Vai com 100 guizos e um ovo.", com **Sim, mandar** e **Voltar**.
4. A carta aparece em "Cartas enviadas", com o estado: não lida, lida, presente à espera ou presente recebido.

### 3.4 Desfazer

Vale para qualquer carta da ficha, com uma confirmação que diz o que acontece. A carta some do correio. Se o presente já tinha sido pego, volta só
o que a pessoa ainda tiver: o saldo nunca fica negativo, e na Jornada aparece um "Acerto".

### 3.5 Bloquear

Pede um motivo de 1 a 100 letras, que só o autor vê, e diz o que muda. O autor não pode bloquear a si mesmo. **Desbloquear** fica na mesma ficha, e tudo
volta como estava.

### 3.6 Quando não dá

| O que houve | A tela |
|---|---|
| Convidado, ou conta sem a permissão | A mesma tela de endereço que não existe (`NotFound`). Nada diz que há um painel |
| O painel não chegou | "Não deu para buscar os jogadores agora.", com **Tentar de novo** |
| Um pedido não teve resposta | "Sem resposta. Tentar de novo não manda duas vezes.", com o formulário como estava. Tentar repete o mesmo pedido |
| Guizos desligados | A lista aparece sem saldo, e a carta vai só com a mensagem |

**[P]** Nenhuma tela do jogo leva ao `/painel`: o autor guarda o endereço. Se a sessão dele tiver vencido, ele entra pelo Início e volta.

## 4. O que muda para quem joga

### 4.1 O correio (`/correio`)

- **No Início**, quem está na conta ganha um envelope ao lado do avatar, com o número de cartas por ler ou com presente por pegar.
- **Na tela**, as cartas da mais nova para a mais velha, até 50, com a data, o texto, o presente e a assinatura "Jogo do Coringa". Abrir marca todas como
  lidas; as novas levam o selo "Nova" naquela visita.
- **Pegar** põe o presente na conta: o saldo do alto sobe, e a carta ganha o carimbo "Recebido". Presente não vence.
- Não há resposta. Carta desfeita some sem aviso.
- Na Jornada, o que entrou por carta aparece como "Presente", como o extrato já faz.

### 4.2 A conta bloqueada

| Continua | Para |
|---|---|
| Treinar, ver as partidas anteriores, sair e **excluir a conta** | Criar sala, entrar em sala, buscar oponente, ganhar XP e guizos, a Jornada, a Carta do dia e o correio |

- No Início, no lugar do envelope, um aviso: "Sua conta está bloqueada. Você ainda pode treinar. Para falar com a gente, use o contato em
  Privacidade.". O motivo não aparece.
- Tentar jogar online mostra o mesmo aviso, sem entrar em sala nem na fila.
- Partida em andamento termina normalmente, e conta.

**O limite disto:** o bloqueio prende a conta, não a pessoa. Quem sair da conta joga como convidado, e quem criar outra conta do Google volta do zero.
Fechar isso pediria exigir conta na busca ou bloquear por aparelho ou rede, o que atinge quem não tem culpa. Fica para quando acontecer.

## 5. O banco

Uma migração, provada em rascunho: os 187 testes de banco de hoje passaram com ela, mais um que cobre o que está abaixo.

- **`private.admins`**: a conta de quem administra. Nasce **vazia**: o repositório é público, então nem id nem e-mail entram na migração. A linha do autor
  entra à mão, no editor do Supabase, por ele.
- **`private.blocks`** (conta, motivo, quando) e **`private.letters`** (id, conta, texto, guizos, itens, e as horas de enviar, ler, pegar e desfazer).
  As três tabelas são fechadas à API, e saem com a conta quando ela é excluída.
- **`private.me()`** passa a recusar a conta bloqueada com o código `BLOCK`. Por ela passa tudo o que a pessoa pede, menos excluir a conta.
- **`private.admin()`**: quem pede, ou recusa com `42501`. É a primeira linha das funções do painel.
- **Do painel:** `admin_panel()` (a semana e até 200 contas; só lê), `admin_send_letter`, `admin_undo_letter`, `admin_block` e `admin_unblock`.
- **Do jogador:** `my_letters()` e `take_gift(letter)`, que devolve o correio de novo.
- **`my_progress`** passa a mandar `mail`, o número do envelope (`private.mail_of`). Este pedaço não está no rascunho.
- **Do servidor do jogo:** `is_blocked(account)`, só para a chave dele.
- **Nada entra duas vezes:** o id da carta é sorteado pela tela quando a pergunta aparece e guardado até ter resposta. O presente entra por
  `private.deliver` com a fonte `correio:<id>`, e a volta, com `correio:<id>:volta`. Pegar e desfazer travam o perfil antes: um dos dois ganha.

## 6. O servidor do jogo

- Criar sala, entrar em sala e entrar na fila perguntam `is_blocked` antes de sentar quem veio com login. Bloqueada: 403 `ACCOUNT_BLOCKED` (na fila, a
  recusa equivalente). Convidado não pergunta nada.
- É uma exceção à regra de não esperar o banco. Por isso o prazo é curto, 1 segundo **[P]**, e **sem resposta a pessoa joga**: banco fora do ar não pode
  parar o jogo.
- O nome `BLOCKED` já é o do apelido recusado: use outro.
- A conta continua fora de log, mensagem e contador. O log pode dizer que houve uma recusa, nunca de quem.

## 7. A web

- Rotas `painel` e `correio` no `router.ts`, com as telas em `lazyScreen`. Só o envelope entra no JavaScript inicial, que tem teto de 205 KB.
- Os pedidos no `AuthPort` (`app/supabase.ts`), o tempo limite e a conta que mudou no caminho como em `app/wallet.ts`, e a resposta conferida em
  `model/`. As recusas `42501` e `BLOCK` precisam se distinguir da falta de resposta.
- O envelope não pode cobrir o emblema do Início a 360 px nem mudar a conta da altura (`menu.css`).
- **`/privacidade`**, no mesmo PR e com a aprovação do autor: as cartas que a pessoa recebe e, se a conta for bloqueada, o bloqueio e o motivo.

## 8. Os testes

- **Banco:** os do rascunho, mais o `mail` do `my_progress`: quem não administra é recusado em cada função; a carta repetida; pegar duas vezes; pegar a
  carta de outra pessoa; desfazer antes, depois e com parte já gasta; os limites; bloquear, desbloquear e excluir a conta bloqueada; a semana.
- **Servidor:** a conta bloqueada nas três entradas; o banco lento ou fora do ar deixa jogar; o convidado não gera pergunta; nada da conta no log.
- **Tela:** o `NotFound` de quem não administra; a pergunta antes de mandar; o mesmo id ao tentar de novo; o envelope; pegar; o aviso de bloqueio.
- **À vista:** 360 e 390 px e 1366 × 768, nos dois temas.

## 9. Em quantas partes e em que ordem

Tamanho **G**, em três PRs. Cada um para e espera o autor.

1. **O banco:** a migração e os testes. Cópia de segurança antes, verificador de segurança, outra cópia e o ensaio depois, como manda o
   `supabase/LEIAME.md`. A linha do autor em `private.admins`, por ele.
2. **O servidor e o jogo de quem recebe:** a recusa da conta bloqueada, o envelope, o correio, o aviso e a `/privacidade`. Antes do painel, para nenhuma
   carta ser mandada a um correio que não existe.
3. **O painel.**

A prova final é dele: manda a si mesmo uma carta com 10 guizos, pega, desfaz e vê o saldo voltar; bloqueia e desbloqueia uma segunda conta sua; abre
`/painel` numa janela anônima e vê o endereço que não existe.

## 10. Depois

- **Com a loja (E5):** quantos guizos circulam e o saldo mediano, para acertar os preços.
- **Com o ranking (E7):** trocar apelido ofensivo e tirar uma conta da lista, que o §8 da progressão já dá ao autor.
- **Com os pets (E8):** devolver um pet perdido por erro do jogo (§14 da progressão), e a comida entra em `letter_items`.
- **Quando houver mais gente:** busca na lista, carta para todos sem presente e um jeito de o jogador denunciar. Hoje não há denúncia, e o chat não fica
  guardado: o autor só sabe de uma ofensa se alguém contar.
