// O pano das telas do menu (autor, 2026-12-28): a borda da mesa (madeira no verde, vinho no rosa), o pano com o emblema de cada deck tecido numa malha de
// ogivas e a luz do alto. Parado (o fundo que se mexe dava enjoo, `decisoes.md` 2026-11-18 (4)), decorativo e discreto: a logo, a lista e os painéis vêm antes.
//
// Duas camadas. O tom (`menu-trama-tom`) multiplica o pano: o detalhe é o próprio pano mais escuro, na mesma proporção no verde e no rosa, e
// `--trama-claro` (`menu-pano.css`) é o único número da claridade. O relevo (`menu-trama-relevo`) vem por cima e não muda com ela: a sombra por
// dentro da beira de cima e a luz por fora da de baixo, como um corte no pano. Os decks vêm de `DECK_IDS`, e as formas, do `LookEmblem`.
import { DECK_IDS } from '@coringa/protocol';
import type { ReactNode } from 'react';
import { WEAVE_CELL_H as H, WEAVE_CELL_W as W, weaveTile } from '../../model/menu-weave.ts';
import { DECK_SHAPE } from '../LookEmblem.tsx';

const TILE = weaveTile(DECK_IDS);
/** O emblema, da caixa de 24 para a casa. */
const SCALE = 1.86;
/** Quanto a sombra e a luz do relevo se afastam da beira, na caixa de 24. */
const EDGE = 'translate(0.48 0.68)';
const BOX = { x: -2, y: -2, width: 28, height: 28 };

/** A ogiva de uma casa, centrada na origem e `k` vezes o tamanho dela. */
function ogive(k: number): string {
  const [a, b] = [(W / 2) * k, (H / 2) * k];
  const side = (s: number, t: number) => `C${a * 0.16 * s} ${-b * 0.56 * t} ${a * s} ${-b * 0.52 * t} ${a * s} 0C${a * s} ${b * 0.52 * t} ${a * 0.16 * s} ${b * 0.56 * t} 0 ${b * t}`;
  return `M0 ${-b}${side(1, 1)}${side(-1, -1)}Z`;
}
const [PANEL, OUTER, INNER] = [ogive(0.86), ogive(0.94), ogive(0.8)];
/** As casas que tocam um ladrilho de uma casa por uma casa: a de dentro e as que entram pelas beiras. */
const AROUND = [
  [0.25, 0.25],
  [1.25, 0.25],
  [0.25, 1.25],
  [1.25, 1.25],
  [-0.25, 0.75],
  [0.75, 0.75],
  [0.75, -0.25],
  [-0.25, -0.25],
] as const;

/** O mesmo desenho em cada casa que toca o ladrilho: o que passa da beira volta do outro lado. */
const mesh = (part: ReactNode) =>
  AROUND.map(([x, y]) => (
    <g key={`${x} ${y}`} transform={`translate(${x * W} ${y * H})`}>
      {part}
    </g>
  ));

/** O pano inteiro coberto pelos dois ladrilhos, a partir do meio do alto: a malha fica centrada na logo em qualquer largura. */
function Cloth({ id }: { id: string }) {
  return (
    <svg x="50%" overflow="visible">
      <rect x="-4000" width="8000" height="6000" fill={`url(#${id}-malha)`} />
      <rect x="-4000" width="8000" height="6000" fill={`url(#${id}-emblemas)`} />
    </svg>
  );
}

// O começo dos ladrilhos: uma casa da malha centrada no eixo da tela.
const ORIGIN = { x: -W / 4, y: 0 };

export function MenuWeave() {
  return (
    <>
      <div className="menu-borda" />
      <div className="menu-pano">
        <svg className="menu-trama menu-trama-tom" focusable="false">
          <defs>
            <pattern id="tom-malha" {...ORIGIN} width={W} height={H} patternUnits="userSpaceOnUse">
              {mesh(
                <>
                  <path className="trama-casa" d={PANEL} />
                  <path className="trama-linha" d={OUTER} />
                  <path className="trama-linha trama-linha-fina" d={INNER} />
                </>,
              )}
            </pattern>
            <pattern id="tom-emblemas" {...ORIGIN} width={TILE.width} height={TILE.height} patternUnits="userSpaceOnUse">
              {TILE.spots.map(({ item, x, y }) => (
                <g key={`${x} ${y}`} data-emblema-trama={item} className="trama-emblema" transform={`translate(${x} ${y}) scale(${SCALE}) translate(-12 -12)`}>
                  {DECK_SHAPE[item]}
                </g>
              ))}
            </pattern>
          </defs>
          <Cloth id="tom" />
        </svg>
        <svg className="menu-trama menu-trama-relevo" focusable="false">
          <defs>
            {DECK_IDS.map((deck) => (
              <g key={deck}>
                <mask id={`fora-${deck}`} maskUnits="userSpaceOnUse" {...BOX}>
                  <rect {...BOX} fill="white" />
                  <g fill="black">{DECK_SHAPE[deck]}</g>
                </mask>
                <mask id={`dentro-${deck}`} maskUnits="userSpaceOnUse" {...BOX}>
                  <rect {...BOX} fill="white" />
                  <g fill="black" transform={EDGE}>
                    {DECK_SHAPE[deck]}
                  </g>
                </mask>
                <g id={`relevo-${deck}`}>
                  <g mask={`url(#fora-${deck})`}>
                    <g className="trama-luz" transform={EDGE}>
                      {DECK_SHAPE[deck]}
                    </g>
                  </g>
                  <g mask={`url(#dentro-${deck})`}>
                    <g className="trama-sombra">{DECK_SHAPE[deck]}</g>
                  </g>
                </g>
              </g>
            ))}
            <pattern id="relevo-malha" {...ORIGIN} width={W} height={H} patternUnits="userSpaceOnUse">
              {mesh(
                <>
                  <path className="trama-fio-luz" d={OUTER} transform="translate(1.2 1.7)" />
                  <circle className="trama-no" cy={-H / 2} r="2.6" />
                </>,
              )}
            </pattern>
            <pattern id="relevo-emblemas" {...ORIGIN} width={TILE.width} height={TILE.height} patternUnits="userSpaceOnUse">
              {TILE.spots.map(({ item, x, y }) => (
                <use key={`${x} ${y}`} href={`#relevo-${item}`} transform={`translate(${x} ${y}) scale(${SCALE}) translate(-12 -12)`} />
              ))}
            </pattern>
          </defs>
          <Cloth id="relevo" />
        </svg>
        <div className="menu-pano-fio" />
        <div className="menu-pano-luz" />
      </div>
      <div className="menu-aro" />
    </>
  );
}
