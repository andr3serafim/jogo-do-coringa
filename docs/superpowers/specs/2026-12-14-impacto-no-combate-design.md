# Impacto no combate — design

Data: 2026-12-14. Tamanho: projeto (só web). Entra na missão "o jogador novo entende a mesa" logo depois do PR 1 (autor, 2026-12-14).
Depende do PR 1 (ritmo de leitura, `feat/ritmo-leitura`): lá, a batida ao vivo do golpe passa a durar `PACE_MS.DamageDealt` (1100 ms).

## A missão

O primeiro jogador novo desistiu sem entender o que acontecia na mesa. A fila de PRs passa a ser (autor, 2026-12-14):

1. Ritmo de leitura + o cemitério que vira monte (PR 1, aberto).
2. **Impacto no combate** (esta spec).
3. Defender ×2.
4. O voo da sua numérica no rascunho do Equipar.
5. A consulta da mão.

## Intenção

Nas palavras do autor: hoje "não há um feedback visual claro que permita distinguir quando um ataque causa dano ou é defendido, tanto para
o jogador quanto para o oponente". O objetivo é tornar o combate "mais visceral, satisfatório e visualmente intuitivo". Quem joga deve sentir o
impacto de cada ataque e a efetividade de cada defesa sem depender de números ou texto.

O autor escolheu os quatro momentos e o visual de cada um em três rodadas de protótipo (`.superpowers/brainstorm/…/impacto-combate-v3.html`,
só local).

## O que acontece hoje

- **O golpe com dano:**
  - **Eventos:** `DamageDealt` e `StealDamage` com dano > 0, em batidas comuns (`model/effects.ts`).
  - **O que a batida traz:**
    - `impact`, com quem apanhou e o peso (`impactForce`: leve < 40, médio < 100, forte ≥ 100);
    - o número no retrato (`DamageNumber`);
    - os respingos de tinta no retrato de quem apanhou (`InkSplat`);
    - a vida descendo contada (`useCountedLife`).
  - **O tremor:** a **mesa inteira** treme (o placar e os campos, `ui/anim/Stage.tsx`, `SHAKE_PX` / `SHAKE_MS`), seja quem for que apanhou.
  - **Ao vivo**, a batida do `DamageDealt` dura 1100 ms (o ritmo do PR 1 substitui a base de 600 ms). A do `StealDamage` não tem ritmo: tem
    600 ms e encolhe no teto de decisão de 1 s.
- **O rastro já existe nas duas barras de vida.**
  - Onde: `data-rastro`, `ui/table/FightHud.tsx` (`useHpTrail`).
  - Como: um trecho vermelho fica atrás da vida por `TRAIL_HOLD_MS` (450 ms, contados do começo da queda) e escorre até a vida nova numa
    transição de 600 ms (`styles.css`).
  - Ele vive na barra, não na batida, e não existe com movimento reduzido.
- **As fileiras do golpe acendem:**
  - a de Ataque "investe" e a de Defesa "apara" (`data-golpe`, `ui/table/Row.tsx`);
  - com movimento reduzido, só um realce;
  - a de Ataque já investe também na declaração (`AttackDeclared`).
- **O golpe sem dano** (`DamageDealt` com `damage === 0`):
  - `impact` e `damage` são `null`;
  - fora o investe e o apara, nada acontece;
  - por isso uma defesa bem-sucedida parece "nada aconteceu".
- **A luz da tela** passa pela trava de flash: `model/flash.ts`, `FlashLock`, uma por palco em `useBeatPlayer`.
  - Usam a trava: a inversão das cenas, a cortina e a faixa.
  - Limite: no máximo 3 trocas claro ↔ escuro por segundo, somando tudo; com movimento reduzido, nenhuma.
  - A faixa recusada **espera** (`nextAllowed`) até caber.
- **Os golpes em cena** têm cinema próprio e o tremor forte da mesa no acerto: o Ataque Absoluto, o gatilho do Reflect (`ReflectTriggered`,
  que é sempre cena ao vivo) e o golpe final.
- **O replay** chega como passo comum e toca com o ritmo do PR 1, do ponto de vista da perspectiva escolhida.

## Objetivos

- Os quatro momentos se distinguem à primeira vista, do ponto de vista de quem olha a mesa:
  1. **Você leva dano:** bordas vermelhas na tela.
  2. **Você causa dano:** um corte de espada no campo do oponente, o tremor do campo dele e o pedaço perdido da vida dele à vista.
  3. **Você defende:** um escudo-fantasma no seu campo e um brilho azul espectral nas bordas.
  4. **Seu ataque é defendido:** o mesmo escudo-fantasma no campo dele.
- Bloqueio nunca parece acerto, e acerto nunca parece bloqueio.

## Fora do escopo

- **Os golpes em cena** (acima) seguem como hoje, com o tremor da mesa inteira.
- **Som:** nenhuma pista nova. O golpe sem dano segue sem a pista do impacto.
- **Regra, motor e protocolo:** nada muda. `RULES_VERSION` fica igual, não há evento novo nem tempo novo na folga.
- **A sua barra de vida:** segue como hoje, com o rastro vermelho.
- **Os itens 3, 4 e 5 da missão.**

## Anti-objetivos

- **Pisca-pisca:** nenhuma luz repete, e a trava de flash não é afrouxada.
- **Ficar lento:** nenhum efeito estica a batida, e todos cabem no tempo que o golpe já tem.
- **Texto novo na mesa:** a regra da mesa vale (texto à vista só para erro ou algo automático).
- **A faixa atrasada por um efeito novo:** "Sua vez" e "Rodada N" são o que o PR 1 acabou de garantir.
- **Regressão** nas cenas, no replay, no movimento reduzido, no orçamento de JS inicial ou no fps do golpe.

## Abordagens

- **A — Pelo modelo da mesa (escolhida pelo autor).**
  - O modelo dos efeitos passa a dizer qual dos quatro momentos é a batida, do ponto de vista de quem olha.
  - Cada efeito vira uma peça da camada de efeitos. Os instantes ficam em `model/`, e as luzes pedem licença à `FlashLock`.
  - Herda o pulo, o replay, o movimento reduzido e a fotossensibilidade, com teste.
- **B — Só CSS, reagindo a marcas na mesa.** Descartada: os tempos iriam para o CSS, o que é proibido no pacote, e as luzes ficariam fora da
  trava.
- **C — Como cenas.** Descartada: toda troca de golpe viraria cena com cortina, o que é pesado e entediante.

## O desenho

### 0. Quem é "você" e quais golpes contam

- **"Você" é quem olha a mesa:** `view.me`.
  - Online: o seu assento.
  - No treino e no tutorial: você.
  - No replay: a perspectiva escolhida.
- **Os golpes que contam** são as batidas comuns de `DamageDealt` e de `StealDamage`. O `ReflectTriggered` é cena ao vivo e fica de fora.
- **Defesa é só quando o dano zera** (autor): `DamageDealt` com `damage === 0`.
  - Defesa que só reduz o dano conta como dano.
  - O Roubo com dano zero segue como hoje: nada.
- **O modelo dá a cada batida um destes, ou nenhum:**
  - `hurt`: dano em você;
  - `hit`: dano no oponente;
  - `guarded`: `DamageDealt` zerado, e o defensor é você;
  - `blocked`: `DamageDealt` zerado, e o atacante é você.

  Junto vão o peso (`ImpactForce`, quando há dano) e se o golpe é o ataque das fileiras (`DamageDealt`).
- **O modelo é puro:** lê só o evento e a `view`, sem nenhuma regra de jogo na interface.

### 1. Você leva dano — a vinheta vermelha

- **A vinheta.** É uma camada sobre a mesa inteira, abaixo da faixa e das cenas: degradê radial, transparente no centro e vermelho nas bordas (a
  versão "A — vinheta vermelha" do protótipo). A opacidade sobe rápido até o pico e desce até sumir, uma vez só.
- **O pico vem do peso:** leve 0,45; médio 0,75; forte 1.
- **Quando a vinheta toca, nada treme:** nem os campos, nem o placar. O tremor passa a ser a marca do seu acerto (abaixo).
- **Quando a vinheta não pode tocar, o seu campo treme no lugar dela** (autor, 2026-12-14):
  - **por quê:** sem isso, apanhar ficaria mais fraco que hoje, quando a mesa inteira treme;
  - **quando acontece:**
    - a trava recusou a vinheta (§7);
    - a vinheta não cabe na batida (§5): no Roubo, isso acontece sempre;
  - **como treme:** os mesmos `SHAKE_PX` e `SHAKE_MS` do peso, só no seu campo; o placar e o campo dele ficam parados;
  - tremor é deslocamento, não luz, e fica fora da trava.
- **Ficam como hoje:** o número de dano no seu retrato, os respingos de tinta e a vida descendo com o rastro vermelho.
- **Luz:** a vinheta pede licença à `FlashLock` (§7). Se for recusada, não toca, o seu campo treme, e o resto do golpe segue.

### 2. Você causa dano — o corte, o tremor e o rastro

- **O tremor fica só no campo do oponente,** com os mesmos `SHAKE_PX` e `SHAKE_MS` por peso. O placar e o seu campo ficam parados.
- **O rastro na barra de vida dele** fica claro (papel), não vermelho, como no protótipo aprovado:
  - o "dano mais expressivo na barra de HP do oponente" (autor);
  - o tempo e a mecânica são os de hoje (`useHpTrail`, `TRAIL_HOLD_MS`, a transição de 600 ms);
  - só muda a cor, e só na barra do oponente: a cor basta (autor, 2026-12-14).
- **O corte de espada vale só no `DamageDealt`** (o ataque das fileiras) e fica recortado ao campo do oponente:
  - **o fio:** uma linha clara em forma de lâmina, fina nas pontas, que corre na diagonal a ~21° ("um pouco menos deitado", autor);
  - **o rasgo:** uma fenda escura, aberta no meio e fina nas pontas, com a borda acesa, que abre ao longo do corte e fecha;
  - **a piscada:** o campo dele clareia uma vez, até 38% de claro, e volta.
- **No Roubo com dano nele** ficam o tremor do campo dele e o rastro, sem o corte. O Roubo não é golpe de espada.
- **Luz:** a piscada pede licença à `FlashLock` (§7). Se for recusada, não pisca, e o fio e o rasgo seguem: são locais, escuros e não clareiam a
  tela.
- **Ficam como hoje:** o número de dano no retrato dele e os respingos.

### 3. Você defende — o escudo-fantasma

- **O escudo-fantasma.**
  - É um desenho original de escudo: miolo escuro de fumaça e contorno azul espectral.
  - Fica centrado no seu campo e translúcido (pico ~0,55, "mais transparente", autor).
  - Surge, sobe alguns pixels e se desfaz, sem pulsar (autor).
- **O brilho azul.** Um brilho azul espectral leve nas bordas da tela, uma vez. Pede licença à `FlashLock` (§7); se for recusado, fica só o
  fantasma.
- **As fileiras, na batida do golpe:** a fileira de Ataque dele "bate e volta" (ricochete) no lugar do "investe", e a sua Defesa "apara" como
  hoje. Na declaração do ataque, a fileira dele investe como hoje: o desfecho só se conhece no golpe.
- **O "0" riscado** aparece no seu retrato, em azul espectral com contorno de tinta. É uma variante do `DamageNumber` para o golpe bloqueado:
  a mesma caixa do "−N", em tinta, com o "0" azul e o risco claro (autor, 2026-12-14).

### 4. Seu ataque é defendido

- **O mesmo escudo-fantasma** do momento 3, centrado no campo dele, **sem** o brilho nas bordas (autor). O azul nas bordas é só para quando
  você defende.
- **A sua fileira de Ataque** ricocheteia na batida do golpe, e a Defesa dele apara.
- **O "0" riscado** aparece no retrato dele.
- **Sem tremor e sem corte.**

### 5. Os tempos

Os tempos moram num módulo do modelo (por exemplo `model/impact-motion.ts`), nunca no CSS. São os valores do protótipo aprovado, em ms a partir
do começo da batida do golpe:

| Peça | Começa | Dura | Forma |
|---|---|---|---|
| Vinheta vermelha | 0 | 620 | sobe até o pico em ~12%, desce até 0 |
| Fio do corte | 0 | 170 | corre da esquerda à direita (escala em x), some nos últimos 30% |
| Rasgo | 90 | 420 | abre (escala em y) até ~20%, fecha até o fim |
| Piscada | 70 | 110 | até 38% em ~30%, volta a 0 |
| Tremor do campo dele | 140 | `SHAKE_MS` do peso | os quadros de hoje |
| Escudo-fantasma | 100 | 1000 | 0 → pico em 30%, segura, sobe ~8 px e some |
| Brilho azul (só no 3) | 0 | 760 | sobe até ~0,7 em ~18%, desce até 0 |
| Ricochete da fileira | 0 | 620 | sobe, bate, volta e assenta |
| "0" riscado | 200 | 900 | como o número de dano |

- **Cada peça termina dentro da batida dela.** Ao vivo, o `DamageDealt` tem 1100 ms, e tudo acima cabe.
- **Quando a batida é mais curta que a peça** (o Roubo, cuja batida encolhe no teto), nunca se estica a batida:
  - **as peças locais** (fio, rasgo, tremor, fantasma, ricochete, "0" riscado) encolhem na proporção para caber, como os respingos já fazem com
    `beatMs`;
  - **as luzes** (vinheta, piscada, brilho) não encolhem. Uma luz que não cabe inteira na batida não toca: espremida, ela viraria um pulso curto
    de cor saturada, que é justamente o caso que a regra de fotossensibilidade evita.
- **O pulo e um `state` novo no meio tiram na hora as peças locais** (corte, rasgo, fantasma, tremor, ricochete), como os voos. **A luz já
  acesa** (vinheta, piscada, brilho) segue até o fim dela, no máximo 760 ms (autor, 2026-12-14): o desligar dela já está gravado na conta de
  fotossensibilidade, e apagar antes poderia somar 4 trocas em 1 s.
- **O rastro não entra na tabela:** ele é da barra e segue o tempo de hoje.

### 6. Movimento reduzido, replay e reconexão

- **Movimento reduzido.**
  - Não tocam: a vinheta, o corte, o rasgo, a piscada, o tremor, o rastro, o fantasma, o brilho nem o ricochete.
  - Ficam, como hoje: o número (−N, ou o "0" riscado), a vida descendo e o realce das fileiras.
- **Replay:** os mesmos efeitos, do ponto de vista da perspectiva escolhida.
- **`catchUp` e `resync`:** sem as camadas novas (vinheta, corte, rasgo, piscada, fantasma, brilho, ricochete). O tremor, onde houver, é só
  do campo de quem apanhou: sem vinheta, o dano em você treme o seu campo.

### 7. Fotossensibilidade

- **Contam na `FlashLock`:** a vinheta, a piscada e o brilho azul. Cada uma é um par (liga, desliga).
- **Não contam:**
  - o escudo-fantasma, que é escuro, local e sobe em 300 ms;
  - o fio e o rasgo, que são locais.
- **A faixa tem prioridade sobre as luzes novas.**
  - A luz só toca se o par dela cabe na conta das 3 trocas por segundo, contando também as trocas de faixa já previstas na linha do tempo em
    curso.
  - Se não couber, a luz não toca e não espera. Assim, a luz nunca atrasa "Sua vez" nem "Rodada N".
  - A troca de faixa que a trava já recusou e espera a vez dela também entra na reserva: a luz não toma a vaga dela.
  - **A faixa que chega num `state` novo** logo depois de uma luz já acesa não tem como ser prevista: ela espera a trava (cerca de 0,3 s no
    pior caso). Aceito pelo autor (2026-12-14), como a cena do caso abaixo.
- **As cenas também têm prioridade.** A luz não toca se uma cena com cortina, ou o momento do oponente com véu, começar até 1 s depois do fim
  dela. Assim a luz nunca derruba a cortina nem atrasa a inversão de uma cena da mesma linha do tempo.
  - **A cena que chega num `state` novo** logo depois de uma luz já acesa não tem como ser prevista: a conta segue em 3, e a cortina e a
    inversão dela esperam a trava dentro da própria cena (cerca de 0,5 s no pior caso). Aceito pelo autor (2026-12-14).
- **Um golpe acende no máximo uma luz.**
- **Os testes de fotossensibilidade existentes seguem iguais,** sem afrouxar nada.
- **A vinheta é vermelha saturada,** e o vermelho saturado tem limite próprio (WCAG 2.3.1, "red flash"). Ela acontece uma vez só por golpe, longe
  de 3 por segundo, e passa pela mesma trava.

## O que fica com o construtor

- Onde mora cada camada (o `FxLayer`, o campo, o placar) e como medir e recortar o campo do oponente.
- Como o tremor passa a mirar só o campo dele: hoje ele anima `[data-placar]` e `[data-campos]` juntos. As cenas mantêm o tremor de hoje.
- O formato do pedido à `FlashLock` que olha as trocas de faixa já previstas, com a semântica do §7: recusada, a luz não toca.
- O desenho do escudo-fantasma (original, no espírito do protótipo) e o da variante "0 riscado" do `DamageNumber`.
- Os nomes das marcas no DOM, para testes e e2e.

## Riscos

- **A trava pode recusar muito.**
  - Com a faixa tendo prioridade, a vinheta, a piscada ou o brilho podem ficar de fora com frequência perto de "Sua vez".
  - Medir no navegador. Se acontecer demais, levar ao autor; nunca afrouxar a regra.
- **fps no celular.** A vinheta e o brilho cobrem a tela inteira. Usar só opacidade e transform, numa camada própria, e medir o golpe com
  `e2e/medir-cena.ts`.
- **Testes que leem o tremor do placar.** O tremor deixa de ser da mesa nos golpes comuns, e os testes que leem o tremor do placar e dos campos
  (`animation.test.tsx`) mudam. Revisá-los um por um, sem apagar o que provavam.
- **O `data-golpe` no golpe zerado.** O ricochete no lugar do investe muda o `data-golpe` da fileira de Ataque nesse caso.

## Como conferir

- **Testes de modelo:**
  - cada evento × cada lado (quem olha é o atacante ou o defensor) dá o momento certo;
  - o zerado só conta no `DamageDealt`; o Roubo nunca dá `guarded` nem `blocked`;
  - cena não dá momento;
  - a encolha das peças locais numa batida curta, e a luz que não cabe e não toca.
- **Testes de interface:**
  - cada momento põe as suas marcas e nenhuma das outras;
  - o dano em você com a vinheta recusada, ou no Roubo: o seu campo treme, e só ele;
  - movimento reduzido: só número, vida e realce;
  - o pulo tira as peças locais, e a luz acesa segue até o fim;
  - a luz recusada pela trava não toca, e o resto toca;
  - a cor do rastro: papel só na barra do oponente.
- **Fotossensibilidade:**
  - os testes de hoje, verdes;
  - um teste novo com faixa + golpe + faixa seguidos, que nunca passa de 3 trocas por segundo e em que a faixa não atrasa.
- **No navegador, com o autor:** treino e online; 360 px, tablet e PC; cada momento visto; movimento reduzido; o fps do golpe medido.
- **`pnpm check` e `pnpm e2e` verdes.**

## Decisões minhas, para o autor conferir

1. **A mesa inteira deixa de tremer nos golpes comuns.** No seu acerto treme o campo dele; quando você apanha, treme o seu campo só se a
   vinheta não tocar (autor). As cenas seguem tremendo a mesa inteira.
2. **O corte de espada vale só no ataque das fileiras.** No Roubo com dano nele ficam o tremor e o rastro, sem o corte.
3. **A vinheta vale para todo dano em você.** No Roubo, a batida é curta demais para ela, e quem marca o golpe é o tremor do seu campo.
4. **O Reflect fica de fora:** o gatilho dele é sempre cena e segue como hoje.
5. **O rastro claro fica só na barra do oponente,** com o tempo de hoje (a cor basta, autor). A sua barra mantém o rastro vermelho de hoje.
6. **Quando uma luz nova e uma faixa disputam a trava, ganha a faixa.** A luz não toca.
7. **O ricochete entra na batida do golpe.** Na declaração do ataque, a fileira investe como hoje.
8. **No `catchUp` e no `resync`, as camadas novas não tocam.**
