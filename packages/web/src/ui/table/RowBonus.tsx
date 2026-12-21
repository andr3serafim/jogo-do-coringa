// Os selos de bônus de uma fileira (prévia do autor, 2026-12-21): o prêmio do Slot da Sorte preso à quina e a moeda de cada quadra. Moram no
// centro do campo, junto aos efeitos ativos (a lista `campo-estado`), e não mais sob o total: cada grupo leva a figura da fileira (a espada
// do Ataque, o escudo da Defesa, as mesmas do total), sem texto à vista. Os nomes acessíveis dos selos seguem dizendo a fileira.
//
// A conta é a mesma da fileira (`useRowBonus`, que a `Row` também usa): a carta que ainda vai pousar não conta, e o prêmio do Slot só aparece
// na entrega da cena dele (`anim.prizeHeld`). Até lá, o selo retido ocupa o lugar dele, invisível e fora do leitor de tela: é ali que o voo
// da entrega pousa. O prêmio que se desfaz (`LuckPrizeLost`) esmaece no mesmo lugar.
import { livePrizes, quadValues, type PublicPlayer } from '@coringa/engine';
import { rowKey } from '../../model/effects.ts';
import { useAnim } from '../anim/context.ts';
import { DefenseIcon, RowAttackIcon } from './icons.tsx';
import { useLandingHold, withoutCards } from './landing-hold.ts';
import { LuckPrizeSeal } from './LuckPrizeSeal.tsx';
import { QuadSeal } from './QuadSeal.tsx';

/** A figura de cada fileira: a mesma do selo do total. */
const FIGURE = { ATK: RowAttackIcon, DEF: DefenseIcon } as const;
/** Nomes longe dos das zonas "Bônus de Ataque" / "Bônus de Defesa" (as cartas J e Q), que são outra coisa. */
const NAME = { ATK: 'Somas da fileira de ataque', DEF: 'Somas da fileira de defesa' } as const;

/** O que a fileira mostra agora: a conta que espera os pousos e a entrega do Slot, as quadras e os selos de bônus. */
export function useRowBonus(side: PublicPlayer, kind: 'ATK' | 'DEF') {
  const anim = useAnim();
  const cards = kind === 'ATK' ? side.attackRow : side.defenseRow;
  const buffs = kind === 'ATK' ? side.attackBuffs : side.defenseBuffs;
  // O total não conta a carta que ainda vai pousar (na fileira ou nos bônus dela), e sobe no pouso.
  const hold = useLandingHold([...cards, ...buffs].map((card) => card.id));
  const landed = hold.pending.size === 0 ? side : withoutCards(side, hold.pending);
  // O prêmio do Slot entra no total e no selo só na entrega da cena dele (`anim.prizeHeld`): antes, a mesa mostra a fileira sem ele.
  const prizesNow = landed.luckPrizes ?? [];
  const shownPrizes = prizesNow.filter((prize) => !anim.prizeHeld(prize.card.id));
  const counted = shownPrizes.length === prizesNow.length ? landed : { ...landed, luckPrizes: shownPrizes };
  const rowCards = kind === 'ATK' ? counted.attackRow : counted.defenseRow;
  const quads = quadValues(rowCards);
  // O prêmio do Slot só aparece enquanto a quina dele existe na fileira que a mesa mostra (`livePrizes`, do motor, a mesma que o `luckBonus` soma).
  const prizes = livePrizes(counted.luckPrizes, kind, rowCards);
  // O retido: o que a entrega ainda vai soltar, no lugar em que vai aparecer.
  const held = livePrizes(prizesNow, kind, rowCards).filter((prize) => anim.prizeHeld(prize.card.id));
  // O prêmio que se desfaz (a quina acabou): na batida do `LuckPrizeLost`, uma cópia do selo, montada do evento, esmaece na duração dela.
  // A `view` já não o tem, e o total é o dela. Com movimento reduzido, ele só some.
  const lost = anim.fx.prizeLost;
  const fading = lost !== null && !anim.reduced && lost.player === side.id && lost.row === kind ? lost : null;
  return { hold, counted, rowCards, quads, prizes, held, fading };
}

/** Os selos de bônus de uma fileira, no centro do campo; nada sem bônus. */
export function RowBonus({ side, kind }: { side: PublicPlayer; kind: 'ATK' | 'DEF' }) {
  const anim = useAnim();
  const { rowCards, quads, prizes, held, fading } = useRowBonus(side, kind);
  if (prizes.length === 0 && held.length === 0 && fading === null && quads.length === 0) return null;
  const key = rowKey(side.id, kind);
  const Figure = FIGURE[kind];
  return (
    <li className="flex max-w-full">
      <span role="group" aria-label={NAME[kind]} data-selos={key} className="campo-selos">
        <span aria-hidden="true" data-selos-figura={kind} className={`campo-selos-figura ${kind === 'ATK' ? 'selo-total--atk' : 'selo-total--def'}`}>
          <Figure className="size-4 pc:size-5" />
        </span>
        {prizes.map((prize) => (
          <LuckPrizeSeal key={prize.card.id} card={prize.card} value={prize.value} row={kind} />
        ))}
        {held.map((prize) => (
          <LuckPrizeSeal key={prize.card.id} card={prize.card} value={prize.value} row={kind} held />
        ))}
        {fading ? <LuckPrizeSeal key={`desfaz-${fading.card.id}`} card={fading.card} value={fading.value} row={kind} fadeMs={anim.beatMs} /> : null}
        {quads.map((value) => (
          <QuadSeal key={value} id={`${key}:quadra:${value}`} value={value} count={rowCards.filter((card) => card.value === value).length} row={kind} />
        ))}
      </span>
    </li>
  );
}

/** A fileira tem algum selo de bônus na `view` (o prêmio do Slot, retido ou não, ou uma quadra)? A lista dos efeitos aparece por ele. */
export function rowHasBonus(side: PublicPlayer, kind: 'ATK' | 'DEF'): boolean {
  const rowCards = kind === 'ATK' ? side.attackRow : side.defenseRow;
  return quadValues(rowCards).length > 0 || livePrizes(side.luckPrizes, kind, rowCards).length > 0;
}
