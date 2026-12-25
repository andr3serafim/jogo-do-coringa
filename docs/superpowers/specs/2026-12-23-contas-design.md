# Contas: entrar com Google e histórico no banco

**Estado:** desenho e protótipo (botão A) aprovados pelo autor em 2026-12-23. Projeto `jogo-do-coringa` no Supabase (plano grátis, São Paulo; referência `ixzazahwpjkhyhbemieo`).

**Mudança do autor, 2026-12-23:** mesmo na conta, o jogo exige um apelido antes de buscar ou criar sala; ele fica salvo na conta e aparece no lugar do nome do Google, em toda parte deste documento que fala em nome.

**Mudança do autor, 2026-12-23 (PR 2):** as escolhas de quem entrou (deck, Coringa, tema, som, música, volume, movimento reduzido, passe
automático, nível do treino, tutorial feito e apelido) também ficam na conta, e não no navegador. As do convidado continuam no navegador. Ver §4.4.

As decisões do autor (2026-12-23) estão marcadas com **[A]**. O que está marcado com **[P]** é proposta deste documento, e ele pode trocar.

## 1. Para quê

É o segundo dos três projetos combinados: busca casual → **contas** → ranking. A conta dá ao jogador um lugar para guardar as partidas e
prepara a base de level, patente, ranking e pet, que ficam para depois.

**Objetivos**

- Entrar com um toque, sem senha, e continuar podendo jogar tudo sem conta.
- Ver as últimas partidas em qualquer aparelho.
- Não piorar nada para quem joga como convidado, fora o histórico, que passa a ser de quem entrou **[A]**.

**Fora desta fase:** entrada por e-mail **[A]**, level, patente, ranking, pet, perfil público, trocar foto, mostrar a conta ao oponente,
apelido preso à conta.

**O que seria um fracasso mesmo funcionando:** alguém ser obrigado a entrar para jogar; a mesa travar ou demorar porque o banco caiu; a
pessoa entrar no fim de uma partida esperando salvá-la e perdê-la.

**Limite que vale para o futuro:** o histórico é gravado pelo navegador do dono, que pode forjá-lo. Serve para rever partidas e **nunca** pode
alimentar level ou ranking. Esses vão exigir resultado gravado pelo servidor do jogo.

## 2. Decisões do autor [A]

| Tema | Decisão |
|---|---|
| Banco | Supabase, plano grátis |
| Entrada | Só Google por enquanto; login padrão do Supabase (vai à página do Google e volta) |
| Obrigatoriedade | Nenhuma: convidado joga, treina, busca oponente e cria sala |
| Botão de entrar | No Início, abaixo do menu |
| Quem entrou | Avatar com a foto do Google no topo direito, que abre o menu do usuário |
| Partidas anteriores | Só para quem entrou, dentro do menu do usuário; no máximo 10, no banco |
| Navegador | Não guarda mais partidas, de ninguém. As que já existem são apagadas |
| "Rever a partida" | Só para quem entrou. O convidado vê um convite curto |

## 3. O que o jogador vê

### 3.1 Início

```
 CONVIDADO                          QUEM ENTROU
 (tema)                             (tema)            (foto)
        [emblema]                          [emblema]
   ♥ Jogar online                     ♥ Jogar online
   ♠ Treinar                          ♠ Treinar
   ♦ Opções                           ♦ Opções

   [ G  Entrar com Google ]
   Política de privacidade            Política de privacidade
```

- **[P]** O botão do tema (rosa/verde) já ocupa o canto superior direito. Ele vai para o esquerdo, nos dois casos, e o direito fica para o avatar.
- **[P]** O avatar aparece só no Início, como o botão do tema hoje. Nunca na mesa.
- **[P]** Se a foto não carregar ou não existir, aparece a inicial do nome.
- O Início precisa continuar cabendo sem rolagem nos celulares pequenos. Sai um item do menu e entra um botão.
- Antes do código da tela, um **protótipo visual** para o autor aprovar, como na busca.

### 3.2 Menu do usuário

```
              ┌───────────────────────┐
              │ (foto) Nome do Google │
              │ Partidas anteriores   │
              │ Sair                  │
              │ Excluir conta         │  [P]
              └───────────────────────┘
```

Fecha com Esc, com toque fora e ao escolher; o foco volta ao avatar.

### 3.3 Entrar

1. O toque em "Entrar com Google" leva à página do Google.
2. A volta é numa rota própria, `/entrar`, e não no Início: abrir em `/` tocaria de novo a abertura de cerca de 5 s.
3. `/entrar` mostra "Entrando…" e troca a si mesma pelo Início (`replace`), para o Voltar não passar por ela.
4. Quem cancela volta ao Início sem aviso de erro. Se falhar: "Não deu para entrar agora. Você pode jogar como convidado."

**A entrada só existe no Início e na tela do histórico, nunca na mesa.** Ela sai da página: no fim de uma partida, derrubaria a pessoa da sala.

### 3.4 Partidas anteriores

- A mesma tela de hoje (lista, Rever, Apagar, Apagar o histórico), agora com a lista da conta e em qualquer aparelho.
- Estados novos: carregando; sem conexão, com "Tentar de novo"; e a falha ao apagar, que já tem texto.
- Convidado que abre `/partidas` ou `/partidas/<id>` por um link antigo: "Entre para guardar e rever suas próximas partidas", com o botão de
  entrar e o de voltar.
- **[P]** Sem o prazo de 30 dias: na conta ficam as 10 últimas, mesmo antigas. A 11ª tira a mais velha.
- O tutorial conta como partida, como hoje.

### 3.5 Fim da partida

- **Quem entrou:** "Rever a partida", como hoje. O botão usa a partida que está na memória da página, sem esperar o banco.
- **Convidado:** no lugar do botão, "Entre pelo Início para guardar e rever as próximas partidas". É só texto. Diz *próximas* porque a que
  acabou não é recuperada.
- **Falha ao guardar:** três tentativas, sem travar nada. Depois, "Não deu para guardar esta partida". Não vai para o navegador; fechar a página
  antes disso perde a partida.

### 3.6 Privacidade [P]

- Página curta `/privacidade`, ligada no Início: o que é guardado (nome, e-mail e foto do Google, as escolhas no jogo e as 10 últimas partidas, com o apelido dos dois),
  para quê, onde, e como apagar. O Google a exige para verificar a marca, e a LGPD pede as informações.
- "Excluir conta" apaga na hora a conta e as partidas, com confirmação. Ela mostra a foto, o apelido e o e-mail da conta (2026-12-24), para quem
  tem duas não apagar a errada, como aconteceu no teste com login real. É o único lugar do jogo com o e-mail.
- Nome, e-mail e foto do Google **nunca** aparecem para o oponente. O apelido continua sendo o que a pessoa digita e não é preenchido com o
  nome real.

## 4. Como funciona

**O servidor do jogo não muda.** Nem o protocolo, nem as regras, nem a sala. O navegador fala direto com o Supabase.

### 4.1 Banco

Uma tabela, `partidas`, com uma linha por partida:

| Coluna | Conteúdo |
|---|---|
| `id` | Usado em `/partidas/<id>`: online, a sala e o número da partida (`abc234-3`); no treino, a hora e um sorteio |
| `user_id` | Dono; apagar a conta apaga as partidas |
| `created_at` | Hora do banco; define a ordem e quem sai na 11ª |
| `data` | A partida no formato `PastGame` de hoje, com o replay |

O banco, e não o navegador, garante:

- cada um só lê, grava, altera e apaga as próprias partidas (RLS nas quatro operações);
- a mesma partida não entra duas vezes (`user_id` + `id` é a chave da tabela), para quem volta a uma sala terminada;
- o máximo de 10 por pessoa (gatilho depois de inserir);
- um tamanho máximo por partida. As partidas de exemplo do repositório têm de 6 a 40 KB; **[P]** teto de 200 KB.

A exclusão da conta usa uma função do banco que só apaga quem a chamou, porque o navegador não tem permissão para isso.

O SQL fica versionado em `supabase/migrations/`. Vai ao banco antes do deploy da web que depende dele.

### 4.2 Web

- **Cliente do Supabase por `import()`**, fora do JavaScript inicial (teto de 205 KB); o `smoke.ts` passa a conferir isso.
- **Sem piscar:** ao abrir, o Início só olha se há sessão guardada, sem carregar o cliente, e já mostra o espaço do avatar ou o botão de entrar.
- **Volta do Google com PKCE**, para o token não vir na URL. O padrão do cliente puro é outro, então precisa ser configurado.
- **Um módulo de histórico** com listar, buscar, gravar e apagar substitui o acesso ao navegador em `useRecordPastGame`, `PastGames` e
  `ReplayScreen`, que hoje são síncronos. A conferência dos dados lidos (`past-games.ts`) continua.
- **Gravação em dois tempos**, como hoje: a linha entra quando a partida acaba, e o replay, que online chega logo depois, a completa. As duas usam o
  mesmo `id`, então repetir não duplica.
- **O dono é quem está na conta quando a partida acaba.** Sair da conta limpa a memória do histórico.
- **Limpeza:** a chave antiga `coringa:partidas` é apagada ao abrir o jogo.
- **Banco fora do ar ou pausado:** nada na mesa, no menu ou no fim de partida espera por ele.

### 4.3 Segurança

- A política do site (`_headers`) hoje só permite a própria origem. Entram **dois** endereços: o do projeto Supabase, em `connect-src`, e o das fotos
  do Google, em `img-src` (a confirmar com uma conta real). `script-src` continua fechado. O teste `assets-config.test.ts` muda junto, de propósito.
- O repositório é público: o endereço do projeto e a chave **pública** podem estar nele, porque vão ao navegador de todos e quem protege é o RLS.
  A chave de serviço e o segredo do Google nunca entram no repositório nem na conversa.

### 4.4 As escolhas de quem entrou

- Ficam nos dados da pessoa (`user_metadata`), com o começo `coringa_`, sem tabela nova. A pessoa pode mudá-las: servem para mostrar, nunca para
  permitir algo. Vêm junto com a sessão, então o Início já abre com o tema certo, sem rede.
- Trocar vale na hora; o envio segue por trás, um por vez, cada um com tudo o que ainda não chegou. Se falhar, a escolha vale até fechar a
  página, com aviso nas Opções e no menu da partida, e vai junto no envio seguinte.
- A conta que ainda não guardou nada começa com as escolhas do navegador em que a pessoa entrou. Ao sair, o aparelho volta às de convidado.
- Quem já estava na conta antes de ela guardar escolhas (o PR 1 vai ao ar primeiro) leva as do navegador ao abrir o jogo, uma vez, e só depois de
  a renovação da sessão confirmar que a conta não tem nenhuma.
- Limite de pedidos (429) e projeto pausado (540) não tiram ninguém da conta: `app/supabase.ts` os trata como falha passageira.
- Ao abrir o jogo com alguém na conta, a sessão é renovada para trazer o que mudou em outro aparelho. Por isso o cliente do Supabase é carregado
  nessa hora, ainda fora do JavaScript inicial; o convidado não o carrega.

## 5. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Login padrão do Supabase [A]** | Menos código, sem script externo | A tela do Google mostra o endereço do Supabase |
| Botão oficial do Google no site | O login acontece no próprio site | Abre a política de segurança a scripts do Google |
| Login pelo servidor do jogo | Tela do Google com o domínio do jogo | Mais código e um segredo a manter na Cloudflare |

| Gravar o histórico | A favor | Contra |
|---|---|---|
| **Direto do navegador** | Vale para treino e online; servidor do jogo intacto | O dono pode forjar (aceitável, seção 1) |
| Pelo servidor do jogo | Confiável para o online | O treino nunca passa por ele; mexe na sala e no protocolo |

**A tela do Google.** Sem verificação, ela mostra `<projeto>.supabase.co`. A Supabase apresenta a verificação da marca como forma de mostrar o nome
do jogo, mas o Google pede posse comprovada dos domínios usados, e `supabase.co` não é nosso. **Não está confirmado que funcione no plano grátis.**
O login funciona de qualquer modo. Se a verificação for recusada e isso incomodar, as saídas são o login pelo servidor do jogo ou o plano Pro com domínio próprio
(US$ 25 + US$ 10 por mês).

## 6. Riscos

- **Testes de ponta a ponta:** é o maior risco de regressão. Cerca de dez arquivos plantam partidas no navegador, justamente a chave que deixa de
  existir. Passam a usar **um só** auxiliar, que finge a sessão e responde no lugar do Supabase. A CI não usa projeto real, e o jogo no ar não guarda
  atalho para os testes.
- **Pausa do plano grátis:** com pouco uso do banco por 7 dias, o projeto pausa. A Supabase avisa por e-mail cerca de uma semana antes, e dá para
  religar no painel por até 1 ano. Enquanto isso, só login e histórico param.
- **Sem backup automático:** o pior caso é perder as 10 últimas partidas de cada um. Aceitável agora; rever antes do ranking.
- **Apagar as partidas antigas não tem volta.** Por isso é a última coisa a ir ao ar.

## 7. Entrega

| PR | Conteúdo | No ar |
|---|---|---|
| **1. Conta** | Banco, login, avatar, menu, excluir conta, privacidade, política de segurança | O histórico local continua igual, no Início |
| **2. Histórico** | Histórico na conta, convite ao convidado, fim do histórico no navegador, testes migrados | Só depois de o login ser conferido em produção |

No PR 1, "Partidas anteriores" ainda não aparece no menu do usuário.

**Só o autor pode fazer**

1. Ativar o plugin do Supabase e autorizar a conta.
2. Criar o projeto no Supabase, no plano grátis. **[P]** Região de São Paulo.
3. Criar o acesso OAuth no Google Cloud e colar o segredo **no painel do Supabase**.
4. Liberar os endereços de volta: `https://jogodocoringa.com.br/entrar` e o do desenvolvimento local.
5. Fazer o deploy de cada PR e, depois, pedir a verificação da marca ao Google.

## 8. Testes

- **Banco:** uma conta não lê, altera nem apaga partida de outra; visitante não acessa nada; a 11ª tira a mais velha; repetida não duplica; acima do
  teto é recusada; excluir a conta apaga as partidas e só as dela.
- **Web:** convidado e quem entrou no Início; volta do Google com sucesso, cancelamento e erro; foto que não carrega; sair em outra aba; sessão
  vencida; lista carregando, vazia, sem conexão; gravação que falha três vezes; replay que chega depois; chave antiga apagada; acessibilidade.
- **Sem regressão:** treino, sala, busca e tutorial inteiros como convidado e com o banco fora do ar.
- **À mão, pelo autor:** entrar com uma conta Google real no PC e no celular, e abrir a mesma lista nos dois.
