import type { Action } from '@coringa/engine';
import { best, defenseBase, placeAll } from './eval.ts';
import { greedyBot, mostSpecials } from './greedy.ts';
import type { Bot } from './types.ts';

type Equip = Extract<Action, { type: 'EQUIP' }>;
const attackPlacements = (a: Equip): number => a.destinations.filter((d) => d === 'ATK' || d === 'REPLACE_LAST_ATK').length;
const resurrectsAttack = (a: Action): boolean =>
  (a.type === 'RESURRECT' && a.row === 'ATK') ||
  (a.type === 'RESURRECT_PLUS' && a.numeric?.row === 'ATK') ||
  (a.type === 'RESURRECT_PLUS' && a.special.aceAction?.type === 'STEAL' && a.special.aceAction.row === 'ATK');

/**
 * Spec §3: na frente em vida, põe tudo na Defesa, deixa o Ataque vazio e joga todos os K.
 * O Equipar só permite trocar/descartar com as duas fileiras cheias (spec §1.4): com a Defesa cheia e
 * espaço no Ataque, a numérica vai para o Ataque à força, e o ataque passa a ser obrigatório.
 * Atrás ou empatado em vida, joga como o greedy.
 */
export const turtleBot: Bot = (view, legal, rng) => {
  if (view.self.hp <= view.opponent.hp) return greedyBot(view, legal, rng);
  const phase = view.phase;
  if (phase.kind === 'EQUIP') {
    const options = legal.filter((a): a is Equip => a.type === 'EQUIP');
    // O descarte do limite de especiais (CHOOSE, E3) vem antes do Equipar: o do greedy.
    if (options.length === 0) return greedyBot(view, legal, rng);
    return best(
      mostSpecials(options),
      (a) => defenseBase(placeAll(view.self, view.self.pending, a.destinations)) - 1000 * attackPlacements(a),
      (ties) => rng.pick(ties),
    );
  }
  // Na janela da Ressurreição (ponto 16), como na fase principal: nada no Ataque.
  if (phase.kind === 'RESURRECTION') return greedyBot(view, legal.filter((a) => !resurrectsAttack(a)), rng);
  if (phase.kind === 'ATTACK_MAIN') {
    const kings = legal.filter((a) => a.type === 'PLAY_K');
    if (kings.length > 0) return kings[kings.length - 1];
    const queen = legal.find((a) => a.type === 'PLAY_Q');
    if (queen) return queen;
    const allowed = legal.filter((a) => a.type !== 'PLAY_J' && !resurrectsAttack(a));
    return greedyBot(view, allowed, rng);
  }
  // A numérica da Compra extra: na Defesa sempre que ela aceitar e, com as duas cheias, o descarte (regras 29). No Ataque, só à força.
  const offAttack = legal.filter((a) => a.type !== 'PLACE_EXTRA' || a.row === 'DEF');
  return greedyBot(view, offAttack.length > 0 ? offAttack : legal, rng);
};
