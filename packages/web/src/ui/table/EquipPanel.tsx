// O painel do Equipar (spec §3.5), no lugar da barra de ação. Desde a E2 do sub-projeto 5 (Equipar livre), todas as numéricas
// recebidas aparecem juntas ("Faltam 3 cartas"), e o jogador as põe em qualquer ordem: toca numa carta (a escolhida sobe, como na
// mão; sem toque, é a primeira que falta, na ordem de compra) e depois no destino. Os destinos são os que a lista legal permite
// (`nextDestinations`, o mesmo filtro do terminal), nos rótulos do terminal e, na troca, com a carta que sai ("sai 9♠"); eles só
// dependem de quantas cartas cada fileira tem, então valem para qualquer carta. A escolha vai para a fileira como rascunho
// (quem desenha é a `Table`, com `draftBoard`), e o painel diz a quadra que o rascunho forma. Desfazer volta um passo,
// Recomeçar volta ao início, e Confirmar só aparece com todas as cartas posicionadas.
//
// Sem texto à vista (decisoes.md 2026-11-25 (3) a (6); spec 2026-11-25-equipar-abertura-niveis §3): os botões são figuras (o nome no
// `aria-label`), o que era texto é arte (`EquipArt.tsx`) e o texto segue para o leitor de tela (`sr-only`). Os destinos de fileira tiveram a
// palavra ("Equipar ataque", "Equipar defesa") sob o desenho (decisoes.md 2026-11-27 (2)) e a perderam de novo (2026-11-28 (5)): seguem a
// espada de prata e o escudo azul, do mesmo tamanho de todos os botões de jogada (o Confirmar, o Atacar, as especiais). No
// celular, sempre duas linhas (as cartas em cima, os botões embaixo). No PC, as duas últimas das três colunas da faixa de baixo (35 | 35 | 30):
// as cartas centradas na do meio, os botões (Desfazer, os destinos, Recomeçar, colados) centrados na dos botões, parados quando as cartas saem.
//
// Nenhuma regra mora aqui: o rascunho e a regra de estouro são da sessão (`equipChoose`, `equipConfirm`) e do modelo
// (`equip.ts`). O painel é só vista: as jogadas chegam por props.
//
// Arrastar (fatia 5): qualquer numérica que falta também se arrasta até a zona do destino (`data-soltar` na fileira, na última carta
// dela ou no cemitério, as chaves de `equipDropZones`). A soltura escolhe aquela carta e aquele destino pelo mesmo `onChoose` dos
// botões, que seguem como sempre.
import { markTakeoff } from './equip-takeoff.ts';
import { equipIsAutomatic, type Destination, type EquipSpecial, type NumCard, type PlayerView } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { DESTINATION_TEXT } from '@coringa/sim/text';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  asRoleText,
  CANCEL_LABEL,
  CONFIRM_LABEL,
  EQUIP_ATTACK_LABEL,
  EQUIP_DEFENSE_LABEL,
  equipConfirmedText,
  equipLeftText,
  EQUIP_READY_TEXT,
  equipWaitingText,
  leavingText,
  placedText,
  PLAY_TEXT,
  RESET_LABEL,
  UNDO_LABEL,
  WILD_ROLE_TEXT,
} from '../../model/copy.ts';
import { NOTHING_TO_RESET_TEXT, NOTHING_TO_UNDO_TEXT, OPENING_LIMIT_TEXT } from '../../model/blocked-copy.ts';
import { equipDropZones, type DropKey } from '../../model/drag.ts';
import { draftBoard, nextDestinations, remainingCards, type EquipPick, type WildRole } from '../../model/equip.ts';
import type { Notice, SessionSnapshot } from '../../model/session.ts';
import { useAnim } from '../anim/context.ts';
import { useDealIn } from '../anim/useDealIn.ts';
import { Card } from '../cards/Card.tsx';
import { MAIN_ICON, ResetIcon, TileButton, UndoIcon } from './controls.tsx';
import { useLitButton, useTableUi } from './context.ts';
import { DragGhost } from './DragGhost.tsx';
import { ConfirmedArt, MiniCard, NoCardsArt, QuadBadge, RejectedNotice, SendingDots } from './EquipArt.tsx';
import { SELECTED_FRONT } from './Hand.tsx';
import { CancelIcon, CardLetterIcon, ConfirmIcon, DefenseIcon, DiscardIcon, SwapIcon, UprightSwordIcon } from './icons.tsx';
import type { TableNames } from './labels.ts';
import { useCardDrag } from './useCardDrag.ts';

export interface EquipPanelProps {
  view: PlayerView;
  names: TableNames;
  legal: PlayerAction[];
  /** As escolhas feitas (carta e destino), na ordem em que entram (`snapshot.equipDraft`). */
  draft: EquipPick[];
  /** As especiais do começo já postas no rascunho (regras 19): contam para o Desfazer e o Recomeçar. */
  specials: readonly EquipSpecial[];
  confirmed: SessionSnapshot['equipConfirmed'];
  /** Uma jogada em voo: o painel diz "Enviando…". */
  pending: boolean;
  /** O aviso de uma jogada recusada (devagar, regra do motor). */
  notice: Notice | null;
  /** Controles desligados: jogada em voo, reconexão ou prazo esgotado. */
  disabled: boolean;
  /** O Selvagem tocado na mão (regras 26): enquanto ele espera o papel, o J e a Q ficam no lugar dos destinos, e o Cancelar, no do Desfazer. */
  wild: WildChoice | null;
  /** O jogador voltou às numéricas (tocou ou pôs uma): a escolha do Selvagem fecha. */
  onPick: () => void;
  /** Põe a carta no destino (sem carta, a primeira que falta). */
  onChoose: (destination: Destination, cardId?: string) => void;
  onUndo: () => void;
  onReset: () => void;
  onConfirm: () => void;
  /** O próprio painel, para a mesa levar o foco a ele quando a rodada abre. */
  panelRef: RefObject<HTMLElement | null>;
}

export interface WildChoice {
  /** `fits`: a vaga do papel nesta rodada está livre. */
  roles: ReadonlyArray<{ as: WildRole; fits: boolean }>;
  onChoose: (as: WildRole) => void;
  onCancel: () => void;
}

/** A figura do destino (decisoes.md 2026-11-01 (1) e 2026-11-23 (1)): a fileira; na troca, a fileira com o disco da troca; o descarte, a lápide. */
function DestinationIcon({ destination, compact }: { destination: Destination; compact: boolean }) {
  // Com a carta que sai embaixo (a troca), a figura encolhe para as duas caberem no quadrado (decisoes.md 2026-11-28 (5)).
  const figure = compact ? 'size-8 pc:size-9' : MAIN_ICON;
  if (destination === 'DISCARD') return <DiscardIcon className={figure} />;
  // Nos destinos de fileira, o desenho leva a cor marcada: a espada de prata, o escudo azul (decisoes.md 2026-11-27 (2); a prata, 2026-11-28).
  // O Ataque é a espada única em pé (pedido do autor, 2026-12-10); o par cruzado ficou para o Atacar.
  if (destination === 'ATK') return <UprightSwordIcon className={figure} marked />;
  if (destination === 'DEF') return <DefenseIcon className={figure} marked />;
  const row = destination === 'REPLACE_LAST_ATK' ? <UprightSwordIcon className={figure} /> : <DefenseIcon className={figure} />;
  return (
    <span className="relative">
      {row}
      <SwapIcon className="absolute -bottom-1 -right-2 size-3.5 pc:size-4" />
    </span>
  );
}

/** A carta que sai na troca: a última da fileira do rascunho até aqui. */
function leavingCard(view: PlayerView, chosen: EquipPick[], destination: Destination): NumCard | undefined {
  if (destination !== 'REPLACE_LAST_ATK' && destination !== 'REPLACE_LAST_DEF') return undefined;
  const board = draftBoard(view, chosen);
  return (destination === 'REPLACE_LAST_ATK' ? board.attackRow : board.defenseRow).at(-1);
}

/** O nome dos destinos de fileira (decisoes.md 2026-11-27 (2)): só para o leitor de tela, a palavra saiu da vista (2026-11-28 (5)). */
const DESTINATION_WORD: Partial<Record<Destination, string>> = { ATK: EQUIP_ATTACK_LABEL, DEF: EQUIP_DEFENSE_LABEL };

/**
 * Um destino do Equipar (decisoes.md 2026-11-23 (1) e 2026-11-25 (4)): um carimbo de papel com a figura (na troca, a carta que sai, pequena, no
 * canto), do tamanho de todos os botões de jogada. Sem texto à vista; o nome fica no `aria-label` e o do terminal (com a carta que sai), na
 * dica do mouse.
 */
function DestinationStamp({
  view,
  draft,
  destination,
  first,
  alone,
  disabled,
  onClick,
}: {
  view: PlayerView;
  draft: EquipPick[];
  destination: Destination;
  first: boolean;
  /** É o único destino: ele preenche o vão inteiro entre o Desfazer e o Recomeçar, como o Confirmar (decisoes.md 2026-11-28 (9)). */
  alone: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const label = destinationLabel(view, draft, destination);
  const leaving = leavingCard(view, draft, destination);
  const word = DESTINATION_WORD[destination];
  const lit = useLitButton();
  return (
    <button
      type="button"
      data-foco={first ? '' : undefined}
      data-destino={destination}
      data-acesa={lit(destination)}
      aria-label={word ?? label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`carimbo carimbo-papel carimbo-destino ${alone ? 'carimbo-botao-largo' : ''} disabled:cursor-wait disabled:opacity-60`}
    >
      <DestinationIcon destination={destination} compact={leaving !== undefined} />
      {leaving ? <MiniCard card={leaving} /> : null}
    </button>
  );
}

/** O rótulo do terminal para o destino e, na troca, a carta que sai: a última da fileira do rascunho até aqui. */
function destinationLabel(view: PlayerView, chosen: EquipPick[], destination: Destination): string {
  const leaving = leavingCard(view, chosen, destination);
  return `${DESTINATION_TEXT[destination]}${leaving ? leavingText(leaving) : ''}`;
}

export function EquipPanel(props: EquipPanelProps) {
  const { view, names, confirmed, panelRef } = props;
  const opponent = names.opponent;
  const total = view.self.pending.length;

  // Sem numéricas o servidor envia o Equipar por você: não há o que montar (spec §3.5). No começo, com especiais na mão (regras 19), quem
  // confirma é você, que pode equipá-las.
  if (total === 0 && equipIsAutomatic(view.config, view.round, view.self)) {
    return (
      <Panel panelRef={panelRef}>
        <NoCardsArt waiting={!view.opponent.equipSubmitted} waitingText={equipWaitingText(opponent)} />
      </Panel>
    );
  }
  if (confirmed === 'earlier') {
    return (
      <Panel panelRef={panelRef}>
        <ConfirmedArt text={equipConfirmedText(opponent)} sending={false} />
      </Panel>
    );
  }
  if (confirmed === 'thisPage') {
    return (
      <Panel panelRef={panelRef}>
        <ConfirmedArt text={equipWaitingText(opponent)} sending={props.pending} />
      </Panel>
    );
  }
  return <Choosing {...props} />;
}

/** Só a arte (sem numéricas, montagem enviada): no PC, na coluna do meio da faixa de baixo. */
function Panel({ panelRef, children }: { panelRef: RefObject<HTMLElement | null>; children: ReactNode }) {
  return (
    <section
      ref={panelRef}
      data-painel
      tabIndex={-1}
      aria-label="Equipar"
      className="flex flex-col gap-2 text-papel pc:grid pc:grid-cols-[35fr_30fr] pc:items-center"
    >
      {children}
    </section>
  );
}

/** Uma numérica que falta pôr: o toque a escolhe (a escolhida sobe), e o arrasto a leva direto até a zona do destino. */
function PendingCard({
  card,
  index,
  count,
  selected,
  enabled,
  locked,
  zones,
  onSelect,
  onDrop,
}: {
  card: NumCard;
  /** A posição e quantas faltam: sem largura, as cartas se sobrepõem como as da mão (o valor, no canto esquerdo, segue à vista). */
  index: number;
  count: number;
  selected: boolean;
  enabled: boolean;
  /** Mesa travada (jogada em voo, reconexão, prazo esgotado): a carta apaga como a da mão, e o toque não a escolhe. */
  locked: boolean;
  zones: () => ReadonlySet<DropKey>;
  onSelect: () => void;
  onDrop: (key: DropKey | null) => void;
}) {
  const { bind, dragging, ghost } = useCardDrag({ enabled, zones, onDrop, onTap: onSelect });
  // A compra chega em leque do monte (sub-projeto 6 §8): esta carta não é do Motion, então o item esmaece e voa pela Web Animations. Com
  // movimento reduzido (ou no `catchUp`), só esmaece, no tempo da batida.
  const anim = useAnim();
  const flight = anim.dealAt(card.id);
  const enter = anim.enterDelay(card.id);
  const item = useRef<HTMLLIElement>(null);
  useDealIn(item, flight ?? enter, { fly: flight !== null, fade: true });
  const { lit } = useTableUi();
  return (
    <li
      ref={item}
      data-acesa={lit?.cards.includes(card.id) ? '' : undefined}
      data-entra={enter === null ? undefined : String(enter)}
      // Sem espaço, a escolhida sobe e fica na frente das vizinhas, inteira à vista (decisoes.md 2026-11-26 (7), ponto 5; substitui "só sobe",
      // de 2026-11-25 (2)). O `SELECTED_FRONT` é o mesmo da mão de especiais.
      className={`relative flex-none ${selected ? SELECTED_FRONT : ''}`}
      style={
        index > 0
          ? { marginLeft: `clamp(calc(var(--hand-w) * -0.6), calc((100% - ${count} * var(--hand-w)) / ${count - 1}), 8px)` }
          : undefined
      }
    >
      {/* No ar, a de origem esmaece (esta carta não é animada, então o Motion não põe `opacity` inline nela). */}
      <Card
        card={card}
        size="hand"
        animated={false}
        selected={selected}
        disabled={locked}
        onSelect={onSelect}
        dragRef={bind}
        grabbable={enabled}
        className={dragging ? 'opacity-40' : ''}
      />
      <DragGhost ghost={ghost} />
    </li>
  );
}

/** Os dois papéis do Selvagem, com a figura e o nome das jogadas dele na rodada de Ataque; o que já foi equipado na rodada fica barrado e explica. */
function WildRoles({ wild, disabled }: { wild: WildChoice; disabled: boolean }) {
  return (
    <ul role="list" aria-label="Jogadas" data-step="plays" className="carimbo-vao botoes-cresce list-none p-0">
      {wild.roles.map(({ as, fits }) => (
        <li key={as}>
          <TileButton
            tone="especial"
            wide
            icon={<CardLetterIcon letter={as} className={MAIN_ICON} />}
            label={asRoleText(as, as === 'J' ? PLAY_TEXT.PLAY_J : PLAY_TEXT.PLAY_Q)}
            disabled={disabled}
            blocked={fits ? undefined : OPENING_LIMIT_TEXT}
            onClick={() => wild.onChoose(as)}
          />
        </li>
      ))}
    </ul>
  );
}

function Choosing({ view, legal, draft, specials, pending, notice, disabled, wild, onPick, onChoose, onUndo, onReset, onConfirm, panelRef }: EquipPanelProps) {
  const cards = view.self.pending;
  const remaining = remainingCards(view, draft);
  const complete = remaining.length === 0;
  // A carta escolhida pelo toque; sem toque (ou se ela já foi posta), a primeira que falta, na ordem de compra.
  const [pickedId, setPickedId] = useState<string | null>(null);
  const { onPickNumeric } = useTableUi();
  const lit = useLitButton();
  const selected = remaining.find((card) => card.id === pickedId) ?? remaining[0];
  const board = draftBoard(view, draft);
  const options = complete ? [] : nextDestinations(view, legal, draft);
  const focusFirstStep = () => panelRef.current?.querySelector<HTMLElement>('[data-foco]:not(:disabled)')?.focus();
  /** As zonas do destino da próxima carta, na hora (a soltura confere de novo com a lista de agora). */
  const dropZones = () => new Set(equipDropZones(view, legal, draft).keys());
  const dropCard = (cardId: string) => (key: DropKey | null) => {
    const destination = key === null ? undefined : equipDropZones(view, legal, draft).get(key);
    if (destination === undefined) return;
    onPick();
    onChoose(destination, cardId);
  };
  const placed = draft.length + specials.length;
  const lastPlaced = useRef(placed);
  /** O toque na carta a escolhe e leva o foco ao primeiro destino, o passo seguinte. */
  const select = (cardId: string) => {
    if (disabled) return;
    // Com a escolha do Selvagem aberta, os destinos só voltam no próximo desenho: o foco vai a eles pelo efeito abaixo.
    if (wild) lastPlaced.current = -1;
    onPick();
    setPickedId(cardId);
    onPickNumeric?.(cardId);
    focusFirstStep();
  };

  // Depois de cada escolha (ou de desfazer) o foco vai ao primeiro passo útil: o primeiro destino, ou o Confirmar. As especiais também contam: a
  // carta tocada, ou o papel do Selvagem, some com o foco que tinha.
  useEffect(() => {
    if (wild || lastPlaced.current === placed) return;
    lastPlaced.current = placed;
    panelRef.current?.querySelector<HTMLElement>('[data-foco]:not(:disabled)')?.focus();
  }, [placed, wild, panelRef]);

  const width = `calc(${remaining.length} * var(--hand-w) + ${Math.max(0, remaining.length - 1)} * 8px)`;
  const rejected = notice !== null && (notice.kind === 'rate' || notice.kind === 'rule') ? notice.text : null;

  return (
    <Panel panelRef={panelRef}>
      {/* Para o leitor de tela: a escolha do Selvagem ou quantas faltam e, com tudo posto, a montagem (à vista, as cartas já estão nas fileiras). */}
      <p aria-live="polite" className="sr-only">
        {wild ? WILD_ROLE_TEXT : complete ? EQUIP_READY_TEXT : equipLeftText(remaining.length)}
      </p>
      {complete ? (
        <ol role="list" aria-label="Sua montagem" data-step="resumo" className="sr-only">
          {draft.map((pick, i) => (
            <li key={pick.cardId}>
              {placedText(cards.find((c) => c.id === pick.cardId)!, destinationLabel(view, draft.slice(0, i), pick.destination))}
            </li>
          ))}
        </ol>
      ) : null}

      <div data-disposicao className="relative flex flex-col items-center gap-3 pc:col-span-2 pc:grid pc:grid-cols-[35fr_30fr] pc:gap-0">
        {complete ? null : (
          // A largura natural das cartas (sem vão), até o painel inteiro; elas só se sobrepõem quando não cabem. O espaço de cima é o da carta
          // escolhida, que sobe como na mão.
          <ul
            role="list"
            aria-label="Suas numéricas"
            data-step="cartas"
            className="flex min-w-0 max-w-full flex-[0_1_auto] list-none justify-center p-0 pt-3.5 pc:justify-self-center"
            style={{ width }}
          >
            {remaining.map((card, index) => (
              <PendingCard
                key={card.id}
                index={index}
                count={remaining.length}
                card={card}
                // Com o Selvagem esperando o papel, a carta escolhida é ele: nenhuma numérica fica em destaque.
                selected={!wild && card.id === selected?.id}
                enabled={!disabled && options.length > 0}
                locked={disabled}
                zones={dropZones}
                onSelect={() => select(card.id)}
                onDrop={dropCard(card.id)}
              />
            ))}
          </ul>
        )}
        {/* O Desfazer e o Recomeçar não saem do lugar (decisoes.md 2026-11-28 (6)): entre eles fica sempre o vão dos dois destinos (`.carimbo-vao`),
            e o Confirmar o preenche inteiro (`wide`), com a mesma altura. A linha (`.botoes-linha`, 2026-12-08) ocupa a largura toda no celular e
            fica centrada no PC: os dois quadrados nas pontas, e o vão cresce com o espaço que sobra; numa tela estreita demais, a linha quebra. */}
        <div
          data-botoes-principais
          className="botoes-linha pc:col-start-2 pc:justify-self-center"
        >
          {wild ? (
            <TileButton tone="papel" icon={<CancelIcon className={MAIN_ICON} />} label={CANCEL_LABEL} data-cancelar="" onClick={wild.onCancel} />
          ) : (
            <TileButton
              tone="papel"
              icon={<UndoIcon className={MAIN_ICON} />}
              label={UNDO_LABEL}
              disabled={disabled}
              blocked={placed === 0 ? NOTHING_TO_UNDO_TEXT : undefined}
              blockedIn="descricao"
              onClick={onUndo}
            />
          )}
          {wild ? (
            <WildRoles wild={wild} disabled={disabled} />
          ) : complete ? (
            <TileButton
              tone="ouro"
              wide
              icon={<ConfirmIcon className={MAIN_ICON} />}
              label={CONFIRM_LABEL}
              data-foco=""
              data-acesa={lit('EQUIP')}
              disabled={disabled}
              onClick={onConfirm}
            />
          ) : (
            <ul
              role="list"
              aria-label="Destinos"
              data-step="destinos"
              className="carimbo-vao botoes-cresce list-none p-0"
            >
              {options.map((destination, i) => (
                <li key={destination}>
                  <DestinationStamp
                    view={view}
                    draft={draft}
                    destination={destination}
                    first={i === 0}
                    alone={options.length === 1}
                    disabled={disabled}
                    onClick={() => {
                      markTakeoff(selected?.id);
                      onChoose(destination, selected?.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <TileButton
            tone="papel"
            icon={<ResetIcon className={MAIN_ICON} />}
            label={RESET_LABEL}
            disabled={disabled}
            blocked={placed === 0 ? NOTHING_TO_RESET_TEXT : undefined}
            blockedIn="descricao"
            onClick={onReset}
          />
        </div>

        {/* O que flutua, sem empurrar nada: a quadra que o rascunho forma (região viva), acima do painel, fora das cartas (no canto dele, a
            360 px, tapava o índice da carta da direita); no PC, à esquerda das cartas, no vão entre a mão e o painel (à direita, cobria o histórico). E o envio ou a recusa. */}
        <div aria-live="polite" className="pointer-events-none absolute bottom-full right-0 z-10 mb-2 flex flex-col items-end gap-1 pc:bottom-auto pc:right-full pc:top-1/2 pc:mb-0 pc:mr-4 pc:-translate-y-1/2">
          {board.newQuads.map((quad) => (
            <QuadBadge key={`${quad.row}:${quad.value}`} value={quad.value} />
          ))}
        </div>
        {pending || rejected !== null ? (
          <div className="absolute -top-1 left-0">{pending ? <SendingDots /> : <RejectedNotice text={rejected!} />}</div>
        ) : null}
      </div>
    </Panel>
  );
}
