# Painel de jogadores, correio e bloqueio

**Estado:** decidido com o autor em 2026-12-28 e revisado contra a `main` 21694493. O que está marcado **[A]** é decisão dele e não muda sem ele aprovar. O
que está marcado **[P]** é proposta deste documento para cumprir um pedido dele, e ele pode trocar.

**O que já foi feito:** as partes 1 (PR 128) e 2 (PR 135) estão no ar desde 28/12/2026. A parte 3, a tela `/painel`, está programada e testada contra o banco
de teste. O plano dela (`docs/superpowers/plans/2026-12-29-painel-3-painel.md`) mudou o §3.2, o §3.3, o §3.5, o §3.7 e o §7, com a aprovação do autor em
29/12/2026, e este texto já traz as mudanças.

**A referência visual** é `2026-12-28-painel-jogadores-prototipo/prototipo.html` (abre sozinho no navegador, com jogadores inventados). A barra de baixo
troca entre o painel e o jogo de quem recebe a carta, e não existe no jogo. No visual vale o protótipo; nas regras, este texto. `Panel.tsx.txt` e
`panel.css.txt` são a fonte dele; `banco-rascunho.sql` e `banco-prova.test.ts.txt` são o banco do §5 e a prova dele. São rascunho: ponto de partida, não
código pronto.

**Depende de:** a E3 na `main` (PRs 123 e 125, já lá). Com os guizos desligados (`coins_on`), tudo funciona menos mandar e pegar presente.

## 1. Para quê

O autor quer saber quem joga e quanto o jogo é aberto, falar com as pessoas, premiar e tirar de circulação quem estraga o jogo, sem escrever SQL.

**Objetivos [A]**

- Ver cada conta: apelido, nível, partidas, vitórias, tempo online, guizos e quando jogou. Vinte por página, no topo da tela.
- Ver o histórico do jogo num botão que abre uma janela: hoje, semana, mês e tudo, com o número de acessos.
- Mandar uma mensagem ao correio de uma pessoa, com ou sem guizos ou item, e desfazer o que mandou.
- Bloquear e desbloquear uma conta, sempre com confirmação.
- Só a conta do autor entra, e quem garante isso é o banco.

**Fora, por decisão do autor [A]:** o histórico de cada jogador (as partidas, o XP e os guizos dele, linha a linha).

**Fora desta versão [P]:** liberar decks (hoje todos são livres), pets, tirar guizos sem ser desfazendo uma carta, mexer em XP ou nível, trocar
apelido, resposta do jogador, carta para todos de uma vez, busca na lista, aviso fora do jogo (e-mail ou notificação), ligar e desligar XP e guizos pela tela.

**O que seria um fracasso mesmo funcionando:** outra pessoa ver a lista; um presente entrar duas vezes por um toque repetido ou pela rede; desfazer deixar
alguém com saldo negativo; o banco fora do ar impedir gente de jogar por causa do bloqueio; contar acessos virar um jeito de seguir pessoas.

## 2. As abordagens

| | O que é | Troca | |
|---|---|---|---|
| **A** | Uma página do próprio jogo, `/painel`, que fala com o banco por função | O endereço é público, mas os dados não: sem a permissão, o banco recusa | **Escolhida [A]** |
| B | Um site separado, só do autor | Mais um deploy, mais um login e mais uma chave para cuidar, por uma lista de poucas contas | |
| C | Continuar no editor do Supabase | Nada a construir, mas é fácil errar a conta, e não serve no celular | |

**O presente vai dentro da carta [P].** A alternativa era ter dois botões, "Dar guizos" e "Mandar mensagem". Um caminho só é mais simples para o autor,
e a pessoa sempre sabe por que ganhou. Quem recebe toca em **Pegar**, e até lá desfazer não mexe no saldo de ninguém.

**O acesso é contado pelo próprio jogo [P].** A alternativa era ler a análise da Cloudflare, que pediria outra chave no servidor, mistura robô com gente e
não separa quem tem conta.

## 3. O painel (`/painel`)

De cima para baixo: **Início** e o botão **Histórico** na mesma linha, o título e o bloco **Jogadores** [A].

### 3.1 Jogadores

Uma linha por conta, quem jogou por último primeiro: a insígnia do nível com a inicial, o apelido, quando jogou e o saldo. A do autor traz "Você", e a
bloqueada, o selo "Bloqueada". Sem apelido aparece como "Sem apelido", nunca com o nome do Google nem o e-mail.

No celular, o apelido fica com a largura inteira, e a data ou o selo, embaixo, ao lado do saldo **[A]** (29/12/2026). Difere do protótipo: lá, a
360 px, o selo cobria os dígitos do saldo.

**Vinte por página [A]**, cortadas no banco: a tela nunca baixa a lista toda. No título, o total de contas; no pé, "21 a 40 de 43", **Anterior** e
**Próxima**, apagados nas pontas. Trocar de página fecha a ficha aberta e volta ao alto do bloco. Uma página só não mostra os botões.

Tocar na linha abre a ficha embaixo dela, uma de cada vez: partidas (com vitória ou derrota), vitórias, tempo online (a soma de todas as partidas
online), treinos vencidos (os que valeram XP; os outros não chegam ao banco), a criação da conta, os botões e as 5 últimas cartas. Quem não tem
partida nem treino no banco aparece como "Sem partida registrada". Os recibos existem desde 25/12/2026.

### 3.2 Histórico

O botão abre uma janela [A]. No alto, os **acessos** em quatro botões: Hoje, 7 dias, 30 dias e Tudo. Tocar num deles troca os números de baixo. Abre em 7 dias.

| Linha | A conta |
|---|---|
| Acessos com conta | Dos acessos do período, os de quem estava na conta |
| Contas novas | Criadas no período |
| Jogaram | Contas com partida online ou treino que valeu XP |
| Voltaram | De quem jogou no período anterior do mesmo tamanho, quantos jogaram neste. Em Tudo: quantos jogaram em mais de um dia |
| Partidas online | Cada partida uma vez, mesmo com duas contas |
| Acabaram com alguém saindo | Das de cima, as que têm quem saiu. Acima de 1 em cada 10, em vermelho: é o ponto de rever do §14 da progressão |

- Os dias são os de Brasília. "7 dias" é hoje e os 6 de antes; "30 dias", hoje e os 29 de antes.
- Os acessos contam também quem joga sem conta. O resto, só quem tem: partida entre dois convidados não deixa recibo. A janela diz as duas coisas.
- Os quatro períodos chegam num pedido só: trocar entre eles não espera.
- "Contados desde 28/12/2026." aparece nos quatro, com o ano: enquanto a contagem é nova, 7 e 30 dias também estão incompletos.
- O botão só aparece depois que a lista chega: antes disso, a tela não diz que há um painel **[P]**.
- A janela fecha no ×, no Esc e no toque fora, e rola por dentro em tela baixa.

### 3.3 O que é um acesso [P]

- **Um acesso** é o jogo aberto num navegador. Reabrir ou recarregar em menos de 30 minutos não conta outro.
- **Só o número é guardado:** um total por dia, separado em com conta e sem conta. Nada de conta, endereço de rede, aparelho nem página.
- **Começa do zero.** Hoje o jogo não guarda isso: o número existe a partir do deploy da parte 2 (§9), e a janela diz desde que dia.
- É uma medida de movimento, e não uma prova: quem quiser pode inflá-la. Os acessos do próprio autor também contam.

### 3.4 Escrever carta

1. A mensagem, de 1 a 300 letras, é obrigatória. Texto puro: endereço não vira link.
2. O presente é opcional: até 1.000 guizos **[P]**, com atalhos, e um de cada item da lista.
3. **Mandar carta** troca para a pergunta "Mandar esta carta a Zé Trinca? Vai com 100 guizos e um ovo.", com **Sim, mandar** e **Voltar**.
4. A carta aparece em "Cartas enviadas", com o estado: não lida, lida, presente à espera ou presente recebido.

**A lista de itens é preparada para a loja [A].** O que pode ir mora no banco (`letter_items`), e a tela desenha uma linha por item que ela conhece
(`model/items.ts`). Hoje é só o ovo surpresa. Quando a loja (E5) existir, item novo entra acrescentando o nome dele à lista, sem mudar a carta, o correio
nem o banco. A Moldura do Almanaque fica de fora: a Carta do dia promete que ela "só sai daqui". O que a E5 decide: o que acontece ao mandar um
item único a quem já o tem.

Conta bloqueada não recebe carta nova, porque não abre o correio: o botão some, e as de antes continuam lá.

### 3.5 Desfazer

Vale para qualquer carta da ficha, com uma janela de confirmação que diz o que acontece. A carta some do correio. Se o presente já tinha sido pego, volta
só o que a pessoa ainda tiver: o saldo nunca fica negativo, e na Jornada aparece um "Acerto".

A janela não afirma se o presente já foi pego, porque a tela pode estar velha: "Ela some do correio. Se o presente já foi pego, volta o que a pessoa ainda
não gastou.". Na carta sem presente, só a primeira frase.

### 3.6 Bloquear e desbloquear [A]

- **Bloquear conta** é um botão de verdade, com cadeado e em vermelho, no fim da ficha. **Desbloquear conta** ocupa o mesmo lugar.
- Os dois abrem uma janela de confirmação que diz o que muda. A de bloquear pede o motivo, de 1 a 100 letras, que só o autor vê; sem ele, não segue.
- O autor não pode bloquear a si mesmo: na ficha dele o botão não existe, e o banco recusa.

### 3.7 Quando não dá

| O que houve | A tela |
|---|---|
| Convidado, conta sem a permissão, ou quem administra e foi bloqueado | A mesma tela de endereço que não existe (`NotFound`). Nada diz que há um painel |
| O banco ainda não respondeu quem é | Só o "Carregando…" de toda tela |
| A primeira página não chegou | "Não deu para buscar os jogadores agora.", com **Tentar de novo** |
| Outra página não chegou | A lista de agora continua, com o mesmo aviso e **Tentar de novo** junto dos botões |
| O histórico não chegou | O mesmo, dentro da janela. A lista segue valendo |
| Um pedido está no ar | A janela já se fechou, e a ficha diz "Mandando…", "Desfazendo…", "Bloqueando…" ou "Desbloqueando…". As linhas e as páginas esperam |
| A carta não teve resposta | "Sem resposta. Tentar de novo não manda duas vezes.", com o formulário como estava. Tentar repete o mesmo pedido. **Voltar** busca a lista antes: se a carta já chegou, a ficha diz que ela foi; se não, o formulário se abre para mudar |
| Desfazer, bloquear ou desbloquear não teve resposta | "Sem resposta. Tentar de novo não faz duas vezes.", na ficha |
| A conta foi excluída com a ficha aberta | "Esta conta não existe mais.", no alto da lista, sem ela |
| A conta foi bloqueada antes da carta | "A carta não foi: esta conta está bloqueada." |
| Os guizos foram desligados antes da carta | "A carta não foi: os guizos estão desligados. Ela só pode ir sem presente." |
| Outra recusa do banco | "O banco recusou o pedido. Nada mudou." |
| Guizos desligados | A lista aparece sem saldo, e a carta vai só com a mensagem |

**[P]** Nenhuma tela do jogo leva ao `/painel`: o autor guarda o endereço. Se a sessão dele tiver vencido, ele entra pelo Início e volta.

## 4. O que muda para quem joga

### 4.1 O correio (`/correio`)

- **No Início**, quem está na conta ganha um envelope ao lado do avatar, com o número de cartas por ler ou com presente por pegar.
- **Na tela**, as cartas da mais nova para a mais velha, até 50, com a data, o texto, o presente e a assinatura "Jogo do Coringa". Abrir marca todas como
  lidas; as novas levam o selo "Nova" naquela visita. Sem nenhuma: "Nenhuma carta por aqui.".
- **Pegar** põe o presente na conta: o saldo do alto sobe, e a carta ganha o carimbo "Recebido". Presente não vence.
- Convidado que abre o endereço vê o convite para entrar na conta, como na Jornada.
- Não há resposta. Carta desfeita some sem aviso.
- Na Jornada, o que entrou por carta aparece como "Presente", como o extrato já faz.

### 4.2 A conta bloqueada

| Continua | Para |
|---|---|
| Treinar, ver as partidas anteriores, sair e **excluir a conta** | Criar sala, entrar em sala, buscar oponente, ganhar XP no treino, a Jornada, a Carta do dia e o correio |

- No Início, no lugar do envelope, um aviso: "Sua conta está bloqueada. Você ainda pode treinar. Para falar com a gente, use o contato em
  Privacidade.". O motivo não aparece.
- Tentar jogar online mostra o mesmo aviso, sem entrar em sala nem na fila.
- Quem já está numa sala fica nela até sair, com as revanches, e o que jogar ali conta. O bloqueio vale na próxima sala **[P]**.

**O limite disto:** o bloqueio prende a conta, não a pessoa. Quem sair da conta joga como convidado, e quem criar outra conta do Google, ou excluir e
criar de novo, volta do zero. Fechar isso pediria exigir conta na busca ou bloquear por aparelho ou rede, o que atinge quem não tem culpa. Fica para
quando acontecer.

## 5. O banco

Uma migração. O rascunho serviu de ponto de partida; o que mudou nele está no plano do PR 1 (`docs/superpowers/plans/2026-12-28-painel-1-banco.md`).

- **Quatro tabelas**, fechadas à API: `private.admins` (quem administra), `private.blocks` (conta, motivo, quando), `private.letters` (id, conta, texto, guizos,
  itens e as horas de enviar, ler, pegar e desfazer) e `private.visits` (dia, com ou sem conta, total). As três primeiras saem com a conta excluída.
- **`private.admins` nasce vazia:** o repositório é público, então nem id nem e-mail entram na migração. A linha do autor entra à mão, por ele, no editor do Supabase.
- **`private.me()`** passa a recusar a conta bloqueada com o código `BLOCK`. Por ela passa o que a pessoa pede às funções do banco, menos excluir a conta. As
  partidas anteriores são lidas direto da tabela, e continuam. O apelido passa pelo servidor do jogo, que o recusa (§6) **[A]**.
- **`private.admin()`**: quem pede, ou recusa com `42501`. É a primeira linha de toda função do painel.
- **Do painel:** `admin_players(page)`, que devolve a página, o número de páginas, o total, os itens da carta e até 20 contas; `admin_history()`, com os quatro períodos;
  `admin_send_letter`, `admin_undo_letter`, `admin_block` e `admin_unblock`, que devolvem a conta como ficou: a tela nunca faz conta de saldo.
- **Do jogador:** `my_mail()`, o número do envelope; `my_letters()`; e `take_gift(letter)`, que devolve o correio de novo.
- **Do servidor do jogo**, só com a chave dele: `is_blocked(account)` e `count_visit(signed)`.
- **O mesmo id com outra coisa dentro** é recusado (`23505`), e carta para conta bloqueada também (`NMAIL`). O pedido repetido igual responde como na primeira
  vez, mesmo que os guizos tenham sido desligados ou a conta bloqueada no meio.
- **Das 50 cartas do correio**, as com presente por pegar têm lugar garantido, porque presente não vence.
- **Nada entra duas vezes:** o id da carta é sorteado pela tela quando a pergunta aparece e guardado até ter resposta. O presente entra por
  `private.deliver` com a fonte `correio:<id>`, e a volta, com `correio:<id>:volta`. Pegar e desfazer travam o perfil antes: um dos dois ganha.

**A E4 (conquistas) mexe no mesmo banco.** O plano dela refaz `my_progress`, `my_wallet`, `turn_card` e `deliver`. Por isso nada daqui muda essas
funções, e o envelope tem a dele em vez de um campo no `my_progress`. As chamadas a `deliver` daqui seguem valendo com o argumento novo da E4. Mesmo
assim, uma migração de cada vez: a segunda refaz a prova em cima da primeira.

## 6. O servidor do jogo

**O bloqueio**

- Criar sala, entrar em sala e entrar na fila perguntam `is_blocked` antes de sentar quem veio com login. Bloqueada: 403 `ACCOUNT_BLOCKED`; na fila, uma
  recusa própria, que a web distingue das outras. Convidado não gera pergunta.
- Trocar o apelido também pergunta, com a mesma recusa **[A]**: ele não passa por `private.me()`.
- É uma exceção à regra de não esperar o banco. Por isso o prazo é curto, 1 segundo **[P]**, e **sem resposta a pessoa joga**: banco fora do ar não pode
  parar o jogo.
- O nome `BLOCKED` já é o do apelido recusado: use outro.
- Na fila, a pergunta é da casca (`worker/queue.ts`), ao lado de `accountFrom`: o núcleo é síncrono e recebe a resposta pronta.

**Os acessos**

- `POST /api/visit`, com `{ signed }`, responde 204 sempre e não espera o banco (`waitUntil`). Confere a origem e passa pelo `JOIN_LIMITER`, sem gastar o
  limite de quem está entrando em sala: se os dois brigarem, um limitador próprio.
- Falhou, perdeu: um acesso não vale uma fila de reenvio.

A conta segue fora de log, mensagem e contador. O log pode dizer que houve uma recusa, nunca de quem.

## 7. A web

- Rotas `painel` e `correio` no `router.ts`, com as telas em `lazyScreen`. Só o envelope, o aviso de bloqueio e o pedido do acesso entram no JavaScript
  inicial, que tem teto de 205 KB.
- Os pedidos no `AuthPort` (`app/supabase.ts`), o tempo limite e a conta que mudou no caminho como em `app/wallet.ts`, e a resposta conferida em
  `model/`. Aqui a recusa precisa se distinguir da falta de resposta, o que o `ask` da carteira não faz: `42501` e `BLOCK`
  escondem a tela, `P0002`, `NMAIL`, `55000`, `22023` e `23505` têm texto, e todo o resto é falta de resposta, que se repete sem risco.
- O Início pergunta `my_mail` a cada volta, como já faz com o nível. Nada espera por ela: sem resposta, o envelope aparece sem número.
- O acesso sai do `main.tsx`, só no site publicado: nem no `pnpm dev`, nem no E2E. A hora do último fica no navegador, por `openStore`, e o pedido
  diz só se há alguém na conta, sem mandar o login.
- As janelas usam o `Modal` e o `ConfirmDialog` que já existem. O motivo do bloqueio vai no `field` dele, fora da descrição que o leitor de tela lê ao abrir, e
  "Desbloquear" sai em ouro (`tone`). Confirmar fecha a janela: quem mostra a espera e a resposta é a ficha.
- O envelope não pode cobrir o emblema do Início a 360 px nem mudar a conta da altura (`menu.css`). O autor avalia um Início novo desde 28/12/2026: se ele
  mudar antes da parte 2, o envelope segue o avatar.
- **`/privacidade`**, no mesmo PR da parte 2 e com a aprovação do autor. Texto proposto:
  - Em "O que guardamos": "As cartas que o jogo manda ao seu correio, com os presentes, e quando você as leu. Se a sua conta for bloqueada, guardamos também quando e
    por quê." e "Contamos quantas vezes o jogo é aberto por dia, por quem tem conta e por quem não tem. É só o número: não guardamos quem abriu.".
  - Em "Quem vê": "As suas cartas, só você e quem administra o jogo veem.".

## 8. Os testes

- **Banco:** os do rascunho. Quem não administra é recusado em cada função; as páginas não repetem nem perdem ninguém; os quatro períodos, com a virada do dia; a
  carta repetida; pegar duas vezes; pegar a carta de outra pessoa; desfazer antes, depois e com parte já gasta; os limites; bloquear, desbloquear e excluir
  a conta bloqueada; o acesso contado só com a chave do servidor.
- **Servidor:** a conta bloqueada nas três entradas; o banco lento ou fora do ar deixa jogar; o convidado não gera pergunta; o acesso com a origem errada não
  conta; nada da conta no log.
- **Tela:** o `NotFound` de quem não administra; as pontas das páginas; a janela do histórico e a troca de período; a pergunta antes de mandar, o mesmo id ao
  tentar de novo e outro ao mudar a carta; a confirmação nos três casos (bloquear, desbloquear e desfazer), e que cancelar não faz nada; o motivo
  obrigatório; o envelope; pegar; o aviso de bloqueio; o acesso que não conta outra vez em 30 minutos.
- **À vista:** 360 e 390 px e 1366 × 768, nos dois temas.

## 9. Em quantas partes e em que ordem

Tamanho **G**, em três PRs. Cada um para e espera o autor.

| Parte | O que entra | Pronta quando | No ar |
|---|---|---|---|
| **1. O banco** | A migração e os testes | Os testes de banco e os do repositório das cópias passam, e o verificador de segurança não acusa nada além do que já acusa: a nota "RLS ligada sem regra" em cada tabela fechada e o aviso de senha vazada **[A]** | Cópia de segurança antes; aplicar; outra cópia e o ensaio depois (`supabase/LEIAME.md`). O autor põe a linha dele em `private.admins` |
| **2. O jogo** | O bloqueio no servidor, os acessos, o envelope, o correio, o aviso e a `/privacidade` | Uma carta escrita à mão no banco de teste chega, é lida e paga uma vez; a conta bloqueada não entra em sala nem na fila | Deploy quando o autor pedir. Os acessos começam a contar aqui |
| **3. O painel** | `/painel`, com a lista, o histórico, a carta, desfazer e bloquear | Tudo do §3 funciona com o banco de teste | Deploy quando o autor pedir |

O correio vem antes do painel para nenhuma carta ser mandada a um lugar que ainda não existe.

**A prova final é do autor:** manda a si mesmo uma carta com 10 guizos, pega, desfaz e vê o saldo voltar; bloqueia uma segunda conta sua, tenta jogar
online com ela e a desbloqueia; abre `/painel` numa janela anônima e vê o endereço que não existe; confere que o acesso dela entrou em Hoje.

## 10. Depois

- **Com a loja (E5):** os itens dela na carta (§3.4), quantos guizos circulam e o saldo mediano, para acertar os preços.
- **Com o ranking (E7):** trocar apelido ofensivo e tirar uma conta da lista, que o §8 da progressão já dá ao autor.
- **Com os pets (E8):** devolver um pet perdido por erro do jogo (§14 da progressão), e a comida na carta.
- **Quando houver mais gente:** busca na lista, porque achar alguém na quinta página cansa; carta para todos, sem presente; e um jeito de o jogador
  denunciar. Hoje não há denúncia, e o chat não fica guardado: o autor só sabe de uma ofensa se alguém contar.
