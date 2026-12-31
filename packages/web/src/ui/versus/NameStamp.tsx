// O apelido em carimbo grande, com a letra do "Vitória!" do fim da partida (spec 2026-12-22-busca-casual §2.3). A letra encolhe até o apelido
// caber no pai, na largura dele e no `max-height`, se ele tiver: mede o texto de verdade, porque "WWWW" e "iiii" não ocupam o mesmo espaço.
import { useLayoutEffect, useRef, useState } from 'react';
import { fitFontPx, halveWord, splitNickname } from '../../model/fit-text.ts';
import './name-stamp.css';

/** Menor que isto não se lê: a palavra quebra ao meio. */
const MIN_PX = 16;

export interface NameStampProps {
  nickname: string;
  side: 'me' | 'opponent';
  maxPx: number;
}

export function NameStamp({ nickname, side, maxPx }: NameStampProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [halved, setHalved] = useState(false);
  const lines = halved ? splitNickname(nickname).flatMap(halveWord) : splitNickname(nickname);

  useLayoutEffect(() => {
    const stamp = ref.current;
    const box = stamp?.parentElement;
    if (!stamp || !box) return;
    const fit = () => {
      stamp.style.fontSize = `${maxPx}px`;
      const border = stamp.offsetWidth - stamp.clientWidth;
      const room = box.clientWidth - border;
      let px = fitFontPx(stamp.clientWidth, room, maxPx, MIN_PX);
      stamp.style.fontSize = `${px}px`;
      // Onde a largura das letras se arredonda (Linux sem escala), a conta erra por alguns pixels: encolhe até caber, em vez de partir a palavra.
      while (room > 0 && px > MIN_PX && stamp.clientWidth > room + 1) {
        px = fitFontPx(stamp.clientWidth, room, px, MIN_PX);
        stamp.style.fontSize = `${px}px`;
      }
      // Duas linhas curtas têm a letra grande: quem limita é a altura.
      const tallest = parseFloat(getComputedStyle(box).maxHeight) - border;
      if (stamp.clientHeight > tallest) stamp.style.fontSize = `${fitFontPx(stamp.clientHeight, tallest, px, MIN_PX)}px`;
      if (room > 0 && stamp.clientWidth > room + 1) setHalved(true);
    };
    fit();
    // A letra de madeira pode chegar depois, e a tela pode girar.
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) fit();
    });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(box);
    // Noutra tela, a palavra partida pode caber inteira. Só aqui: o observador chama ao nascer, e desfazer nele não teria fim.
    const onResize = () => {
      setHalved(false);
      fit();
    };
    window.addEventListener('resize', onResize);
    return () => {
      live = false;
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [nickname, maxPx, halved]);

  return (
    <p ref={ref} className="nome-carimbo" data-lado={side}>
      {lines.map((line, i) => (
        <span key={i} className="textura">
          {line}
        </span>
      ))}
    </p>
  );
}
