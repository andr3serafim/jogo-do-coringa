# A música de fundo

As duas faixas da partida (spec `docs/superpowers/specs/2026-12-10-musica-de-fundo-design.md`). Ambas de **RandomMind**, no OpenGameArt,
em **CC0 1.0** (domínio público): uso comercial livre, sem atribuição obrigatória (o autor agradece o crédito). A licença foi conferida na
página de cada faixa em 2026-12-10.

| Arquivo | Original | Página | O que fizemos |
|---|---|---|---|
| `calma.m4a` | "Medieval: The Old Tower Inn", `Loop_The_Old_Tower_Inn.wav` (a versão em loop do próprio autor) | https://opengameart.org/content/medieval-the-old-tower-inn | a emenda suavizada (abaixo), −0,6 dB (−18 LUFS integrados) e AAC 128 kb/s |
| `batalha.m4a` | "Medieval: Battle", `battle.wav` | https://opengameart.org/content/medieval-battle | o loop (abaixo), −10,4 dB (−18 LUFS) e AAC 128 kb/s |

## A emenda da calma

O loop do autor salta na volta (a última amostra em 0,23, a primeira em −0,07): um estalo a cada 50 s. A volta ganhou uma mistura de 15 ms
(662 amostras): o loop começa na amostra 662 e as últimas 662 somam o fim descendo com o começo subindo (`acrossfade`). O loop fica 15 ms
mais curto (2 202 194 amostras), e a emenda passa a ter o passo natural da música naquele ponto.

```sh
ffmpeg -i Loop_The_Old_Tower_Inn.wav -filter_complex "\
[0:a]atrim=start_sample=662,asetpts=PTS-STARTPTS[a];\
[0:a]atrim=end_sample=662,asetpts=PTS-STARTPTS[b];\
[a][b]acrossfade=ns=662:c1=qsin:c2=qsin[out]" -map "[out]" -c:a pcm_s16le calma-loop.wav
ffmpeg -i calma-loop.wav -af volume=-0.6dB -c:a aac -b:a 128k -movflags +faststart calma.m4a
```

## O loop da batalha

A faixa original (2 min 3 s) não tem versão em loop. O trecho de 59,582 s a 109,296 s (49,714 s, o clímax) se repete no ritmo: o
envelope depois de 109,296 s é 97% igual ao depois de 59,582 s. A melodia muda, então a volta tem uma mistura de 0,5 s gravada no
arquivo: os primeiros 0,5 s do loop são o começo do trecho subindo (`qsin`) somado ao que vinha depois do fim descendo. O arquivo repete
sem emenda com o `loop` da fonte.

```sh
ffmpeg -i battle.wav -filter_complex "\
[0:a]atrim=start=59.582:end=60.082,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.5:curve=qsin[h];\
[0:a]atrim=start=109.296:end=109.796,asetpts=PTS-STARTPTS,afade=t=out:st=0:d=0.5:curve=qsin[t];\
[h][t]amix=inputs=2:normalize=0[x];\
[0:a]atrim=start=60.082:end=109.296,asetpts=PTS-STARTPTS[body];\
[x][body]concat=n=2:v=0:a=1[out]" -map "[out]" -c:a pcm_s16le batalha-loop.wav
ffmpeg -i batalha-loop.wav -af volume=-10.4dB -c:a aac -b:a 128k -movflags +faststart batalha.m4a
```

## Por que AAC em `.m4a`

O Safari não decodifica Ogg no `decodeAudioData`, e o WAV pesaria 8,8 MB por faixa. O contêiner MP4 guarda o atraso do codificador: a
decodificação devolve o número exato de amostras do original (2 202 194 na calma, 2 192 388 na batalha; conferido no Chromium), sem silêncio na emenda do loop.
