// O alto das telas de quem tem guizos (a Jornada e o correio): o caminho de volta e o saldo.
import { numberText } from '../../model/progress-copy.ts';
import { BackHome } from '../menu/parts.tsx';
import { pieceUrl } from './art.ts';
import type { CountUp } from './useCountUp.ts';
import './top-bar.css';

/** `balance`: o saldo à vista, que ainda pode estar subindo; `null`, ou sem número: ninguém o mostra. */
export function TopBar({ balance }: { balance: CountUp | null }) {
  return (
    <div className="gz-alto">
      <BackHome />
      {balance === null || balance.shown === null ? null : (
        <p className="gz-saldo" data-tine={balance.rang ? '' : undefined}>
          <img src={pieceUrl('guizo')} alt="" draggable={false} />
          <b>{numberText(balance.shown)}</b>
          <span className="sr-only"> {balance.shown === 1 ? 'guizo' : 'guizos'}</span>
        </p>
      )}
    </div>
  );
}
