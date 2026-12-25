// A porta da tela da busca para a fila: o WebSocket de verdade, o relógio e o id do navegador. Os testes trocam por uma falsa.
import { type Look } from '@coringa/protocol';
import { takeFresh } from '../model/queue-intent.ts';
import { QueueSession, type QueueSocket } from '../model/queue-session.ts';
import { loadBrowserId, type KeyValueStore } from '../model/storage.ts';

export interface QueueApi {
  /** Entra na fila. Quem recebe a sessão chama `dispose()` ao sair: isso fecha a conexão, e é assim que se sai da fila. */
  connect(player: { nickname: string; look?: Look }): QueueSession;
}

function openSocket(url: string): QueueSocket {
  const ws = new WebSocket(url);
  const socket: QueueSocket = {
    send: (data) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data);
    },
    close: () => ws.close(1000),
    onopen: null,
    onmessage: null,
    onclose: null,
  };
  ws.onopen = () => socket.onopen?.();
  ws.onmessage = (event) => socket.onmessage?.(event.data);
  ws.onclose = (event) => socket.onclose?.(event.code);
  return socket;
}

/** `crypto.randomUUID` não existe em `http://` na rede local; o `getRandomValues`, sim. */
const randomBytes = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

export interface QueueApiOptions {
  store: KeyValueStore;
  server?: string;
  /** O login de quem está na conta (`AccountController.login`), lido a cada entrada na fila. Sem ele, é convidado. */
  login?: () => Promise<string | null>;
}

export function createQueueApi({ store, server, login }: QueueApiOptions): QueueApi {
  const origin = server ?? window.location.origin;
  // Nada da pessoa vai no endereço: o apelido, o id e o login seguem na mensagem.
  const url = `${origin.replace(/\/+$/, '').replace(/^http/, 'ws')}/api/queue/ws`;
  return {
    connect: (player) =>
      new QueueSession(
        {
          open: () => openSocket(url),
          now: () => Date.now(),
          setTimer: (fn, ms) => setTimeout(fn, ms),
          clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
          random: Math.random,
          takeFresh,
          ...(login ? { login } : {}),
        },
        { ...player, browser: loadBrowserId(store, randomBytes) },
      ),
  };
}
