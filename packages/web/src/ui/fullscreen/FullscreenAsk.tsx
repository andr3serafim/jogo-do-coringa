// "Jogar em tela cheia?" (spec 2027-01-01-tela-cheia §4): dois botões, e a caixa que os faz valer para sempre.
import { useId, useState } from 'react';
import {
  FULLSCREEN_ALWAYS,
  FULLSCREEN_NEVER,
  FULLSCREEN_NO,
  FULLSCREEN_REMEMBER,
  FULLSCREEN_REMEMBER_HINT,
  FULLSCREEN_TEXT,
  FULLSCREEN_TITLE,
  FULLSCREEN_YES,
} from '../../model/copy.ts';
import { FeltDialog } from '../table/FeltDialog.tsx';
import { BeforeAfter } from './BeforeAfter.tsx';
import { CornersIcon } from './CornersIcon.tsx';
import './fullscreen.css';

const ANSWER = 'carimbo carimbo-grande flex min-h-13 items-center justify-center gap-2.5 px-2 py-1.5 font-madeira text-base uppercase leading-tight tablet:text-[17px]';

export interface FullscreenAskProps {
  open: boolean;
  onAnswer: (yes: boolean, remember: boolean) => void;
}

export function FullscreenAsk({ open, onAnswer }: FullscreenAskProps) {
  const id = useId();
  return (
    <FeltDialog
      open={open}
      // O Esc e o voltar do celular são o "Agora não": a pessoa já pediu a partida. O toque fora não responde: seria o segundo de um toque duplo.
      onClose={() => onAnswer(false, false)}
      title={FULLSCREEN_TITLE}
      titleId={`${id}-titulo`}
      describedBy={`${id}-texto`}
      width="w-[min(94vw,27rem)]"
      closeButton={false}
      closeOnBackdrop={false}
    >
      <Answers textId={`${id}-texto`} onAnswer={onAnswer} />
    </FeltDialog>
  );
}

/** Só existe com a pergunta aberta: a caixa volta desmarcada na próxima. */
function Answers({ textId, onAnswer }: { textId: string; onAnswer: FullscreenAskProps['onAnswer'] }) {
  const [remember, setRemember] = useState(false);
  return (
    <>
      <BeforeAfter />
      <p id={textId}>{FULLSCREEN_TEXT}</p>
      <div className="mt-1 grid grid-cols-2 gap-3">
        <button type="button" className={`${ANSWER} carimbo-ouro`} onClick={() => onAnswer(true, remember)}>
          <CornersIcon className="size-6 flex-none" />
          {remember ? FULLSCREEN_ALWAYS : FULLSCREEN_YES}
        </button>
        <button type="button" className={`${ANSWER} carimbo-papel`} onClick={() => onAnswer(false, remember)}>
          {remember ? FULLSCREEN_NEVER : FULLSCREEN_NO}
        </button>
      </div>
      <label className="tela-cheia-lembrar">
        <input
          type="checkbox"
          checked={remember}
          aria-labelledby={`${textId}-lembrar`}
          aria-describedby={`${textId}-dica`}
          onChange={(event) => setRemember(event.target.checked)}
        />
        <span>
          <b id={`${textId}-lembrar`}>{FULLSCREEN_REMEMBER}</b>
          <small id={`${textId}-dica`}>{FULLSCREEN_REMEMBER_HINT}</small>
        </span>
      </label>
    </>
  );
}
