# Jogo do Coringa — regras do repositório

Monorepo pnpm: `packages/{engine,protocol,sim,server,web}`. Regras de cada pacote em `packages/web/CLAUDE.md` e `packages/server/CLAUDE.md`. Design e porquês: `docs/superpowers/specs/`.

O repositório é público: nada de dado pessoal, e-mail, token ou segredo.

## Portão de testes

- O rigor é proporcional (`scripts/check-level.ts`): só documentação não roda nada; só componentes, estilos e arte da web passam pelos hooks (lint, typecheck, testes relacionados), **sem** `pnpm check` à mão; regra, lógica, fluxo, servidor ou configuração pede `pnpm check` (o pre-push o roda). A CI roda tudo, sempre.
- **Nunca** `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Se falhar, corrija a causa.
- Branch própria com PR para a `main`; merge (squash ou fast-forward) só com os jobs `check` e `e2e` verdes na CI.
- Mesclado o PR, apague o worktree na mesma sessão (`git worktree remove`, `prune`, branch local, pastas que sobrarem). Antes: `git status` limpo, sem stash, PR mesclado com a ponta igual à da branch (com squash, confira pelo PR).
- `pnpm sim:calibrate` e `pnpm sim:dificil` são jobs à parte. Mudou bot, `eval` ou motor: remeça com `sim:dificil --ajuste "<o que mudou>"`; mudou regra: `--recomecar`.

## Node puro, sem bundler

Tudo menos `packages/web` roda direto no Node ≥ 24.2:

- Imports relativos terminam em `.ts`; import de tipo usa `import type` ou `type` inline.
- Só sintaxe apagável: nada de `enum`, `namespace` ou parameter properties.
- **Nunca** `--preserve-symlinks` (o type stripping dos pacotes do workspace depende do caminho real).

## Partidas de referência

- Replays em `packages/engine/test/fixtures/golden-replays.json`; regravar: `pnpm --filter @coringa/sim record-golden`.
- Mudou o resultado de uma partida: revise o diff dos snapshots, aceite com `pnpm --filter @coringa/engine exec vitest run -u`, suba `RULES_VERSION` (`engine/src/version.ts`), registre o digest em `RULES_DIGESTS` (`engine/test/rules-version.test.ts`) e diga no commit qual regra mudou.
- Subiu `RULES_VERSION`: suba também o `rulesVersion` de `packages/web/e2e/fixtures/{mausoleu,slot-da-sorte,efeitos}.json` (se as partidas seguem iguais); sem isso, o aviso de outra versão ocupa a tela e o E2E do Mausoléu a 390 px falha.

## Idioma

Mensagens, comentários e textos do jogo em pt-BR; identificadores em inglês.
