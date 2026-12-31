// O aviso no Início a quem saiu de uma partida e perdeu XP (progressão, §3.4 e §3.6): conta o que houve, uma vez só. Quem cala é a pessoa, no
// "Entendi" ou no Esc; o banco guarda até onde ela viu.
import { useId, useState } from 'react';
import { leaveText, leaveTitle, levelText, UNDERSTOOD_LABEL, xpText } from '../../model/progress-copy.ts';
import type { Progress } from '../../model/progress.ts';
import { rankOf } from '../../model/ranks.ts';
import { useAccount } from '../account-context.ts';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useProgress } from '../progress-context.ts';
import { Modal } from '../table/Modal.tsx';
import { LevelBar } from './LevelBar.tsx';
import { LevelFrame } from './LevelFrame.tsx';
import './level.css';

/** De onde a barra caiu; nada, se a pessoa já ganhou ou perdeu XP em outra partida depois. */
function barStart({ losses, games, have, need }: Progress, total: number): number | undefined {
  const last = losses.at(-1);
  if (last === undefined || games[0]?.appliedAt !== last.appliedAt) return undefined;
  return last.levelAfter < losses[0]!.levelBefore ? need : have - total;
}

export function LeaveNotice() {
  const { account } = useAccount();
  const { store, progress } = useProgress();
  const titleId = useId();
  const textId = useId();
  const [now] = useState(() => Date.now());
  const last = progress?.losses.at(-1);
  if (store === null || account === null || progress === null || last === undefined) return null;

  const { losses, level, have, need, worn } = progress;
  const total = losses.reduce((sum, { xp }) => sum + xp, 0);
  // Saiu sem ter XP a perder (a perda para no zero): não há o que contar.
  if (total === 0) return null;
  const understood = () => store.dismissLosses(last.appliedAt);
  return (
    <Modal open onClose={understood} labelledBy={titleId} describedBy={textId} className="w-[min(92vw,26rem)]">
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="textura font-madeira text-2xl uppercase leading-tight">
          {leaveTitle(losses.length)}
        </h2>
        <div className="saida-nivel">
          <LevelFrame level={level} size="medium" plate frame={worn.frame}>
            <AccountPhoto account={account} />
          </LevelFrame>
          <div>
            <p className="saida-xp">{xpText(total)}</p>
            <p className="font-bold">
              {levelText(level)} · {rankOf(level).name}
            </p>
            <LevelBar have={have} need={need} from={barStart(progress, total)} />
          </div>
        </div>
        <p id={textId}>{leaveText(losses, now)}</p>
        <div className="flex justify-end">
          <button type="button" className="min-h-11 border-2 border-tinta bg-ouro px-5 py-1.5 font-bold text-tinta" onClick={understood}>
            {UNDERSTOOD_LABEL}
          </button>
        </div>
      </div>
    </Modal>
  );
}
