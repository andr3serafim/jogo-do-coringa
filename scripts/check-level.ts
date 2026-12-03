// O rigor dos hooks é proporcional ao que mudou, decidido só pelo caminho dos arquivos. Na dúvida, o completo.

/** `nenhum`: só documentação. `rapido`: só a interface visual da web. `completo`: regra, lógica, configuração ou o resto. */
export type Level = 'nenhum' | 'rapido' | 'completo';

/** Documentos que um teste lê (`packages/engine/test/spec-events.test.ts`): mudar um deles pode reprovar o check. */
const TESTED_DOCS = new Set(['docs/superpowers/specs/2026-10-15-jogo-coringa-regras-motor-design.md']);

const isDoc = (file: string): boolean => !TESTED_DOCS.has(file) && (file.endsWith('.md') || file.startsWith('docs/'));

/**
 * A interface visual da web: componentes e estilos, arte e os testes deles. Ficam de fora, de propósito, o estado e os
 * fluxos (`src/model`, `src/app`, os `.ts` de `src/ui` — hooks e lojas —, a animação em `src/ui/anim`, as telas em
 * `src/ui/screens`, os `.ts` soltos de `src/looks`), os SVG de `src/assets`, que um teste confere contra o gerador, e
 * as configurações do pacote.
 */
const VISUAL =
  /^packages\/web\/(src\/ui\/(?!anim\/|screens\/).+\.(tsx|css)$|src\/looks\/[^/]+\/|src\/[^/]+\.css$|art\/|public\/|e2e\/|test\/ui\/)/;

/** O nível pedido por um conjunto de arquivos (caminhos com `/`, a partir da raiz). */
export function levelFor(files: string[]): Level {
  if (files.every(isDoc)) return 'nenhum';
  return files.every((file) => isDoc(file) || VISUAL.test(file)) ? 'rapido' : 'completo';
}
