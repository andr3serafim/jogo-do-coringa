// "Contados desde" vem do banco só como dia. Passado por `Date`, em Brasília ele viraria a véspera; é nesse fuso que este arquivo roda.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sinceText } from '../../src/model/admin-copy.ts';

const before = process.env.TZ;
beforeAll(() => void (process.env.TZ = 'America/Sao_Paulo'));
afterAll(() => {
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
});

it('o dia é o do banco, com o ano', () => {
  expect(new Date('2026-12-28').getDate()).toBe(27);
  expect(sinceText('2026-12-28')).toBe('Contados desde 28/12/2026.');
});
