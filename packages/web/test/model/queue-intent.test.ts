import { beforeEach, describe, expect, it } from 'vitest';
import { clockText, endCopy, SLOW_AT_MS, waitStage } from '../../src/model/queue-copy.ts';
import { currentNotice, forgetIntent, requestSearch, takeFresh } from '../../src/model/queue-intent.ts';

beforeEach(() => forgetIntent());

describe('a intenção da busca', () => {
  it('o toque em Buscar vale uma vez só: o segundo `enter` já não é busca nova', () => {
    requestSearch({ fresh: true });
    expect(takeFresh()).toBe(true);
    expect(takeFresh()).toBe(false);
  });

  it('sem toque (a página recarregada), não é busca nova nem tem aviso', () => {
    expect(takeFresh()).toBe(false);
    expect(currentNotice()).toBeNull();
  });

  it('a volta automática leva o aviso, sem contar como busca nova', () => {
    requestSearch({ fresh: false, notice: 'NO_SHOW' });
    expect(currentNotice()).toBe('NO_SHOW');
    expect(takeFresh()).toBe(false);
    // Ler o aviso não o gasta: o modo estrito monta a tela duas vezes.
    expect(currentNotice()).toBe('NO_SHOW');
  });

  it('um toque novo apaga o aviso da volta anterior', () => {
    requestSearch({ fresh: false, notice: 'NO_SHOW' });
    requestSearch({ fresh: true });
    expect(currentNotice()).toBeNull();
  });
});

describe('os textos da espera', () => {
  it('a demora aparece aos 30 s', () => {
    expect(SLOW_AT_MS).toBe(30_000);
    expect(waitStage(0)).toBe('searching');
    expect(waitStage(29_999)).toBe('searching');
    expect(waitStage(30_000)).toBe('slow');
  });

  it.each([
    [0, '0:00'],
    [-400, '0:00'],
    [999, '0:00'],
    [12_000, '0:12'],
    [60_000, '1:00'],
    [175_000, '2:55'],
  ])('o relógio de %i ms é %s', (ms, text) => {
    expect(clockText(ms)).toBe(text);
  });

  it('cada encerramento tem título e linha', () => {
    expect(endCopy('TIMEOUT')).toEqual({ title: 'Ninguém apareceu desta vez', line: 'Você procurou por 3 minutos.' });
    expect(endCopy('NO_ANSWER')).toEqual({ title: 'Você saiu da busca', line: 'Você não respondeu a tempo.' });
    expect(endCopy('FULL')).toEqual({ title: 'Muita gente buscando agora', line: 'Tente em instantes.' });
    expect(endCopy('DAY_LIMIT')).toEqual({ title: 'A busca atingiu o limite de hoje', line: 'Volte mais tarde ou chame um amigo pelo link.' });
    expect(endCopy('BAD_NICKNAME')).toEqual({ title: 'Escolha outro apelido', line: 'Este não pode ser usado na busca.' });
    expect(endCopy('ACCOUNT_BLOCKED')).toEqual({
      title: 'Sua conta está bloqueada',
      line: 'Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.',
    });
    // Um servidor mais novo que a aba pode mandar um motivo que ela não conhece.
    expect(endCopy('MOTIVO_DE_AMANHÃ' as 'FULL')).toEqual(endCopy('REFUSED'));
    expect(endCopy('REFUSED')).toEqual({ title: 'Não deu para buscar agora', line: 'Tente de novo em instantes.' });
  });
});
