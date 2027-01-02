# Contas no Supabase

Projeto `jogo-do-coringa` (referência `ixzazahwpjkhyhbemieo`, São Paulo, plano grátis). A conta do autor tem outro projeto: confira a
referência antes de aplicar qualquer coisa.

- `migrations/`: o que já foi aplicado, com o mesmo número do banco. Mudança nova: prove antes numa transação desfeita, aplique, salve aqui
  com o número que o banco deu e rode o verificador de segurança.
- Ordem: primeiro o banco, depois o deploy da web que o usa.
- Tabela nova em `public` nasce aberta: o Supabase dá leitura e escrita a `anon` e `authenticated`. Toda migração que cria tabela liga a RLS, faz
  `revoke all on <tabela> from public, anon, authenticated` e devolve só o que o jogo usa.
- `consultas/`: perguntas prontas, que só devolvem totais. `numeros-do-jogo.sql` alimenta o Anexo B da progressão e diz quantas
  contas têm cada medalha e cada item.
- O apelido (`user_metadata.apelido`) e as escolhas (`user_metadata.coringa_*`) ficam nos dados da pessoa, que ela mesma pode mudar: servem
  para mostrar, nunca para permitir algo.
- `partidas`: as 10 últimas de cada um, gravadas pelo navegador do dono. Servem para rever, nunca para level ou ranking.
- `private.receipts`: o registro oficial das partidas online (progressão, E1), um recibo por conta e por partida. É dele que saem level e ranking.
  Só o servidor do jogo grava, por `public.record_receipt`; a API não mostra a tabela a ninguém, nem ao dono, porque ela traz a conta do adversário.
- `private.xp_log` e `private.profiles`: o extrato de XP e o perfil (progressão, E2). Cada recibo vira uma linha do extrato, mesmo quando vale zero;
  recibo sem linha está pendente, e `private.apply_pending(conta)` paga todos os da conta. O XP do perfil é sempre a soma do extrato.
- `private.wallet_log`: os guizos e a mochila (progressão, E3), uma linha por movimento, com guizos, itens ou os dois. O saldo é sempre a soma das
  linhas e não mora em outro lugar. Só `private.deliver` escreve ali, e a fonte da linha (`partida:…`, `nivel:5`, `carta:12`,
  `conquista:embalo:2`, `compra:moldura-casa:1`) impede pagar duas vezes.
- As conquistas (progressão, E4) não têm tabela. O banco conta na hora o que a conta já fez, sobre os recibos, o extrato de XP e as Cartas do dia
  (`private.achievement_counts`), e a linha paga em `wallet_log` é a prova da medalha: a conta pode cair depois, e ela fica. A coluna `cause` diz que
  partida ou carta a deu. Ela tem a sala, e por isso nenhuma função a devolve à web.
- A loja (progressão, E5) também não tem tabela. A compra (`public.buy`) é uma linha `BUY` do extrato, com os guizos que saem e o item que entra, e o
  item é da pessoa enquanto a soma dele ali for maior que zero (`private.owned`).
- `frame` e `title`, em `private.profiles`: a moldura e o título que a pessoa escolheu usar, por `public.wear`. Nunca leia as colunas direto: quem
  responde é `private.worn`, que só diz o que ainda é dela.
- `private.nicknames`: o apelido único. O que a pessoa solta fica guardado por 30 dias. O que o painel trocou vai para `private.banned_nicknames`, só a
  chave, sem dizer de quem era: ninguém mais o usa, nem depois de a conta sair.
- `private.admins`: quem administra o jogo. Só essas contas usam o painel, e quem as recusa é o banco (`private.admin`), não a tela.
- `private.blocks`: as contas bloqueadas, com o motivo. `private.me()`, por onde passa o que a pessoa pede às funções, recusa a bloqueada com o
  código `BLOCK`. Ficam de fora excluir a conta e as `partidas`, de propósito. O apelido quem barra é o servidor do jogo, por `is_blocked`.
- Os amigos (progressão, E6) são quatro tabelas: `private.friendships` (uma linha para os dois, com o id do pedido que a fez), `private.friend_requests`,
  `private.barred` e `private.friend_invites`. O código, as duas chaves e o que já se gastou no dia moram em `private.profiles`.
- **`private.barred` não é `private.blocks`.** O primeiro é uma pessoa que bloqueou outra, e a bloqueada não pode perceber: toda resposta a ela é a
  mesma de uma causa inocente, como um código trocado ou uma chave desligada. O segundo é o painel tirando uma conta do jogo.
- Pedido surdo (`muted`): quem pediu vê "enviado", e quem recebeu não vê nada. Nasce de quem foi bloqueado ou recusado há menos de 30 dias. Desbloquear
  esquece também a recusa: o pedido parado volta à lista, e quem pediu não percebe nada.
- `private.friend_invites`: o convite para uma partida, um por pessoa em cada amizade, apagado junto com ela. O banco não sabe se a sala existe: quem confere
  é a web, pelo código e por `host`, o apelido de quem convidou na hora. Quem convidou nunca recebe sinal do "Agora não".
- O ranking (progressão, E7) é conta feita em cima do extrato: `ranked`, em `private.xp_log`, diz se a partida valeu como vitória (1), como derrota (−1)
  ou nada (0). `private.rank_weeks` são as semanas que já fecharam, e `private.podiums`, os três lugares de cada uma. A chave de aparecer e quem o painel
  tirou moram em `private.profiles` (`rank_shown`, `rank_out_at`).
- **Nada roda de madrugada.** Quem fecha a semana é o primeiro que abre o jogo depois de segunda, 0h10 (`private.close_weeks`), e quem muda quem aparece a
  fecha antes: o pódio é de quem aparecia no fim dela. `close_weeks` vem sempre antes de qualquer trava de perfil; quem mostra o erro é a `disputa.sh`.
- Nenhuma função do ranking lê `now()`: todas usam `private.rank_now()`, que os testes param.
- As derrotas e o XP de outra pessoa nunca saem do banco, nem sinal de quem não aparece: o lugar dela no pódio é igual ao que ninguém ganhou.
- O identificador da conta do outro nunca sai do banco: a web só conhece o id da amizade, do pedido ou do bloqueio.
- Quem escreve entre duas contas trava as duas com `private.lock_pair`, antes de qualquer outra trava e de qualquer `update` em `profiles`. Os testes daqui
  têm uma conexão só e não mostram o erro: quem mostra é a `disputa.sh` do repositório das cópias.
- `private.letters`: o correio. O presente entra no extrato quando a pessoa pega (`correio:<id>`) e volta se a carta for desfeita (`correio:<id>:volta`).
  Carta desfeita não some da tabela: ganha a hora em `undone_at`. Quem muda uma carta trava o perfil antes, com `private.lock_profile`.
- `private.visits`: quantas vezes o jogo foi aberto por dia, com e sem conta. Só totais, e por isso não sai com conta nenhuma.
- O servidor do jogo entra com uma chave secreta só dele, `servidor_do_jogo` (**Settings → API keys**), que abre o banco inteiro. Ela mora só na
  Cloudflare, no segredo `SUPABASE_SECRET_KEY`. Para trocar: crie outra no painel, rode `pnpm exec wrangler secret put SUPABASE_SECRET_KEY` em
  `packages/server`, cole a nova e apague a velha. No meio da troca nada se perde: o recibo espera até 7 dias.
- Painel: só o Google ligado (Email desligado); Site URL `https://jogodocoringa.com.br`; Redirect URLs `https://jogodocoringa.com.br/entrar`
  e `http://localhost:5173/entrar`.
- A URL e a chave `sb_publishable_…` são públicas. A chave de serviço e o segredo do Google nunca entram no repositório.

## Os números do jogo

Moram em `private.game_values`, cada um com a data em que passa a valer. Vale o número da hora em que a partida **acabou**, mesmo que o recibo
chegue dias depois. Para mudar um, insira outra linha: nunca edite nem apague a antiga.

- Um valor: `insert into private.game_values (key, value) values ('xp_win', '120');`
- Desligar ou ligar o XP: `xp_on`, '0' ou '1'. Desligado, os recibos esperam, e nenhum se perde. A punição por sair: `leave_on`.
- Guizos e Carta do dia: `coins_on` e `daily_on`. Partida jogada com os guizos desligados não paga guizos, nem depois; os prêmios de nível são pagos
  quando ligam. A Carta também para se os guizos estão desligados.
- Prêmio de nível: `level_coins` (os comuns), `level_prizes` e `level_items`. Insira a tabela inteira de novo, com a mudança. O que já foi pago não se
  paga de novo se o valor subir, mas um item novo num nível antigo chega a quem já passou dele.
- A fila da Carta: `daily_cards` e `daily_bonus`. Toda carta e todo prêmio extra precisam dar algo: o que não dá nada, ou está escrito
  errado, é erro, e ninguém vira aquela carta até o conserto.
- O `every` de `daily_bonus`, não: quem está no meio das 28 cartas poderia pular a moldura.
- `curve` e `level_step`, não: baixariam o nível de quem já subiu. Mudar a curva pede um plano (progressão, §12.2).
- Se um número falta, o recibo espera o conserto, em vez de valer zero.

### As conquistas

O catálogo mora em `achievements`, na ordem da tela. Cada conquista tem um `id` e os seus graus, com a meta, a cor, os guizos e o item. Ao contrário dos
outros números, vale o catálogo de hoje, e não o do dia da partida.

- Ligar e desligar: `achievements_on`, '0' ou '1'. Só valem com `xp_on` e `coins_on` ligados também. Ao ligar, o que cada um já fez desde 25/12/2026 é
  pago na próxima vez que abrir o jogo. Desligar esconde as medalhas, e não tira os guizos.
- Para mudar uma meta ou um prêmio, insira a lista inteira de novo, com a mudança. Subir a meta não tira a medalha de ninguém; baixar paga na próxima
  vez que a pessoa abrir o jogo. Um prêmio novo vale para quem ainda não ganhou, e um item novo chega a quem já tem a medalha.
- **O `id` e a ordem dos graus nunca mudam:** são a chave do que já foi pago, e trocá-los pagaria outra vez.
- **Nenhum grau pode pagar zero guizos:** sem a linha, não haveria prova da medalha.
- **Depois de mexer, veja em Logs → Postgres se apareceu "conquistas pendentes".** Um grau escrito errado para a entrega de todos, e nada na tela avisa. As
  partidas, os guizos e a Carta seguem, e o que ficou por pagar entra depois do conserto.
- `achievement_rules`: as porcentagens da vida em Por um fio, Virada de mesa e Última gargalhada. As condições escritas na tela dizem os mesmos números:
  mude nos dois lugares.
- **Os três valores de `xp_training` têm de ser diferentes entre si:** é por eles que se sabe que bot foi vencido.
- Conquista nova pede a contagem dela em `achievement_counts`, numa migração, e o texto na web. Sem a contagem, é grau escrito errado.

### A loja

O catálogo mora em `shop`, na ordem da tela: cada item tem o `id` e o preço. O nome, a frase e a figura moram na web.

- Ligar e desligar: `shop_on`, '0' ou '1'. Só vale com `coins_on` ligado também. Desligada, ninguém compra, e cada um segue com o que tem e usa.
- Para mudar um preço, insira a lista inteira de novo, com a mudança. Quem estava com a janela aberta recebe a recusa e o preço novo. Uma vitrine
  futura entra do mesmo jeito, com a data dela em `since`.
- Tirar um item da lista tira da venda, e não de quem comprou.
- **O `id` nunca muda:** é o nome do item no extrato de quem comprou. Começa por `moldura-` ou `titulo-`, que é o que diz onde se usa. Item novo pede
  antes o nome e a figura na web.
- **Depois de mexer, veja em Logs → Postgres se apareceu "loja fechada".** Um catálogo errado (preço zero ou quebrado, `id` repetido) fecha a loja
  até o conserto, e nada se cobra.
- A conquista Colecionador conta os itens diferentes que começam por `moldura-`, `titulo-`, `deck-` ou `coringa-`.
- Para devolver uma compra, os guizos voltam e o item sai no mesmo acerto, um item por acerto. Quem devolveu pode comprar de novo:
  `begin; select private.lock_profile('<conta>'); select private.deliver('<conta>', 'autor:<motivo>', 'GIFT', 200, '{"moldura-borboleta": -1}'); commit;`

### Os amigos

- Ligar e desligar: `friends_on`, '0' ou '1'. Desligado, toda função de amigos responde nulo e a tela some; o que as pessoas fizeram fica guardado.
- `friend_limit` (amigos por pessoa), `friend_asks_day` (pedidos por dia) e `friend_finds_day` (buscas por dia; pedir também gasta uma). Baixar o limite
  não tira amigo de ninguém: só não entra outro.
- `friend_days`: quanto um pedido vive sem resposta e quanto dura uma recusa. O que venceu é apagado na próxima vez que alguém abre a lista. A
  `/privacidade` diz 30 dias: mude nos dois lugares.
- `friend_invite_hours`: quantas horas vale um convite. São as mesmas 24 que a sala espera (`inviteExpiryMs`, no servidor do jogo), e as telas dizem o número:
  mude em todos. O vencido é apagado na próxima pergunta de qualquer pessoa.
- O perfil do amigo não mostra, na coleção, o título que só uma conquista secreta dá a quem olha sem a ter ganhado (`private.secret_items`). Em uso, ele aparece.

### O ranking

- Ligar e desligar: `rank_on`, '0' ou '1'. Ele começa na segunda-feira **depois** de ligado pela primeira vez, e por isso a linha precisa da data: ligado com
  `-infinity`, não abre. Desligado, a tela e a peça somem, e o que as pessoas escolheram fica guardado. **A semana que acaba com ele desligado não dá
  pódio, nem depois de religar.**
- `rank_goal`: quantas contas precisam jogar online na semana para a lista dela abrir e dar pódio. Vale o número da hora em que a semana acaba.
- `podium_prizes`: o que ganha cada lugar, do 1º ao 3º. Insira a lista inteira de novo. Quem ainda não abriu o jogo recebe pelos números de agora, e quem já
  tem o item ganha só os guizos.
- **Depois de mexer, veja em Logs → Postgres se apareceu "pódio pendente" ou "semana por fechar".** O conserto paga o que ficou devendo.
- `rank_since`: o dia em que o Geral começa a contar, que a tela mostra.
- **Ao limpar as contas do banco,** `delete from private.rank_weeks;`, que não aponta para conta nenhuma, e insira `rank_since` com a data nova.

### Corrigir um saldo

Nunca edite nem apague linha do extrato: acrescente uma. Trave o perfil antes, e dê a cada acerto um motivo diferente, porque o mesmo não entra duas vezes:

`begin; select private.lock_profile('<conta>'); select private.deliver('<conta>', 'autor:<motivo>', 'GIFT', 50); commit;`

Para tirar, o número vai negativo. Para dar um item, zero guizos e o item: `private.deliver('<conta>', 'autor:<motivo>', 'GIFT', 0, '{"ovo": 1}')`.

Presente mandado por carta não se corrige assim: desfaça a carta no painel, que devolve só o que a pessoa ainda tem.

### Quem administra

A linha entra à mão, no editor SQL do Supabase, e nunca no repositório, que é público:

`insert into private.admins (account) select id from auth.users where email = '<e-mail>';`

**Limpar as contas do banco leva essa linha junto:** depois de entrar no jogo de novo, ponha-a outra vez. Os acessos são o contrário: para zerá-los,
`delete from private.visits;`.

O que uma carta pode levar além dos guizos mora em `letter_items`, com os nomes da mochila: para mudar, insira a lista inteira de novo, como os outros
números. A Moldura do Almanaque fica de fora, porque a Carta do dia promete que ela só sai dali.

Regra nova de XP, de guizos, de apelido ou de correio nasce com teste em `packages/server/test/bank`, que roda estas migrações num Postgres descartável.

## Cópia de segurança

Uma vez por semana, as contas e tudo o que há em `public` e `private` são copiados para o repositório privado `jogo-do-coringa-copias`, trancados com
uma frase que só o autor tem. Cada cópia some em 8 semanas. Lá ficam os roteiros, os testes e o guia de restauração.

- Quem copia é o papel `backup_reader`, que só lê. Tabela nova de `public` ou `private` entra sozinha; tabela, gatilho ou regra de acesso
  fora dos dois reprovam a cópia, porque sumiriam na restauração.
- **Antes de toda migração**, veja o dia da última cópia, rode os testes de lá com a branch da migração e faça uma cópia nova:
  `gh workflow run testes.yml -f branch=<branch> --repo andr3serafim/jogo-do-coringa-copias` e `gh workflow run copia.yml --repo …`.
- **Depois de aplicar**, faça outra cópia e, com ela verde, rode o ensaio de restauração, que usa a mais nova: `gh workflow run ensaio.yml --repo …`.
- Mudou o que a cópia leva, onde ela fica ou por quanto tempo: mude a `/privacidade` no mesmo PR.
