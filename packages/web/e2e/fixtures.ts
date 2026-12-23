// As partidas gravadas de `e2e/fixtures/`, prontas para a conta de mentira (`mockAccount`). Cada uma sai com a data de agora.
import { readFileSync } from 'node:fs';

export type FixtureGame = Record<string, unknown>;

/** As partidas da fixture `name` (o arquivo sem `.json`), com a `date` de agora. */
export function fixtureGames(name: string): FixtureGame[] {
  const games = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')) as FixtureGame[];
  const now = Date.now();
  return games.map((game) => ({ ...game, date: now }));
}

/** As partidas da fixture `name`, em texto. */
export const fixtureText = (name: string): string => JSON.stringify(fixtureGames(name));
