# O convite para jogar com um amigo

**Estado:** escrito e aprovado pelo autor em 28/12/2026, com as três recomendações do §2 (A, B e C). Os quatro PRs feitos.

**Objetivo:** quem recebe o link entende o que é, quem chamou e como se joga, chega ao fim da primeira partida e tem como chamar o próximo.

**Não muda:** as regras (`RULES_VERSION`), o protocolo (`PROTOCOL_VERSION`), o formato da sala (`STATE_SCHEMA`) e o banco. Nenhuma migração.

**Imagens:** `2026-12-28-convite-amigo-direcoes/` (protótipos montados numa cópia do jogo) e `packages/web/public/convite.jpg`.

## 1. O que vi na `main` de hoje

Percorri o convite com dois jogadores, a 390 × 844, 360 × 640 e 1366 × 768.

| # | O que acontece | Onde |
|---|---|---|
| 1 | 🔴 O link não tem nenhuma tag Open Graph: vai sem imagem e sem nome | `web/index.html` |
| 2 | 🔴 O amigo vê "Entrar na sala 55R2NT" e um campo. O servidor **já manda** o apelido de quem criou (`info().nicknames`), e a tela o ignora | `RoomGate.tsx` |
| 3 | 🔴 **A sala some 30 min depois que o último sai.** Quem chama pelo WhatsApp e fecha o jogo deixa um link morto. A crítica de 24/12 não tinha visto | `timers.ts` (`idleExpiryMs`) |
| 4 | 🔴 Nada diz o objetivo antes da mesa, e o primeiro Equipar já corre em 40 s | `RoomGate.tsx`, `Lobby.tsx` |
| 5 | 🟠 Quem convidou não recebe som nem mudança no título da aba quando o amigo entra | `Lobby.tsx` |
| 6 | 🟠 Para quem já entrou, o primeiro painel é o código e o "Copiar link", que não servem para nada; o "Estou pronto" fica embaixo | `Lobby.tsx` |
| 7 | 🟠 O fim tem "Nova sala", que leva ao formulário. No treino, nem isso | `EndPanel.tsx`, `Training.tsx` |
| 8 | 🟡 A 360 px, "Conectado" fica por baixo de "Não pronto"; a bolinha de presença sai espremida, também a 390 px | `Lobby.tsx` (`SeatItem`) |

**Já planejado, e fora daqui:** a E6 (Amigos) traz lista de amigos, convite com aviso dentro do jogo e "Adicionar amigo" no fim da partida, só para quem tem conta. Este plano
cuida do link, que serve a quem nunca abriu o jogo. A E6 reaproveita a sala de 24 h e a tela do desafio.

## 2. As decisões do autor

Aprovadas as três, como recomendadas.

| # | Decisão | Decidido | Por quê, e o que custa |
|---|---|---|---|
| **A** | Vida ao chamar um amigo | **300 já marcado**, com 500 e 800 a um toque. Treino e busca seguem em 500 | Medi agora, com as regras 27, 1.500 partidas entre robôs médios: 17 rodadas com 300 e 29 com 500 (mediana). O custo: menos espetáculo. O Ataque Absoluto cai de 18% para 6% das partidas, e a Ressurreição de 72% para 49%. Contraria o padrão de 500 e aciona o "rever se" do §14 da progressão (a maioria das salas por link virar de 300). O limite de 3 vitórias por dia contra a mesma pessoa e o de 100 de XP contra convidados já seguram o XP fácil |
| **B** | Relógio da primeira partida da sala por link | **Equipar 90 s, turno 60 s, ordem 20 s.** Reação, revanche e busca ficam como hoje | O novato precisa ler. Entre dois que sabem, nada muda: o Equipar fecha quando os dois confirmam, e o turno, na jogada. O custo: se o outro largar o celular com a aba aberta, quem ficou espera mais |
| **C** | Apelido na prévia do link | **Sim:** "Ana te desafiou" | O nome de quem chama é o que faz abrir. O custo: o apelido passa a aparecer na conversa e no app que monta a prévia. Hoje quem tem o link só o vê depois de entrar. Pede uma frase na `/privacidade` |

**A frase da `/privacidade` (C), em "Quem vê":** "Quem recebe o link da sua sala vê o seu apelido, também na prévia que o aplicativo de mensagens monta."

## 3. O caminho, tela a tela

### 3.1 O link e a prévia

- `index.html` ganha as tags `og:*`, com a imagem parada `public/convite.jpg` (1200 × 630, 125 KB): a logo em ouro sobre o pano com a trama, sem desenho novo. É uma foto do Início a 1200 × 630 (JPEG, qualidade 84), com a logo ampliada no meio e o
  menu escondido: mudou a logo ou o pano, refaça.
- Em `/s/<código>`, o Worker troca o título por "Ana te desafiou". Sala cheia, em jogo, inexistente, ou apelido que o filtro recusa: título padrão, nunca erro.
- A imagem é uma só para todos. Desenhar uma por sala no Worker custaria CPU do plano grátis (10 ms por chamada), e o nome já vai no título.
- O texto do envio vira "Duvido você me vencer no Jogo do Coringa:".

### 3.2 A sala vale 24 h

- Só a sala por link que ainda não largou e tem alguém sentado. Durante e depois da partida, seguem os 30 min.
- 🔴 **Armadilha:** o teto de hoje (`hardExpiryMs`) conta 24 h **da criação** e encerra até partida em curso. Com a sala viva por 24 h, um amigo que entrasse na 23ª hora
  perderia a partida no meio. O teto passa a contar da largada da partida 1.
- Aberto tarde demais, o link diz "Esse desafio já fechou" e oferece "Criar uma sala e desafiar de volta".

### 3.3 O que o amigo vê antes da mesa

- Título **"Ana te desafiou"**, três linhas com o objetivo, o apelido e **"Aceitar o desafio"**. O botão fica à vista sem rolar a 360 × 640 (termina em 477 px de 640).
- As três linhas só para quem nunca fez nem pulou o tutorial e nunca salvou um apelido. Quem já jogou vê o título, o apelido preenchido e o botão.
- Aceitar já marca o pronto dele. **O toque que larga é sempre de quem convidou:** é a prova de que ele está ali. Por isso o "Estou pronto" só aparece com os dois na sala; hoje dá para
  marcar antes e trocar de aba, e a partida começaria sem ninguém olhando.
- O pronto automático vale uma vez, logo depois de aceitar: caiu ou recarregou, a pessoa marca. Se um dos dois sai da sala, o servidor tira o pronto de quem
  ficou; sem isso, o próximo a aceitar largaria a partida sozinho.
- O amigo não vê mais o código nem o link. O aviso do W.O. fica.
- "Primeira vez? A mesa mostra o que tocar", que está na imagem, só entra com o PR 4: antes dele não é verdade.

### 3.4 Quem convidou fica sabendo

- Quando o amigo entra: o som `oponente` (o da busca), a vibração, o título da aba "Duda aceitou!" e a tela com o mesmo título.
- **Limite:** no celular, com o jogo em segundo plano, a conexão cai e nada toca. Por isso o amigo que chega e não acha ninguém vê **"Avisar Ana que cheguei"**, que manda o link de volta pela mesma conversa.
  O mesmo botão serve a quem convidou, se volta e o amigo já saiu da tela.

### 3.5 A primeira partida mostra o que tocar

- As dicas do tutorial ("Ponha o 10 no Ataque: toque na espada.") aparecem na primeira partida por link de quem nunca jogou. Não há texto novo: o modelo (`model/tutorial.ts`) só lê a vista e a
  lista legal, e **funcionou numa sala online de verdade no protótipo**, no Equipar.
- "Pular" some com elas. Terminou a partida, o tutorial conta como feito.
- Vale também para quem cria a primeira sala sem nunca ter jogado. A marca fica no assento: recarregar no meio não tira as dicas.
- A frase espera o sorteio da iniciativa sair da mesa. No fim, o painel é o de sempre, sem a dica final do tutorial, que manda chamar alguém para uma sala.
- O oponente não é avisado de que o outro joga com dicas.
- O "pouco texto na mesa" fica de pé: quem já jogou não vê nada disso.

### 3.6 O fim chama o próximo

- **Sala por link:** "Nova sala" vira **"Desafiar outro amigo"**, no mesmo lugar. **Treino:** ganha "Desafiar um amigo".
- Um toque cria a sala com o apelido guardado e abre a sala de espera. Sem apelido, cai em Jogar online com o foco no campo. Ali
  o painel do amigo passa à frente do da busca, e o Enter do apelido cria a sala: quem veio desafiar não pode cair na fila.
- O envio leva a vantagem, quando houve: "Virei uma partida que perdia por 47. Duvido você me vencer:". Os números são os da história do fim (`useMatchStory`). Na derrota, o texto comum.
- **Busca: fica como está.** O painel já tem quatro botões, e o próximo lugar é do "Adicionar amigo" da E6.
- **A imagem da vitória, que a crítica sugeria, eu não faria agora.** É desenho e código a mais, e a prévia do link já leva uma imagem. Volta se as contagens mostrarem que as pessoas mandam o desafio.
- Em Jogar online, o painel "Criar sala" passa a se chamar **"Jogar com um amigo"**; o botão segue "Criar sala".

## 4. Os PRs

Cada um sai sozinho, serve sozinho e espera a revisão do autor. Merge e deploy são dele. Nesta ordem:

### PR 1 · O link (servidor e `index.html`) · M

- `worker/router.ts`: `invitePage` com `HTMLRewriter`; `web/index.html`; `web/public/convite.jpg`; `core/presence.ts` (`syncIdle` olha `status` e `origin`); `core/game.ts` (teto renovado na largada);
  `Privacy.tsx` (se C).
- Limite por IP com chave própria (`invite:`), como o `/api/visit`: a prévia não gasta o de entrar. Estourou, sai a página comum. A sala tem 500 ms para responder; sem resposta, idem.
- Contadores da sala por link, sem dado de ninguém: criada, com amigo, largada, terminada e como. Hoje `metricsOf` só conta a busca, então **não há como saber se o convite melhorou**. Sai em `/api/queue/stats`.

### PR 2 · A tela do amigo e a sala de espera (web) · M

- `RoomGate.tsx`, `Lobby.tsx`, `text.ts`, um `model/invite-copy.ts` só desse pedaço, e a troca de título da aba. Resolve os itens 2, 4, 5, 6 e 8 do §1.

### PR 3 · Desafiar pelo fim (web) · M

- `EndPanel.tsx`, `PlayTable.tsx`, `Training.tsx`, `PlayOnline.tsx`, `HpChoice.tsx` (se A) e um `model/challenge-intent.ts` em memória, no molde do `queue-intent.ts`: recarregar não cria sala de novo.
- A sala nasce antes, e o compartilhar é um segundo toque. O navegador só abre a folha de compartilhar em resposta a um toque, e esperar a rede no meio pode perdê-lo, sobretudo no iPhone.

### PR 4 · A primeira partida guiada (web e servidor) · M

- Um `useHints` tirado do `Tutorial.tsx`, usado por ele e pela sala; as dicas continuam fora do JavaScript inicial. Relógio (se B): `core/timers.ts` e `core/timing.ts`.
- Por último de propósito: é o que mais mexe na mesa, e os três primeiros valem sem ele.

## 5. Riscos

| Risco | O que o plano faz |
|---|---|
| 🔴 O navegador guarda a página com o nome de outra sala | A resposta sai sem `etag` e com `no-store`. Conferido no protótipo: hoje a página volta como 304 |
| 🔴 Prévia lenta atrasa a abertura do link | Prazo de 500 ms e página comum. Local, a página com o nome saiu em 4 ms; em produção falta medir |
| 🟠 Apelido ofensivo numa frase com o domínio do jogo | O filtro da busca, que a sala por link hoje não usa, decide só a prévia. O apelido na sala segue livre |
| 🟠 Apelido com HTML | `setAttribute` escapa. Testado com `Ana "<b>&` |
| 🟠 As dicas tiram 62 px da mesa no celular, e online há o botão do chat | O lugar já existe no tutorial. O PR 4 mede a 360 × 640 numa partida inteira |
| 🟠 O E2E quebra em massa: 9 arquivos citam os textos destas telas, e todo contexto novo é um "novato" | A marca `coringa:tutorial` entra no `storageState` do Playwright, como a da abertura; só um arquivo novo a tira |
| 🟡 JavaScript inicial (188,1 KB de 205) | Só o PR 3 toca nele, por causa de Jogar online |
| 🟡 O WhatsApp guarda a prévia de um link já mandado | Não afeta: cada sala tem um link novo |

## 6. Como testar

- **Servidor:** a prévia de sala aberta, cheia, em jogo, inexistente e com apelido barrado; sem `etag`; o limite estourado dá a página comum. O teste de `assets.test.ts` que exige `/s/…` intacto muda. Sala vazia
  viva em 23 h 59 min e morta em 24 h; partida largada na 23ª hora vai até o fim; revanche e busca com os tempos de hoje.
- **Web:** novato e veterano na entrada; pronto automático uma vez só, e não depois de uma queda; "Estou pronto" só com dois; o texto do desafio na virada, sem virada, na derrota e no W.O.; sem apelido.
- **E2E, um `convite.spec.ts`:** criar, abrir como novato, aceitar, largar, seguir a dica até o primeiro golpe, terminar e desafiar outro. A 360 × 640, 390 × 844 e no PC, com axe.
- **À mão, pelo autor:** o link mandado de um Android e de um iPhone no WhatsApp; a folha de compartilhar; o som com a aba escondida. Nada disso existe na nuvem.

**Deu certo se,** duas semanas depois: mais da metade das salas criadas recebe alguém, e mais da metade das que largam chega ao fim. São metas minhas, sem base anterior. Em 24/12, a medição do autor tinha 6 partidas
online em 7 dias, nenhuma até o fim.

## 7. O que não entra

Notificação com o jogo fechado, lista de amigos (E6), imagem da vitória, treinar enquanto a busca corre, o tutorial caber na tela e o baralho padrão. São pontos da crítica com vida própria.

## 8. Fontes e medidas

- Exigências da prévia (título, descrição de até 80 caracteres, imagem abaixo de 600 KB, com 300 px ou mais, até 4:1): documentação da Meta,
  https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/ (lida em 28/12).
- Partidas: `runSeries`, Médio contra Médio, regras 27, semente `convite`. Ações por jogador: 36 com 300 e 60 com 500 (mediana). Robô não é gente: serve para comparar as duas vidas, não para prever minutos.
