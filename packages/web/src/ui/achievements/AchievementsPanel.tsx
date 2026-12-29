// As conquistas na Jornada: as três últimas, o placar e o caminho para todas (`/conquistas`).
import { useState } from 'react';
import { ACHIEVEMENTS_LOADING_TEXT, ALL_LABEL, copyOf, medalText, NO_ACHIEVEMENTS_TEXT, NO_MEDALS_TEXT } from '../../model/achievements-copy.ts';
import { latestOf, scoreOf, type Achievements } from '../../model/achievements.ts';
import { ACHIEVEMENTS_LABEL, dayLabel } from '../../model/progress-copy.ts';
import { LevelBar } from '../level/LevelBar.tsx';
import { MenuPanel, StampLink } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { Medal } from './Medal.tsx';
import type { AchievementsState } from './useAchievements.ts';
import './panel.css';

function Latest({ achievements }: { achievements: Achievements }) {
  const [now] = useState(() => Date.now());
  const latest = latestOf(achievements);
  if (latest.length === 0) return <p>{NO_MEDALS_TEXT}</p>;
  return (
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
  );
}

export function AchievementsPanel({ state: { status, achievements, ask }, order }: { state: AchievementsState; order: number }) {
  if (status === 'off') return null;
  if (status === 'failed') return <RetryPanel title={ACHIEVEMENTS_LABEL} text={NO_ACHIEVEMENTS_TEXT} ask={ask} order={order} />;
  const score = achievements === null ? null : scoreOf(achievements);
  return (
    <MenuPanel title={ACHIEVEMENTS_LABEL} order={order}>
      {/* À espera, o painel já tem a altura de quando mostra três medalhas (`panel.css`): nada embaixo dele pula. */}
      {achievements === null ? (
        <p role="status" className="cq-espera">
          {ACHIEVEMENTS_LOADING_TEXT}
        </p>
      ) : (
        <Latest achievements={achievements} />
      )}
      <div className="cq-conta">
        <LevelBar have={score?.won ?? 0} need={score?.total ?? 1} />
        <span>{score === null ? <>&nbsp;</> : <><b>{score.won}</b> de {score.total}</>}</span>
      </div>
      <StampLink to="/conquistas" className="cq-abrir">
        {ALL_LABEL}
      </StampLink>
    </MenuPanel>
  );
}
