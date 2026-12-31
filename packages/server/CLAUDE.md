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
- A conta de quem joga (`SeatRecord.account`) vem do login conferido (`core/login.ts`; o que não vale é convidado, nunca erro) e só serve ao recibo e ao cartão (nível, apelido oficial, moldura e título, `seat_card`): nunca vai a mensagem, `info()`, log ou contador. `test/core/account.test.ts` confere.
- O nível, a moldura e o título (`SeatInfo`) só saem fora do lobby: na busca, ninguém pode recusar um adversário por ser forte nem pelo que usa. Campo novo do cartão entra na comparação do `setCard`, ou a troca nunca chega à cadeira. O cartão chega solto, em `waitUntil`, e nenhuma resposta espera por ele.
- `callBank` (`worker/bank.ts`) é a única porta para o banco: não lança, tem prazo e, da falha, devolve só o status e o código.
- A conta bloqueada (`worker/blocked.ts`) é a única pergunta ao banco que segura quem joga: criar, entrar, buscar e trocar de apelido esperam por ela, no
  máximo 1 s (`DOOR_TIMEOUT_MS`). Sem resposta, joga: banco fora não tranca ninguém. Só quem está na conta é perguntado, e quem já está numa partida a termina.
- Acesso (`POST /api/visit`): 204 sempre, só do próprio site, e ao banco vai só se há conta ou não.
- Recibo (`core/receipts.ts`): um por conta em cada fim de partida, entregue ao banco por `record_receipt`. Espera em `outbox`, chave fora do registro da sala, por até 7 dias. Mudou a forma dele: a função do banco precisa aceitar a nova e a antiga **antes** do deploy.
- Mecânica nova que mereça conquista: conte em `core/feats.ts`. O que não for contado não tem volta.
- `SUPABASE_SECRET_KEY` só por `wrangler secret put`, como o `STATS_TOKEN`. Sem ela o jogo corre igual, e os recibos esperam. Do erro do banco, só o código vai ao log: o texto pode trazer a conta.
- A prévia do link da sala (`worker/invite.ts`): em `/s/<código>` o Worker troca o `og:title` pelo apelido de quem convidou. Ela nunca segura nem quebra a página: na dúvida, `null`, e sai a comum. A
  página com nome vai sem `etag` e com `no-store`. O apelido passa pelo filtro só aí.
- A sala por link que espera o amigo dura 24 h (`inviteExpiryMs`), e a largada da partida 1 renova o teto. Os contadores dela começam por `invite_`, em `/api/queue/stats`.
- A partida 1 da sala por link dá mais tempo (`TIMERS.firstGame`: Equipar 90 s, turno 60 s, ordem 20 s). Reação, revanche e busca, não. Nos testes, `Harness.fromState` é a partida 2.
- Prazo de `fetch` dentro de um Durable Object: `withDeadline` (`worker/deadline.ts`), nunca `AbortSignal.timeout`, que segue contando depois da resposta e segura o objeto acordado.
