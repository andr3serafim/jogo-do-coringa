import { describe, expect, it } from 'vitest';
import { enqueue, KEEP_MS, nextAt, RETRY_MS, settle, takeDue } from '../../src/core/outbox.ts';
import type { Pending } from '../../src/core/outbox.ts';
import type { Receipt } from '../../src/core/receipts.ts';
import { JOAO, MARIA } from './login-kit.ts';

const NOW = 1_800_000_000_000;

const receipt = (account: string, gameNo = 1, room = 'ABCDEF-1'): Receipt => ({ account, gameNo, room }) as Receipt;

describe('a fila de saída', () => {
  it('o recibo novo sai na hora, com a próxima tentativa já marcada', () => {
    const { outbox, due, expired } = takeDue(enqueue([], [receipt(MARIA), receipt(JOAO)], NOW), NOW);
    expect(due).toEqual([receipt(MARIA), receipt(JOAO)]);
    expect(expired).toEqual([]);
    expect(outbox.map(({ attempts, nextAt: at, expiresAt }) => [attempts, at, expiresAt])).toEqual([
      [1, NOW + 10_000, NOW + KEEP_MS],
      [1, NOW + 10_000, NOW + KEEP_MS],
    ]);
  });

  it('espera cada vez mais entre as tentativas, até uma por hora', () => {
    let outbox = enqueue([], [receipt(MARIA)], NOW);
    const waits: number[] = [];
    let now = NOW;
    for (let i = 0; i < 7; i += 1) {
      outbox = takeDue(outbox, now).outbox;
      waits.push(nextAt(outbox)! - now);
      now = nextAt(outbox)!;
    }
    expect(waits).toEqual([10_000, 60_000, 300_000, 1_800_000, 3_600_000, 3_600_000, 3_600_000]);
    expect(waits.slice(0, RETRY_MS.length)).toEqual(RETRY_MS);
  });

  it('antes da hora não sai nada', () => {
    const { outbox } = takeDue(enqueue([], [receipt(MARIA)], NOW), NOW);
    expect(takeDue(outbox, NOW + 9_999)).toEqual({ outbox, due: [], expired: [] });
  });

  it('depois de 7 dias desiste, e diz de quais', () => {
    const { outbox } = takeDue(enqueue([], [receipt(MARIA)], NOW), NOW);
    expect(takeDue(outbox, NOW + KEEP_MS)).toEqual({ outbox: [], due: [], expired: [receipt(MARIA)] });
  });

  it('pôr de novo o mesmo recibo não o repete nem recomeça a espera', () => {
    const { outbox } = takeDue(enqueue([], [receipt(MARIA)], NOW), NOW);
    expect(enqueue(outbox, [receipt(MARIA)], NOW + 5_000)).toEqual(outbox);
  });

  it.each<[string, Receipt]>([
    ['outra conta', receipt(JOAO)],
    ['outra partida', receipt(MARIA, 2)],
    ['outra sala com o mesmo código', receipt(MARIA, 1, 'ABCDEF-2')],
  ])('a baixa tira só o entregue: %s fica', (_name, other) => {
    const outbox = enqueue([], [receipt(MARIA), other], NOW);
    expect(settle(outbox, receipt(MARIA)).map((pending) => pending.receipt)).toEqual([other]);
  });

  it('a próxima hora é a mais cedo de todas; vazia, nenhuma', () => {
    const at = (nextAtMs: number): Pending => ({ receipt: receipt(MARIA), attempts: 1, nextAt: nextAtMs, expiresAt: NOW + KEEP_MS });
    expect(nextAt([at(NOW + 9), at(NOW + 3), at(NOW + 5)])).toBe(NOW + 3);
    expect(nextAt([])).toBeNull();
  });
});
