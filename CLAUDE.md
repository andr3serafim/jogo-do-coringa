# Jogo do Coringa — regras do repositório

Monorepo pnpm: `packages/{engine,protocol,sim,server,web}`. Regras de cada pacote em `packages/web/CLAUDE.md` e `packages/server/CLAUDE.md`. Design e porquês: `docs/superpowers/specs/`.

O repositório é público: nada de dado pessoal, e-mail, token ou segredo.

## Portão de testes

- **Só com aval do autor:** `pnpm check`, `pnpm e2e`, o rótulo `testar` num PR e o disparo manual da CI. Sem pedido dele, não rode nem sugira como passo obrigatório; testes pontuais do que mudou podem.
- Hooks: só documentação não roda nada; com código, o pre-commit roda lint, typecheck e testes relacionados, e o pre-push lint e typecheck. **Nunca** os pule (`--no-verify`, `SKIP_SIMPLE_GIT_HOOKS=1`) sem pedido dele; se falharem, corrija a causa.
- CI: `check` e `e2e` só rodam com o rótulo `testar` ou disparo manual; sem isso saem pulados e o merge libera. Verde não significa testado.
- Branch própria com PR para a `main`.
- Mesclado o PR, apague o worktree na mesma sessão (`git worktree remove`, `prune`, branch local, pastas que sobrarem). Antes: `git status` limpo, sem stash, PR mesclado com a ponta igual à da branch (com squash, confira pelo PR).
- `pnpm sim:calibrate` e `pnpm sim:dificil` são jobs longos, à parte. Mudou bot, `eval` ou motor: proponha remedir (`sim:dificil --ajuste "<o que mudou>"`; mudou regra: `--recomecar`).

## Node puro, sem bundler

Tudo menos `packages/web` roda direto no Node ≥ 24.2:

- Imports relativos terminam em `.ts`; import de tipo usa `import type` ou `type` inline.
- Só sintaxe apagável: nada de `enum`, `namespace` ou parameter properties.
- **Nunca** `--preserve-symlinks` (o type stripping dos pacotes do workspace depende do caminho real).

## Partidas de referência

- Replays em `packages/engine/test/fixtures/golden-replays.json`; regravar: `pnpm --filter @coringa/sim record-golden`.
- Mudou o resultado de uma partida: revise o diff dos snapshots, aceite com `pnpm --filter @coringa/engine exec vitest run -u`, suba `RULES_VERSION` (`engine/src/version.ts`), registre o digest em `RULES_DIGESTS` (`engine/test/rules-version.test.ts`) e diga no commit qual regra mudou.

## Idioma

Mensagens, comentários e textos do jogo em pt-BR; identificadores em inglês.
