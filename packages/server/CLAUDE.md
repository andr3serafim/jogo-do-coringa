# packages/server

- `src/core` é puro (roda no Node): nada de `cloudflare:*`, relógio ou sorteio próprio (`now` e `randomBytes` por parâmetro). `src/worker` é fino.
- `pnpm dev:server` sobe o `wrangler dev`. Deploy (`pnpm deploy:server`) é manual: o Claude faz só quando o autor pedir, nunca por conta própria. **Nunca** `pnpm deploy`.
- `E2E_SEED` no `wrangler.jsonc` fica vazia; só o Playwright a preenche.
- Mudou a forma do `GameState` ou o sentido de uma regra a ponto de estado antigo não servir: suba `STATE_SCHEMA` (`src/core/timers.ts`).
- `worker-configuration.d.ts` é gerado pelo `typecheck`, fora do git.
- Windows: worktree em caminho curto (o `workerd.exe` precisa caber em 260 caracteres).
- A fila da busca casual (`Queue`) é um objeto global: o teste que abre um socket nela precisa fechá-lo, senão ele pareia com o teste seguinte.
- Apelido, IP, localidade e id do navegador nunca vão a log, storage da fila ou contador; a localidade também não entra na sala.
- `STATS_TOKEN` (contadores em `/api/queue/stats`) só por `wrangler secret put`: nunca em arquivo nem como `var` no `wrangler.jsonc`.
