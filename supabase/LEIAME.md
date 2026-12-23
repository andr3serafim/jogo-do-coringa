# Contas no Supabase

Projeto `jogo-do-coringa` (referência `ixzazahwpjkhyhbemieo`, São Paulo, plano grátis). A conta do autor tem outro projeto: confira a
referência antes de aplicar qualquer coisa.

- `migrations/`: o que já foi aplicado, com o mesmo número do banco. Mudança nova: prove antes numa transação desfeita, aplique, salve aqui
  com o número que o banco deu e rode o verificador de segurança.
- Ordem: primeiro o banco, depois o deploy da web que o usa.
- O apelido fica nos dados da pessoa (`user_metadata.apelido`), que ela mesma pode mudar: serve para mostrar, nunca para permitir algo.
- Painel: só o Google ligado (Email desligado); Site URL `https://jogodocoringa.com.br`; Redirect URLs `https://jogodocoringa.com.br/entrar`
  e `http://localhost:5173/entrar`.
- A URL e a chave `sb_publishable_…` são públicas. A chave de serviço e o segredo do Google nunca entram no repositório.
