// O recado do que acabou de acontecer, no alto da tela. O foco vai a ele: o botão que o fez some com a linha, ou ficou longe daqui.
import { useEffect, useRef } from 'react';
import { barLabel } from '../../model/friends-copy.ts';

export interface FriendNotice {
  text: string;
  /** Quem acabou de ser recusado: o recado oferece bloquear. `id`: o do pedido. */
  bar?: { id: string; nickname: string };
}

export function Notice({ notice, onBar }: { notice: FriendNotice | null; onBar: (who: { id: string; nickname: string }) => void }) {
  const line = useRef<HTMLDivElement>(null);
  // Um recado novo é outro objeto, ainda que diga o mesmo.
  useEffect(() => {
    if (notice !== null) line.current?.focus();
  }, [notice]);
  const bar = notice?.bar;
  return (
    <div role="status" className="am-regiao">
      {notice === null ? null : (
        <div ref={line} tabIndex={-1} className="lj-aviso am-recado">
          <span>{notice.text}</span>
          {bar === undefined ? null : (
            <button type="button" className="menu-link" onClick={() => onBar(bar)}>
              {barLabel(bar.nickname)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
