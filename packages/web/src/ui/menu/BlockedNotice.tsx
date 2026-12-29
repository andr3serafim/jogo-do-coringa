// A conta bloqueada (painel, §4.2): o aviso do Início e o painel que as outras telas mostram no lugar do que ela não pode usar. Quem recusa é o
// servidor; aqui só se conta o que ainda dá para fazer.
import { BLOCKED_TEXT, BLOCKED_TITLE, BLOCKED_TRAIN_LABEL, PRIVACY_WORD } from '../../model/copy.ts';
import { followLink, MenuPanel, StampLink } from './parts.tsx';

/** O que ainda dá para fazer, com o caminho do contato. */
function StillCan() {
  return (
    <>
      {BLOCKED_TEXT}{' '}
      <a href="/privacidade" onClick={followLink('/privacidade')} className="font-bold underline">
        {PRIVACY_WORD}
      </a>
      .
    </>
  );
}

/** O aviso que entra no lugar de um formulário: o leitor de tela o diz na hora. */
export function BlockedText() {
  return (
    <p role="alert">
      <StillCan />
    </p>
  );
}

export function BlockedPanel() {
  return (
    <MenuPanel title={BLOCKED_TITLE}>
      <BlockedText />
      <StampLink to="/treinar" tone="gold">
        {BLOCKED_TRAIN_LABEL}
      </StampLink>
    </MenuPanel>
  );
}

export function BlockedNotice() {
  return (
    <p role="status" className="conta-bloqueio">
      <b>{BLOCKED_TITLE}.</b> <StillCan />
    </p>
  );
}
