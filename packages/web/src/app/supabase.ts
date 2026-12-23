// O serviço de contas de verdade: o único arquivo que fala com o Supabase. O cliente (~61 KB gzip) entra por `import()`, fora do JavaScript
// inicial (`scripts/smoke.ts`). A chave é a publicável, feita para ir ao navegador; quem protege os dados são as regras do banco
// (`supabase/migrations/`). Trocou a URL: troque também no `public/_headers`.
import { ACCOUNT_KEY } from '../model/account.ts';
import type { KeyValueStore } from '../model/storage.ts';
import type { AuthPort } from './account.ts';

export const SUPABASE_URL = 'https://ixzazahwpjkhyhbemieo.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_YSiC5g-G1YYq4GqAATyJoA_EUH7cZSy';

function check({ error }: { error: Error | null }): void {
  if (error !== null) throw error;
}

export async function loadAuth(store: KeyValueStore): Promise<AuthPort> {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: {
      // A volta traz um código que só este navegador troca pela sessão; o token nunca passa pelo endereço. Quem lê o código é `/entrar`.
      flowType: 'pkce',
      detectSessionInUrl: false,
      storageKey: ACCOUNT_KEY,
      storage: {
        getItem: (key) => store.get(key),
        setItem: (key, value) => {
          try {
            store.set(key, value);
          } catch {
            // Cota cheia: o `safeStore` já guardou em memória, e a conta vale até fechar a página.
          }
        },
        removeItem: (key) => store.remove(key),
      },
    },
  });
  // Só este aparelho: sair no celular não derruba o PC.
  const signOut = async () => check(await client.auth.signOut({ scope: 'local' }));
  return {
    signIn: async (redirectTo) => check(await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })),
    exchange: async (code) => check(await client.auth.exchangeCodeForSession(code)),
    signOut,
    deleteAccount: async () => {
      check(await client.rpc('delete_my_account'));
      await signOut();
    },
    // Nos dados da pessoa, com chave própria, que o Google não manda: entrar de novo atualiza as dele e deve manter esta.
    setNickname: async (nickname) => check(await client.auth.updateUser({ data: { apelido: nickname } })),
  };
}
