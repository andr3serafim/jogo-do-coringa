// A mesa da Peleja desenhada a partir da `view` do último `state` (spec §3.1, §3.2, §3.3, §10): o placar de luta no topo
// (sub-projeto 6 §3: os Coringas, as vidas e o relógio); o oponente na capa verde, em cima; a faixa central de tinta; você na
// capa rosa, embaixo, com a mão; e o histórico numa gaveta (no PC, pela direita, por cima da mesa: decisoes.md 2026-11-26 (8), D1). É só vista: as interações chegam por props (`onSelectCard`, `onSelectTarget`, `onSeen`, `onOpenGraveyard`,
// `onOpenMenu`) e a barra de ação entra pelo `actionBar`. Quem liga isso à sessão é a `PlayTable`. A textura de xilogravura vai só nos títulos e no grão do papel, por baixo
// do conteúdo (spec §10.7). No tutorial, o `hint` traz o painel da dica (logo acima da mão, em todas as larguras) e o que ela acende: a carta e o botão da jogada sugerida (`data-acesa`, desenhado em `styles.css`).
import { equipIsAutomaticByCount, equipSpecialId, type EquipSpecial, type PlayerId } from '@coringa/engine';
import type { Deadline, StateMessage } from '@coringa/protocol';
import * as m from 'motion/react-m';
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { turnCue } from '../../model/clock.ts';
import { botTitle, equipOpponentText, scoreText } from '../../model/copy.ts';
import { opponentDeciding } from '../../model/thinking.ts';
import { FINAL_JUDGMENT_PREFETCH_GUARD } from '../../model/final-judgment.ts';
import { completeDraft, draftBoard, draftSpecials } from '../../model/equip.ts';
import { rowKey } from '../../model/effects.ts';
import { newLineCount, type HistoryLine } from '../../model/history.ts';
import { findInspectable, type Inspectable } from '../../model/inspect.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import { liveDeadline, type SessionSnapshot } from '../../model/session.ts';
import type { Lit } from '../../model/tutorial.ts';
import { useAnim } from '../anim/context.ts';
import { loadScenes, prefetchFinalJudgmentVideo } from '../anim/scenes-loader.ts';
import { LookZone } from '../cards/LooksProvider.tsx';
import { useChat } from '../chat/chat-context.ts';
import { ChatBalloon } from '../chat/ChatBalloon.tsx';
import { ChatButton } from '../chat/ChatButton.tsx';
import { ChatTalk } from '../chat/ChatTalk.tsx';
import { Banners } from './Banners.tsx';
import { CenterBand } from './CenterBand.tsx';
import { TableUiContext, type HandDrag, type TableUi, type HandNote } from './context.ts';
import { FightHud } from './FightHud.tsx';
import { MenuButton } from './GameMenu.tsx';
import { Hand } from './Hand.tsx';
import { SpecialsGuideButton } from './SpecialsGuide.tsx';
import { HistoryButton, HistoryPanel, PC_QUERY } from './History.tsx';
import { InspectCard } from './InspectCard.tsx';
import { InspectHoldBar } from './InspectHoldBar.tsx';
import { tableNames, type TableNames } from './labels.ts';
import { LeadProvider } from './lead-store.ts';
import { stampInk } from './stamp-ink.ts';
import { PlayerField } from './PlayerField.tsx';
import { useCardInspect } from './useCardInspect.ts';
import { useClock } from './useClock.ts';
import { useMediaQuery } from '../useMediaQuery.ts';
import { useViewportCut } from '../useViewportCut.ts';

/** A dica do tutorial: o painel (a tela o monta) e o que ela acende (`null`: nada). */
export interface TableHint {
  lit: Lit | null;
  panel: ReactNode;
  /** O jogador tocou uma numérica do Equipar: a frase passa a falar dela. */
  onPickNumeric?: (cardId: string) => void;
}

export interface TableProps {
  snapshot: SessionSnapshot;
  /** Tempo que falta para um prazo, pelo relógio do servidor (`Session.remainingMs`). */
  remainingMs: (deadline: Deadline) => number;
  /** Os controles estão travados (batida, jogada em voo, conexão caída): as cartas que são botão ficam apagadas. */
  locked?: boolean;
  /** As cartas da mão com jogada agora (`TableUi.liveCards`). */
  liveCards?: ReadonlySet<string> | null;
  /** A carta da mão que está escolhida. */
  selectedCardId?: string | null;
  /** Ids das cartas que são alvo possível da jogada em andamento. */
  targetIds?: ReadonlySet<string>;
  /** Os alvos que se escolhem só na mesa, com a prévia (`TableUi.tableTargets`). */
  tableTargets?: ReadonlyMap<string, string>;
  onSelectCard?: (id: string) => void;
  /** As cartas da mão barradas por regra (`TableUi.barredCards`). */
  barredCards?: ReadonlySet<string>;
  /** Fora da sua vez, o toque na carta da mão explica por que ela não tem jogada (`handNote`). */
  onExplainCard?: (id: string) => void;
  handNote?: HandNote | null;
  onCloseNote?: () => void;
  onSelectTarget?: (id: string) => void;
  /** Arrastar as cartas da mão até a zona da jogada (um caminho a mais que o toque; sem ele, a mão só toca). */
  handDrag?: HandDrag;
  /** O jogador viu uma carta ou uma zona (`zone:<nome>`) marcada: a sessão apaga a marca. */
  onSeen?: (key: string) => void;
  /** Sem ele, o cemitério é só informação. */
  onOpenGraveyard?: () => void;
  /** Abre o menu da partida. Sem ele, a mesa não tem botão de menu. */
  onOpenMenu?: () => void;
  /** A barra de ação, embaixo da mão. */
  actionBar?: ReactNode;
  /** Treino contra o bot, e o nível dele: a faixa central diz "Treino · Médio, sem relógio" e a vez do jogador é anunciada sem prazo. */
  training?: TrainingLevel;
  /** A mesa do replay (só de vista): a faixa central diz "Revendo a partida" no lugar do relógio. */
  replay?: true;
  /** O tutorial (um treino guiado): a faixa central diz "Tutorial, sem relógio", e não o nível do bot. */
  tutorial?: true;
  /**
   * A dica do tutorial: logo acima da mão, perto da carta acesa e sem tapar as fileiras (autor, 2026-12-23; antes, a faixa por cima do placar
   * no PC e o alto dos campos no celular).
   */
  hint?: TableHint;
  /** O título da mesa (só para leitor de tela): com a ref, ele fica focável por código, e a tela leva o foco a ele ao abrir. */
  titleRef?: RefObject<HTMLHeadingElement | null>;
  /** O sorteio da iniciativa está no ar, por cima da mesa: ela espera, inerte. `held`, a espada ainda não chegou ao retrato. */
  drawing?: { held: boolean } | null;
}

const NO_TARGETS: ReadonlySet<string> = new Set();
const NO_DRAFT: ReadonlySet<string> = new Set();
const NO_SPECIALS: readonly EquipSpecial[] = [];

/** Sem `state` ainda não há o que desenhar. */
export function Table(props: TableProps) {
  const { state } = props.snapshot;
  if (state === null) return null;
  return <TableView {...props} state={state} />;
}

function TableView({
  snapshot,
  state,
  remainingMs,
  locked = false,
  liveCards = null,
  barredCards,
  selectedCardId = null,
  targetIds = NO_TARGETS,
  tableTargets,
  onSelectCard,
  onExplainCard,
  handNote = null,
  onCloseNote,
  onSelectTarget,
  handDrag,
  onSeen,
  onOpenGraveyard,
  onOpenMenu,
  actionBar,
  training,
  replay,
  tutorial,
  hint,
  titleRef,
  drawing = null,
}: TableProps & { state: StateMessage }) {
  const { room, marks, marksBaseSeq, history } = snapshot;
  const { view } = state;
  const me = view.me;
  const panelId = useId();
  const [historyOpen, setHistoryOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const { reduced, busy } = useAnim();
  const pc = useMediaQuery(PC_QUERY);
  // A consulta de ataques especiais (spec 2026-12-15-consulta-especiais), só na partida online e no treino (fora do tutorial e do replay). Sem
  // tirar largura da mão nem cobrir carta: no PC, no canto de cima da faixa de baixo; abaixo dele, flutuando no canto esquerdo do trilho de madeira (no
  // canto da faixa, a mão cheia do celular cobriria a primeira carta; na borda do campo, a fileira de defesa).
  // O botão do chat (só online) mora junto: embaixo dele no PC e, no trilho do celular, que não tem altura para dois, ao lado.
  const corner = replay || tutorial ? null : (
    <div className="flex gap-2 pc:flex-col">
      <SpecialsGuideButton effects={view.config.effects !== undefined} />
      <ChatButton />
    </div>
  );

  // Segurar qualquer carta aberta a inspeciona (spec 2026-12-10, parte 4): o gancho só sabe de `[data-card-id]`; quem diz se a carta está
  // na `view`, de quem é e o papel do Selvagem é o `findInspectable`. A carta aberta é a foto de quando abriu, até fechar.
  const [inspected, setInspected] = useState<Inspectable | null>(null);
  const holding = useCardInspect({
    enabled: true,
    canInspect: (id) => findInspectable(view, id) !== null,
    onOpen: (id) => setInspected(findInspectable(view, id)),
  });

  // Abrir a gaveta conta como ver as linhas (spec §10.5, "quando você toca, foca…"): o contador do botão só conta as que chegam
  // depois da última vez em que ela esteve aberta. Conta pela posição da linha, e não pelo `seq`: uma nota ("Duda voltou") chega
  // sem `state` novo e repete o `seq` da última linha. A partida nova (histórico zerado, outra primeira linha) começa do zero. As
  // marcas "novo" dentro da lista seguem a regra das marcas.
  const [seen, setSeen] = useState<{ first: HistoryLine | undefined; count: number }>({ first: undefined, count: 0 });
  if (historyOpen && (seen.count !== history.lines.length || seen.first !== history.lines[0])) {
    setSeen({ first: history.lines[0], count: history.lines.length });
  }
  const seenCount = seen.first === history.lines[0] ? seen.count : 0;

  // Enquanto a mesa está montada, o puxar-para-atualizar da página não recarrega a partida (spec §3.2).
  // As cenas refeitas no sub-projeto 6 moram num chunk à parte: pré-carregado já, para a primeira cena não esperar a rede.
  useEffect(() => {
    void loadScenes();
  }, []);
  // O vídeo do Juízo Final (spec 2026-12-09 §6.2): baixado quando uma Guarda, de qualquer lado, chega ao limite, no corte da janela;
  // de novo quando a janela gira (o outro corte). A pré-carga não repete o que já baixou.
  const cut = useViewportCut();
  const nearFinalJudgment = Math.max(view.self.guard.length, view.opponent.guard.length) >= FINAL_JUDGMENT_PREFETCH_GUARD;
  useEffect(() => {
    if (nearFinalJudgment) prefetchFinalJudgmentVideo(cut, reduced);
  }, [nearFinalJudgment, cut, reduced]);
  useEffect(() => {
    document.documentElement.classList.add('mesa-ativa');
    return () => document.documentElement.classList.remove('mesa-ativa');
  }, []);

  // Equipar (spec §3.5): o que já foi escolhido entra na sua fileira como rascunho, e os totais e a quadra seguem o motor
  // (`draftBoard`). Depois de confirmar, o que foi mandado (o rascunho mais a regra de estouro) fica à vista até a revelação.
  const equipping = view.phase.kind === 'EQUIP';
  const moves = !equipping
    ? []
    : snapshot.equipConfirmed === 'thisPage'
      ? completeDraft(view, snapshot.equipDraft)
      : snapshot.equipConfirmed === 'none'
        ? snapshot.equipDraft
        : [];
  const board = moves.length > 0 ? draftBoard(view, moves) : null;
  // As especiais do Equipar do começo (regras 19): saem da mão e entram nos Bônus e na Guarda como rascunho, até a revelação.
  const specials = equipping && snapshot.equipConfirmed !== 'earlier' ? snapshot.equipSpecials : NO_SPECIALS;
  const withRows = board ? { ...view.self, attackRow: board.attackRow, defenseRow: board.defenseRow } : view.self;
  const self = specials.length > 0 ? { ...withRows, ...draftSpecials(withRows, specials) } : withRows;
  const specialIds = specials.map(equipSpecialId);
  const draftIds = board || specials.length > 0 ? new Set([...moves.map((pick) => pick.cardId), ...specialIds]) : NO_DRAFT;

  // No celular a mesa rola por dentro e a sua fileira pode estar fora da vista: a última carta posta vem para a vista.
  const draftKey = [...moves.map((pick) => `${pick.cardId}:${pick.destination}`), ...specialIds].join(',');
  useEffect(() => {
    if (draftKey === '') return;
    const drafts = document.querySelectorAll('[data-rascunho]');
    drafts[drafts.length - 1]?.scrollIntoView?.({ block: 'nearest' });
  }, [draftKey]);

  // No tutorial, a fileira de que a frase fala fica à vista: as suas a cada Equipar, e a que o J ou a Q aumenta, também quando a opção da
  // carta tocada faz a barra crescer. A rolagem parte do alto, para a sobra do Equipar não esconder o campo dele.
  const guidedRow = hint === undefined || busy ? null : equipping || hint.lit?.button === 'PLAY_Q' ? 'DEF' : hint.lit?.button === 'PLAY_J' ? 'ATK' : null;
  useEffect(() => {
    if (guidedRow === null) return;
    const row = document.querySelector(`[data-fileira="${rowKey(me, guidedRow)}"]`);
    const fields = row?.closest('[data-campos]');
    if (fields) fields.scrollTop = 0;
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [guidedRow, view.round, selectedCardId, me]);

  const ui: TableUi = {
    marked: marks.cards,
    zones: marks.zones,
    targetIds,
    tableTargets,
    locked,
    liveCards,
    barredCards,
    selectedCardId,
    draftIds,
    onSelectCard,
    onExplainCard,
    handNote,
    onCloseNote,
    onSelectTarget,
    handDrag,
    onSeen,
    // Durante as batidas nada convida: os controles estão travados.
    lit: busy ? null : hint?.lit,
    onPickNumeric: hint?.onPickNumeric,
    desolated: snapshot.desolated,
    kept: snapshot.kept,
  };

  const theirs = room?.seats.find((seat) => seat.playerId !== me);
  // A nuvem de pensamento no retrato dele (2026-12-22): a decisão pendente é do oponente, ele está na sala e a mesa está parada; fora do replay.
  const thinking = !replay && !busy && !drawing?.held && theirs?.connected !== false && opponentDeciding(view);
  const names = tableNames(room, me);
  // O relógio: o número mora no placar; "Tempo esgotado", o turno pausado e os anúncios, na faixa do meio.
  // O prazo mostrado é o encurtado pelo giro do Slot (`liveDeadline`); a chave do anúncio e da urgência segue no `state.deadline`.
  const deadline = liveDeadline(snapshot);
  const { face, live } = useClock(deadline, remainingMs, me, state.pausedTurnMs, turnCue(state, snapshot.legal), state.deadline);

  // O chat e a gaveta do histórico, um de cada vez: ela cobriria a conversa no celular.
  const chat = useChat();
  const chatOpen = chat?.open ?? false;
  const [chatWasOpen, setChatWasOpen] = useState(chatOpen);
  if (chatOpen !== chatWasOpen) {
    setChatWasOpen(chatOpen);
    if (chatOpen) setHistoryOpen(false);
  }

  const openHistory = () => {
    chat?.setOpen(false);
    setHistoryOpen(true);
  };
  const closeHistory = () => {
    setHistoryOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <TableUiContext value={ui}>
      <main
        aria-label="Mesa"
        inert={drawing?.held === true}
        data-historico-aberto={historyOpen ? '' : undefined}
        // As cartas do replay são menores no PC: a faixa de baixo dele é mais alta (`--altura-util`, no `styles.css`).
        data-mesa-replay={replay ? '' : undefined}
        className="relative isolate flex h-dvh flex-col overflow-y-auto overflow-x-hidden overscroll-none feltro-voce pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-tinta pc:flex-row pc:justify-center pc:madeira-escura pc:px-[min(7vw,max(0px,calc((100vw-1280px)/2)))]"
      >
        <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
          <defs>
            <filter id="textura-aspera">
              <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" result="ruido" />
              <feDisplacementMap in="SourceGraphic" in2="ruido" scale="2.4" />
            </filter>
          </defs>
        </svg>
        <span
          aria-hidden="true"
          data-grao
          className="grao pointer-events-none absolute inset-0 -z-10 opacity-20 pc:hidden"
        />
        <h1 ref={titleRef} tabIndex={-1} className="sr-only">
          Mesa da partida
        </h1>

        {/* A mesa toma a largura (o histórico é gaveta: decisoes.md 2026-11-26 (8), D1), até 1600 px, dentro da moldura (decisoes.md 2026-11-27
            (3) e (5)): no PC, até 7% da tela de madeira escura de cada lado, e só o que sobra acima de 1280 px (a coluna dos botões, 30%,
            precisa de ~366 px para o Confirmar entre os selos); e só o contorno fino de tinta na borda da mesa (o filete de madeira de 6 px
            saiu: decisoes.md 2026-12-02 (28)). */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col pc:flex-[0_1_1600px] pc:shadow-[0_0_0_2px_var(--color-tinta)]">
          <Banners snapshot={snapshot} remainingMs={remainingMs} />
          {/* O placar de luta fica sempre à vista, fora da rolagem dos campos (sub-projeto 6 §3). */}
          <div className="relative flex-none">
            <FightHud
              view={view}
              names={names}
              face={face}
              deadline={deadline}
              keyDeadline={state.deadline}
              thinking={thinking}
              replay={replay}
              drawing={drawing?.held === true}
              opponentTitle={training !== undefined && !tutorial ? botTitle(names.opponent, training) : undefined}
            />
          </div>
          {/* Em telas baixas os campos e a faixa rolam por dentro; a mão e a barra de ação ficam sempre à vista, e a sua vez (o foco
              no painel de baixo) não rola nada. No PC eles não crescem além do que pedem (a sobra fica com a mão e a barra). O `layoutScroll` diz ao Motion que este contêiner rola: sem ele, a rolagem
              (a da cena até a fileira atingida, a da sua vez de atacar) parecia mudança de lugar de toda carta, e o Motion animava cada
              uma de volta, pela thread principal, a cada quadro (o conserto da Devastação no celular, 2026-11-14). */}
          <m.div
            layoutScroll
            data-campos
            className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-none pc:flex-initial [&>*]:flex-none"
          >
            {/* A liderança (bloco C, ponto 13): as fileiras dos dois campos informam os totais num armazém só (não põe nó no DOM). */}
            <LeadProvider>
            {/* Cada campo veste a aparência do dono (decks e raças, fatia 2): o `LookZone` não põe nó no DOM. */}
            <LookZone owner={view.opponent.id}>
            <PlayerField
              side="opponent"
              view={view}
              player={view.opponent}
              name={names.opponent}
              away={theirs?.connected === false}
              equip={equipping ? equipOpponentText(view.opponent.pendingCount, view.opponent.equipSubmitted, equipIsAutomaticByCount(view.config, view.round, view.opponent.pendingCount, view.opponent.handCount)) : undefined}
              thinking={thinking}
              tool={
                <div className="flex items-center gap-2">
                  <HistoryButton
                    panelId={panelId}
                    open={historyOpen}
                    count={newLineCount(history, marksBaseSeq, seenCount)}
                    onToggle={historyOpen ? closeHistory : openHistory}
                    buttonRef={toggleRef}
                  />
                  {onOpenMenu ? <MenuButton onClick={onOpenMenu} tone="papel" /> : null}
                </div>
              }
              talk={<ChatTalk place="mesa" />}
            />
            </LookZone>
            <CenterBand
              view={view}
              names={names}
              face={face}
              live={live}
              training={training}
              replay={replay}
              tutorial={tutorial}
              onOpenGraveyard={onOpenGraveyard}
              guide={pc ? undefined : corner}
            />
            <LookZone owner={self.id}>
              <PlayerField side="self" view={view} player={self} name={names.self} />
            </LookZone>
            </LeadProvider>
          </m.div>
          {/* No PC, três colunas (decisoes.md 2026-11-27 (2)): 35% a mão de especiais; os outros 65% são da barra ou do painel da fase, que se
              dividem em 35 | 30 (as numéricas ou o que informa, e os botões). Cada conteúdo centrado na sua coluna. Os 8 px embaixo (`pc:pb-2`)
              são a folga do que desce além da caixa: a carta sem jogada (8 px), o fio de ouro da que joga (4 px, e ele respira), a faísca do
              Atacar armado e o afundar do carimbo. Quando os campos rolam por dentro, esta faixa fica no mínimo, colada no pé da tela; sem a
              folga, esse movimento contava como rolagem do `<main>`, e a barra de rolagem piscava no ritmo da respiração das cartas. */}
          <div data-faixa-baixo className="relative flex flex-none flex-col pb-[env(safe-area-inset-bottom)] pc:grid pc:flex-1 pc:grid-cols-[35fr_65fr] pc:content-center pc:items-center pc:px-6 pc:pb-2 pc:text-papel">
            {/* A consulta de ataques especiais no PC: no canto de cima da faixa, por cima dela (abaixo do PC ela mora no trilho). */}
            {pc && corner ? <div className="absolute left-4 top-3 z-10">{corner}</div> : null}
            {hint?.panel}
            <Hand cards={self.hand} />
            {actionBar ? (
              <div
                // Os pingos do carimbo (bloco D do playtest, ponto 5): um ouvinte só, aqui, para todos os carimbos da barra e dos painéis.
                onPointerUp={reduced ? undefined : stampInk}
                className="madeira-escura px-3 pb-3.5 pt-2.5 text-papel pc:min-w-0 pc:bg-none pc:px-0 pc:pb-0 pc:pt-0"
              >
                {actionBar}
              </div>
            ) : null}
          </div>
        </div>

        <HistoryPanel
          id={panelId}
          open={historyOpen}
          onClose={closeHistory}
          lines={history.lines}
          baseSeq={marksBaseSeq}
          footer={room ? <RoomFooter room={room} me={me} names={names} /> : null}
        />
        <ChatBalloon anchor='[data-retrato="oponente"]' />
        {holding ? <InspectHoldBar hold={holding} /> : null}
        <InspectCard target={inspected} onClose={() => setInspected(null)} />
      </main>
    </TableUiContext>
  );
}

function RoomFooter({
  room,
  me,
  names,
}: {
  room: NonNullable<SessionSnapshot['room']>;
  me: PlayerId;
  names: TableNames;
}) {
  return (
    <>
      <p>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em]">Sala</span>{' '}
        <span data-numero className="font-texto font-bold tabular-nums">
          {room.code}
        </span>
      </p>
      <p>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em]">Placar</span>{' '}
        <span data-numero className="font-texto tabular-nums">
          {scoreText(room.score, me, names)}
        </span>
      </p>
    </>
  );
}
