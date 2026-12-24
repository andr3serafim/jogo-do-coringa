// O botão do chat (spec 2026-12-24-chat-fala §2.2): um carimbo como o do Histórico e o do Menu. Com mensagem não lida fica de ouro, com o número;
// aberto, afunda.
import { useEffect, useRef } from 'react';
import { useChat } from './chat-context.ts';
import './chat.css';

/** O balão de fala, cheio: a cor é a do texto do carimbo, e as linhas, a da face. */
function SpeechIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-[26px]">
      <path
        fill="currentColor"
        d="M4 4.2h16a1.6 1.6 0 0 1 1.6 1.6v9a1.6 1.6 0 0 1-1.6 1.6h-8.2L6.6 20.9l.5-4.5H4a1.6 1.6 0 0 1-1.6-1.6v-9A1.6 1.6 0 0 1 4 4.2Z"
      />
      <path d="M6.6 8.4h10.8M6.6 12.2h7" fill="none" stroke="var(--carimbo-face)" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function ChatButton() {
  const chat = useChat();
  const ref = useRef<HTMLButtonElement>(null);
  const open = chat?.open ?? false;
  // Fechou com o foco dentro da conversa (que sai da página): o foco volta para cá.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  if (chat === null) return null;
  const { unread } = chat;
  return (
    <button
      type="button"
      ref={ref}
      data-chat-botao
      data-sem-pulo
      data-marcada={open ? '' : undefined}
      aria-expanded={open}
      aria-label={unread > 0 ? `Chat, ${unread} ${unread === 1 ? 'mensagem não lida' : 'mensagens não lidas'}` : 'Chat'}
      onClick={() => chat.setOpen(!open)}
      className={`carimbo ${unread > 0 ? 'carimbo-ouro' : 'carimbo-tinta'} grid size-11 flex-none place-items-center`}
    >
      <SpeechIcon />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          data-numero
          className="absolute -right-2 -top-2 min-w-5 border-2 border-tinta bg-papel px-1 text-center font-texto text-xs font-bold leading-tight tabular-nums text-vermelho"
        >
          {unread}
        </span>
      ) : null}
    </button>
  );
}
