// As conquistas de um amigo: as três últimas, o placar e, a pedido, todas em grupos. A secreta que quem olha não ganhou é só "???": o banco nem diz
// se o amigo a tem.
import { useState } from 'react';
import { ALL_LABEL, copyOf, GROUPS, medalText, SECRET_NAME, wonText } from '../../model/achievements-copy.ts';
import { latestOf, type SeenAchievement } from '../../model/achievements.ts';
import { LATEST_ONLY_LABEL, NO_MEDALS_YET_TEXT, SECRETS_NOTE } from '../../model/friends-copy.ts';
import type { FriendProfile } from '../../model/friends.ts';
import { ACHIEVEMENTS_LABEL, dayLabel } from '../../model/progress-copy.ts';
import { Medal } from '../achievements/Medal.tsx';
import { LevelBar } from '../level/LevelBar.tsx';
import { MenuPanel, StampButton } from '../menu/parts.tsx';
import '../achievements/panel.css';
import '../achievements/screen.css';

function One({ achievement: { id, steps } }: { achievement: SeenAchievement }) {
  const top = steps.filter(({ at }) => at !== null).at(-1);
  return (
    <li data-falta={top === undefined ? '' : undefined}>
      <Medal medal={(top ?? steps[0]!).medal} id={id} dim={top === undefined} />
      <span>{copyOf(id).name}</span>
      <span className="sr-only">{top === undefined ? wonText(false) : medalText(top.medal)}</span>
    </li>
  );
}

function Hidden() {
  return (
    <li data-falta="">
      <Medal medal="prata" id="secreta" dim />
      <span>{SECRET_NAME}</span>
    </li>
  );
}

export function ProfileMedals({ medals: { won, total, hidden, list } }: { medals: NonNullable<FriendProfile['medals']> }) {
  const [now] = useState(() => Date.now());
  const [all, setAll] = useState(false);
  const latest = latestOf({ list });
  return (
    <MenuPanel title={ACHIEVEMENTS_LABEL} order={2}>
      {latest.length === 0 ? (
        <p>{NO_MEDALS_YET_TEXT}</p>
      ) : (
        <ul className="cq-ultimas" data-quantas={latest.length}>
          {latest.map(({ id, medal, at }) => (
            <li key={id}>
              <Medal medal={medal} id={id} />
              <b>{copyOf(id).name}</b>
              <span className="sr-only">{medalText(medal)}</span>
              <span>{dayLabel(at, now)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="cq-conta">
        <LevelBar have={won} need={Math.max(total, 1)} />
        <span>
          <b>{won}</b> de {total}
        </span>
      </div>
      {latest.length === 0 ? null : (
        <StampButton aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? LATEST_ONLY_LABEL : ALL_LABEL}
        </StampButton>
      )}
      {!all
        ? null
        : GROUPS.map(({ name, secret, list: copies }) => {
            const seen = copies.flatMap((copy) => list.filter(({ id }) => id === copy.id));
            const masked = secret ? hidden : 0;
            if (seen.length + masked === 0) return null;
            return (
              <section key={name} className="am-grupo" aria-label={name}>
                <h3>{name}</h3>
                <ul>
                  {seen.map((achievement) => (
                    <One key={achievement.id} achievement={achievement} />
                  ))}
                  {Array.from({ length: masked }, (_, place) => (
                    <Hidden key={place} />
                  ))}
                </ul>
                {masked === 0 ? null : <p className="menu-dica">{SECRETS_NOTE}</p>}
              </section>
            );
          })}
    </MenuPanel>
  );
}
