// O estado do chat de uma sala (spec 2026-12-24-chat-fala §4): aberto, lidas, rascunho, silenciado e a mensagem do balão. As lidas e o anúncio
// contam pelo `serial`, que só cresce: a lista se esvazia na queda da conexão e guarda só as últimas.
import { useEffect, useRef, useState } from 'react';
import type { Session, SessionSnapshot } from '../../model/session.ts';
import { loadSeat, saveSeat, type KeyValueStore } from '../../model/storage.ts';
import { vibrate } from '../haptics.ts';
import { useSound } from '../sound-context.ts';
import type { RoomChat } from './chat-context.ts';

const BUZZ_MS = 40;

/**
 * A conversa está aberta, mas quem joga não a vê: há um diálogo (o menu, o fim da partida) ou uma cena por cima, ou ela rolou para fora da tela com
 * os campos (na mesa do celular) ou com a página (no lobby).
 */
function covered(): boolean {
  if (document.querySelector('dialog[open], [data-palco-cena]') !== null) return true;
  const log = document.querySelector('[data-conversa] [role="log"]');
  if (log === null) return false;
  const { top, bottom } = log.getBoundingClientRect();
  const middle = (top + bottom) / 2;
  return middle < (log.closest('[data-campos]')?.getBoundingClientRect().top ?? 0) || middle > window.innerHeight;
}

export function useRoomChat(session: Session, snapshot: SessionSnapshot, code: string, store: KeyValueStore, reduced: boolean): RoomChat | null {
  const sound = useSound();
  const { room, me, chatMessages, chatConnected } = snapshot;
  const [open, setOpen] = useState(false);
  const [draft] = useState(() => {
    let text = '';
    return { get: () => text, set: (next: string) => void (text = next) };
  });
  const [read, setRead] = useState(0);
  const [settled, setSettled] = useState(0);
  const [muted, setMuted] = useState(() => loadSeat(store, code)?.muted === true);
  // Voltar a ouvir vale dali em diante: o que ele escreveu no silêncio não aparece depois.
  const [hushed, setHushed] = useState(0);

  const newest = chatMessages.findLast((entry) => entry.playerId !== me)?.serial ?? 0;
  // Com a conversa à vista, o que chega já está lido, e silenciado, nada conta: nem o balão nem o número voltam depois.
  if ((newest > read || newest > settled) && (muted || (open && !covered()))) {
    setRead(newest);
    setSettled(newest);
  }

  // Ao fechar, o que estava na conversa conta como lido, também o que chegou com ela coberta.
  function toggle(next: boolean) {
    if (!next && open) setRead(newest);
    setOpen(next);
  }

  // A partida largou, ou o outro saiu do lobby: o chat fecha. Na largada, para a mesa abrir limpa, o rascunho fica; quem entrar depois não o herda.
  const other = room?.seats.find((seat) => seat.playerId !== me);
  const alone = other === undefined;
  const lobby = room?.status === 'LOBBY' && !alone;
  const [wasLobby, setWasLobby] = useState(lobby);
  if (lobby !== wasLobby) {
    setWasLobby(lobby);
    if (wasLobby) toggle(false);
  }
  useEffect(() => {
    if (alone) draft.set('');
  }, [alone, draft]);

  const heard = useRef(0);
  useEffect(() => {
    if (newest <= heard.current) return;
    heard.current = newest;
    if (muted) return;
    sound.play('chat');
    vibrate(BUZZ_MS);
  }, [newest, muted, sound]);

  if (!room?.chat) return null;
  const opponent = other?.nickname ?? 'o outro jogador';
  const entries = chatMessages.map((entry) => ({ ...entry, mine: entry.playerId === me })).filter((entry) => entry.mine || (!muted && entry.serial > hushed));
  const theirs = entries.filter((entry) => !entry.mine);
  const last = theirs.at(-1);
  return {
    opponent,
    entries,
    unread: open ? 0 : theirs.filter((entry) => entry.serial > read).length,
    fresh: last !== undefined && last.serial > settled ? last : null,
    settle: setSettled,
    open,
    setOpen: toggle,
    draft,
    send: (text) => session.sendChat(text),
    unavailable: !chatConnected ? 'Sem conexão com o chat.' : other?.connected ? null : `Esperando ${opponent} se conectar.`,
    mute:
      room.origin === 'QUEUE'
        ? {
            on: muted,
            set: (on) => {
              setMuted(on);
              if (!on) setHushed(newest);
              const seat = loadSeat(store, code);
              if (seat !== null) saveSeat(store, code, { ...seat, muted: on || undefined });
            },
          }
        : null,
    reduced,
  };
}
