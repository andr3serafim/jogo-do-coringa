// A história da partida que acabou (`model/match-story.ts`), pronta para o painel de fim: começa quando o replay chega, que é antes de o golpe
// final acabar de tocar. Sem replay, se o módulo não chegar, ou se a conta terminar com outro vencedor (o replay de outra versão das regras), o
// painel fica sem ela.
import type { PlayerId } from '@coringa/engine';
import type { Outcome, ReplayMessage } from '@coringa/protocol';
import { useEffect, useState } from 'react';
import type { StoryTexts } from '../../model/match-story.ts';
import type { OutcomeNames } from '../../model/copy.ts';

interface Told {
  gameNo: number;
  winner: PlayerId | null;
  texts: (me: PlayerId, names: OutcomeNames) => StoryTexts;
}

const load = () => import('../../model/match-story.ts');

/** Quem venceu jogando: na desistência e no W.O., ninguém. */
const winnerOf = (outcome: Outcome): PlayerId | null => (outcome.result?.kind === 'WIN' && outcome.result.reason !== 'FORFEIT' ? outcome.result.winner : null);

export function useMatchStory(replay: ReplayMessage | null, outcome: Outcome | undefined, me: PlayerId, names: OutcomeNames): StoryTexts | null {
  const [told, setTold] = useState<Told | null>(null);
  // O módulo chega durante a partida: no fim, a história fica pronta antes de o painel abrir, e não empurra os botões dele.
  useEffect(() => {
    load().catch(() => undefined);
  }, []);
  useEffect(() => {
    if (replay === null) return;
    let live = true;
    load()
      .then(async ({ matchStory, storyTexts }) => {
        const story = await matchStory(replay.replay);
        if (live && story !== null) setTold({ gameNo: replay.gameNo, winner: story.winner, texts: (who, called) => storyTexts(story, who, called) });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [replay]);
  // A revanche tira o replay da mesa, e a história vai junto.
  if (replay === null || outcome === undefined || told?.gameNo !== replay.gameNo || told.winner !== winnerOf(outcome)) return null;
  return told.texts(me, names);
}
