// Uma pessoa numa lista: o retrato, com a inicial do apelido e nunca a foto, o apelido, a patente e os botões. Com `to`, ela é o caminho para o perfil.
import type { ReactNode } from 'react';
import { initialOf } from '../../model/account.ts';
import { PROFILE_OF_LABEL } from '../../model/friends-copy.ts';
import type { Person } from '../../model/friends.ts';
import { rankLevelText } from '../../model/progress-copy.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { followLink } from '../menu/parts.tsx';

export interface PersonRowProps {
  person: Person;
  /** A moldura em uso. Quem ainda não é amigo aparece com a insígnia: o banco não diz a moldura. */
  frame?: string | null;
  note?: string;
  to?: string;
  /** Os botões. */
  children?: ReactNode;
}

export function PersonRow({ person: { nickname, level }, frame, note, to, children }: PersonRowProps) {
  const who = (
    <>
      <LevelFrame level={level ?? 1} size="sample" plate={level !== null} frame={frame}>
        {initialOf(nickname)}
      </LevelFrame>
      <span className="am-nome">
        <b>{nickname}</b>{' '}
        {level === null ? null : <small>{rankLevelText(level).replace('nível ', 'nível\u00a0')}</small>}{' '}
        {note === undefined ? null : <small className="am-nota">{note}</small>}
      </span>
    </>
  );
  return (
    <li className="am-linha">
      {to === undefined ? (
        <div className="am-quem">{who}</div>
      ) : (
        <a href={to} onClick={followLink(to)} className="am-quem">
          <span className="sr-only">{PROFILE_OF_LABEL}</span> {who}
        </a>
      )}
      {children === undefined ? null : <div className="am-acoes">{children}</div>}
    </li>
  );
}
