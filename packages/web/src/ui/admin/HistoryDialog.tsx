// O histórico do painel (painel, §3.2): os acessos e as partidas de hoje, dos últimos 7 e 30 dias, e de sempre. Os quatro vêm num pedido só, a
// cada vez que a janela abre.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { askHistory, type Answer } from '../../app/admin.ts';
import {
  HISTORY_FOOT,
  HISTORY_LABEL,
  HISTORY_LOADING_TEXT,
  historyRows,
  NO_HISTORY_TEXT,
  PERIOD_HINT,
  PERIOD_LABEL,
  PERIODS,
  sinceText,
  VISITS_TITLE,
  type PeriodId,
} from '../../model/admin-copy.ts';
import type { History } from '../../model/admin.ts';
import { CLOSE_LABEL } from '../../model/copy.ts';
import { numberText, TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import { useAccount } from '../account-context.ts';
import { StampButton } from '../menu/parts.tsx';
import { Modal } from '../table/Modal.tsx';

function Numbers({ history }: { history: History }) {
  const [at, setAt] = useState<PeriodId>('week');
  const first = useRef<HTMLButtonElement>(null);
  // Vieram de um "Tentar de novo", que sumiu com o foco.
  useEffect(() => {
    if (document.activeElement === null || document.activeElement === document.body) first.current?.focus();
  }, []);
  return (
    <>
      <section aria-label={VISITS_TITLE}>
        <h3 className="pn-sub">{VISITS_TITLE}</h3>
        <div className="pn-periodos" role="group" aria-label={PERIOD_LABEL}>
          {PERIODS.map(({ id, name }) => (
            <button key={id} ref={id === 'week' ? first : undefined} type="button" aria-pressed={id === at} onClick={() => setAt(id)}>
              <b>{numberText(history[id].visits)}</b>
              <span>{name}</span>
            </button>
          ))}
        </div>
        <p className="menu-dica">
          {history.visitsSince === null ? null : `${sinceText(history.visitsSince)} `}
          {PERIOD_HINT}
        </p>
      </section>
      <ul className="jornada-linhas" aria-live="polite">
        {historyRows(at, history[at]).map(({ name, note, value, alert }) => (
          <li key={name}>
            <span>
              <b>{name}</b>
              {note === null ? null : <small>{note}</small>}
            </span>
            <span className="pn-valor" data-alerta={alert ? '' : undefined}>
              {value}
            </span>
          </li>
        ))}
      </ul>
      <p className="menu-dica">{HISTORY_FOOT}</p>
    </>
  );
}

/** Nasce a cada abertura: o `Modal` só monta o conteúdo aberto. */
function Body({ onHidden }: { onHidden: () => void }) {
  const { controller } = useAccount();
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const receive = useCallback(
    (answer: Answer<History>) => {
      if (answer.kind === 'hidden') onHidden();
      else if (answer.kind === 'done') setHistory(answer.value);
      else setFailed(true);
    },
    [onHidden],
  );
  const ask = useCallback(async () => {
    if (controller !== null) await askHistory(controller).then(receive);
  }, [controller, receive]);
  useEffect(() => void ask(), [ask]);
  async function retry() {
    setAsking(true);
    await ask();
    setAsking(false);
  }
  if (history !== null) return <Numbers history={history} />;
  if (!failed) return <p role="status">{HISTORY_LOADING_TEXT}</p>;
  return (
    <div className="pn-falha">
      <p role="alert" className="menu-erro">
        {NO_HISTORY_TEXT}
      </p>
      <StampButton size="small" disabled={asking} onClick={() => void retry()}>
        {TRY_AGAIN_LABEL}
      </StampButton>
    </div>
  );
}

export interface HistoryDialogProps {
  open: boolean;
  onClose: () => void;
  /** O banco disse que, para esta conta, o painel não existe. */
  onHidden: () => void;
}

export function HistoryDialog({ open, onClose, onHidden }: HistoryDialogProps) {
  const titleId = useId();
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} closeOnBackdrop className="w-[min(94vw,32rem)]">
      <div className="pn-historico">
        <header>
          <h2 id={titleId} className="menu-painel-tit">
            <span className="textura">{HISTORY_LABEL}</span>
          </h2>
          <button type="button" className="pn-fecha" aria-label={CLOSE_LABEL} onClick={onClose}>
            ×
          </button>
        </header>
        <Body onHidden={onHidden} />
      </div>
    </Modal>
  );
}
