# Música de fundo: medieval tranquila, e agitada com a vida baixa

- **Data:** 2026-12-10. **Estado:** aprovado pelo autor em 2026-12-10 (a faixa calma escolhida por ele, ouvindo as prévias).
- **Escopo:** só áudio e as chaves de preferência. Nenhuma regra, evento, batida ou duração muda.

## 1. Por quê

O jogo tem efeitos sonoros (spec 2026-12-09-sons-premium), mas a partida corre em silêncio entre eles. O autor quer uma música de fundo
num tom medieval tranquilo, que vira uma música mais dinâmica e acelerada quando a vida de um dos jogadores cai abaixo de 10%: a tensão
do fim da partida passa a ser ouvida.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**

1. Durante a partida (online, treino e tutorial) toca a faixa calma, em loop.
2. Quando a vida **mostrada** de qualquer jogador fica abaixo de 10% da vida inicial (`config.hp`, hoje 500: abaixo de 50), a calma cede à
   faixa de batalha, numa transição cruzada de ~2 s. A troca segue o golpe que aparece na tela, não o `state` que chega antes das batidas.
3. A calma volta só quando a vida de todos passa de 15% (histerese): uma cura pequena perto do limite não fica trocando a música.
4. Uma chave "Música" própria e uma barra "Volume da música" (0 a 100%, padrão 50%, bem baixo), nas Opções e no menu da partida; o autor
   pediu as duas depois de ouvir a primeira versão. A chave "Som" continua sendo a geral: sem som, nada
   toca, nem a música.
5. As cenas fortes (Exódia, Devastação, Ataque e Defesa Absolutos, Ressurreição, golpe final, cometa do Reflect) abaixam a música por
   alguns segundos. A vitória e a derrota a apagam.

**Não objetivos**

- Música nos menus, na abertura ou no replay. *(Os menus ganharam o tema deles, e a partida, uma terceira faixa a partir da metade da vida, em 2026-12-29:
  spec 2026-12-29-som-fora-da-partida §6. A abertura e o replay seguem sem.)*
- Mais de duas faixas, ou música que muda por raça ou deck.

**Antiobjetivos (falha mesmo que funcione)**

- A partida espera a música carregar, ou um erro da música derruba algo. A música é enfeite, como o som.
- Arquivo de licença duvidosa no repositório público. Só CC0, com a origem registrada.
- O JavaScript inicial passa de 205 KB gzip: o tocador e os arquivos entram por `import()`.
- Emenda audível no loop, ou a música brigando com as cenas.

## 3. Abordagens consideradas

| Abordagem | Troca | Decisão |
|---|---|---|
| **Duas faixas gravadas CC0, com transição cruzada** | Clima medieval de verdade e uma mudança nítida de ritmo; ~2 a 3 MB de áudio, carregados sob demanda | **Escolhida pelo autor** |
| Uma faixa só, acelerada (`playbackRate`) com a vida baixa | Um arquivo só; acelerar sobe o tom e soa artificial | Descartada |
| Música gerada em código | Zero arquivo e zero licença; não chega ao som de instrumento medieval | Descartada |

## 4. Desenho

### 4.1 As faixas

Do OpenGameArt, ambas de RandomMind, licença **CC0** conferida na página de cada uma:

- **Calma:** "Medieval: The Old Tower Inn" (`Loop_The_Old_Tower_Inn.wav`, a versão em loop do próprio autor).
- **Tensa:** "Medieval: Battle" (`battle.wav`; sem versão em loop: o loop é feito por nós).

Convertidas com o `ffmpeg` para AAC em `.m4a` (o Safari não decodifica Ogg no `decodeAudioData`; o contêiner MP4 guarda o atraso do
codificador, o que deixa o loop sem emenda). Moram em `packages/web/src/sound/music/`, com um `LEIAME.md` (origem e tratamento) e uma
linha no `LICENSES.md`. Entram por `import.meta.glob('./music/*.m4a', { query: '?url' })`, só no chunk tardio.

### 4.2 As peças

- **`model/music.ts` (puro):** `Mood = 'calma' | 'tensa'`; `nextMood(prev, lives, max)` com o limite de 10% e a histerese de 15%; e a
  vida mostrada a partir da `LifeCount` do palco (`shownLifeTarget`).
- **`sound/music.ts` (chunk tardio):** o tocador no mesmo `AudioContext` dos efeitos, com saída própria (volume fixo e bem baixo, 0,12: só de fundo, sem cobrir os efeitos; fora do limitador
  dos efeitos). Carrega a faixa pedida; a outra vem logo depois, em segundo plano. Loop por `AudioBufferSourceNode.loop`; transição
  cruzada de 2 s; `duck()` abaixa ~70% por alguns segundos; `stop()` apaga em 1,5 s.
- **`SoundController`:** ganha `music(mood | null)` e `setMusicEnabled(on)`. Guarda o desejo e só carrega o tocador quando há contexto
  tocando, som e música ligados e um `mood`. As pistas fortes chamam `duck()`; `vitoria` e `derrota` apagam a música.
- **`MatchMusic` (na mesa, dentro do `Stage`):** lê a vida mostrada dos dois (a da batida em curso) e pede o `mood`. Sai da mesa ou a
  partida acaba e o palco para: `music(null)`.
- **`Prefs.music`** (padrão `true`), a chave nas Opções e no menu da partida, e `MUSIC_LABEL = 'Música'`.

## 5. O que fica para o construtor

- O ponto de loop da faixa de batalha (sem fim de música no meio do loop), e o volume fino da música.
- Os números do `duck` (quanto e por quanto tempo).
