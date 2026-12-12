// O véu escuro da saída da fileira (spec 2026-12-11, a saída): a mesa escurece do placar para baixo enquanto a carta vai ao cemitério, e a
// lápide fica clara por um furo. Quem decide subir e descer é o `useBeatPlayer` (a trava de flash): aqui só o desenho. O furo é medido
// quando o véu sobe; ele fica por baixo da camada dos efeitos, onde voam as cópias, e por cima da mesa.
import { useContext, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { ROW_EXIT } from '../../model/table-motion.ts';
import { FxLayerContext } from './FxLayer.tsx';
import { measureSceneBox } from './scene-box.ts';

interface Hole {
  top: number;
  x: number;
  y: number;
  r: number;
}

/** A folga do furo além da metade da diagonal da lápide. */
const HOLE_MARGIN_PX = 8;

export function ExitVeil({ up, reduced }: { up: boolean; reduced: boolean }) {
  const fx = useContext(FxLayerContext);
  const [hole, setHole] = useState<Hole | null>(null);

  useLayoutEffect(() => {
    // A medida (como a do `useSceneBox`) só existe depois do desenho: o véu que sobe mede o palco antes da pintura.
    const measure = () => {
      const palco = fx.layer()?.parentElement ?? null;
      const box = palco === null ? null : measureSceneBox(palco);
      const grave = box?.graveyard() ?? null;
      const top = box?.hudBottom ?? 0;
      setHole(
        grave === null
          ? { top, x: -1_000, y: -1_000, r: 0 }
          : { top, x: grave.x + grave.w / 2, y: grave.y + grave.h / 2 - top, r: Math.round(Math.hypot(grave.w, grave.h) / 2 + HOLE_MARGIN_PX) },
      );
    };
    if (up) measure();
  }, [up, fx]);

  // Descido, o véu esmaece e sai da página.
  useEffect(() => {
    if (up || hole === null) return;
    const timer = window.setTimeout(() => setHole(null), ROW_EXIT.veilOutMs);
    return () => window.clearTimeout(timer);
  }, [up, hole]);

  if (hole === null) return null;
  const style = {
    top: hole.top,
    '--veu-x': `${hole.x}px`,
    '--veu-y': `${hole.y}px`,
    '--veu-r': `${hole.r}px`,
  } as CSSProperties;
  return (
    <div
      data-veu-saida
      data-ativa={up ? '' : undefined}
      aria-hidden="true"
      className={`veu-saida pointer-events-none absolute inset-x-0 bottom-0 z-[35]${reduced ? '' : ' veu-saida--desfoque'}`}
      style={style}
    />
  );
}
