// O apelido no carimbo grande (spec 2026-12-22-busca-casual §2.3): em quantas linhas e de que tamanho. Puro: quem mede o texto é o
// `NameStamp`.

/** Acima disto, um apelido com espaço vira duas linhas. */
const ONE_LINE = 11;

/** As linhas do apelido: quebra no espaço que deixa a linha mais longa menor; no empate, no último. */
export function splitNickname(nickname: string): string[] {
  if (nickname.length <= ONE_LINE) return [nickname];
  let best: string[] = [nickname];
  let longest = Infinity;
  for (let at = nickname.indexOf(' '); at !== -1; at = nickname.indexOf(' ', at + 1)) {
    const lines = [nickname.slice(0, at), nickname.slice(at + 1)];
    const size = Math.max(...lines.map((line) => line.length));
    if (size <= longest) {
      longest = size;
      best = lines;
    }
  }
  return best;
}

/** Os caracteres como a pessoa os vê: um emoji composto é um só. */
function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text);
  return Array.from(new Intl.Segmenter('pt-BR').segment(text), ({ segment }) => segment);
}

/** Uma palavra que não cabe nem na letra mínima, em duas metades. */
export function halveWord(word: string): string[] {
  const letters = graphemes(word);
  if (letters.length < 2) return [word];
  const half = Math.ceil(letters.length / 2);
  return [letters.slice(0, half).join(''), letters.slice(half).join('')];
}

/** A letra que faz caber em `boxPx` o texto que, em `maxPx`, mede `measuredPx`. Sem medida, `maxPx`. */
export function fitFontPx(measuredPx: number, boxPx: number, maxPx: number, minPx: number): number {
  if (measuredPx <= 0 || boxPx <= 0) return maxPx;
  return Math.max(minPx, Math.min(maxPx, (maxPx * boxPx) / measuredPx));
}
