// O vídeo do Juízo Final baixado antes da cena (spec 2026-12-09 §6.2): inteiro, como `Blob`, uma vez por corte, quando uma Guarda
// chega ao limite (a mesa) ou quando o replay é de uma partida que acabou no Juízo Final. A cena toca a URL do blob: nada vem por
// streaming, então nada trava no meio dela. Sem o blob (não chegou, falhou, movimento reduzido, navegador sem H.264), a cena mostra
// o quadro parado do corte, que a pré-carga também pede. Mora no chunk das cenas: só entra por `loadScenes`.
import { FINAL_JUDGMENT_CODEC, type Cut } from '../../model/final-judgment.ts';

const FILES = import.meta.glob<string>('../../assets/juizo-final/*.{mp4,webp}', { eager: true, query: '?url', import: 'default' });

function fileOf(cut: Cut, kind: 'mp4' | 'webp'): string {
  const url = FILES[`../../assets/juizo-final/juizo-final-${cut}.${kind}`];
  if (url === undefined) throw new Error(`o arquivo juizo-final-${cut}.${kind} não está em src/assets/juizo-final`);
  return url;
}

const OTHER: Readonly<Record<Cut, Cut>> = { '16x9': '9x16', '9x16': '16x9' };

/** O que a cena toca: o vídeo (a URL do blob) de um corte, ou `null`, e o quadro parado desse corte. */
export interface FinalJudgmentMedia {
  cut: Cut;
  video: string | null;
  poster: string;
}

/** As URLs dos blobs que já chegaram, por corte. */
const videos = new Map<Cut, string>();
/** Os downloads em curso: os pedidos repetidos esperam o mesmo. */
const pending = new Map<Cut, Promise<void>>();
/** Os quadros parados já pedidos. */
const posters = new Set<Cut>();

/** O navegador toca o H.264 dos MP4 (perfil e nível)? Sem isso, a cena vai direto ao quadro parado. */
export function canPlayH264(): boolean {
  return document.createElement('video').canPlayType(`video/mp4; codecs="${FINAL_JUDGMENT_CODEC}"`) !== '';
}

/**
 * Pede o quadro parado do corte e, sem movimento reduzido e com H.264, baixa o vídeo dele. Uma vez por corte; uma falha (a rede
 * caiu, uma resposta de erro) é esquecida, para a próxima chamada tentar de novo. Nunca rejeita: quem chama não espera por ela.
 */
export function prefetchFinalJudgment(cut: Cut, reduced: boolean): Promise<void> {
  if (!posters.has(cut)) {
    posters.add(cut);
    new Image().src = fileOf(cut, 'webp');
  }
  if (reduced || videos.has(cut) || !canPlayH264()) return Promise.resolve();
  let download = pending.get(cut);
  if (download === undefined) {
    download = fetch(fileOf(cut, 'mp4'))
      .then((response) => {
        if (!response.ok) throw new Error(`o vídeo do Juízo Final respondeu ${response.status}`);
        return response.blob();
      })
      .then(
        (blob) => {
          videos.set(cut, URL.createObjectURL(blob));
        },
        () => undefined,
      )
      .finally(() => pending.delete(cut));
    pending.set(cut, download);
  }
  return download;
}

/** O que tocar na cena: o vídeo do corte preferido, senão o do outro corte (com o quadro parado dele), senão só o quadro parado. */
export function finalJudgmentMedia(preferred: Cut): FinalJudgmentMedia {
  for (const cut of [preferred, OTHER[preferred]]) {
    const video = videos.get(cut);
    if (video !== undefined) return { cut, video, poster: fileOf(cut, 'webp') };
  }
  return { cut: preferred, video: null, poster: fileOf(preferred, 'webp') };
}

/** Esquece o que foi baixado e revoga os blobs. Só para os testes. */
export function forgetFinalJudgmentMedia(): void {
  for (const url of videos.values()) URL.revokeObjectURL(url);
  videos.clear();
  pending.clear();
  posters.clear();
}
