// O avatar no canto do Início e o menu da pessoa (desenho das contas, 2026-12-23). Mostra o apelido, nunca o nome do Google. É um botão que
// abre um painel com um link e botões comuns: fecha com Esc (o foco volta ao avatar), com um toque fora ou quando o foco sai.
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import type { AccountController } from '../../app/account.ts';
import { initialOf, type Account } from '../../model/account.ts';
import {
  CHOOSE_NICKNAME_LABEL,
  DELETE_ACCOUNT_FAILED,
  DELETE_ACCOUNT_LABEL,
  DELETE_ACCOUNT_TEXT,
  DELETE_ACCOUNT_TITLE,
  PAST_GAMES_LABEL,
  SIGN_OUT_LABEL,
  USER_MENU_LABEL,
} from '../../model/copy.ts';
import { ConfirmDialog } from '../table/ConfirmDialog.tsx';
import { followLink } from './parts.tsx';

const ICON = {
  viewBox: '0 0 24 24',
  'aria-hidden': true,
  focusable: false,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** A foto da conta; sem ela, ou se ela não abrir, a inicial do apelido. */
function Photo({ account }: { account: Account }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (account.photo === null || account.photo === broken) return <span aria-hidden="true">{initialOf(account.nickname)}</span>;
  // Sem o endereço do jogo no pedido: o Google recusa algumas fotos pedidas com ele.
  return <img src={account.photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(account.photo)} />;
}

/** De qual conta a confirmação fala: quem tem duas não apaga a errada. O e-mail vai inteiro e, se não couber na linha, quebra antes do `@`. */
function WhichAccount({ account }: { account: Account }) {
  const email = account.email ?? '';
  const at = Math.max(email.lastIndexOf('@'), 0);
  return (
    <div className="conta-qual">
      <span className="conta-avatar">
        <Photo account={account} />
      </span>
      <div>
        {account.nickname === null ? null : <p className="font-bold">{account.nickname}</p>}
        {email === '' ? null : (
          <p>
            {email.slice(0, at)}
            <wbr />
            {email.slice(at)}
          </p>
        )}
      </div>
    </div>
  );
}

export function UserMenu({ account, controller }: { account: Account; controller: AccountController }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const corner = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open || confirming) return;
    const onPointer = (event: PointerEvent) => {
      if (!corner.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open, confirming]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    avatar.current?.focus();
  }

  function onBlur(event: FocusEvent) {
    // Sem destino (a janela perdeu o foco) ou com a confirmação aberta, o menu espera.
    if (event.relatedTarget === null || confirming || corner.current?.contains(event.relatedTarget)) return;
    setOpen(false);
  }

  function leave() {
    // Travado até a conta sumir, e este menu com ela: sair pode esperar o cliente chegar, e nunca falha.
    setBusy(true);
    void controller.signOut();
  }

  async function remove() {
    setConfirming(false);
    setFailed(false);
    setBusy(true);
    try {
      // Deu certo: a conta some, e este menu com ela.
      await controller.deleteAccount();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return (
    <>
      <div ref={corner} className="conta-canto" onKeyDown={onKeyDown} onBlur={onBlur}>
        <button
          ref={avatar}
          type="button"
          className="conta-avatar"
          aria-label={USER_MENU_LABEL}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          title={USER_MENU_LABEL}
          onClick={() => {
            setFailed(false);
            setOpen(!open);
          }}
        >
          <Photo account={account} />
        </button>
        {open ? (
          <div id={panelId} className="conta-menu">
            <div className="conta-quem">
              <span className="conta-avatar">
                <Photo account={account} />
              </span>
              {account.nickname === null ? (
                <a href="/jogar" onClick={followLink('/jogar')} className="conta-nome">
                  {CHOOSE_NICKNAME_LABEL}
                </a>
              ) : (
                <span className="conta-nome" title={account.nickname}>
                  {account.nickname}
                </span>
              )}
            </div>
            {failed ? (
              <p role="alert" className="conta-falha">
                {DELETE_ACCOUNT_FAILED}
              </p>
            ) : null}
            <a href="/partidas" onClick={followLink('/partidas')} className="conta-linha">
              <svg {...ICON}>
                <path d="M6 3h12M6 21h12M7 3c0 4.5 4 6 4 9s-4 4.5-4 9M17 3c0 4.5-4 6-4 9s4 4.5 4 9" />
              </svg>
              {PAST_GAMES_LABEL}
            </a>
            <button type="button" className="conta-linha" disabled={busy} onClick={leave}>
              <svg {...ICON}>
                <path d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />
              </svg>
              {SIGN_OUT_LABEL}
            </button>
            <button type="button" className="conta-linha conta-perigo" disabled={busy} onClick={() => setConfirming(true)}>
              <svg {...ICON}>
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
              </svg>
              {DELETE_ACCOUNT_LABEL}
            </button>
          </div>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirming}
        title={DELETE_ACCOUNT_TITLE}
        text={DELETE_ACCOUNT_TEXT}
        confirmLabel={DELETE_ACCOUNT_LABEL}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void remove()}
      >
        {account.nickname === null && account.email === null ? null : <WhichAccount account={account} />}
      </ConfirmDialog>
    </>
  );
}
