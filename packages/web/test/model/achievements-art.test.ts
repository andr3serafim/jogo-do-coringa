// Os desenhos das medalhas (`art/gerador/conquistas.ts`) contra o catálogo do banco: conquista nova sem figura apareceria só com o fundo.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { artUrl } from '../../src/ui/achievements/art.ts';

const ASSETS = join(import.meta.dirname, '../../src/assets');
const MIGRATIONS = join(import.meta.dirname, '../../../../supabase/migrations');
const COLORS = ['bronze', 'prata', 'ouro'];

/** Os `id` do catálogo, na ordem do banco. */
function catalogIds(): string[] {
  const file = readdirSync(MIGRATIONS).find((name) => name.endsWith('_conquistas.sql'))!;
  const catalog = /\('achievements', '-infinity', '(\[[\s\S]*?\])'\)/.exec(readFileSync(join(MIGRATIONS, file), 'utf8'))![1]!;
  return (JSON.parse(catalog) as { id: string }[]).map(({ id }) => id);
}

describe('os desenhos das conquistas', () => {
  const names = [...catalogIds(), 'secreta', ...COLORS, ...COLORS.map((color) => `${color}-lisa`)];

  it('há uma figura para cada conquista do banco, a interrogação, os três fundos e os três lisos, e nada sobrando', () => {
    expect(catalogIds()).toHaveLength(31);
    expect(names.filter((name) => artUrl(name) === undefined)).toEqual([]);
    expect(readdirSync(join(ASSETS, 'conquistas')).sort()).toEqual(names.map((name) => `${name}.webp`).sort());
  });

  it('nome que a web não conhece não tem desenho', () => {
    expect(artUrl('nasceu')).toBeUndefined();
  });

  it('nenhuma imagem passa de 20 KB', () => {
    const files = [...names.map((name) => `conquistas/${name}.webp`), 'guizos/titulo.webp'];
    expect(files.filter((file) => statSync(join(ASSETS, file)).size > 20 * 1024)).toEqual([]);
  });
});
