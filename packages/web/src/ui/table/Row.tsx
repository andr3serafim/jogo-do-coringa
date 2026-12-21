// Uma fileira de até `limit` cartas (spec §3.1): as cartas na ordem (a da frente sai primeiro), as vagas vazias
// desenhadas até o limite e, ao lado, o total. Os números vêm do motor: o total de `attackPower` / `defensePower` e as
// quadras de `quadValues`. A conta "38 × 4" (base vezes multiplicador) saiu da interface (pedido do autor, 2026-11-28).
//
// A grade usa `minmax(0, var(--card-w))` por coluna: com `limit` cartas a fileira cabe em qualquer largura de
// celular sem rolar de lado, e as cartas só encolhem se faltar espaço. Nada aqui corta com `overflow: hidden`,
// para o anel de foco (6 px) de uma carta focável passar por cima das vizinhas.
//
// Na sua fileira (`droppable`), o arrasto do Equipar (fatia 5) solta a carta na fileira inteira (um lugar vago) ou na última carta
// dela (a troca): `data-soltar`, com as chaves de `model/drag.ts`. A zona de dentro só vale quando o motor deixa trocar; sem isso o
// gesto sobe até a fileira. Na do oponente (`targets`), cada carta é uma zona `carta:<id>`: o A solta ali para roubá-la (E3).
import { flyFromTakeoff } from './equip-takeoff.ts';
import { attackPower, defensePower, quadValues, livePrizes, type NumCard, type PublicPlayer } from '@coringa/engine';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cardDropKey, ROW_DROP } from '../../model/drag.ts';
import { dustPerCard } from '../../model/table-motion.ts';
import { rowKey } from '../../model/effects.ts';
import { fitPiece } from '../../model/blow-motion.ts';
import { DEFEND_PIN } from '../../model/defend-mark.ts';
import { useAnim } from '../anim/context.ts';
import { useFxLayer } from '../anim/FxLayer.tsx';
import { useCountedNumber } from '../anim/useCountedNumber.ts';
import { DefenseIcon, RowAttackIcon, VACANCY_ART_CLASS, VacancyArt } from './icons.tsx';
import { useTableUi } from './context.ts';
import { RowDesolation, useDesolationClosing } from './RowDesolation.tsx';
import { DefendPin } from './DefendPin.tsx';
import { KeptLock } from './KeptLock.tsx';
import { TableCard } from './TableCard.tsx';
import { useLandingHold, withoutCards } from './landing-hold.ts';
import { useLead, useReportTotal } from './lead-store.ts';
import { LuckPrizeSeal } from './LuckPrizeSeal.tsx';
import { QuadSeal } from './QuadSeal.tsx';
import { SLOT_INTRO_AT } from '../../model/slot-motion.ts';

export interface RowProps {
  /** Nome acessível do grupo: "Sua fileira de ataque". */
  label: string;
  kind: 'ATK' | 'DEF';
  side: PublicPlayer;
  limit: number;
  /** Para onde o Coringa do outro fica: a fileira de Ataque investe para lá, e a de Defesa recua para o lado contrário quando apanha. */
  aim?: 'up' | 'down';
  /** A fileira é sua: o arrasto do Equipar pode soltar a carta nela. */
  droppable?: boolean;
  /** A fileira é do oponente: cada carta é alvo de arrasto (o Roubo). */
  targets?: boolean;
  /** O ouro de quem lidera aparece (o momento da luta: o turno de Ataque e a resposta a ele). Sem isso a liderança segue contada, só não aparece. */
  showLead?: boolean;
  /** O nome de quem é a fileira, do lado do oponente (o balão do pino ×2); sem ele, a fileira é sua. */
  owner?: string;
}

const CAPTION = { ATK: 'Ataque', DEF: 'Defesa' } as const;
/** A figura antes do total (decisoes.md 2026-11-01 (1)); a palavra fica à vista no selo, em cima (2026-12-11, direção A). */
const FIGURE = { ATK: RowAttackIcon, DEF: DefenseIcon } as const;

/**
 * O ouro de quem lidera (bloco C dos pontos do playtest, ponto 13): o selo do total inteiro fica dourado (pedido do autor, 2026-12-12, no lugar
 * do medalhão atrás da figura), numa camada atrás do conteúdo, sem mudar o tamanho do selo, com o brilho que passa (`data-brilho-lider`, fora do
 * movimento reduzido). Quando passa a liderar depois de a mesa montar, o ouro chega com um sopro (só `scale`).
 */
function LeadGold({ leading, reduced }: { leading: boolean | null; reduced: boolean }) {
  const medal = useRef<HTMLSpanElement>(null);
  // O sopro só vale na troca de "não lidera" para "lidera": no primeiro desenho a mesa ainda não sabe (`null`), e o ouro que já estava lá
  // quando ela soube não sopra. Ligar ou desligar o movimento reduzido não toca o sopro de novo.
  const before = useRef<boolean | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = leading;
    if (was !== false || leading !== true || reduced) return;
    // Só escala, com o ouro sempre visível: o texto já é tinta assim que a camada monta, e um ouro que começasse apagado deixaria tinta
    // sobre o vermelho ou o azul por um instante (duas trocas claro ↔ escuro no selo inteiro).
    const motion = medal.current?.animate?.([{ scale: '0.92' }, { scale: '1.06', offset: 0.6 }, { scale: '1' }], { duration: 360, easing: 'ease-out' });
    return () => motion?.cancel();
  }, [leading, reduced]);
  return leading ? <span ref={medal} aria-hidden="true" data-lider="" data-brilho-lider={reduced ? undefined : ''} className="lider-total" /> : null;
}

/**
 * O total que muda: cresce quando sobe no pouso de uma carta (decisoes.md 2026-11-02 (9), ponto 12) e encolhe quando desce. Na subida ele
 * fica em ouro, com contorno de tinta, até `holdMs` depois da última mudança; a descida fica na cor de sempre (2026-11-03 (1) e (2), ponto 18).
 */
export const TREND = { rise: '1.3', fall: '0.85', popMs: 320, holdMs: 900 } as const;

/**
 * O total que muda com a mesa tocando: sobe quando uma carta pousa (`total` e `landed`), desce quando o número mostrado cai (o golpe que
 * conta, a carta que sai). Cresce ou encolhe uma vez e fica marcado (`data-subiu`, que pinta de ouro, ou `data-desceu`, só a marca) até
 * `holdMs` depois da última mudança: a contagem do golpe desce o número a cada quadro, e o encolher não recomeça a cada um. Com movimento
 * reduzido, só a cor da subida.
 */
function useTrend(total: number, shown: number, landed: number, busy: boolean, reduced: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef({ total, shown });
  const trend = useRef<{ dir: 'subiu' | 'desceu'; timer: number; pop: Animation | undefined } | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = { total, shown };
    const el = ref.current;
    if (el === null) return;
    const dir = landed > 0 && total > before.total ? 'subiu' : busy && shown < before.shown ? 'desceu' : null;
    if (dir === null) return;
    const now = trend.current;
    if (now !== null) window.clearTimeout(now.timer);
    let pop = now?.dir === dir ? now.pop : undefined;
    if (now?.dir !== dir) {
      now?.pop?.cancel();
      if (now !== null) el.removeAttribute(`data-${now.dir}`);
      el.setAttribute(`data-${dir}`, '');
      const scale = dir === 'subiu' ? TREND.rise : TREND.fall;
      pop = reduced ? undefined : el.animate?.([{ scale: '1' }, { scale, offset: 0.35 }, { scale: '1' }], { duration: TREND.popMs, easing: 'ease-out' });
    }
    const timer = window.setTimeout(() => {
      el.removeAttribute(`data-${dir}`);
      trend.current = null;
    }, TREND.holdMs);
    trend.current = { dir, timer, pop };
  }, [total, shown, landed, busy, reduced]);
  // Ao desmontar, nada fica no ar.
  useEffect(
    () => () => {
      const now = trend.current;
      if (now === null) return;
      window.clearTimeout(now.timer);
      now.pop?.cancel();
    },
    [],
  );
  return ref;
}

/**
 * O total da Defesa dobra quando o pino do Defender assenta (spec Defender ×2 §4): ligado ao vivo, espera `DEFEND_PIN.inMs`; em qualquer
 * outro caso (a mesa que abre, o pulo, o `catchUp`, o movimento reduzido, o fim da rodada), segue a marca na hora.
 */
function useDefendLanded(pinned: boolean, live: boolean): boolean {
  const [landed, setLanded] = useState(pinned);
  // A marca que desliga apaga o pouso na mesma renderização (o ajuste pela mudança, sem efeito).
  const [was, setWas] = useState(pinned);
  if (was !== pinned) {
    setWas(pinned);
    if (!pinned) setLanded(false);
  }
  // A marca que liga sem animar (a mesa que abre, o pulo, o `catchUp`, o movimento reduzido) já pousou: o passo ao vivo seguinte não a
  // derruba à metade enquanto espera um pouso que não vai tocar.
  if (pinned && !live && !landed) setLanded(true);
  useEffect(() => {
    if (!pinned || landed || !live) return;
    const id = window.setTimeout(() => setLanded(true), DEFEND_PIN.inMs);
    return () => window.clearTimeout(id);
  }, [pinned, live, landed]);
  return pinned && (landed || !live);
}

export function Row({ label, kind, side, limit, aim, droppable = false, targets = false, showLead = true, owner }: RowProps) {
  const anim = useAnim();
  const fx = useFxLayer();
  const cards: NumCard[] = kind === 'ATK' ? side.attackRow : side.defenseRow;
  const buffs = kind === 'ATK' ? side.attackBuffs : side.defenseBuffs;
  // O total não conta a carta que ainda vai pousar (na fileira ou nos bônus dela), e sobe no pouso.
  const hold = useLandingHold([...cards, ...buffs].map((card) => card.id));
  const landed = hold.pending.size === 0 ? side : withoutCards(side, hold.pending);
  // O prêmio do Slot entra no total e no selo só na entrega da cena dele (`anim.prizeHeld`): antes, a mesa mostra a fileira sem ele.
  const prizesNow = landed.luckPrizes ?? [];
  const shownPrizes = prizesNow.filter((prize) => !anim.prizeHeld(prize.card.id));
  const counted = shownPrizes.length === prizesNow.length ? landed : { ...landed, luckPrizes: shownPrizes };
  // O Defender ×2: a Defesa dobra quando o pino assenta (`useDefendLanded`), e a regra segue no `defensePower`.
  const defendMark = anim.defending(side.id, kind === 'DEF' && side.defending === true);
  const pinned = kind === 'DEF' && defendMark.on;
  const doubled = useDefendLanded(pinned, defendMark.live);
  const total = kind === 'ATK' ? attackPower(counted) : defensePower({ ...counted, ...(doubled ? { defending: true as const } : { defending: undefined }) });
  const rowCards = kind === 'ATK' ? counted.attackRow : counted.defenseRow;
  const quads = quadValues(rowCards);
  // O prêmio do Slot só aparece enquanto a quina dele existe na fileira que a mesa mostra (`livePrizes`, do motor, a mesma que o `luckBonus` soma).
  const prizes = livePrizes(counted.luckPrizes, kind, rowCards);
  // O prêmio que se desfaz (a quina acabou): na batida do `LuckPrizeLost`, uma cópia do selo, montada do evento, esmaece na duração dela.
  // A `view` já não o tem, e o total é o dela. Com movimento reduzido, ele só some.
  const lost = anim.fx.prizeLost;
  const fading = lost !== null && !anim.reduced && lost.player === side.id && lost.row === kind ? lost : null;
  const vacancies = Math.max(0, limit - cards.length);
  // Na abertura do Slot, as numéricas da quina dele acendem em sequência (só opacidade e escala, no CSS; nada com movimento reduzido).
  const quina = anim.fx.luckQuina;
  const quinaValue = quina !== null && quina.player === side.id && quina.row === kind ? quina.value : null;
  // A ordem de cada numérica dentro da quina (0, 1, 2…), não na fileira: a primeira pulsa na hora, venha de onde vier.
  const quinaOrder = new Map(cards.filter((card) => card.value === quinaValue).map((card, order) => [card.id, order]));
  // O total mostrado espera a batida do dano e conta até o valor do motor.
  const shownTotal = useCountedNumber(total);
  // A liderança compara o total que a fileira mostra (o que espera o pouso e conta na batida do golpe; decisoes.md 2026-11-08 (2), C7).
  useReportTotal(side.id, kind, shownTotal);
  const leading = useLead(side.id, kind);
  const totalRef = useTrend(total, shownTotal, hold.landed, anim.busy, anim.reduced);
  const key = rowKey(side.id, kind);
  const lit = anim.fx.rows.has(key);
  const { desolated: desolatedRows, kept } = useTableUi();
  const desolated = anim.desolated(key, desolatedRows.has(key));
  const closing = useDesolationClosing(desolated, anim.reduced);
  // A mesa já pode estar no Equipar seguinte enquanto as batidas do último golpe da rodada tocam: o ouro fica enquanto a batida acende
  // fileiras ou mostra dano, para não sumir justo no golpe.
  const fighting = showLead || anim.fx.rows.size > 0 || anim.fx.damage !== null;
  const Figure = FIGURE[kind];
  // A numérica do Equipar posta pelo toque voa do painel até a vaga (`equip-takeoff.ts`).
  const group = useRef<HTMLDivElement>(null);
  const ids = cards.map((card) => card.id).join(' ');
  useLayoutEffect(() => {
    for (const id of ids.split(' ')) {
      const el = id ? group.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`) : null;
      if (el instanceof HTMLElement) flyFromTakeoff(id, el, anim.reduced, () => fx.burst('dust', el, dustPerCard(1)));
    }
  }, [ids, anim.reduced, fx]);
  // O ataque defendido bate e volta (impacto no combate §3, §4): a fileira de Ataque de quem atacou ricocheteia, no tempo da batida; a
  // Defesa segue aparando. Só ao vivo e sem movimento reduzido (`blow.layers`); na reconexão, investe como sempre.
  const blow = anim.blow;
  const ricochet =
    lit && kind === 'ATK' && blow !== null && blow.layers && blow.attacker === side.id && (blow.kind === 'guarded' || blow.kind === 'blocked');

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      data-fileira={key}
      data-aceso={lit ? 'true' : undefined}
      // A fileira acesa (pedido do autor, 2026-12-08: no lugar do quadro de ouro): o Ataque investe na direção do Coringa do outro, a Defesa
      // que apanha recua e apara; com movimento reduzido, as cartas só esmaecem um instante. O desenho é do CSS (`.fileira-golpe`).
      data-golpe={lit ? (anim.reduced ? 'realce' : ricochet ? 'ricocheteia' : kind === 'ATK' ? 'investe' : 'apara') : undefined}
      data-rumo={lit && aim ? (kind === 'ATK' ? aim : aim === 'up' ? 'down' : 'up') : undefined}
      data-desolada={desolated ? '' : undefined}
      data-soltar={droppable ? ROW_DROP[kind].row : undefined}
      className="fileira-golpe relative flex items-center gap-2 [--soltar-folga:-2px]"
      style={ricochet ? ({ '--ricochete-ms': `${fitPiece('ricochet', anim.beatMs).durationMs}ms` } as CSSProperties) : undefined}
    >
      <ul
        role="list"
        className="relative grid min-w-0 flex-1 list-none gap-1 p-0 pl-[10px] pc:gap-1.5 pc:pl-[14px]"
        style={{ gridTemplateColumns: `repeat(${limit}, minmax(0, var(--card-w)))` }}
      >
        {desolated || closing ? <RowDesolation closing={closing} /> : null}
        {cards.map((card, index) => {
          const pulse = quinaOrder.get(card.id);
          // O cadeado da carta que ficou (regra 8): só na fileira e no dono dele, e a partir da batida dele (`anim.kept`).
          const lock = kept?.get(card.id);
          const locked = lock !== undefined && lock.player === side.id && lock.row === kind && anim.kept(card.id, true);
          return (
            <li
              key={card.id}
              data-soltar={
                droppable && index === cards.length - 1 ? ROW_DROP[kind].last : targets ? cardDropKey(card.id) : undefined
              }
              data-quina-acesa={pulse === undefined ? undefined : ''}
              className="relative min-w-0 [--soltar-folga:-4px]"
              style={
                pulse === undefined
                  ? ({ '--ordem': index } as CSSProperties)
                  : ({ '--ordem': index, '--quina-atraso': `${pulse * SLOT_INTRO_AT.pulseStepMs}ms`, '--quina-ms': `${SLOT_INTRO_AT.pulseMs}ms` } as CSSProperties)
              }
            >
              <TableCard card={card} size="field" front={index === 0} quad={quads.includes(card.value)} />
              {locked ? <KeptLock lock={lock} /> : null}
            </li>
          );
        })}
        {Array.from({ length: vacancies }, (_, index) => (
          <li
            key={`vaga-${index}`}
            aria-hidden="true"
            data-vaga
            className={`aspect-[0.72] min-w-0 rounded-[4px] border-[1.5px] border-dashed pc:border-2 ${kind === 'ATK' ? 'vaga--atk' : 'vaga--def'}`}
          >
            {/* A figura do que vai ali (pedido do autor, 2026-12-10): a espada no Ataque, o escudo na Defesa. */}
            <VacancyArt kind={kind} className={VACANCY_ART_CLASS} />
          </li>
        ))}
      </ul>
      {/* Tudo alinhado à esquerda: a figura e a quadra partem da mesma vertical em todas as fileiras (a figura tem tamanho fixo), em vez de andar com os dígitos do total. */}
      <div className="flex w-[66px] shrink-0 flex-col items-start text-left pc:w-28">
        {/* O selo do total (pedido do autor, 2026-12-11, direção A): vermelho no Ataque, azul na Defesa, com a palavra à vista em cima e a
            figura e o número embaixo. A palavra substitui o `sr-only` de antes, para o total não ser anunciado duas vezes. */}
        <span data-selo-total={kind} className={`selo-total ${kind === 'ATK' ? 'selo-total--atk' : 'selo-total--def'}`}>
          <LeadGold leading={fighting ? leading : false} reduced={anim.reduced} />
          <span data-selo-palavra className="selo-total-palavra">
            {CAPTION[kind]}
            {pinned ? <span className="sr-only">, dobrada: escolheu Defender</span> : null}
          </span>
          <span className="flex items-center gap-1 pc:gap-2">
            <Figure className="size-5 pc:size-8" />
            <span
              ref={totalRef}
              data-total
              className="total-fileira font-texto text-[19px] font-extrabold leading-[1.1] tabular-nums pc:text-3xl"
            >
              {shownTotal}
            </span>
          </span>
          {kind === 'DEF' ? <DefendPin on={pinned} animate={defendMark.live} tipId={`defender-${side.id}`} owner={owner} /> : null}
        </span>
        {prizes.map((prize) => (
          <LuckPrizeSeal key={prize.card.id} card={prize.card} value={prize.value} row={kind} />
        ))}
        {fading ? <LuckPrizeSeal key={`desfaz-${fading.card.id}`} card={fading.card} value={fading.value} row={kind} fadeMs={anim.beatMs} /> : null}
        {quads.length > 0 ? (
          <span className="flex flex-wrap gap-x-2">
            {quads.map((value) => (
              <QuadSeal
                key={value}
                id={`${key}:quadra:${value}`}
                value={value}
                count={rowCards.filter((card) => card.value === value).length}
                row={kind}
              />
            ))}
          </span>
        ) : null}
      </div>
    </div>
  );
}
