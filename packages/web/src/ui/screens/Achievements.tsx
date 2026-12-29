// As conquistas (`/conquistas`; progressão, §6): o placar e, em grupos, cada uma com a medalha, o que falta e o que ela dá. A meta, a cor, o prêmio e
// o que já foi ganho são do banco; o nome, a frase, a condição e a figura são daqui. Desligadas, ou sem conta, a tela é a Jornada. Entra sob demanda
// (`app/App.tsx`).
import { useEffect, useState } from 'react';
import { navigate } from '../../app/router.ts';
import {
  ACHIEVEMENTS_LINE,
  ACHIEVEMENTS_LOADING_TEXT,
  doneText,
  GROUPS,
  itemAheadText,
  MEDALS_LABEL,
  medalText,
  NO_ACHIEVEMENTS_TEXT,
  SCORE_NOTE,
  SCORE_TITLE,
  SECRET_NAME,
  SECRET_TEXT,
  wonText,
  type AchievementCopy,
} from '../../model/achievements-copy.ts';
import { scoreOf, stateOf, type Achievement, type Achievements as Found, type Step } from '../../model/achievements.ts';
import { ownedItems } from '../../model/items.ts';
import { ACHIEVEMENTS_LABEL, JOURNEY_LABEL, NO_ANSWER_TITLE, numberText } from '../../model/progress-copy.ts';
import { useAccount } from '../account-context.ts';
import { Medal } from '../achievements/Medal.tsx';
import { useAchievements } from '../achievements/useAchievements.ts';
import { pieceUrl } from '../coins/art.ts';
import { Coins } from '../coins/Coin.tsx';
import { LevelBar } from '../level/LevelBar.tsx';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackLink, MenuPanel, MenuTitle } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { useProgress } from '../progress-context.ts';
import '../achievements/screen.css';

const COLORS = ['bronze', 'prata', 'ouro'] as const;

/** Sem o total de cada cor: ele revelaria a das secretas. */
function Score({ found }: { found: Found }) {
  const { won, total, colors } = scoreOf(found);
  return (
    <section aria-label={SCORE_TITLE} className="menu-painel cq-placar">
      <p className="cq-total">
        <b className="textura">{won}</b>
        <span> de {total} medalhas</span>
      </p>
      <LevelBar have={won} need={total} />
      <ul className="cq-cores">
        {COLORS.map((color) => (
          <li key={color}>
            <Medal medal={color} dim={colors[color] === 0} />
            <p>
              <b>{colors[color]}</b> {color}
            </p>
          </li>
        ))}
      </ul>
      <p className="menu-dica">{SCORE_NOTE}</p>
    </section>
  );
}

/** O título que um dos graus traz. Ganho, a fita acende. */
function StepItems({ step, only }: { step: Step; only: boolean }) {
  return ownedItems(step.items).map(({ item }) => (
    <p key={item.id} className="cq-titulo" data-ganho={step.at === null ? undefined : ''}>
      <img src={pieceUrl(item.art)} alt="" draggable={false} />
      <span>{only || step.at !== null ? item.name : itemAheadText(step.medal, item.short)}</span>
    </p>
  ));
}

function Row({ achievement, copy, now }: { achievement: Achievement; copy: AchievementCopy; now: number }) {
  const { have, steps } = achievement;
  const { state, medal, next, at } = stateOf(achievement);
  const only = steps.length === 1;
  // Completa, a condição é a do último grau.
  const { goal } = next ?? steps.at(-1)!;
  return (
    <li className="cq" data-estado={state}>
      <Medal medal={medal} id={copy.id} dim={state === 'falta'} />
      <div className="cq-texto">
        <p className="cq-topo">
          <b>{copy.name}</b>
          {next === null ? null : <Coins amount={next.coins} />}
        </p>
        {/* A de várias medalhas diz a cor de cada uma lá embaixo. */}
        {only ? (
          <p className="sr-only">
            {medalText(medal)}, {wonText(next === null)}
          </p>
        ) : null}
        <p className="cq-frase">{copy.line}</p>
        <p className="cq-faz">{copy.todo(goal)}</p>
        {steps.map((step) => (
          <StepItems key={step.goal} step={step} only={only} />
        ))}
        {next === null && at !== null ? (
          <p className="cq-quando">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="4">
              <path d="M4 13l5 5L20 6" />
            </svg>
            {doneText(at, now, steps.length)}
          </p>
        ) : goal === 1 ? null : (
          <div className="cq-conta">
            <LevelBar have={have} need={goal} />
            {/* A conta pode já ter passado da meta: a medalha é o banco que dá, no próximo recibo. */}
            <span>
              <b>{numberText(Math.min(have, goal))}</b> de {numberText(goal)}
              {copy.now ? ' agora' : ''}
            </span>
          </div>
        )}
        {only ? null : (
          <ul className="cq-graus" aria-label={MEDALS_LABEL}>
            {steps.map((step) => (
              <li key={step.goal} data-ganho={step.at === null ? undefined : ''}>
                <Medal medal={step.medal} dim={step.at === null} />
                <span>{numberText(step.goal)}</span>
                <span className="sr-only">
                  : {step.medal}, {wonText(step.at !== null)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/** Uma secreta por ganhar: o banco só diz que ela existe. O fundo é o mesmo nas duas, e não o da cor dela. */
function SecretRow() {
  return (
    <li className="cq" data-estado="secreta">
      <Medal medal="prata" id="secreta" dim />
      <div className="cq-texto">
        <p className="cq-topo">
          <b>{SECRET_NAME}</b>
        </p>
        <p className="cq-faz">{SECRET_TEXT}</p>
      </div>
    </li>
  );
}

function Groups({ found }: { found: Found }) {
  const [now] = useState(() => Date.now());
  return GROUPS.map(({ name, note, secret, list }, i) => {
    const rows = list.flatMap((copy) => {
      const achievement = found.list.find(({ id }) => id === copy.id);
      return achievement === undefined ? [] : [<Row key={copy.id} achievement={achievement} copy={copy} now={now} />];
    });
    const hidden = secret ? found.hidden : 0;
    if (rows.length + hidden === 0) return null;
    return (
      <MenuPanel key={name} title={name} order={i + 1}>
        {note === undefined ? null : <p className="menu-dica">{note}</p>}
        <ul className="cq-lista">
          {rows}
          {Array.from({ length: hidden }, (_, place) => (
            <SecretRow key={place} />
          ))}
        </ul>
      </MenuPanel>
    );
  });
}

/** Sem conquistas para mostrar, a tela é a Jornada: lá está o nível ou, para o convidado, o convite para entrar. */
function ToJourney() {
  useEffect(() => navigate('/jornada', { replace: true }), []);
  return null;
}

/** As de uma conta. Trocou a conta, são outras (`key`): nenhuma passa de uma para a outra. */
function MyAchievements() {
  const { store, status, progress, off } = useProgress();
  const { blocked } = useMail();
  const { status: found, achievements, ask } = useAchievements(!blocked && progress?.achievements === true);

  useEffect(() => void store?.refresh(), [store]);

  if (blocked) return <BlockedPanel />;
  if (off || progress?.achievements === false || found === 'off') return <ToJourney />;
  if (achievements !== null) {
    return (
      <>
        <Score found={achievements} />
        <Groups found={achievements} />
      </>
    );
  }
  // Sem o nível, nem se sabe se elas estão ligadas: pergunta-se por ele, e elas vêm atrás.
  if (progress === null ? status === 'failed' : found === 'failed') {
    return <RetryPanel title={NO_ANSWER_TITLE} text={NO_ACHIEVEMENTS_TEXT} ask={progress === null ? async () => void (await store?.refresh()) : ask} order={1} />;
  }
  return <p role="status">{ACHIEVEMENTS_LOADING_TEXT}</p>;
}

export default function Achievements() {
  const { account } = useAccount();
  return (
    <MenuScreen>
      <div className="cq-tela">
        <BackLink to="/jornada">{JOURNEY_LABEL}</BackLink>
        <MenuTitle card="journey" line={ACHIEVEMENTS_LINE} focusOnMount>
          {ACHIEVEMENTS_LABEL}
        </MenuTitle>
        {account === null ? <ToJourney /> : <MyAchievements key={account.id} />}
      </div>
    </MenuScreen>
  );
}
