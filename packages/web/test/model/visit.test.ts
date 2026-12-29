import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportVisit, sendVisit, SITE_HOST, VISIT_GAP_MS } from '../../src/app/visit.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { safeStore, type KeyValueStore } from '../../src/model/storage.ts';

/** Contar as aberturas do jogo (painel, §6): uma por navegador a cada 30 minutos, e só no site publicado. */

const NOW = 1_800_000_000_000;
const memoryStore = (): KeyValueStore => safeStore(undefined).store;

function open(store: KeyValueStore, now = NOW, host = SITE_HOST): boolean[] {
  const sent: boolean[] = [];
  reportVisit({ host, store, now, send: (signed) => void sent.push(signed) });
  return sent;
}

describe('o acesso', () => {
  it('conta na primeira abertura, e guarda a hora antes de mandar', () => {
    const store = memoryStore();
    let saved: string | null = null;
    reportVisit({ host: SITE_HOST, store, now: NOW, send: () => (saved = store.get('coringa:acesso')) });
    expect(saved).toBe(String(NOW));
  });

  it('de novo antes de 30 minutos, não; com 30 minutos, sim', () => {
    const store = memoryStore();
    expect(open(store)).toHaveLength(1);
    expect(open(store, NOW + VISIT_GAP_MS - 1_000)).toEqual([]);
    expect(open(store, NOW + VISIT_GAP_MS)).toHaveLength(1);
    expect(open(store, NOW + VISIT_GAP_MS + 1)).toEqual([]);
  });

  it.each(['', 'ontem', 'NaN', '-1', String(NOW + 60_000)])('com a hora guardada %j, que não serve, conta', (saved) => {
    const store = memoryStore();
    store.set('coringa:acesso', saved);
    expect(open(store)).toHaveLength(1);
  });

  it('o navegador que não guarda nada conta, sem quebrar', () => {
    const full: KeyValueStore = {
      ...memoryStore(),
      set: () => {
        throw new Error('cota cheia');
      },
    };
    expect(open(full)).toHaveLength(1);
  });

  it('diz se há alguém na conta, e mais nada', () => {
    const store = memoryStore();
    expect(open(store)).toEqual([false]);
    store.set(ACCOUNT_KEY, JSON.stringify({ access_token: 't', user: { id: 'u1' } }));
    expect(open(store, NOW + VISIT_GAP_MS)).toEqual([true]);
  });

  it.each(['localhost', '127.0.0.1', '192.168.0.10', 'www.outro.com.br', `x.${SITE_HOST}`])('fora do site publicado (%s), não conta nem guarda', (host) => {
    const store = memoryStore();
    expect(open(store, NOW, host)).toEqual([]);
    expect(store.get('coringa:acesso')).toBeNull();
  });

  it('o endereço do site é o do servidor publicado', () => {
    const config = readFileSync(new URL('../../../server/wrangler.jsonc', import.meta.url), 'utf8');
    expect(config).toContain(`"pattern": "${SITE_HOST}"`);
  });
});

describe('o pedido', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('leva só `signed`, sem login, e a falha se perde calada', async () => {
    const fetched = vi.fn(() => Promise.reject(new Error('sem rede')));
    vi.stubGlobal('fetch', fetched);
    sendVisit(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetched.mock.calls).toEqual([
      ['/api/visit', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: '{"signed":true}' }],
    ]);
  });
});
