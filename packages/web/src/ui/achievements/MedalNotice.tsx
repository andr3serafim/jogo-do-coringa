// O aviso das medalhas que uma partida deu: a de maior prêmio, com os guizos dela e o título, e quantas mais vieram. Quem o põe na página o põe numa
// região viva: ele é lido junto com o que está em volta.
import { copyOf, moreText, newMedalText } from '../../model/achievements-copy.ts';
import { knownWon } from '../../model/achievements.ts';
import { ownedItems } from '../../model/items.ts';
import type { Won } from '../../model/progress.ts';
import { Coins } from '../coins/Coin.tsx';
import { Medal } from './Medal.tsx';
import './notice.css';

export interface MedalNoticeProps {
  won: readonly Won[];
  /** Abre a lista de todas. O toque vale no aviso inteiro (`notice.css`); para o teclado e o leitor de tela, o botão é um só. */
  onMore?: () => void;
  /** Ainda não abre: há uma cena por vir, ou por cima. O texto continua sendo lido. */
  locked?: boolean;
}

export function MedalNotice({ won, onMore, locked = false }: MedalNoticeProps) {
  const [first, ...others] = knownWon(won);
  if (first === undefined) return null;
  const [title] = ownedItems(first.items);
  return (
    <div className="cq-aviso">
      <Medal medal={first.medal} id={first.id} />
      <div className="min-w-0">
        <p className="cq-aviso-nome">
          <b>{copyOf(first.id).name}</b>
          <Coins amount={first.coins} />
        </p>
        <p className="cq-aviso-nota">
          {title === undefined ? (
            <span>{newMedalText(first.medal)}</span>
          ) : (
            <span>
              <span className="sr-only">{newMedalText(first.medal)}. </span>E {title.item.short}
            </span>
          )}
          {others.length === 0 || onMore === undefined ? null : (
            <>
              {' '}
              <button type="button" aria-haspopup="dialog" disabled={locked} onClick={onMore}>
                {moreText(others.length)}
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
