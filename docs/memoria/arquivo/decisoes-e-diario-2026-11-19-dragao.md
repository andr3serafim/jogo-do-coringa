# O vídeo do dragão como logo LUSACAN (2026-11-19): decisões e diário

Tirado da branch `feat/intro-dragao-frente` (último commit `bc199c0`) antes de ela ser apagada, a pedido do autor (`decisoes.md`
2026-12-02 (34)). A ideia perdeu o objeto em 2026-11-19 (6) (a abertura sem a logo LUSACAN). As entradas estão como eram na branch.

## Decisões

### 2026-11-19 (2): o vídeo do dragão vira a logo LUSACAN (substitui a leitura "o vídeo é referência, não peça" de 2026-11-19 (1))

Ele perguntou:

> É possível substituir a intro da logo lusacan productions por esse vídeo em anexo?

O vídeo é o mesmo de 2026-11-19 (1). O Claude achou nele a credencial C2PA "Created by Google Generative AI", com a marca d'água
SynthID (gerado no Veo), e mediu: 3,92 s, 1920 × 1080, H.264 com uma faixa de áudio AAC, 2,6 MB, o índice (`moov`) no fim do arquivo; o
brilho médio fica entre 0,19 e 0,24 do começo ao fim (sem flash). Às quatro perguntas do Claude, respondeu:

> Direitos (gerou e pode publicar?): "gostaria de publicar essa intro para ver como fica, mas quero que faça medição de impacto de rede,
> desempenho, se necessário otimize o video para deixar mais leve e não tão pesado."
>
> Retrato: "Versão 9:16 (Recomendado)"
>
> FFmpeg: "Pode instalar (Recomendado)"
>
> Prévia HyperFrames apagada sem commit: "Sim, abandonar"

**Leitura:**
- **O vídeo entra no jogo** no lugar da logo desenhada por código (o voo do `dragon-flight.ts` e o `LusacanLogo.tsx`); substitui a leitura de
  2026-11-19 (1) de que ele seria só referência e ficaria fora do git. **[I]** Ele não disse com essas palavras que gerou o vídeo; a
  credencial C2PA aponta o Veo, e ele pediu para publicar. O `packages/web/LICENSES.md` passa a citar a origem (gerado por IA, Google Veo).
- **"Publicar para ver como fica" [I]:** no jogo, numa branch, para ele ver (dev server e fotos); o deploy continua sendo só dele (ou a pedido
  explícito), e o merge, com o "sim" dele.
- **Peso e desempenho:** medir a rede e o desempenho antes e depois; otimizar com o FFmpeg (instalação liberada): menor resolução, sem
  áudio (o som segue o sintetizador), o índice no começo (`+faststart`).
- **Celular em pé:** uma versão 9:16 que ele gera no Veo; o jogo escolhe pela orientação da tela. Até ela chegar, o 16:9 inteiro numa faixa
  no meio, com o fundo na cor do céu.
- **A prévia HyperFrames sai:** os arquivos que ele apagou (`LEIAME.md`, `dragao-frente.ts`, `gerar-prototipo.ts`) vão num commit; o resto
  da pasta (`prototipo/`, `quadros/`) não foi perguntado e fica até ele dizer.

---

### 2026-11-19 (1): a abertura LUSACAN como o vídeo de referência (o dragão de frente), com prévia antes

Ele mandou um vídeo de referência (3,9 s, 1920 × 1080, feito fora do projeto e fora do repositório: um dragão roxo pintado entra pelo canto
de cima à direita, circula a lua cheia entre nuvens e pousa de frente, simétrico, de asas abertas diante dela; "LUSACAN" e
"PRODUCTIONS" surgem aos ~2,5 s) e pediu:

> melhore a exibição da intro Lusacan Productions; vou enviar um video de referencia.
>
> quero visualizar antes de implementar

Às duas perguntas do Claude, respondeu:

> Pose final: "De frente (Recomendado)"
>
> Duração: "Logo ~3 s, cartas mais curtas (Recomendado)"

**Leitura:**
- **O vídeo é referência, não peça:** vale a regra da arte original (spec §10.6) e a de 2026-11-17 (3). O dragão segue vetor desenhado por
  código, sem decalque de quadro; o vídeo e os quadros dele não entram no git (o repositório é público e a origem do vídeo não é do projeto).
- **A marca muda:** o dragão termina de frente e simétrico (sai o de perfil de 2026-11-17 (3)); os SVG da logo, o gerador e o `LEIAME.md`
  mudam junto quando for implementado.
- **[I]** Do vídeo vêm também o céu (nuvens em volta da lua, desenhadas por código), a lua grande com halo e a coreografia: entra pelo
  alto à direita, contorna a lua, pousa de frente e abre as asas; o nome sobe por baixo.
- **O tempo:** a logo passa de ~2,15 s para ~3 s; a parte das cartas e do título encolhe, e a abertura segue abaixo do teto de 6 s da capa ao menu.
- **Primeiro a prévia** (HyperFrames, em `docs/superpowers/specs/2026-11-19-intro-lusacan/`); o código do jogo só muda depois que ele a vir.

---


## Diário

### 2026-11-19 (2): o vídeo do dragão como logo LUSACAN: decisão, otimização e medição

- **Pedido** (`decisoes.md` 2026-11-19 (2)): trocar a logo LUSACAN pelo vídeo do autor, medindo rede e desempenho e otimizando; versão
  9:16 para o celular em pé (ele gera); a prévia HyperFrames abandonada.
- **Feito** (branch `feat/intro-dragao-frente`): a decisão e o estado (`0a29cf4`, que também apaga os três arquivos da prévia que ele
  apagou); o FFmpeg 9.0.2 instalado pelo winget; as variantes e a medição em `notas/medicao-video-intro.md`. Escolhida a H.264 720p CRF
  27 sem áudio e com `+faststart` (557 KB; no 3G com CPU 4×, primeiro quadro em 0,66 s, sem travar). Nada do código do jogo mudou.
- **Armadilhas:**
  - O Chromium do Playwright não toca H.264: medir com `channel: 'msedge'`.
  - O Edge do Playwright às vezes trava no `browser.close()` (e o `page.setContent` com `file://` não carrega mídia): abrir uma página
    `.html` ao lado do arquivo, ou servir por HTTP, e encerrar o processo com prazo.
  - O FFmpeg do winget só entra no `PATH` de um shell novo; o binário fica em
    `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_*\ffmpeg-9.0.2-full_build\bin`.
  - O VMAF do AV1 em WebM sai ~65 em qualquer CRF (medição, não compressão); ficou de fora.
- **Ficou:** o porte para o jogo (a lista no `estado.md`) e a versão 9:16 do autor.

---

### 2026-11-19 (1): a prévia da abertura LUSACAN nova (o dragão de frente)

- **Pedido** (`decisoes.md` 2026-11-19 (1)): melhorar a abertura LUSACAN a partir de um vídeo de referência do autor, vendo antes de
  implementar. Ele escolheu o dragão de frente e a logo com ~3 s (as cartas encolhem).
- **Feito** (branch `feat/intro-dragao-frente`): a prévia HyperFrames em `docs/superpowers/specs/2026-11-19-intro-lusacan/`, com o
  gerador (`gerar-prototipo.ts`), o dragão de frente (`dragao-frente.ts`), o projeto (`prototipo/`) e as folhas de quadros. O
  `hyperframes check` passa (só o aviso de não ter som).
- **Armadilhas:**
  - O `svgOrigin` do GSAP desloca peças que mudam de escala: a prévia anima o atributo `transform` do SVG (a string inteira), que
    é também o que o jogo faz.
  - O giro positivo levanta a ponta da asa esquerda (o y cresce para baixo).
  - Sem FFmpeg na máquina, não há render em MP4; o `snapshot` funciona.
  - O vídeo de referência fica fora do git.
- **Ficou:** a opinião do autor sobre a prévia, e só depois o porte para o jogo (a lista está no `estado.md`).

---

