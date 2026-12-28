// O correio de mentira dos testes, como o banco o manda (`my_letters`): uma carta nova com presente, uma nova só com o recado, e uma antiga já paga.
import type { Letter, Mail } from '../src/model/mail.ts';

export const letter = (extra: Partial<Letter> = {}): Letter => ({
  id: 'c1',
  body: 'Oi! Passei para dizer que o seu lugar segue guardado.',
  coins: 0,
  items: {},
  sentAt: '2026-12-26T00:40:01.123+00:00',
  read: true,
  taken: false,
  ...extra,
});

export const GIFT = letter({ id: 'c3', body: 'Desculpe a queda de ontem.\nFica um presente.', coins: 100, items: { ovo: 1 }, sentAt: '2026-12-28T15:00:00+00:00', read: false });
export const NOTE = letter({ id: 'c2', body: 'Bem-vindo ao jogo!', sentAt: '2026-12-27T15:00:00+00:00', read: false });
export const OLD = letter({ body: 'Valeu por achar aquele erro.', coins: 1, taken: true });

export const mailOfThree = (extra: Partial<Mail> = {}): Mail => ({ letters: [GIFT, NOTE, OLD], coins: 467, ...extra });

/** As mesmas cartas depois de lidas, com o presente de `ids` já pego: é o que o banco responde dali em diante. */
export const after = (mail: Mail, coins: number | null, ...ids: string[]): Mail => ({
  letters: mail.letters.map((each) => ({ ...each, read: true, taken: each.taken || ids.includes(each.id) })),
  coins,
});
