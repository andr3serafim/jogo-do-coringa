// A reserva do apelido de quem está na conta (progressão, §7): o que a tela faz com cada resposta do banco.
import { HttpError } from '@coringa/protocol';
import { describe, expect, it, vi } from 'vitest';
import { settleNickname } from '../../src/model/nickname-claim.ts';

const answer = (nickname: string) => vi.fn(() => Promise.resolve({ nickname }));
const refuse = (error: unknown) => vi.fn(() => Promise.reject(error));

describe('settleNickname', () => {
  it('o apelido já confirmado não pergunta de novo', async () => {
    const ask = answer('Bia');
    expect(await settleNickname('Bia', 'Bia', ask)).toEqual({ kind: 'play', nickname: 'Bia' });
    expect(ask).not.toHaveBeenCalled();
  });

  it('o novo é reservado, também quando só a grafia muda', async () => {
    const ask = answer('BIA');
    expect(await settleNickname('BIA', 'Bia', ask)).toEqual({ kind: 'play', nickname: 'BIA' });
    expect(ask).toHaveBeenCalledExactlyOnceWith('BIA');
  });

  it.each([
    ['TAKEN', new HttpError(409, undefined, { code: 'TAKEN' }), { reason: 'TAKEN' }],
    ['TOO_SOON', new HttpError(409, undefined, { code: 'TOO_SOON', until: '2027-01-25T15:00:00+00:00' }), { reason: 'TOO_SOON', until: '2027-01-25T15:00:00+00:00' }],
    ['BLOCKED', new HttpError(400, undefined, { code: 'BLOCKED' }), { reason: 'BLOCKED' }],
    ['BAD_NICKNAME', new HttpError(400, undefined, { code: 'BAD_NICKNAME' }), { reason: 'INVALID' }],
  ])('recusado (%s): diz o motivo, com ou sem apelido confirmado', async (_code, error, refusal) => {
    expect(await settleNickname('Bia Souza', 'Bia', refuse(error))).toEqual({ kind: 'refused', ...refusal });
    expect(await settleNickname('Bia Souza', null, refuse(error))).toEqual({ kind: 'refused', ...refusal });
  });

  it('conta bloqueada: com ou sem apelido confirmado, não joga', async () => {
    const error = new HttpError(403, undefined, { code: 'ACCOUNT_BLOCKED' });
    expect(await settleNickname('Bia Souza', 'Bia', refuse(error))).toEqual({ kind: 'blocked' });
    expect(await settleNickname('Bia Souza', null, refuse(error))).toEqual({ kind: 'blocked' });
  });

  // Login vencido, pedidos demais, banco fora e rede caída dão no mesmo: não há como saber agora, e ninguém fica sem jogar.
  it.each([
    ['401', new HttpError(401, undefined, { code: 'NO_LOGIN' })],
    ['429', new HttpError(429)],
    ['503', new HttpError(503, undefined, { code: 'UNAVAILABLE' })],
    ['rede', new TypeError('Failed to fetch')],
  ])('sem resposta (%s): fica com o confirmado; sem um, joga com o digitado', async (_name, error) => {
    expect(await settleNickname('Bia Souza', 'Bia', refuse(error))).toEqual({ kind: 'kept', nickname: 'Bia' });
    expect(await settleNickname('Bia Souza', null, refuse(error))).toEqual({ kind: 'play', nickname: 'Bia Souza' });
  });
});
