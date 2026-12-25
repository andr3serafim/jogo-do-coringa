# Contas no Supabase

Projeto `jogo-do-coringa` (referência `ixzazahwpjkhyhbemieo`, São Paulo, plano grátis). A conta do autor tem outro projeto: confira a
referência antes de aplicar qualquer coisa.

- `migrations/`: o que já foi aplicado, com o mesmo número do banco. Mudança nova: prove antes numa transação desfeita, aplique, salve aqui
  com o número que o banco deu e rode o verificador de segurança.
- Ordem: primeiro o banco, depois o deploy da web que o usa.
- Tabela nova em `public` nasce aberta: o Supabase dá leitura e escrita a `anon` e `authenticated`. Toda migração que cria tabela liga a RLS, faz
  `revoke all on <tabela> from public, anon, authenticated` e devolve só o que o jogo usa.
- `consultas/`: perguntas prontas, que só devolvem totais. `numeros-do-jogo.sql` alimenta o Anexo B da progressão.
- O apelido (`user_metadata.apelido`) e as escolhas (`user_metadata.coringa_*`) ficam nos dados da pessoa, que ela mesma pode mudar: servem
  para mostrar, nunca para permitir algo.
- `partidas`: as 10 últimas de cada um, gravadas pelo navegador do dono. Servem para rever, nunca para level ou ranking.
- `private.receipts`: o registro oficial das partidas online (progressão, E1), um recibo por conta e por partida. É dele que saem level e ranking.
  Só o servidor do jogo grava, por `public.record_receipt`; a API não mostra a tabela a ninguém, nem ao dono, porque ela traz a conta do adversário.
- O servidor do jogo entra com uma chave secreta só dele, `servidor_do_jogo` (**Settings → API keys**), que abre o banco inteiro. Ela mora só na
  Cloudflare, no segredo `SUPABASE_SECRET_KEY`. Para trocar: crie outra no painel, rode `pnpm exec wrangler secret put SUPABASE_SECRET_KEY` em
  `packages/server`, cole a nova e apague a velha. No meio da troca nada se perde: o recibo espera até 7 dias.
- Painel: só o Google ligado (Email desligado); Site URL `https://jogodocoringa.com.br`; Redirect URLs `https://jogodocoringa.com.br/entrar`
  e `http://localhost:5173/entrar`.
- A URL e a chave `sb_publishable_…` são públicas. A chave de serviço e o segredo do Google nunca entram no repositório.

## Cópia de segurança

Uma vez por semana, as contas e tudo o que há em `public` e `private` são copiados para o repositório privado `jogo-do-coringa-copias`, trancados com
uma frase que só o autor tem. Cada cópia some em 8 semanas. Lá ficam os roteiros, os testes e o guia de restauração.

- Quem copia é o papel `backup_reader`, que só lê. Tabela nova de `public` ou `private` entra sozinha; tabela, gatilho ou regra de acesso
  fora dos dois reprovam a cópia, porque sumiriam na restauração.
- **Antes de toda migração**, veja o dia da última cópia, rode os testes de lá com a branch da migração e faça uma cópia nova:
  `gh workflow run testes.yml -f branch=<branch> --repo andr3serafim/jogo-do-coringa-copias` e `gh workflow run copia.yml --repo …`.
- **Depois de aplicar**, faça outra cópia e, com ela verde, rode o ensaio de restauração, que usa a mais nova: `gh workflow run ensaio.yml --repo …`.
- Mudou o que a cópia leva, onde ela fica ou por quanto tempo: mude a `/privacidade` no mesmo PR.
