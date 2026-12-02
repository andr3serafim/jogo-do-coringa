import type { SpecialCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { noPlaysText } from '../../src/model/copy.ts';

const J: SpecialCard = { id: 'j1', kind: 'J', suit: 'copas' };
const Q: SpecialCard = { id: 'q1', kind: 'Q', suit: 'copas' };
const WILD: SpecialCard = { id: 'w1', kind: 'WILD' };

describe('o motivo do cadeado: o limite da iniciativa (regra 10)', () => {
  it('o J e a Q dizem o limite por turno e que esperam o próximo turno', () => {
    expect(noPlaysText(J, 'INITIATIVE_LIMIT', 'Duda', 4)).toContain('com a iniciativa, só 1 J por turno nos Bônus; este espera o próximo turno');
    expect(noPlaysText(Q, 'INITIATIVE_LIMIT', 'Duda', 4)).toContain('com a iniciativa, só 1 Q por turno nos Bônus; esta espera o próximo turno');
  });

  it('o Selvagem sem papel não culpa só os Bônus cheios (o papel pode ter sido usado no turno)', () => {
    const text = noPlaysText(WILD, 'NO_ROLE', 'Duda', 4);
    expect(text).toContain('agora ele não entra nos seus Bônus e Duda não tem alvo para a Armadilha');
    expect(text).not.toContain('no limite');
  });
});
