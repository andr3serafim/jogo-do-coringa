// A barra de ação (spec §3.4): embaixo da mão, na tinta. Mostra, nesta ordem, o que fazer agora (a carta tocada →
// as jogadas dela → os alvos), as prévias (a ameaça do oponente e, apontando um alvo, o efeito de quebrá-lo), os botões
// próprios (Reflect, Anular, Proteger, Ressuscitar) e, por último e longe da mão, o botão principal: Atacar com a
// prévia, ou Encerrar turno com o Ataque vazio. É só vista: a escolha e o envio ficam na `PlayTable`.
//
// Alvo de toque ≥ 44 px (spec §3.2): as cartas da mesa são menores, então os alvos válidos também são listados aqui como
// botões grandes. Jogadas e alvos são o quadrado só com a arte (`TileButton`, decisoes.md 2026-11-30 (5) a (7)): o nome fica no leitor de
// tela e na dica do mouse.
//
// Na janela de reação (spec §3.7) a barra ganha o gatilho com a prévia no alto e o botão Passar no lugar do principal. Depois
// de um passe (manual ou automático) o servidor recusa qualquer outra jogada da janela, então as respostas saem da barra.
// `disabled` desliga todos os controles (jogada em voo, reconexão, prazo esgotado); `pending` só diz "Enviando…".
//
// A prévia do alvo apontado ("Quebrando o K antes") flutua acima da barra, fora do fluxo: apontar não muda a altura de nada. Uma
// linha a mais nas prévias empurrava, no PC, o botão para fora do ponteiro; a linha sumia, o botão voltava, e a barra tremia sem fim.
import { isSilenced, noPlayReason, type GameEvent, type PlayerView, type SpecialCard } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { useId, useMemo, type ReactElement, type ReactNode, type RefObject } from 'react';
import {
  ATTACK_LABEL,
  attackPreviewText,
  brokenEffectText,
  SUPER_STEAL_DETAIL,
  brokenLabel,
  CANCEL_LABEL,
  CANCEL_REFLECT_LABEL,
  devastateLabel,
  chooseCardText,
  chooseTargetText,
  EMPTY_ATTACK_TEXT,
  END_TURN_LABEL,
  isRowZone,
  leavesText,
  noPlaysText,
  PASSED_TEXT,
  reactingText,
  REFLECT_LABEL,
  RESURRECT_LABEL,
  SENDING_TEXT,
  targetButtonText,
  targetEffectText,
  targetRole,
  waitingText,
} from '../../model/copy.ts';
import { blockedText, RESURRECT_BOTH_PROTECTED_TEXT, superStealBlockedText } from '../../model/blocked-copy.ts';
import { EXTRA_DRAW_DETAIL, EXTRA_DRAW_LABEL } from '../../model/resurrection-copy.ts';
import { previewsOf, previewsWithout, type Previews } from '../../model/preview.ts';
import { blockedRole, fusionWildCountOf, kingCountOf, type CardPlay, type Target, type TablePlays } from '../../model/plays.ts';
import type { Notice } from '../../model/session.ts';
import { skillHelp } from '../../model/skill-help.ts';
import { useAnim } from '../anim/context.ts';
import { useLitButton, useTableUi } from './context.ts';
import { COMBO_ICON, lightOf, MAIN_ICON, TileButton } from './controls.tsx';
import { AttackIcon, CancelIcon, CancelReflectIcon, DevastateIcon, EmptyHandIcon, EndTurnIcon, ExtraDrawIcon, ReflectIcon } from './icons.tsx';
import { resurrectDetailText, type TableNames } from './labels.ts';
import { PlayArt } from './PlayArt.tsx';
import { PassButton, ReactionNotice } from './ReactionPanel.tsx';
import { ResurrectIcon } from './ResurrectIcon.tsx';
import { TargetArt } from './TargetArt.tsx';

export interface ActionBarProps {
  view: PlayerView;
  names: TableNames;
  plays: TablePlays;
  /** É a sua vez de jogar ou de reagir: sem isso a barra só informa. */
  acting: boolean;
  /** Uma jogada em voo: a barra diz "Enviando…". */
  pending: boolean;
  /** Controles desligados: jogada em voo, reconexão ou prazo esgotado. */
  disabled: boolean;
  /** Um PASS já saiu nesta janela de reação (o seu ou o automático): o servidor recusa o resto, então só resta esperar. */
  passed: boolean;
  /** Os eventos do `state` atual (o gatilho do K precisa de quantos K entraram). */
  events: readonly GameEvent[];
  /** A carta da mão tocada. */
  card: SpecialCard | null;
  /** A jogada escolhida para essa carta (a que pede alvo). */
  play: CardPlay | null;
  /** O alvo que o mouse ou o foco apontam. */
  pointedId: string | null;
  /** Só os avisos de jogada (`rate`, `rule`) aparecem aqui. */
  notice: Notice | null;
  /** Ids de carta com a marca "novo". */
  marked: ReadonlySet<string>;
  onSeen: (id: string) => void;
  onPoint: (id: string | null) => void;
  onPlay: (play: CardPlay) => void;
  onTarget: (targetId: string) => void;
  onSend: (action: PlayerAction) => void;
  onResurrect: () => void;
  onCancel: () => void;
  /** A própria barra, para a mesa levar o foco a ela quando chega a sua vez. */
  barRef: RefObject<HTMLElement | null>;
}

/** As cartas de campo e de mão do jogador, por id: o Reflect e a Proteção nomeiam as que saem. */
function ownCardsById(view: PlayerView): Map<string, SpecialCard> {
  const { hand, attackBuffs, defenseBuffs, guard } = view.self;
  return new Map([...hand, ...attackBuffs, ...defenseBuffs, ...guard].map((c) => [c.id, c]));
}

/** As cartas dos ids, na ordem; `null` se alguma não estiver no campo nem na mão (a combinação não pode ser descrita). */
export function pickCards(own: Map<string, SpecialCard>, ids: string[]): SpecialCard[] | null {
  const cards: SpecialCard[] = [];
  for (const id of ids) {
    const found = own.get(id);
    if (!found) return null;
    cards.push(found);
  }
  return cards;
}

export function ActionBar(props: ActionBarProps) {
  const { view, names, plays, acting, pending, disabled, card, play, pointedId, notice, barRef } = props;
  const opponent = names.opponent;
  const previews = useMemo(() => previewsOf(view), [view]);
  const cardPlays = card ? (plays.byCard.get(card.id) ?? []) : [];
  const cardBlocked = card ? (plays.blockedByCard.get(card.id) ?? []) : [];
  const targets = play?.targets ?? null;
  // O Roubo escolhe o alvo só na mesa (decisoes.md 2026-12-01 (11)): a lista da barra é só a das especiais (a Armadilha, o Sacrifício).
  const listed = targets?.some((t) => isRowZone(t.zone)) === false ? targets : null;
  // A prévia "quebrando antes" é das especiais; a do Roubo vai no nome e na dica da carta da mesa. O Roubo S+ não tem prévia (D8).
  const preview = play?.key !== 'SUPER_STEAL';
  const pointed = preview ? (targets?.find((t) => t.id === pointedId && !isRowZone(t.zone)) ?? null) : null;
  const reacting = view.phase.kind === 'REACTION';
  // Depois do passe, manual ou automático, só resta esperar a janela fechar (a `PlayTable` já conta os dois).
  const { passed } = props;
  const open = acting && !passed;
  const canPass = reacting && open && plays.pass;
  // Fora da sua vez de jogar (o turno dele, as janelas de reação), a carta escolhida mostra só as barradas do momento: nada a mandar.
  const showPlays = !passed && card !== null && play === null && (open ? cardPlays.length + cardBlocked.length : cardBlocked.length) > 0;
  const showTargets = open && listed !== null;
  const visibleStatus = visibleActionStatus(pending, notice);
  const showEmptyNumerics = view.self.pending.length === 0 && visibleStatus === null && !showPlays && !showTargets;
  const tipId = useId();
  // O Ataque Absoluto armado (do motor): a borda de ouro, a etiqueta e, fora do movimento reduzido, a faísca que corre a borda.
  const attacking = plays.finish?.type === 'DECLARE_ATTACK';
  const armed = attacking && previews.mine.absolute;
  const { reduced } = useAnim();
  const lit = useLitButton();

  return (
    <section
      ref={barRef}
      data-painel
      tabIndex={-1}
      aria-label="Ações"
      className="relative flex flex-col gap-2.5 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center pc:gap-0"
    >
      {open && targets && pointed && !isRowZone(pointed.zone) ? (
        <div
          role="tooltip"
          id={tipId}
          className="pointer-events-none absolute inset-x-0 bottom-full z-40 mb-2 border-2 border-ouro bg-tinta px-2.5 py-1.5 text-[13px] leading-tight shadow-[3px_3px_0_var(--color-tinta)] pc:text-sm"
        >
          <PreviewLine label={brokenLabel(targetRole(pointed.zone))}>
            {brokenEffectText(previews, previewsWithout(view, pointed.id), opponent, 'long')}
          </PreviewLine>
        </div>
      ) : null}
      {/* O que informa e as escolhas da carta: no PC, centrado na coluna do meio da faixa de baixo (35 | 35 | 30, decisoes.md 2026-11-27 (2));
          os botões, na última. Vazio, o bloco some (no celular, o vão da coluna não sobra). */}
      <div data-barra-info className="flex min-w-0 flex-col gap-2.5 empty:hidden pc:items-center pc:col-start-1 pc:row-start-1 pc:gap-1.5 pc:px-3 pc:text-center">
      {reacting && open ? <ReactionNotice view={view} names={names} threat={previews.threat} events={props.events} /> : null}

      <Status {...{ view, names, acting, card, play, cardPlays, passed, visibleStatus }} />

      {showPlays ? (
        // Cada jogada é o quadrado de tinta só com a figura (decisoes.md 2026-11-30 (5) a (7)); o nome no leitor de tela, e o que ela
        // faz no balão (segurar no celular, mouse no PC).
        // As barradas por regra vêm depois das que valem, apagadas, e dizem o motivo.
        <ul role="list" aria-label="Jogadas" data-step="plays" className="flex list-none flex-wrap justify-center gap-2 p-1.5">
          {cardPlays.map((option) => (
            <li key={option.key} className="flex-none">
              <TileButton
                tone="especial"
                light={lightOf(option.key)}
                help={skillHelp(option.key, option.reactivates === true)}
                label={option.label}
                detail={option.key === 'SUPER_STEAL' ? SUPER_STEAL_DETAIL : undefined}
                icon={<PlayArt play={option} kingCount={kingCountOf(option, cardPlays)} fusionWildCount={fusionWildCountOf(option, cardPlays)} />}
                disabled={disabled}
                data-acesa={lit(option.key)}
                onClick={() => props.onPlay(option)}
              />
            </li>
          ))}
          {cardBlocked.map((option) => (
            <li key={option.key} className="flex-none">
              <TileButton
                tone="especial"
                help={skillHelp(option.key, option.reactivates === true)}
                label={option.label}
                icon={<PlayArt play={option} kingCount={null} />}
                disabled={disabled}
                blocked={(option.key === 'SUPER_STEAL' ? superStealBlockedText : blockedText)(
                  option.reason,
                  blockedRole(option),
                  opponent,
                  view.config.buffLimit,
                )}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {showTargets ? (
        <TargetList
          view={view}
          names={names}
          targets={listed}
          before={preview ? previews : null}
          disabled={disabled}
          marked={props.marked}
          described={pointed ? { id: pointed.id, by: tipId } : null}
          onSeen={props.onSeen}
          onPoint={props.onPoint}
          onTarget={props.onTarget}
        />
      ) : null}

      {/* Sem a ameaça do oponente: quem joga observa a mesa e pensa a estratégia (decisoes.md 2026-11-02 (9), ponto 4). */}

      </div>

      {showEmptyNumerics ? (
        <div
          role="img"
          aria-label="Sem cartas numéricas para equipar"
          className="pointer-events-none hidden text-papel/50 pc:col-start-1 pc:row-start-1 pc:block pc:justify-self-center"
        >
          <EmptyHandIcon className="size-16" />
        </div>
      ) : null}

      {open ? (
        // No PC o grupo fica centrado na coluna dos botões (decisoes.md 2026-11-27 (2)), e o principal é o último: o Cancelar entra à esquerda
        // dele; as jogadas especiais, acima, quando não cabem na linha (decisoes.md 2026-11-26 (8)). No celular as especiais ficam acima do Atacar.
        <div
          data-botoes-principais
          className="botoes-linha empty:hidden pc:col-start-2 pc:min-w-0 pc:justify-self-center"
        >
          {/* Com uma carta escolhida a conversa é sobre ela: as jogadas próprias (que não usam a escolha) voltam com o Cancelar. */}
          {card === null ? <OwnPlays {...props} /> : null}
          {plays.finish || canPass || card ? (
            <div className="botoes-cresce">
              {canPass ? <PassButton disabled={disabled} onPass={() => props.onSend({ type: 'PASS' })} /> : null}
              {plays.finish && attacking ? (
                // O Atacar é o único vermelho, só com a espada. A borda de ouro e a faísca do Absoluto são do botão e da irmã dele, só desenho: o
                // "Ataque Absoluto" segue na prévia, que é parte do nome (WCAG 2.5.3, rótulo no nome).
                <div className="relative flex">
                  <TileButton
                    tone="ataque"
                    wide
                    label={ATTACK_LABEL}
                    detail={attackPreviewText(previews.mine, opponent, previews.lives)}
                    icon={<AttackIcon className={MAIN_ICON} />}
                    data-absoluto={armed ? '' : undefined}
                    data-acesa={lit('DECLARE_ATTACK')}
                    disabled={disabled}
                    onClick={() => props.onSend(plays.finish!)}
                  />
                  {armed && !reduced && !disabled ? <span aria-hidden="true" data-faisca className="carimbo-faisca" /> : null}
                </div>
              ) : plays.finish ? (
                <TileButton
                  tone="papel"
                  wide
                  label={END_TURN_LABEL}
                  detail={EMPTY_ATTACK_TEXT}
                  icon={<EndTurnIcon className={MAIN_ICON} />}
                  disabled={disabled}
                  onClick={() => props.onSend(plays.finish!)}
                />
              ) : null}
              {card ? (
                <TileButton
                  tone="papel"
                  label={CANCEL_LABEL}
                  data-cancelar=""
                  icon={<CancelIcon className={MAIN_ICON} />}
                  onClick={props.onCancel}
                  className="pc:order-first"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------

function PreviewLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="mr-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ouro pc:text-[11px]">{label}</span>
      <span data-numero className="font-texto tabular-nums">
        {children}
      </span>
    </>
  );
}

interface StatusProps {
  view: PlayerView;
  names: TableNames;
  acting: boolean;
  card: SpecialCard | null;
  play: CardPlay | null;
  cardPlays: CardPlay[];
  visibleStatus: ReactElement | null;
  /** Um passe saiu nesta janela. */
  passed: boolean;
}

/** O conteúdo de estado que ocupa a coluna central. */
function visibleActionStatus(pending: boolean, notice: Notice | null) {
  if (notice?.kind === 'autoPass') {
    return (
      <p role="status" className="text-sm font-bold leading-snug">
        {notice.text}
      </p>
    );
  }
  if (pending) {
    return (
      <p role="status" className="text-sm font-bold leading-snug">
        {SENDING_TEXT}
      </p>
    );
  }
  if (notice && (notice.kind === 'rate' || notice.kind === 'rule')) {
    return (
      <p role="status" className="text-sm font-bold leading-snug text-ouro">
        {notice.text}
      </p>
    );
  }
  return null;
}

/** O mesmo nó anuncia a transição do envio para a confirmação do passe. */
function Status({ view, names, acting, card, play, cardPlays, passed, visibleStatus }: StatusProps) {
  if (visibleStatus !== null) return visibleStatus;

  if (passed) {
    return (
      <p role="status" className="sr-only">
        {PASSED_TEXT}
      </p>
    );
  }
  let text: string | null = null;
  if (!acting) {
    if (view.phase.kind === 'ATTACK_MAIN') text = waitingText(names.opponent);
    else if (view.phase.kind === 'REACTION' && view.phase.responder !== view.me) text = reactingText(names.opponent);
  } else if (card === null) {
    // Sem "Toque numa carta da mão…" (decisoes.md 2026-11-26 (7), ponto 3): a carta que joga já se mostra (o fio de ouro, a respiração).
    return null;
  } else if (play?.targets) {
    text = chooseTargetText(play.label, card, names.opponent);
  } else {
    text =
      cardPlays.length > 0
        ? chooseCardText(card)
        : noPlaysText(card, noPlayReason(view, card), names.opponent, view.config.buffLimit);
  }
  return text === null ? null : <p className="sr-only">{text}</p>;
}

interface TargetListProps {
  view: PlayerView;
  names: TableNames;
  targets: Target[];
  /** A conta de hoje, para a prévia de cada alvo; `null`: a lista só nomeia a carta (o Roubo S+, D8). */
  before: Previews | null;
  disabled: boolean;
  marked: ReadonlySet<string>;
  /** O alvo apontado e a dica flutuante que o descreve (`aria-describedby`). */
  described: { id: string; by: string } | null;
  onSeen: (id: string) => void;
  onPoint: (id: string | null) => void;
  onTarget: (targetId: string) => void;
}

/**
 * Os alvos válidos que quebram uma especial do oponente (a Armadilha, o Sacrifício) como botões grandes, cada um com o efeito (do motor: a
 * `view` sem a carta, em texto). Os do Roubo não passam por aqui: escolhem-se na mesa (decisoes.md 2026-12-01 (11)).
 */
function TargetList({ view, names, targets, before, disabled, marked, described, onSeen, onPoint, onTarget }: TargetListProps) {
  const opponent = names.opponent;
  const { lit } = useTableUi();
  const cards = useMemo(() => {
    const { attackBuffs, defenseBuffs, guard } = view.opponent;
    return new Map<string, SpecialCard>([...attackBuffs, ...defenseBuffs, ...guard].map((c) => [c.id, c]));
  }, [view]);
  const effects = useMemo(
    () =>
      new Map(
        targets.flatMap((t) => {
          if (isRowZone(t.zone) || before === null) return [];
          const broken = brokenEffectText(before, previewsWithout(view, t.id), opponent, 'short');
          return [[t.id, targetEffectText(targetRole(t.zone), broken)] as const];
        }),
      ),
    [view, targets, before, opponent],
  );

  // Todo alvo é o quadrado de papel só com a arte (decisoes.md 2026-11-30 (6)): a mira com a figura da zona.
  return (
    <ul
      role="list"
      aria-label="Alvos"
      data-step="targets"
      className="flex max-h-[34dvh] list-none flex-row flex-wrap justify-center gap-2 overflow-y-auto p-1.5 pc:max-h-[10rem]"
    >
      {targets.map((target) => {
        const targetCard = cards.get(target.id);
        if (!targetCard || isRowZone(target.zone)) return null;
        const zone = target.zone;
        const seen = marked.has(target.id) ? () => onSeen(target.id) : undefined;
        const point = () => {
          onPoint(target.id);
          seen?.();
        };
        const pointer = {
          disabled,
          'data-acesa': lit?.cards.includes(target.id) ? '' : undefined,
          'aria-describedby': described?.id === target.id ? described.by : undefined,
          onClick: () => onTarget(target.id),
          onPointerEnter: point,
          onPointerDown: seen,
          onFocus: point,
          onPointerLeave: () => onPoint(null),
          onBlur: () => onPoint(null),
        };
        const label = targetButtonText(targetCard, target.zone, opponent);
        const detail = effects.get(target.id) ?? '';
        return (
          <li key={target.id} className="flex-none">
            <TileButton tone="papel" label={label} detail={detail} icon={<TargetArt zone={zone} />} {...pointer} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Reflect, Anular o Reflect, Devastação, Compra extra e Ressuscitar: as jogadas de várias cartas, quando são possíveis. Cada uma é o retângulo de tinta do
 * Atacar, com o desenho dela, o título em ouro e o detalhe na tira (decisoes.md 2026-11-26 (8), item 4). Quadrados na mesma linha, à
 * esquerda do Atacar, que cresce e ocupa o resto (2026-12-08); sem espaço, quebram em linhas acima dele. Uma linha só delas tirava ~76 px
 * dos campos num celular baixo.
 */
function OwnPlays({ view, names, plays, disabled, onSend, onResurrect }: ActionBarProps) {
  const anim = useAnim();
  const lit = useLitButton();
  const own = ownCardsById(view);
  const items: ReactNode[] = [];
  // As barradas por regra vão depois das que valem.
  const refused: ReactNode[] = [];
  const add = (key: string, title: string, detail: string, onClick: () => void, icon: ReactNode, blocked?: string, acesa?: '') =>
    (blocked === undefined ? items : refused).push(
      <TileButton
        key={key}
        tone="especial"
        light={lightOf(key)}
        help={skillHelp(key)}
        label={title}
        detail={detail}
        icon={icon}
        disabled={disabled}
        blocked={blocked}
        onClick={onClick}
        data-especial={key}
        data-acesa={acesa}
      />,
    );

  const { reflect, cancelReflect } = plays;
  // Uma carta que não está na mão nem no campo não pode ser descrita: sem a lista de quem sai, o botão não aparece.
  if (reflect?.type === 'REFLECT') {
    const cards = pickCards(own, [reflect.kId, reflect.jId, reflect.qId]);
    if (cards) add('reflect', REFLECT_LABEL, leavesText(cards, 'hand'), () => onSend(reflect), <ReflectIcon className={COMBO_ICON} />, undefined, lit('REFLECT'));
  }
  // Em silêncio, os combos ficam à vista, barrados: quem os tem na mão sabe o que espera por ele.
  const silence = blockedText('SILENCED', null, names.opponent, view.config.buffLimit);
  if (plays.reflectBlocked?.type === 'REFLECT') add('reflect', REFLECT_LABEL, '', () => undefined, <ReflectIcon className={COMBO_ICON} />, silence);
  if (plays.cancelBlocked?.type === 'CANCEL_REFLECT') add('cancel', CANCEL_REFLECT_LABEL, '', () => undefined, <CancelReflectIcon className={COMBO_ICON} />, silence);
  if (cancelReflect?.type === 'CANCEL_REFLECT') {
    const cards = pickCards(own, [cancelReflect.kId, cancelReflect.jId, cancelReflect.qId]);
    if (cards) add('cancel', CANCEL_REFLECT_LABEL, leavesText(cards, 'hand'), () => onSend(cancelReflect), <CancelReflectIcon className={COMBO_ICON} />);
  }
  const shield = blockedText('TARGET_PROTECTED', null, names.opponent, view.config.buffLimit);
  for (const devastate of [...plays.devastate, ...plays.devastateBlocked]) {
    if (devastate.type !== 'DEVASTATE') continue;
    const cards = pickCards(own, [devastate.kId, devastate.aId, devastate.xId]);
    if (cards) {
      // Sem o texto, quem separa as duas Devastações é a fileira no canto da figura (a espada ou o escudo).
      const icon = <DevastateIcon row={devastate.row} className={COMBO_ICON} />;
      const blocked = plays.devastateBlocked.includes(devastate) ? (isSilenced(view.self) ? silence : shield) : undefined;
      add(`devastate-${devastate.row}`, devastateLabel(devastate.row), leavesText(cards, 'hand'), () => onSend(devastate), icon, blocked, lit(`DEVASTATE:${devastate.row}`));
    }
  }
  // A da trinca que acabou de se formar só aparece quando os fios de luz chegam ao monte.
  if (plays.extraDraw && (view.self.extraDraws ?? []).length > anim.extraDrawsHeld(view.me)) {
    add('extra-draw', EXTRA_DRAW_LABEL, EXTRA_DRAW_DETAIL, () => onSend({ type: 'EXTRA_DRAW' }), <ExtraDrawIcon className={MAIN_ICON} />);
  }
  // Com as duas fileiras protegidas pela quadra (ponto 16) não há jogada, mas o botão fica, barrado, e diz por quê.
  if (plays.resurrect.length > 0 || plays.resurrectionPlus.size > 0 || plays.resurrectBlocked.length === 2) {
    // A arte da Ressurreição (U2): a carta que sobe da lápide; a linha de baixo diz de onde ela vem e o que há para trazer.
    const numerics = view.graveyard.filter((card) => card.kind === 'NUM').length;
    const blocked = plays.resurrect.length === 0 && plays.resurrectionPlus.size === 0 ? RESURRECT_BOTH_PROTECTED_TEXT : undefined;
    const detail = plays.resurrectionPlus.size > 0 ? 'Recolha uma numérica e uma especial' : resurrectDetailText(view.self.resurrectionCount, numerics);
    add('resurrect', RESURRECT_LABEL, detail, onResurrect, <ResurrectIcon className={MAIN_ICON} />, blocked);
  }
  if (items.length + refused.length === 0) return null;
  return (
    <div role="group" aria-label="Outras jogadas" className="flex flex-row flex-wrap justify-center gap-2 pc:max-w-full">
      {items}
      {refused}
    </div>
  );
}
