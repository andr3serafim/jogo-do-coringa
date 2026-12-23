# Contas no Supabase

Projeto `jogo-do-coringa` (referência `ixzazahwpjkhyhbemieo`, São Paulo, plano grátis). A conta do autor tem outro projeto: confira a
referência antes de aplicar qualquer coisa.

- `migrations/`: o que já foi aplicado, com o mesmo número do banco. Mudança nova: prove antes numa transação desfeita, aplique, salve aqui
  com o número que o banco deu e rode o verificador de segurança.
- Ordem: primeiro o banco, depois o deploy da web que o usa.
- O apelido (`user_metadata.apelido`) e as escolhas (`user_metadata.coringa_*`) ficam nos dados da pessoa, que ela mesma pode mudar: servem
  para mostrar, nunca para permitir algo.
- `partidas`: as 10 últimas de cada um, gravadas pelo navegador do dono. Servem para rever, nunca para level ou ranking.
- Painel: só o Google ligado (Email desligado); Site URL `https://jogodocoringa.com.br`; Redirect URLs `https://jogodocoringa.com.br/entrar`
  e `http://localhost:5173/entrar`.
- A URL e a chave `sb_publishable_…` são públicas. A chave de serviço e o segredo do Google nunca entram no repositório.
