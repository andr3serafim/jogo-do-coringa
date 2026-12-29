// Os desenhos das medalhas (`art/gerador/conquistas.ts`) contra o catálogo do banco: conquista nova sem figura apareceria só com o fundo.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { artUrl } from '../../src/ui/achievements/art.ts';
import { bankCatalog } from '../achievements-fixtures.ts';

const ASSETS = join(import.meta.dirname, '../../src/assets');
const COLORS = ['bronze', 'prata', 'ouro'];

describe('os desenhos das conquistas', () => {
  const names = [...bankCatalog().map(({ id }) => id), 'secreta', ...COLORS, ...COLORS.map((color) => `${color}-lisa`)];

  it('há uma figura para cada conquista do banco, a interrogação, os três fundos e os três lisos, e nada sobrando', () => {
    expect(names).toHaveLength(31 + 1 + 6);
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
