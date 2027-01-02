# Progressão: níveis, guizos, conquistas, amigos, ranking, pets e o deck Cosmic

> **Estado:** decidido com o autor em 23 e 24/12/2026. **Feitas e no ar: E0, E1, E2 e E3**, em 28/12/2026, com o XP, a punição por sair, os guizos e a
> Carta do dia ligados, **a E4**, em 30/12/2026, com as conquistas ligadas, **a E5**, em 31/12/2026, com a loja ligada, **e a E6**, em 01/01/2027, com os
> amigos e o convite para uma partida. **Em curso: a E7**, o ranking, com o protótipo aprovado em 01/01/2027.
> Cada etapa do §15 vira um plano e um ou mais PRs. Em 25/12/2026, o autor decidiu os decks por nível (§10), para mais adiante: por enquanto,
> todos seguem livres.
>
> **Marcas:** **[A]** é decisão do autor e não muda sem ele. **[P]** é complemento deste documento, para a regra fechar; a sessão da etapa
> pode propor outra coisa. **(calibrar)** é número estimado. A marca no título vale para a seção inteira, menos onde houver outra.

Continua a busca casual (`2026-12-22-busca-casual-design.md`) e as contas (`2026-12-23-contas-design.md`).

| O pedido | Está em |
|---|---|
| Tabela de XP e níveis | §3 e Anexo A |
| Moeda e estrutura da loja | §4 |
| Recompensas do login diário | §5 |
| Lista de conquistas | §6 |
| Regras do ranking | §8 |
| Funcionamento e evolução do pet | §9 |
| Recompensas por nível, com os decks | §10 |
| Construção do deck novo | §11 |
| Roadmap | §15 |

## 1. Em uma página

**Para quê [A]:** dar ao jogador motivo para voltar.

```
 partida completa ──► XP ──► nível ──► prêmios (decks do 3 ao 15, ovo no 5 e no 30…)
        │              └───► ranking de nível
        ├──► vitória contra quem tem conta ──► ranking de vitórias (semana e geral)
        ├──► feitos da partida ──► conquistas ──┐
        └──► guizos (a moeda) ◄─────────────────┴── Carta do dia
                   │
                   └──► loja ──► aparências
                           └───► ovo, comida e itens ──► pets ──► bônus de guizos ou XP
                                                           └────► poder na partida
```

**As regras que sustentam o resto [A]**

- **Só partida completa vale.** Se alguém sai, ninguém ganha nada, e quem saiu perde XP.
- **Nível, guizos, amigos, ranking e pets pedem conta.** Quem joga sem conta continua jogando como hoje. Quando
  os decks passarem a abrir por nível, joga com o Cordel e o Bufão (§10).
- **Guizo é uma moeda só, e rara.** O autor ajusta preços e ganhos com o tempo.
- **Deck e Coringa são aparência** e não mudam a partida. **Poder de pet muda**, com limite medido: o mais forte vence 62 em cada 100.

**O que o código de hoje impõe**

1. **O servidor do jogo não sabia quem estava logado** (até a E1, feita em 25/12/2026). As partidas da conta são gravadas pelo navegador, e o dono pode forjá-las. Nível e
   ranking só são confiáveis depois que a sala souber qual conta está em cada cadeira. É a etapa E1, e tudo depende dela.
2. **As contas ainda não estavam no ar** quando isto foi escrito. Era a E0, feita em 28/12/2026.
3. **A busca aceita 80 partidas por dia** no plano grátis, o que atende 16 pessoas jogando 10 (§12.6).

**Fora deste projeto:** venda com dinheiro real (§4.6), troca de itens entre jogadores, aviso fora do jogo, passe de temporada e pareamento por
nível.

## 2. Decisões

### 2.1 O que está decidido [A]

| Tema | Decisão | Onde |
|---|---|---|
| XP | Vitória 100; 150 com golpe especial; 300 com Juízo Final; derrota 20. Treino 10, 20 e 40 | §3.1 |
| Limites do dia | 3 vitórias sobre a mesma pessoa; 100 de XP contra convidados; 100 de XP no treino | §3.2 |
| Sair da partida | Ninguém ganha. Quem saiu perde 50, 100 ou 150 de XP, e o nível pode cair | §3.3 |
| Curva | Nível 5 em 10 vitórias, nível 50 em 500, cada vez mais lenta | §3.4 |
| Guizos | Vitória 10, mais 1 a cada 100 de vida que sobrar; derrota 2; treino nada | §4.1 |
| Loja | Preços baixos, ajustados em testes. Abre com três molduras e três títulos, por 1.350 guizos ao todo | §4 |
| Login diário | Carta do dia, sete em fila. Faltar não perde nada | §5 |
| Conquistas | 36, de 5 a 100 guizos, com título nas mais raras | §6 |
| Amigos | Por código, por apelido ou no fim da partida. Apelido único por conta | §7 |
| Ranking | Dois: vitórias (semana e geral) e nível. Só aparece quem quer, e só quem tem conta vê. Abre com 10 pessoas na semana | §8 |
| Pets | 20, em ovo surpresa, com três formas, bônus e poder. Sem comida, fogem ou morrem | §9 |
| Prêmios de nível | Ovo no 5, Cosmic no 15, ovo raro ou melhor no 30, deck exclusivo no 50. Todos com guizos | §10 |
| Decks por nível | Quem começa tem o Cordel e o Bufão. Bestial no 3, Celestial no 6, Humano no 10 e Egípcio no 12, cada um com o Coringa dele. Só quando o nível estiver consolidado; até lá, são livres | §10 |
| Deck novo | Cosmic: seres extraterrestres e intergalácticos | §11 |
| Roadmap | Nível no ar assim que ficar pronto; amigos e ranking antes dos pets; poderes depois deles | §15 |

### 2.2 O que falta decidir

| O quê | Quando |
|---|---|
| Os prêmios dos níveis 20 e 40, e a confirmação do 50 | Antes da E11. Com a E2 no ar, quem joga 5 por dia chega ao 20 em 26 dias e ao 40 em 91 |
| O dia em que os decks passam a abrir por nível (§10) | Quando o ganho de XP e a subida de nível estiverem bem consolidados, a critério do autor |
| Os 20 pets: nomes, desenhos, bônus e poderes | Na sessão que abre a E8 e na que abre a E9 |
| As nove cartas do Cosmic e o bufão dele | No dia da E10 |
| Preços e ganhos finais | Em testes, com o jogo no ar |
| A venda de guizos, e o ovo surpresa dentro dela | Num projeto próprio (§4.6) |

## 3. XP e níveis

### 3.1 O que vale XP [A]

| Partida completa | Vitória | Derrota |
|---|---|---|
| Contra gente, pela busca ou por link | 100 | 20 |
| … com golpe final de Ataque Absoluto, Reflect ou outra habilidade de dano | 150 | 20 |
| … pelo Juízo Final | 300 | 20 |
| Treino: fácil, médio e difícil | 10, 20 e 40 | 0 |

- **Completa** quer dizer que chegou ao aviso de vitória sem ninguém sair.
- Hoje, os 150 saem só com Ataque Absoluto ou Reflect: o roubo de carta tira vida, mas nunca mata.
- **[P]** A revanche também vale, e a vida inicial da sala não muda o XP.
- **[P]** Tutorial não vale, nem partida com a mesma conta dos dois lados.
- **[P]** Quem joga sem conta vê, no fim, quanto a partida teria valido, com o convite para entrar.

### 3.2 Limites do dia [A]

O dia é o de Brasília.

| Contra quem | Limite |
|---|---|
| A mesma conta | Quando um dos dois chega a 3 vitórias sobre o outro, as partidas seguintes entre eles, naquele dia, não valem XP, guizos nem ranking para nenhum dos dois |
| Convidados, somados | 100 de XP. Os guizos param junto |
| Robôs do treino, somados | 100 de XP |

**[P]** Conta o dia em que a partida terminou. O bônus do pet entra antes do limite. A partida que alcança o limite paga o XP que falta para ele,
e os guizos dela inteiros; as seguintes, nada. Partida que não valeu XP também não conta para conquista.

### 3.3 Sair da partida [A]

| Saída no dia | XP que perde |
|---|---|
| 1ª | 50 |
| 2ª | 100 |
| 3ª em diante | 150 |

- **É saída:** desistir, fechar o jogo ou não voltar em 60 segundos. **[P]** Perder por três tempos estourados também é.
- **Quem ficou** não ganha XP, guizos nem vitória no ranking. **Quem saiu** leva a derrota no ranking.
- O nível pode cair. O XP nunca fica abaixo de zero, e prêmio já ganho não é tirado nem entregue de novo.
- Se o servidor cair, ou se os dois caírem juntos, ninguém perde.
- **[P]** Sair do treino não pune. Quem saiu vê, ao abrir o jogo, quanto perdeu e por quê.
- A punição só é ligada com as telas da entrega 2 da E2 no ar, e a confirmação do "Desistir" diz antes quanto custa (autor, 25/12/2026).

### 3.4 A curva [A]

| Trecho | Custo de cada nível |
|---|---|
| Do 1 ao 5 | 100, 200, 300 e 400 |
| Do 5 ao 10 | 400 |
| Do 10 ao 20 | 600 |
| Do 20 ao 30 | 900 |
| Do 30 ao 40 | 1.300 |
| Do 40 ao 50 | 1.900 |
| Do 50 em diante | 2.000, sem fim |

Quanto tempo isso leva **(calibrar)**:

| Nível | XP total | Partidas | Casual (4 por semana) | Regular (10 por semana) | Assíduo (5 por dia) |
|---|---|---|---|---|---|
| **5** | 1.000 | 15 | 4 semanas | 1 semana e meia | 3 dias |
| **10** | 3.000 | 45 | 11 semanas | 4 semanas e meia | 9 dias |
| **15** | 6.000 | 89 | 5 meses | 9 semanas | 18 dias |
| **20** | 9.000 | 133 | 7 meses e meio | 3 meses | 26 dias |
| **30** | 18.000 | 265 | 1 ano e 3 meses | 6 meses | 53 dias |
| **40** | 31.000 | 456 | 2 anos e 2 meses | 10 meses e meio | 3 meses |
| **50** | 50.000 | 736 | 3 anos e meio | 1 ano e 5 meses | 5 meses |

- A conta supõe metade das partidas vencidas e 500 de vida: 68 de XP por partida, na média do simulador (Anexo B).
- Um pet de XP na última forma encurta o caminho em cerca de 13%.
- Os 50 níveis estão no Anexo A.

### 3.5 Patentes [A]

| 1 a 4 | 5 a 9 | 10 a 14 | 15 a 19 | 20 a 29 | 30 a 39 | 40 a 49 | 50 em diante |
|---|---|---|---|---|---|---|---|
| Aprendiz | Escudeiro | Cavaleiro | Barão | Dama | Rei | Ás | Coringa |

Os nomes dos níveis 5, 10 e 15 são de 26/12/2026, na aprovação do protótipo (antes: Brincante, Saltimbanco e Valete).

**[A]** Cada uma tem uma insígnia própria em volta do retrato. **[P]** O desenho das oito, refeito em 26/12/2026 a pedido do autor: sobe de couro a
ouro e gemas, com silhueta diferente em cada uma. Saem de `packages/web/art/gerador/insignias.ts` para `packages/web/src/assets/patentes/`.

**[A]** Decidido em 30/12/2026, para a E5: quem usa uma moldura (§4) a vê **no lugar da insígnia, em todo retrato seu**: no Início, na Jornada, no fim da partida, na
abertura, dos dois lados, e no seu retrato na mesa. O nome da patente segue escrito na abertura e na Jornada. A lista das patentes e a comemoração
do nível mostram sempre a insígnia, e quem não usa moldura fica com ela.

### 3.6 Na tela [P]

```
 INÍCIO (quem entrou)                     JORNADA
 (tema)                (foto · nível 9)   Nível 9 · Escudeiro
         [emblema]   (pet)                ▓▓▓▓▓▓▓▓░░  320 de 400 XP
   ♥ Jogar online                         Faltam 80 XP para o nível 10
   ♠ Treinar
   ♣ Jornada          ● carta do dia      [Carta do dia] [Pets]    [Conquistas]
   ♦ Opções                               [Ranking]      [Amigos]  [Loja] [Coleção]

 FIM DE PARTIDA
 (medalhão)  VITÓRIA!                     (pet comemorando)
 +100 XP   +13 guizos      Nível 9 ▓▓▓▓▓▓▓▓░░
 Conquista: Terra arrasada
 [Revanche]  [Ver a mesa]  [Rever a partida]  [Adicionar amigo]
```

- **Jornada** reúne tudo e ocupa o naipe de paus, que sobrou quando as partidas anteriores saíram do menu. Só aparece para quem entrou: o
  convidado segue com três itens e o botão de entrar.
- **Fim de partida:** enquanto o banco não confirma, a linha diz "XP a caminho". Nada espera por ela. Quando ele chega, a barra cresce de onde
  estava até o número novo, com a contagem; ao subir, a do nível de antes enche primeiro, e a tela
  comemora o nível novo (a insígnia, os raios e os naipes voando) antes de a nova encher. Pedido do autor, 2026-12-28.
- **Abertura da partida:** apelido, nível e patente dos dois. O nível **não** aparece na confirmação da busca, para ninguém recusar adversário
  forte.
- **Protótipo** da E2: `2026-12-26-progressao-telas-direcoes/prototipo.html`. **[A]** em 26/12/2026: as telas, os textos e os nomes das patentes. As
  insígnias estavam reprovadas nos níveis 10 e 20 e foram todas refeitas depois.

## 4. Guizos e loja

### 4.1 Quanto entra [A]

| Fonte | Guizos |
|---|---|
| Vitória completa contra gente | 10, mais 1 a cada 100 de vida que sobrar. Com 320 de vida, 13 |
| Derrota completa contra gente | 2 |
| Treino | Nada |
| Subir de nível | 20. Nos níveis com prêmio, 10 vezes o número dele: 30 no 3, 50 no 5, 60 no 6, 100 no 10, 120 no 12, 150 no 15 |
| Conquistas | De 5 a 100 cada, 2.140 somando todas |
| Carta do dia | 35 a cada 7 cartas, mais 4 comidas |
| Pódio da semana | 100, 60 e 30 |

### 4.2 Quanto custa

O autor quer preços baixos e vai ajustá-los em testes **[A]**. Para começar **[P]**, menos os que ele fixou:

| Item | Guizos |
|---|---|
| Broa de milho, pamonha, maçã do amor | 3, 6 e 15 |
| Carta de pedido de ajuda | 5 **[A]** |
| Melatonina, Banquete | 40 e 60, um de cada por semana |
| Título | 100, 150 e 200 **[A]** |
| Moldura | 200, 300 e 400 **[A]** |
| Coringa | 400 |
| Deck | 600 |
| Ovo surpresa | 2.000 **[A]** |

Títulos e molduras custavam 60 e 120. O autor os subiu em 30/12/2026, em degraus: com os prêmios de nível e as conquistas, que vieram depois
daquela conta, o assíduo levava a vitrine inteira na primeira semana.

### 4.3 Quanto tempo leva (calibrar)

| | Casual (4 por semana) | Regular (10) | Assíduo (35) |
|---|---|---|---|
| Ganha por semana | 52 | 117 | 356 |
| Gasta com a comida de um pet | 4 | 13 | 45 |
| **Sobra** | **48** | **104** | **311** |
| Moldura, 200 a 400 | 4 a 8 | 2 a 4 | 1 a 1 e meia |
| Coringa, 400 | 8 | 4 | 1 e meia |
| Deck, 600 | 13 | 6 | 2 |
| Ovo, 2.000 | 42 | 19 | 6 |

- Não conta os prêmios de nível nem as conquistas, que adiantam o começo: **os primeiros 2.000 guizos saem em cerca de 18, 8 e 3 semanas**,
  para quem não gastar em mais nada. Os decks dos níveis 3, 6 e 12 vieram depois dessa conta e somam 150 guizos a ela.
- Também não conta o bônus do pet. Na última forma, um pet de guizos soma cerca de 15, 37 e 129 por semana.
- A primeira vitrine inteira custa 1.350 guizos. Contando também os prêmios de nível e as conquistas, sai em cerca de 10, 5 e 2 semanas.

### 4.4 A estrutura [P]

- **Catálogo:** cada item tem identificador, tipo, nome, descrição, preço, nível mínimo, se é de gastar ou para sempre, período de venda, limite
  por semana e um interruptor. A E5 traz só o identificador, o preço e a data; o resto entra com o primeiro item que o usar.
- **Tabela de valores:** XP, guizos, preços, metas e chances moram no banco, num lugar só. O autor muda sem deploy, e cada mudança guarda a
  data.
- **Mochila:** o que é da conta, com a quantidade e a origem de cada item (compra, nível, conquista, Carta do dia, pódio ou presente do
  autor).
- **Extrato:** toda entrada e saída de guizos, com o motivo. Só se acrescenta linha; erro se corrige com outra. O saldo é sempre a soma dele.
- **Comprar:** o preço vem do catálogo, nunca do navegador. Débito e entrega acontecem juntos, ou nenhum dos dois. Toque duplo não cobra
  duas vezes. Se o preço mudou desde que a tela abriu, a compra é recusada e a tela mostra o novo.
- **Sem devolução,** por isso toda compra pede confirmação. O autor pode devolver à mão, e isso fica no extrato.
- **Experimentar antes:** deck e Coringa podem ser testados no treino, sem comprar. Adiado até haver o primeiro à venda **[A]**.

| Tipo de item | Onde se usa | Quem confere a posse |
|---|---|---|
| Comida, ovo e itens de pet | Tela do pet | Banco |
| Moldura e título | Coleção; aparecem no retrato (§3.5), na abertura e no perfil do amigo | Banco |
| Deck e Coringa | Coleção; valem na próxima sala | Servidor do jogo, ao montar a cadeira |

Com o banco fora do ar, a aparência escolhida vale assim mesmo: é só visual, e punir o dono seria pior.

### 4.5 O que a loja vende [A]

- **Abre com** três molduras e três títulos, aprovados em 30/12/2026. Ovo, comida e itens entram com os pets, na E8.
  - **Molduras:** da Borboleta, 200; do Eclipse, 300; da Casa, 400, com o emblema do Início, a mais cara de todas.
  - **Títulos:** Cara de Pau, 100; Carta na Manga, 150; Lenda de Cordel, 200.
  - **Guardadas para outra vitrine:** as molduras da Serpente e da Ametista.
- **Onde fica:** `/loja` e `/colecao`, por duas portas na Jornada. Deck e Coringa se trocam na Coleção e também em Opções.
- Os decks e Coringas de hoje continuam livres para todos, com ou sem conta, até a etapa dos decks por nível (§10). Não são vendidos.
- Prêmio de nível nunca é vendido. Os preços de deck e Coringa do §4.2 são para os que vierem depois.

### 4.6 Dinheiro real, no futuro

- **[A]** Um dia haverá venda de guizos. O guizo comprado poderá pagar aparência, comida e ovo. XP e prêmio de nível não se vendem.
- **[P]** Por dentro, o guizo comprado fica separado do ganho desde o primeiro dia, para poder devolver o dinheiro.
- **Não faz parte deste roadmap.** Antes de vender, é preciso resolver:
  - o **ovo surpresa**, que passaria a ser sorteio pago (§13);
  - consulta a advogado e contador: menores, devolução, nota e imposto;
  - Supabase Pro, pela cópia de segurança diária;
  - a arte vendida, que hoje qualquer pessoa pode baixar do repositório público;
  - na Steam, o sistema de pagamento dela, com as regras conferidas na hora;
  - nomes próprios conferidos contra obras e marcas de terceiros.

## 5. Carta do dia [A]

Sete cartas em fila, com o prêmio à vista. Cada dia, a pessoa vira uma. Depois da sétima, a fila recomeça.

| Carta | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Prêmio | 5 guizos | 1 broa | 5 guizos | 1 broa | 10 guizos | 1 broa | 15 guizos e 1 maçã do amor |

- **Faltar não perde nada:** a pessoa continua de onde parou.
- **A cada 4 voltas** (28 cartas): na primeira vez, uma moldura que só sai daqui; depois, um Banquete ou uma Melatonina, em revezamento **[P]**.
- **[P]** Uma por dia, garantido pelo banco: a regra é conta + dia de Brasília, com o relógio do banco. Duas abas, dois aparelhos ou a hora do
  celular adiantada não viram duas.
- **[P]** Até os pets existirem, comida e item de pet saem como guizos, pelo preço da loja.

## 6. Conquistas [A]

- **O banco as concede,** a partir dos feitos que o servidor gravou. O navegador só mostra. As três do treino são a exceção: vêm do navegador,
  como o XP dele.
- **O aviso** aparece no fim da partida, junto do XP.
- **Jogada no treino** não conta para as outras 33.
- **[P] Contam desde a E1:** uma conquista lançada meses depois já soma tudo desde lá.
- **[P] No Embalo,** perder ou sair quebra a sequência. Partida que não valeu XP nem soma nem quebra.
- **[P] Na tela:** todas à vista, com barra de progresso; as bloqueadas em cinza, com a condição escrita; as secretas mostram "???".
- **As frases** são na voz da feira. As das 31 que entram na E4 foram aprovadas pelo autor em 27/12/2026, com os nomes, as condições, os prêmios e os
  títulos.
- **Estimativa** é quantas partidas uma pessoa leva, em média, na calibração do simulador, que joga com robôs **(calibrar)**. As marcadas com \* vêm da
  medição de 27/12/2026, no fim do plano da E4. O ouro das longas
  sai em 100 a 200 partidas, menos o do Embalo: 8 vitórias seguidas pedem umas 510, para quem vence metade. Com 6 seguidas, seriam umas 126.

**Primeiros passos**

| Nome | Frase | Condição | Guizos |
|---|---|---|---|
| Estreia | A feira abriu. Pode entrar. | Concluir a primeira partida | 10 |
| Primeiro riso | Quem ri primeiro também conta. | Vencer a primeira partida | 15 |
| Roupa nova | Mudou a roupa, não o truque. | Concluir uma partida com um deck ou Coringa fora do padrão | 5 |
| Me dá outra | Ganhando ou perdendo, de novo. | Concluir uma revanche | 5 |
| Achei alguém | Um estranho a menos no mundo. | Concluir uma partida achada pela busca | 10 |

**Treino**

| Nome | Frase | Condição | Guizos |
|---|---|---|---|
| Aquecimento | Todo mundo começa por baixo. | Vencer o bot fácil | 5 |
| Treino puxado | Esse já pensa antes de jogar. | Vencer o bot médio | 10 |
| Domador de robôs | Desligou de vergonha. | Vencer o bot difícil | 20 |

**Carreira** (bronze · prata · ouro)

| Nome | Frase | Condição | Guizos | Título no ouro |
|---|---|---|---|---|
| Freguês da feira | Já tem lugar cativo na roda. | Concluir 10 · 50 · 200 partidas | 15 · 40 · 100 | — |
| Riso solto | A graça está em vencer. | Vencer 5 · 25 · 100 partidas | 15 · 40 · 100 | Cem Risos |
| Embalo | Ninguém segura. | Vencer 3 · 5 · 8 partidas seguidas | 20 · 40 · 75 | — |
| Roda grande | Cada rosto, uma história. | Jogar com 3 · 10 · 30 pessoas diferentes que tenham conta | 15 · 40 · 100 | Dono da Roda |
| Três tamanhos | Curta, média ou comprida: tanto faz. | Vencer com 300, com 500 e com 800 de vida | 25 | — |

**Jogadas** (bronze · prata · ouro)

| Nome | Frase | Condição | Guizos | Estimativa |
|---|---|---|---|---|
| Quatro na mesa | Quatro iguais não é coincidência. | Formar 1 · 25 · 100 quadras | 5 · 25 · 60 | 2 · 31 · 122 |
| Mão leve | Estava aqui agora mesmo… | Roubar 10 · 100 · 500 numéricas | 5 · 25 · 60 | 3 · 27 · 135 |
| Armadilheiro | Pisou, fechou. | Usar 5 · 50 · 200 Armadilhas | 5 · 25 · 60 | 3 · 26 · 104 |
| De volta à mesa | O cemitério empresta. | Ressuscitar 1 · 20 · 80 cartas | 5 · 25 · 60 | 2 · 31 · 122 |
| Troco a mais | Fique com o troco. | Ganhar 1 · 40 · 160 compras extras | 5 · 25 · 60 | 1 · 27 · 107 \* |

**Proezas** (uma vez)

| Nome | Frase | Condição | Guizos | Estimativa |
|---|---|---|---|---|
| Terra arrasada | Onde havia fileira, agora há vento. | Devastar uma fileira do oponente | 20 | 8 |
| Muralha | Pode bater. Não vai entrar. | Ativar a Defesa Absoluta | 20 | 8 |
| Com tudo | Defesa? Que defesa? | Fazer um Ataque Absoluto | 20 | 11 |
| Espelho, espelho meu | Devolvido com carinho. | Devolver dano com o Reflect | 30 | 32 \* |
| Roubo do século | Levou até o bônus. | Fazer um Roubo S+ | 30 | 15 \* |
| A quinta igual | A sorte gira para quem insiste. | Ganhar uma carta no Slot da Sorte | 20 | 11 \* |
| Guardião do Mausoléu | Os mortos têm dono. | Ativar o Mausoléu | 30 | 11 \* |
| Por um fio | Contado nos dedos, mas contado. | Vencer com 10% da vida inicial ou menos | 30 | 65 \* |
| Virada de mesa | Só acaba quando acaba. | Vencer depois de estar atrás por metade da vida inicial | 40 | 14 \* |
| Juízo Final | As trombetas tocaram. Para o outro. | Vencer pelo Juízo Final | 75 e o título "Arauto do Juízo" | 31 \* |

**Secretas**

| Nome | Frase | Condição | Guizos |
|---|---|---|---|
| Última gargalhada | Quem ri por último chama o dragão. | Vencer pelo Juízo Final com 25% da vida inicial ou menos | 100 e o título "Quem Ri por Último" |
| Dois raios | Dizem que não cai duas vezes no mesmo lugar. | Ganhar duas cartas no Slot da Sorte na mesma partida | 40 |

**Casa, pet e coleção** (cada uma chega com a sua etapa)

| Nome | Frase | Condição | Guizos |
|---|---|---|---|
| Da casa | A porta já até conhece a sua mão. | Virar a Carta do dia em 7 · 30 · 100 dias, somados | 10 · 30 · 75 |
| Nasceu! | Cuidado, ele morde. De leve. | Chocar o primeiro ovo | 15 |
| Barriga cheia | Só mais uma broa. | Alimentar os pets 10 · 50 · 200 vezes | 10 · 30 · 60. A prata dá uma Coleira de guizo **[P]** |
| Criado com carinho | Cresceu rápido demais. | Levar um pet à forma adulta · ancestral | 50 · 100. A ancestral dá o título "Criador de Lendas" |
| Colecionador | A prateleira já está pequena. | Ter 3 · 8 · 15 itens para sempre | 15 · 40 · 75 |
| Conjunto completo | Da feira às estrelas. | Concluir uma partida com o deck Cosmic e o bufão dele | 20 |

São 36 conquistas e 2.140 guizos. O autor aprovou a lista, a faixa de 5 a 100 e o total perto de 2.000. Na E4 entram 31, com 51 medalhas e 1.725
guizos; nas outras cinco, que chegam com a etapa delas, o valor de cada uma e o título são **[P]**.

**[P] Colecionador** conta molduras, títulos, decks e Coringas comprados ou ganhos. O Cordel, o Bufão, as molduras de patente e os decks e
Coringas dos níveis 3 a 12 não contam: sozinhos, eles dariam a prata. Até a E10 existem 14 itens assim, então o ouro, com 15, só se alcança
quando a loja receber o próximo.

## 7. Amigos [A]

- **Três jeitos de adicionar:** pelo código da pessoa, buscando o apelido, ou por um botão no fim da partida, se os dois tiverem conta. O outro
  sempre precisa aceitar.
- **Apelido único por conta.** Quem joga sem conta continua com apelido livre e não aparece na busca.
- **A conta nasce fechada a estranhos.** Só pede amizade quem tem o código ou jogou com ela numa sala por link. Na primeira visita, a tela
  pergunta se a pessoa quer abrir as duas chaves: "Achar pelo apelido" e "Pedidos de quem veio da Busca".
- **Convidar para uma partida:** abre uma sala por link, como as de hoje, e o amigo recebe o aviso dentro do jogo. Se ele aceita com quem
  convidou fora da sala, este recebe o aviso de volta: "Caio aceitou!".
- **Ver o perfil:** nível, patente, molduras, títulos, conquistas, vitórias online, todos os decks e Coringas que a pessoa tem e, na E8, o pet.
  Só amigos veem. Nunca derrotas, guizos nem a foto.
- **Pedir comida para o pet** (§9.6).
- **Limites:** até 100 amigos. Dá para remover e bloquear. Não há uma chave que desligue todos os pedidos: para cortar o código, gera-se outro;
  para cortar alguém, bloqueia-se.

As regras abaixo foram aprovadas pelo autor em 31/12/2026, com o protótipo (`2026-12-31-amigos-direcoes/`). As quatro primeiras são da E2.

| Ponto | Regra |
|---|---|
| Quando nasce o apelido único | Na E2, junto do perfil. Na disputa, fica com a conta mais antiga, e a outra escolhe um novo |
| O que conta como igual | Maiúsculas, acentos e espaços não diferenciam |
| Limite e filtro | Até 20 letras e o filtro de palavras, como hoje |
| Trocar de apelido | Uma vez a cada 30 dias. O antigo fica reservado por 30 dias |
| Código | 8 letras e números. A pessoa pode gerar outro, e o velho para de valer |
| O que a busca mostra | Apelido, nível e patente. Nunca foto, nome do Google ou e-mail. Só o apelido inteiro acha, e nunca vem uma lista |
| Ninguém apareceu | A mesma resposta para o apelido que não existe, para quem não deixou e para quem bloqueou |
| Pedidos | Até 20 por dia. Sem resposta em 30 dias, somem. A recusa é em silêncio: quem pediu segue vendo "enviado", e um novo pedido só chega depois de 30 dias |
| Fim da partida | Na sala por link, sempre que os dois têm conta. Na Busca, só se o outro ligou a chave. Nunca contra convidado |
| Remover | Sem aviso, dos dois lados. Para voltar, é só pedir de novo |
| Bloquear | Desfaz a amizade. O outro não acha, não pede e não convida, e não fica sabendo. A busca de partida ainda pode juntar os dois. Desbloquear apaga também a recusa antiga: o pedido do outro volta a chegar (01/01/2027) |
| Lista cheia | Se um dos dois já tem 100, aceitar não funciona, a tela diz de quem é o limite, e o pedido continua ali |
| Conquista secreta | No perfil do amigo, é "???" enquanto quem olha não a ganhou, e o título que só ela dá não aparece na coleção dele. Em uso, o título continua à vista (01/01/2027) |
| Convite | Vale enquanto a sala estiver aberta, até 24 horas. O aviso aparece em qualquer tela de menu, nunca durante a partida. "Agora não" some só para quem recebeu. Aceitar já entra pronto, e durante a Busca tira da fila (01/01/2027) |
| Convite que não chega | Sem rede, ou com a amizade desfeita, a sala abre do mesmo jeito e diz: "O convite não chegou a Caio. Mande o link da sala." (01/01/2027) |
| "Caio aceitou!" | Só no aparelho que criou a sala: nos outros, ela diria "sala cheia" (01/01/2027) |
| Chat | Sem filtro na sala aberta por convite, como em toda sala por link |

Não entra agora: conversa entre amigos, ver quem está jogando e ranking só de amigos.

## 8. Ranking [A]

Decidido com o autor em 24/12/2026 e revisto por ele em 01/01/2027, com o protótipo (`2027-01-01-ranking-direcoes/`). O que mudou: aparecer virou
escolha, as derrotas saíram da vista dos outros, e a saída acima do limite do dia deixou de contar.

| | Vitórias | Nível |
|---|---|---|
| Abas | Semana e geral | Uma só |
| Conta | Vitória completa contra quem tem conta, dentro do limite do dia (§3.2) | XP total |
| Empate | Quem perdeu menos; depois, quem chegou antes | Quem chegou antes |
| Desde quando | A semana, da primeira segunda-feira depois de ligar. O geral, de 25/12/2026 | Sempre |

**Quem aparece**

- **Uma chave, desligada de início.** A primeira visita pergunta "Quer aparecer?". Sem conta não se entra nem se vê.
- Quem não aparece vê as listas e o lugar que teria, mas não sobe ao pódio, porque a coroa é pública.
- **O número do lugar conta só quem aparece:** a lista não tem buracos que contem que há alguém escondido.
- Desligar tira a pessoa das listas na hora, e a peça do pódio junto. Os guizos e a Coleira ficam. Religar até o fim de domingo devolve a peça.
- A conta bloqueada no painel sai e não sobe ao pódio. Desbloqueada, volta.

**O que conta**

- **A semana** vai de segunda a domingo, no horário de Brasília, pelo dia em que a partida acabou.
- Só partida entre duas contas. Contra convidado, nem vitória nem derrota: sair dela custa XP, e mais nada.
- **Sair** conta como derrota. Quem ficou não ganha nada.
- **Acima do limite do dia, nada conta:** nem vitória, nem derrota, nem saída.

**O que se vê**

- Os 50 primeiros, dez à vista, e o lugar de quem abriu. Cada linha tem o retrato do Coringa, o apelido, o nível e as vitórias.
- **As derrotas, cada um vê só as suas.** Nenhuma resposta do banco leva as dos outros.
- Só entra na lista quem tem ao menos uma vitória; na de nível, quem tem XP.

**Quando abre**

- **A lista da semana** abre com 10 contas que jogaram nela, também as que não aparecem. Antes disso, cada um vê só os próprios números, e a semana
  não dá pódio. Toda segunda-feira ela recomeça fechada.
- **Geral e Nível** abrem na primeira semana com 10, e não fecham mais.

| Pódio da semana | Por 7 dias | Guizos | Item |
|---|---|---|---|
| 1º | Coroa | 100 | Coleira de guizo |
| 2º | Chapéu de prata | 60 | Coleira de guizo |
| 3º | Leque de bronze | 30 | Coleira de guizo |

- **A peça** fica ao lado do apelido no ranking, sobre a foto no Início e no perfil que os amigos abrem. Na mesa e na abertura, só mais adiante: pede o
  servidor do jogo.
- Sobe quem aparece na hora em que a semana fecha. Com menos de três pessoas com vitória, o lugar fica vago; o de quem saiu do ranking depois, também:
  ninguém sobe no lugar dele.
- A Coleira espera na mochila até os pets existirem, e não acumula: quem subir ao pódio de novo continua com uma.

**Moderação, no painel**

- **Trocar um apelido ofensivo.** O antigo fica proibido para todo mundo, para sempre. A pessoa recebe uma carta e pode escolher outro na hora, sem os
  30 dias.
- **Tirar uma conta do ranking** e pôr de volta. Ela lê na tela que está fora, e não consegue religar a chave.
- Nenhuma das duas apaga o progresso.

## 9. Pets

### 9.1 O que é [A]

- O nível 5 dá um ovo. Dele sai um de 20 pets, com níveis próprios e três formas.
- Cabem 3 pets por conta, no começo. A pessoa equipa um, e os outros ficam guardados.
- Cada pet dá um **bônus** de guizos ou de XP e um **poder** na partida.
- Não dá para trocar, vender nem dar um pet. O nome que a pessoa escolhe passa pelo filtro de palavras.

### 9.2 O ovo [A]

**Como se consegue:** no nível 5, no nível 30 (raro ou melhor) e na loja, por 2.000 guizos. Quem perde o único pet junta os 2.000.

**É sempre surpresa.** As chances ficam escritas na tela:

| Raridade | Pets | Chance | Choca em | No ovo do nível 30 |
|---|---|---|---|---|
| Comum | 8 | 55% | 1 dia | — |
| Raro | 6 | 28% | 1 dia | 62,2% |
| Épico | 3 | 12% | 2 dias | 26,7% |
| Lendário | 2 | 4% | 2 dias | 8,9% |
| Mítico | 1 | 1% | 3 dias | 2,2% |

- **Garantia:** se 9 ovos seguidos não trouxerem um épico ou melhor, o 10º traz.
- **Sem repetir:** o ovo nunca traz um pet que a pessoa já tem.
- **Vagas cheias:** é preciso soltar um pet para abrir outro ovo, e ele não volta.
- **Antes da estreia:** quem chegar ao nível 5 antes dos pets ficarem prontos recebe o ovo, que espera fechado.
- **[P]** O ovo é igual para todos, para não entregar a surpresa. Mas demorar para chocar já é pista: passou de 1 dia, vem épico ou melhor.

**Para a regra fechar [P]**

- **Guardado,** o ovo espera fechado e não ocupa vaga. Vale para o de prêmio e para o comprado com as vagas cheias.
- **Chocando,** ocupa uma vaga e não come. É ao pôr o ovo para chocar que o banco sorteia o pet.
- **Pronto,** espera a pessoa abrir. A fome só começa aí; senão, um pet poderia fugir sem ninguém o ter visto.
- O navegador só recebe o pet quando o ovo é aberto, e nunca o tempo que falta, porque a demora já diz a raridade. A tela mostra apenas que ele
  está chocando.
- Se a pessoa já tem todos daquela raridade, vem um da raridade logo abaixo. Se isso quebrasse a garantia do 10º ovo ou o "raro ou melhor" do
  nível 30, vem um da logo acima.
- Um pet perdido pode sair de novo em outro ovo, mas nasce do zero.

### 9.3 As formas

| Forma | Nível do pet **[P]** | XP do pet **[P]** | Casual | Regular | Assíduo |
|---|---|---|---|---|---|
| Filhote | 1 | 0 | ao chocar | ao chocar | ao chocar |
| Adulto | 10 | 360 | 4 semanas | 2 semanas | 1 semana |
| Ancestral | 25 | 1.110 | 13 semanas | **6 semanas [A]** | 3 semanas |

- A cada forma, o pet fica um pouco maior, sem exagero **[A]**.
- O equipado cresce jogando e comendo; os guardados, só comendo **[A]**.
- **[P]** Cada nível custa 40 até o 10, 50 até o 25 e 60 até o 30, que é o último.

| Fonte **[P]** | XP do pet | Limite |
|---|---|---|
| Partida completa contra gente, com ele equipado | 10 | 3 por dia |
| Broa, pamonha, maçã do amor | 10, 20 e 40 | 2 refeições por dia |

### 9.4 Bônus e poder

**Bônus [A].** Cada pet aumenta guizos **ou** XP, e nunca os dois:

| Forma | Pet de guizos | Pet de XP |
|---|---|---|
| Filhote | +10% | +5% |
| Adulto | +30% | +10% |
| Ancestral | +50% | +15% |

- Vale em toda partida completa contra gente, mesmo que o outro não tenha pet. No treino, não.
- **[P]** Aumenta só o que a partida paga, e não a Carta do dia, o nível ou a conquista. Arredonda para cima.
- **[P]** Para o bônus e para o poder, vale o pet que estava equipado quando a partida começou.

**Poder [A]**

- Vale a partida inteira e só liga quando **os dois** têm pet fora do ovo. No treino, não liga.
- **[P]** "Ter pet" é ter ao menos um na conta, mesmo guardado ou dormindo. Se contasse só o equipado, bastaria guardar o seu para desligar o
  poder do outro.
- Não mexe em valor de ataque, de defesa nem de dano.
- Melhora a cada forma.
- Dois pets com o mesmo poder se anulam **[P]**. O autor já definiu isso para a iniciativa garantida.

**O limite de cada raridade [A],** em vitórias a cada 100 contra um jogador igual sem poder:

| Raridade | Limite | O que o simulador já mediu perto disso |
|---|---|---|
| Comum | 52 a 55 | 50 de vida a mais (53); uma carta a mais no começo (53); voltar com 1 de vida (55) |
| Raro | 56 a 58 | Voltar com 50 de vida (58) |
| Épico | 58 a 60 | 200 de vida a mais (59) |
| Lendário | 61 | Voltar com 100 de vida (61) |
| Mítico | 62 | 300 de vida a mais (63, um ponto acima do limite) |

- **[P]** O limite vale para a última forma. O filhote começa com cerca de um terço do efeito, e o adulto tem dois terços.
- **Voltar à vida:** o autor pensou nesse poder para épico ou lendário. Com 1 de vida ele dá 55, a faixa do comum. Para chegar ao épico, volta com
  50 de vida (58); ao lendário, com 100 (61).
- **Forte demais:** uma carta a mais em todo Equipar dá 75.
- **Iniciativa:** começar com ela não muda nada (50). Ter em toda rodada ainda não se sabe: o robô médio cai para 18, e o difícil fica perto de
  50, em só 21 partidas.
- Cada poder, em cada forma, é medido no simulador antes de entrar. As margens estão no Anexo B.

### 9.5 Fome [A]

| Dias sem comer | O que acontece |
|---|---|
| Até 4 | Nada se perde |
| 5 | 50% de chance de fugir |
| 6 | 80% de chance de fugir |
| 7 | Morre |

- Vale para todos os pets, também os guardados.
- Quem foge não volta nunca. Quem morre só volta com o Kit de primeiros socorros.
- **O jogo não avisa.** A fome aparece no rosto e na barra do pet quando a pessoa abre o jogo **[P]**.
- De cada 100 pets esquecidos, 50 fogem no 5º dia, 40 no 6º e 10 morrem no 7º.

**[P]** São dias de Brasília, contados da última refeição, ou de quando o pet nasceu. O banco sorteia uma vez por dia e guarda o resultado: abrir
o jogo de novo não sorteia outra vez. Os dias em que o jogo ficar fora do ar não contam.

### 9.6 Itens contra a fome [A]

| Item | O que faz | Como se consegue |
|---|---|---|
| **Banquete** | Segura 3 dias sem comer | Loja, um por semana; Carta do dia, a cada 4 voltas |
| **Melatonina** | O pet dorme por 2 dias | Loja, uma por semana; Carta do dia, a cada 4 voltas |
| **Carta de pedido de ajuda** | Um amigo alimenta por você; vale 1 dia | Três grátis por semana; 5 guizos na loja; 3% de chance no fim de cada partida completa |
| **Coleira de guizo** | Segura uma fuga, uma vez, e quebra | Pódio da semana e conquistas |
| **Kit de primeiros socorros** | Revive quem morreu há até 7 dias | 1 chance em 500 a cada vitória completa |

- **Estoque:** um item de cada tipo, no máximo dois tipos. O que passar disso é usado ou descartado na hora. Comida e carta de ajuda não ocupam
  lugar.
- **[P]** A pessoa escolhe qual descartar.
- Usar vários seguidos não soma. **[P]** Vale o que acabar mais tarde.
- **[P]** As chances no fim da partida valem só contra gente e dentro dos limites do §3.2.
- **[P]** As três cartas grátis renovam na segunda e não acumulam. O pedido vai para todos os amigos; o primeiro que aceitar alimenta, sem gastar
  nada.
- **[P]** Sobre o nome: melatonina existe de verdade, e menores jogam. "Chá de camomila" diz o mesmo sem esse peso.

**Em quem cada um age [P]**

| Item | Em quem | O relógio da fome |
|---|---|---|
| Banquete | Todos os pets da pessoa | Para por 3 dias |
| Melatonina | Um pet, que dorme e fica sem bônus e sem poder | Para por 2 dias |
| Carta de pedido de ajuda | Todos os pets da pessoa | Para por 1 dia, a partir de quando o amigo aceita |
| Coleira de guizo | O pet em que a pessoa a puser | Não para. No dia seguinte à fuga evitada, o risco continua |
| Kit de primeiros socorros | Um pet morto, que volta com a forma e o nível que tinha e precisa de uma vaga | Recomeça do zero |

Nenhum conta como refeição. Só comida zera o relógio e faz o pet crescer.

### 9.7 Na tela [A]

- O pet aparece no Início, na tela dele e na mesa. Na mesa, reage a vitória, derrota e golpes especiais, como o Ataque Absoluto.
- O adversário o vê em todas as formas depois do ovo.
- No treino, aparece e reage, sem bônus e sem poder.
- **[P]** Na mesa, fica junto do retrato do placar, para caber a 360 px. Com movimento reduzido, fica quieto.

### 9.8 A produção

O autor gera as imagens **[A]**. São 20 pets com três formas, 60 imagens, e um ovo. Estreiam em levas **[A]**:

| Leva | Comuns | Raros | Épicos | Lendários | Mítico | Total | Imagens |
|---|---|---|---|---|---|---|---|
| 1ª, na E8 | 3 | 2 | 1 | 1 | 1 | **8** | 24 e o ovo |
| 2ª | 3 | 2 | 1 | — | — | **6** | 18 |
| 3ª | 2 | 2 | 1 | 1 | — | **6** | 18 |

A divisão das raridades por leva é **[P]**.

**Movimento.** O autor quer os pets vivos **[A]**. **[P]** Cada forma é uma imagem de fundo transparente, e o código faz o movimento: respirar,
piscar, pular, tremer e brilhar. Um piloto com um pet só, nas três formas, mostra se isso basta antes das outras 21 imagens da leva.

### 9.9 O que a sessão dos pets define

1. A lista dos 20: nome, raridade, desenho das três formas e se o bônus é de guizos ou de XP.
2. O piloto e a técnica de movimento.
3. Onde o pet fica na mesa, no PC e no celular.
4. O que a pessoa vê quando ele foge ou morre.
5. O que o nível 30 do pet libera.

Os poderes ficam para a sessão da E9, com a medição ao lado de cada um.

## 10. Prêmios por nível

| Nível | Patente | Prêmio principal | Guizos | Estado |
|---|---|---|---|---|
| **3** | Aprendiz | Deck Bestial e o Coringa dele | 30 | **[A]**, o deck só quando a trava entrar |
| **5** | Escudeiro | Ovo surpresa | 50 | **[A]** |
| **6** | Escudeiro | Deck Celestial e o Coringa dele | 60 | **[A]**, o deck só quando a trava entrar |
| **10** | Cavaleiro | Deck Humano e o Coringa da Corte Real | 100 | **[A]**, o deck só quando a trava entrar |
| **12** | Cavaleiro | Deck Egípcio e o Coringa Egípcio | 120 | **[A]**, o deck só quando a trava entrar |
| **15** | Barão | Deck Cosmic e o bufão dele | 150 | **[A]** |
| **20** | Dama | — | 200 | O autor decide no dia |
| **30** | Rei | Ovo raro ou melhor | 300 | **[A]** |
| **40** | Ás | — | 400 | O autor vai pensar |
| **50** | Coringa | Deck exclusivo com o bufão dele, e o Livro das Lendas | 500 | **[A]**, a confirmar |

- Todo nível com prêmio dá também guizos **[A]**. Os 50 do nível 5 pagam uma semana de pamonha para o pet.
- Os outros níveis pagam 20 guizos cada **[A]**.
- **[P]** São retroativos: quem já passou do nível recebe na hora em que o prêmio entra no ar.
- **[P]** A tela só mostra o que existe. Nada de "em breve".
- **O Livro das Lendas** é a página, aberta a todos, com quem chegou ao 50, na ordem de chegada.

**Os decks por nível [A]**

O autor decidiu em 25/12/2026: quem começa, no nível 1, joga com o deck Cordel e o Coringa Bufão. Os decks ilustrados abrem aos poucos, cada
um com o Coringa dele.

**Isso fica para o futuro.** Por enquanto, os decks de hoje seguem livres para todos. A trava só entra quando o ganho de XP e a subida de nível
estiverem bem consolidados, numa etapa própria (§15.3), e quem diz a hora é o autor. O Cosmic não espera por ela: é novo, e abre no nível 15
desde a estreia, na E10.

| Nível | Deck | Coringa | XP total | Partidas | Casual (4 por semana) | Regular (10) | Assíduo (35) |
|---|---|---|---|---|---|---|---|
| **1** | Cordel | Bufão | 0 | — | — | — | — |
| **3** | Bestial | Bestial | 300 | 5 | 1 semana | 3 dias | 1 dia |
| **6** | Celestial | Celestial | 1.400 | 21 | 5 semanas | 2 semanas | 4 dias |
| **10** | Humano | Corte Real | 3.000 | 45 | 11 semanas | 4 semanas e meia | 9 dias |
| **12** | Egípcio | Egípcio | 4.200 | 62 | 15 semanas | 6 semanas | 12 dias |
| **15** | Cosmic | O bufão dele (E10) | 6.000 | 89 | 5 meses | 9 semanas | 18 dias |

- **[A]** O deck "Bestiário" passa a se chamar **Bestial**. **[P]** Só o nome na tela muda: no código, o identificador `bestiario` fica,
  porque salas, replays e escolhas guardadas o usam. A troca não depende de nenhuma etapa.
- **[A]** O Bestial e o Celestial têm Coringa próprio, feito numa sessão à parte (§15.4): o Bode Bufão e a Lua Bufona, cada um com as
  quatro relíquias e o rosto do placar; a arte foi aprovada pelo autor em 27/12/2026. **[P]** Os ids `bestial` e `celeste`, permanentes
  depois de irem ao ar.
- **[P]** Um Coringa aberto combina com qualquer deck ilustrado já aberto, como hoje. O Cordel segue só com o Bufão.
- **[P]** Vale o maior nível já alcançado: cair de nível não tranca nada.
- **[P]** Todos continuam vendo os decks que ainda não têm: no oponente, no robô do treino e na lista, com o nível que os abre. Se o treino deixa
  experimentar um deck trancado, como na loja (§4.4), decide-se no protótipo da etapa.
- **[A]** **Quem joga sem conta** fica com o Cordel e o Bufão, como o nível 1. Com todos os decks abertos ao convidado, criar a conta tiraria
  decks da pessoa.
- **[A]** **As contas criadas antes da trava** ficam com todos os decks e Coringas de hoje, também as criadas depois da E2. A trava vale só para
  usuários novos.
- **[P]** Os guizos dos níveis 3, 6, 10 e 12 não esperam a trava: valem desde a E3, como na tabela acima.

**Ideias para os níveis em aberto [P]**

| Ideia | O que é | Custo |
|---|---|---|
| Reações na mesa | Oito frases prontas, num balão de 2 segundos. Dá vida às partidas da busca, que não têm chat, e dá para silenciar | Médio |
| Missões da semana | Três metas que trocam na segunda e pagam guizos e comida | Médio |
| Acabamento de ouro | Um brilho dourado para ligar em qualquer deck | Baixo |
| Quarta vaga de pet | Mais um pet, que ninguém compra | Baixo |
| Entrada própria | O Coringa da pessoa entra na abertura com uma animação só dela | Médio |

## 11. O deck Cosmic e o bufão dele

### 11.1 O que está decidido [A]

- **Tema:** seres extraterrestres e intergalácticos.
- **Direção:** clássicos da ficção, que todo mundo reconhece de cara, em verde-ácido, magenta e preto.
- **Quando sai:** no nível 15, o deck e o bufão juntos.
- **No dia da implementação:** a lista do 2 ao 10 e o bufão.

### 11.2 O que é um deck neste jogo

- **Deck:** 9 ilustrações, do 2 ao 10 (os quatro naipes usam a mesma), mais o verso, os nomes e a cor de metal.
- **Bufão** (a "raça", no código): 5 cartas e o retrato do placar. A bíblia de arte fixa os papéis: J é a arma, Q é a proteção, K é a insígnia de
  realeza, A é o objeto da trapaça, e o Selvagem é o próprio Coringa.

### 11.3 Dois cuidados para a lista [P]

- **Separar do Celestial,** que já é o deck do céu. O Cosmic fica no espaço: planetas, naves e luz própria. Sem nuvens, asas, aurora ou lua.
- **Reconhecer de cara.** O autor já reprovou uma carta por ser "esquisita até de imaginar". Cada ser precisa ser lido a 44 px e dito numa
  palavra: o cinzento, o réptil, o verme, o titã.

As faixas da bíblia de arte continuam: 2 e 3 são criaturas menores; 4 e 5, maiores; 6 e 7, ancestrais; 8 e 9, colossais; o 10 é a entidade
única.

### 11.4 Equilíbrio

Impacto zero: mesmos valores, mesmas regras, mesmo sorteio. O que se confere em cada carta:

- valor e naipe legíveis na mão, no campo e a 44 px, também para o oponente;
- o verso não revela nada sobre a carta;
- o peso das imagens fica no nível dos decks de hoje.

### 11.5 Produção, em cinco passos [P]

1. Fechar a lista e os nomes com o autor.
2. **Piloto:** cartas 2, 6 e 10, no padrão da Borboleta. Nada segue sem aprovação.
3. As outras seis, o verso e as cores de metal.
4. O bufão: primeiro o Selvagem, depois os quatro objetos e o retrato.
5. Exportar, conferir no treino a 360 px e lançar.

O deck exclusivo do nível 50 segue o mesmo caminho. O tema Encantados, do folclore brasileiro (Uirapuru, Saci, Boto, Mula sem Cabeça, Curupira,
Iara, Boitatá, Mapinguari e Boiúna), fica guardado para ele ou para a loja.

## 12. Como funciona por baixo [P]

### 12.1 Quem faz o quê

| Parte | Papel |
|---|---|
| Servidor do jogo (Cloudflare) | Atesta: quem jogou, como acabou, quem saiu e o que cada um fez |
| Banco (Supabase) | Guarda e decide: XP, nível, guizos, conquistas, compras, sorteios, pets, amigos e ranking |
| Navegador | Mostra e pede. Nunca informa resultado, XP, preço ou hora. A exceção é a vitória no treino |

### 12.2 O caminho de uma partida

1. Ao entrar na sala, o navegador manda o login. O servidor confere com a chave pública do projeto, que já está no ar, e anota a conta na
   cadeira. Sem login válido, a pessoa joga como convidada.
2. Durante a partida, o servidor conta os feitos de cada jogador.
3. No fim, a sala guarda um **recibo** por conta e tenta entregá-lo ao banco.
4. O banco aplica, numa operação só e nesta ordem:
   1. confere se o recibo é novo;
   2. se alguém saiu, aplica a punição e a derrota de quem saiu, e para aqui, sem olhar os limites do dia;
   3. calcula XP e guizos, já com o bônus do pet;
   4. corta o que passar dos limites do dia;
   5. soma o que sobrou e atualiza nível, prêmios, conquistas e ranking;
   6. sorteia a carta de ajuda e o Kit.
5. A resposta volta só para o dono. Se demorar, a tela diz "XP a caminho".
6. Se falhar, a sala tenta de novo, com intervalos crescentes. **Uma sala com recibo pendente não pode ser apagada**, e hoje ela some após 30
   minutos parada.

**O recibo guarda o fato, não o prêmio.** XP, ranking e conquistas são contas feitas em cima dele. Se um valor estiver errado, dá para refazer
tudo. **Recalibrar nunca tira** nível, item nem guizo já dado: se a curva ficar mais pesada, a conta recebe o XP que faltar.

### 12.3 O que o banco passa a guardar

| O quê | Conteúdo | Etapa |
|---|---|---|
| **Recibo** | Sala e número da partida, conta, adversário (conta ou "convidado"), origem, vida inicial, resultado, como acabou, golpe final, vida que sobrou, quem saiu, rodadas, duração, versão das regras, aparência, pet e feitos | E1 |
| **Perfil** | XP, maior nível alcançado e apelido único. Depois, o título e a moldura em uso (E5) e o código de amigo (E6) | E2 |
| **Extrato de XP** | Uma linha por recibo ou treino: o dia, o motivo, quanto valeria e quanto entrou. Dele saem os limites do dia | E2 |
| **Números do jogo** | Quanto vale cada coisa, os limites e a curva, com a data em que cada valor passa a valer | E2 |
| **Extrato, mochila e Carta do dia** | Uma tabela só: cada linha é um movimento, com guizos, itens ou os dois, o motivo e a origem (ganho ou comprado). O saldo é sempre a soma dela. A Carta é uma dessas linhas, uma por dia | E3 |
| **Conquistas** | Só o catálogo, entre os números do jogo. O que cada conta fez é contado na hora, sobre os recibos e os extratos, e a medalha ganha é uma linha do extrato de guizos, com a partida ou a carta que a deu | E4 |
| **Loja** | O catálogo e a tabela de valores | E5 |
| **Amigos** | Pedidos, amizades, bloqueios e convites. No perfil, o código e as duas chaves. O bloqueio entre pessoas não é o do painel | E6 |
| **Semana** | Quantos jogaram, se ela abriu e quem subiu ao pódio. Vitórias e derrotas são contadas na hora, sobre o extrato de XP | E7 |
| **Pets** | Ovos, pets, refeições, sorteios do dia, estoque e pedidos de ajuda | E8 |

- **Feitos do recibo, desde o primeiro dia:** quadras, numéricas roubadas, Roubo S+, Armadilhas, Sacrifícios, dano devolvido por Reflect,
  fileiras devastadas, Ataques e Defesas Absolutas, ressurreições, Mausoléu, Slots, compras extras, menor vida e maior desvantagem. O que não
  for contado agora não terá volta.
- Fome e humor são calculados pela hora da última refeição. Nada roda de madrugada.
- Cada pessoa lê só o que é seu. Os amigos leem o perfil. Quem tem conta lê o ranking, só com quem quis aparecer (autor, 01/01/2027). O público lê o
  Livro das Lendas.
- Excluir a conta apaga tudo dela na hora, e das cópias de segurança em até 8 semanas. O recibo do adversário continua, sem apontar para
  ninguém.

### 12.4 Trapaças previstas

| Tentativa | O que impede |
|---|---|
| Inventar partida ou resultado | Só o servidor do jogo grava recibo |
| Mandar o mesmo recibo duas vezes | Sala + partida + conta é chave única. "Sala" é o código com a hora em que ela nasceu: o código se repete |
| Jogar contra si em aba anônima | Convidados somam no máximo 100 de XP por dia e não contam no ranking |
| Jogar contra si com duas contas | O limite de 3 vitórias por dia segura, mas não zera (§14) |
| Inventar vitória no treino | Só o teto de 100 de XP por dia. É o único número que o servidor não confere |
| Sair para negar o XP do outro | A punição de quem sai |
| Comprar com toque duplo | Chave da compra |
| Mudar a hora do aparelho | Vale o relógio do banco |
| Descobrir o pet antes da hora | O navegador só recebe o pet quando o ovo é aberto, e nunca o tempo que falta |
| Guardar o pet para desligar o poder do outro | Vale ter um pet na conta, e não o que está equipado |
| Reabrir o jogo para sortear a fuga de novo | O sorteio do dia fica guardado |
| Usar aparência que não tem | O servidor confere a posse |
| Um robô jogando pela pessoa | **Não é coberto agora** |

### 12.5 Privacidade, por etapa

A `/privacidade` muda no mesmo PR, com a aprovação do autor. O identificador da conta nunca vai a log nem ao adversário.

| Etapa | O que ela passa a dizer |
|---|---|
| E0 | Existe uma cópia de segurança, e o que foi apagado some dela em até 8 semanas |
| E1 | O servidor guarda resultado e feitos das partidas online de quem está na conta |
| E2 | O adversário vê o nível e a patente; o apelido da conta é único |
| E3 e E5 | A conta guarda guizos, itens e compras; o adversário vê a moldura e o título em uso |
| E6 | O apelido pode ser achado na busca, se a pessoa deixar; amigos veem conquistas, vitórias, decks, Coringas, molduras e títulos |
| E7 | Quem quiser aparece no ranking, só para quem tem conta, com apelido, Coringa, nível, vitórias e a peça do pódio. As derrotas, só a própria pessoa vê |
| E8 | O adversário vê o pet |

### 12.6 Capacidade e custo

- **Hoje tudo cabe no plano grátis.** O treino não é conferido pelo servidor justamente por isso **[A]**.
- **Busca:** 80 partidas por dia. O plano pago da Cloudflare, a partir de US$ 5 por mês, deixa subir. Sugestão: ligar quando a busca bater no
  teto em 3 dias do mesmo mês.
- **Banco:** cerca de 70 MB por ano com 160 partidas por dia, dentro dos 500 MB grátis (estimativa).
- **Cópia de segurança:** o plano grátis do Supabase não faz. Como a progressão não pode se perder, uma cópia semanal automática é portão para a
  E3. Ela **não** pode sair por uma Action deste repositório: ele é público, e o arquivo gerado também seria.
- **Se um dia o treino for conferido:** refazer uma partida leva 16 ms só com o motor, 30 ms com o robô médio e 2,7 s com o difícil. Pede o plano
  pago, porque o grátis dá 10 ms por chamada.

### 12.7 Se algo cair

- **Banco fora do ar ou pausado:** joga-se normalmente. O XP chega depois; loja, Carta do dia, amigos e pets mostram que estão sem conexão, e o
  relógio da fome para.
- **Interruptores:** o autor pode desligar XP, Carta do dia, loja, amigos, ranking, pets e poderes, cada um por si, sem deploy.

### 12.8 Caminhos considerados

| Onde guardar | A favor | Contra |
|---|---|---|
| **Supabase, com o servidor do jogo gravando** (escolhido) | A conta já mora lá; excluir a conta apaga tudo; as regras ficam num lugar só | Depende de dois serviços no ar |
| Banco da Cloudflare | Ao lado do servidor do jogo | Conta num lugar e progresso em outro |
| O navegador leva um comprovante assinado | O servidor do jogo não fala com o banco | Quem fecha a aba perde o XP |

| O que gravar | A favor | Contra |
|---|---|---|
| **O fato da partida, com a régua por cima** (escolhido) | Dá para recalibrar e conceder retroativo | Ocupa mais espaço |
| Só o XP final | Mais simples | Errou a régua, não tem volta |

## 13. Lei e proteção de menores

A **Lei 15.211/2025** (ECA Digital) e o **Decreto 12.880/2026** valem para jogos que crianças e adolescentes provavelmente acessem. Parte das
obrigações varia com o porte (art. 39). **Isto não é parecer jurídico:** são os pontos do desenho que a lei toca, e onde cada um se resolve.

| O que a lei pede | O que toca nela | Onde se resolve |
|---|---|---|
| Não oferecer caixa de recompensa paga (arts. 2º, IV, e 20) | O ovo surpresa. A definição fala em pagamento; na leitura deste documento, guizo que só se ganha jogando não é. Um advogado confirma | Antes de vender guizos. O decreto (art. 23) dá duas saídas: barrar menores com verificação de idade, ou uma versão sem a caixa paga. Outra é o ovo pago mostrar o pet |
| Evitar uso compulsivo por padrão (art. 8º; decreto, art. 9º) | O pet que foge ou morre se a pessoa não volta | E8. Os itens contra a fome ajudam; avaliar um modo mais brando para menores |
| Privacidade no nível mais alto por padrão (art. 7º) | Aparecer no ranking; achar pessoas pelo apelido | E6 e E7: as chaves nascem desligadas, e só quem tem conta vê o ranking |
| Cuidados na interação entre usuários (art. 21) | Pedido de amizade de estranho; o convite leva a uma sala que tem chat | E6: a conta nasce fechada a estranhos, com duas chaves para abrir, e há o bloqueio. O convite só vai a amigos |
| Conta de até 16 anos ligada à de um responsável (art. 24) | O login com Google | **Decidido pelo autor em 01/01/2027:** qualquer um pode ter conta, e o ranking não espera por isto. O pedido a um responsável entra na venda de guizos (§4.6) |

## 14. Efeitos para acompanhar

São consequências das decisões, não motivos para reabri-las. A coluna da direita diz quando vale olhar de novo.

| Decisão | Efeito | Rever se |
|---|---|---|
| Ninguém ganha quando alguém sai | Quem está vencendo perde tudo, e o convidado que sai não tem punição | Mais de 1 em cada 10 partidas acabar em saída |
| XP igual em qualquer vida | A sala de 300 acaba em 6 de cada 10 ações da de 500 e paga quase o mesmo | A maioria das salas por link virar de 300 |
| Decks ilustrados só a partir do nível 3, no futuro | Quem chega vê primeiro o deck sem ilustração, e o convidado nunca joga com os outros | Muita gente nova parar antes da 5ª partida |
| Nível no ar sem medir antes | A curva pode precisar mudar com gente já nela | O nível 5 sair em menos de 8 ou mais de 15 vitórias |
| Treino sem conferência | 100 de XP por dia podem ser inventados | Contas só de treino chegarem ao topo do ranking de nível |
| Limite por par de contas | Cada conta combinada rende até 3 vitórias por dia | O pódio repetir os mesmos pares |
| Poder até 62 em 100 | O ranking de vitórias mede também o ovo | Um pet passar do limite da raridade dele com gente de verdade |
| Ovo pago com guizo comprado | Dinheiro passa a comprar poder e bônus de XP | Antes de abrir a venda |
| Ovo a 2.000 e perda definitiva | O primeiro ovo extra sai em 8 semanas para o regular; os seguintes, em 19 | Quem perde o pet parar de jogar |
| Quem foge não volta | O Kit só alcança 1 em cada 10 pets perdidos, porque 9 fogem antes | O Kit parecer inútil |
| Guizos sem uso até os pets | A vitrine de 1.350 se esgota em 2 a 10 semanas, e o saldo se acumula para o ovo | O saldo mediano passar de 4.000 na estreia dos pets |

**Riscos do conjunto**

| Risco | O que o plano faz |
|---|---|
| Pouca gente jogando | Conquistas, Carta do dia, amigos e pets valem com um amigo só; o ranking espera 10 pessoas |
| A arte atrasar tudo | Trilha paralela, piloto antes da série, estreia em levas e prêmios retroativos |
| Perder os dados no plano grátis | Cópia semanal como portão da E3 |
| Alguém perder um pet por erro do jogo | Fome testada com o relógio adiantado antes de ir ao ar; o autor pode devolver um pet à mão |

**Para saber se deu certo,** quatro semanas depois de cada marco: quantas contas voltam na semana seguinte, partidas por conta, quantas chegam aos
níveis 5 e 10, e se a proporção de saídas não subiu.

## 15. Roadmap

### 15.1 O mapa

```
 E0 contas no ar ─► E1 registro oficial ─► E2 XP e níveis ─► E3 guizos e Carta do dia
                                                                      │
      ┌───────────────────────────────────────────────────────────────┘
      ▼
 E4 conquistas ─► E5 loja ─► E6 amigos ─► E7 ranking ─► E8 pets, 1ª leva ─► E9 poderes
                                                              │                  │
                                                              └─► levas 2 e 3    ▼
                                             E11 prêmios altos ◄─ E10 deck Cosmic

 Arte, em paralelo desde a E1:
 piloto de um pet ─► 1ª leva ─► piloto do Cosmic ─► Cosmic ─► levas 2 e 3 ─► deck do 50
```

| Marco | Etapas | O que o jogador passa a ter |
|---|---|---|
| **1. Um nível** | E0, E1, E2 | Nível, patente e XP no fim da partida |
| **2. Um motivo para voltar** | E3, E4, E5 | Guizos, Carta do dia, conquistas e loja |
| **3. Uma turma** | E6, E7 | Amigos e ranking |
| **4. Um companheiro** | E8, E9, levas 2 e 3 | Pets, com bônus e poder |
| **5. Um estilo** | E10, E11 | Deck Cosmic e os prêmios do topo |

**Por que nesta ordem**

- A E1 vem antes de tudo porque o resto é conta feita em cima dos recibos. Cada semana sem ela é progresso que ninguém recupera.
- Os guizos vêm antes das conquistas, que pagam neles. A loja vem antes dos pets, que vivem do que ela vende.
- Amigos e ranking pedem pouca arte e saem enquanto as imagens dos pets são feitas **[A]**. O pedido de ajuda também precisa que os amigos já
  existam.
- Os poderes ficam por último nos pets porque mudam a regra da partida **[A]**.
- O Cosmic só depende da loja. Se a arte dele ficar pronta antes, a E10 passa na frente da E8 ou da E9 **[P]**.
- O nível sobe para o ar assim que ficar pronto, sem semanas de medição **[A]**.

### 15.2 Regras para todas as etapas

- Uma etapa por sessão, com branch e PR próprios. Etapa **G** se divide nas entregas indicadas. Banco e servidor vão ao ar antes da web.
- Tela nova começa por protótipo aprovado pelo autor.
- Telas novas por `import()`: o JavaScript inicial tem teto de 205 KB.
- Nada na mesa, no menu ou no fim da partida espera o banco. O convidado não nota diferença, até a etapa dos decks por nível.
- Cenas novas (subir de nível, chocar, evoluir, fugir) seguem a regra de fotossensibilidade e o movimento reduzido.
- Todo valor mora na tabela do §4.4. Nenhum fica no código.
- Todo sorteio é do banco e fica guardado.
- Segredo só no painel ou por `wrangler secret put`, nunca no repositório.

### 15.3 As etapas

Tamanho: **P** é 1 PR, **M** são 2, **G** são 3 ou mais.

#### E0 — Contas no ar (P)

**Feita em 28/12/2026**, quando a primeira cópia automática saiu sozinha. O autor dispensou a segunda medição do Anexo B em 27/12/2026: ainda não havia
quem medir. A de antes da E5 está no Anexo B.

- **Objetivo:** login funcionando em produção e dados que não se perdem.
- **Entra:** as pendências das contas (teste real, deploy, acesso no Google); cópia semanal automática em lugar privado, guardada por 8 semanas e
  com uma restauração testada; a linha dela na `/privacidade`; uma consulta pronta com os números do jogo.
- **Não entra:** nada de XP.
- **Só o autor:** testar com conta real no PC e no celular; pedir o deploy; publicar o acesso no Google; escolher onde a cópia fica.
- **Pronto quando:** a mesma conta vê o mesmo histórico em dois aparelhos; uma cópia foi restaurada; duração mediana e partidas por dia estão
  anotadas no Anexo B.
- **Ler antes:** `supabase/LEIAME.md`; spec das contas, §7; §12.6.

#### E1 — Registro oficial da partida (M)

**Feita em 25/12/2026.**

- **Objetivo:** o servidor sabe quem joga e grava a verdade de cada partida. Nada aparece na tela.
- **Entra:** conferir o login ao criar, entrar e buscar; contar os feitos; o recibo do §12.3, com golpe final, vida que sobrou e quem saiu; o
  reenvio; a `/privacidade`.
- **Não entra:** XP, nível, tela.
- **Pacotes:** `protocol`, `server`, `web` (só mandar o login) e `supabase`.
- **Só o autor:** guardar a chave do banco no servidor; aprovar a `/privacidade`; pedir o deploy.
- **Riscos:** o login não cabe no corpo de 1 KB dos pedidos, então vai em cabeçalho, nunca no endereço (na busca, que é um WebSocket e não
  aceita cabeçalho, vai na primeira mensagem); sala apagada com recibo pendente; a
  revanche apaga o resultado anterior, então os recibos esperam numa fila própria, com prazo de 7 dias; conta aparecendo em log.
- **Pronto quando:** conta contra conta grava dois recibos; contra convidado, um; a mesma conta dos dois lados, nenhum; reenviar não duplica;
  cada jeito de acabar do §3 aparece certo no recibo; com o banco desligado, a partida corre igual e o recibo chega depois.
- **Ler antes:** `packages/protocol/src/messages.ts` (`OutcomeCause`, os cinco jeitos de acabar); `packages/server/src/core/game.ts`
  (`finishGame`, `walkover`), `core/types.ts`, `core/room-core.ts`, `worker/room.ts` (`#report`); `packages/engine/src/combat.ts` (as três
  origens de dano); §12.

#### E2 — XP, níveis e patentes (G)

**Feita em 26/12/2026**, com as três entregas no ar.

- **Objetivo:** o jogador vê que está crescendo.
- **Entra, em três entregas:**
  1. no banco: a régua do §3, os limites do dia, a punição, o perfil, com o maior nível alcançado, e o apelido único;
  2. na web: a Jornada, o XP no fim da partida, o nível no avatar e na abertura, o aviso a quem saiu e o convite ao convidado;
  3. o XP do treino, com o teto do dia.
- **Planos:** `2026-12-25-progressao-e2-1-xp-no-banco.md`, `2026-12-26-progressao-e2-2-telas.md` e `2026-12-26-progressao-e2-3-treino.md`.
- **Não entra:** prêmio, moeda, ranking, nem a trava dos decks: eles seguem livres (§10).
- **Depende de:** E1.
- **Pacotes:** `supabase`, `protocol`, `server` e `web`.
- **Só o autor:** aprovar o protótipo das telas e as oito molduras de patente.
- **Riscos:** o painel do fim crescer demais no celular; a tela esperar o banco; dois donos para o mesmo apelido.
- **Pronto quando:** os níveis batem com o Anexo A; cada linha do §3 foi provada com um recibo de exemplo; os limites viram à 0h de Brasília; as
  partidas jogadas desde a E1 já contam, mas saída de antes da E2 não pune; duas contas pedindo o mesmo apelido ao mesmo tempo, só uma leva.
- **Ler antes:** `packages/web/src/ui/table/EndPanel.tsx`, `ui/screens/Home.tsx`, `model/opening.ts`, `model/local-room.ts`;
  `packages/server/src/core/nickname-filter.ts`; §3 e §7.

#### E3 — Guizos e Carta do dia (M)

**Feita em 28/12/2026**: no ar e ligada. Plano: `2026-12-26-progressao-e3-guizos-e-carta.md`.

- **Objetivo:** a moeda nasce, com a primeira razão para abrir o jogo no dia.
- **Entra:** guizos por partida e por nível; extrato; mochila; a Carta do dia; o ovo fechado de quem já passou do nível 5; e **um mecanismo único
  de entrega** de prêmios, que nível, conquista, Carta e pódio usam e que nunca paga duas vezes.
- **Não entra:** gastar; guizos por partidas de antes desta etapa; trocar de moldura (a da 4ª volta se usa a partir da E5).
- **Depende de:** E2 e a cópia semanal funcionando.
- **Pacotes:** `supabase` e `web`.
- **Só o autor:** aprovar o protótipo da Carta do dia (aprovado em 27/12/2026).
- **Riscos:** pagar duas vezes; saldo que não bate com o extrato.
- **Pronto quando:** o saldo é igual à soma do extrato em toda conta; duas abas viram uma carta só; quem já tinha nível recebe o atrasado, uma
  vez; cair de nível e subir de novo não paga outra vez.
- **Ler antes:** §4.1, §4.4 e §5.

#### E4 — Conquistas (M)

**Feita em 30/12/2026**: no ar e ligada. Plano: `2026-12-27-progressao-e4-conquistas.md`.

- **Objetivo:** metas de curto e de longo prazo.
- **Entra:** catálogo, progresso, desbloqueio, tela, aviso no fim da partida e a contagem desde a E1. Os títulos vão para a mochila e se usam a
  partir da E5.
- **Não entra:** as de pet, coleção e Cosmic, que chegam com as etapas delas.
- **Depende de:** E3.
- **Pacotes:** `supabase` e `web`.
- **Só o autor:** aprovar nomes, frases, metas e o desenho das medalhas.
- **Riscos:** meta fácil ou difícil demais. Os recibos da E1 decidem.
- **Pronto quando:** cada condição do §6 foi provada com um recibo de exemplo; o retroativo bate; partida que não valeu XP não conta.
- **Ler antes:** §6; a lista de feitos do §12.3.

#### E5 — Loja e coleção (G)

**Fechada em 31/12/2026, no ar e ligada.** Protótipo aprovado em 30/12/2026 (`2026-12-30-loja-direcoes/`). Plano, com o que saiu diferente e a
prova da virada: `2026-12-30-progressao-e5-loja-e-colecao.md`. A posse de deck e Coringa ao montar a cadeira ficou para quando houver um à venda: os de
hoje são livres para todos.

- **Objetivo:** a estrutura da loja, pronta para qualquer item futuro.
- **Entra, em três entregas:**
  1. no banco: catálogo, compra, uso e a contagem da conquista "Colecionador";
  2. coleção: usar e trocar moldura, título, deck e Coringa, com a posse conferida ao montar a cadeira; moldura e título no retrato e na abertura;
  3. a loja, com a primeira vitrine e a conquista "Colecionador" na tela.
- **Não entra:** comida, ovo, dinheiro real, presente entre jogadores; testar no treino, até haver deck ou Coringa à venda.
- **Depende de:** E3.
- **Pacotes:** `supabase`, `protocol`, `server` e `web`.
- **Só o autor:** aprovar os preços, as três molduras, os três títulos e o protótipo (aprovados em 30/12/2026).
- **Riscos:** cobrar sem entregar; trancar por engano uma aparência que era livre.
- **Pronto quando:** toque duplo cobra uma vez; se o preço mudou, a compra é recusada; convidado continua com todas as aparências de hoje; quem
  não tem o item não consegue usá-lo online; o autor muda um preço sem deploy.
- **Ler antes:** `packages/server/src/core/room-core.ts` (`seatLook`), `packages/protocol/src/looks.ts`; §4.

#### E6 — Amigos (G)

**Fechada em 01/01/2027, no ar e ligada.** Protótipo aprovado em 31/12/2026 (`2026-12-31-amigos-direcoes/`). Plano, com o que saiu diferente e as duas
provas com duas contas: `2026-12-31-progressao-e6-amigos.md`.

- **Objetivo:** jogar com quem se conhece, sem combinar por fora do jogo.
- **Entra, em três entregas:**
  1. no banco: código, busca pelo apelido, pedidos, amizades, bloqueios e limites (feita em 31/12/2026);
  2. na web: a lista, os pedidos, o perfil do amigo e o botão no fim da partida (feita em 31/12/2026, no ar e ligada);
  3. o convite para uma partida, com o aviso dentro do jogo (feita em 01/01/2027, no ar).
- **Não entra:** conversa entre amigos, ver quem está jogando, ranking de amigos, pedido de comida (E8).
- **Depende de:** E2 (apelido único e perfil) e E4 (conquistas no perfil).
- **Pacotes:** `supabase` e `web`. O servidor do jogo não muda: o fim da partida sai do recibo que ele já grava.
- **Só o autor:** aprovar o protótipo e a `/privacidade` (aprovados em 31/12/2026), e a segunda conta para a prova (feita em 31/12/2026, em dois navegadores).
- **Riscos:** estranho insistindo com menor; o fim da partida revelar qual é a conta do outro; convite para sala que já fechou.
- **Pronto quando:** pedir, aceitar, recusar, remover e bloquear funcionam com duas contas em dois aparelhos; quem foi bloqueado não acha nem
  convida; o 101º amigo é recusado com explicação; o convite vencido não abre sala; quem joga sem conta não vê nada disso.
- **Ler antes:** `packages/server/src/core/room-core.ts`; `packages/protocol/src/nickname.ts`; §7 e §13.

#### E7 — Ranking (M)

**Em curso.** Protótipo aprovado em 01/01/2027 (`2027-01-01-ranking-direcoes/`). Plano: `2027-01-01-progressao-e7-ranking.md`.

- **Objetivo:** mostrar quem mais vence e quem mais subiu.
- **Entra, em três entregas:**
  1. no banco: o que conta, a semana que se fecha sozinha, o pódio pago uma vez e a moderação;
  2. na web: a tela, a janela do pódio, a peça no Início e no perfil, e os dois botões do painel;
  3. no ar: publicar, ligar e conferir a primeira virada de semana.
- **Não entra:** ranking de amigos, patente por habilidade, a peça na mesa e na abertura.
- **Depende de:** E3 (o prêmio) e E6 (o perfil do amigo).
- **Pacotes:** `supabase` e `web`. O servidor do jogo não muda.
- **Só o autor:** aprovar o protótipo e a `/privacidade` (aprovados em 01/01/2027); moderar apelidos.
- **Riscos:** nome ofensivo em público; o topo tomado por partidas combinadas.
- **Pronto quando:** com 9 pessoas na semana a lista não aparece, e com 10 aparece; cada desempate do §8 foi provado; a semana vira na segunda, 0h; o
  pódio paga uma vez; vitória contra convidado não conta, e sair conta como derrota; quem não quer aparecer não sai em resposta nenhuma.
- **Ler antes:** §8.

#### E8 — Pets, primeira leva (G)

- **Objetivo:** o prêmio do nível 5, vivo.
- **Começa por** uma sessão só de definição (§9.9) e pelo piloto de um pet.
- **Entra, em três entregas:**
  1. ovo, sorteio, as três vagas, a tela do pet, comida, crescimento, as conquistas dele e o ovo do nível 30;
  2. fome, fuga, morte, os cinco itens e o pedido de ajuda aos amigos;
  3. o pet no Início, na abertura e na mesa, com reações, e o bônus de guizos e XP.
- **Não entra:** poderes (E9), as levas 2 e 3, troca entre jogadores.
- **Depende de:** E5 (loja), E6 (pedido de ajuda) e as 24 imagens da leva.
- **Pacotes:** `supabase`, `protocol` (o pet na cadeira), `server` e `web`.
- **Só o autor:** gerar as imagens, fechar a lista e aprovar cada pet.
- **Riscos:** a arte atrasar; a mesa cheia a 360 px; o sorteio lido antes da hora; alguém perder o pet por erro do jogo.
- **Pronto quando:** 10 mil ovos sorteados no teste batem com as chances, e a garantia do 10º funciona; o mesmo dia sorteado duas vezes dá o mesmo
  resultado; com o relógio adiantado, cada linha do §9.5 e do §9.6 acontece como está escrita; o item que sobra é usado ou descartado; quem
  já passou dos níveis 5 e 30 recebeu os ovos; nada cobre carta a 360 px.
- **Ler antes:** §9; `packages/web/src/ui/table/ResultMedal.tsx`, que já troca as expressões do Coringa; `packages/protocol/src/looks.ts`.

#### Levas 2 e 3 (P cada)

- Seis pets por leva: 18 imagens e as linhas no catálogo. Depois da E9, cada pet já entra com o poder medido.
- Podem sair a qualquer momento depois da E8, quando a arte ficar pronta.

#### E9 — Poderes dos pets (G)

- **Objetivo:** cada pet muda um pouco a partida, dentro do limite da raridade.
- **Começa por** uma sessão com o autor: a lista de poderes, cada um com a medição ao lado.
- **Entra, em três entregas:**
  1. no motor: um poder opcional por jogador, a regra dos dois com pet, os poderes iguais que se anulam e o replay com os poderes;
  2. no simulador: a medição de cada poder em cada forma;
  3. na web: o poder dos dois à vista na abertura e na mesa.
- **Não entra:** poder no treino; mexer em ataque, defesa ou dano.
- **Depende de:** E8.
- **Pacotes:** `engine`, `sim`, `protocol`, `server` e `web`.
- **Só o autor:** aprovar a lista final.
- **Riscos:** dois poderes juntos criarem um estado impossível; replay antigo abrir diferente; um poder que o robô não sabe usar parecer fraco na
  medição.
- **Pronto quando:** sem poderes, as partidas de referência não mudam; cada poder, em cada forma, fica no limite da raridade, com margem de até 2
  pontos no robô médio; a última forma é conferida também no difícil, que é bem mais lento, com margem de até 5; partida contra quem não tem
  pet corre sem poder nenhum.
- **Ler antes:** `CLAUDE.md`, "Partidas de referência"; `packages/engine/src/create-game.ts`, `config.ts`, `combat.ts` e `flow.ts`;
  `packages/sim/src/match.ts`; §9.4 e Anexo B.

#### E10 — Deck Cosmic e o bufão dele (G)

- **Objetivo:** o prêmio do nível 15.
- **Entra:** a produção do §11.5, com o deck e o bufão saindo juntos, e a conquista "Conjunto completo".
- **Não entra:** qualquer regra de jogo.
- **Depende de:** E5, para conferir a posse. A arte começa antes.
- **Pacotes:** `protocol` (novos identificadores) e `web` (arte e catálogo).
- **Só o autor:** fechar a lista, aprovar o piloto e cada carta.
- **Riscos:** a arte não chegar ao padrão da Borboleta; o deck se confundir com o Celestial na carta pequena.
- **Pronto quando:** o §11.4 foi conferido nas 14 cartas; lado a lado a 44 px, ninguém troca o Cosmic pelo Celestial; o oponente vê o deck certo;
  quem já passou do nível recebeu.
- **Ler antes:** `2026-11-11-biblia-de-arte.md`, `2026-12-09-arte-cartas-direcao.md`, `packages/web/art/LEIAME.md`; §11.

#### E11 — Prêmios altos (G)

- **Objetivo:** dar destino a quem ficou.
- **Entra, em entregas separadas:** o deck exclusivo do 50 com o bufão dele; o Livro das Lendas; e o que o autor decidir para os níveis 20 e 40.
- **Não entra:** qualquer item à venda.
- **Depende de:** E5 e as decisões do §2.2.
- **Pacotes:** `protocol`, `server`, `supabase` e `web`.
- **Só o autor:** decidir os prêmios e aprovar o protótipo de cada um.
- **Riscos:** o primeiro assíduo chegar ao 50 em 5 meses, antes da arte.
- **Pronto quando:** cada prêmio chegou, uma vez, a quem já tinha o nível; o Livro mostra a ordem certa de chegada.
- **Ler antes:** §10 e §11.

#### Decks por nível (M), sem data

- **Objetivo:** cada deck ilustrado vira uma conquista de quem joga.
- **Começa quando** o autor disser que o ganho de XP e a subida de nível estão bem consolidados. Até lá, nada é trancado.
- **Entra:** a posse por nível (§10), conferida pelo servidor ao montar a cadeira; os decks trancados à vista, com o nível que os abre; o aviso quando
  um abre; e a entrega de todos os de hoje às contas criadas antes da trava.
- **Não entra:** vender esses decks.
- **Depende de:** E2 (o nível) e E5 (a posse conferida). Os Coringas do Bestial e do Celestial já estão prontos (27/12/2026).
- **Pacotes:** `supabase`, `protocol`, `server` e `web`.
- **Só o autor:** dizer a hora e aprovar o protótipo.
- **Riscos:** trancar um deck de quem tinha direito, por erro ou com o banco fora do ar; o convidado que já jogava com outro deck passar ao Cordel sem
  entender por quê.
- **Pronto quando:** cada deck abre no nível dele, com o Coringa; pedir online um deck trancado dá o Cordel; cair de nível não tranca; conta de antes
  da trava continua com tudo; o convidado fica com o Cordel e o Bufão, e a tela diz como abrir os outros.
- **Ler antes:** §10; `packages/protocol/src/looks.ts`; `packages/web/src/looks/catalog.ts`; `packages/server/src/core/room-core.ts` (`seatLook`).

### 15.4 A trilha da arte

| Peça | Quantidade | Etapa |
|---|---|---|
| Molduras das patentes | 8 desenhos simples | E2 |
| Guizo, comidas e verso da Carta do dia | 5 ícones | E3 |
| Medalhas | 3 fundos e 31 figuras novas | E4 |
| Molduras da loja e da Carta do dia | 4 | E3 e E5 |
| Peças do pódio: coroa, chapéu de prata, leque de bronze e Coleira de guizo | 4 | E7 |
| Itens contra a fome | 5 ícones | E8 |
| **Pets** | **24, 18 e 18 imagens**, e um ovo | E8 e levas 2 e 3 |
| **Coringas do Bestial e do Celestial** | **5 cartas** e o retrato de cada um | Prontos em 27/12/2026 |
| **Deck Cosmic e bufão** | **9 cartas**, o verso, **5 cartas** e o retrato | E10 |
| **Deck do nível 50 e bufão** | **9 cartas**, o verso, **5 cartas** e o retrato | E11 |

Os pets são a maior pilha de imagens do roadmap. Por isso o piloto de um pet começa já durante a E1.

### 15.5 Depois

- **Venda de guizos** com dinheiro real, com a lista do §4.6, e **Steam**.
- **Ranking só de amigos** e **ver quem está jogando**.
- **Desafio do dia:** a mesma partida contra o robô para todos, com o resultado refeito pelo servidor. Pede o plano pago da Cloudflare.
- **Patente por habilidade**, quando a busca tiver movimento constante.
- **Mais pets, decks e mesas** na loja.

### 15.6 Como abrir cada sessão

Funciona depois que este documento estiver na `main`. A primeira etapa é a E0; nas outras, troque o número.

```
Implemente a etapa E0 da progressão.
Leia docs/superpowers/specs/2026-12-23-progressao-design.md:
o §2 (decisões), a E0 no §15.3 e o que ela manda ler.
O que está marcado [A] não muda sem eu aprovar.
Escreva o plano da etapa em docs/superpowers/plans/ e me mostre antes de codar.
Não mexa em nada das outras etapas.
```

## Anexo A — Os 50 níveis

| Nível | XP total | Para o próximo | Nível | XP total | Para o próximo | Nível | XP total | Para o próximo |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 100 | 18 | 7.800 | 600 | 35 | 24.500 | 1.300 |
| 2 | 100 | 200 | 19 | 8.400 | 600 | 36 | 25.800 | 1.300 |
| 3 | 300 | 300 | **20** | 9.000 | 900 | 37 | 27.100 | 1.300 |
| 4 | 600 | 400 | 21 | 9.900 | 900 | 38 | 28.400 | 1.300 |
| **5** | 1.000 | 400 | 22 | 10.800 | 900 | 39 | 29.700 | 1.300 |
| 6 | 1.400 | 400 | 23 | 11.700 | 900 | **40** | 31.000 | 1.900 |
| 7 | 1.800 | 400 | 24 | 12.600 | 900 | 41 | 32.900 | 1.900 |
| 8 | 2.200 | 400 | 25 | 13.500 | 900 | 42 | 34.800 | 1.900 |
| 9 | 2.600 | 400 | 26 | 14.400 | 900 | 43 | 36.700 | 1.900 |
| **10** | 3.000 | 600 | 27 | 15.300 | 900 | 44 | 38.600 | 1.900 |
| 11 | 3.600 | 600 | 28 | 16.200 | 900 | 45 | 40.500 | 1.900 |
| 12 | 4.200 | 600 | 29 | 17.100 | 900 | 46 | 42.400 | 1.900 |
| 13 | 4.800 | 600 | **30** | 18.000 | 1.300 | 47 | 44.300 | 1.900 |
| 14 | 5.400 | 600 | 31 | 19.300 | 1.300 | 48 | 46.200 | 1.900 |
| **15** | 6.000 | 600 | 32 | 20.600 | 1.300 | 49 | 48.100 | 1.900 |
| 16 | 6.600 | 600 | 33 | 21.900 | 1.300 | **50** | 50.000 | 2.000 |
| 17 | 7.200 | 600 | 34 | 23.200 | 1.300 | — | — | — |

## Anexo B — Medições e fontes

**Como as partidas acabam** (simulador, robô médio contra médio; 500 de vida com as regras 25, e 300 e 800 com as 24):

| Vida | Fim comum | Ataque Absoluto | Reflect | Juízo Final | Vida que sobra ao vencedor | Ações | XP médio da vitória | Partidas |
|---|---|---|---|---|---|---|---|---|
| 300 | 94,6% | 2,9% | 0,8% | 1,8% | 1,4 centena | 74 | 105 | 3.356 |
| **500** | 88,0% | 4,7% | 0,7% | 6,5% | 2,7 centenas | 126 | 116 | 1.440 |
| 800 | 78,0% | 7,7% | 0,3% | 13,9% | 4,6 centenas | 199 | 132 | 1.215 |

**Quanto cada poder muda** (500 de vida, regras 24 e 25 somadas; vitórias a cada 100 contra um igual, e a margem em pontos):

| Poder | Vence | Margem |
|---|---|---|
| Começar com a iniciativa | 50 | 3 |
| 50 de vida a mais | 53 | 2 |
| Uma carta a mais no começo | 53 | 2 |
| 100 de vida a mais | 54 | 2 |
| Voltar com 1 de vida | 55 | 1 |
| Voltar com 50 de vida | 58 | 1 |
| 200 de vida a mais | 59 | 2 |
| Voltar com 100 de vida | 61 | 2 |
| 300 de vida a mais | 63 | 3 |
| Uma carta a mais em todo Equipar | 75 | 3 |
| Iniciativa em toda rodada, robô médio | 18 | 1 |
| Iniciativa em toda rodada, robô difícil | 52 | 21 |

Quem vence mais por saber jogar não aparece aqui: são robôs iguais dos dois lados.

**Partidas de verdade** (produção, últimos 7 dias; o online vem do log do servidor, e o treino, das partidas guardadas nas contas):

| Medido em | Online | Por dia | Foram até o fim | Duração mediana das que foram até o fim | Treinos até o fim |
|---|---|---|---|---|---|
| 24/12/2026 | 6 | 0,9 | 0 | sem amostra | 1, de 16 min |
| 30/12/2026 | 9 | 1,3 | 6 | 2 min | 4, de 8 min |

- As 6 online acabaram antes: 5 desistências, com mediana de 28 segundos, e 1 abandono. Ainda não dizem quanto dura uma partida.
- As de 30/12 são quase todas testes de 4 contas, e vieram só das partidas guardadas nas contas. **Não calibram preço nenhum:** os da vitrine saíram de uma
  simulação com os três ritmos do §4.3.
- O treino conta menos do que se joga: só o de quem entrou com o Google, e só as 10 últimas partidas de cada um.
- Para medir de novo: `supabase/consultas/numeros-do-jogo.sql`, que explica as duas fontes. As medições de 31/12/2026 e
  de antes da E3 foram dispensadas pelo autor em 27/12/2026, por ainda não haver quem jogue. **[P]** A próxima vem dois meses
  depois de a loja abrir, para rever os preços.

**Fontes**

- **Estimativas das conquistas:** `packages/sim/reports/calibracao.md`, robô contra robô, somando os dois jogadores. Aqui estão divididas
  por dois.
- **Teto da busca:** spec da busca casual, §5.
- **Lei:** [Lei 15.211/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm) e
  [Decreto 12.880/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/D12880.htm), no Planalto.
- **Cloudflare:** [limites dos Workers](https://developers.cloudflare.com/workers/platform/limits/).
- **Supabase:** [preços](https://supabase.com/pricing), [pausa](https://supabase.com/docs/guides/platform/free-project-pausing) e
  [chaves do login](https://supabase.com/docs/guides/auth/signing-keys).
