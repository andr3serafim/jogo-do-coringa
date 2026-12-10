# Música de fundo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tocar a faixa calma em loop durante a partida e trocar para a de batalha quando a vida mostrada de alguém cai abaixo de 10%.

**Architecture:** Regra pura em `model/music.ts`; tocador Web Audio num chunk tardio (`sound/music.ts`); o `SoundController` guarda o
pedido e só carrega o tocador com contexto tocando; a mesa (`MatchMusic`, dentro do `Stage`) pede o clima a cada batida.

**Tech Stack:** TypeScript, React 19, Web Audio, Vitest, Vite (`import.meta.glob`).

**Spec:** `docs/superpowers/specs/2026-12-10-musica-de-fundo-design.md`

## Global Constraints

- Textos em pt-BR, identificadores em inglês; imports relativos com `.ts`/`.tsx`.
- JavaScript inicial ≤ 205 KB gzip: `sound/music.ts` e as URLs `.m4a` só por `import()`.
- A música nunca derruba nada: falha de rede ou de `decodeAudioData` é engolida, em silêncio.
- Limites: tensa com vida < 10% de `config.hp`; volta à calma só com todas ≥ 15%. Transição 2 s; apagar 1,5 s.
- Só CC0, com a origem no `LEIAME.md` da pasta `music/` e no `LICENSES.md`.

## Review Focus

- Mesa aberta antes de qualquer gesto (link direto do treino): a música começa no primeiro gesto, sem precisar de outra troca.
- Chave "Som" desligada e religada no meio da partida: a música volta no clima certo.
- Troca rápida calma → tensa → calma antes de a faixa carregar: toca só a última pedida, nunca as duas.
- Sair da mesa no meio da transição: nada continua tocando.
- Navegador que não decodifica AAC: silêncio, sem erro no console.

---

### Task 1: Regra do clima (`model/music.ts`)

**Files:** Create `src/model/music.ts`; Test `test/model/music.test.ts`.

**Produces:** `type Mood = 'calma' | 'tensa'`; `nextMood(prev: Mood, lives: readonly number[], max: number): Mood`;
`shownLife(hp: number, life: { playing: boolean; done: number; step: number; total: number }): number`.

- [ ] Testes: 500 de vida → calma; 49 → tensa; 50 → calma; tensa com 60 (< 75) → segue tensa; tensa com 75 → calma; `shownLife`
  parado devolve `hp`; tocando devolve `hp − total + done + step`, nunca abaixo de 0.
- [ ] Implementar e rodar `pnpm --filter @coringa/web exec vitest run test/model/music.test.ts`.

### Task 2: Controlador (`sound/controller.ts`, `ui/sound-context.ts`)

**Produces:** `Music { setMood(mood: Mood | null): void; duck(): void }`; `SoundControllerDeps.loadMusic?(ctx): Promise<Music>`;
`SoundController.music(mood: Mood | null)`, `SoundController.setMusicEnabled(on: boolean)`; `SoundApi` ganha os dois.

- [ ] Testes: sem gesto não carrega; com gesto e `music('calma')` carrega uma vez e chama `setMood('calma')`; música desligada ou
  som desligado → `setMood(null)`; religar devolve o clima; `play` das pistas fortes chama `duck`; `music(null)` sem tocador não carrega.
- [ ] Implementar; ajustar os `SoundApi` falsos dos testes.

### Task 3: Tocador (`sound/music.ts`) e as faixas

**Files:** Create `src/sound/music.ts`, `src/sound/music/{calma,batalha}.m4a`, `src/sound/music/LEIAME.md`; Modify `LICENSES.md`.

- [ ] Testes com contexto falso: `setMood('calma')` busca e decodifica e começa uma fonte em loop; `tensa` abaixa a calma e começa a
  batalha; pedidos seguidos antes do carregamento tocam só o último; decodificação recusada não lança; `null` apaga e para.
- [ ] Implementar (saída própria com volume fixo e um ganho de `duck`).

### Task 4: Preferência e mesa

**Files:** `model/storage.ts` (`Prefs.music`), `model/copy.ts` (`MUSIC_LABEL = 'Música'`), `ui/screens/Options.tsx`,
`ui/table/GameMenu.tsx`, `ui/table/PlayTable.tsx` (`MatchMusic`).

- [ ] Testes de UI: a mesa pede `calma` ao abrir, `tensa` com a vida baixa, `null` no fim da partida e ao desmontar; a chave
  "Música" grava a preferência e chama `setMusicEnabled`.
- [ ] Implementar; `pnpm check`; conferir no navegador (treino) e o tamanho decodificado das faixas.
