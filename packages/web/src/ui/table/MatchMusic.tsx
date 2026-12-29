// A música de fundo da partida (spec 2026-12-10-musica-de-fundo §4.2): a mesa pede ao som a faixa do clima a cada batida. Mora dentro do
// `Stage`, porque lê a vida que o placar mostra (a da batida em curso): a troca para a batalha segue o golpe que aparece, e não o `state`
// que chega antes das batidas. No fim da partida a música apaga; ao sair da mesa, ela volta para as telas (o tema do menu). Não desenha nada.
import type { PlayerView } from '@coringa/engine';
import { useEffect, useState } from 'react';
import { nextMood, shownLife, type Mood } from '../../model/music.ts';
import { useAnim } from '../anim/context.ts';
import { useSound } from '../sound-context.ts';

export function MatchMusic({ view }: { view: PlayerView }) {
  const sound = useSound();
  const anim = useAnim();
  const [mood, setMood] = useState<Mood>('calma');
  const lives = [view.self, view.opponent].map((player) => shownLife(player.hp, anim.life(player.id)));
  const next = nextMood(mood, lives, view.config.hp);
  // O clima anterior entra na conta (a histerese): guardado no estado, atualizado na própria renderização.
  if (next !== mood) setMood(next);
  const over = view.phase.kind === 'GAME_OVER';
  const wanted = over ? null : next;

  useEffect(() => {
    sound.music(wanted);
  }, [sound, wanted]);
  useEffect(() => () => sound.music(undefined), [sound]);
  return null;
}
