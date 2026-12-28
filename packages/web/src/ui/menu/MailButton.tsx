// O envelope do Início, ao lado do avatar: abre o correio e diz quantas cartas esperam (painel, §7).
import { mailLabel } from '../../model/copy.ts';
import { followLink } from './parts.tsx';

export function MailButton({ count }: { count: number | null }) {
  const label = mailLabel(count ?? 0);
  return (
    <a href="/correio" onClick={followLink('/correio')} className="conta-correio" aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M3 6h18v13H3zM3.5 6.5 12 13l8.5-6.5" />
      </svg>
      {count === null || count === 0 ? null : <span className="conta-correio-numero">{count}</span>}
    </a>
  );
}
