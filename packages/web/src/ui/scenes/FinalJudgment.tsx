// A cena do Juízo Final (spec 2026-12-09 §6): a cinemática do Lusacan em tela cheia, placar incluído, sobre a cortina cheia (o preto
// é ela, que esmaece e entra na conta da trava de flash; a raiz não pinta fundo), com as tarjas e o carimbo do jogo.
//
// O relógio é o da cena, não o do vídeo: a inversão e o carimbo seguem a linha do tempo desde a montagem (a cena monta junto com a
// batida). O vídeo toca em `videoAt` e, quando começa a andar (`playing`), salta para o instante da cena se estiver mais de um
// quadro atrás (um celular lento atrasa o primeiro quadro em 150 a 300 ms, e a inversão cairia antes da chama). Sai do DOM em
// `videoEnd`; dali em diante, na mesa, a vida escorre e o retrato racha.
//
// O corte e o vídeo são decididos na montagem (um blob que chega no meio da cena não troca nada). Sem vídeo (o blob não chegou, o
// navegador não toca H.264, `play()` recusa, o vídeo dá erro), a cena mostra o quadro parado do corte no mesmo relógio, com
// esmaecimento; com movimento reduzido, só ele, sem `<video>` (nada é baixado nem tocado).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cutFor, FINAL_JUDGMENT_FPS, videoTimeAt } from '../../model/final-judgment.ts';
import { SCENE_MOMENTS, TITLE_MS } from '../../model/scene-moments.ts';
import type { SceneProps } from '../anim/scenes-loader.ts';
import { canPlayH264, finalJudgmentMedia } from './final-judgment-media.ts';
import { CinemaBars, Stamp } from './SceneFrame.tsx';

const M = SCENE_MOMENTS.EXODIA;
/** O carimbo da Exódia de antes (ouro sobre tinta, filete de ouro), com a sombra violeta do Lusacan no lugar da vermelha. */
const STAMP_LOOK = 'border-ouro px-6 text-4xl -rotate-2 bg-tinta text-ouro [text-shadow:4px_4px_0_#b48cff] pc:px-9 pc:text-7xl';

type Phase = 'before' | 'video' | 'after';

export function FinalJudgment({ reduced }: SceneProps): ReactNode {
  const [media] = useState(() => finalJudgmentMedia(cutFor(window.innerWidth, window.innerHeight)));
  const [fallback, setFallback] = useState(() => reduced || media.video === null || !canPlayH264());
  const [phase, setPhase] = useState<Phase>('before');
  const [stamp, setStamp] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const start = useRef(0);

  useEffect(() => {
    start.current = performance.now();
    const ids = [
      window.setTimeout(() => setPhase('video'), M.videoAt),
      window.setTimeout(() => setPhase('after'), M.videoEnd),
      window.setTimeout(() => setStamp(true), M.titleAt),
      window.setTimeout(() => setStamp(false), M.titleAt + TITLE_MS),
    ];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, []);

  // Toca em `videoAt`; recusado, vai para o quadro parado. Ao sair (`videoEnd`, a reserva, o pulo), para.
  useEffect(() => {
    const element = video.current;
    if (phase !== 'video' || fallback || element === null) return;
    let alive = true;
    void Promise.resolve()
      .then(() => element.play())
      .catch(() => {
        if (alive) setFallback(true);
      });
    return () => {
      alive = false;
      element.pause();
    };
  }, [phase, fallback]);

  const catchUp = () => {
    const element = video.current;
    if (element === null) return;
    const target = videoTimeAt(performance.now() - start.current);
    if (Math.abs(element.currentTime - target) > 1 / FINAL_JUDGMENT_FPS) element.currentTime = target;
  };

  return (
    <div data-juizo-final className="pointer-events-none absolute inset-0">
      {/* O quadro parado esmaece ao entrar, também quando substitui o vídeo no meio (`starting:`): nunca troca a luz de uma vez. */}
      {fallback ? (
        <img
          data-quadro-juizo
          alt=""
          src={media.poster}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-[220ms] ease-out starting:opacity-0 ${phase === 'video' ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : phase !== 'after' ? (
        <video
          ref={(element) => {
            video.current = element;
            // O `muted` do React é só a propriedade: o atributo também, para o navegador deixar tocar sem gesto.
            if (element !== null) element.defaultMuted = true;
          }}
          data-video-juizo
          src={media.video ?? undefined}
          muted
          playsInline
          preload="auto"
          onPlaying={catchUp}
          onError={() => setFallback(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
      <CinemaBars endMs={M.videoEnd} reduced={reduced} />
      {stamp ? <Stamp kind="EXODIA" reduced={reduced} className={STAMP_LOOK} /> : null}
    </div>
  );
}
