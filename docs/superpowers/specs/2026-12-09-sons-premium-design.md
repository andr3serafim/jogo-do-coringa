# Sons premium: os sons frequentes com amostras CC0, variação e ambiência

- **Data:** 2026-12-09. **Estado:** proposta, à espera da aprovação do autor.
- **Escopo:** só áudio. Nenhuma regra, evento, batida, duração de animação ou fluxo de partida muda. A interface só ganha chamadas a
  `sound.play(...)`.

## 1. Por quê

O jogo vai para a Steam. Os sons que tocam centenas de vezes por partida (carta, pouso, compra, quebra, golpes, a vez, a fita) soam
básicos e repetitivos e cansam o ouvido em sessões longas. O alvo é um som de jogo premium: satisfatório no toque, coerente com a direção
sombria, mítica e celestial, e que não canse depois de horas.

## 2. Como está hoje

- As 29 pistas (`Cue`, `model/sound.ts`) são receitas de síntese em `sound/synth.ts`: osciladores e ruído branco filtrado, com
  envelopes curtos. Não há arquivo de áudio (decisão da Fase C: sem licença a conferir).
- **A causa principal do cansaço:** cada pista sai idêntica toda vez. Só o ponto de partida do ruído muda. Não há variação de altura,
  timbre ou volume, nem ambiência: o som é seco e "de bipe".
- Ruído branco filtrado imita papel mal. É o teto de qualidade da `carta`, do `pouso`, da `compra` e da `fita`.
- Eventos que já têm batida, mas são mudos: `DeckReshuffled`, `MausoleumActivated`, as cartas que vão ao cemitério por penalidade
  (`HandLimitPenalty` com cartas, `InitiativeCapPenalty`, `BuffRemoved`). A interface não tem som de foco nem de clique.

## 3. Objetivos, não objetivos e antiobjetivos

**Objetivos**

1. Os sons frequentes ganham uma camada física gravada (papel, cartão, madeira, tecido), com 3 a 5 variações por som.
2. Nenhum som frequente sai igual duas vezes seguidas: a variação é sorteada e não repete a última, com pequenas mudanças de altura e de
   volume.
3. A ambiência ganha uma reverberação escura e compartilhada, com um envio por pista: pouco nos sons frequentes e mais nas cenas
   raras, que ganham o ar "celestial".
4. Uma hierarquia de volume: o frequente é baixo e macio, o raro é cheio. Os agudos ásperos (2 a 5 kHz) são domados nos sons frequentes,
   porque é aí que mora a fadiga.
5. Sons novos: `embaralhar`, `descarte`, `mausoleu`, `ui-foco` e `ui-clique`.
6. Uma página de audição só de desenvolvimento, para o autor ouvir e aprovar cada som, inclusive tocado 10 vezes seguidas.

**Não objetivos**

- Mudar quais eventos soam além dos sons novos do item 5; mudar a sincronia com as animações.
- Música de fundo.
- Mixador com volume por categoria (o "Som" segue ligado ou desligado).

**Antiobjetivos (falha mesmo que funcione)**

- O jogo espera o áudio carregar, ou um som falha e trava algo. O som segue sendo enfeite.
- Arquivo de licença duvidosa no repositório público. Só CC0, com a origem de cada arquivo registrada.
- Som de foco que vira metralhadora quando o cursor passa por cima da mão inteira.
- O JavaScript inicial passa de 205 KB gzip.

## 4. Abordagens consideradas

| Abordagem | Troca | Decisão |
|---|---|---|
| **Híbrida:** amostras CC0 (Kenney) para a camada física + síntese para o corpo grave e o brilho + reverberação | Melhor base de qualidade; arquivos a carregar (~1 a 1,5 MB, sob demanda); as amostras da Kenney são conhecidas, então são processadas e misturadas com síntese para virar nossas | **Escolhida pelo autor** |
| Só síntese, motor melhorado | Zero arquivo e zero licença; teto baixo para papel, e desenho às cegas | Descartada |
| Sonniss GDC ou ElevenLabs | A licença da Sonniss proíbe redistribuir os arquivos soltos (o repositório é público); a ElevenLabs exige a conta e a chave do autor, e o plano gratuito restringe uso comercial | Fora |

O Freesound também fica de fora nesta rodada: baixar exige conta. Se o autor quiser complementar depois, ele baixa os CC0 e eu integro.

## 5. Desenho

### 5.1 Origem e formato das amostras

- **Pacotes (todos CC0, kenney.nl):** Casino Audio (cartas: deslizar, assentar, leque, embaralhar), Impact Sounds (batidas de madeira e
  tecido para o corpo dos golpes e do pouso), RPG Audio (livro, pano, couro para papel e descarte) e Interface Sounds (cliques).
- Os zips ficam fora do repositório. Só os arquivos escolhidos entram, convertidos com o `ffmpeg`: mono, 44,1 kHz, recortados no
  silêncio do começo (o golpe tem de cair no quadro certo), com fade de 3 ms no fim e o pico normalizado.
- **Formato: WAV 16 bits [decisão minha].** O Safari antigo não decodifica Ogg no `decodeAudioData`, e o MP3 e o AAC metem um silêncio
  de codificador no começo que desalinha o impacto. Com clipes de 0,1 a 0,6 s, o total fica em torno de 1 a 1,5 MB. Se pesar, troca-se
  por Opus com fallback depois.
- Os arquivos moram em `packages/web/src/sound/samples/`, com nomes nossos (`papel-01.wav`, `assenta-03.wav`...). Entram por
  `import.meta.glob('./samples/*.wav', { query: '?url' })`, como as aparências. Um `LEIAME.md` na pasta e o `LICENSES.md` da web
  registram, para cada arquivo, o pacote e o nome original.

### 5.2 Carregamento

- O banco de amostras carrega depois do sintetizador, no mesmo chunk tardio: `fetch` e `decodeAudioData` de todos, em paralelo, depois
  do primeiro gesto.
- **Enquanto não chegou (ou se falhar), a pista toca só a camada sintetizada.** Nada espera e nada fica na fila. Sem rede, o jogo
  continua com o som de síntese.

### 5.3 O motor

O `createSynth` ganha três peças, e as receitas passam a ter um terceiro bloco, `sample`, ao lado de `tone` e `noise`:

1. **`sample({ bank, at, peak, rate?, filter? })`**: toca uma variação sorteada do banco (`'papel'`, `'assenta'`, `'leque'`...). Não
   repete a última do mesmo banco. Altura sorteada em ±3% (`playbackRate`) e volume em ±1,5 dB. Um passa-baixas opcional amacia os
   agudos.
2. **Variação também na síntese:** cada pista sorteia um desvio de ±2% na frequência das vozes e de ±1 dB no volume. O **instante**
   não varia: a sincronia com a animação e os testes de tempo continuam exatos.
3. **Reverberação compartilhada:** um `ConvolverNode` com resposta ao impulso gerada em código (ruído que decai em ~1,8 s, filtrado
   para escuro, levemente estéreo). Cada pista tem um nível de envio: 0,04 a 0,08 nos frequentes, 0,2 a 0,35 nas cenas, ~0,4 na
   Ressurreição e na abertura. O limitador fica depois da soma.

A cadeia de saída fica: pistas → (seco + envio) → volume geral → limitador → destino. O `cut()` também zera o envio da pista.

### 5.4 As pistas

**Frequentes (refeitas com amostra + síntese):**

| Pista | Camadas novas |
|---|---|
| `carta` | sopro de papel (amostra) no voo; assentar de carta + "tum" grave sintetizado curto no pouso |
| `pouso` | assentar de carta + "tum" grave; sem o estalo agudo atual |
| `compra` | 4 deslizes de carta em leque, cada um com variação própria |
| `momento` | virada de carta (amostra) + estalo curto |
| `quebra` | rasgo/estalo de cartão (amostra) + o rangido grave de hoje, mais baixo |
| `golpe-leve/medio/forte` | batida de madeira ou tecido (amostra, mais grave e cheia conforme o peso) + o grave sintetizado de hoje |
| `fita` | estalo de tecido ou papel (amostra) |
| `vez` | sino sintetizado mais macio (seno com um parcial inarmônico leve), com reverberação |
| `cura` | arpejo de hoje, com reverberação; segue ≤ 0,14 por voz |

**Novas:**

| Pista | Quando | Som |
|---|---|---|
| `embaralhar` | `DeckReshuffled` | embaralhar de cartas (amostra), baixo |
| `descarte` | `HandLimitPenalty` com cartas, `InitiativeCapPenalty`, `BuffRemoved` | arrastar de papel + sopro grave descendo |
| `mausoleu` | `MausoleumActivated` | grave escuro com um sino distante e reverberação longa (sintetizado) |
| `ui-foco` | foco ou ponteiro entrando numa carta da mão ou num `TileButton` habilitado | toque de papel muito baixo |
| `ui-clique` | clique num `TileButton`, nos botões dos menus e nas chaves | clique de cartão curto |

A fileira de ataque gasta (`CardsRemovedFromRow` ATK) segue muda: o golpe já soa nela.

**Raras (cenas, vitória, derrota, abertura):** as receitas ficam como estão, só com a variação da síntese e o envio de reverberação. A
`devastacao`, a `exodia` e os golpes absolutos podem ganhar uma camada de impacto gravada se a audição pedir. Fica para o construtor
avaliar na página de audição.

### 5.5 Contra a fadiga

- **Teto de volume dos frequentes:** nenhuma voz passa de 0,35 (hoje vai a 0,5). Os golpes seguem até 0,5.
- **Domar os agudos:** passa-baixas entre 6 e 9 kHz nas amostras frequentes.
- **Trava contra repetição:** a mesma pista disparada de novo em menos de 40 ms toca com −6 dB. A `ui-foco` tem um intervalo mínimo de
  80 ms e não soa de novo no mesmo elemento sem o cursor sair dele.
- **Foco de UI só por interação:** o foco que o código move (o foco automático depois de uma jogada) não toca `ui-foco`. Só o ponteiro
  e a tecla Tab tocam.

### 5.6 A página de audição (só em desenvolvimento)

- Rota `/sons`, registrada só com `import.meta.env.DEV`, fora do build de produção.
- Uma linha por pista, com três botões: "tocar", "tocar 10× (a cada 350 ms)" e "comparar" (com amostras e só síntese).
- Serve para o autor ouvir e aprovar. Eu não ouço: a escolha das amostras sai do nome, da duração e da análise de espectro, e o ouvido do
  autor decide.

## 6. Restrições

- Nada importa `synth.ts` no bundle inicial. O banco e as URLs das amostras ficam no chunk tardio; o `smoke` confere os 205 KB.
- O `SoundController` não muda de contrato: `play`, `cut`, `prime` e `setEnabled` iguais.
- Os testes do sintetizador (`test/model/synth.test.ts`) continuam valendo: tempos de início exatos, tudo pelo limitador, nenhuma voz acima
  de 0,5 e a `cura` ≤ 0,14. O contexto falso ganha `createConvolver`, `playbackRate` e um banco falso.
- Novos testes: a variação não repete a última; sem banco, a pista toca só a síntese; `cueOf` dos eventos novos; a `ui-foco` respeita o
  intervalo mínimo e não soa em foco programático.
- Fotossensibilidade, arte e regras: não são tocadas.

## 7. O que fica para o construtor

- A escolha das amostras exatas de cada banco (pelo nome, duração e espectro), registrada no `LEIAME.md` das amostras.
- Os valores finos de envio, filtro e volume, dentro dos limites acima.
- Onde, nos componentes, ligar `ui-foco` e `ui-clique` (provavelmente no `TileButton`, na carta da mão e nos botões dos menus).
