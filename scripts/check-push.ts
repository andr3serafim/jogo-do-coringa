// Pre-push proporcional (`check-level.ts`): só documentação não roda nada; só a interface visual da web roda lint e
// typecheck (os testes relacionados já rodaram no pre-commit); o resto roda o `pnpm check`. A CI roda tudo, sempre.
// O git entrega no stdin uma linha por ref: `<ref local> <sha local> <ref remota> <sha remoto>`.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { runPnpm } from './check-fast.ts';
import { levelFor } from './check-level.ts';

/** Roda um comando do git e devolve a saída, ou `null` se ele falhar. */
export type Git = (args: string[]) => string | null;

const isZero = (sha: string): boolean => /^0+$/.test(sha);

/** Os arquivos que o push leva, ou `null` quando não dá para saber. */
export function pushedFiles(stdin: string, git: Git): string[] | null {
  const lines = stdin.split('\n').filter((line) => line.trim() !== '');
  if (lines.length === 0) return null;
  const files = new Set<string>();
  for (const line of lines) {
    const [, local, , remote] = line.trim().split(/\s+/);
    if (!local || !remote) return null;
    if (isZero(local)) continue; // apagar uma branch no remoto não leva arquivo
    const base = isZero(remote) ? git(['merge-base', 'origin/main', local])?.trim() : remote;
    if (!base) return null;
    // `--no-renames`: um código movido para `docs/` tem de aparecer também no caminho antigo.
    const diff = git(['diff', '--name-only', '--no-renames', base, local]);
    if (diff === null) return null;
    for (const file of diff.split('\n').filter(Boolean)) files.add(file);
  }
  return [...files];
}

/** Os comandos do pre-push para os arquivos do push. */
export function pushCommands(files: string[] | null): string[][] {
  const level = files === null ? 'completo' : levelFor(files);
  if (level === 'nenhum') return [];
  return level === 'rapido' ? [['lint'], ['typecheck']] : [['check']];
}

const runGit: Git = (args) => {
  const out = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.status === 0 ? out.stdout : null;
};

function readStdin(): string {
  if (process.stdin.isTTY) return '';
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

if (import.meta.main) {
  const commands = pushCommands(pushedFiles(readStdin(), runGit));
  if (commands.length === 0) console.log('pre-push: só documentação, nada a checar.');
  process.exitCode = runPnpm(commands, 'pre-push');
}
