# Amostras dos sons

As gravações que dão corpo aos sons frequentes (spec `docs/superpowers/specs/2026-12-09-sons-premium-design.md`). Cada arquivo é
`<banco>-<nn>.wav`: o banco é o gesto (`voo`, `assenta`, `baque-forte`...) e o sintetizador sorteia uma variação dele a cada toque, sem
repetir a última (`src/sound/bank.ts`). Entram por `import.meta.glob` no chunk tardio do som, depois do primeiro gesto.

## Origem e licença

Todas vêm de pacotes de **Kenney Vleugels (kenney.nl)**, em **CC0 1.0** (domínio público,
https://creativecommons.org/publicdomain/zero/1.0/): uso comercial livre, sem atribuição obrigatória. Os pacotes usados: Casino Audio 1.1,
Impact Sounds e RPG Audio. Os zips originais não entram no repositório.

## Conversão

Em `packages/web`: `node scripts/sons/converter-amostras.ts <pasta com os zips extraídos> src/sound/samples` (pede o `ffmpeg`): recorta do ataque (5% do
pico, menos 5 ms), corta no comprimento, aplica fade de entrada de 3 ms e de saída, normaliza o pico a −1 dBFS e grava WAV 16 bits mono
44,1 kHz. A tabela de escolha fica no próprio script. Escolhemos amostras com o pico logo no começo para tudo o que bate (assentar,
golpes, quebra, clique): o impacto cai no quadro da animação.

| Arquivo | Pacote | Original | Início | Comprimento |
|---|---|---|---|---|
| `voo-01.wav` | casino-audio | `card-slide-1.ogg` | 0.137 s | 0.34 s |
| `voo-02.wav` | casino-audio | `card-slide-2.ogg` | 0.046 s | 0.4 s |
| `voo-03.wav` | casino-audio | `card-slide-3.ogg` | 0.063 s | 0.4 s |
| `voo-04.wav` | casino-audio | `card-slide-5.ogg` | 0.103 s | 0.4 s |
| `assenta-01.wav` | casino-audio | `card-shove-1.ogg` | 0.112 s | 0.35 s |
| `assenta-02.wav` | casino-audio | `card-shove-2.ogg` | 0.203 s | 0.35 s |
| `assenta-03.wav` | casino-audio | `card-shove-3.ogg` | 0.116 s | 0.35 s |
| `assenta-04.wav` | casino-audio | `card-shove-4.ogg` | 0.198 s | 0.35 s |
| `assenta-05.wav` | casino-audio | `card-place-1.ogg` | 0.120 s | 0.35 s |
| `leque-01.wav` | casino-audio | `card-slide-4.ogg` | 0.020 s | 0.2 s |
| `leque-02.wav` | casino-audio | `card-slide-6.ogg` | 0.135 s | 0.2 s |
| `leque-03.wav` | casino-audio | `card-slide-8.ogg` | 0.221 s | 0.2 s |
| `vira-01.wav` | rpg-audio | `bookFlip2.ogg` | 0.032 s | 0.3 s |
| `vira-02.wav` | rpg-audio | `bookFlip3.ogg` | 0.026 s | 0.2 s |
| `embaralha-01.wav` | casino-audio | `card-shuffle.ogg` | 0.129 s | 0.6 s |
| `embaralha-02.wav` | casino-audio | `card-shuffle.ogg` | 1.329 s | 0.6 s |
| `racha-01.wav` | impact-sounds | `impactPlank_medium_000.ogg` | 0.000 s | 0.35 s |
| `racha-02.wav` | impact-sounds | `impactPlank_medium_002.ogg` | 0.000 s | 0.35 s |
| `racha-03.wav` | impact-sounds | `impactPlank_medium_004.ogg` | 0.000 s | 0.35 s |
| `pano-01.wav` | rpg-audio | `cloth1.ogg` | 0.074 s | 0.35 s |
| `pano-02.wav` | rpg-audio | `cloth2.ogg` | 0.064 s | 0.3 s |
| `pano-03.wav` | rpg-audio | `cloth4.ogg` | 0.014 s | 0.3 s |
| `pano-04.wav` | rpg-audio | `clothBelt2.ogg` | 0.060 s | 0.35 s |
| `baque-leve-01.wav` | impact-sounds | `impactSoft_medium_001.ogg` | 0.000 s | 0.18 s |
| `baque-leve-02.wav` | impact-sounds | `impactSoft_medium_002.ogg` | 0.000 s | 0.14 s |
| `baque-leve-03.wav` | impact-sounds | `impactSoft_medium_004.ogg` | 0.000 s | 0.14 s |
| `baque-medio-01.wav` | impact-sounds | `impactPunch_medium_000.ogg` | 0.000 s | 0.28 s |
| `baque-medio-02.wav` | impact-sounds | `impactPunch_medium_001.ogg` | 0.000 s | 0.26 s |
| `baque-medio-03.wav` | impact-sounds | `impactPunch_medium_003.ogg` | 0.001 s | 0.29 s |
| `baque-forte-01.wav` | impact-sounds | `impactPunch_heavy_001.ogg` | 0.007 s | 0.41 s |
| `baque-forte-02.wav` | impact-sounds | `impactPunch_heavy_002.ogg` | 0.004 s | 0.36 s |
| `baque-forte-03.wav` | impact-sounds | `impactPunch_heavy_003.ogg` | 0.005 s | 0.36 s |
| `toque-01.wav` | impact-sounds | `impactWood_light_000.ogg` | 0.000 s | 0.12 s |
| `toque-02.wav` | impact-sounds | `impactWood_light_001.ogg` | 0.000 s | 0.12 s |
| `toque-03.wav` | impact-sounds | `impactWood_light_002.ogg` | 0.000 s | 0.12 s |
| `toque-04.wav` | impact-sounds | `impactWood_light_003.ogg` | 0.000 s | 0.12 s |
| `roca-01.wav` | casino-audio | `card-slide-2.ogg` | 0.046 s | 0.09 s |
| `roca-02.wav` | casino-audio | `card-slide-3.ogg` | 0.063 s | 0.09 s |
| `roca-03.wav` | casino-audio | `card-slide-5.ogg` | 0.103 s | 0.09 s |
