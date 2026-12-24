// A conversa aberta (spec 2026-12-24-chat-fala §2.2): balões soltos sobre o pano, sem janela, com o campo de escrever embaixo. Na mesa ela mora na
// grade do campo do oponente (`chat.css` acha o lugar dela); no lobby, na linha dele. Não é modal: a mesa segue jogável.
import { LIMITS } from '@coringa/protocol';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useMediaQuery } from '../useMediaQuery.ts';
import { useChat, type RoomChat } from './chat-context.ts';
import { revealTalk } from './reveal.ts';
import './chat.css';

export function ChatTalk({ place }: { place: 'mesa' | 'sala' }) {
  const chat = useChat();
  return chat?.open ? <Talk chat={chat} place={place} /> : null;
}

/** A ponta do balão, do lado de quem falou: por cima da borda dele, para o contorno seguir inteiro. */
function Beak() {
  return (
    <svg viewBox="0 0 17 18" aria-hidden="true" focusable="false" className="conversa-bico">
      <path d="M2 3 15 1.5 2 15.5" fill="var(--balao)" stroke="var(--color-tinta)" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

function Talk({ chat, place }: { chat: RoomChat; place: 'mesa' | 'sala' }) {
  const { opponent, entries, draft, send, unavailable, mute, setOpen } = chat;
  const errorId = useId();
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(draft.get);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // No toque, o teclado do celular cobriria a mão de quem só quer ler: o foco fica com quem abriu.
  const mouse = useMediaQuery('(hover: hover) and (pointer: fine)');

  useEffect(() => {
    revealTalk();
    if (mouse) field.current?.focus({ preventScroll: true });
  }, [mouse]);

  // Clicar em qualquer outro lugar fecha a conversa, e o clique segue para o que estava embaixo dele. É o `click`, e não o `pointerdown`: rolar os
  // campos com o dedo não a fecha, e a mesa do celular, que encolhe ao fechar, não se mexe entre o toque e o soltar. O gesto que começou nela
  // (selecionar o texto e soltar fora) não conta, nem o clique num diálogo: o do fim da partida cobre a conversa, que segue aberta atrás.
  const pressedInside = useRef(false);
  useEffect(() => {
    const inside = ({ target }: Event) => target instanceof Element && target.closest('[data-conversa], [data-chat-botao], [data-fala], dialog') !== null;
    const onPress = (event: Event) => {
      pressedInside.current = inside(event);
    };
    const onClick = (event: Event) => {
      if (!pressedInside.current && !inside(event)) setOpen(false);
      pressedInside.current = false;
    };
    document.addEventListener('pointerdown', onPress, { capture: true });
    document.addEventListener('click', onClick, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', onPress, { capture: true });
      document.removeEventListener('click', onClick, { capture: true });
    };
  }, [setOpen]);

  // O campo cresce com o texto; o teto, e a rolagem depois dele, são do CSS. Quem está no fim da conversa segue no fim.
  useLayoutEffect(() => {
    const fit = () => {
      const el = field.current;
      const list = log.current;
      if (!el || !list) return;
      const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 8;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
      if (atEnd) list.scrollTop = list.scrollHeight;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [text]);

  const newest = entries.at(-1)?.serial;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [newest]);

  function write(value: string) {
    // As linhas são só da largura do campo: a mensagem é uma linha só, também a colada.
    const next = value.replace(/\s*\n\s*/g, ' ');
    draft.set(next);
    setText(next);
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (unavailable !== null || sending) return;
    if (message === '') return field.current?.focus();
    setSending(true);
    setError(null);
    try {
      const failure = await send(message);
      if (failure === null) write('');
      else setError(failure);
    } catch {
      setError('Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  }

  // Tratado aqui: o Esc que cancela a escolha da mão olha `defaultPrevented` e deixa passar.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setOpen(false);
    document.querySelector<HTMLElement>('[data-chat-botao]')?.focus({ preventScroll: true });
  }

  // O Enter manda, menos o que só confirma a palavra num teclado de composição (229: o do Safari, que já não vem como composição).
  function onEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <section aria-label="Chat" data-conversa={place} data-sem-pulo onKeyDown={onKeyDown} className="conversa">
      <div ref={log} role="log" aria-label={`Conversa com ${opponent}`} tabIndex={0} className="conversa-falas">
        {mute?.on ? <p className="conversa-aviso">{`Você silenciou ${opponent}.`}</p> : null}
        <ol role="list">
          {entries.map(({ serial, nickname, text: said, mine }) => (
            <li key={serial} data-minha={mine ? '' : undefined}>
              <span className="sr-only">{mine ? 'Você' : nickname}: </span>
              <span dir="auto">{said}</span>
              <Beak />
            </li>
          ))}
        </ol>
      </div>
      {error ? <p id={errorId} role="alert" className="conversa-aviso">{error}</p> : null}
      {unavailable ? <p role="status" className="conversa-aviso">{unavailable}</p> : null}
      <form onSubmit={(event) => void submit(event)}>
        {mute ? (
          <button
            type="button"
            aria-pressed={mute.on}
            aria-label={`Silenciar ${opponent}`}
            title={mute.on ? `Voltar a ouvir ${opponent}` : `Silenciar ${opponent}`}
            data-marcada={mute.on ? '' : undefined}
            onClick={() => mute.set(!mute.on)}
            className="carimbo carimbo-tinta grid size-11 flex-none place-items-center"
          >
            <MuteIcon />
          </button>
        ) : null}
        <textarea
          ref={field}
          rows={1}
          aria-label="Mensagem"
          placeholder={`Escreva para ${opponent}`}
          value={text}
          maxLength={LIMITS.chatLength}
          autoComplete="off"
          enterKeyHint="send"
          readOnly={sending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onKeyDown={onEnter}
          onChange={(event) => write(event.target.value)}
        />
        <button
          type="submit"
          aria-label="Enviar"
          title="Enviar"
          disabled={unavailable !== null}
          className="carimbo carimbo-ouro grid size-11 flex-none place-items-center"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6">
            <path d="M3 11.2 21 3.4l-5.4 17.4-4.3-6.6Z" fill="var(--color-tinta)" />
            <path d="m11.3 14.2 5-6.2" stroke="var(--color-ouro)" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </form>
    </section>
  );
}

/** O balão do chat, riscado de vermelho. */
function MuteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-[26px]">
      <path
        fill="currentColor"
        d="M4 4.2h16a1.6 1.6 0 0 1 1.6 1.6v9a1.6 1.6 0 0 1-1.6 1.6h-8.2L6.6 20.9l.5-4.5H4a1.6 1.6 0 0 1-1.6-1.6v-9A1.6 1.6 0 0 1 4 4.2Z"
      />
      <path d="M4.5 2.5 21 21.5" stroke="var(--color-tinta)" strokeWidth="6" />
      <path d="M4.5 2.5 21 21.5" stroke="var(--color-vermelho)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
