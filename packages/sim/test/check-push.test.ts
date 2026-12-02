// Os hooks leves (`scripts/check-level.ts` e `scripts/check-push.ts`, na raiz). Como o do pre-commit, o teste mora no
// `packages/sim`, que roda no Node puro e já tem o Vitest.
import { describe, expect, it } from 'vitest';
import { preCommitCommands } from '../../../scripts/check-fast.ts';
import { onlyDocs } from '../../../scripts/check-level.ts';
import { pushCommands, pushedFiles, type Git } from '../../../scripts/check-push.ts';

const ZEROS = '0'.repeat(40);
const line = (local: string, remote: string): string => `refs/heads/x ${local} refs/heads/x ${remote}\n`;

/** Um git de mentira: responde pela linha de comando; o que não estiver na tabela falha. */
const fakeGit =
  (answers: Record<string, string>): Git =>
  (args) =>
    answers[args.join(' ')] ?? null;

describe('o que conta como documentação', () => {
  it('Markdown em qualquer lugar e o que mora em docs/', () => {
    expect(onlyDocs(['CLAUDE.md', 'packages/web/CLAUDE.md', 'docs/superpowers/specs/a/b.webp'])).toBe(true);
  });

  it.each(['packages/engine/src/combat.ts', 'packages/web/src/styles.css', 'package.json', '.github/workflows/check.yml'])(
    'um arquivo de código ou configuração basta para não ser: %s',
    (file) => {
      expect(onlyDocs(['README.md', file])).toBe(false);
    },
  );
});

describe('os arquivos que o push leva', () => {
  it('numa branch que já existe, compara com o que está no remoto, sem esconder a origem de um arquivo movido', () => {
    const git = fakeGit({ 'diff --name-only --no-renames bbb aaa': 'README.md\npackages/sim/src/match.ts\n' });
    expect(pushedFiles(line('aaa', 'bbb'), git)).toEqual(['README.md', 'packages/sim/src/match.ts']);
  });

  it('numa branch nova, compara com o ponto de saída da main', () => {
    const git = fakeGit({ 'merge-base origin/main aaa': 'ccc\n', 'diff --name-only --no-renames ccc aaa': 'README.md\n' });
    expect(pushedFiles(line('aaa', ZEROS), git)).toEqual(['README.md']);
  });

  it('apagar uma branch no remoto não leva arquivo', () => {
    expect(pushedFiles(line(ZEROS, 'bbb'), fakeGit({}))).toEqual([]);
  });

  it('sem informação devolve null: stdin vazio, git que falha ou linha torta', () => {
    expect(pushedFiles('', fakeGit({}))).toBeNull();
    expect(pushedFiles(line('aaa', 'bbb'), fakeGit({}))).toBeNull();
    expect(pushedFiles(line('aaa', ZEROS), fakeGit({}))).toBeNull();
    expect(pushedFiles('lixo\n', fakeGit({}))).toBeNull();
  });
});

describe('os comandos de cada hook', () => {
  it('pre-push: nada para documentação; para código ou na dúvida, só lint e typecheck, nunca o check completo', () => {
    expect(pushCommands(['README.md'])).toEqual([]);
    expect(pushCommands(['packages/engine/src/combat.ts'])).toEqual([['lint'], ['typecheck']]);
    expect(pushCommands(null)).toEqual([['lint'], ['typecheck']]);
  });

  it('pre-commit: só documentação não roda nada', () => {
    expect(preCommitCommands(['CLAUDE.md'], ['CLAUDE.md'])).toEqual([]);
  });

  it('pre-commit: apagar código junto com documentação ainda roda lint e typecheck', () => {
    expect(preCommitCommands(['CLAUDE.md', 'packages/sim/src/match.ts'], ['CLAUDE.md'])).toEqual([['lint'], ['typecheck']]);
  });
});
