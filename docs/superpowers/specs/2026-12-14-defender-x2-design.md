# Defender ×2: a Defesa dobrada se lê na mesa

Spec curta (2026-12-14). PR 2 da missão "a primeira jogadora se perdeu" (a fila está em `2026-12-14-ritmo-de-leitura-design.md`).
Quadro das direções: https://claude.ai/artifact/JX1WKXadYYzEduMtMoaQDQ. O autor escolheu a **A, pino de ouro**.

## Por quê

O autor, no playtest: "quando o player escolher defender, deve haver algo na tela indicando pro player não ficar perdido ao ver a defesa
do oponente duplicando do nada. tipo um 'Defender x2'".

Hoje a escolha sai numa faixa ("Bot escolheu defender") e o total da Defesa de quem defende pula para o dobro, sem nada que ligue um ao
outro. Depois da faixa, nada na mesa diz que a Defesa está dobrada: só o leitor de tela ouve "Bot, defendendo". No fim da rodada a Defesa
volta à metade, também sem explicação.

## Metas e não metas

- **Meta:** quem olha a mesa sabe, durante toda a rodada de Ataque, que a Defesa de quem defende está dobrada e por quê; e vê a causa
  quando ela dobra e quando ela volta.
- **Não meta:** mudar a regra (regras 16), o bot ou o protocolo. Só web.
- **Anti-meta:** texto novo à vista na mesa além da faixa que já existe; clarão; qualquer coisa que pisque.

## Abordagens

1. **Pino de ouro no selo da Defesa (escolhida pelo autor, quadro A).** Uma moeda de ouro "×2", inclinada, presa no canto de cima à
   direita do selo azul, por cima da borda. Lê de longe e cabe no celular sem cobrir o número.
2. **Etiqueta na palavra (quadro B).** "Defesa ×2" dentro do selo. Discreta demais no celular (8 px).
3. **Carimbo de papel (quadro C).** O mais marcante, mas no celular passa da coluna e encosta nas cartas.

## O desenho

1. **O pino.** No selo do total da Defesa de quem defende, para os dois lados (você e o oponente), enquanto a marca de Defender vale.
   Moeda de ouro (`--color-ouro`), borda e sombra dura de tinta, "×2" em tinta na fonte de madeira, inclinada 12°.
   - **PC:** 30 px, por fora do canto de cima à direita (13 px acima, 14 px à direita), como no quadro.
   - **Celular:** 19 px, encaixada no canto de cima à direita do próprio selo, ao lado da palavra (6 px acima, 5 px à direita). Conferido
     na mesa real a 360 px: por fora do canto, no seu campo ela encostava no selo do Ataque logo acima e chegava à borda da tela; no canto
     de baixo cobria o número. `aria-hidden`; o leitor de tela ouve, junto do total, "dobrada: escolheu Defender" (`sr-only`).
2. **No selo de ouro de quem lidera** o pino vira uma pedra de diamante lapidada (autor, quadro D2): redonda, azul-gelo, com as facetas em
   volta de uma mesa octogonal clara no centro, a mesma borda e sombra dura de tinta e o "×2" em tinta. O brilho que já passa no selo de
   ouro atravessa a pedra no mesmo compasso (só `translate`, o mesmo ciclo de 3,2 s do `brilho-lider`). Com movimento reduzido, parada.
3. **A faixa da escolha** (autor) passa a dizer "Bot escolheu Defender: Defesa ×2" / "Você escolheu Defender: Defesa ×2". O histórico segue com a
   frase do simulador.
4. **Quando o pino entra:** na batida da escolha (`OrderChosen` com `defend`), com escala de 1,8 a 1 e opacidade, 280 ms. Quando ele
   assenta, o total troca direto para o dobro, sem contar (autor): a causa vem antes do efeito, sem uma fase de contagem nova na linha do
   tempo.
5. **Quando o pino sai:** o motor tira a marca no mesmo passo do último ataque da rodada (no `InitiativeDecided`). A mesa segue a linha do
   tempo, não o estado novo: até a batida do `InitiativeDecided`, o pino fica e o total mostrado é o da Defesa dobrada (o golpe da rodada
   foi contra ela). Nessa batida o pino sai (escala a 0,6 e opacidade, 260 ms) e o total volta à metade no mesmo instante.
6. **O total mostrado** continua vindo do motor (`defensePower`): a web só diz qual marca de Defender vale no instante da linha do tempo.
   A liderança compara o total mostrado, como hoje.
7. **Movimento reduzido:** o pino aparece e some sem animar, nos mesmos instantes. **Reconexão (`catchUp`) e pulo:** o pino segue o estado.
8. **Instantes** (entrada e saída do pino) em `model/`, nunca no CSS. Animação só de `transform` e `opacity`.

## O que fica com o construtor

- Onde mora a regra "a marca de Defender que vale neste instante da linha do tempo" (sugestão: uma função pura em `model/`, lida pelo
  contexto da animação, com `run.before`, as batidas e o índice atual).
- O nome da marca no DOM, para testes.

## Riscos

- **Fotossensibilidade:** o pino é local, ouro sobre azul, e não muda o claro e o escuro da tela; não conta na `FlashLock`.
- **Fim de jogo no golpe da rodada:** sem `InitiativeDecided`, o pino fica na tela final. Aceito: a Defesa estava dobrada nesse golpe.
- **Testes que leem o total da Defesa** no passo do último ataque de uma rodada com Defender passam a ver o total dobrado até o
  `InitiativeDecided`. Revisá-los um por um.
