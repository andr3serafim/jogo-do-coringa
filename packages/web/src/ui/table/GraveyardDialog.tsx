// O cemitério num `<dialog>` nativo (spec §3.4 e §7): com o foco preso dentro e devolvido a quem abriu, ao fechar.
// Dois modos. `view` (o botão do cemitério na faixa central): todas as cartas, só para ver, a de cima primeiro.
// `resurrect` (o botão Ressuscitar da barra, ou o da janela da Ressurreição): só as numéricas que a lista legal oferece, depois a
// fileira, e só as que aceitam: no fim, ou, com as duas cheias, no lugar da última (ponto 16), com o total de antes e de depois. A
// fileira cuja última é da quadra aparece sem botão, com a carta que não sai. A mesa manda a jogada; o diálogo só escolhe.
//
// O diálogo fica sempre montado e `showModal()`/`close()` seguem o `mode`: o navegador cuida do foco preso e de
// devolver o foco. O Esc também é tratado aqui (`preventDefault` + `onClose`), para valer igual onde o diálogo nativo
// não fecha sozinho, e marca o evento como tratado para o Esc da escolha da mão não agir junto.
import type { Card as EngineCard, PlayerView, RowName, SpecialResurrectionChoice } from '@coringa/engine';
import type { PlayerAction } from '@coringa/protocol';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  BACK_LABEL,
  CLOSE_LABEL,
  GRAVEYARD_EMPTY_TEXT,
  GRAVEYARD_TITLE,
  graveyardListText,
  NO_RESURRECT_TEXT,
  RESURRECT_PICK_TEXT,
  RESURRECT_TITLE,
  resurrectRowDetail,
  resurrectRowText,
  ROW_NAME,
  PLAY_TEXT,
} from '../../model/copy.ts';
import { numericCollectionKey, opponentTargets, specialCollectionKey, type NumericCollection, type ResurrectRowOption, type SpecialCollections, type TablePlays } from '../../model/plays.ts';
import {
  resurrectProtectedText,
  resurrectReplaceDetail,
  resurrectTotalText,
  specialReturnText,
  FUSION_COLLECTION_LABEL,
  EXTRA_DRAW_LABEL,
  EXTRA_WILD_PROMPT,
  EXTRA_DISCARD_LABEL,
  extraDiscardDetail,
  extraPanelText,
  LUCK_DIALOG_TITLE,
  LUCK_PICK_TEXT,
  LUCK_SPECIAL_LABEL,
  ACE_ACTION_LINE,
  WILD_ROLE_PROMPT,
  BUFF_CHOICE_TEXT,
  buffChoiceLine,
  buffChoicePrompt,
  type BuffChoiceKind,
} from '../../model/resurrection-copy.ts';
import { Card, cardName } from '../cards/Card.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';
import { ResurrectIcon } from './ResurrectIcon.tsx';
import { useMenuMotion, useMenuTheme } from '../menu/menu-theme.tsx';
import { AbsoluteAttackIcon, AbsoluteDefenseIcon, DestinationIcon, GraveIcon, SacrificeIcon, StealIcon, TrapIcon } from './icons.tsx';
import { MAIN_ICON, TileButton } from './controls.tsx';

export type GraveyardMode = 'view' | 'resurrect' | 'luck';

export interface GraveyardDialogProps {
  /** `null`: fechado. */
  mode: GraveyardMode | null;
  /** O cemitério inteiro, a carta de cima por último (como na `view`). */
  graveyard: readonly EngineCard[];
  /** O que a lista legal oferece para ressuscitar, um item por valor, com as fileiras que têm vaga. */
  options: TablePlays['resurrect'];
  /** As fileiras cuja última é da quadra (ponto 16): aparecem sem botão. */
  blocked: TablePlays['resurrectBlocked'];
  /** Quantas cartas há em cada fileira sua e o limite, para dizer "3 de 7". */
  rowCounts: Record<RowName, number>;
  rowLimit: number;
  onPick: (cardId: string, row: RowName) => void;
  collection?: {
    view: PlayerView;
    disabled: boolean;
    plus: TablePlays['resurrectionPlus'];
    onConfirm: (action: PlayerAction) => void;
  };
  /**
   * O Slot da Sorte sorteou uma especial que pede escolha (`mode` `luck`): as escolhas do dono, por carta. Na Compra extra (regras 20), a
   * mesma escolha, ou a fileira da numérica (`rows`) e, com as duas cheias, o descarte dela (`discardable`, regras 29).
   */
  luck?: {
    view: PlayerView;
    disabled: boolean;
    special: SpecialCollections;
    rows: readonly ResurrectRowOption[];
    discardable: boolean;
    onConfirm: (action: PlayerAction) => void;
  };
  mausoleum?: boolean;
  /** O diálogo fechou (Esc, Fechar ou o próprio navegador). */
  onClose: () => void;
}

// O carimbo de papel em relevo, como os botões da mesa (decisoes.md 2026-12-01 (20)).
const BUTTON = 'carimbo carimbo-papel min-h-11 px-4 py-1.5 text-left font-bold';

// O Confirmar é de ouro (a cor da face: ouro no Confirmar e na escolha principal).
const CONFIRM = 'carimbo carimbo-ouro min-h-11 px-5 py-1.5 font-madeira uppercase disabled:opacity-60';

const CARDS = 'flex list-none flex-wrap gap-2.5 p-1.5 [--mini-h:67px] [--mini-w:48px]';
const NO_SPECIALS: SpecialCollections = new Map();

export function GraveyardDialog({ mode, graveyard, options, blocked, rowCounts, rowLimit, onPick, collection, luck, mausoleum, onClose }: GraveyardDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  /** O item escolhido no passo da carta, à espera da fileira. */
  const [picked, setPicked] = useState<string | null>(null);

  // `showModal()` leva o foco ao primeiro botão de dentro; trocar de passo leva ao primeiro do passo novo.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (mode === null) {
      if (el.open) el.close();
    } else if (!el.open) {
      el.showModal();
    } else {
      el.querySelector<HTMLElement>('[data-step] button')?.focus();
    }
  }, [mode, picked]);

  // Desmontar com o diálogo aberto o fecha, para o navegador devolver o foco e soltar o fundo.
  useEffect(
    () => () => {
      if (ref.current?.open) ref.current.close();
    },
    [],
  );

  const close = () => {
    setPicked(null);
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    close();
  };

  const item = options.find((option) => option.cardId === picked) ?? null;
  const pickedCard = item ? (graveyard.find((card) => card.id === item.cardId) ?? null) : null;
  const phase = collection?.view.phase;
  const fusion = mode === 'resurrect' && phase?.kind === 'RESURRECTION' && phase.source === 'FUSION';
  const collecting = mode === 'resurrect' && collection && collection.plus.size > 0;
  const extra = luck?.view.phase.kind === 'LUCK_SLOT' && luck.view.phase.source === 'EXTRA_DRAW';
  const title = mode === 'luck' ? extra ? EXTRA_DRAW_LABEL : LUCK_DIALOG_TITLE : mode === 'resurrect' ? fusion || collecting ? 'Ressurreição S+' : RESURRECT_TITLE : mausoleum ? 'Mausoléu' : GRAVEYARD_TITLE;
  const { theme } = useMenuTheme();
  const { reduced } = useMenuMotion();
  const figure = fusion || mausoleum ? <MausoleumIcon className="size-7 tablet:size-9" /> : mode === 'resurrect' ? <ResurrectIcon className="size-7 tablet:size-9" /> : null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={close}
      onKeyDown={onKeyDown}
      className={`${reduced ? 'consulta-entra-parada' : 'consulta-entra'} consulta-rolagem m-auto max-h-[85dvh] w-[min(94vw,34rem)] overflow-y-auto overflow-x-hidden rounded-[28px] bg-transparent p-0 text-papel backdrop:bg-tinta/70`}
    >
      {mode === null ? null : (
        // A moldura da consulta de especiais (pedido do autor, 2026-12-15): o feltro do tema com o grão, e a gelatina ao abrir.
        <div className={`feltro relative isolate flex flex-col gap-4 rounded-[28px] p-5 tablet:px-7 ${theme === 'pink' ? 'feltro-voce' : 'feltro-oponente'}`}>
          <span aria-hidden="true" className="grao pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-30 mix-blend-multiply" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {figure ? (
                <span aria-hidden="true" className="carimbo carimbo-tinta grid size-10 flex-none place-items-center tablet:size-12">
                  {figure}
                </span>
              ) : null}
              <h2 id={titleId} className="textura min-w-0 font-madeira text-lg uppercase leading-tight tablet:text-2xl">
                {title}
              </h2>
            </div>
            <button type="button" onClick={close} className={`${BUTTON} shrink-0`}>
              {CLOSE_LABEL}
            </button>
          </div>

          {mode === 'view' ? (
            <ViewBody graveyard={graveyard} />
          ) : mode === 'luck' ? (
            luck?.view.phase.kind === 'LUCK_SLOT' && luck.view.phase.card.kind === 'NUM' ? (
              <ExtraRow luck={luck} card={luck.view.phase.card} blocked={blocked} rowCounts={rowCounts} rowLimit={rowLimit} />
            ) : luck ? <LuckChoice luck={luck} extra={extra} /> : null
          ) : collection && fusion ? (
            <FusionCollection collection={collection} />
          ) : collection && collecting ? (
            <CollectionBody collection={collection} options={options} blocked={blocked} rowCounts={rowCounts} rowLimit={rowLimit} />
          ) : item && pickedCard ? (
            <div data-step className="flex flex-col gap-3">
              <p>{resurrectRowText(pickedCard)}</p>
              <ul role="list" aria-label="Fileiras" className="flex list-none flex-wrap gap-2 p-1.5">
                {item.rows.map((option) => (
                  <li key={option.row}>
                    <RowButton
                      option={option}
                      count={rowCounts[option.row]}
                      limit={rowLimit}
                      onClick={() => {
                        setPicked(null);
                        onPick(item.cardId, option.row);
                      }}
                    />
                  </li>
                ))}
              </ul>
              <Protected blocked={blocked} />
              <button type="button" onClick={() => setPicked(null)} className={`${BUTTON} self-start`}>
                {BACK_LABEL}
              </button>
            </div>
          ) : (
            <div data-step className="flex flex-col gap-3">
              {options.length === 0 ? (
                <>
                  <p>{NO_RESURRECT_TEXT}</p>
                  <Protected blocked={blocked} />
                </>
              ) : (
                <>
                  <p>{RESURRECT_PICK_TEXT}</p>
                  <ul
                    role="list"
                    aria-label="Cartas que podem voltar"
                    className="flex list-none flex-wrap gap-2.5 p-1.5 [--mini-h:67px] [--mini-w:48px]"
                  >
                    {options.map((option) => {
                      const card = graveyard.find((c) => c.id === option.cardId);
                      return card ? (
                        <li key={option.cardId}>
                          <Card card={card} size="mini" animated={false} onSelect={() => setPicked(option.cardId)} />
                        </li>
                      ) : null;
                    })}
                  </ul>
                </>
              )}
            </div>
          )}

        </div>
      )}
    </dialog>
  );
}

/**
 * A numérica da Compra extra (regras 20): a carta comprada e, lado a lado, os destinos dela: as fileiras e, com as duas cheias, o Descartar
 * (regras 29). À vista ficam só a arte e o nome de cada um (pedido do autor, 2027-01-02); a carta que sai e o total vão no nome acessível.
 * A fileira cuja última é da quadra aparece barrada, com o cadeado, e explica no toque.
 */
function ExtraRow({ luck, card, blocked, rowCounts, rowLimit }: Pick<GraveyardDialogProps, 'blocked' | 'rowCounts' | 'rowLimit'> & {
  luck: NonNullable<GraveyardDialogProps['luck']>;
  card: EngineCard;
}) {
  return (
    <fieldset data-step className="flex flex-col items-center gap-5" disabled={luck.disabled}>
      <legend className="sr-only">{EXTRA_DRAW_LABEL}</legend>
      <p className="sr-only">{extraPanelText(card, luck.discardable)}</p>
      <span aria-hidden="true" className="[--mini-h:112px] [--mini-w:80px]"><Card card={card} size="mini" animated={false} /></span>
      <ul role="list" aria-label="Destinos" className="destinos">
        {(['ATK', 'DEF'] as const).map((row) => {
          const option = luck.rows.find((next) => next.row === row);
          const protectedRow = blocked.find((next) => next.row === row);
          if (!option && !protectedRow) return null;
          return (
            <li key={row}>
              <DestinationTile
                destination={row}
                label={ROW_NAME[row]}
                detail={option ? rowDetail(option, rowCounts[row], rowLimit) : undefined}
                blocked={protectedRow ? resurrectProtectedText(row, protectedRow.last) : undefined}
                onClick={() => luck.onConfirm({ type: 'PLACE_EXTRA', row })}
              />
            </li>
          );
        })}
        {luck.discardable ? (
          <li>
            <DestinationTile destination="DISCARD" label={EXTRA_DISCARD_LABEL} detail={extraDiscardDetail(card)} onClick={() => luck.onConfirm({ type: 'DISCARD_EXTRA' })} />
          </li>
        ) : null}
      </ul>
    </fieldset>
  );
}

/** Um destino da carta comprada: a figura em relevo e o nome na madeira, no carimbo de papel. */
function DestinationTile({ destination, label, detail, blocked, onClick }: {
  destination: RowName | 'DISCARD';
  label: string;
  detail?: string | undefined;
  blocked?: string | undefined;
  onClick: () => void;
}) {
  return (
    <TileButton
      tone="papel"
      className="botao-destino"
      label={label}
      onClick={onClick}
      {...(detail ? { detail } : {})}
      {...(blocked ? { blocked } : {})}
      icon={
        <span aria-hidden="true" className="destino-arte">
          <DestinationIcon destination={destination} />
          <span className="destino-nome">{label}</span>
        </span>
      }
    />
  );
}

/**
 * A especial que o Slot da Sorte sorteou (spec do Slot, item 4), ou a da Compra extra: o dono só escolhe como usá-la, e a jogada sai na hora
 * da última escolha.
 */
function LuckChoice({ luck, extra }: { luck: NonNullable<GraveyardDialogProps['luck']>; extra: boolean }) {
  const { view, disabled, special, onConfirm } = luck;
  const cards = new Map([...(view.phase.kind === 'LUCK_SLOT' ? [view.phase.card] : [])].map((card) => [card.id, card]));
  // Com os Bônus cheios (regras 27), a pergunta do J ou da Q já diz tudo.
  const asked = [...special].some(([id, choices]) => choices.length > 1 && ['J', 'Q'].includes(cards.get(id)?.kind ?? ''));
  return (
    <fieldset data-step className="flex flex-col gap-2" disabled={disabled}>
      <legend><StepTitle step={1}>{extra ? 'Especial comprada' : LUCK_SPECIAL_LABEL}</StepTitle></legend>
      {asked ? null : <p>{extra ? extraPanelText([...cards.values()][0]!) : LUCK_PICK_TEXT}</p>}
      <SpecialPicker label={extra ? 'Especial comprada' : 'Especial sorteada'} wildPrompt={extra ? EXTRA_WILD_PROMPT : undefined} available={special} cards={cards} view={view} direct choose={(choice) => {
        if (choice) onConfirm({ type: 'USE_LUCK_SPECIAL', special: choice });
      }} />
    </fieldset>
  );
}

function FusionCollection({ collection }: { collection: NonNullable<GraveyardDialogProps['collection']> }) {
  const { view, disabled, plus, onConfirm } = collection;
  const cards = new Map(view.graveyard.map((card) => [card.id, card]));
  const available = plus.get(numericCollectionKey()) ?? NO_SPECIALS;

  return (
    <fieldset data-step className="flex flex-col gap-2" disabled={disabled}>
      <legend><StepTitle step={1}>{FUSION_COLLECTION_LABEL}</StepTitle></legend>
      {available.size > 0 ? (
        <SpecialPicker available={available} cards={cards} view={view} direct choose={(special) => {
          if (special) onConfirm({ type: 'RESURRECT_PLUS', special });
        }} />
      ) : <p>Nenhuma especial disponível.</p>}
    </fieldset>
  );
}

function CollectionBody({ collection, options, blocked, rowCounts, rowLimit }: Pick<GraveyardDialogProps, 'options' | 'blocked' | 'rowCounts' | 'rowLimit'> & {
  collection: NonNullable<GraveyardDialogProps['collection']>;
}) {
  const { view, disabled, plus, onConfirm } = collection;
  const [numericId, setNumericId] = useState<string | null>(null);
  const [numeric, setNumeric] = useState<NumericCollection>();
  const [special, setSpecial] = useState<SpecialResurrectionChoice>();
  const returnId = useId();
  const numericStep = useRef<HTMLDivElement>(null);
  const specialStep = useRef<HTMLFieldSetElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const focusConfirm = useCallback(() => confirm.current?.focus(), []);
  const cards = new Map(view.graveyard.map((card) => [card.id, card]));
  const numericCard = numericId ? cards.get(numericId) : undefined;
  const item = options.find(({ cardId }) => cardId === numericId);
  const pickedNumeric = numeric && item?.rows.some(({ row }) => row === numeric.row) ? numeric : undefined;
  const available = plus.get(numericCollectionKey(pickedNumeric)) ?? NO_SPECIALS;
  const pickedSpecialKey = specialCollectionKey(special);
  const pickedSpecial = special && available.get(special.cardId)?.find((choice) => specialCollectionKey(choice) === pickedSpecialKey);
  const pickedCard = pickedSpecial && cards.get(pickedSpecial.cardId);
  const returned = pickedSpecial && pickedCard ? specialReturnText(view, pickedCard, pickedSpecial) : undefined;
  const result = pickedSpecial ? { type: 'RESURRECT_PLUS' as const, ...(pickedNumeric ? { numeric: pickedNumeric } : {}), special: pickedSpecial }
    : pickedNumeric ? { type: 'RESURRECT' as const, ...pickedNumeric } : null;

  // Um passo por vez (pedido do autor, 2026-12-15): a numérica, e depois a especial. Quem pode recolher só a especial (o dono do Mausoléu)
  // pula a numérica.
  const [skipped, setSkipped] = useState(false);
  const specialOnly = (plus.get(numericCollectionKey())?.size ?? 0) > 0;
  const onSpecial = pickedNumeric !== undefined || skipped || options.length === 0;

  useEffect(() => {
    if (numericId !== null && !numeric) numericStep.current?.querySelector('button')?.focus();
    if (onSpecial) (specialStep.current?.querySelector('button') ?? confirm.current)?.focus();
  }, [numericId, numeric, onSpecial]);

  const backToNumeric = () => {
    setNumeric(undefined);
    setNumericId(null);
    setSpecial(undefined);
    setSkipped(false);
  };

  return (
    <div data-step className="flex flex-col gap-4">
      {!onSpecial ? (
        <fieldset className="flex flex-col gap-2" disabled={disabled}>
          <legend><StepTitle step={1}>Numérica</StepTitle></legend>
          {item && numericCard ? (
            <div ref={numericStep} className="flex flex-col gap-2">
              <p>{resurrectRowText(numericCard)}</p>
              <ul role="list" aria-label="Fileiras" className="flex list-none flex-wrap gap-2 p-1.5">
                {item.rows.map((option) => <li key={option.row}><RowButton option={option} count={rowCounts[option.row]} limit={rowLimit} onClick={() => setNumeric({ cardId: item.cardId, row: option.row })} /></li>)}
              </ul>
              <button type="button" className={`${BUTTON} self-start`} onClick={() => setNumericId(null)}>{BACK_LABEL}</button>
            </div>
          ) : (
            <>
              <CardChoices label="Numéricas que podem voltar" ids={options.map(({ cardId }) => cardId)} cards={cards} onPick={setNumericId} />
              {specialOnly ? <button type="button" className={`${BUTTON} self-start`} onClick={() => setSkipped(true)}>Só a especial</button> : null}
            </>
          )}
          <Protected blocked={blocked} />
        </fieldset>
      ) : (
        <>
          {pickedNumeric && numericCard ? (
            <div className="flex flex-wrap items-center gap-2.5 [--mini-h:56px] [--mini-w:40px]">
              <span aria-hidden="true"><Card card={numericCard} size="mini" animated={false} /></span>
              <p className="font-bold">{cardName(numericCard)} para {ROW_NAME[pickedNumeric.row]}</p>
              <button type="button" className={BUTTON} onClick={backToNumeric}>Remover numérica</button>
            </div>
          ) : skipped ? (
            <button type="button" className={`${BUTTON} self-start`} onClick={backToNumeric}>{BACK_LABEL}</button>
          ) : null}
          <fieldset ref={specialStep} className="flex flex-col gap-2" disabled={disabled}>
            <legend><StepTitle step={options.length === 0 ? 1 : 2}>Especial</StepTitle></legend>
            <SpecialPicker available={available} cards={cards} view={view} chosen={pickedSpecial} choose={setSpecial} onChosen={focusConfirm} />
            {available.size === 0 ? <p>Nenhuma especial disponível.</p> : null}
            {options.length === 0 ? <Protected blocked={blocked} /> : null}
            {returned ? <p id={returnId} className="text-sm font-bold">{returned}</p> : null}
          </fieldset>
          <button ref={confirm} type="button" aria-describedby={returned ? returnId : undefined} disabled={disabled || result === null} className={`${CONFIRM} self-end`} onClick={() => { if (result) onConfirm(result); }}>
            Confirmar coleta
          </button>
        </>
      )}
    </div>
  );
}

/** O título do passo: o número no disco de ouro e o nome em ouro com a sombra dura de tinta (`.passo-ouro`). */
function StepTitle({ step, children }: { step: number; children: ReactNode }) {
  return (
    <span className="passo-ouro flex items-center gap-2 font-madeira text-base uppercase tracking-wide">
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border-2 border-tinta bg-ouro text-sm text-tinta">{step}</span>
      {children}
    </span>
  );
}

function CardChoices({ label, ids, cards, onPick, returnText }: {
  label: string;
  ids: readonly string[];
  cards: ReadonlyMap<string, EngineCard>;
  onPick: (id: string) => void;
  returnText?: (card: EngineCard) => string | undefined;
}) {
  const noteId = useId();
  const notes: string[] = [];
  return (
    <>
      <ul role="list" aria-label={label} className={CARDS}>
        {ids.map((id) => {
          const card = cards.get(id);
          if (!card) return null;
          const warning = returnText?.(card);
          if (warning && !notes.includes(warning)) notes.push(warning);
          const index = warning ? notes.indexOf(warning) : -1;
          return (
            <li key={id} className="flex flex-col items-center gap-1">
              <Card card={card} size="mini" animated={false} descriptionId={index >= 0 ? `${noteId}-${index}` : undefined} onSelect={() => onPick(id)} />
              {warning ? <span aria-hidden="true" className="text-xs font-bold">Volta à pilha</span> : null}
            </li>
          );
        })}
      </ul>
      {notes.map((note, index) => <p key={note} id={`${noteId}-${index}`} className="text-sm font-bold">{note}</p>)}
    </>
  );
}

type SpecialKind = 'TRAP' | 'STEAL:ATK' | 'STEAL:DEF';
const aceKind = (choice: SpecialResurrectionChoice): SpecialKind | undefined => choice.aceAction?.type === 'STEAL' ? `STEAL:${choice.aceAction.row}` : choice.aceAction?.type;
const SPECIAL_TEXT: Record<SpecialKind, string> = { TRAP: PLAY_TEXT.TRAP, 'STEAL:ATK': 'Roubo para o Ataque', 'STEAL:DEF': 'Roubo para a Defesa' };

/** A saída de uma escolha do J ou da Q com os Bônus cheios (regras 27): sem `buffAction`, a carta reativa o Absoluto. */
const buffKind = (choice: SpecialResurrectionChoice): BuffChoiceKind => choice.buffAction?.type ?? 'REACTIVATE';
const BUFF_ORDER: readonly BuffChoiceKind[] = ['REACTIVATE', 'SACRIFICE', 'DISCARD'];

function BuffChoiceIcon({ kind, role }: { kind: BuffChoiceKind; role: 'J' | 'Q' }) {
  if (kind === 'SACRIFICE') return <SacrificeIcon target={role} className={MAIN_ICON} />;
  if (kind === 'DISCARD') return <GraveIcon className={MAIN_ICON} />;
  return role === 'J' ? <AbsoluteAttackIcon className={MAIN_ICON} /> : <AbsoluteDefenseIcon className={MAIN_ICON} />;
}

function SpecialPicker({ available, cards, view, chosen, choose, onChosen, direct, label = 'Especiais que podem voltar', wildPrompt = WILD_ROLE_PROMPT }: {
  available: SpecialCollections;
  cards: ReadonlyMap<string, EngineCard>;
  view: PlayerView;
  chosen?: SpecialResurrectionChoice;
  choose: (choice?: SpecialResurrectionChoice) => void;
  onChosen?: () => void;
  direct?: boolean;
  label?: string;
  wildPrompt?: string;
}) {
  // O J ou a Q que saiu sozinho (o Slot, a Compra extra) com os Bônus cheios: a escolha já abre, sem o toque na carta.
  const only = direct && available.size === 1 ? [...available.keys()][0] : undefined;
  const opened = only !== undefined && ['J', 'Q'].includes(cards.get(only)?.kind ?? '') && (available.get(only)?.length ?? 0) > 1 ? only : undefined;
  const [id, setId] = useState<string | undefined>(opened);
  const [role, setRole] = useState<SpecialResurrectionChoice['wildAs']>();
  const [kind, setKind] = useState<SpecialKind>();
  const [sacrificing, setSacrificing] = useState(false);
  const step = useRef<HTMLDivElement>(null);
  const roleNoteId = useId();
  const pending = id ? available.get(id) : undefined;
  const activeCardId = pending ? id : undefined;
  const options = pending?.filter((choice) => choice.wildAs === role) ?? [];
  const actions = new Set(options.flatMap((choice) => aceKind(choice) ?? []));
  const targets = kind || sacrificing ? opponentTargets(view) : null;
  const pendingKind = id ? cards.get(id)?.kind : undefined;
  const buffRole = role === 'J' || role === 'Q' ? role : pendingKind === 'J' || pendingKind === 'Q' ? pendingKind : null;

  useEffect(() => {
    if (activeCardId && !chosen) step.current?.querySelector('button')?.focus();
    if (chosen) onChosen?.();
  }, [activeCardId, role, kind, sacrificing, chosen, onChosen]);

  const finish = (choice: SpecialResurrectionChoice) => {
    setId(undefined);
    setRole(undefined);
    setKind(undefined);
    setSacrificing(false);
    choose(choice);
  };
  const immediateChoice = (choices: readonly SpecialResurrectionChoice[]) =>
    choices.length === 1 && !choices[0]?.aceAction && !choices[0]?.buffAction ? choices[0] : undefined;
  const start = (cardId: string) => {
    const choices = available.get(cardId) ?? [];
    const immediate = immediateChoice(choices);
    if (immediate && cards.get(cardId)?.kind !== 'WILD') finish(immediate);
    else setId(cardId);
  };

  if (chosen) {
    const card = cards.get(chosen.cardId);
    const action = aceKind(chosen);
    const target = chosen.aceAction && opponentTargets(view).get(chosen.aceAction.targetId);
    const broken = chosen.buffAction?.type === 'SACRIFICE' ? opponentTargets(view).get(chosen.buffAction.targetId) : undefined;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p>{card ? cardName(card) : ''}{chosen.wildAs ? ` como ${chosen.wildAs}` : ''}{action && target ? ` · ${SPECIAL_TEXT[action]} contra ${cardName(target.card)}` : ''}{broken ? ` · Sacrifício contra ${cardName(broken.card)}` : ''}</p>
        <button type="button" className={BUTTON} onClick={() => choose()}>Remover especial</button>
      </div>
    );
  }
  if (!pending || !id) return (
    <CardChoices label={label} ids={[...available.keys()]} cards={cards} onPick={start} returnText={direct ? (card) => {
      const immediate = card.kind !== 'WILD' && immediateChoice(available.get(card.id) ?? []);
      return immediate ? specialReturnText(view, card, immediate) : undefined;
    } : undefined} />
  );

  const back = () => {
    if (sacrificing) setSacrificing(false);
    else if (kind) setKind(undefined);
    else if (role) setRole(undefined);
    else setId(undefined);
  };
  const card = cards.get(id);
  return (
    <div ref={step} className="flex flex-col gap-2">
      {card?.kind === 'WILD' && !role ? (
        <>
          <p className="font-bold">{wildPrompt}</p>
          <div role="group" aria-label="Papel do Selvagem" className="flex flex-wrap gap-3">
            {[...new Set(pending.map(({ wildAs }) => wildAs))].map((wildAs) => {
              const immediate = immediateChoice(pending.filter((choice) => choice.wildAs === wildAs));
              const warning = direct && immediate ? specialReturnText(view, card, immediate) : undefined;
              const descriptionId = `${roleNoteId}-${wildAs}`;
              return (
                <div key={wildAs} className="flex flex-col items-center gap-1">
                  <TileButton tone="papel" icon={<RoleFace role={wildAs!} />} label={`Usar como ${wildAs}`}
                    aria-describedby={warning ? descriptionId : undefined} onClick={() => {
                      if (immediate) finish(immediate);
                      else setRole(wildAs);
                    }} />
                  <span aria-hidden="true" className="text-xs font-bold uppercase">como {wildAs}</span>
                  {warning ? <p id={descriptionId} className="max-w-40 text-sm font-bold">{warning}</p> : null}
                </div>
              );
            })}
          </div>
        </>
      ) : buffRole && !sacrificing ? (
        <>
          <p className="font-bold">{buffChoicePrompt(buffRole)}</p>
          <div role="group" aria-label={`O que fazer com ${buffRole === 'J' ? 'o J' : 'a Q'}`} className="flex flex-col gap-2.5">
            {BUFF_ORDER.filter((next) => options.some((choice) => buffKind(choice) === next)).map((next) => {
              const lineId = `${roleNoteId}-${next}`;
              const same = options.filter((choice) => buffKind(choice) === next);
              return (
                <div key={next} className="flex items-center gap-3">
                  <TileButton tone={next === 'DISCARD' ? 'papel' : 'especial'} label={BUFF_CHOICE_TEXT[next]} aria-describedby={lineId}
                    onClick={() => (same.length === 1 ? finish(same[0]!) : setSacrificing(true))} icon={<BuffChoiceIcon kind={next} role={buffRole} />} />
                  <span>
                    <span aria-hidden="true" className="passo-ouro block font-madeira uppercase">{BUFF_CHOICE_TEXT[next]}</span>
                    <span id={lineId} className="block text-sm leading-snug">{buffChoiceLine(next, buffRole, view)}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : sacrificing ? (
        <>
          <p className="font-bold">Qual quebrar?</p>
          <div role="group" aria-label="Alvos do Sacrifício" className="flex flex-wrap gap-2 [--mini-h:56px] [--mini-w:40px]">
            {options.map((choice) => {
              const target = choice.buffAction?.type === 'SACRIFICE' ? targets?.get(choice.buffAction.targetId) : undefined;
              if (!target) return null;
              return (
                <button key={target.id} type="button" className={`${BUTTON} flex items-center gap-2.5 py-1.5`} onClick={() => finish(choice)}>
                  <span aria-hidden="true"><Card card={target.card} size="mini" animated={false} /></span>
                  <span>Quebrar {cardName(target.card)}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : kind ? (
        <>
          <p className="font-bold">{kind === 'TRAP' ? 'Qual quebrar?' : 'Qual roubar?'}</p>
          <div role="group" aria-label={`Alvos da jogada ${SPECIAL_TEXT[kind]}`} className="flex flex-wrap gap-2 [--mini-h:56px] [--mini-w:40px]">
            {options.filter((choice) => aceKind(choice) === kind).map((choice) => {
              const target = targets?.get(choice.aceAction!.targetId);
              if (!target) return null;
              const zone = target.zone === 'guard' ? 'Guarda' : target.zone === 'attackBuffs' || target.zone === 'attackRow' ? 'Ataque' : 'Defesa';
              return (
                <button key={target.id} type="button" className={`${BUTTON} flex items-center gap-2.5 py-1.5`} onClick={() => finish(choice)}>
                  <span aria-hidden="true"><Card card={target.card} size="mini" animated={false} /></span>
                  <span>{kind === 'TRAP' ? 'Quebrar' : 'Roubar'} {cardName(target.card)} · {zone}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <p className="font-bold">O que o Ás faz?</p>
          <div role="group" aria-label="Jogada imediata do Ás" className="flex flex-col gap-2.5">
            {[...actions].map((action) => {
              const lineId = `${roleNoteId}-${action}`;
              return (
                <div key={action} className="flex items-center gap-3">
                  <TileButton tone="especial" label={SPECIAL_TEXT[action]} aria-describedby={lineId} onClick={() => setKind(action)}
                    icon={action === 'TRAP' ? <TrapIcon className={MAIN_ICON} /> : <StealIcon row={action === 'STEAL:DEF' ? 'DEF' : 'ATK'} />} />
                  <span>
                    <span aria-hidden="true" className="passo-ouro block font-madeira uppercase">{SPECIAL_TEXT[action]}</span>
                    <span id={lineId} className="block text-sm leading-snug">{ACE_ACTION_LINE[action]}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      {opened !== undefined && !sacrificing ? null : <button type="button" className={`${BUTTON} self-start`} onClick={back}>{BACK_LABEL}</button>}
    </div>
  );
}

/** Todas as cartas, só para ver: a de cima primeiro. */
function ViewBody({ graveyard }: { graveyard: readonly EngineCard[] }) {
  if (graveyard.length === 0) return <p>{GRAVEYARD_EMPTY_TEXT}</p>;
  const topFirst = [...graveyard].reverse();
  return (
    <>
      <p>{graveyardListText(graveyard.length)}</p>
      <ul role="list" aria-label="Cartas do cemitério" className="flex max-h-[50dvh] list-none flex-wrap gap-2.5 overflow-y-auto p-1.5 [--mini-h:67px] [--mini-w:48px]">
        {topFirst.map((card) => (
          <li key={card.id}>
            <Card card={card} size="mini" animated={false} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** As fileiras que não aceitam porque a última é da quadra, cada uma com a carta que não sai (sem botão). */
function Protected({ blocked }: { blocked: TablePlays['resurrectBlocked'] }) {
  if (blocked.length === 0) return null;
  return (
    <ul role="list" aria-label="Fileiras protegidas" className="flex list-none flex-col gap-2 p-1.5 [--mini-h:67px] [--mini-w:48px]">
      {blocked.map(({ row, last }) => (
        <li key={row} className="flex items-center gap-2.5">
          <Card card={last} size="mini" animated={false} />
          <span className="text-sm">{resurrectProtectedText(row, last)}</span>
        </li>
      ))}
    </ul>
  );
}

function RowButton({ option, count, limit, onClick }: { option: ResurrectRowOption; count: number; limit: number; onClick: () => void }) {
  return <ChoiceButton title={ROW_NAME[option.row]} detail={rowDetail(option, count, limit)} onClick={onClick} />;
}

/** No fim da fileira ("3 de 8") ou no lugar da última (ponto 16), e o total da fileira na mesa antes e depois. */
const rowDetail = ({ leaving, total }: ResurrectRowOption, count: number, limit: number): string =>
  `${leaving ? resurrectReplaceDetail(leaving) : resurrectRowDetail(count, limit)} · ${resurrectTotalText(total.before, total.after)}`;

/** O botão de duas linhas: a escolha e, embaixo, o que ela faz. */
function ChoiceButton({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  const titleId = useId();
  const detailId = useId();
  return (
    // Nome = as duas linhas (axe: o texto visível tem de ser trecho contínuo do nome), com um espaço entre os `span`.
    <button type="button" aria-labelledby={`${titleId} ${detailId}`} onClick={onClick} className={`${BUTTON} flex flex-col items-start`}>
      <span id={titleId}>{title}</span>{' '}
      <span id={detailId} className="text-xs font-normal tabular-nums">
        {detail}
      </span>
    </button>
  );
}

/** A face do papel escolhido para o Selvagem: a carta do jogo (J, Q ou A), pequena, dentro do botão quadrado. */
function RoleFace({ role }: { role: 'J' | 'Q' | 'A' }) {
  return (
    <span aria-hidden="true" className="pointer-events-none [--mini-h:50px] [--mini-w:36px]">
      <Card card={{ id: `papel-${role}`, kind: role, suit: 'espadas' }} size="mini" animated={false} />
    </span>
  );
}
