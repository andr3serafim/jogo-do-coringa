// O chat da sala (spec 2026-12-24-chat-fala): quem o tem é a sala (`useRoomChat`); a mesa e o lobby só leem. Sem sala (o treino, o tutorial, o
// replay) é `null`, e nada do chat aparece.
import { createContext, useContext } from 'react';
import type { ChatEntry } from '../../model/session.ts';

export interface RoomChat {
  /** O apelido do outro jogador. */
  opponent: string;
  /** Os textos que a tela mostra: com o oponente silenciado, os dele ficam de fora. */
  entries: ReadonlyArray<ChatEntry & { mine: boolean }>;
  unread: number;
  /** A última mensagem dele que ainda não foi vista nem anunciada: é a do balão. Também com a conversa aberta, se algo a cobre. */
  fresh: ChatEntry | null;
  /** O balão da mensagem `serial` já cumpriu o tempo dele. */
  settle: (serial: number) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  /** O rascunho, guardado fora do estado: digitar não redesenha a mesa, e ele sobrevive ao chat fechado e à abertura. */
  draft: { get: () => string; set: (text: string) => void };
  /** Manda a mensagem; devolve o porquê da recusa, ou `null`. */
  send: (text: string) => Promise<string | null>;
  /** Por que não dá para mandar agora, ou `null`. */
  unavailable: string | null;
  /** Na busca, entre desconhecidos: silenciar o oponente. Na sala por link, `null`. */
  mute: { on: boolean; set: (on: boolean) => void } | null;
  reduced: boolean;
}

export const ChatContext = createContext<RoomChat | null>(null);

export const useChat = (): RoomChat | null => useContext(ChatContext);
