// Sala de espera (spec §2.3 e 2026-12-28-convite-amigo §3.3 e §3.4). Sozinho, o convite; com o amigo, os dois assentos com presença e pronto, o
// botão "Estou pronto" (alterna) e o aviso fixo de W.O. O servidor começa a partida com os dois assentos conectados e prontos. O amigo já
// entra pronto (`RoomGate`), então o toque que larga é o de quem convidou: a prova de que há alguém ali. Por isso, sozinho, não há botão.
import { roomLink, type SeatInfo } from '@coringa/protocol';
import { useEffect, useId, useRef, useState } from 'react';
import { initialOf } from '../../model/account.ts';
import { comebackOf } from '../../model/challenge-intent.ts';
import { inviteSentText, inviteSentTitle, notToldText } from '../../model/friends-copy.ts';
import {
  acceptedTitle,
  againstTitle,
  ARRIVED_TEXT,
  CALL_TITLE,
  challengeText,
  COPY_LABEL,
  DROPPED_NOTE,
  LINK_LASTS,
  messageCopied,
  SEND_LABEL,
  tellLabel,
  WAITING_TITLE,
  waitingText,
  WO_NOTICE,
} from '../../model/invite-copy.ts';
import type { Session } from '../../model/session.ts';
import { ChatBalloon } from '../chat/ChatBalloon.tsx';
import { ChatButton } from '../chat/ChatButton.tsx';
import { ChatTalk } from '../chat/ChatTalk.tsx';
import { useRoomInvite, type RoomInvite } from '../friends/useRoomInvite.ts';
import { useBeforeMatch } from '../fullscreen/fullscreen-context.ts';
import { vibrate } from '../haptics.ts';
import { canShare, SendOutcome, useSend } from '../invite/useSend.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { Button, Panel, Title } from '../parts.tsx';
import { useSound } from '../sound-context.ts';
import { LINK_COPIED } from '../text.ts';
import { useDocumentTitle } from '../useDocumentTitle.ts';
import { useSession } from '../useSession.ts';
import '../friends/invite-notice.css';

/** A do oponente encontrado na busca. */
const VIBRATION = [60, 60, 120];

type SeatLike = Pick<SeatInfo, 'nickname' | 'connected' | 'ready'>;

export interface LobbyProps {
  session: Session;
  /** Acabou de aceitar o desafio, nesta visita. */
  accepted: boolean;
}

export function Lobby({ session, accepted }: LobbyProps) {
  const { room, me, status } = useSession(session);
  const sound = useSound();
  const id = useId();
  const noteId = `${id}-nota`;
  const playersId = `${id}-jogadores`;

  const seats = room?.seats ?? [];
  const mine = seats.find((seat) => seat.playerId === me);
  const others = seats.filter((seat) => seat !== mine);
  const opponent = seats.length > 1 ? others[0] : undefined;
  const ready = mine?.ready ?? false;

  // Cair no lobby desmarca o pronto (spec 2 §2.3). A nota "você saiu da sala" aparece quando o pronto vai de
  // marcado para desmarcado sem o jogador ter pedido isso. Estado derivado na renderização (sem efeito nem ref):
  // `askedOff` guarda que o jogador mesmo pediu para desmarcar, e a próxima descida do pronto é dele. A saída do
  // outro também o desmarca, e aí não houve queda.
  const [prevReady, setPrevReady] = useState(ready);
  const [askedOff, setAskedOff] = useState(false);
  const [dropped, setDropped] = useState(false);
  // Com a conexão caída o pedido pode ter se perdido: o pronto que o servidor desmarcar na volta já não é "de propósito".
  if (askedOff && status === 'reconnecting') setAskedOff(false);
  if (ready !== prevReady) {
    setPrevReady(ready);
    if (ready) setDropped(false);
    else if (askedOff) setAskedOff(false);
    else if (opponent !== undefined) setDropped(true);
  }

  // Quem convidou senta no `p1`; depois de uma recarga, é o que resta para saber quem é quem.
  const invited = accepted || me === 'p2';
  const arrival = opponent !== undefined && !invited ? acceptedTitle(opponent.nickname) : null;
  useDocumentTitle(arrival);

  // O amigo entrou com esta tela aberta (ou enquanto a conexão dela caía): uma vez por chegada.
  const friend = opponent?.playerId ?? null;
  const seen = useRef(friend);
  useEffect(() => {
    const before = seen.current;
    seen.current = friend;
    if (before !== null || friend === null) return;
    sound.play('oponente');
    vibrate(VIBRATION);
  }, [friend, sound]);

  const invite = useRoomInvite(room, me);
  // Uma pergunta por partida: quem acabou de aceitar já respondeu antes de entrar.
  const before = useBeforeMatch();
  const asked = useRef(accepted);

  if (room === null) return null;
  const link = roomLink(window.location.origin, room.code);

  function toggleReady() {
    setAskedOff(ready);
    if (ready || asked.current) return session.ready(!ready);
    before(() => {
      asked.current = true;
      // O amigo pode ter saído com a pergunta aberta: pronto e sozinho, a partida largaria com o próximo que chegasse.
      if ((session.snapshot().room?.seats.length ?? 0) > 1) session.ready(true);
    });
  }

  function leave() {
    invite.undo();
    session.leave();
  }

  return (
    // Um apelido comprido de uma palavra só quebra no meio, no título, nos avisos e no botão.
    <section aria-label="Sala" className="flex flex-col gap-5 [overflow-wrap:anywhere]">
      <div aria-live="polite">
        <Title>{arrival ?? (opponent === undefined ? WAITING_TITLE : againstTitle(opponent.nickname))}</Title>
      </div>

      {opponent === undefined ? <FriendInvite invite={invite} /> : null}
      {opponent === undefined ? <Invite link={link} code={room.code} /> : null}

      <Panel>
        <h2 id={playersId} className="font-madeira text-xl uppercase">
          Jogadores
        </h2>
        <ul aria-labelledby={playersId} className="flex flex-col gap-3">
          {mine ? <SeatItem seat={mine} you /> : null}
          {others.map((seat) => (
            <SeatItem key={seat.playerId} seat={seat} you={false} />
          ))}
        </ul>
        <ChatBalloon anchor="[data-chat-apelido]" />
      </Panel>

      {opponent === undefined ? null : (
        <Panel>
          <Button
            aria-pressed={ready}
            aria-describedby={dropped ? noteId : undefined}
            disabled={status === 'reconnecting'}
            variant={ready ? 'secondary' : 'primary'}
            className="flex w-full items-center justify-center gap-2"
            onClick={toggleReady}
          >
            {ready ? <CheckIcon /> : null}
            Estou pronto
          </Button>
          <div aria-live="polite" className="flex flex-col gap-2">
            {dropped ? (
              <p id={noteId} className="font-bold text-vermelho">
                {DROPPED_NOTE}
              </p>
            ) : null}
            <p>{waitingText(ready, opponent)}</p>
          </div>
          {opponent.connected ? null : <Tell link={link} nickname={opponent.nickname} main={ready} />}
        </Panel>
      )}

      <p role="note" className="border-4 border-dashed border-tinta bg-papel px-4 py-3 font-bold text-tinta">
        {WO_NOTICE}
      </p>

      {/* O `leave` com o socket fechado se perde em silêncio; o banner "Reconectando…" do RoomGate explica o porquê. */}
      <Button variant="secondary" disabled={status === 'reconnecting'} onClick={leave}>
        Sair da sala
      </Button>
    </section>
  );
}

/** A quem o convite foi, por quem o mandou da lista de amigos. */
function FriendInvite({ invite: { sent, untold } }: { invite: RoomInvite }) {
  if (sent === null && untold === null) return null;
  return (
    <Panel>
      {sent === null ? (
        <p role="alert">{notToldText(untold!)}</p>
      ) : (
        <div className="am-enviado">
          <LevelFrame level={sent.level ?? 1} size="medal" frame={sent.frame}>
            {initialOf(sent.nickname)}
          </LevelFrame>
          <p>
            <b>{inviteSentTitle(sent.nickname)}</b> <small>{inviteSentText(sent.hp, sent.nickname)}</small>
          </p>
        </div>
      )}
    </Panel>
  );
}

/** Chamar o amigo. Sem a folha de compartilhar do aparelho (quase todo PC), copiar o link é o caminho. */
function Invite({ link, code }: { link: string; code: string }) {
  const send = useSend(link);
  const sheet = canShare();
  return (
    <Panel>
      <h2 className="font-madeira text-xl uppercase">{CALL_TITLE}</h2>
      {sheet ? <Button onClick={() => void send.share(challengeText(comebackOf(code)))}>{SEND_LABEL}</Button> : null}
      <Button variant={sheet ? 'secondary' : 'primary'} onClick={() => void send.copy(link, LINK_COPIED)}>
        {COPY_LABEL}
      </Button>
      <SendOutcome send={send} />
      <p>{LINK_LASTS}</p>
      <p className="text-sm">
        Código da sala: <b className="tracking-widest">{code}</b>
      </p>
    </Panel>
  );
}

/** No celular, o jogo em segundo plano perde a conexão e nada toca: o recado volta pela mesma conversa do convite. */
function Tell({ link, nickname, main }: { link: string; nickname: string; main: boolean }) {
  const send = useSend(link);
  const tell = () => (canShare() ? send.share(ARRIVED_TEXT) : send.copy(`${ARRIVED_TEXT} ${link}`, messageCopied(nickname)));
  return (
    <>
      <Button variant={main ? 'primary' : 'secondary'} onClick={() => void tell()}>
        {tellLabel(nickname)}
      </Button>
      <SendOutcome send={send} />
    </>
  );
}

function SeatItem({ seat, you }: { seat: SeatLike; you: boolean }) {
  return (
    // A cor do texto é a da tinta: no menu verde a linha herdaria o papel (decisoes.md 2026-11-23 (7)).
    <li className="flex flex-wrap items-center gap-2 border-4 border-tinta bg-papel px-2.5 py-3 text-tinta">
      <div className="min-w-0 flex-1">
        <p className="break-words text-lg font-bold">
          {/* O balão do chat sai do apelido dele. */}
          <span data-chat-apelido={you ? undefined : ''}>{seat.nickname}</span>
          {you ? <span className="font-normal"> (você)</span> : null}
        </p>
        <p className="flex items-center gap-1.5 text-sm [overflow-wrap:normal]">
          {/* A forma também muda (cheio ou vazio): o estado não depende só da cor. */}
          <span
            aria-hidden="true"
            className={`inline-block size-3 shrink-0 rounded-full border-2 border-tinta ${seat.connected ? 'bg-capa-oponente' : 'bg-papel'}`}
          />
          {seat.connected ? 'Conectado' : 'Fora da sala'}
        </p>
      </div>
      <p className={`border-2 border-tinta px-1.5 py-1 text-xs font-bold uppercase ${seat.ready ? 'bg-ouro' : 'bg-papel'}`}>
        {seat.ready ? 'Pronto' : 'Esperando'}
      </p>
      {you ? null : (
        <>
          <ChatButton />
          <ChatTalk place="sala" />
        </>
      )}
    </li>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="4">
      <path d="M4 12.5 9.5 18 20 6" />
    </svg>
  );
}
