// O convite de uma sala que já não espera: a que fechou antes do toque, e a que encheu no meio do caminho.
import { useEffect } from 'react';
import { friendWatchOf } from '../../app/friend-watch.ts';
import { navigate } from '../../app/router.ts';
import { challengeBackLabel, closedInviteText } from '../../model/friends-copy.ts';
import { CLOSED_TITLE } from '../../model/invite-copy.ts';
import { requestRival } from '../../model/invite-intent.ts';
import type { Invite } from '../../model/invites.ts';
import { useAccount } from '../account-context.ts';
import { Button, Panel, Screen, Title } from '../parts.tsx';

export function ClosedInvite({ invite: { id, friend, nickname } }: { invite: Invite }) {
  const { controller } = useAccount();
  // Ele não serve mais: sai da lista da pessoa. Quem mandou não fica sabendo.
  useEffect(() => {
    if (controller !== null) void friendWatchOf(controller).dismiss(id);
  }, [controller, id]);

  function challengeBack() {
    requestRival({ id: friend, nickname });
    navigate('/amigos', { replace: true });
  }
  return (
    <Screen>
      <Title>{CLOSED_TITLE}</Title>
      <div className="[overflow-wrap:anywhere]">
        <Panel>
          <p>{closedInviteText(nickname)}</p>
          <Button onClick={challengeBack}>{challengeBackLabel(nickname)}</Button>
          <Button variant="secondary" onClick={() => navigate('/', { replace: true })}>
            Voltar ao início
          </Button>
        </Panel>
      </div>
    </Screen>
  );
}
