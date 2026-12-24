// O painel da dica do tutorial (spec 2026-12-23-cinco-melhorias §1): uma frase curta logo acima da mão, com "Pular" ao lado e "Entendi" só na
// que não pede jogada (a que pede sai quando a jogada é feita). Não é modal e não prende o foco: são botões comuns, na ordem do documento, e
// nada leva o foco para cá (nem `autoFocus`). Quem o põe no lugar é a `Table`.
//
// O lugar do painel fica reservado enquanto o tutorial dura, com ou sem frase, e a frase mais alta cresce para cima dele: a mão e a barra não
// andam a cada jogada.
//
// Durante as batidas a frase nova espera: ela chega com a mesa quieta, junto com a carta acesa. A que já estava à vista e só conta algo
// fica, para quem está lendo.
//
// A região viva (`polite`) fica sempre montada, como a dos anúncios da faixa: uma região criada já preenchida pode não ser lida. Ela
// nasce VAZIA (o primeiro desenho não traz dica nenhuma) e a dica entra no desenho seguinte, já com a região na página. Só o texto está na
// região viva (os botões, não): o leitor de tela lê a dica, e não a lista de botões a cada troca. O conteúdo não é chaveado pela dica: na
// troca de uma para a próxima os botões são os mesmos, e o foco que estava em "Entendi" continua lá. Quando o botão com o foco sai da
// página ("Entendi" na última dica, "Pular"), o foco vai ao painel de baixo da mesa (`[data-painel]`) ou, sem ele, ao título da mesa: nunca
// cai na página.
//
// `data-sem-pulo`: o painel mora dentro do palco, que termina as batidas com um toque na mesa e engole o clique desse gesto. Os
// botões daqui não mandam jogada nenhuma, então o toque neles é só deles (como nos controles do replay).
//
// A dica do fim não passa por aqui: o painel de fim (`EndPanel`) é um `<dialog>` modal, que deixa o resto da página inerte (sem
// clique, sem foco, fora da árvore de acessibilidade), e a dica ficaria atrás dele. Ela vai dentro do diálogo (`EndHintNote`).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  END_HINT,
  HINT_FRIEND_LABEL,
  HINT_GOT_IT_LABEL,
  HINT_PANEL_LABEL,
  HINT_SKIP_LABEL,
  HINT_SKIP_SHORT,
} from '../../model/tutorial-copy.ts';
import type { Hint } from '../../model/tutorial.ts';
import { useAnim } from '../anim/context.ts';
import { AppLink, Button } from '../parts.tsx';

export interface HintPanelProps {
  /** A dica de agora; `null`: nada a mostrar (a região viva segue montada, vazia, e o lugar segue reservado). */
  hint: Hint | null;
  /** "Entendi": a dica fica vista, e a próxima da fila ocupa o painel. */
  onGotIt: () => void;
  /** "Pular o tutorial": grava `skipped` e esconde o painel; a partida segue. */
  onSkip: () => void;
}

/** Para onde o foco vai quando o botão que o tinha sai da página: o painel de baixo da mesa (o do Equipar, a barra ou a ordem) ou, sem ele, o título dela. */
function focusTable(): void {
  const target =
    document.querySelector<HTMLElement>('[data-painel]') ?? document.querySelector<HTMLElement>('main[aria-label="Mesa"] h1');
  target?.focus({ preventScroll: true });
}

export function HintPanel({ hint, onGotIt, onSkip }: HintPanelProps) {
  const { busy } = useAnim();
  /** O botão do painel que tem o foco, ou nenhum. */
  const focused = useRef<Element | null>(null);
  // O primeiro desenho vai sem dica: a região viva já está na página quando o texto entra.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- é a ideia: o desenho seguinte ao primeiro (com a região viva já na página) leva a dica
    setReady(true);
  }, []);
  // A última que apareceu com a mesa quieta: a única que segue à vista durante as batidas, e só se não pede jogada.
  const [settled, setSettled] = useState<Hint['id'] | null>(null);
  if (!busy && settled !== (hint?.id ?? null)) setSettled(hint?.id ?? null);
  const shown = ready && hint !== null && (!busy || (hint.lit === null && hint.id === settled)) ? hint : null;

  useLayoutEffect(() => {
    if (focused.current === null || focused.current.isConnected) return;
    focused.current = null;
    focusTable();
  }, [shown]);
  // O painel inteiro saiu ("Pular"): o mesmo. A limpeza roda depois de o botão sair da página, e a ref guarda onde o foco estava.
  useEffect(
    () => () => {
      if (focused.current !== null) focusTable();
    },
    [],
  );

  return (
    <section
      aria-label={HINT_PANEL_LABEL}
      data-dica-painel
      data-sem-pulo
      onFocus={(event) => (focused.current = event.target)}
      onBlur={(event) => {
        // O botão que sai da página perde o foco sem o jogador o tirar de lá: quem devolve o foco é o efeito acima.
        if (event.target.isConnected) focused.current = null;
      }}
      className="dica-lugar"
    >
      <div data-conta={shown !== null && shown.lit === null ? '' : undefined} className={shown === null ? 'sr-only' : 'dica-frase'}>
        <p aria-live="polite" aria-atomic="true" className="min-w-0 flex-1">
          {shown?.text}
        </p>
        {shown === null ? null : (
          <>
            {shown.lit === null ? <Button onClick={onGotIt}>{HINT_GOT_IT_LABEL}</Button> : null}
            <button type="button" onClick={onSkip} aria-label={HINT_SKIP_LABEL} className="-my-2 -mr-2 min-h-11 flex-none px-2 text-xs font-bold underline pc:text-sm">
              {HINT_SKIP_SHORT}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * A dica do fim, dentro do painel de fim (`EndPanel`, no `note`): o texto e o link "Jogar com um amigo" para a tela inicial. Sem
 * "Entendi" nem "Pular": o tutorial acabou, e `onShown` avisa que a dica apareceu (o tutorial fica concluído aí).
 */
export function EndHintNote({ onShown }: { onShown: () => void }) {
  useEffect(() => {
    onShown();
  }, [onShown]);
  return (
    <div data-dica-nota className="flex flex-col gap-1">
      <p aria-hidden="true" className="font-madeira text-sm uppercase leading-none tracking-wide">
        {HINT_PANEL_LABEL}
      </p>
      <p>{END_HINT}</p>
      <div>
        <AppLink to="/jogar">{HINT_FRIEND_LABEL}</AppLink>
      </div>
    </div>
  );
}
