import type { SpecialCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { blockedText, cardBalloonText, RESURRECT_BOTH_PROTECTED_TEXT, superStealBlockedText } from '../../src/model/blocked-copy.ts';
import { noPlayReasonText } from '../../src/model/copy.ts';

describe('blockedText: o texto curto do botão barrado (spec §4)', () => {
  it('Bônus cheios: o J é o Ataque Absoluto', () => {
    expect(blockedText('BUFF_LIMIT', 'J', 'Bot', 4)).toBe('Ataque Absoluto: os 4 J já estão nos Bônus.');
    expect(blockedText('BUFF_LIMIT', 'Q', 'Bot', 4)).toBe('Os 4 Q já estão nos Bônus.');
  });

  it('a Guarda cheia: o K nunca passa do limite (regras 19)', () => {
    expect(blockedText('BUFF_LIMIT', 'K', 'Bot', 4)).toBe('A Guarda já está no limite de K.');
    const K: SpecialCard = { id: 'k', kind: 'K', suit: 'copas' };
    expect(cardBalloonText(K, 'BUFF_LIMIT', 'Bot', 4)).toBe('A Guarda já está no limite de K.');
    expect(noPlayReasonText(K, 'BUFF_LIMIT', 'Bot', 4)).toBe('sua Guarda já está no limite de K; não cabe mais um');
  });

  it('o limite de quem tem a iniciativa', () => {
    expect(blockedText('INITIATIVE_LIMIT', 'J', 'Bot', 4)).toBe('Com a iniciativa: só 1 J por turno.');
    expect(blockedText('INITIATIVE_LIMIT', 'Q', 'Bot', 4)).toBe('Com a iniciativa: só 1 Q por turno.');
  });

  it('o Silêncio', () => {
    expect(blockedText('SILENCED', null, 'Bot', 4)).toBe('Em silêncio: sem combos.');
  });

  it('o escudo e as duas quadras', () => {
    expect(blockedText('TARGET_PROTECTED', null, 'Bot', 4)).toBe('Bot está com o escudo.');
    expect(RESURRECT_BOTH_PROTECTED_TEXT).toBe('As quadras protegem as duas fileiras.');
  });
});

describe('cardBalloonText: o balão curto da carta com cadeado (spec §4.1)', () => {
  const A: SpecialCard = { id: 'a', kind: 'A', suit: 'copas' };
  const text = (reason: Parameters<typeof cardBalloonText>[1], card: SpecialCard = A) => cardBalloonText(card, reason, 'Bot', 4);

  it('cada motivo', () => {
    expect(text('EQUIP_ROUND')).toBe('Especiais só nas rodadas de Ataque.');
    expect(text('OPENING_LIMIT')).toBe('Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada inicial.');
    expect(text('OPENING_DONE')).toBe('Você já fechou o Equipar desta rodada.');
    expect(text('OPENING_LIMIT', { id: 'w', kind: 'WILD' })).toBe('O Selvagem entra como J ou Q, e os dois já foram equipados nesta rodada.');
    expect(text('OPENING_KIND')).toBe('Nas rodadas iniciais, o Ás não se equipa.');
    // As partidas de antes das regras 26.
    expect(text('OPENING_KIND', { id: 'w', kind: 'WILD' })).toBe('Nas rodadas iniciais, só J, Q e K se equipam.');
    expect(text('ORDER_CHOICE')).toBe('Espere a escolha da ordem.');
    expect(text('OPPONENT_TURN')).toBe('Espere a sua vez.');
    expect(text('REACTION_TRAP_ONLY')).toBe('Na reação, só o A responde.');
    expect(text('REACTION_REFLECT')).toBe('Só o Reflect responde.');
    expect(text('REACTION_DEVASTATION')).toBe('Só o Reflect responde.');
    expect(text('NO_TARGET')).toBe('Bot não tem alvo.');
    expect(text('NO_GUARD_TARGET')).toBe('A Guarda de Bot está vazia.');
    expect(text('TARGET_PROTECTED')).toBe('Bot está com o escudo.');
    expect(text('NO_ROLE', { id: 'w', kind: 'WILD' })).toBe('O Selvagem não tem uso agora.');
  });

  it('os Bônus cheios e a iniciativa repetem o texto do botão', () => {
    const Q: SpecialCard = { id: 'q', kind: 'Q', suit: 'ouros' };
    const J: SpecialCard = { id: 'j', kind: 'J', suit: 'paus' };
    expect(text('BUFF_LIMIT', J)).toBe(blockedText('BUFF_LIMIT', 'J', 'Bot', 4));
    expect(text('INITIATIVE_LIMIT', Q)).toBe(blockedText('INITIATIVE_LIMIT', 'Q', 'Bot', 4));
  });

  it('sem motivo próprio (o fim, ou nenhum), o texto longo', () => {
    expect(text('GAME_OVER')).toBe(noPlayReasonText(A, 'GAME_OVER', 'Bot', 4));
    expect(text(null)).toBe(noPlayReasonText(A, null, 'Bot', 4));
  });
});

describe('superStealBlockedText: o Roubo S+ barrado (spec 2026-12-03-roubo-s-mais §7.1)', () => {
  it('a zona cheia diz qual; as duas, as duas; o escudo, o texto de hoje', () => {
    expect(superStealBlockedText('BUFF_LIMIT', 'J', 'Bot', 4)).toBe('Seus Bônus de ataque já têm 4 J.');
    expect(superStealBlockedText('BUFF_LIMIT', 'Q', 'Bot', 4)).toBe('Seus Bônus de defesa já têm 4 Q.');
    expect(superStealBlockedText('BUFF_LIMIT', null, 'Bot', 4)).toBe('Seus Bônus já têm 4 J e 4 Q.');
    expect(superStealBlockedText('TARGET_PROTECTED', null, 'Bot', 4)).toBe(blockedText('TARGET_PROTECTED', null, 'Bot', 4));
  });
});
