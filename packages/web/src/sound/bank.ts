// O banco de amostras (spec dos sons premium §5.1 a §5.3): as gravações CC0 de papel, cartão, madeira e pano que dão corpo aos sons
// frequentes. Mora no chunk tardio do som, junto do sintetizador: só carrega depois do primeiro gesto, e nada espera por ele. Enquanto
// não chegou, ou se um arquivo falhar, a pista toca só a parte sintetizada.

/** Os bancos: cada um junta as variações de um mesmo gesto (`<banco>-<nn>.wav` em `samples/`). */
export const BANK_NAMES = [
  'voo',
  'assenta',
  'leque',
  'vira',
  'embaralha',
  'racha',
  'pano',
  'baque-leve',
  'baque-medio',
  'baque-forte',
  'toque',
  'roca',
] as const;

export type BankName = (typeof BANK_NAMES)[number];

export interface SampleBank {
  /** Uma variação sorteada do banco, nunca a mesma da última vez (com uma só, ela); `null` se o banco está vazio. */
  pick(name: BankName): AudioBuffer | null;
}

export function createBank(buffers: Partial<Record<BankName, AudioBuffer[]>>, random: () => number = Math.random): SampleBank {
  const last = new Map<BankName, number>();
  return {
    pick: (name) => {
      const list = buffers[name] ?? [];
      if (list.length === 0) return null;
      const previous = last.get(name);
      let index: number;
      if (list.length === 1 || previous === undefined) index = Math.floor(random() * list.length);
      else {
        // Sorteia entre as outras: pula a última, para nunca sair a mesma duas vezes seguidas.
        index = Math.floor(random() * (list.length - 1));
        if (index >= previous) index++;
      }
      index = Math.min(index, list.length - 1);
      last.set(name, index);
      return list[index]!;
    },
  };
}

const FILE = /([a-z]+(?:-[a-z]+)*)-\d+\.wav$/;
const isBank = (name: string): name is BankName => (BANK_NAMES as readonly string[]).includes(name);

/**
 * Baixa e decodifica as amostras, todas em paralelo. `urls` vem de `bankUrls` (a chave é o caminho do arquivo, o valor a URL servida). O
 * arquivo que a rede recusa ou que o navegador não decodifica fica de fora, sem erro: o banco sai com o que chegou.
 */
export async function loadBank(
  ctx: BaseAudioContext,
  urls: Record<string, string>,
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<SampleBank> {
  const wanted = Object.keys(urls)
    .sort()
    .flatMap((path) => {
      const name = FILE.exec(path)?.[1];
      return name !== undefined && isBank(name) ? [{ name, url: urls[path]! }] : [];
    });
  const settled = await Promise.allSettled(
    wanted.map(async ({ name, url }) => {
      const response = await fetchFile(url);
      if (!response.ok) throw new Error(`amostra recusada: ${url}`);
      return { name, buffer: await ctx.decodeAudioData(await response.arrayBuffer()) };
    }),
  );
  const buffers: Partial<Record<BankName, AudioBuffer[]>> = {};
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    (buffers[result.value.name] ??= []).push(result.value.buffer);
  }
  return createBank(buffers);
}

/** As URLs das amostras, como o Vite as serve (fora do JavaScript: só o texto da URL entra no chunk do som). */
export function bankUrls(): Record<string, string> {
  return import.meta.glob<string>('./samples/*.wav', { query: '?url', import: 'default', eager: true });
}
