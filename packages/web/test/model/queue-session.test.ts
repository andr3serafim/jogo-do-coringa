import { PONG_TIMEOUT_MS, PING_INTERVAL_MS, PROTOCOL_VERSION, RECONNECT_DELAYS_MS, SLOW_RETRY_MS, type QueueServerMessage } from '@coringa/protocol';
import { describe, expect, it, vi } from 'vitest';
import { QueueSession, type QueueSocket } from '../../src/model/queue-session.ts';

class FakeSocket implements QueueSocket {
  sent: string[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((data: unknown) => void) | null = null;
  onclose: ((code: number) => void) | null = null;
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
  }
  /** O que foi mandado em JSON, sem os `ping`. */
  get messages(): unknown[] {
    return this.sent.filter((text) => text !== 'ping').map((text) => JSON.parse(text) as unknown);
  }
  get pings(): number {
    return this.sent.filter((text) => text === 'ping').length;
  }
  receive(message: QueueServerMessage): void {
    this.onmessage?.(JSON.stringify(message));
  }
}

const BROWSER = 'ab'.repeat(16);

interface Options {
  start?: number;
  fresh?: boolean[];
  random?: number;
  login?: () => Promise<string | null>;
}

function setup({ start = 1_000_000, fresh = [true], random = 0.5, login }: Options = {}) {
  let now = start;
  let nextId = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const sockets: FakeSocket[] = [];
  const takeFresh = vi.fn(() => fresh.shift() ?? false);
  const session = new QueueSession(
    {
      open: () => {
        const socket = new FakeSocket();
        sockets.push(socket);
        return socket;
      },
      now: () => now,
      setTimer: (fn, ms) => {
        timers.set(nextId, { at: now + ms, fn });
        return nextId++;
      },
      clearTimer: (handle) => void timers.delete(handle as number),
      random: () => random,
      takeFresh,
      ...(login ? { login } : {}),
    },
    { nickname: 'Ana', look: { deck: 'celestial', race: 'egipcio' }, browser: BROWSER },
  );
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = end;
  };
  const last = () => sockets.at(-1)!;
  return { session, sockets, timers, takeFresh, advance, last, now: () => now };
}

const waiting = (now: number, extra: Partial<Extract<QueueServerMessage, { t: 'waiting' }>> = {}): QueueServerMessage => ({
  t: 'waiting',
  since: now,
  endsAt: now + 180_000,
  serverNow: now,
  ...extra,
});
const found = (now: number, match = 'm1'): QueueServerMessage => ({
  t: 'found',
  match,
  me: { nickname: 'Ana' },
  opponent: { nickname: 'Duda', place: { country: 'BR', region: 'Bahia', regionCode: 'BA' } },
  deadlineAt: now + 15_000,
  serverNow: now,
});

/** Aberta e na fila. */
function inQueue(options?: Parameters<typeof setup>[0]) {
  const t = setup(options);
  t.last().onopen?.();
  t.last().receive(waiting(t.now()));
  return t;
}

describe('entrar na fila', () => {
  it('nasce conectando; o `enter` só sai com o socket aberto, com a versão, a aparência e o id do navegador', () => {
    const { session, last, takeFresh } = setup();
    expect(session.snapshot()).toEqual({ kind: 'connecting' });
    expect(last().sent).toEqual([]);
    expect(takeFresh).not.toHaveBeenCalled();
    last().onopen?.();
    expect(last().messages).toEqual([
      { t: 'enter', protocol: PROTOCOL_VERSION, nickname: 'Ana', look: { deck: 'celestial', race: 'egipcio' }, browser: BROWSER, fresh: true },
    ]);
  });

  it('a reconexão entra de novo, sem contar como busca nova', () => {
    const t = inQueue();
    t.last().onclose?.(1006);
    expect(t.session.snapshot()).toEqual({ kind: 'reconnecting' });
    t.advance(RECONNECT_DELAYS_MS[0]);
    expect(t.sockets).toHaveLength(2);
    t.last().onopen?.();
    expect(t.last().messages).toMatchObject([{ t: 'enter', fresh: false }]);
  });

  it('os instantes do servidor viram os do relógio local', () => {
    const { session, last, now } = setup();
    last().onopen?.();
    const server = now() + 5_000;
    last().receive({ t: 'waiting', since: server - 2_000, endsAt: server + 178_000, serverNow: server });
    expect(session.snapshot()).toEqual({ kind: 'waiting', since: now() - 2_000, endsAt: now() + 178_000, retry: false });
    last().receive(found(server));
    expect(session.snapshot()).toMatchObject({ kind: 'found', deadlineAt: now() + 15_000 });
  });

  it('avisa quem assina, e o retrato é o mesmo objeto enquanto nada muda', () => {
    const t = setup();
    const listener = vi.fn();
    const off = t.session.subscribe(listener);
    t.last().onopen?.();
    expect(listener).not.toHaveBeenCalled();
    t.last().receive(waiting(t.now()));
    expect(listener).toHaveBeenCalledOnce();
    expect(t.session.snapshot()).toBe(t.session.snapshot());
    off();
    t.last().receive(found(t.now()));
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe('o login de quem está na conta', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  /** Cada pedido de login fica esperando, na ordem. */
  function held() {
    const answers: ((login: string | null) => void)[] = [];
    return { answers, login: () => new Promise<string | null>((resolve) => void answers.push(resolve)) };
  }

  it('vai no `enter`, que espera por ele; o do convidado não o leva', async () => {
    const { answers, login } = held();
    const t = setup({ login, fresh: [true, false] });
    t.last().onopen?.();
    await flush();
    expect(t.last().messages).toEqual([]);
    expect(t.takeFresh).not.toHaveBeenCalled();
    answers[0]!('a.b.c');
    await flush();
    expect(t.last().messages).toMatchObject([{ t: 'enter', fresh: true, login: 'a.b.c' }]);

    t.last().onclose?.(1006);
    t.advance(RECONNECT_DELAYS_MS[0]);
    t.last().onopen?.();
    answers[1]!(null);
    await flush();
    expect(t.last().messages).toMatchObject([{ t: 'enter', fresh: false }]);
    expect(t.last().messages[0]).not.toHaveProperty('login');
  });

  it('se a conexão cai enquanto ele não vem, só a nova entra, com o seu', async () => {
    const { answers, login } = held();
    const t = setup({ login });
    const dead = t.last();
    dead.onopen?.();
    dead.onclose?.(1006);
    t.advance(RECONNECT_DELAYS_MS[0]);
    t.last().onopen?.();
    answers[0]!('velho');
    answers[1]!('novo');
    await flush();
    expect(dead.messages).toEqual([]);
    expect(t.last().messages).toMatchObject([{ t: 'enter', fresh: true, login: 'novo' }]);
    expect(t.takeFresh).toHaveBeenCalledOnce();
  });

  it('descartada enquanto ele não vem, não manda nada', async () => {
    const { answers, login } = held();
    const t = setup({ login });
    const socket = t.last();
    socket.onopen?.();
    t.session.dispose();
    answers[0]!('a.b.c');
    await flush();
    expect(socket.messages).toEqual([]);
    expect(t.takeFresh).not.toHaveBeenCalled();
  });
});

describe('o par', () => {
  it('confirma uma vez só', () => {
    const t = inQueue();
    t.last().receive(found(t.now()));
    expect(t.session.snapshot()).toMatchObject({ kind: 'found', match: 'm1', confirmed: false, opponent: { nickname: 'Duda' } });
    t.session.confirm();
    t.session.confirm();
    expect(t.last().messages.slice(1)).toEqual([{ t: 'confirm', match: 'm1' }]);
    expect(t.session.snapshot()).toMatchObject({ kind: 'found', confirmed: true });
  });

  it('fora do par, confirmar não manda nada', () => {
    const t = inQueue();
    t.session.confirm();
    expect(t.last().messages).toHaveLength(1);
  });

  it('o par falha: volta à espera com o aviso, e o par seguinte pede confirmação de novo', () => {
    const t = inQueue();
    t.last().receive(found(t.now()));
    t.session.confirm();
    t.last().receive(waiting(t.now(), { retry: true }));
    expect(t.session.snapshot()).toMatchObject({ kind: 'waiting', retry: true });
    t.last().receive(found(t.now(), 'm2'));
    expect(t.session.snapshot()).toMatchObject({ kind: 'found', match: 'm2', confirmed: false });
  });

  // Review Focus 4: o "Jogar" de um par morto não pode ficar na tela.
  it('cai com o par formado: reconecta, e o toque em Jogar não manda nada', () => {
    const t = inQueue();
    t.last().receive(found(t.now()));
    const dead = t.last();
    dead.onclose?.(1006);
    expect(t.session.snapshot()).toEqual({ kind: 'reconnecting' });
    t.session.confirm();
    expect(dead.messages).toHaveLength(1);
  });

  it('o assento fica, mesmo com o fechamento que vem depois', () => {
    const t = inQueue();
    t.last().receive(found(t.now()));
    t.last().receive({ t: 'seat', code: 'ABC234', token: 'segredo', playerId: 'p2' });
    const seat = { kind: 'seat', code: 'ABC234', token: 'segredo', playerId: 'p2', nickname: 'Ana' };
    expect(t.session.snapshot()).toEqual(seat);
    t.last().onclose?.(1000);
    t.advance(60_000);
    expect(t.session.snapshot()).toEqual(seat);
    expect(t.sockets).toHaveLength(1);
  });
});

describe('os fins', () => {
  it('o `ended` fica, sem reconectar; "Buscar de novo" abre outra conexão', () => {
    const t = inQueue({ fresh: [true, true] });
    t.last().receive({ t: 'ended', reason: 'TIMEOUT' });
    t.last().onclose?.(1000);
    t.advance(60_000);
    t.session.wake();
    expect(t.session.snapshot()).toEqual({ kind: 'ended', reason: 'TIMEOUT' });
    expect(t.sockets).toHaveLength(1);

    t.session.restart();
    expect(t.session.snapshot()).toEqual({ kind: 'connecting' });
    t.last().onopen?.();
    expect(t.sockets).toHaveLength(2);
    expect(t.last().messages).toMatchObject([{ t: 'enter', fresh: true }]);
  });

  it('com a busca em curso, `restart` não faz nada', () => {
    const t = inQueue();
    t.session.restart();
    expect(t.sockets).toHaveLength(1);
    expect(t.session.snapshot()).toMatchObject({ kind: 'waiting' });
  });

  it.each([
    [4009, 'OTHER_TAB'],
    [4001, 'PROTOCOL'],
    [4029, 'LIMITED'],
    [4003, 'REFUSED'],
    [4000, 'REFUSED'],
    [4010, 'REFUSED'],
    [1000, 'REFUSED'],
  ])('o fechamento %i para em %s, sem reconectar', (code, reason) => {
    const t = setup();
    t.last().onopen?.();
    t.last().onclose?.(code);
    t.advance(120_000);
    t.session.wake();
    expect(t.session.snapshot()).toEqual({ kind: 'stopped', reason });
    expect(t.sockets).toHaveLength(1);
  });
});

describe('a rede', () => {
  it.each([1006, 4008, 1011])('o fechamento %i reconecta, com a espera crescendo', (code) => {
    const t = setup();
    for (const [i, delay] of [...RECONNECT_DELAYS_MS, RECONNECT_DELAYS_MS.at(-1)!].entries()) {
      t.last().onclose?.(code);
      t.advance(delay - 1);
      expect(t.sockets).toHaveLength(i + 1);
      t.advance(1);
      expect(t.sockets).toHaveLength(i + 2);
    }
  });

  it('a espera só volta ao começo quando a fila responde, e não quando o socket abre', () => {
    const t = setup();
    t.last().onclose?.(1006);
    t.advance(RECONNECT_DELAYS_MS[0]);
    t.last().onopen?.();
    t.last().onclose?.(1006);
    t.advance(RECONNECT_DELAYS_MS[0]);
    expect(t.sockets).toHaveLength(2);
    t.advance(RECONNECT_DELAYS_MS[1] - RECONNECT_DELAYS_MS[0]);
    expect(t.sockets).toHaveLength(3);
    t.last().onopen?.();
    t.last().receive(waiting(t.now()));
    t.last().onclose?.(1006);
    t.advance(RECONNECT_DELAYS_MS[0]);
    expect(t.sockets).toHaveLength(4);
  });

  it('o 1008 espera mais, e voltar à aba não encurta a espera', () => {
    const t = inQueue();
    t.last().onclose?.(1008);
    t.session.wake();
    t.advance(SLOW_RETRY_MS - 1);
    expect(t.sockets).toHaveLength(1);
    t.advance(1);
    expect(t.sockets).toHaveLength(2);
  });

  it('a volta da aba ou da rede reconecta já', () => {
    const t = inQueue();
    t.last().onclose?.(1006);
    t.session.wake();
    expect(t.sockets).toHaveLength(2);
    t.advance(10_000);
    expect(t.sockets).toHaveLength(2);
  });

  it('manda `ping` a cada 15 s, e o `pong` não muda o retrato', () => {
    const t = inQueue();
    const before = t.session.snapshot();
    t.advance(PING_INTERVAL_MS);
    expect(t.last().pings).toBe(1);
    t.last().onmessage?.('pong');
    expect(t.session.snapshot()).toBe(before);
    t.advance(PING_INTERVAL_MS);
    expect(t.last().pings).toBe(2);
  });

  it('o socket mudo de um `ping` ao outro é trocado: a espera não fica parada numa conexão morta', () => {
    const t = inQueue();
    const dead = t.last();
    t.advance(2 * PING_INTERVAL_MS);
    expect(dead.closed).toBe(true);
    expect(t.sockets).toHaveLength(2);
    expect(t.session.snapshot()).toEqual({ kind: 'reconnecting' });
  });

  it('a volta à aba sonda o socket: sem `pong` em 2 s, troca de conexão; com ele, segue', () => {
    const t = inQueue();
    t.session.wake();
    t.last().onmessage?.('pong');
    t.advance(PONG_TIMEOUT_MS);
    expect(t.sockets).toHaveLength(1);

    const dead = t.last();
    t.session.wake();
    t.advance(PONG_TIMEOUT_MS);
    expect(dead.closed).toBe(true);
    expect(t.sockets).toHaveLength(2);
    // O fechamento atrasado do socket velho não derruba o novo.
    dead.onclose?.(1006);
    t.last().onopen?.();
    t.last().receive(waiting(t.now()));
    expect(t.session.snapshot()).toMatchObject({ kind: 'waiting' });
  });

  it.each(['{', '"oi"', 'null', '{"t":"novidade"}', 42])('ignora o que não entende (%s)', (data) => {
    const t = inQueue();
    const before = t.session.snapshot();
    t.last().onmessage?.(data);
    expect(t.session.snapshot()).toBe(before);
  });
});

describe('sair', () => {
  it.each(['na fila', 'reconectando'])('%s: fecha, apaga os timers e não avisa mais ninguém', (when) => {
    const t = inQueue();
    const socket = t.last();
    const listener = vi.fn();
    t.session.subscribe(listener);
    if (when === 'reconectando') socket.onclose?.(1006);
    listener.mockClear();
    t.session.dispose();
    expect(t.timers.size).toBe(0);
    if (when === 'na fila') expect(socket.closed).toBe(true);
    socket.onclose?.(1006);
    t.session.wake();
    t.session.restart();
    t.advance(60_000);
    expect(t.sockets).toHaveLength(1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('descartada antes de abrir, não gasta o toque em Buscar', () => {
    const t = setup();
    const socket = t.last();
    t.session.dispose();
    socket.onopen?.();
    expect(t.takeFresh).not.toHaveBeenCalled();
    expect(socket.sent).toEqual([]);
  });
});
