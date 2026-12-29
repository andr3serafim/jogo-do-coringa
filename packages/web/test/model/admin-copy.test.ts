// Os textos do painel que têm conta dentro.
import { describe, expect, it } from 'vitest';
import { doneText, factsText, lastPlayedText, refusedText, silentText, timeText } from '../../src/model/admin-copy.ts';
import { BOSS, NAMELESS, ZE } from '../admin-fixtures.ts';

describe('os textos do painel', () => {
  it.each([
    [0, '0 min'],
    [38, '38 min'],
    [60, '1 h 00'],
    [498, '8 h 18'],
    [60_005, '1.000 h 05'],
  ])('%i minutos são "%s"', (minutes, text) => {
    expect(timeText(minutes)).toBe(text);
  });

  it('a conta de quem administra diz "Você", também se nunca jogou', () => {
    const now = new Date(2026, 11, 29, 12, 0).getTime();
    expect(lastPlayedText({ ...BOSS, lastPlayed: new Date(2026, 11, 29, 9, 5).toISOString() }, now)).toBe('Você · hoje, 9h05');
    expect(lastPlayedText({ ...BOSS, lastPlayed: null }, now)).toBe('Você · sem partida registrada');
    expect(lastPlayedText({ ...ZE, lastPlayed: null }, now)).toBe('Sem partida registrada');
  });

  it('a criação da conta leva o ano, na hora deste aparelho', () => {
    expect(factsText({ ...ZE, createdAt: new Date(2026, 11, 31, 23, 50).toISOString() })).toBe('Nível 9. Conta criada em 31/12/2026.');
  });

  it('sem resposta, só a carta se manda', () => {
    expect(silentText('send')).toBe('Sem resposta. Tentar de novo não manda duas vezes.');
    expect(silentText('block')).toBe('Sem resposta. Tentar de novo não faz duas vezes.');
  });

  it('cada recusa com o seu texto, e o geral para o resto', () => {
    expect(refusedText('send', 'NMAIL')).toBe('A carta não foi: esta conta está bloqueada.');
    expect(refusedText('send', '55000')).toBe('A carta não foi: os guizos estão desligados. Ela só pode ir sem presente.');
    expect(refusedText('send', '22023')).toBe('O banco recusou o pedido. Nada mudou.');
    expect(refusedText('undo', '55000')).toBe('O banco recusou o pedido. Nada mudou.');
  });

  it('a carta foi, também para quem não tem apelido', () => {
    expect(doneText('send', ZE)).toBe('Carta a caminho do correio de Zé Trinca.');
    expect(doneText('send', NAMELESS)).toBe('Carta a caminho do correio desta conta.');
  });
});
