import type { PlayerId } from '@coringa/engine';
import { LIMITS } from '@coringa/protocol';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { ChatEntry } from '../../model/session.ts';
import { Modal } from '../table/Modal.tsx';
import './room-chat.css';

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round">
      <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v8a2.5 2.5 0 0 1-2.5 2.5h-8l-4.5 3v-3A2.5 2.5 0 0 1 3.5 15V7A2.5 2.5 0 0 1 6 4.5Z" />
    </svg>
  );
}

interface RoomChatProps {
  open: boolean;
  unread: number;
  messages: readonly ChatEntry[];
  me: PlayerId | null;
  connected: boolean;
  opponentConnected: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSend: (text: string) => Promise<string | null>;
}

export function RoomChat({ open, unread, messages, me, connected, opponentConnected, onOpen, onClose, onSend }: RoomChatProps) {
  const id = useId();
  const titleId = `${id}-titulo`;
  const inputId = `${id}-mensagem`;
  const errorId = `${id}-erro`;
  const log = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unavailable = !connected
    ? 'Sem conexão com o chat.'
    : !opponentConnected ? 'Esperando o outro jogador se conectar.' : null;

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, messages]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (unavailable !== null || text === '' || sending) return;
    setSending(true);
    setError(null);
    try {
      const failure = await onSend(text);
      if (failure === null) setDraft('');
      else setError(failure);
    } catch {
      setError('Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="atalho-chat"
        aria-label={unread ? `Chat, ${unread} ${unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}` : 'Chat'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          onOpen();
        }}
      >
        <ChatIcon />
        {unread > 0 ? <span className="chat-nao-lido" aria-hidden="true">{unread}</span> : null}
      </button>
      <Modal open={open} onClose={onClose} labelledBy={titleId} className="dialogo-chat" framed={false} closeOnBackdrop>
        <div className="painel-chat">
          <header className="cabecalho-chat">
            <span id={titleId} className="sr-only">Chat</span>
            <span className="marca-chat"><ChatIcon /></span>
            <button type="button" className="fechar-chat" aria-label="Fechar chat" onClick={onClose}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="m7 7 10 10m0-10L7 17" />
              </svg>
            </button>
          </header>
          <div ref={log} role="log" aria-label="Mensagens do chat" tabIndex={0} className="mensagens-chat">
            {messages.length === 0 ? <p>Nenhuma mensagem.</p> : (
              <ol role="list">
                {messages.map(({ serial, playerId, nickname, text }) => (
                  <li key={serial} data-minha-mensagem={playerId === me ? '' : undefined}>
                    <strong><bdi>{nickname}</bdi>:</strong>{' '}<span dir="auto">{text}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <form onSubmit={(event) => void submit(event)} className="compor-chat">
            <label htmlFor={inputId}>Mensagem</label>
            <div className="compor-chat-linha">
              <input
                id={inputId}
                type="text"
                value={draft}
                maxLength={LIMITS.chatLength}
                autoComplete="off"
                readOnly={sending}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
              />
              <button type="submit" disabled={unavailable !== null || sending || draft.trim() === ''}>Enviar</button>
            </div>
            {error ? <p id={errorId} role="alert">{error}</p> : null}
            {unavailable ? <p role="status">{unavailable}</p> : null}
          </form>
        </div>
        <button type="button" className="atalho-chat" aria-label="Recolher chat" aria-expanded="true" onClick={onClose}>
          <ChatIcon />
        </button>
      </Modal>
    </>
  );
}
