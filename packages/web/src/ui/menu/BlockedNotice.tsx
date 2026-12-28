// A conta bloqueada (painel, §4.2): o aviso do Início. Quem recusa é o servidor; aqui só se conta o que ainda dá para fazer.
import { BLOCKED_TEXT, BLOCKED_TITLE, PRIVACY_WORD } from '../../model/copy.ts';
import { followLink } from './parts.tsx';

/** O que ainda dá para fazer, com o caminho do contato. */
function StillCan() {
  return (
    <>
      {BLOCKED_TEXT}{' '}
      <a href="/privacidade" onClick={followLink('/privacidade')}>
        {PRIVACY_WORD}
      </a>
      .
    </>
  );
}

export function BlockedNotice() {
  return (
    <p role="status" className="conta-bloqueio">
      <b>{BLOCKED_TITLE}.</b> <StillCan />
    </p>
  );
}
