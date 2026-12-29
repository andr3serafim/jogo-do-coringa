# Licenças de terceiros da web

A arte do jogo (o Coringa, os naipes, as cenas e as texturas) é original, feita para o projeto (spec §10.6).
Esta lista cobre o que vem de fora e vai para o `dist`.

## Fontes

As três são servidas pelo próprio site, só com o subconjunto latino: o Vite copia os arquivos do pacote para o
`dist` (nada do Google em tempo de execução). O texto da licença fica ao lado da fonte, no arquivo `LICENSE` de
cada pacote.

| Fonte | Pacote | Versão | Licença | Arquivo da licença | O que vai para o `dist` |
|---|---|---|---|---|---|
| Alfa Slab One (tipo de madeira: títulos, botões, valor das cartas) | `@fontsource/alfa-slab-one` | 5.3.0 (fonte v21) | SIL Open Font License 1.1 | `node_modules/@fontsource/alfa-slab-one/LICENSE` | `alfa-slab-one-latin-400-normal.woff2` e o `.woff` de reserva, pelo `latin.css` do pacote |
| Archivo, variável (texto e números de jogo) | `@fontsource-variable/archivo` | 5.3.0 (fonte v25) | SIL Open Font License 1.1 | `node_modules/@fontsource-variable/archivo/LICENSE` | `archivo-latin-wdth-normal.woff2` (eixos de peso e de largura), pelo `src/fonts.css` |
| Cinzel, peso 900 (o valor das cartas com arte) | `@fontsource/cinzel` | 5.3.0 | SIL Open Font License 1.1 | `node_modules/@fontsource/cinzel/LICENSE` | `cinzel-latin-900-normal.woff2` e o `.woff` de reserva, pelo `latin-900.css` do pacote, num CSS de chunk (fora do CSS inicial: só chega com um deck ou uma raça com arte) |

- **Alfa Slab One:** Copyright 2016 The Alfa Slab One Project Authors (http://www.jmsole.cl | info@jmsole.cl),
  com o nome reservado (*Reserved Font Name*) "Alfa Slab". O arquivo vai sem modificação nossa, com o nome original.
- **Archivo:** Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo).
- **Cinzel:** Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel). O arquivo vai sem modificação nossa,
  com o nome original. A logo "LUSACAN productions" (`scripts/lusacan-shapes.ts` e `src/assets/lusacan/`, fora do jogo) usa os
  contornos das letras da Cinzel (pesos 600 e 500) como traçado: é arte feita com a fonte, que a SIL OFL permite, e não a fonte.
- A versão do pacote vem do `pnpm-lock.yaml`; ao atualizar um pacote de fonte, atualize esta tabela.

## Sons

Os sons são sintetizados em código (`src/sound/synth.ts`), com uma camada de amostras gravadas nos sons frequentes
(`src/sound/samples/`). As amostras vêm de Kenney Vleugels (kenney.nl), pacotes Casino Audio 1.1, Impact Sounds e RPG Audio, em **CC0 1.0** (domínio público): uso comercial livre, sem atribuição obrigatória. Foram recortadas e normalizadas
por nós; a tabela arquivo → original está em `src/sound/samples/LEIAME.md`.

## Bandeiras

As bandeiras da busca de oponente (`public/bandeiras/`) vêm do pacote `country-flag-icons` 1.6.20 (formato 3×2), de @catamphetamine, sob a
licença **MIT**, cujo texto acompanha os arquivos em `public/bandeiras/LICENSE.txt`. Foram copiadas sem modificação, só com o nome em
minúsculas; o pacote não é dependência do projeto.

## Música

O Baião do Coringa (`menu.m4a`) e a Jiga do Bobo (`jiga.m4a`) são originais, compostos para o jogo (`scripts/musica/temas.py`). Foram gravados com os
instrumentos da FluidR3_GM (Copyright © 2000-2002, 2008 Frank Wen; Copyright © 2008 Toby Smithe), sob a licença **MIT**; o banco de sons não vai para o
`dist`, só a gravação.

`calma.m4a` e `batalha.m4a` (`src/sound/music/`) são de RandomMind (OpenGameArt): "Medieval: The Old Tower Inn" e
"Medieval: Battle", em **CC0 1.0** (domínio público): uso comercial livre, sem atribuição obrigatória. Foram recortadas (o loop da
batalha), normalizadas e convertidas para AAC por nós; a origem e o tratamento de cada arquivo estão em `src/sound/music/LEIAME.md`.
