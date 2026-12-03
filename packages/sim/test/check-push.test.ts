// O rigor dos hooks é proporcional ao que mudou (`scripts/check-level.ts` e `scripts/check-push.ts`, na raiz). Como o do
// pre-commit, o teste mora no `packages/sim`, que roda no Node puro e já tem o Vitest.
import { describe, expect, it } from 'vitest';
import { preCommitCommands } from '../../../scripts/check-fast.ts';
import { levelFor } from '../../../scripts/check-level.ts';
import { pushCommands, pushedFiles, type Git } from '../../../scripts/check-push.ts';

const ZEROS = '0'.repeat(40);
const line = (local: string, remote: string): string => `refs/heads/x ${local} refs/heads/x ${remote}\n`;

/** Um git de mentira: responde pela linha de comando; o que não estiver na tabela falha. */
const fakeGit =
  (answers: Record<string, string>): Git =>
  (args) =>
    answers[args.join(' ')] ?? null;

describe('o nível do check pelos arquivos', () => {
  it('só documentação não roda nada', () => {
    expect(levelFor(['CLAUDE.md', 'packages/web/CLAUDE.md', 'docs/memoria/notas/x.md', 'docs/superpowers/specs/a/b.webp'])).toBe(
      'nenhum',
    );
  });

  it('a spec do motor, que um teste lê, roda o completo', () => {
    expect(levelFor(['docs/superpowers/specs/2026-10-15-jogo-coringa-regras-motor-design.md'])).toBe('completo');
  });

  it('só interface visual da web roda o rápido', () => {
    expect(
      levelFor([
        'packages/web/src/ui/table/PlayArt.tsx',
        'packages/web/src/styles.css',
        'packages/web/src/looks/egipcio/index.ts',
        'packages/web/src/ui/menu/menu.css',
        'packages/web/test/ui/play-art.test.tsx',
        'packages/web/e2e/drag.spec.ts',
        'README.md',
      ]),
    ).toBe('rapido');
  });

  it.each([
    'packages/engine/src/combat.ts',
    'packages/protocol/src/looks.ts',
    'packages/sim/src/match.ts',
    'packages/server/src/core/game.ts',
    'packages/web/src/model/timeline.ts',
    'packages/web/src/app/router.ts',
    'packages/web/src/looks/load.ts',
    'packages/web/src/ui/useSession.ts',
    'packages/web/src/ui/table/useTableLooks.ts',
    'packages/web/src/ui/anim/Stage.tsx',
    'packages/web/src/ui/screens/RoomGate.tsx',
    'packages/web/src/assets/lusacan/lusacan-logo-fundo-claro.svg',
    'packages/web/src/main.tsx',
    'packages/web/vite.config.ts',
    'packages/web/package.json',
    'package.json',
    'pnpm-lock.yaml',
    'scripts/check-push.ts',
    '.github/workflows/check.yml',
  ])('regra, lógica ou configuração roda o completo: %s', (file) => {
    expect(levelFor(['README.md', 'packages/web/src/ui/parts.tsx', file])).toBe('completo');
  });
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
  it('pre-push: nada para documentação, lint e typecheck para a interface, check para o resto e na dúvida', () => {
    expect(pushCommands(['README.md'])).toEqual([]);
    expect(pushCommands(['packages/web/src/ui/parts.tsx'])).toEqual([['lint'], ['typecheck']]);
    expect(pushCommands(['packages/engine/src/combat.ts'])).toEqual([['check']]);
    expect(pushCommands(null)).toEqual([['check']]);
  });

  it('pre-commit: só documentação não roda nada', () => {
    expect(preCommitCommands(['CLAUDE.md'], ['CLAUDE.md'])).toEqual([]);
  });

  it('pre-commit: apagar código junto com documentação ainda roda lint e typecheck', () => {
    expect(preCommitCommands(['CLAUDE.md', 'packages/sim/src/match.ts'], ['CLAUDE.md'])).toEqual([['lint'], ['typecheck']]);
  });
});
