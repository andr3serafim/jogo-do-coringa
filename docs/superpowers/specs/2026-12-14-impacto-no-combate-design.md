# Impacto no combate — design

Data: 2026-12-14. Tamanho: projeto (só web). Entra na missão "o jogador novo entende a mesa" logo depois do PR 1 (autor, 2026-12-14).
Depende do PR 1 (ritmo de leitura, `feat/ritmo-leitura`): a batida do golpe ao vivo já tem o tempo de leitura dele (`PACE_MS.DamageDealt`).

## A missão

O primeiro jogador novo desistiu sem entender o que acontecia na mesa. A fila de PRs passa a ser (autor, 2026-12-14):

1. Ritmo de leitura + o cemitério que vira monte (PR 1, aberto).
2. **Impacto no combate** (esta spec).
3. Defender ×2.
4. O voo da sua numérica no rascunho do Equipar.
5. A consulta da mão.

## Intenção

Nas palavras do autor: hoje "não há um feedback visual claro que permita distinguir quando um ataque causa dano ou é defendido, tanto para
o jogador quanto para o oponente". O objetivo é tornar o combate "mais visceral, satisfatório e visualmente intuitivo": quem joga sente o
impacto de cada ataque e a efetividade de cada defesa sem depender de números ou texto. Os quatro momentos e o visual de cada um foram
escolhidos pelo autor em três rodadas de protótipo (`.superpowers/brainstorm/…/impacto-combate-v3.html`, só local).

## O que acontece hoje

- **O golpe com dano** (`DamageDealt`, `StealDamage`, `ReflectTriggered` com dano > 0; `model/effects.ts`): a batida traz `impact`
  (quem apanhou e o peso, `impactForce`: leve < 40, médio < 100, forte), o número no retrato (`DamageNumber`), os respingos de tinta no retrato
  de quem apanhou (`InkSplat`) e a vida descendo contada (`useCountedLife`). A **mesa inteira** treme (`data-tremor` no palco, `SHAKE_PX` /
  `SHAKE_MS`, `ui/anim/Stage.tsx`), seja quem for que apanhou.
- **As fileiras** do golpe acendem: a de Ataque "investe", a de Defesa "apara" (`data-golpe`, `ui/table/Row.tsx`); com movimento reduzido,
  só um realce.
- **O golpe sem dano** (`DamageDealt` com `damage === 0`): `impact` e `damage` são `null`. Fora o investe e o apara, nada acontece. É por isso
  que uma defesa bem-sucedida parece "nada aconteceu".
- **A luz da tela** passa pela trava de flash (`model/flash.ts`, `FlashLock`, uma por palco em `useBeatPlayer`): a inversão das cenas, a
  cortina e a faixa. No máximo 3 trocas claro ↔ escuro por segundo, somando tudo; com movimento reduzido, nenhuma.
- **As cenas com golpe** (Ataque Absoluto, gatilho do Reflect, golpe final, Juízo Final) têm cinema próprio e o tremor forte no acerto.

## Objetivos

- Os quatro momentos se distinguem à primeira vista, do ponto de vista de quem olha a mesa:
  1. **Você leva dano:** bordas vermelhas na tela.
  2. **Você causa dano:** um corte de espada no campo do oponente, o tremor do campo dele e o pedaço perdido da vida dele à vista.
  3. **Você defende:** um escudo-fantasma no seu campo e um brilho azul espectral nas bordas.
  4. **Seu ataque é defendido:** o mesmo escudo-fantasma no campo dele.
- Bloqueio nunca parece acerto, e acerto nunca parece bloqueio.

## Fora do escopo

- As cenas com golpe (acima): seguem como hoje.
- Som: nenhuma pista nova (o golpe sem dano segue sem a pista do impacto).
- Regra, motor e protocolo: nada muda (`RULES_VERSION` igual, nenhum evento novo, nenhum tempo novo na folga).
- Os itens 3, 4 e 5 da missão.

## Anti-objetivos

- Pisca-pisca: nenhuma luz repete, e a trava de flash não é afrouxada.
- Ficar lento: nenhum efeito estica a batida; todos cabem no tempo que o golpe já tem.
- Texto novo na mesa (a regra da mesa: texto à vista só para erro ou algo automático).
- Regressão nas cenas, no replay, no movimento reduzido, no orçamento de JS inicial ou no fps do golpe.

## Abordagens

- **A — Pelo modelo da mesa (escolhida pelo autor).** O modelo dos efeitos passa a dizer qual dos quatro momentos a batida é, do ponto de
  vista de quem olha; cada efeito vira uma peça da camada de efeitos, com os instantes em `model/` e as luzes pedindo licença à `FlashLock`.
  Herda o pulo, o replay, o movimento reduzido e a fotossensibilidade, com teste.
- B — Só CSS, reagindo a marcas na mesa. Os tempos iriam para o CSS (proibido no pacote) e as luzes ficariam fora da trava. Descartada.
- C — Como cenas. Toda troca de golpe viraria cena com cortina: pesado e entediante. Descartada.

## O desenho

### 0. Quem é "você" e quais golpes contam

- **"Você" é quem olha a mesa:** `view.me`. Online, o seu assento; no treino e no tutorial, você; no replay, a perspectiva escolhida.
- **Os golpes que contam** são as batidas comuns (fora de cena) de `DamageDealt`, `StealDamage` e `ReflectTriggered`.
- **Defesa é só quando o dano zera** (autor): `DamageDealt` com `damage === 0`. Defesa que só reduz o dano conta como dano. O Roubo e o Reflect
  com dano zero seguem como hoje (nada).
- O modelo dá a cada batida um destes, ou nenhum:
  - `hurt` (dano em você);
  - `hit` (dano no oponente);
  - `guarded` (`DamageDealt` zerado e o defensor é você);
  - `blocked` (`DamageDealt` zerado e o atacante é você).

  Junto vão o peso (`ImpactForce`, quando há dano) e se o golpe é o ataque das fileiras (`DamageDealt`).
- **Puro:** o modelo lê só o evento e a `view`; nenhuma regra de jogo na interface.

### 1. Você leva dano — a vinheta vermelha

- **A vinheta.** Uma camada sobre a mesa inteira, abaixo da faixa e das cenas, com degradê radial: transparente no centro e vermelho nas
  bordas (a versão "A — vinheta vermelha" do protótipo). A opacidade sobe rápido até o pico e desce até sumir, uma vez só.
- **O pico vem do peso:** leve 0,45; médio 0,75; forte 1.
- **A mesa deixa de tremer quando é você quem apanha.** O tremor passa a ser a marca do seu acerto (abaixo).
- **Ficam como hoje:** o número de dano no seu retrato, os respingos de tinta e a vida descendo.
- **Luz:** a vinheta pede licença à `FlashLock` como um par (sobe, desce). Recusada, não toca, e o resto do golpe segue.

### 2. Você causa dano — o corte, o tremor e o rastro

- **O tremor fica só no campo do oponente.** Ele deixa de ser da mesa inteira, com os mesmos `SHAKE_PX` e `SHAKE_MS` por peso.
- **O rastro na barra de vida dele.** A vida desce como hoje e o trecho perdido fica claro (papel) atrás dela por um instante, depois encolhe
  até a vida nova. É o "rastro" dos jogos de luta, e vale só na barra do oponente (autor: "a barra de HP do oponente").
- **O corte de espada, só no `DamageDealt`** (o ataque das fileiras), recortado ao campo do oponente:
  - **o fio:** uma linha clara em forma de lâmina, fina nas pontas, corre na diagonal a ~21° ("um pouco menos deitado", autor);
  - **o rasgo:** uma fenda escura, aberta no meio e fina nas pontas, com a borda acesa, abre ao longo do corte e fecha;
  - **a piscada:** o campo dele clareia uma vez, até 38% de claro, e volta.
- No Roubo e no Reflect com dano nele ficam o tremor do campo dele e o rastro, sem o corte. Nenhum dos dois é golpe de espada.
- **Luz:** a piscada pede licença à `FlashLock` como um par. Recusada, não pisca, e o fio e o rasgo seguem: são locais, escuros e não
  clareiam a tela.
- **Ficam como hoje:** o número de dano no retrato dele e os respingos.

### 3. Você defende — o escudo-fantasma

- **O escudo-fantasma.** Um desenho original de escudo, com miolo escuro de fumaça e contorno azul espectral, centrado no seu campo e
  translúcido (pico ~0,55: "mais transparente", autor). Ele surge, sobe alguns pixels e se desfaz, sem pulsar (autor).
- **O brilho azul.** Um brilho azul espectral leve nas bordas da tela, uma vez. Pede licença à `FlashLock`; recusado, fica só o fantasma.
- **As fileiras.** A fileira de Ataque dele "bate e volta" (ricochete) no lugar do "investe", e a sua Defesa "apara" como hoje.
- **O "0" riscado** no seu retrato, em azul espectral com contorno de tinta: uma variante do `DamageNumber` para o golpe bloqueado.

### 4. Seu ataque é defendido

- **O mesmo escudo-fantasma** do momento 3, centrado no campo dele, **sem** o brilho nas bordas (autor). O azul nas bordas é só para quando
  você defende.
- **A sua fileira de Ataque** ricocheteia; a Defesa dele apara.
- **O "0" riscado** no retrato dele.
- A mesa não treme e não há corte.

### 5. Os tempos

Moram num módulo do modelo (por exemplo `model/impact-motion.ts`), nunca no CSS. São os valores do protótipo aprovado, em ms a partir do começo
da batida do golpe:

| Peça | Começa | Dura | Forma |
|---|---|---|---|
| Vinheta vermelha | 0 | 620 | sobe até o pico em ~12%, desce até 0 |
| Fio do corte | 0 | 170 | corre da esquerda à direita (escala em x), some nos últimos 30% |
| Rasgo | 90 | 420 | abre (escala em y) até ~20%, fecha até o fim |
| Piscada | 70 | 110 | até 38% em ~30%, volta a 0 |
| Tremor do campo dele | 140 | `SHAKE_MS` do peso | os quadros de hoje |
| Vida dele desce | como hoje | como hoje | `useCountedLife` |
| Rastro | quando a vida assenta | segura ~400, encolhe ~520 | escala em x até a vida nova |
| Escudo-fantasma | 120 | 1000 | 0 → pico em 30%, segura, sobe ~8 px e some |
| Brilho azul (só no 3) | 0 | 760 | sobe até ~0,7 em ~18%, desce até 0 |
| Ricochete da fileira | como o investe | 620 | sobe, bate, volta e assenta |
| "0" riscado | 200 | 900 | como o número de dano |

- **Ao vivo, tudo cabe na batida do golpe** (600 ms de base mais `PACE_MS.DamageDealt` 1100 do PR 1). O tempo da batida não muda e a folga do
  protocolo não muda.
- **Fora do ao vivo** (o replay, que não tem o ritmo de leitura) a batida pode ser mais curta que a peça. Nesse caso a peça encolhe para caber na batida,
  como os respingos já fazem com `beatMs`. Nunca estica a batida.

### 6. Movimento reduzido, pulo, replay e reconexão

- **Movimento reduzido:** não tocam a vinheta, o corte, o rasgo, a piscada, o tremor, o rastro, o fantasma, o brilho nem o ricochete. Ficam o
  número (−N, ou o "0" riscado), a vida descendo e o realce das fileiras, como hoje.
- **Pulo, ou `state` novo no meio:** as camadas saem na hora, como os voos.
- **Replay:** os mesmos efeitos, do ponto de vista da perspectiva escolhida.
- **`catchUp` e `resync`:** sem as camadas novas (vinheta, corte, rasgo, piscada, rastro, fantasma, brilho). O tremor, onde houver, já é só do
  campo de quem apanhou.

### 7. Fotossensibilidade

- **Contam na `FlashLock`, cada uma como um par liga/desliga:** a vinheta, a piscada e o brilho azul. Recusada, a luz não toca e o resto segue.
  Elas não esperam: a trava já é disputada pelas faixas do ritmo.
- **Não contam:**
  - o escudo-fantasma, escuro, local e com subida de 300 ms;
  - o fio e o rasgo, locais.
- **Um golpe acende no máximo uma luz.**
- **Os testes de fotossensibilidade existentes seguem iguais,** sem afrouxar nada.
- **A vinheta é saturada:** o vermelho saturado tem limite próprio (WCAG 2.3.1, "red flash"). É uma vez só por golpe, longe de 3 por segundo,
  e passa pela mesma trava.

## O que fica com o construtor

- Onde exatamente mora cada camada (o `FxLayer`, o campo, o placar) e como medir o campo do oponente.
- **O formato do pedido à `FlashLock`** para uma luz curta sem a espera da inversão: um método novo, ou dois `toggle`. Vale a semântica acima:
  recusada, não toca.
- O desenho do escudo-fantasma (original, no espírito do protótipo) e da variante "0 riscado" do `DamageNumber`.
- Os nomes das marcas no DOM, para testes e e2e.

## Riscos

- **A trava de flash pode recusar muito.** Com as faixas do ritmo, a vinheta, a piscada ou o brilho podem ficar de fora com frequência. Medir
  no navegador. Se acontecer demais, levar ao autor; nunca afrouxar a regra.
- **fps no celular.** A vinheta e o brilho cobrem a tela inteira. Só opacidade e transform, camada própria, e medir o golpe com
  `e2e/medir-cena.ts`.
- **O tremor que deixa de ser da mesa** quebra testes que leem `data-tremor` no palco: revisá-los um por um, sem apagar o que provavam.
- **O ricochete no lugar do investe** no golpe zerado muda o `data-golpe` da fileira de Ataque nesse caso.

## Como conferir

- **Testes de modelo:** cada evento × cada lado (quem olha é o atacante ou o defensor) dá o momento certo. O zerado só no `DamageDealt`; o
  Roubo e o Reflect nunca dão `guarded` nem `blocked`. Cena não dá momento.
- **Testes de interface:**
  - cada momento põe as suas marcas e nenhuma das outras;
  - movimento reduzido: só número, vida e realce;
  - o pulo tira tudo;
  - a luz recusada pela trava não toca, e o resto toca.
- **Fotossensibilidade:** os testes de hoje verdes; um teste novo com faixa + golpe + golpe seguidos que nunca passa de 3 trocas por segundo.
- **Navegador, com o autor:** treino e online, 360 px, tablet e PC, cada momento visto; movimento reduzido; fps do golpe medido.
- `pnpm check` e `pnpm e2e` verdes.

## Decisões minhas, para o autor conferir

1. A mesa deixa de tremer quando você apanha. O tremor passa a ser só do campo de quem apanhou: o oponente, no seu acerto.
2. O corte de espada vale só no ataque das fileiras (`DamageDealt`). No Roubo e no Reflect com dano nele, ficam o tremor e o rastro, sem o
   corte.
3. A vinheta vale para todo dano em você, inclusive o do Roubo e o do Reflect.
4. O rastro fica só na barra do oponente.
5. As cenas com golpe seguem como hoje, sem os efeitos novos.
6. No momento 3, a fileira de Ataque dele ricocheteia no lugar de investir; no 4, a sua.
7. No `catchUp` e no `resync`, sem as camadas novas.
