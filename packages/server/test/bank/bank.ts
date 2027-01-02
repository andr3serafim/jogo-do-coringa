import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { Receipt } from '../../src/core/receipts.ts';

/** O mínimo do Supabase de que as migrações precisam: os papéis, as contas e quem está pedindo. */
const SUPABASE = `
  set timezone = 'UTC';
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema supabase_migrations;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb, created_at timestamptz not null default now());
  create table auth.identities (id uuid primary key, user_id uuid references auth.users (id) on delete cascade);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`;

const MIGRATIONS = new URL('../../../../supabase/migrations/', import.meta.url);

export type Role = 'anon' | 'authenticated' | 'service_role';
type Row = Record<string, unknown>;

export interface LogRow extends Row {
  source: string;
  reason: string;
  pool: string;
  day: string;
  full_xp: number;
  xp: number;
  level_before: number;
  level_after: number;
}

/** Um movimento da carteira. */
export interface WalletRow extends Row {
  source: string;
  reason: string;
  coins: number;
  items: Record<string, number>;
  origin: string;
  day: string;
}

/** Uma linha paga por conquista: `medal` é `<id>:<grau>`, ou `<id>:<grau>:<item>`. */
export interface MedalRow extends Row {
  medal: string;
  coins: number;
  items: Record<string, number>;
  /** A partida, o treino ou a carta que a deu; nula se nada a deu na hora, como a de antes de ligar. */
  cause: string | null;
}

/** O banco das contas num Postgres descartável, com as migrações de verdade. */
export class Bank {
  readonly #db: PGlite;
  readonly #values: string;
  #clock: string | null = null;
  /** Os avisos do banco desde o último `reset`. */
  readonly warnings: string[] = [];

  private constructor(db: PGlite, values: string) {
    this.#db = db;
    this.#values = values;
  }

  /** `until` para antes dessa migração: o banco como ela o encontra. */
  static async open({ until }: { until?: string } = {}): Promise<Bank> {
    const db = new PGlite();
    await db.exec(SUPABASE);
    for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql') && (until === undefined || name < until)).sort()) {
      await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
    }
    // Só o valor que vale agora, como se sempre tivesse valido: com duas versões da mesma chave, o teste mudaria a que já não vale.
    const [row] = (
      await db.query<{ all: string }>(
        `select coalesce(jsonb_agg(v), '[]')::text as all
         from (select distinct on (g.key) g.key, '-infinity'::timestamptz as since, g.value from private.game_values as g order by g.key, g.since desc) as v`,
      )
    ).rows;
    return new Bank(db, row!.all);
  }

  close(): Promise<void> {
    return this.#db.close();
  }

  /** Aplica uma migração a um banco aberto com `until`. */
  async apply(file: string): Promise<void> {
    await this.#db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }

  /** Sem contas e com os valores da migração, só que com o XP ligado. */
  async reset(): Promise<void> {
    await this.clock(null);
    this.warnings.length = 0;
    await this.query('delete from auth.users');
    // Os acessos, as semanas do ranking e os apelidos proibidos não são de conta nenhuma, e por isso não saem com elas.
    await this.query('delete from private.visits');
    await this.query('delete from private.rank_weeks');
    await this.query('delete from private.banned_nicknames');
    await this.query('delete from private.game_values');
    await this.query('insert into private.game_values select * from jsonb_populate_recordset(null::private.game_values, $1::jsonb)', [this.#values]);
    await this.set('xp_on', 1, '-infinity');
  }

  /**
   * Para o relógio do ranking numa hora; nulo o solta. A semana vira numa hora certa, e mover as linhas no tempo não prova isso. Só o ranking o lê: o
   * resto do banco segue na hora de verdade.
   */
  async clock(at: string | null): Promise<void> {
    if (at === this.#clock) return;
    const now = at === null ? 'now()' : `'${new Date(at).toISOString()}'::timestamptz`;
    await this.query(`create or replace function private.rank_now() returns timestamptz language sql stable security definer set search_path = '' as $$ select ${now} $$`);
    this.#clock = at;
  }

  /** Como dono do banco. */
  async query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    const { rows } = await this.#db.query<T>(sql, params, { onNotice: (notice) => this.warnings.push(notice.message ?? '') });
    return rows;
  }

  /** Como um dos papéis da API; `account` é quem está com a sessão aberta. A recusa vira o código do erro. */
  async as<T = Row>(role: Role, sql: string, params: unknown[] = [], account = ''): Promise<{ rows: T[]; code?: string }> {
    await this.#db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [account]);
    await this.#db.exec(`set role ${role}`);
    try {
      return { rows: await this.query<T>(sql, params) };
    } catch (error) {
      return { rows: [], code: (error as { code?: string }).code ?? String(error) };
    } finally {
      await this.#db.exec('reset role');
    }
  }

  /** Muda um valor do jogo a partir de uma hora. */
  async set(key: string, value: unknown, since: string): Promise<void> {
    await this.query('insert into private.game_values (key, since, value) values ($1, $2, $3::jsonb) on conflict (key, since) do update set value = excluded.value', [
      key,
      since,
      JSON.stringify(value),
    ]);
  }

  async account(nickname?: string, createdAt = '2026-12-01T12:00:00Z'): Promise<string> {
    const id = crypto.randomUUID();
    await this.query('insert into auth.users (id, raw_user_meta_data, created_at) values ($1, $2::jsonb, $3)', [
      id,
      JSON.stringify(nickname === undefined ? {} : { apelido: nickname }),
      createdAt,
    ]);
    return id;
  }

  /** Uma conta que administra o jogo. */
  async admin(): Promise<string> {
    const id = await this.account();
    await this.query('insert into private.admins (account) values ($1)', [id]);
    return id;
  }

  /** Entrega um recibo como o servidor do jogo o faz. `endedAt` aceita a hora escrita. */
  async receipt(account: string, over: Partial<Omit<Receipt, 'account' | 'endedAt'>> & { endedAt: string }): Promise<void> {
    const endedAt = Date.parse(over.endedAt);
    const receipt: Receipt = {
      opponent: null,
      room: `K7M2QX-${endedAt - 600_000}`,
      gameNo: 1,
      origin: 'INVITE',
      hp: 500,
      result: 'WIN',
      cause: 'NORMAL',
      finalBlow: 'ATTACK',
      hpLeft: 120,
      leftBy: null,
      rounds: 9,
      startedAt: endedAt - 600_000,
      rulesVersion: 26,
      look: null,
      feats: {} as Receipt['feats'],
      ...over,
      account,
      endedAt,
    };
    const { code } = await this.as('service_role', 'select public.record_receipt($1::jsonb)', [JSON.stringify(receipt)]);
    if (code !== undefined) throw new Error(`record_receipt: ${code}`);
  }

  /** O extrato de uma conta, da partida mais velha para a mais nova. */
  log(account: string): Promise<LogRow[]> {
    return this.query<LogRow>('select *, day::text as day from private.xp_log where account = $1 order by ended_at, source, game_no', [account]);
  }

  /** Os guizos e os itens de uma conta, do movimento mais velho para o mais novo. */
  wallet(account: string): Promise<WalletRow[]> {
    return this.query<WalletRow>('select source, reason, coins, items, origin, day::text as day from private.wallet_log where account = $1 order by at, source', [
      account,
    ]);
  }

  /** O que uma conta recebeu por conquistas, em ordem alfabética. */
  achievements(account: string): Promise<MedalRow[]> {
    return this.query<MedalRow>(
      `select substr(source, length('conquista:') + 1) as medal, coins, items, cause from private.wallet_log
       where account = $1 and reason = 'ACHIEVEMENT' and starts_with(source, 'conquista:') order by source collate "C"`,
      [account],
    );
  }

  async profile(account: string): Promise<{ xp: number; level: number; top_level: number } | undefined> {
    const [row] = await this.query<{ xp: number; level: number; top_level: number }>(
      'select xp, private.level_of(xp) as level, top_level from private.profiles where account = $1',
      [account],
    );
    return row;
  }

  /** XP de antes, numa partida de um dia que nenhum teste usa. */
  async give(account: string, xp: number): Promise<void> {
    await this.query('insert into private.profiles (account, xp, top_level) values ($1, $2::integer, private.level_of($2::integer))', [account, xp]);
    await this.query(
      `insert into private.xp_log (account, source, game_no, ended_at, day, reason, pool, full_xp, xp, level_before, level_after)
       values ($1, 'antes', 1, '2026-01-01T12:00:00Z', '2026-01-01', 'WIN', 'PEOPLE', $2::integer, $2::integer, 1, private.level_of($2::integer))`,
      [account, xp],
    );
  }

  /** As contas em que o XP não é a soma do extrato: nenhuma, sempre. */
  mismatches(): Promise<Row[]> {
    return this.query(`select p.account, p.xp from private.profiles as p
      where p.xp <> (select coalesce(sum(l.xp), 0) from private.xp_log as l where l.account = p.account)`);
  }
}
