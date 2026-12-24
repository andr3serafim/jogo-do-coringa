// O balão da mensagem que chega (spec 2026-12-24-chat-fala §2.1): pula de quem falou (`anchor`: o retrato na mesa, o apelido no lobby), com a frase
// inteira, e sai sozinho. O botão do chat segue de ouro. Tocar nele abre a conversa.
//
// Ele fica acima de tudo, também das cenas: é um `popover` manual, que o navegador desenha na camada do topo. Com um diálogo modal aberto, mora
// dentro dele, porque o resto da página está inerte. Onde o navegador não tem `popover`, vale o `position: fixed`.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { readingMs } from '../../model/reading.ts';
import type { ChatEntry } from '../../model/session.ts';
import { useChat, type RoomChat } from './chat-context.ts';
import { revealTalk } from './reveal.ts';
import './chat.css';

/** O que o autor viu nas imagens: cerca de 5 s. Só a frase longa fica mais (`readingMs`). */
const BALLOON_MIN_MS = 5_000;
/** A distância do balão às bordas da tela, e o quanto ele passa do lado de quem falou. */
const EDGE = 8;
const OVERHANG = 12;
/** O mínimo entre a ponta do bico e a quina. */
const BEAK_MARGIN = 26;

export function ChatBalloon({ anchor }: { anchor: string }) {
  const chat = useChat();
  if (chat === null) return null;
  const { fresh } = chat;
  return (
    <>
      {/* À vista, a conversa mesma anuncia (`role="log"`). A região fica sempre montada: criada já cheia, pode não ser lida. */}
      <p aria-live="polite" className="sr-only">
        {fresh !== null ? `${fresh.nickname} disse: ${fresh.text}` : ''}
      </p>
      {fresh ? <Balloon key={fresh.serial} chat={chat} entry={fresh} anchor={anchor} /> : null}
    </>
  );
}

interface Place {
  left: number;
  top: number;
  beak: number;
  /** Quem falou está fora da tela (o lobby rolado): sem bico nem anel. */
  loose: boolean;
  ring: { left: number; top: number; width: number; height: number };
}

const openDialogs = (): HTMLDialogElement[] => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
const currentHost = (): Element => openDialogs().at(-1) ?? document.body;

function Balloon({ chat, entry, anchor }: { chat: RoomChat; entry: ChatEntry; anchor: string }) {
  const { settle, setOpen, reduced } = chat;
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLButtonElement>(null);
  const [host, setHost] = useState(currentHost);
  const [place, setPlace] = useState<Place | null>(null);

  // Um diálogo que abre ou fecha com o balão no ar (o fim da partida, sobre a cena final) o leva junto.
  useEffect(() => {
    const observer = new MutationObserver(() => setHost(currentHost()));
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    layer.current?.showPopover?.();
    const measure = () => {
      const from = document.querySelector(anchor)?.getBoundingClientRect();
      const el = box.current;
      if (!from || !el) return;
      const { offsetWidth: width, offsetHeight: height } = el;
      const { innerWidth, innerHeight } = window;
      const loose = from.bottom < 0 || from.top > innerHeight;
      const left = Math.max(EDGE, Math.min(innerWidth - EDGE, from.right + OVERHANG) - width);
      const beakHeight = Number.parseFloat(getComputedStyle(el).getPropertyValue('--bico')) || 0;
      const top = Math.max(EDGE, Math.min(innerHeight - EDGE - height, from.bottom + beakHeight));
      const beak = Math.min(Math.max(BEAK_MARGIN, from.left + from.width / 2 - left), width - BEAK_MARGIN);
      setPlace({ left, top, beak, loose, ring: { left: from.left, top: from.top, width: from.width, height: from.height } });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, { capture: true });
    };
  }, [anchor, host]);

  // O salto de quem falou: por cima do que o retrato já estiver fazendo.
  useEffect(() => {
    if (reduced) return;
    document.querySelector(anchor)?.animate?.(
      [
        { transform: 'none' },
        { transform: 'translateY(-5px) rotate(-5deg) scale(1.1)', offset: 0.22 },
        { transform: 'translateY(1px) rotate(4deg) scale(1.04)', offset: 0.48 },
        { transform: 'rotate(-2deg)', offset: 0.72 },
        { transform: 'none' },
      ],
      { duration: 700, easing: 'ease-out' },
    );
  }, [anchor, reduced]);

  const { serial, nickname, text } = entry;
  useEffect(() => {
    const timer = setTimeout(() => settle(serial), Math.max(BALLOON_MIN_MS, readingMs(text)));
    return () => clearTimeout(timer);
  }, [serial, text, settle]);

  const at: CSSProperties = place ? { left: place.left, top: place.top } : { visibility: 'hidden' };
  return createPortal(
    <div ref={layer} popover="manual" data-fala data-parada={reduced ? '' : undefined} className="fala-camada">
      {/* A região que anuncia mora na mesa, inerte atrás de um diálogo. */}
      {host === document.body ? null : (
        <span role="alert" className="sr-only">
          {nickname} disse: {text}
        </span>
      )}
      {place && !place.loose ? <span aria-hidden="true" className="fala-anel" style={place.ring} /> : null}
      <button
        type="button"
        ref={box}
        data-sem-pulo
        data-solta={place?.loose ? '' : undefined}
        style={{ ...at, '--bico-x': `${place?.beak ?? 0}px` } as CSSProperties}
        onClick={() => {
          // O chat mora na mesa, que um diálogo aberto deixa inerte: ele sai primeiro, como no voltar do Android.
          for (const dialog of openDialogs()) dialog.close();
          settle(serial);
          setOpen(true);
          revealTalk();
        }}
        className="fala"
      >
        <span className="sr-only">{nickname} disse: </span>
        <span dir="auto">{text}</span>
        <span className="sr-only">. Abrir o chat</span>
        <svg viewBox="0 0 28 22" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="fala-bico">
          <path d="M2 22 20 1.5 26 22" fill="var(--color-papel)" stroke="var(--color-tinta)" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      </button>
    </div>,
    host,
  );
}
