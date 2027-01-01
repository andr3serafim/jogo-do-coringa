// A janela de desafiar um amigo (progressão, §7): a vida, e o convite. Nasce a cada abertura. Enquanto a sala não vem, ela não fecha nem cria outra, como a da
// loja: o convite sairia depois de a pessoa ter cancelado.
import { useEffect, useId, useRef, useState } from 'react';
import { HttpError } from '@coringa/protocol';
import { challengeFriend } from '../../app/challenge-friend.ts';
import type { RoomApi } from '../../app/room-api.ts';
import { navigate } from '../../app/router.ts';
import { CANCEL_LABEL, challengeLabel, challengeNote, SEND_INVITE_LABEL } from '../../model/friends-copy.ts';
import type { Friend } from '../../model/friends.ts';
import { noteUntold } from '../../model/invite-intent.ts';
import { saysBlocked } from '../../model/nickname-claim.ts';
import type { KeyValueStore } from '../../model/storage.ts';
import { useAccount, useKeep } from '../account-context.ts';
import { HpChoice } from '../HpChoice.tsx';
import { StampButton } from '../menu/parts.tsx';
import { Modal } from '../table/Modal.tsx';
import { NICKNAME_ERROR, notCreatedText } from '../text.ts';
import { useNickname } from '../useNickname.ts';

/** A que vem marcada, como em Jogar online com um amigo. */
const FRIEND_HP = 300;

/** Quem se desafia: o id da amizade e o apelido. */
export type Rival = Pick<Friend, 'id' | 'nickname'>;

export interface ChallengeDialogProps {
  /** Nulo: fechada. */
  rival: Rival | null;
  api: RoomApi;
  store: KeyValueStore;
  onClose: () => void;
}

export function ChallengeDialog({ rival, ...rest }: ChallengeDialogProps) {
  return rival === null ? null : <Challenge key={rival.id} rival={rival} {...rest} />;
}

function Challenge({ rival, api, store, onClose }: ChallengeDialogProps & { rival: Rival }) {
  const titleId = useId();
  const { controller } = useAccount();
  const nickname = useNickname(api, store);
  const keep = useKeep(store);
  const [hp, setHp] = useState(FRIEND_HP);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const flying = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // O botão que se apaga soltaria o foco, e ele volta quando a pessoa pode tentar de novo.
  const tried = useRef(false);
  useEffect(() => {
    if (busy) title.current?.focus({ preventScroll: true });
    else if (tried.current) box.current?.querySelector<HTMLElement>('[data-tom="gold"]')?.focus({ preventScroll: true });
    tried.current = busy;
  }, [busy]);

  // A conta foi bloqueada: a tela por baixo já o diz.
  const { blocked } = nickname;
  useEffect(() => {
    if (blocked) onClose();
  }, [blocked, onClose]);

  async function send() {
    if (flying.current || controller === null) return;
    flying.current = true;
    setFailed(null);
    setBusy(true);
    try {
      // O apelido que o banco tem: é por ele que o amigo reconhece a sala.
      const valid = await nickname.settle();
      if (valid === null) return;
      const { room, told } = await challengeFriend({ api, store, controller }, valid, rival, hp);
      keep({ nickname: valid });
      if (!told) noteUntold(room, rival.nickname);
      // Quem já saiu da tela não é puxado para a sala: o convite fica em "Convite que você mandou".
      if (box.current !== null) navigate(`/s/${room}`);
    } catch (error) {
      if (saysBlocked(error)) nickname.block();
      else if (error instanceof HttpError && error.status === 400) setFailed(NICKNAME_ERROR);
      else setFailed(notCreatedText(error));
    } finally {
      flying.current = false;
      setBusy(false);
    }
  }

  function close() {
    if (!busy) return onClose();
    // O voltar do Android fecha o `<dialog>` sem perguntar: enquanto a sala nasce, ele volta.
    const dialog = box.current?.closest('dialog');
    if (dialog?.open === false) dialog.showModal();
  }

  const problem = failed ?? nickname.error ?? nickname.missed;
  return (
    <Modal open onClose={close} labelledBy={titleId} className="w-[min(92vw,26rem)]" closeOnBackdrop>
      <div ref={box} className="flex flex-col gap-4">
        <h2 ref={title} id={titleId} tabIndex={-1} className="textura font-madeira text-2xl uppercase leading-tight wrap-anywhere">
          {challengeLabel(rival.nickname)}
        </h2>
        <HpChoice value={hp} onChange={setHp} standard={FRIEND_HP} skin="menu" />
        {problem === null ? null : (
          <p role="alert" className="menu-erro">
            {problem}
          </p>
        )}
        <StampButton tone="gold" disabled={busy} onClick={() => void send()}>
          {SEND_INVITE_LABEL}
        </StampButton>
        <StampButton disabled={busy} onClick={onClose}>
          {CANCEL_LABEL}
        </StampButton>
        <p className="menu-dica wrap-anywhere">{challengeNote(rival.nickname)}</p>
      </div>
    </Modal>
  );
}
