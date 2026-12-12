// As quadras recém-formadas de uma fileira (pedido do autor, 2026-12-11, Q3): o selo de uma quadra que aparece com a mesa já montada leva o
// "novo" até o jogador olhar para ele (o mouse que entra, o toque, o foco). A quadra que já estava no primeiro desenho (a mesa que abre no
// meio da partida, a reconexão) não é nova; a que desfaz sai do conjunto e, se voltar, é nova de novo.
import { useCallback, useEffect, useRef, useState } from 'react';

export interface QuadNews {
  fresh: ReadonlySet<number>;
  seen: (value: number) => void;
}

export function useQuadNews(quads: readonly number[]): QuadNews {
  const before = useRef<readonly number[] | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(() => new Set());
  const key = quads.join(',');
  useEffect(() => {
    const was = before.current;
    before.current = quads;
    setFresh((now) => {
      const next = new Set([...now].filter((value) => quads.includes(value)));
      if (was !== null) for (const value of quads) if (!was.includes(value)) next.add(value);
      return next.size === now.size && [...next].every((value) => now.has(value)) ? now : next;
    });
    // `key` resume `quads`: a fileira desenha um arranjo novo a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const seen = useCallback((value: number) => {
    setFresh((now) => {
      if (!now.has(value)) return now;
      const next = new Set(now);
      next.delete(value);
      return next;
    });
  }, []);
  return { fresh, seen };
}
