// As duas chaves de "Quem pode te achar": ser achado pelo apelido, e receber pedido de quem veio da Busca. O código, e quem jogou por link, sempre valem.
import type { FriendList } from '../../model/friends.ts';
import { NICKNAME_DOOR, NOT_DONE_TEXT, QUEUE_DOOR } from '../../model/friends-copy.ts';
import { MenuSwitch } from '../menu/parts.tsx';

export interface DoorsProps {
  doors: FriendList['doors'];
  onChange: (doors: FriendList['doors']) => void;
  /** A última troca ficou sem resposta. O aviso fica aqui, junto da chave que voltou. */
  failed: boolean;
}

export function Doors({ doors, onChange, failed }: DoorsProps) {
  return (
    <>
      <MenuSwitch label={NICKNAME_DOOR.label} hint={NICKNAME_DOOR.hint} checked={doors.nickname} onChange={(nickname) => onChange({ ...doors, nickname })} />
      <MenuSwitch label={QUEUE_DOOR.label} hint={QUEUE_DOOR.hint} checked={doors.queue} onChange={(queue) => onChange({ ...doors, queue })} />
      {failed ? (
        <p role="alert" className="menu-erro">
          {NOT_DONE_TEXT}
        </p>
      ) : null}
    </>
  );
}
