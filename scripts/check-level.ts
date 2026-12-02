// Os hooks só distinguem documentação de código, pelo caminho dos arquivos. O check completo e o E2E não rodam em
// hook nenhum: só quando o autor pede.

const isDoc = (file: string): boolean => file.endsWith('.md') || file.startsWith('docs/');

/** Se o conjunto de arquivos (caminhos com `/`, a partir da raiz) não tem nada que os hooks precisem checar. */
export function onlyDocs(files: string[]): boolean {
  return files.every(isDoc);
}
