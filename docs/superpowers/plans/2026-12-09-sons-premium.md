# Sons premium: plano de implementação

> **Para quem executa:** use superpowers:executing-plans (ou subagent-driven-development) tarefa a tarefa. Os passos usam caixas
> (`- [ ]`).

**Objetivo:** os sons frequentes ganham camada gravada CC0 com variação sem repetição, uma reverberação escura compartilhada e uma
hierarquia de volume contra a fadiga; entram os sons `embaralhar`, `descarte`, `mausoleu`, `ui-foco` e `ui-clique`, e uma página de
audição só de desenvolvimento.

**Arquitetura:** o `createSynth` (`packages/web/src/sound/synth.ts`) passa a montar a saída `pista → (seco + envio à reverberação) →
volume geral → limitador`. As receitas ganham o bloco `sample` ao lado de `tone` e `noise`. Um banco de amostras (`sound/bank.ts`) carrega
os WAV depois do sintetizador, no mesmo chunk tardio. Sem banco, a pista toca só a síntese. Os sons de UI entram por um ouvinte delegado
no `document` (`ui/ui-sounds.ts`), sem mexer em cada componente.

**Stack:** Web Audio (`AudioBufferSourceNode`, `ConvolverNode`), Vite `import.meta.glob`, Vitest, `ffmpeg` para converter as amostras.

**Spec:** `docs/superpowers/specs/2026-12-09-sons-premium-design.md`

## Restrições globais

- Só áudio: nenhuma regra, evento, batida, duração ou fluxo muda. `RULES_VERSION` e as partidas de referência não mudam.
- JavaScript inicial ≤ 205 KB gzip (`pnpm --filter @coringa/web smoke`). Nada de `synth.ts`, `bank.ts` ou URL de amostra no bundle inicial.
- Só arquivos CC0 da Kenney (Casino Audio, Impact Sounds, RPG Audio, Interface Sounds), com a origem de cada um registrada.
- Amostras em WAV 16 bits mono 44,1 kHz, sem silêncio no começo, com fade de 3 ms no fim e pico normalizado a −1 dBFS.
- Os tempos de início das vozes não variam (sincronia com a animação). A variação é só de altura (±3% nas amostras, ±2% na síntese),
  volume (±1,5 dB e ±1 dB) e escolha da amostra.
- Os sons frequentes têm voz ≤ 0,35. Os golpes ficam ≤ 0,5 e a `cura` ≤ 0,14 por voz.
- Mensagens, comentários e nomes de arquivo de amostra em pt-BR; identificadores em inglês.

## Foco da revisão

1. **Banco ausente ou falho** (sem rede, `decodeAudioData` recusa um arquivo): a pista toca só a síntese e nada lança. Teste na tarefa 2.
2. **Variação com um banco de uma amostra só** (o `embaralhar`): sem laço infinito no "não repete". Teste na tarefa 2.
3. **Foco movido por código** (o foco automático depois de uma jogada): não toca `ui-foco`. Teste na tarefa 4.
4. **Rajada de foco** (o cursor varrendo a mão): no máximo um `ui-foco` a cada 80 ms e nenhum repetido no mesmo elemento. Teste na
   tarefa 4.
5. **Corte do pulo** (`cut()`): zera também o envio da reverberação da pista; a cauda não fica soando. Teste na tarefa 2.

---

### Tarefa 1: as amostras

**Arquivos:**
- Criar: `packages/web/src/sound/samples/*.wav`, `packages/web/src/sound/samples/LEIAME.md`
- Modificar: `packages/web/LICENSES.md`

**Interfaces:**
- Produz: arquivos `<banco>-<nn>.wav`. Os bancos e as fontes candidatas (a escolha final sai da duração e do espectro, conferidos com
  `ffprobe` e `ffmpeg -af astats`):
  - `voo`: `card-slide-*` (Casino), 5 arquivos.
  - `assenta`: `card-place-1..4`, `card-shove-*` (Casino), 5 arquivos.
  - `leque`: `card-fan-1..2`, `card-slide-*` (Casino), 4 arquivos.
  - `vira`: `bookFlip1..3` (RPG), `card-fan-*` (Casino), 3 arquivos.
  - `embaralha`: `card-shuffle` (Casino), 1 arquivo.
  - `racha`: `impactPlank_medium_*` (Impact), 3 arquivos.
  - `pano`: `cloth1..4` (RPG), 4 arquivos.
  - `baque-leve`: `impactSoft_medium_*`; `baque-medio`: `impactPunch_medium_*`; `baque-forte`: `impactPunch_heavy_*` (Impact), 3 cada.
  - `toque`: `impactWood_light_*` (Impact), 4 arquivos (clique de UI).
  - `roca`: `card-slide-*` diferentes das do `voo`, ou `tick_*` (Interface), 3 arquivos (foco de UI).

- [ ] **Passo 1:** com os zips extraídos em uma pasta fora do repositório, converter cada escolhido:
  `ffmpeg -i <origem>.ogg -af "silenceremove=start_periods=1:start_threshold=-50dB,afade=t=out:st=<dur-0.003>:d=0.003,loudnorm=I=-16:TP=-1:LRA=7" -ac 1 -ar 44100 -c:a pcm_s16le <banco>-<nn>.wav`
  (para clipes curtos, normalizar o pico com `volume` em vez do `loudnorm`, se ele distorcer).
- [ ] **Passo 2:** conferir: `ffprobe` de cada arquivo diz mono, 44100, `pcm_s16le`; o total da pasta fica ≤ 1,6 MB.
- [ ] **Passo 3:** escrever `LEIAME.md` (tabela arquivo → pacote → arquivo original, licença CC0, comando de conversão) e a entrada no
  `LICENSES.md`.
- [ ] **Passo 4:** commit `chore(web): amostras CC0 da Kenney para os sons frequentes`.

### Tarefa 2: o motor (banco, variação, reverberação)

**Arquivos:**
- Criar: `packages/web/src/sound/bank.ts`, `packages/web/src/sound/space.ts`
- Modificar: `packages/web/src/sound/synth.ts`
- Testar: `packages/web/test/model/synth.test.ts`, criar `packages/web/test/model/sound-bank.test.ts`

**Interfaces:**
- Produz:
  - `type BankName = 'voo' | 'assenta' | 'leque' | 'vira' | 'embaralha' | 'racha' | 'pano' | 'baque-leve' | 'baque-medio' | 'baque-forte' | 'toque' | 'roca'`
  - `interface SampleBank { pick(name: BankName): AudioBuffer | null }`: sorteia, sem repetir a última do mesmo banco (com uma só,
    devolve ela); `null` se o banco não tem nada.
  - `createBank(buffers: Partial<Record<BankName, AudioBuffer[]>>, random?: () => number): SampleBank`
  - `loadBank(ctx: BaseAudioContext, urls: Record<string, string>): Promise<SampleBank>`: agrupa as URLs pelo nome do arquivo
    (`<banco>-<nn>.wav`) e decodifica tudo em paralelo. Um arquivo que falha fica de fora (`Promise.allSettled`).
  - `bankUrls(): Record<string, string>`: o `import.meta.glob('./samples/*.wav', { query: '?url', import: 'default', eager: true })`.
  - `createSpace(ctx: BaseAudioContext): { input: AudioNode }`: o `ConvolverNode` com resposta gerada (2 canais, 1,8 s, ruído com
    decaimento exponencial e passa-baixas de um polo a ~3,5 kHz), ligado à saída que recebe.
  - No `synth.ts`: `interface SampleSpec { bank: BankName; at?: number; peak: number; rate?: number; lowpass?: number }` e o bloco
    `sample(spec)` em `Voices`; cada receita declara o envio em `SEND: Record<Cue, number>`.
  - `createSynth(ctx, options?: { bank?: SampleBank; random?: () => number })`. O default do módulo continua `createSynth`. O
    `browserSoundDeps.loadSynth` cria o sintetizador na hora e, em seguida, `loadBank(ctx, bankUrls())`, entregando o banco por
    `synth.setBank(bank)`.

- [ ] **Passo 1: testes que falham** (no `sound-bank.test.ts`):
  - `pick não repete a última amostra do banco`: com 3 buffers e `random` fixo que sorteia sempre o índice 0, duas chamadas seguidas
    devolvem buffers diferentes.
  - `pick com uma amostra só devolve ela sempre`.
  - `pick de banco vazio devolve null`.
  - `loadBank deixa de fora o arquivo que não decodifica`: com um `decodeAudioData` falso que recusa um dos dois `voo-*.wav`, `pick('voo')`
    devolve o outro.
- [ ] **Passo 2:** `pnpm --filter @coringa/web exec vitest run test/model/sound-bank.test.ts` falha (módulo não existe).
- [ ] **Passo 3:** implementar `bank.ts`.
- [ ] **Passo 4: testes que falham** (no `synth.test.ts`; o contexto falso ganha `createConvolver`, `FakeBufferSource.playbackRate` e um banco
  falso de `FakeBuffer`):
  - `sem banco, a pista toca só a síntese e nada lança` (todas as pistas).
  - `com banco, carta toca amostra do voo no começo e do assenta no pouso` (fontes de buffer com `buffer` vindo do banco, nos instantes 0 e
    `(recoilMs + landAfterMs)/1000`).
  - `a variação muda altura, não o instante`: com `random` diferentes, os `startedAt` são iguais e as frequências ou `playbackRate` diferem.
  - `a reverberação é uma só, e o limitador fica depois dela`: um `FakeConvolver` criado no `createSynth`; todo caminho até o destino
    passa pelo limitador.
  - `cut() zera o seco e o envio da pista`.
  - Ajustar `nenhuma voz passa de 0,35 nos frequentes` (`carta`, `pouso`, `compra`, `momento`, `quebra`, `fita`, `embaralhar`,
    `descarte`, `ui-foco`, `ui-clique`) e manter os de hoje (≤ 0,5; `cura` ≤ 0,14; tempos das cenas).
- [ ] **Passo 5:** rodar, ver falhar.
- [ ] **Passo 6:** implementar `space.ts` e as mudanças do `synth.ts`: a cadeia por pista (`bus` → `master` e `bus` → `send` (ganho
  `SEND[cue]`) → `space.input` → `master`), o bloco `sample`, a variação por pista (um fator de altura e um de volume sorteados uma
  vez por `play`, aplicados a todas as vozes) e o `setBank`.
- [ ] **Passo 7:** `pnpm --filter @coringa/web exec vitest run test/model` passa.
- [ ] **Passo 8:** commit `feat(web): banco de amostras, variação e reverberação no sintetizador`.

### Tarefa 3: as pistas refeitas e as novas

**Arquivos:**
- Modificar: `packages/web/src/model/sound.ts`, `packages/web/src/sound/synth.ts`
- Testar: `packages/web/test/model/sound.test.ts`, `packages/web/test/model/synth.test.ts`

**Interfaces:**
- Consome: `sample`, `SEND` e `BankName` da tarefa 2.
- Produz: `Cue` ganha `'embaralhar' | 'descarte' | 'mausoleu' | 'ui-foco' | 'ui-clique'`.

- [ ] **Passo 1: testes que falham** (no `sound.test.ts`):
  - `DeckReshuffled → embaralhar`.
  - `HandLimitPenalty com cartas, InitiativeCapPenalty e BuffRemoved → descarte`; `HandLimitPenalty sem cartas → null`.
  - `MausoleumActivated → mausoleu`.
  - `CardsRemovedFromRow ATK continua null`.
- [ ] **Passo 2:** rodar, ver falhar.
- [ ] **Passo 3:** `cueOf` com os casos novos; `ALL_CUES` do `synth.test.ts` ganha as cinco pistas.
- [ ] **Passo 4:** as receitas, conforme a tabela do spec §5.4. Envios (`SEND`): frequentes 0,04 a 0,08; golpes 0,1; `vez` e `cura`
  0,15; cenas 0,25; `mausoleu`, `ressurreicao` e `abertura-titulo` 0,4; `ui-foco` e `ui-clique` 0. Duração: `embaralhar` ≤ 0,6 s,
  `mausoleu` ≤ 1,2 s (entra no `LONG` do teste), o resto como hoje. `ui-foco` ≤ 0,12 de pico; `ui-clique` ≤ 0,2.
- [ ] **Passo 5:** `pnpm --filter @coringa/web exec vitest run test/model` passa.
- [ ] **Passo 6:** commit `feat(web): sons frequentes com amostras e os sons de embaralhar, descarte e Mausoléu`.

### Tarefa 4: os sons de interface

**Arquivos:**
- Criar: `packages/web/src/ui/ui-sounds.ts`
- Modificar: `packages/web/src/app/App.tsx` (um `useEffect` ao lado do `sound.attach(document)`)
- Testar: criar `packages/web/test/ui/ui-sounds.test.ts`

**Interfaces:**
- Consome: `SoundApi` (`ui/sound-context.ts`).
- Produz: `attachUiSounds(target: Document, sound: Pick<SoundApi, 'play'>, now?: () => number): () => void`.
  - `ui-foco`: `pointerover` (só `pointerType === 'mouse'`) ou `focusin` logo depois de um `keydown` de Tab (≤ 100 ms), quando o alvo
    está dentro de `[data-mao] [data-card-id]` ou é um `.carimbo-botao` sem `disabled`. Intervalo mínimo de 80 ms; o mesmo elemento só
    soa de novo depois de o ponteiro sair dele.
  - `ui-clique`: `click` num `button` sem `disabled` e sem `aria-disabled` (o barrado não clica), fora de `[data-mao]` (a carta
    jogada já tem a `carta`).

- [ ] **Passo 1: testes que falham:**
  - `foco do mouse num botão de jogada toca ui-foco`.
  - `foco por código não toca` (`element.focus()` sem Tab antes).
  - `Tab e foco tocam`.
  - `varrer cinco cartas em 50 ms toca uma vez só`.
  - `voltar ao mesmo elemento sem sair não toca de novo`.
  - `clique em botão toca ui-clique; em botão desabilitado ou barrado, não`.
- [ ] **Passo 2:** rodar, ver falhar.
- [ ] **Passo 3:** implementar e ligar no `App`.
- [ ] **Passo 4:** `pnpm --filter @coringa/web exec vitest run test/ui/ui-sounds.test.ts test/ui/app.test.tsx` passa.
- [ ] **Passo 5:** commit `feat(web): sons de foco e clique na interface`.

### Tarefa 5: a página de audição

**Arquivos:**
- Criar: `packages/web/sons.html`, `packages/web/src/dev/audicao.tsx`

**Interfaces:**
- Consome: `createSynth`, `loadBank`, `bankUrls`, `Cue`.
- A página fica fora do build: o Vite só empacota o `index.html` (não entra no `rollupOptions.input`). No `pnpm dev:web`, ela abre em
  `http://localhost:5173/sons.html`.
- Uma linha por `Cue` com "tocar", "10× (350 ms)" e a chave "com amostras". Sem gesto, nada soa: o `AudioContext` nasce no primeiro clique.

- [ ] **Passo 1:** implementar; conferir no navegador que a página abre, toca sem erro no console, e que `pnpm --filter @coringa/web build`
  não gera `sons` no `dist`.
- [ ] **Passo 2:** commit `chore(web): página de audição dos sons (só desenvolvimento)`.

### Tarefa 6: verificação

- [ ] `pnpm check` passa (lint, typecheck, testes de todos os pacotes).
- [ ] `pnpm --filter @coringa/web smoke`: JavaScript inicial ≤ 205 KB gzip, e o chunk inicial não contém `samples/`.
- [ ] `pnpm e2e` com `e2e/sound.spec.ts` e `e2e/abertura.spec.ts` verdes.
- [ ] Uma partida de treino no navegador (`/treino?semente=som&nivel=medio`): sem erro no console, e as requisições dos WAV só depois do
  primeiro gesto.
- [ ] PR para a `main`, com a lista das amostras e o pedido de audição ao autor em `/sons.html`.
