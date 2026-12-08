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
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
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
} from '../../model/resurrection-copy.ts';
import { Card, cardName } from '../cards/Card.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';
import { ResurrectIcon } from './ResurrectIcon.tsx';

export type GraveyardMode = 'view' | 'resurrect';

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
  mausoleum?: boolean;
  /** O diálogo fechou (Esc, Fechar ou o próprio navegador). */
  onClose: () => void;
}

// O carimbo de papel em relevo, como os botões da mesa (decisoes.md 2026-12-01 (20)).
const BUTTON = 'carimbo carimbo-papel min-h-11 px-4 py-1.5 text-left font-bold';

const CARDS = 'flex list-none flex-wrap gap-2.5 p-1.5 [--mini-h:67px] [--mini-w:48px]';
const NO_SPECIALS: SpecialCollections = new Map();

export function GraveyardDialog({ mode, graveyard, options, blocked, rowCounts, rowLimit, onPick, collection, mausoleum, onClose }: GraveyardDialogProps) {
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
  const title = mode === 'resurrect' ? fusion || collecting ? 'Ressurreição S+' : RESURRECT_TITLE : mausoleum ? 'Mausoléu' : GRAVEYARD_TITLE;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={close}
      onKeyDown={onKeyDown}
      className="m-auto max-h-[85dvh] w-[min(92vw,34rem)] overflow-y-auto border-4 border-tinta bg-papel p-5 text-tinta backdrop:bg-tinta/70"
    >
      {mode === null ? null : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            {fusion ? <MausoleumIcon className="size-11" /> : mode === 'resurrect' ? <ResurrectIcon className="size-11" /> : null}
            <h2 id={titleId} className="textura font-madeira text-2xl uppercase leading-tight">
              {title}
            </h2>
          </div>

          {mode === 'view' ? (
            <ViewBody graveyard={graveyard} />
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

          <button type="button" onClick={close} className={`${BUTTON} self-end`}>
            {CLOSE_LABEL}
          </button>
        </div>
      )}
    </dialog>
  );
}

function FusionCollection({ collection }: { collection: NonNullable<GraveyardDialogProps['collection']> }) {
  const { view, disabled, plus, onConfirm } = collection;
  const cards = new Map(view.graveyard.map((card) => [card.id, card]));
  const available = plus.get(numericCollectionKey()) ?? NO_SPECIALS;

  return (
    <fieldset data-step className="flex flex-col gap-2" disabled={disabled}>
      <legend className="font-bold">{FUSION_COLLECTION_LABEL}</legend>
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

  useEffect(() => {
    if (numericId !== null && !numeric) numericStep.current?.querySelector('button')?.focus();
    if (numeric) (specialStep.current?.querySelector('button') ?? confirm.current)?.focus();
  }, [numericId, numeric]);

  return (
    <div data-step className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2" disabled={disabled}>
          <legend className="font-bold">Numérica</legend>
          {pickedNumeric && numericCard ? (
            <div className="flex flex-wrap items-center gap-2">
              <p>{cardName(numericCard)} para {ROW_NAME[pickedNumeric.row]}</p>
              <button type="button" className={BUTTON} onClick={() => { setNumeric(undefined); setNumericId(null); }}>Remover numérica</button>
            </div>
          ) : item && numericCard ? (
            <div ref={numericStep} className="flex flex-col gap-2">
              <p>{resurrectRowText(numericCard)}</p>
              <ul role="list" aria-label="Fileiras" className="flex list-none flex-wrap gap-2 p-1.5">
                {item.rows.map((option) => <li key={option.row}><RowButton option={option} count={rowCounts[option.row]} limit={rowLimit} onClick={() => setNumeric({ cardId: item.cardId, row: option.row })} /></li>)}
              </ul>
              <button type="button" className={`${BUTTON} self-start`} onClick={() => setNumericId(null)}>{BACK_LABEL}</button>
            </div>
          ) : options.length > 0 ? (
            <CardChoices label="Numéricas que podem voltar" ids={options.map(({ cardId }) => cardId)} cards={cards} onPick={setNumericId} />
          ) : <p>Nenhuma numérica disponível.</p>}
          <Protected blocked={blocked} />
        </fieldset>
      <fieldset ref={specialStep} className="flex flex-col gap-2" disabled={disabled}>
        <legend className="font-bold">Especial</legend>
        <SpecialPicker available={available} cards={cards} view={view} chosen={pickedSpecial} choose={setSpecial} onChosen={focusConfirm} />
        {available.size === 0 ? <p>{!pickedNumeric && plus.size > 0 ? 'Escolha a numérica e a fileira para liberar a especial.' : 'Nenhuma especial disponível.'}</p> : null}
        {returned ? <p id={returnId} className="text-sm font-bold">{returned}</p> : null}
      </fieldset>
      <button ref={confirm} type="button" aria-describedby={returned ? returnId : undefined} disabled={disabled || result === null} className="carimbo carimbo-tinta min-h-11 self-start px-4 py-1.5 font-bold disabled:opacity-60" onClick={() => { if (result) onConfirm(result); }}>
        Confirmar coleta
      </button>
    </div>
  );
}

function CardChoices({ label, ids, cards, onPick, returnText }: {
  label: string;
  ids: Iterable<string>;
  cards: ReadonlyMap<string, EngineCard>;
  onPick: (id: string) => void;
  returnText?: (card: EngineCard) => string | undefined;
}) {
  const noteId = useId();
  const notes: string[] = [];
  return (
    <>
      <ul role="list" aria-label={label} className={CARDS}>
        {[...ids].map((id) => {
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

function SpecialPicker({ available, cards, view, chosen, choose, onChosen, direct }: {
  available: SpecialCollections;
  cards: ReadonlyMap<string, EngineCard>;
  view: PlayerView;
  chosen?: SpecialResurrectionChoice;
  choose: (choice?: SpecialResurrectionChoice) => void;
  onChosen?: () => void;
  direct?: boolean;
}) {
  const [id, setId] = useState<string>();
  const [role, setRole] = useState<SpecialResurrectionChoice['wildAs']>();
  const [kind, setKind] = useState<SpecialKind>();
  const step = useRef<HTMLDivElement>(null);
  const roleNoteId = useId();
  const pending = id ? available.get(id) : undefined;
  const activeCardId = pending ? id : undefined;
  const options = pending?.filter((choice) => choice.wildAs === role) ?? [];
  const actions = new Set(options.flatMap((choice) => aceKind(choice) ?? []));
  const targets = kind ? opponentTargets(view) : null;

  useEffect(() => {
    if (activeCardId && !chosen) step.current?.querySelector('button')?.focus();
    if (chosen) onChosen?.();
  }, [activeCardId, role, kind, chosen, onChosen]);

  const finish = (choice: SpecialResurrectionChoice) => {
    setId(undefined);
    setRole(undefined);
    setKind(undefined);
    choose(choice);
  };
  const immediateChoice = (choices: readonly SpecialResurrectionChoice[]) =>
    choices.length === 1 && !choices[0]?.aceAction ? choices[0] : undefined;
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
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p>{card ? cardName(card) : ''}{chosen.wildAs ? ` como ${chosen.wildAs}` : ''}{action && target ? ` · ${SPECIAL_TEXT[action]} contra ${cardName(target.card)}` : ''}</p>
        <button type="button" className={BUTTON} onClick={() => choose()}>Remover especial</button>
      </div>
    );
  }
  if (!pending || !id) return (
    <CardChoices label="Especiais que podem voltar" ids={available.keys()} cards={cards} onPick={start} returnText={direct ? (card) => {
      const immediate = card.kind !== 'WILD' && immediateChoice(available.get(card.id) ?? []);
      return immediate ? specialReturnText(view, card, immediate) : undefined;
    } : undefined} />
  );

  const back = () => {
    if (kind) setKind(undefined);
    else if (role) setRole(undefined);
    else setId(undefined);
  };
  const card = cards.get(id);
  return (
    <div ref={step} className="flex flex-col gap-2">
      {card?.kind === 'WILD' && !role ? (
        <div role="group" aria-label="Papel do Selvagem" className="flex flex-wrap gap-2">
          {[...new Set(pending.map(({ wildAs }) => wildAs))].map((wildAs) => {
            const immediate = immediateChoice(pending.filter((choice) => choice.wildAs === wildAs));
            const warning = direct && immediate ? specialReturnText(view, card, immediate) : undefined;
            const descriptionId = `${roleNoteId}-${wildAs}`;
            return (
              <div key={wildAs}>
                <button type="button" className={BUTTON} aria-describedby={warning ? descriptionId : undefined} onClick={() => {
                  if (immediate) finish(immediate);
                  else setRole(wildAs);
                }}>Usar como {wildAs}</button>
                {warning ? <p id={descriptionId} className="text-sm font-bold">{warning}</p> : null}
              </div>
            );
          })}
        </div>
      ) : kind ? (
        <div role="group" aria-label={`Alvos da jogada ${SPECIAL_TEXT[kind]}`} className="flex flex-wrap gap-2">
          {options.filter((choice) => aceKind(choice) === kind).map((choice) => {
            const target = targets?.get(choice.aceAction!.targetId);
            return target ? <button key={target.id} type="button" className={BUTTON} onClick={() => finish(choice)}>{cardName(target.card)} · {target.zone === 'guard' ? 'Guarda' : target.zone === 'attackBuffs' || target.zone === 'attackRow' ? 'Ataque' : 'Defesa'}</button> : null;
          })}
        </div>
      ) : (
        <div role="group" aria-label="Jogada imediata do Ás" className="flex flex-wrap gap-2">
          {[...actions].map((action) => <button key={action} type="button" className={BUTTON} onClick={() => setKind(action)}>{SPECIAL_TEXT[action]}</button>)}
        </div>
      )}
      <button type="button" className={`${BUTTON} self-start`} onClick={back}>{BACK_LABEL}</button>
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
  const titleId = useId();
  const detailId = useId();
  const { row, leaving, total } = option;
  // No fim da fileira ("3 de 8") ou no lugar da última (ponto 16), e o total da fileira na mesa antes e depois.
  const where = leaving ? resurrectReplaceDetail(leaving) : resurrectRowDetail(count, limit);
  return (
    // Nome = as duas linhas (axe: o texto visível tem de ser trecho contínuo do nome), com um espaço entre os `span`.
    <button type="button" aria-labelledby={`${titleId} ${detailId}`} onClick={onClick} className={`${BUTTON} flex flex-col items-start`}>
      <span id={titleId}>{ROW_NAME[row]}</span>{' '}
      <span id={detailId} className="text-xs font-normal tabular-nums">
        {`${where} · ${resurrectTotalText(total.before, total.after)}`}
      </span>
    </button>
  );
}
