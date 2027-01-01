import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Único pacote com bundler do repositório (spec §1.1).
// Em desenvolvimento, /api (e o WebSocket) vai para o `wrangler dev` na porta 8787; a origem
// http://localhost:5173 já é aceita por ALLOWED_ORIGINS.
//
// O `.v2` no nome dos arquivos é PERMANENTE. Até 28/12/2026, um deploy podia fazer o navegador guardar por um ano, com o nome de um arquivo, a
// página do jogo (tela em branco). O servidor já não deixa (`packages/server/src/worker/router.ts`), e os nomes novos curam quem ficou com a página
// errada. Sem ele, o arquivo que não mudou volta ao nome antigo, e a tela em branco com ele. O smoke confere.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].v2.js',
        chunkFileNames: 'assets/[name]-[hash].v2.js',
        assetFileNames: 'assets/[name]-[hash].v2[extname]',
        // O que a página sempre carrega vai num arquivo só. Solto, ele se parte a cada tela sob demanda que usa uma peça dele, e cada parte comprime pior:
        // eram mais de 30 arquivos.
        codeSplitting: { groups: [{ name: 'inicial', tags: ['$initial'] }] },
      },
    },
  },
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
});
