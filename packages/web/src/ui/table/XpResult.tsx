// O XP na faixa do fim da partida, logo abaixo do carimbo (progressão, §3.6): quanto entrou ou saiu, o nível e a barra; ao subir, o retrato na
// insígnia, ou na moldura em uso. Os guizos vêm junto: os da partida sob o XP (ou ao lado, ao subir) e os do nível à parte. A última linha é a das medalhas que ela deu. É
// uma região viva: o número costuma chegar depois de o painel abrir.
import type { Outcome } from '@coringa/protocol';
import { Fragment, useEffect, useState } from 'react';
import { knownWon } from '../../model/achievements.ts';
import { SIGN_IN_FAILED, SIGN_IN_LABEL } from '../../model/copy.ts';
import { cappedNote, guestNote, levelStart, xpNote, type GameXp } from '../../model/game-xp.ts';
import { levelText, numberText, TRAINING_LOST_TEXT, xpText } from '../../model/progress-copy.ts';
import { ownedItems } from '../../model/items.ts';
import type { Prize } from '../../model/progress.ts';
import { rankOf } from '../../model/ranks.ts';
import { partyAhead } from '../../model/xp-growth.ts';
import { useAccount } from '../account-context.ts';
import { MedalNotice, type MedalNoticeProps } from '../achievements/MedalNotice.tsx';
import { useAnim } from '../anim/context.ts';
import { pieceUrl } from '../coins/art.ts';
import { Coins } from '../coins/Coin.tsx';
import { LevelBar } from '../level/LevelBar.tsx';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useProgress } from '../progress-context.ts';
import { Sparkling, Turn, useGrowing, XpRegion } from './XpGrowing.tsx';
import './xp-result.css';

export interface XpResultProps {
  xp: GameXp;
  outcome: Outcome;
  /** O apelido do oponente, para o limite do dia com a mesma pessoa. */
  opponent: string;
  /** Abre a lista das medalhas da partida. Ela é de quem monta o painel: aqui dentro, seria um diálogo numa região viva. */
  onMedals?: () => void;
}

export function XpResult(props: XpResultProps) {
  const { reduced } = useAnim();
  return (
    <XpRegion xp={props.xp} state={stateOf(props.xp)} reduced={reduced}>
      <Content {...props} />
    </XpRegion>
  );
}

const STATE = { waiting: 'espera', late: 'nota', midway: 'nota', lost: 'nota', guest: 'convite', capped: 'linha', line: 'linha' } as const;
const stateOf = (xp: GameXp): string => (xp.kind === 'line' && xp.line.levelAfter > xp.line.levelBefore ? 'subiu' : STATE[xp.kind]);

function Content({ xp, ...game }: XpResultProps) {
  switch (xp.kind) {
    case 'waiting':
      return (
        <>
          <p className="xp-ganho" data-zero="">
            XP a caminho
          </p>
          <span className="xp-pontos" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </>
      );
    case 'late':
      return <p className="xp-nota">O XP desta partida vai aparecer na sua Jornada.</p>;
    case 'midway':
      return <p className="xp-nota">Você entrou na conta com a sala aberta: as partidas dela não valem XP. Numa sala nova, já valem.</p>;
    case 'lost':
      return <p className="xp-nota">{TRAINING_LOST_TEXT}</p>;
    case 'capped':
      return <Capped xp={xp} />;
    case 'guest':
      return <GuestXp worth={xp.worth} won={xp.won} />;
    case 'line':
      return <Line xp={xp} {...game} />;
  }
}

function GuestXp({ worth, won }: { worth: number; won: boolean }) {
  const { controller } = useAccount();
  const [step, setStep] = useState<'idle' | 'busy' | 'failed'>('idle');
  async function enter() {
    setStep('busy');
    try {
      await controller?.signIn();
    } catch {
      setStep('failed');
    }
  }
  return (
    <>
      <p className="xp-ganho" data-zero="">
        {xpText(worth)}
      </p>
      <p className="xp-nota" data-lado="">
        {step === 'failed' ? SIGN_IN_FAILED : guestNote(won)}{' '}
        <button type="button" disabled={step === 'busy'} onClick={() => void enter()}>
          {SIGN_IN_LABEL}
        </button>
      </p>
    </>
  );
}

const countText = ({ have, need }: { have: number; need: number }): string => `${numberText(have)} de ${numberText(need)}`;

/** Os números sobem com a barra; o leitor de tela ouve só os do fim. */
function Count(end: { have: number; need: number }) {
  const step = useGrowing();
  if (step === null) return <span>{countText(end)}</span>;
  return (
    <span>
      <span className="sr-only">{countText(end)}</span>
      <span aria-hidden="true">{countText(step)}</span>
    </span>
  );
}

/** A barra do nível, no passo de agora quando ela cresce. */
function Bar(end: Parameters<typeof LevelBar>[0]) {
  const { have, need, from } = useGrowing() ?? end;
  return (
    <Sparkling>
      <LevelBar have={have} need={need} from={from} />
    </Sparkling>
  );
}

interface GainProps {
  xp: number;
  /** Os guizos da partida; nada se ela não deu nenhum. */
  coins?: number;
  level: number;
  have: number;
  need: number;
  /** De onde a barra saiu; sem isso, ela não se mexe. */
  from?: number;
  note: string | null;
}

/** Quanto entrou ou saiu, sem mudar de nível para cima. */
function Gain({ xp, coins = 0, level, have, need, from, note }: GainProps) {
  return (
    <>
      <div className="gz-coluna">
        <p className="xp-ganho" data-perda={xp < 0 ? '' : undefined} data-zero={xp === 0 ? '' : undefined}>
          {xpText(xp)}
        </p>
        {coins === 0 ? null : (
          <p className="gz-fim">
            <Coins amount={coins} word />
          </p>
        )}
      </div>
      <div className="xp-nivel">
        <p>
          <b>{levelText(level)}</b>
          <Count have={have} need={need} />
        </p>
        <Bar have={have} need={need} from={from} />
      </div>
      {note === null ? null : <p className="xp-nota">{note}</p>}
    </>
  );
}

function Capped({ xp }: { xp: Extract<GameXp, { kind: 'capped' }> }) {
  const { progress } = useProgress();
  return <Gain {...xp} xp={0} note={cappedNote(progress?.achievements === true)} />;
}

/** Ao subir de nível, a lista só abre depois da comemoração: aberta antes, a cena correria atrás dela, engolindo o Esc que a fecha. */
function LevelUpMedals(props: MedalNoticeProps) {
  return <MedalNotice {...props} locked={partyAhead(useGrowing())} />;
}

/** O que o nível novo deu: os guizos e, se houver, os itens que a web conhece. Só aparece com ele, depois que a barra do de antes enche. */
function LevelPrize({ prize }: { prize: Prize | null }) {
  if (prize === null) return null;
  const items = ownedItems(prize.items);
  if (prize.coins === 0 && items.length === 0) return null;
  return (
    <p className="gz-nivel">
      <Turn old={null}>
        Pelo nível: {prize.coins === 0 ? null : <Coins amount={prize.coins} />}
        {items.map(({ item }, i) => (
          <Fragment key={item.id}>
            {i === 0 && prize.coins === 0 ? '' : ' e '}
            {item.short} <img src={pieceUrl(item.art)} alt="" draggable={false} />
          </Fragment>
        ))}
      </Turn>
    </p>
  );
}

function Line({
  xp: { line, level, have, need },
  outcome,
  opponent,
  onMedals,
}: Omit<XpResultProps, 'xp'> & { xp: Extract<GameXp, { kind: 'line' }> }) {
  const { account } = useAccount();
  const { store, progress } = useProgress();
  // A saída vista aqui não volta como aviso no Início. Se há uma mais velha por ver, o aviso fica: ele conta as duas.
  const seen = line.reason === 'LEFT' && progress?.losses[0]?.appliedAt === line.appliedAt;
  useEffect(() => {
    if (seen) store?.dismissLosses(line.appliedAt);
  }, [seen, store, line.appliedAt]);

  const from = levelStart(line, have, need);
  if (line.levelAfter > line.levelBefore) {
    const rank = rankOf(line.levelAfter);
    const frame = (level: number) => (
      <LevelFrame level={level} size="medium" plate frame={progress?.worn.frame}>
        {account === null ? null : <AccountPhoto account={account} />}
      </LevelFrame>
    );
    return (
      <>
        <Turn old={frame(line.levelBefore)}>{frame(line.levelAfter)}</Turn>
        <div className="xp-nivel">
          <p className="xp-subiu textura">
            <Turn old={levelText(line.levelBefore)}>{rank === rankOf(line.levelBefore) ? `${levelText(line.levelAfter)}!` : `Você virou ${rank.name}!`}</Turn>
          </p>
          <Bar have={have} need={need} from={from} />
          <p>
            <span className="gz-dupla">
              <b className="xp-mais">{xpText(line.xp)}</b>
              {line.coins === 0 ? null : <Coins amount={line.coins} />}
            </span>
            <Count have={have} need={need} />
          </p>
          <LevelPrize prize={line.prize} />
        </div>
        {/* Como o prêmio do nível, só aparece com ele. Sem medalha que se conheça, nem a linha existe. */}
        {knownWon(line.achievements).length === 0 ? null : (
          <Turn old={null}>
            <LevelUpMedals won={line.achievements} onMore={onMedals} />
          </Turn>
        )}
      </>
    );
  }
  const note = xpNote(line, outcome, opponent, { coins: progress !== null && progress.coins !== null, achievements: progress?.achievements === true });
  return (
    <>
      <Gain xp={line.xp} coins={line.coins} level={level} have={have} need={need} from={from} note={note} />
      <MedalNotice won={line.achievements} onMore={onMedals} />
    </>
  );
}
