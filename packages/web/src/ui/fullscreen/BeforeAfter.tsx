// O antes e o depois da tela cheia, em miniatura: a mesa apertada pelas barras do navegador, e a mesma mesa com a tela inteira. Em pé ou deitada, como
// a tela de quem olha. É só desenho, e a frase do pop-up diz o mesmo: no celular deitado, sem altura, ele cede o lugar aos botões.
import { useMediaQuery } from '../useMediaQuery.ts';

const CARDS = ['#d0782a', '#5a3f9e', '#2b6fa8', '#8c2f2a', '#2c7d58', '#8a5a2b'];
const PLATES = ['#f5c238', '#b3231b', '#f5c238', '#2f5fb3'];

interface ScreenProps {
  x: number;
  width: number;
  height: number;
  /** As barras do navegador, em cima e embaixo. */
  bars: boolean;
}

function MiniScreen({ x, width, height, bars }: ScreenProps) {
  const tall = height > width;
  const top = bars ? height * (tall ? 0.15 : 0.19) : 0;
  const foot = bars ? height * 0.07 : 0;
  const table = height - top - foot;
  const hud = table * 0.13;
  const rail = table * 0.08;
  const hand = table * (tall ? 0.26 : 0.2);
  const field = (table - hud - rail - hand) / 2;
  const cardWidth = Math.min(width * (tall ? 0.11 : 0.055), field * 0.27);
  const cardHeight = Math.min(cardWidth * 1.4, field * 0.36);
  const fields = [top + hud, top + hud + field + rail];
  // As quatro fileiras: a do alto de cada campo tem quatro cartas, e a outra, três.
  const rows = fields.flatMap((y) => [y + field * 0.11, y + field * 0.56]);
  return (
    <g transform={`translate(${x} 1)`}>
      <rect width={width} height={height} rx="4" fill="var(--color-tinta)" />
      {bars ? (
        <>
          <path d={`M0 ${top}V4a4 4 0 0 1 4-4h${width - 8}a4 4 0 0 1 4 4v${top - 4}z`} fill="#d9dade" />
          <rect x={width * 0.1} y={top * 0.36} width={width * 0.66} height={top * 0.38} rx={top * 0.19} fill="white" />
        </>
      ) : null}
      <path d={`M${width * 0.1} ${top + hud / 2}h${width * 0.27}M${width * 0.63} ${top + hud / 2}h${width * 0.27}`} stroke="var(--color-ouro)" strokeWidth={Math.max(1.4, hud * 0.2)} />
      <circle cx={width / 2} cy={top + hud / 2} r={hud * 0.3} fill="none" stroke="var(--color-ouro)" />
      <rect y={fields[0]} width={width} height={field} fill="var(--color-feltro-oponente)" />
      <rect y={fields[0]! + field} width={width} height={rail} fill="var(--color-madeira)" />
      <rect y={fields[1]} width={width} height={field} fill="var(--color-feltro-voce)" />
      {rows.map((y, row) => (
        <g key={row}>
          {Array.from({ length: row % 2 === 0 ? 4 : 3 }, (_, i) => (
            <rect key={i} x={width * 0.09 + i * cardWidth * 1.3} y={y} width={cardWidth} height={cardHeight} rx="0.8" fill={CARDS[(row + i * 2) % CARDS.length]} stroke="var(--color-papel)" strokeWidth="0.8" />
          ))}
          <rect x={width * (tall ? 0.74 : 0.7)} y={y} width={width * (tall ? 0.17 : 0.1)} height={cardHeight} rx="0.8" fill={PLATES[row]} />
        </g>
      ))}
      <rect x={width * (tall ? 0.24 : 0.66)} y={height - foot - hand * 0.68} width={width * (tall ? 0.68 : 0.25)} height={hand * 0.38} rx="0.8" fill="var(--color-vermelho)" />
      <rect x="1.4" y="1.4" width={width - 2.8} height={height - 2.8} rx="3" fill="none" stroke="var(--color-ouro)" strokeOpacity={bars ? 0.25 : 0.9} />
    </g>
  );
}

export function BeforeAfter() {
  const tall = useMediaQuery('(orientation: portrait)');
  const [width, height, gap] = tall ? [72, 152, 60] : [150, 92, 32];
  const middle = `M${width + gap / 2 - 9} ${height / 2 + 1}h18m-7-7 7 7-7 7`;
  return (
    <svg viewBox={`0 0 ${width * 2 + gap} ${height + 2}`} aria-hidden="true" focusable="false" className="mx-auto block max-h-[10.5rem] w-full [@media(height<430px)]:hidden">
      <MiniScreen x={0} width={width} height={height} bars />
      <path d={middle} fill="none" stroke="var(--color-ouro)" strokeWidth="3.2" strokeLinecap="square" />
      <MiniScreen x={width + gap} width={width} height={height} bars={false} />
    </svg>
  );
}
