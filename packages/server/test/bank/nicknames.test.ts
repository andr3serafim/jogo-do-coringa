import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bank } from './bank.ts';

type Claim = { ok: true; nickname: string } | { ok: false; error: string; until?: string };

let bank: Bank;
let ana: string;
let bia: string;

beforeAll(async () => {
  bank = await Bank.open();
}, 60_000);
afterAll(() => bank.close());

beforeEach(async () => {
  await bank.reset();
  ana = await bank.account();
  bia = await bank.account();
});

async function claim(account: string, nickname: string | null): Promise<Claim> {
  const { rows, code } = await bank.as<{ out: Claim }>('service_role', 'select public.claim_nickname($1, $2) as out', [account, nickname]);
  if (code !== undefined) throw new Error(code);
  return rows[0]!.out;
}
/** O apelido em uso, como o servidor do jogo o vê. */
async function nicknameOf(account: string): Promise<string | null> {
  const { rows } = await bank.as<{ out: { nickname: string | null } }>('service_role', 'select public.seat_card($1) as out', [account]);
  return rows[0]!.out.nickname;
}
async function progressOf(account: string): Promise<{ nickname: string | null; nicknameFreeAt: string | null }> {
  const { rows } = await bank.as<{ out: { nickname: string | null; nicknameFreeAt: string | null } }>(
    'authenticated',
    'select public.my_progress() as out',
    [],
    account,
  );
  return rows[0]!.out;
}
const keys = async (...nicknames: string[]): Promise<string[]> =>
  (await bank.query<{ key: string }>('select private.nickname_key(n) as key from unnest($1::text[]) as n', [nicknames])).map((row) => row.key);
/** Faz de conta que tantos dias se passaram desde a última troca. */
const pass = (days: number): Promise<unknown> =>
  bank.query('update private.nicknames set released_at = released_at - make_interval(days => $1)', [days]);

describe('o que é o mesmo apelido', () => {
  it('caixa, acento, espaço e letra invisível não diferenciam', async () => {
    const same = await keys('André', ' AN dre', 'an\u200bdre', 'Andre\u0301', 'ANDRÉ\ufe0f', '\u202eandre', 'ＡＮＤＲＥ', 'an\u00a0dre');
    expect(new Set(same)).toEqual(new Set(['andre']));
  });

  it.each(['\u3164', '\uffa0', '\u115f', '\u1160', '\u2800', '\u180e', '\u061c', '\u034f', '\u17b4'])('a letra invisível %j não faz um segundo apelido igual na tela', async (blank) => {
    expect(await keys(`Du${blank}da`)).toEqual(['duda']);
    expect(await claim(ana, blank)).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('pontuação e emoji diferenciam', async () => {
    const other = await keys('Duda', 'Duda.', 'a_b-c', 'abc', '🔥🔥', '🔥');
    expect(new Set(other).size).toBe(6);
  });

  it.each(['', '   ', '\u200b', '\u0301', 'a'.repeat(21), 'a\nb', null])('%j não vale', async (nickname) => {
    expect(await claim(ana, nickname)).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('20 letras valem, mesmo de emoji', async () => {
    expect(await claim(ana, '🔥'.repeat(20))).toEqual({ ok: true, nickname: '🔥'.repeat(20) });
  });
});

describe('quem pode', () => {
  it.each([
    [`claim_nickname('00000000-0000-4000-8000-000000000000', 'x')`, ['public', 'private']],
    [`apply_pending('00000000-0000-4000-8000-000000000000')`, ['private']],
    ['seed_nicknames()', ['private']],
  ])('%s: a pessoa, não', async (fn, schemas) => {
    for (const role of ['anon', 'authenticated'] as const) {
      for (const schema of schemas) expect((await bank.as(role, `select ${schema}.${fn}`, [], ana)).code).toBe('42501');
    }
  });

  it('a tabela é fechada a todos', async () => {
    for (const role of ['anon', 'authenticated', 'service_role'] as const) {
      expect((await bank.as(role, 'select * from private.nicknames')).code).toBe('42501');
    }
  });

  it('conta que não existe', async () => {
    expect(await claim(crypto.randomUUID(), 'Ana')).toEqual({ ok: false, error: 'NO_ACCOUNT' });
  });
});

describe('a reserva', () => {
  it('o primeiro leva; o segundo fica com o que já tinha', async () => {
    expect(await claim(bia, 'Bia')).toEqual({ ok: true, nickname: 'Bia' });
    expect(await claim(ana, 'André')).toEqual({ ok: true, nickname: 'André' });
    expect(await claim(bia, 'andre')).toEqual({ ok: false, error: 'TAKEN' });
    expect([await nicknameOf(ana), await nicknameOf(bia)]).toEqual(['André', 'Bia']);
    // A recusa não gastou a troca.
    expect(await claim(bia, 'Beatriz')).toEqual({ ok: true, nickname: 'Beatriz' });
  });

  it('a primeira escolha não conta como troca; a segunda troca espera 30 dias', async () => {
    await claim(ana, 'Ana');
    expect(await progressOf(ana)).toMatchObject({ nickname: 'Ana', nicknameFreeAt: null });
    expect(await claim(ana, 'Aninha')).toEqual({ ok: true, nickname: 'Aninha' });

    const refused = await claim(ana, 'Anita');
    expect(refused).toEqual({ ok: false, error: 'TOO_SOON', until: expect.any(String) as string });
    const until = (refused as { until: string }).until;
    const days = (Date.parse(until) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.99);
    expect(days).toBeLessThanOrEqual(30.01);
    expect(await progressOf(ana)).toMatchObject({ nickname: 'Aninha', nicknameFreeAt: until });

    await pass(31);
    expect(await progressOf(ana)).toMatchObject({ nicknameFreeAt: null });
    expect(await claim(ana, 'Anita')).toEqual({ ok: true, nickname: 'Anita' });
  });

  it('mudar só caixa ou acento não é troca', async () => {
    await claim(ana, 'Ana');
    await claim(ana, 'duda');
    expect(await claim(ana, 'Dúda')).toEqual({ ok: true, nickname: 'Dúda' });
    expect(await nicknameOf(ana)).toBe('Dúda');
  });

  it('o apelido solto fica guardado por 30 dias, e depois é de quem pedir', async () => {
    await claim(ana, 'Ana');
    await claim(ana, 'Aninha');
    expect(await claim(bia, 'ana')).toEqual({ ok: false, error: 'TAKEN' });
    await pass(29);
    expect(await claim(bia, 'ana')).toEqual({ ok: false, error: 'TAKEN' });
    await pass(2);
    expect(await claim(bia, 'ana')).toEqual({ ok: true, nickname: 'ana' });
    expect([await nicknameOf(ana), await nicknameOf(bia)]).toEqual(['Aninha', 'ana']);
  });

  it('excluir a conta solta o apelido na hora', async () => {
    await claim(ana, 'Ana');
    await claim(ana, 'Aninha');
    await bank.query('delete from auth.users where id = $1', [ana]);
    expect(await claim(bia, 'Ana')).toEqual({ ok: true, nickname: 'Ana' });
    expect(await bank.query('select nickname from private.nicknames')).toEqual([{ nickname: 'Ana' }]);
  });

  it('vale também com o XP desligado', async () => {
    await bank.set('xp_on', 0, '-infinity');
    expect(await claim(ana, 'Ana')).toEqual({ ok: true, nickname: 'Ana' });
    expect(await nicknameOf(ana)).toBe('Ana');
  });

  it('não muda o XP de quem escolhe', async () => {
    await bank.give(ana, 1320);
    await claim(ana, 'Ana');
    expect(await bank.profile(ana)).toEqual({ xp: 1320, level: 5, top_level: 5 });
  });
});

describe('os apelidos de antes', () => {
  const seed = async (): Promise<number> => (await bank.query<{ n: number }>('select private.seed_nicknames() as n'))[0]!.n;

  it('na repetição, fica com a conta mais antiga, e rodar de novo não muda nada', async () => {
    const newer = await bank.account('duda', '2026-12-20T00:00:00Z');
    const older = await bank.account('Duda', '2026-12-10T00:00:00Z');
    const invalid = await bank.account('\u200b');
    const long = await bank.account('a'.repeat(21));
    const alone = await bank.account('Zé');
    expect(await seed()).toBe(2);
    expect(await Promise.all([older, newer, invalid, long, alone, ana].map(nicknameOf))).toEqual(['Duda', null, null, null, 'Zé', null]);
    expect(await seed()).toBe(0);
    expect(await nicknameOf(older)).toBe('Duda');
  });

  it('quem já escolheu fica com o que escolheu', async () => {
    const chosen = await bank.account('Velho');
    await claim(chosen, 'Novo');
    expect(await seed()).toBe(0);
    expect(await nicknameOf(chosen)).toBe('Novo');
  });
});
