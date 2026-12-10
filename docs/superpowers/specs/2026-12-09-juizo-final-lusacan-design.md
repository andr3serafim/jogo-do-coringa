# Juízo Final: o nome novo da Exódia e a cinemática do Lusacan

Pedido do autor em 2026-12-09. O que ele disse vai entre aspas. O resto, marcado **[proposta]**, é leitura de quem conduz e espera a confirmação dele junto com a aprovação deste documento.

## 1. Intenção

A Exódia (4 K na Guarda) passa a se chamar **JUÍZO FINAL** e ganha uma cena nova. Hoje a cena é a coroa que crava no Coringa, desenhada no traço de cordel numa faixa entre o placar e a mão. A nova é uma cinemática de anime:

> Os 4 "K" abrem um portal e dele sai um Dragão da noite, deus antigo: Lusacan. Ele dá um ataque final com uma chama etérea pela boca num ataque devastador. A chama não pode ser um raio laser reto, deve ter detalhes visuais de um dragão real.

É o ataque mais forte do jogo e o fim da partida, então precisa ter o maior impacto visual de todos. O autor pediu, nas respostas do brainstorming:

- "qualidade de anime, como referência as cinematics de chrono trigger ou digimon", não 3D realista;
- "não deve ser algo tão pesado", e de preferência um vídeo (".avif ou .mp4") tocando na tela;
- **tela cheia**: o vídeo cobre a mesa inteira;
- **dois cortes**: 16:9 com a tela deitada e 9:16 em pé, a mesma animação com a câmera reenquadrada;
- **3D com sombreado de anime (toon), renderizado em vídeo** (seção 4).

## 2. Objetivos, não objetivos e o que seria fracasso

**Objetivos**

1. Trocar o nome que o jogador lê, em todo lugar, de Exódia para Juízo Final.
2. Uma cinemática de anime em tela cheia: os 4 K, o portal, o Lusacan e a chama. Os dois cortes vêm em MP4 e tocam como vídeo.
3. Que ela pese pouco no aparelho: o jogo só toca um vídeo e não desenha nada pesado ao vivo.
4. Manter tudo o que já funciona: a vida do perdedor escorre e o retrato racha no placar, o toque ou o Esc pulam, o movimento reduzido vale, o som acompanha e as regras de flash são respeitadas.

**Não objetivos**

- Mudar a regra (4 K ou mais na Guarda, depois da janela de reação), o motor, o protocolo ou o servidor. `SCENE_MS.Exodia` fica em 5.800 ms. (A CSP do `_headers` da web ganha `media-src 'self' blob:`, para o vídeo tocar o blob; o teste do servidor que fixa esse cabeçalho acompanha. O Worker não muda.)
- Renomear identificadores internos. O evento `Exodia`, o motivo `EXODIA`, `exodiaGuard`, a cena `EXODIA` da web, as fixtures e os replays de referência ficam como estão (seção 6.4).
- Uma versão do vídeo por aparência (Cordel, Bestiário, Celestial, Egípcio). O vídeo é um só.
- Uma trilha de áudio dentro do vídeo.
- 3D desenhado ao vivo no jogo.
- Mudar as outras cenas.

**Seria fracasso, mesmo funcionando**

- A chama parecer um raio laser reto.
- Pisca-pisca: quadros de impacto estroboscópicos, comuns em anime, aqui são proibidos (seção 7).
- O vídeo travar ou demorar a começar no meio da cena.
- Um vídeo pesado: mais de 1,2 MB por corte.
- Arte copiada ou decalcada: do Chrono Trigger, do Digimon ou da imagem de referência.
- Regressão em qualquer outra cena ou no fim de partida.

## 3. Restrições do repositório

- **Arte só original** (`packages/web/CLAUDE.md`). Chrono Trigger e Digimon são referência de formato e de gramática de cena: uma cinemática curta que interrompe o jogo, com preparação, transformação, nome gritado, impacto e momento de clímax. Não são referência de desenho, traço ou personagem. A imagem que o autor mandou é inspiração, como foi para o logo LUSACAN (`packages/web/src/assets/lusacan/LEIAME.md`). O Lusacan da cena descende desse logo: de frente, asas abertas diante da lua cheia, chifres, veios violeta. Nada é decalcado da imagem.
- **Fotossensibilidade** (inviolável): no máximo 1 inversão de tela por cena, mantida por pelo menos 300 ms. Nunca mais de 3 trocas claro ↔ escuro em 1 s, somando tudo o que está na tela. Com movimento reduzido, nenhuma troca. Os testes atuais não se afrouxam.
- **JavaScript inicial ≤ 205 KB gzip.** O vídeo não é JavaScript, e a cena nova entra no chunk das cenas, que já é carregado sob demanda.
- **Node puro fora da web, sem bundler.** O roteiro de renderização vive em `packages/web`, que já tem Vite e Playwright.
- O repositório é público: o MP4 é um binário versionado e precisa ser pequeno.

## 4. Abordagens

| | Como | Troca |
|---|---|---|
| A | Desenho vetorial 2D (SVG), renderizado quadro a quadro em vídeo | Traço de anime natural e fácil de compor; sem profundidade de câmera |
| **B (escolhida pelo autor)** | **Cena 3D com sombreado de anime em Three.js, renderizada quadro a quadro em vídeo** | **Profundidade e câmera que gira; o dragão é modelado em código, o que exige cuidado para não parecer jogo com cara de desenho; `three` entra como dependência só de desenvolvimento** |
| C | Animar ao vivo no jogo, sem vídeo | É o que existe hoje; brilho e desfoque ao vivo pesam no celular; o autor pediu vídeo |

O autor escolheu a B. O que segue detalha a B.

**[proposta]** Usar Three.js puro, sem React Three Fiber. A cena é uma função do tempo, renderizada fora do jogo e um quadro por vez. O React não acrescenta nada aí, e o autor deixou o R3F "se for necessário".

## 5. A cinemática

### 5.1 O roteiro

**[proposta]** A cinemática dura cerca de **4,6 s** e é a primeira parte dos 5.800 ms da cena (seção 6.1). Os tempos abaixo são relativos ao início do vídeo e aproximados. Os números finais saem da animação, ficam em `scene-moments.ts` e são conferidos pelo portão da seção 7.

| Tempo | Plano |
|---|---|
| 0,0–0,8 s | Céu de noite, lua cheia. Os 4 K entram girando, vindos dos quatro cantos, e param em losango diante da lua, um a um, cada um com um baque de luz. |
| 0,8–1,4 s | Os K se ligam por fios de luz violeta e desenham um círculo de runas. O miolo rasga e vira um portal em redemoinho, escuro com borda violeta e faíscas. A câmera avança devagar. |
| 1,4–2,4 s | O Lusacan sai do portal: primeiro os chifres e a cabeça, depois as garras que agarram a borda. As asas se abrem inteiras em contraluz diante da lua e os olhos acendem. É o plano de poder: câmera baixa e a pose segurada. |
| 2,4–2,9 s | Ele ruge. A cabeça vai para trás e a mandíbula abre. Partículas violeta são sugadas para a boca, as runas das asas acendem em sequência e linhas de velocidade irradiam. O nome carimba (seção 6.2). |
| 2,9–4,1 s | O sopro: uma chama etérea vem em espiral na direção da câmera, com línguas de fogo que se enrolam, miolo branco-quente, corpo violeta, bordas lavanda e escuras, e brasas. Não é um feixe reto: o cone ondula, abre e engrossa até tomar a tela. A inversão de tela acontece quando a chama chega à câmera (seção 7). |
| 4,1–4,6 s | A chama se desfaz em brasas e fumaça, e o quadro escurece até o preto. |

**[proposta]** A chama vem **na direção da câmera, contra a tela**. Um vídeo só serve aos dois lados, e quem perdeu fica claro logo depois, no placar (seção 6.1). O Coringa não aparece no vídeo: cada lado tem a sua aparência, e o vídeo é um só.

### 5.2 O Lusacan e o sombreado

- **Desenho [proposta]:** dragão da noite, de frente e simétrico como no logo. Corpo preto-violeta (`#0d0a17`, `#1b1432` nas asas), veios e runas violeta acesos (`#b48cff`), olhos violeta, chifres em coroa, garras, cauda com espinhos. As runas são glifos inventados para o projeto, não um alfabeto real copiado. As cores partem do logo.
- **Modelagem:** em código, com geometria procedural. O corpo, o pescoço, a cauda e os chifres são tubos de raio variável ao longo de curvas. A cabeça é composta, com a mandíbula articulada à parte. As asas são ossos (tubos) com membrana triangulada e borda recortada. Tudo é montado em hierarquia para animar por articulação.
- **Sombreado de anime:** material toon em 3 tons (luz, meio-tom, sombra, sem gradiente), luz de recorte lavanda vinda da lua e contorno de tinta pelo casco invertido (a malha de trás, um pouco maior, em preto). Os elementos que brilham (runas, olhos, portal, chama) levam emissão e brilho (bloom) na composição.
- **Cara de anime:** o personagem anima "em dois", com uma pose a cada 2 quadros (12 poses por segundo num vídeo de 24 quadros por segundo). Os efeitos e a câmera andam em 24. Há poses seguradas nos momentos de poder, linhas de velocidade, céu com estrelas e nuvens chapadas e uma granulação leve de película, desde que caiba no peso (seção 6.3).
- **Os 4 K:** placas com a face do K da aparência padrão (Cordel), com a letra e o naipe, desenhadas numa textura de canvas e com a fonte que o jogo já usa (Alfa Slab One, OFL).

### 5.3 Os dois cortes

A mesma animação e o mesmo relógio, com a câmera reenquadrada por corte:

- **16:9, 1280 × 720:** o plano aberto, com as asas inteiras na tela;
- **9:16, 720 × 1280:** o plano vertical, com a câmera mais afastada ou inclinada para o dragão caber de cima a baixo. Os K e o portal ficam no centro.

**[proposta]** Na tela, o vídeo cobre a área toda, com `object-fit: cover`. O que importa fica numa área segura central, para que o recorte nas telas mais compridas (celular 19,5:9, monitor ultralargo) só corte céu. As tarjas pretas de cinema que as cenas já usam (`CinemaBars`) entram por cima, então a área segura também fica livre delas.

## 6. No jogo

### 6.1 Os tempos da cena

A cena segue com 5.800 ms (`SCENE_MS.Exodia`, inalterado). Os instantes vão para `SCENE_MOMENTS.EXODIA`, e todos os leitores dele mudam juntos: o som (`synth.ts`), a vida que escorre (`DRAIN_MS` em `useCountedNumber.ts`), o retrato que racha (`Stage.tsx`), a inversão (`SCENE_INVERT_LEAD_MS`), o título do painel de reserva (`Scene.tsx`) e a moldura (`SceneFrame.tsx`, de onde a cena sai).

**[proposta]** Ordem dos tempos da cena:

1. **0 ms:** a cortina sobe cheia, cobrindo o palco inteiro até o preto, em 220 ms (seção 6.2).
2. **~220 ms:** o vídeo começa.
3. **~4.820 ms:** o vídeo acaba e a tela preta esmaece (220 ms). A mesa volta com a cortina das cenas, que deixa o placar à vista.
4. **~5.000 ms:** a vida do perdedor escorre até zero (500 ms, como hoje).
5. **~5.500 ms:** o retrato do perdedor racha.
6. **5.800 ms:** a cena acaba.

Correção registrada: no brainstorming se disse "5,8 s de vídeo". Como a tela cheia esconde o placar, a vida escorrendo e o retrato rachando têm que vir depois do vídeo. Por isso o vídeo tem uns 4,6 s e o total segue 5,8 s.

### 6.2 A cena no navegador

- Um componente novo no chunk das cenas, `FinalJudgment.tsx`, toma o lugar de `Exodia.tsx` em `SCENES.EXODIA`. Ele cobre o palco inteiro, placar incluído, sobre fundo preto, com `<video muted playsInline>`, as `CinemaBars` e o carimbo `JUÍZO FINAL`.
- **[proposta]** O carimbo é do jogo, não do vídeo (`Stamp`, Alfa Slab One): continua nítido em qualquer tela, e o texto troca sem renderizar de novo. Ele carimba no rugido (~2,7 s da cena). O estilo é o do carimbo da Exódia de hoje (ouro sobre tinta), com a sombra violeta do Lusacan no lugar da vermelha.
- **O corte:** decidido na hora de tocar, pela orientação do palco (largura ≥ altura dá 16:9; o contrário, 9:16).
- **Quando baixar [proposta]:** o vídeo é baixado inteiro como `Blob`, só quando **alguma Guarda chega a 2 K** (de qualquer um dos dois lados), ou quando um replay é de partida que acabou no Juízo Final. A cena toca a URL do blob. Nada vem por streaming, então nada trava no meio da cena.

**Medição de 2026-12-09** (simulador, regras padrão; 600 partidas por par para a frequência e 1.500 para a cobertura):

| Gatilho | Partidas que baixam | Juízos Finais cobertos |
|---|---|---|
| 2 K | 65 a 82% | quase todos: 96/97, 85/87, 216/216 |
| 3 K | 22 a 43% | 87 a 94% |

A afirmação anterior, "a maioria das partidas nunca baixa o vídeo", estava errada: 2 K é o que a cura passiva pede, e é comum. O limite fica numa constante só (`FINAL_JUDGMENT_PREFETCH_GUARD`). **Decisão do autor em 2026-12-09: 2 K**, para o golpe mais forte do jogo não cair no quadro parado.

Baixa-se só o corte da orientação atual; o outro, só se a orientação mudar. Se na hora o corte certo não chegou e o outro sim, toca o outro, recortado. Se nenhum chegou, vale a reserva abaixo. A alternativa mais simples é baixar sempre ao montar a mesa: até 1,2 MB por partida, quase sempre para nada.
- **O relógio é o da cena, não o do vídeo.** A inversão e o carimbo seguem a linha do tempo, a partir do começo da batida. Num celular lento, o primeiro quadro do vídeo pode chegar 150 a 300 ms atrasado, e a inversão cairia antes de a chama chegar. Por isso o vídeo segue a cena:
  - ele é montado pausado e já carregado no começo da batida;
  - `play()` é chamado no instante do vídeo;
  - no evento `playing`, `currentTime` vai para o tempo de cena que já passou, pulando quadros para alcançar;
  - no fim da cena o vídeo sai, esteja onde estiver: corte seco no prazo;
  - o salto se faz uma vez só: ele é um seek, e o `playing` que volta dele não salta de novo.
- **O som** toca como hoje: pela pista da batida (`cueOf`), no começo dela, com a receita deslocada pelo instante do vídeo.
- **Reserva:** se o navegador não toca H.264 (`canPlayType` vazio), se `play()` recusa (modo de economia do iOS) ou se o vídeo dá erro, a cena mostra o quadro parado do corte, com o carimbo e o som, no mesmo relógio. Quando `canPlayType` vem vazio, ela vai direto ao quadro parado, sem esperar erro.
- **A tela preta é a cortina, governada pela trava de flash.** A tela cheia não pode ser um escurecimento que a `FlashLock` não vê. A cortina das cenas, que o `useBeatPlayer` sobe e desce pela trava, ganha um estágio "cheia": cobre o palco inteiro, placar incluído, até o vídeo acabar. Depois ela passa à cortina de sempre, abaixo do placar. Essa passagem é uma troca de luminância registrada na trava. Se a trava não deixar a cortina subir no começo da cena, vale o que vale hoje: a cena não toma a tela, e aparece o painel de reserva (seção abaixo), sem vídeo. A cortina cheia só sobe no começo da batida, nunca atrasada. Assim a cena monta junto com a batida, e o relógio dela é o mesmo da inversão. Numa CPU lenta a montagem atrasa centenas de ms (medido: ~500 ms com a CPU 6× mais lenta), então a cena conta o tempo desde o começo da batida pelo relógio do palco (`sinceBeat`), não desde a própria montagem.
- **Pulo (toque ou Esc):** desmonta a cena e o vídeo para, como nas outras cenas.
- **Movimento reduzido:** nada de vídeo. O quadro parado do corte aparece e some por esmaecimento, o carimbo também, sem inversão (a linha do tempo já não a põe), e a vida e o retrato seguem como hoje.
- **Sem o chunk das cenas** (rede caiu): vale o painel de reserva de hoje (`Scene.tsx`, os K em cruz), com o título novo.

### 6.3 Os arquivos e o peso

- **Vídeos:** `packages/web/src/assets/juizo-final/juizo-final-16x9.mp4` e `juizo-final-9x16.mp4`. H.264, `yuv420p`, 24 quadros por segundo, `+faststart`, sem áudio, **no máximo 1,2 MB cada**.
- **Quadros parados:** `juizo-final-16x9.webp` e `juizo-final-9x16.webp`, no máximo 120 KB cada. Servem para o movimento reduzido e para a reserva.
- **Importação:** entram por `?url` só no chunk das cenas. O JavaScript inicial não muda.
- **Fonte da cinemática:** `packages/web/art/juizo-final/`. Contém a cena Three.js em TypeScript, uma página de prévia com barra de tempo e escolha de corte (servida pelo Vite em desenvolvimento) e um `LEIAME.md` com a procedência e como renderizar.
- **Renderização:** `pnpm --filter @coringa/web cinematica`. O roteiro abre a página no Chromium do Playwright e avança o tempo quadro a quadro: a cena é uma função pura de `t`, com sementes fixas e sem `Math.random`, e nunca é gravada em tempo real. Ele fotografa cada quadro, passa pelo portão de fotossensibilidade (seção 7) e só então chama o `ffmpeg` para montar os MP4 e os WebP. O `ffmpeg` só existe na máquina de quem renderiza. A CI usa os arquivos versionados.
- `three` entra em `devDependencies` da web e só é importado por `art/`. Nada em `src` o importa.

### 6.4 O nome

**Muda o que o jogador lê** (mapeado em 2026-12-09):

- `packages/web/src/model/copy.ts`: o título da cena (`SCENE_TITLE.EXODIA` vira `'JUÍZO FINAL'`), o motivo do fim de partida (`reasonText`) e as linhas das regras e do objetivo;
- `packages/web/src/model/tutorial-copy.ts`;
- `packages/web/src/ui/cards/Card.tsx`: a descrição do K;
- `packages/sim/src/play/text.ts`: o evento, "EXÓDIA de …!", e o motivo;
- `packages/sim/src/metrics.ts`: o rótulo da métrica;
- `docs/JOGO-DO-CORINGA-4.0.md`: 1.2, 1.3, 141, 292 e 11.7.

**[proposta]** O verbo passa de "montar a Exódia" para **"invocar o Juízo Final"**. Exemplos: "Você invocou o Juízo Final", "ou invoque o Juízo Final", "Juízo Final (4 K na Guarda): vence na hora, depois da janela de reação".

**Fica:** os identificadores internos (seção 2), os comentários que não estiverem em arquivos tocados e as specs, planos e notas antigas, que são histórico. Os testes que procuram `'EXÓDIA!'` mudam de texto, e isso não é regressão.

### 6.5 O som

**[proposta]** O som continua sintetizado pelo próprio jogo (`synth.ts`), com uma receita nova no lugar da da Exódia, presa aos momentos novos: um baque grave a cada K, o zumbido do portal que rasga, o rugido (ruído grave com glissando), a sucção antes do sopro, o sopro de fogo (ruído filtrado que cresce), o estrondo no impacto (no instante da inversão) e o acorde que desce junto com a vida do perdedor. O vídeo é mudo, então o botão de som do jogo vale para tudo.

## 7. Fotossensibilidade

- **O vídeo não tem flash próprio.** Nada de quadros de impacto piscando nem de clarão de um quadro.
- **O único "negativo" é a inversão que o jogo já faz.** É o `filter: invert(1)` do palco, que pega o vídeo junto, no instante declarado em `SCENE_INVERT_LEAD_MS.EXODIA`: a chama chegando à câmera, por 600 ms. A trava de flash (`FlashLock`) continua mandando: se outra cena inverteu há menos de 2 s, essa inversão não acontece, e o vídeo, sem flash próprio, segue seguro.
- **A tela cheia conta na trava.** A subida da cortina cheia, a passagem dela para a cortina abaixo do placar e a descida final são trocas registradas na `FlashLock`, como as da cortina de hoje (seção 6.2). O que a trava conta na hora é o mesmo que o portão abaixo simula.
- **O portão da renderização:** o roteiro codifica o MP4 num arquivo provisório e mede os quadros **desse MP4** (o que vai ser entregue, já com a compressão), não os do navegador. Só depois de aprovado o arquivo vai para `src/assets`. Ele mede a luminância relativa média de cada quadro, na tela toda e em cada célula de uma grade 3 × 3. Ele simula a sequência que a tela mostra: a entrada do preto, o vídeo, a inversão na janela declarada e a saída para a mesa. Recusa gravar se:
  - alguma janela de 1 s tiver mais de 3 trocas claro ↔ escuro, contando como troca toda variação de 10% ou mais em que o lado escuro fica abaixo de 0,8;
  - houver salto de mais de 0,25 de luminância entre dois quadros seguidos fora da inversão;
  - a chama não estiver acesa no quadro do instante declarado da inversão.
  
  O relatório do portão vai junto do LEIAME.
- **Com movimento reduzido:** só o quadro parado escuro e esmaecimentos.

## 8. Testes

- **Arquivos versionados (CI, sem `ffmpeg`):** cada MP4 tem a duração da caixa `mvhd` igual à constante do vídeo, com tolerância de 1 quadro, e no máximo 1,2 MB; cada WebP existe e pesa no máximo 120 KB.
- **Componente (jsdom, com `HTMLMediaElement.play` simulado):**
  - toca o corte da orientação;
  - segue o relógio da cena: no `playing` atrasado, `currentTime` alcança o tempo de cena;
  - cai no quadro parado quando o blob não chegou, quando `canPlayType` vem vazio ou quando `play()` recusa;
  - a cortina cheia passa à cortina abaixo do placar no fim do vídeo, pela trava;
  - o vídeo é pedido quando uma Guarda chega a 2 K, e não antes;
  - carimba no instante certo;
  - sai no fim da cena;
  - com movimento reduzido, só o quadro parado;
  - o pulo desmonta.
- **Modelo:** a linha do tempo, a inversão, o som e a síntese são atualizados para os momentos novos. Os testes de flash seguem como estão.
- **Textos:** os testes de cópia acompanham o nome novo.
- **E2E:** `scenes.spec.ts` e `power.spec.ts` acompanham a cena nova: a tela cheia e o carimbo, mais o `<video>` tocando quando o navegador toca H.264, ou o quadro parado quando não toca. O Chromium do Playwright 156 no Windows toca H.264, conferido em 2026-12-09. O da CI pode não tocar, e o teste aceita os dois caminhos, decididos por `canPlayType`.
- **Fora da CI:** o portão de fotossensibilidade roda em toda renderização.
- **Na verificação no navegador e no celular:**
  - a inversão por `filter` num ancestral de um `<video>` tocando não pode deixar nenhum quadro preto (seria um flash a mais);
  - o palco cobre de fato a janela nos dois layouts. Com `filter` no palco, `position: fixed` dentro dele fica preso ao palco, não à tela.

## 9. Etapas e pontos de aprovação

1. **Quadro de estilo (aprovação do autor):** o Lusacan saindo do portal, nos dois cortes, em imagem parada. Nada se anima antes de ele aprovar. É o maior risco do projeto: a qualidade da arte, não o código.
2. **A cinemática:** a animação completa, renderizada nos dois cortes, passando pelo portão. O autor vê os MP4 antes de integrar.
3. **A integração no jogo e o nome novo:** podem andar em paralelo com a etapa 2, usando o vídeo provisório.
4. O revisor (advisor) revisa o design, o plano e cada implementação.

## 10. Fica para quem constrói

- Os instantes finais, os enquadramentos de câmera de cada corte, a modelagem do dragão e a receita do som, dentro do que está acima.
- O CRF, o perfil do H.264 e a quantidade de granulação, desde que caibam em 1,2 MB.
- Os detalhes do portão, desde que cumpra a seção 7.
- Como a página de prévia funciona, desde que dê para ver qualquer quadro dos dois cortes.
