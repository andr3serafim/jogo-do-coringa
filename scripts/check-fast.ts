// Pre-commit rápido. Só documentação em stage não roda nada (`check-level.ts`). Com código, roda lint e typecheck do
// repositório inteiro e, de testes, só os relacionados aos arquivos em stage: `vitest related --run` em cada pacote
// que teve arquivo alterado. Fica de fora o projeto workerd do servidor (`vitest.worker.config.ts`): o
// `vitest related` usa só a configuração do Node. O pre-push (`check-push.ts`) e a CI cobrem o que este atalho deixa
// passar (workerd, cobertura, smoke, testes de outros pacotes que dependem do arquivo alterado).
import { spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { levelFor } from './check-level.ts';

export interface PackageFiles {
  /** Pasta do pacote, relativa à raiz do repositório (`packages/sim`). */
  dir: string;
  /** Arquivos de código do pacote, relativos à pasta dele (`src/match.ts`). */
  files: string[];
}

/**
 * Só código TypeScript entra no `vitest related`: `.ts` e os componentes `.tsx` da web. As declarações geradas
 * (`*.d.ts`) ficam de fora.
 */
const isSource = (file: string): boolean => (file.endsWith('.ts') || file.endsWith('.tsx')) && !file.endsWith('.d.ts');

/** Agrupa os arquivos em stage (caminhos com `/`, a partir da raiz) por pacote em `packages/*`. */
export function groupByPackage(stagedFiles: string[]): PackageFiles[] {
  const groups = new Map<string, string[]>();
  for (const raw of stagedFiles) {
    const file = raw.trim().replaceAll('\\', '/');
    const match = /^(packages\/[^/]+)\/(.+)$/.exec(file);
    if (!match || !isSource(file)) continue;
    const [, dir, rest] = match as unknown as [string, string, string];
    groups.set(dir, [...(groups.get(dir) ?? []), rest]);
  }
  return [...groups].map(([dir, files]) => ({ dir, files }));
}

/** Os comandos do pre-commit, em ordem: lint, typecheck e um `vitest related` por pacote alterado. */
export function fastCommands(stagedFiles: string[]): string[][] {
  return [
    ['lint'],
    ['typecheck'],
    ...groupByPackage(stagedFiles).map(({ dir, files }) => [
      '--filter',
      `./${dir}`,
      'exec',
      'vitest',
      'related',
      '--run',
      '--passWithNoTests',
      ...files,
    ]),
  ];
}

/**
 * Os comandos do pre-commit. `staged` é tudo o que está em stage, apagados inclusive, e decide se há o que checar;
 * `present` são os que ainda existem, para o `vitest related`.
 */
export function preCommitCommands(staged: string[], present: string[]): string[][] {
  return levelFor(staged) === 'nenhum' ? [] : fastCommands(present);
}

function stagedFiles(...filter: string[]): string[] {
  const out = spawnSync('git', ['diff', '--cached', '--name-only', '--no-renames', ...filter], { encoding: 'utf8' });
  if (out.status !== 0) throw new Error(`git diff --cached falhou: ${out.stderr.trim()}`);
  return out.stdout.split('\n').filter(Boolean);
}

/**
 * O ambiente dos ganchos: o Vitest usa metade dos núcleos lógicos. Por padrão ele abre um processo para cada um, e só
 * a suíte da web já enche a máquina: os testes que esperam uma tela sob demanda (prazo de 1 s) passavam do prazo.
 * Quem define `VITEST_MAX_WORKERS` à mão continua mandando. A CI não passa por aqui.
 */
export function hookEnv(env: NodeJS.ProcessEnv, cores: number): NodeJS.ProcessEnv {
  if (env.VITEST_MAX_WORKERS) return env;
  return { ...env, VITEST_MAX_WORKERS: String(Math.max(1, Math.floor(cores / 2))) };
}

/** Roda os comandos do pnpm até o primeiro que falhar e devolve o código de saída. */
export function runPnpm(commands: string[][], hook: string): number {
  const win = process.platform === 'win32';
  const env = hookEnv(process.env, availableParallelism());
  for (const args of commands) {
    console.log(`\n> pnpm ${args.join(' ')}`);
    // No Windows o pnpm é um .cmd, que o spawnSync só abre pelo shell: um comando único, com os caminhos entre aspas
    // (passar args com `shell: true` é obsoleto no Node).
    const run = win
      ? spawnSync(`pnpm ${args.map((a) => `"${a}"`).join(' ')}`, { stdio: 'inherit', shell: true, env })
      : spawnSync('pnpm', args, { stdio: 'inherit', env });
    if (run.status !== 0) {
      console.error(`\n${hook} falhou em: pnpm ${args.join(' ')}`);
      return run.status ?? 1;
    }
  }
  return 0;
}

// `ACMR`: sem os apagados, que o vitest não consegue abrir.
if (import.meta.main) {
  process.exitCode = runPnpm(preCommitCommands(stagedFiles(), stagedFiles('--diff-filter=ACMR')), 'pre-commit');
}
