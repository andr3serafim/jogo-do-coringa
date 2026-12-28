// O guizo, a moeda do jogo (progressão, §4). Até 24 px ele é vetor; os grandes são as imagens de `art.ts`.
import { signedText } from '../../model/progress-copy.ts';
import './coins.css';

export function Coin({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="gz" fill="none" stroke="var(--color-tinta)">
      <circle cx="12" cy="3.5" r="2.2" strokeWidth="3.6" />
      <circle cx="12" cy="3.5" r="2.2" stroke="#f5c238" strokeWidth="1.3" />
      <circle cx="12" cy="14" r="9.1" fill="#f5c238" strokeWidth="1.7" />
      <path d="M3.3 13.4c4.7 2.7 12.7 2.7 17.4 0" strokeWidth="1.7" />
      <path d="M12 17.6v2" strokeWidth="3" strokeLinecap="round" />
      <path d="M6.9 10.4c.7-1.6 1.9-2.6 3.4-3" stroke="#fffdf2" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** "+13" e o guizo. A palavra fica para quem ouve a tela, ou à vista com `word`. */
export function Coins({ amount, word = false }: { amount: number; word?: boolean }) {
  return (
    <span className="gz-valor">
      {signedText(amount)}
      <Coin />
      <span className={word ? undefined : 'sr-only'}> {Math.abs(amount) === 1 ? 'guizo' : 'guizos'}</span>
    </span>
  );
}
