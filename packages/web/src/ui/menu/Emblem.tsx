// O emblema do Início (decisoes.md 2026-11-18 (4)): o Coringa do jogo (`Coringa.tsx`, os mesmos traçados) maior que o disco de papel —
// os guizos, as pontas do chapéu e a gola passam da borda. Onde sai do disco, um contorno de papel com um fio de tinta por fora, para ler
// sobre os dois fundos. Decorativo: o nome da tela é o `<h1>`.
//
// A profundidade (decisoes.md 2026-12-01 (17)), coerente com o relevo dos botões: o disco é uma moeda, com a espessura de tinta por baixo
// (o mesmo disco, deslocado para baixo) e a face de papel que clareia em cima e sombreia no pé; o chapéu e a gola levam a luz em cima e o pé
// escuro, por cima da cor; os guizos e o rosto, um brilho pequeno. A luz vem sempre do alto, como nos carimbos. Só desenho do projeto: os
// ids dos degradês são fixos porque o emblema só aparece uma vez (no Início).
import { CORINGA_BELLS, CORINGA_COLLAR, CORINGA_FACE_LINES, CORINGA_HAT, CORINGA_STRIPES } from '../cards/Coringa.tsx';
import { useMenuTilt } from './useMenuTilt.ts';

const TINTA = 'var(--color-tinta)';
const PAPEL = 'var(--color-papel)';
const VERMELHO = 'var(--color-vermelho)';

/** O desenho. */
function EmblemArt() {
  return (
    <svg className="menu-emblema" viewBox="0 0 300 264" aria-hidden="true" focusable="false">
      <defs>
        {/* A face da moeda: a luz no alto à esquerda, o papel no meio e a borda que escurece. */}
        <radialGradient id="emblema-face" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="white" />
          <stop offset="0.45" stopColor={PAPEL} />
          <stop offset="1" stopColor="color-mix(in oklab, var(--color-papel) 78%, var(--color-tinta))" />
        </radialGradient>
        {/* O relevo por cima das cores (o chapéu, a gola, o rosto): claro no alto, transparente no meio, escuro no pé. */}
        <linearGradient id="emblema-luz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.34" />
          <stop offset="0.45" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.3" />
        </linearGradient>
        <radialGradient id="emblema-brilho" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="white" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.18" />
        </radialGradient>
      </defs>
      {/* A espessura da moeda e a face. */}
      <circle cx="150" cy="158" r="92" fill="color-mix(in oklab, var(--color-tinta) 85%, var(--color-papel))" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="92" fill="url(#emblema-face)" stroke={TINTA} strokeWidth="3.5" />
      <circle cx="150" cy="150" r="88" fill="none" stroke="white" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="160 400" strokeDashoffset="-330" />
      <circle cx="150" cy="150" r="83" fill="none" stroke={TINTA} strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="3 5" />
      <g transform="translate(150 158) scale(3.4) translate(-32 -34)" strokeLinejoin="round" strokeLinecap="round">
        <path d={CORINGA_HAT} fill="none" stroke={TINTA} strokeWidth="3" />
        <path d={CORINGA_HAT} fill={TINTA} stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
        <path d={CORINGA_HAT} fill="url(#emblema-luz)" />
        <path d={CORINGA_STRIPES} fill="none" stroke={PAPEL} strokeWidth="1.1" />
        {CORINGA_BELLS.map(([cx, cy]) => (
          <g key={cx}>
            <circle cx={cx} cy={cy} r="3.4" fill={PAPEL} stroke={TINTA} strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r="2.6" fill="url(#emblema-brilho)" />
          </g>
        ))}
        <circle cx="32" cy="40" r="12" fill={PAPEL} stroke={TINTA} strokeWidth="1.8" />
        <circle cx="32" cy="40" r="11" fill="url(#emblema-brilho)" opacity="0.7" />
        <path d={CORINGA_FACE_LINES} fill="none" stroke={TINTA} strokeWidth="1.7" />
        <circle cx="24.5" cy="41" r="1.8" fill={VERMELHO} />
        <circle cx="39.5" cy="41" r="1.8" fill={VERMELHO} />
        <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="3" />
        <path d={CORINGA_COLLAR} fill={VERMELHO} stroke={PAPEL} strokeWidth="1.8" paintOrder="stroke" />
        <path d={CORINGA_COLLAR} fill="url(#emblema-luz)" />
        <path d={CORINGA_COLLAR} fill="none" stroke={TINTA} strokeWidth="0.9" />
      </g>
    </svg>
  );
}

/**
 * O emblema responde ao ponteiro como as mini cartas da lista (`MenuItem`): sob o mouse o desenho sobe (CSS, `.menu-emblema-inclina:hover`)
 * e o invólucro inclina em 3D (`useMenuTilt`), sem a sombra extra, porque a do emblema já está no desenho.
 */
export function Emblem() {
  const { tilt, handlers } = useMenuTilt<HTMLSpanElement>({ shadow: false });
  return (
    <span ref={tilt} data-inclina="" className="menu-emblema-inclina" {...handlers}>
      <EmblemArt />
    </span>
  );
}
