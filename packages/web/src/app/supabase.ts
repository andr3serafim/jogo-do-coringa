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

/**
 * O limite de pedidos (429) e o projeto pausado (540) passam. O cliente só sabe esperar pelos 5xx comuns: com os outros ele apagaria a sessão
 * vencida, e quem abrisse o jogo nessa hora sairia da conta.
 */
const patientFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  return response.status === 429 || response.status > 530 ? new Response(null, { status: 503 }) : response;
};

export async function loadAuth(store: KeyValueStore): Promise<AuthPort> {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    global: { fetch: patientFetch },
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
  const games = () => client.from('partidas');
  return {
    signIn: async (redirectTo) => check(await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })),
    exchange: async (code) => check(await client.auth.exchangeCodeForSession(code)),
    signOut,
    deleteAccount: async () => {
      check(await client.rpc('delete_my_account'));
      await signOut();
    },
    // A sessão renovada vem com os dados de agora da pessoa.
    refresh: async () => check(await client.auth.refreshSession()),
    // Nos dados da pessoa, com chaves próprias, que o Google não manda: entrar de novo atualiza as dele e mantém estas.
    updateData: async (data) => check(await client.auth.updateUser({ data })),
    listGames: async (owner) => {
      const answer = await games().select('id, data').eq('user_id', owner).order('created_at', { ascending: false }).order('id', { ascending: false });
      check(answer);
      return answer.data ?? [];
    },
    saveGame: async (owner, game) => {
      const answer = await games()
        .upsert({ user_id: owner, id: game.id, data: game }, { onConflict: 'user_id,id', ignoreDuplicates: true })
        .select('id');
      check(answer);
      // Já estava lá: só falta o replay, se a linha ainda está sem ele.
      if (answer.data?.length === 0 && game.replay !== undefined) {
        check(await games().update({ data: game }).eq('user_id', owner).eq('id', game.id).is('data->replay', null));
      }
    },
    deleteGame: async (owner, id) => check(await games().delete().eq('user_id', owner).eq('id', id)),
    clearGames: async (owner) => check(await games().delete().eq('user_id', owner)),
    progress: async () => {
      const answer = await client.rpc('my_progress');
      check(answer);
      return answer.data as unknown;
    },
    dismissLosses: async (until) => check(await client.rpc('dismiss_losses', { until })),
    recordTraining: async (id, level) => {
      const answer = await client.rpc('record_training', { id, level });
      check(answer);
      return answer.data as unknown;
    },
    wallet: async () => {
      const answer = await client.rpc('my_wallet');
      check(answer);
      return answer.data as unknown;
    },
    turnCard: async (card) => {
      const answer = await client.rpc('turn_card', { card });
      check(answer);
      return answer.data as unknown;
    },
    achievements: async () => {
      const answer = await client.rpc('my_achievements');
      check(answer);
      return answer.data as unknown;
    },
    wear: async (slot, item) => {
      const answer = await client.rpc('wear', { slot, item });
      check(answer);
      return answer.data as unknown;
    },
    buy: async (item, price) => {
      const answer = await client.rpc('buy', { item, price });
      check(answer);
      return answer.data as unknown;
    },
    mail: async () => {
      const answer = await client.rpc('my_mail');
      check(answer);
      return answer.data as unknown;
    },
    letters: async () => {
      const answer = await client.rpc('my_letters');
      check(answer);
      return answer.data as unknown;
    },
    takeGift: async (letter) => {
      const answer = await client.rpc('take_gift', { letter });
      check(answer);
      return answer.data as unknown;
    },
    adminPlayers: async (page) => {
      const answer = await client.rpc('admin_players', { page });
      check(answer);
      return answer.data as unknown;
    },
    adminHistory: async () => {
      const answer = await client.rpc('admin_history');
      check(answer);
      return answer.data as unknown;
    },
    adminSend: async (player, { id: letter, body, coins, items }) => {
      const answer = await client.rpc('admin_send_letter', { player, letter, body, coins, items });
      check(answer);
      return answer.data as unknown;
    },
    adminUndo: async (letter) => {
      const answer = await client.rpc('admin_undo_letter', { letter });
      check(answer);
      return answer.data as unknown;
    },
    adminBlock: async (player, reason) => {
      const answer = await client.rpc('admin_block', { player, reason });
      check(answer);
      return answer.data as unknown;
    },
    adminUnblock: async (player) => {
      const answer = await client.rpc('admin_unblock', { player });
      check(answer);
      return answer.data as unknown;
    },
    friends: async (call, args) => {
      const answer = await client.rpc(call, args);
      check(answer);
      return answer.data as unknown;
    },
  };
}
