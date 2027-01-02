// A mesa jogável (spec §1.5, §3.4 a §3.8, §7): liga a `Table` (só vista) à `Session`. Em cada fase o painel de baixo é um:
// a barra de ação (fase principal e janela de reação), o painel do Equipar carta a carta ou a escolha da ordem.
//
// Na barra, guarda a escolha da mão em estado local, `{ época, carta, jogada }`, e monta as jogadas de `tablePlays` com a
// MESMA `view` e a lista legal do último `state` (`snapshot.legal`). A escolha só vale na época em que foi feita e enquanto
// a carta estiver na mão; a jogada escolhida é sempre reencontrada pela chave nas jogadas do `state` atual, nunca guardada
// (o `make` dela fecha sobre a `view` velha). O envio é `session.play(...)`, sem `await`, e só sai se a jogada ainda é
// legal pelo papel (`isLegal`, a última linha de defesa).
//
// Controles desligados (`locked`): jogada em voo (`pending`), conexão caída (`reconnecting`, spec §6.2), prazo do jogador
// esgotado até chegar o `state` seguinte (spec §3.8) e batidas em curso (`useBoardBusy`, spec §4.1: no máximo ~1 s quando
// há uma decisão esperando; um toque na mesa ou Esc termina as batidas).
//
// Teclado e foco (spec §7): quando chega o `state` da sua vez (época nova), o foco vai para o painel, sem roubar de um
// campo de texto nem de um diálogo aberto. Escolher uma carta leva o foco à primeira jogada, e escolher uma jogada com
// alvo, ao primeiro alvo. Esc ou Cancelar devolvem o foco à carta que abriu a escolha. Não há atalhos de uma tecla. O foco
// que a própria mesa move não conta como interação do jogador (não cancela a ordem automática nem aponta/apaga marcas).
//
// Arrastar (fatia 5): soltar uma carta da mão numa zona (`data-soltar`) passa pelo mesmo caminho do toque. A zona com uma jogada só
// manda pelo `send` (com o `isLegal` de sempre, contra a lista do último `state`); com mais de uma, escolhe a carta e a barra mostra
// as jogadas, como o toque; fora de zona, nada. O gesto fica desligado com os mesmos controles (`locked`). No Equipar, o painel liga
// a soltura ao mesmo `onChoose` dos botões.
//
// Fora da sua vez (Equipar, escolha da ordem, vez do oponente), tocar uma carta da mão não escolhe nada: o balão sobre a mão diz por
// que ela não tem jogada agora (B2, o motivo é do motor: `noPlayReason`) e some sozinho depois do tempo de leitura, ou com outro toque
// na mesma carta. Depois do passe, e no fim da partida, a mão fica só de vista.
import { noPlayReason, stealPreview, type EquipSpecial, type PlayerId, type SpecialCard } from '@coringa/engine';
import { DEFAULT_LOOK, SLOT_BOT_WAIT_MS, SLOT_WAIT_MS, type Deadline, type PlayerAction, type StateMessage, type XpTable } from '@coringa/protocol';
import { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { navigate } from '../../app/router.ts';
import { isNoReplyReaction, isPassOnlyReaction } from '../../model/automation.ts';
import { cardBalloonText } from '../../model/blocked-copy.ts';
import { GAME_NOT_SAVED_TEXT, isRowZone, LOOK_ROOM_FIXED, noPlaysText, REVIEW_INVITE_TEXT, stealEffectText } from '../../model/copy.ts';
import { playDropZones, resolvePlayDrop, type DropKey } from '../../model/drag.ts';
import { rowKey } from '../../model/effects.ts';
import type { GameXp } from '../../model/game-xp.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import type { PastLooks } from '../../model/past-games.ts';
import { isLegal, liveHandIds, tablePlays, type CardPlay } from '../../model/plays.ts';
import { openingAccepts, openingSpecialIds, WILD_ROLES } from '../../model/equip.ts';
import { pileFor } from '../../model/pile.ts';
import { readingMs } from '../../model/reading.ts';
import { liveDeadline, type Session, type SessionSnapshot } from '../../model/session.ts';
import { introSkipped, type KeyValueStore, type Prefs } from '../../model/storage.ts';
import { useKeep } from '../account-context.ts';
import { MedalList } from '../achievements/MedalList.tsx';
import { useAnim, useBoardBusy } from '../anim/context.ts';
import { Stage } from '../anim/Stage.tsx';
import { LooksProvider } from '../cards/LooksProvider.tsx';
import { useReducedMotion } from '../anim/useReducedMotion.ts';
import { useSound } from '../sound-context.ts';
import { useSession } from '../useSession.ts';
import { loadedDraw } from '../draw/draw-loader.ts';
import { IntroBoundary } from '../intro/IntroBoundary.tsx';
import { ActionBar } from './ActionBar.tsx';
import { EndPanel } from './EndPanel.tsx';
import { EquipPanel } from './EquipPanel.tsx';
import { ExtraDrawPanel } from './ExtraDrawPanel.tsx';
import { GameFriend } from './GameFriend.tsx';
import { GameMenu } from './GameMenu.tsx';
import { GraveyardDialog, type GraveyardMode } from './GraveyardDialog.tsx';
import { MatchMusic } from './MatchMusic.tsx';
import { PC_QUERY } from './History.tsx';
import { tableNames } from './labels.ts';
import { currentTip, openTip } from './mark-tip.ts';
import { OrderPanel } from './OrderPanel.tsx';
import { LuckPanel } from './LuckPanel.tsx';
import { ResurrectionPanel } from './ResurrectionPanel.tsx';
import { Table, type TableHint } from './Table.tsx';
import { useDeadlineExpired } from './useClock.ts';
import { useConcedeWarning } from './useConcedeWarning.tsx';
import { useGameFriend } from './useGameFriend.ts';
import { useGameXp } from './useGameXp.ts';
import { useLeaveMatch } from './useLeaveMatch.ts';
import { useMatchStory } from './useMatchStory.ts';
import { useRecordPastGame } from './useRecordPastGame.ts';
import { useTrainingXp } from './useTrainingXp.ts';
import { useTableLooks, type TableLooksMode } from './useTableLooks.ts';
import { XpResult } from './XpResult.tsx';

export interface PlayTableProps {
  session: Session;
  /** Onde o menu grava as preferências (`coringa:prefs`). Sem ele, elas valem só nesta sessão. */
  store?: KeyValueStore;
  /** O link da sala, para "Copiar link da sala" no menu. Sem ele (treino) o botão não existe. */
  inviteLink?: string;
  /** Busca a versão publicada ao abrir o menu. Tem que ser estável entre renderizações; sem ele a linha não existe. */
  loadVersion?: () => Promise<string | null>;
  /** Quanto vale cada fim, para dizer ao convidado o que a partida valeria. Tem que ser estável; sem ele (treino) nada é dito. */
  loadXpTable?: () => Promise<XpTable | null>;
  /**
   * O botão do painel de fim que leva a outra partida; recebe por quanto a pessoa perdia na partida que virou (`null` sem virada). Sem ele o
   * botão não existe.
   */
  onNewRoom?: (comeback: number | null) => void;
  /** O rótulo desse botão (padrão "Desafiar outro amigo"); o tutorial diz "Voltar ao início". */
  newRoomLabel?: string;
  /** "Voltar ao início" no painel de fim, para quem o botão acima leva a outro lugar. */
  onHome?: () => void;
  /** Treino contra o bot, e o nível dele (spec §2.6): a faixa central e o menu dizem o nível, a faixa diz que não há relógio, e a vez do jogador é anunciada sem prazo. */
  training?: TrainingLevel;
  /** "Sair do treino", no menu da partida. Sem ele o item não existe. */
  onExit?: () => void;
  /** O aviso da confirmação de Desistir (padrão: perder por W.O.); o treino não tem W.O. */
  concedeWarning?: string;
  /** O tutorial: um treino guiado. A faixa central e o menu dizem "Tutorial" no lugar do nível do bot. Vale com `training`. */
  tutorial?: true;
  /** A dica do tutorial (o painel e o que ela acende): a mesa a põe acima da mão. */
  hint?: TableHint;
  /** Uma nota dentro do painel de fim (o tutorial põe aqui a dica do fim: o diálogo é modal e deixa o resto da página inerte). */
  endNote?: ReactNode;
}

/**
 * A aparência se escolhe só no treino fora do tutorial (F1); no resto, o menu não mostra o seletor (online, a aparência é a do assento, e o
 * tutorial fica em cordel).
 */
const chosenLook = ({ training, tutorial }: Pick<PlayTableProps, 'training' | 'tutorial'>): boolean => training !== undefined && !tutorial;

/** De onde vêm as aparências da mesa: o treino fora do tutorial, a sala online (sem `training`) ou nenhuma (o tutorial). */
function looksMode({ training, tutorial }: Pick<PlayTableProps, 'training' | 'tutorial'>): TableLooksMode {
  if (training === undefined) return 'online';
  return tutorial ? 'none' : 'training';
}

/** Online, os dois Slots esperam o GIRAR de quem joga (o servidor conta o mesmo). */
const onlineSlotAuto = (): number => SLOT_WAIT_MS;

export function PlayTable(props: PlayTableProps) {
  const { session } = props;
  const snapshot = useSession(session);
  const reducedMotion = useReducedMotion(snapshot.prefs.reduceMotion);
  // Enquanto a mesa está aberta, o som segue a preferência da sessão (a que o menu muda e o armazenamento guarda).
  const sound = useSound();
  const soundOn = snapshot.prefs.sound;
  useEffect(() => {
    sound.setEnabled(soundOn);
  }, [sound, soundOn]);
  const musicOn = snapshot.prefs.music;
  useEffect(() => {
    sound.setMusicEnabled(musicOn);
  }, [sound, musicOn]);
  const musicVolume = snapshot.prefs.musicVolume;
  useEffect(() => {
    sound.setMusicVolume(musicVolume);
  }, [sound, musicVolume]);
  const view = snapshot.state?.view;
  // O seu giro do Slot vai ao servidor (o replay não monta a `PlayTable`: lá não há GIRAR).
  const spin = useCallback((seq: number, slot: number) => session.spin(seq, slot), [session]);
  // A espera do GIRAR: online, a de quem joga para os dois; no treino, o Slot do Bot gira em 1 s (a folga da `LocalRoom` conta o mesmo).
  const me = view?.me;
  const trainingAuto = useCallback((owner: PlayerId) => (owner === me ? SLOT_WAIT_MS : SLOT_BOT_WAIT_MS), [me]);
  const slotAutoMs = props.training === undefined ? onlineSlotAuto : trainingAuto;
  const table = useTableLooks(looksMode(props), snapshot.prefs.look ?? DEFAULT_LOOK, snapshot.room?.seats, view?.me, view?.opponent.id);
  // Sem `state` ainda não há o que desenhar.
  if (snapshot.state === null) return null;
  const forcedReaction = isPassOnlyReaction(snapshot.state.view, snapshot.legal);
  // Sem resposta possível (com ou sem carta na mão), a janela não convida a reagir: a batida "Você pode reagir" sai.
  const noReply = isNoReplyReaction(snapshot.state.view, snapshot.legal);
  return (
    // A aparência das cartas: no treino, a sua no seu lado e no que é seu (a mão, o Equipar, o cemitério), e a do bot no lado dele (fatia
    // 2); online, a de cada assento (fatia 3); o tutorial fica em cordel. Um provedor só, em volta do palco inteiro: o momento da especial
    // e as cópias das cenas ficam no `LookZone` de quem a cena fala.
    <LooksProvider look={table?.mine ?? DEFAULT_LOOK} owners={table?.owners}>
      {/* Online (sem `training`, que o tutorial também passa), a sua especial espera o momento que o oponente vê (decisoes.md 2026-11-03 (5), A9a). */}
      <Stage snapshot={snapshot} reducedMotion={reducedMotion} online={props.training === undefined} skipForcedReaction={noReply} slotAutoMs={slotAutoMs} onSpin={spin}>
        <PlayTableView {...props} snapshot={snapshot} state={snapshot.state} forcedReaction={forcedReaction} looks={table?.recorded} />
      </Stage>
    </LooksProvider>
  );
}

interface Selection {
  epoch: number;
  cardId: string;
  /** `CardPlay.key` da jogada que pede alvo; `null` enquanto só a carta foi escolhida. */
  playKey: string | null;
}

const noop = (): void => undefined;
/** Nenhuma carta da mão joga (depois do passe). */
const NO_LIVE: ReadonlySet<string> = new Set();

/** Campo onde se digita: o foco que a mesa nunca rouba. */
function isTextEntry(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLInputElement;
}

/** As teclas com que o próprio jogador rola os campos. */
const SCROLL_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/** O elemento está inteiro na janela dos campos (o contêiner que rola por dentro, `data-campos`), com 1 px de folga. */
function insideFields(el: Element): boolean {
  const fields = el.closest('[data-campos]');
  if (!fields) return true;
  const box = el.getBoundingClientRect();
  const port = fields.getBoundingClientRect();
  return box.top >= port.top - 1 && box.bottom <= port.bottom + 1;
}

/** O botão da carta da mão com esse id, ou `null` se ela já saiu da mão. */
function handButton(id: string | null): HTMLElement | null {
  if (id === null) return null;
  const el = [...document.querySelectorAll<HTMLElement>('[data-card-id]')].find((candidate) => candidate.dataset.cardId === id);
  return el instanceof HTMLButtonElement ? el : null;
}

interface ViewProps extends PlayTableProps {
  snapshot: SessionSnapshot;
  state: StateMessage;
  forcedReaction: boolean;
  /** As aparências que a partida guardada leva (só o treino fora do tutorial). */
  looks: PastLooks | undefined;
}

function PlayTableView({
  session,
  snapshot,
  state,
  forcedReaction,
  store,
  inviteLink,
  loadVersion,
  loadXpTable,
  onNewRoom,
  newRoomLabel,
  onHome,
  training,
  onExit,
  concedeWarning,
  tutorial,
  hint,
  endNote,
  looks,
}: ViewProps) {
  const { view } = state;
  const sound = useSound();
  const { legal, pending, room } = snapshot;
  const phase = view.phase.kind;
  const names = tableNames(room, view.me);
  const remainingMs = useCallback((deadline: Deadline) => session.remainingMs(deadline), [session]);
  // O prazo encurtado pelo giro do Slot vence antes: a mesa trava no prazo de verdade.
  const timedOut = useDeadlineExpired(liveDeadline(snapshot), remainingMs);
  const busy = useBoardBusy();
  // O sorteio da iniciativa (`ui/draw/`), por cima da mesa que acabou de nascer: ela fica travada até a espada cravar no retrato. Sem o pedaço
  // da cena, ou com a aba escondida, a mesa abre direto, com a espada já no lugar.
  const [skipsDraw] = useState(() => document.hidden || (store !== undefined && introSkipped(store)));
  const draw = snapshot.drawing && !skipsDraw ? loadedDraw() : null;
  const drawing = draw !== null;
  useEffect(() => {
    if (snapshot.drawing && !drawing) session.endDrawing();
  }, [snapshot.drawing, drawing, session]);
  const endDrawing = useCallback(() => session.endDrawing(), [session]);
  const locked = pending || snapshot.choiceHeld || snapshot.status === 'reconnecting' || timedOut || busy || drawing;
  // O painel de fim (spec §2.5) só vem com a sala em FINISHED e a mesa quieta: não cobre o golpe final nem a cena da Exódia.
  const outcome = room?.status === 'FINISHED' ? room.outcome : undefined;
  const showEnd = room !== null && outcome !== undefined && !busy;
  const story = useMatchStory(snapshot.replay, outcome, view.me, names);
  // A partida terminada vai para a conta assim que a sala vira FINISHED; com o replay (o treino já o traz, e online ele é
  // acrescentado quando chega), o painel oferece "Rever a partida". O convidado vê o convite para entrar.
  const { game: pastGame, guest, failed: notSaved } = useRecordPastGame(snapshot, view, names, training, looks);
  const onlineXp = useGameXp(snapshot, { me: view.me, store, loadTable: loadXpTable, training: training !== undefined });
  // O tutorial também é um treino para a mesa, mas não vale XP.
  const trainingXp = useTrainingXp(snapshot, { me: view.me, level: tutorial ? undefined : training, gameId: pastGame?.id ?? null });
  const gameXp = onlineXp ?? trainingXp;
  // Depois do registro da partida: a saída espera por ele.
  const leaveMatch = useLeaveMatch(session, snapshot, training !== undefined);
  const gameFriend = useGameFriend(snapshot, { me: view.me, store, training: training !== undefined });
  // De que XP é a lista de medalhas aberta: ela não passa para a partida seguinte, nem para outra conta.
  const [medalsOf, setMedalsOf] = useState<GameXp | null>(null);

  // A barra existe nas fases de jogada; o Equipar e a escolha da ordem têm painéis próprios.
  const barPhase = phase === 'ATTACK_MAIN' || phase === 'REACTION';
  const acting = barPhase && legal.length > 0 && !forcedReaction;
  const equipping = phase === 'EQUIP' && snapshot.equipConfirmed === 'none' && legal.some((a) => a.type === 'EQUIP');
  const ordering = phase === 'ORDER_CHOICE' && legal.some((a) => a.type === 'CHOOSE_ORDER');
  // A janela da Ressurreição (ponto 16): é a sua quando a lista legal tem o passe (guardar) e a Ressurreição.
  const resurrecting = phase === 'RESURRECTION' && legal.some((a) => a.type === 'PASS');
  // A especial que o Slot da Sorte sorteou, ou a carta da Compra extra, que pede escolha: é a sua quando a lista legal a traz.
  const luckChoosing = phase === 'LUCK_SLOT' && legal.some((a) => a.type === 'USE_LUCK_SPECIAL' || a.type === 'PLACE_EXTRA');
  const plays = useMemo(() => tablePlays(view, legal), [view, legal]);

  const [selection, setSelection] = useState<Selection | null>(null);
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [graveyardChoice, setGraveyardChoice] = useState<{ mode: GraveyardMode; epoch: number } | null>(null);
  // A pilha travada não abre para ver (só o balão explica): a consulta aberta fecha quando a trava chega, ajustada no próprio render.
  const pile = pileFor(view);
  const graveyardBlocked = pile.blockedThrough !== undefined;
  if (graveyardBlocked && graveyardChoice?.mode === 'view') setGraveyardChoice(null);
  const graveyard = graveyardChoice?.mode === 'view' ? 'view' : graveyardChoice?.epoch === state.epoch ? graveyardChoice.mode : null;
  const openGraveyard = (mode: GraveyardMode) => {
    if (mode !== 'view' || !graveyardBlocked) setGraveyardChoice({ mode, epoch: state.epoch });
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const xpWarning = useConcedeWarning(snapshot, { me: view.me, store, menuOpen, training: training !== undefined });
  // A escolha da especial do Slot abre sozinha, uma vez por época, e só com a mesa quieta: `locked` inclui a cena do sorteio (`busy`), então
  // ela não aparece por cima do giro. Chega por cima de um menu aberto, como o painel de fim: o menu sai, para ficar um diálogo só.
  // Fechada, o painel a reabre.
  const luckKey = view.phase.kind === 'LUCK_SLOT' ? `${state.epoch}:${view.phase.card.id}` : null;
  const [luckOpenedKey, setLuckOpenedKey] = useState<string | null>(null);
  if (luckChoosing && !locked && luckOpenedKey !== luckKey) {
    setLuckOpenedKey(luckKey);
    setMenuOpen(false);
    setGraveyardChoice({ mode: 'luck', epoch: state.epoch });
  }
  // O painel de fim chega sozinho (a partida acabou) por cima de um menu que estava aberto: o menu sai, para ficar um diálogo
  // só (o Esc recolheria o painel e deixaria o menu para trás). Só a chegada conta; depois de recolher o painel, o menu abre.
  const [endShown, setEndShown] = useState(showEnd);
  if (showEnd !== endShown) {
    setEndShown(showEnd);
    if (showEnd) setMenuOpen(false);
  }
  /** Época em que o jogador mandou o PASS: o servidor segura o passe e recusa o resto da janela. */
  const [passedEpoch, setPassedEpoch] = useState<number | null>(null);
  /** O painel de baixo (barra, Equipar ou ordem), para a mesa levar o foco a ele quando chega a sua vez. */
  const barRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Foco movido pela própria mesa: não conta como interação do jogador. */
  const programmatic = useRef(false);
  const closedByPick = useRef(false);

  // A escolha vale numa época só e enquanto a carta estiver na mão; a jogada, enquanto ainda for legal.
  const card: SpecialCard | null =
    selection !== null && selection.epoch === state.epoch
      ? (view.self.hand.find((c) => c.id === selection.cardId) ?? null)
      : null;
  const cardPlays = card ? (plays.byCard.get(card.id) ?? []) : [];
  const play = card && selection?.playKey ? (cardPlays.find((p) => p.key === selection.playKey) ?? null) : null;
  const cardId = card?.id ?? null;
  const playKey = play?.key ?? null;
  const hasTargets = play?.targets != null;
  // O Roubo escolhe o alvo só na mesa (decisoes.md 2026-12-01 (11)): as numéricas das fileiras do oponente, sem lista na barra.
  const tableOnly = !!play?.targets?.some((t) => isRowZone(t.zone));
  // Depois do passe (manual, ou o automático) o servidor recusa o resto da janela: a mão não escolhe mais.
  const passed = phase === 'REACTION' && (passedEpoch === state.epoch || snapshot.notice?.kind === 'autoPass');
  // A mão que diz o que joga agora (bloco A dos pontos do playtest, ponto 2): da lista legal, não do `locked` das batidas. Depois do passe
  // a lista ainda traz a Armadilha, mas o servidor segura o passe e a mão não escolhe: todas apagam. No fim da partida, nenhuma.
  // As especiais que o toque põe no Equipar do começo (regras 19): as da mão que a regra ainda aceita. Elas respiram como as que jogam.
  const openingIds = useMemo(
    () => (equipping ? openingSpecialIds(view, legal, snapshot.equipSpecials) : NO_LIVE),
    [equipping, view, legal, snapshot.equipSpecials],
  );
  /** O Selvagem tocado no Equipar do começo (regras 26): o painel mostra os dois papéis, e a vaga já ocupada fica barrada. */
  const openingWildId = equipping && card?.kind === 'WILD' && openingIds.has(card.id) ? card.id : null;
  const wildRoles = useMemo(
    () =>
      openingWildId === null
        ? null
        : WILD_ROLES.map((as) => ({ as, fits: openingAccepts(view, legal, snapshot.equipSpecials, { cardId: openingWildId, wildAs: as }) })),
    [openingWildId, view, legal, snapshot.equipSpecials],
  );
  const liveCards = useMemo(
    () =>
      phase === 'GAME_OVER' ? null : passed ? NO_LIVE : openingIds.size > 0 ? new Set([...liveHandIds(view, legal, plays), ...openingIds]) : liveHandIds(view, legal, plays),
    [phase, passed, view, legal, plays, openingIds],
  );

  const moveFocus = useCallback((el: HTMLElement | null, options?: FocusOptions) => {
    if (!el) return;
    programmatic.current = true;
    try {
      el.focus(options);
    } finally {
      programmatic.current = false;
    }
  }, []);
  const focusBar = useCallback(() => moveFocus(barRef.current ?? titleRef.current), [moveFocus]);
  /** Esc e Cancelar: o foco volta à carta da mão que abriu a escolha; se ela já saiu, à barra. */
  const focusCard = useCallback((id: string | null) => moveFocus(handButton(id) ?? barRef.current), [moveFocus]);

  // Um pulo, ou um `state` novo no meio das batidas, remonta as cartas que a linha do tempo velha mexia (`anim.remounted`), e o
  // foco que uma delas tinha cai no corpo da página. Ele volta para ela (ou para o painel de baixo, se ela deixou de ser
  // botão) pelo mesmo `moveFocus` da mesa, então não conta como interação do jogador: não cancela a ordem automática nem
  // apaga a marca "novo". Só vale para as cartas remontadas por ESTE encerramento, só se o foco foi mesmo perdido, e sem
  // rolar a mesa. O foco que o jogador tirou da carta (a carta ainda na página) apaga o registro: nada a devolver depois.
  const anim = useAnim();
  const focusedCard = useRef<string | null>(null);
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-card-id]') : null;
      focusedCard.current = card?.dataset.cardId ?? null;
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.isConnected) focusedCard.current = null;
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  const restoredSerial = useRef(anim.remounted.serial);
  useLayoutEffect(() => {
    if (restoredSerial.current === anim.remounted.serial) return;
    restoredSerial.current = anim.remounted.serial;
    const id = focusedCard.current;
    if (id === null || !anim.remounted.ids.has(id)) return;
    focusedCard.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    moveFocus(handButton(id) ?? barRef.current, { preventScroll: true });
  }, [anim.remounted, moveFocus]);

  const clear = useCallback(() => {
    setSelection(null);
    setPointedId(null);
  }, []);

  /** Manda a jogada e leva o foco à barra (a carta em que ele estava vai sumir), salvo se `refocus` for falso. */
  const send = (action: PlayerAction, refocus = true) => {
    if (locked) return;
    // A última linha de defesa: a jogada ainda vale pelo papel na lista legal deste `state`.
    if (!isLegal(action, legal, view)) return;
    clear();
    if (refocus) focusBar();
    const isPass = action.type === 'PASS';
    if (isPass) setPassedEpoch(state.epoch);
    // Um passe recusado (devagar, regra) devolve os controles; as recusas "esperar o state" mantêm o passe.
    void session.play(action).then(
      () => {
        const notice = session.snapshot().notice;
        if (isPass && (notice?.kind === 'rate' || notice?.kind === 'rule')) setPassedEpoch(null);
      },
      () => {
        if (isPass) setPassedEpoch(null);
      },
    );
  };

  // As barradas por regra (a lista do motor): depois do passe e no fim, nenhuma, como as que jogam. Fora da sua vez de jogar na rodada de
  // Ataque (o turno dele e a janela de reação dele) também nenhuma: a mão inteira fica no cadeado e o toque só explica (autor, 2026-12-16).
  const waiting = barPhase && !acting;
  const barredCards = useMemo<ReadonlySet<string>>(
    () => (phase === 'GAME_OVER' || passed || waiting ? NO_LIVE : new Set(plays.blockedByCard.keys())),
    [phase, passed, waiting, plays],
  );

  // O balão do motivo (B2): vale na época em que a carta foi tocada, enquanto ela estiver na mão e sem jogada.
  const [explained, setExplained] = useState<{ epoch: number; cardId: string } | null>(null);
  const explainedCard =
    explained !== null && explained.epoch === state.epoch
      ? (view.self.hand.find((c) => c.id === explained.cardId && !liveCards?.has(c.id)) ?? null)
      : null;
  const reason = explainedCard ? noPlayReason(view, explainedCard) : null;
  const handNote = explainedCard
    ? {
        cardId: explainedCard.id,
        text: noPlaysText(explainedCard, reason, names.opponent, view.config.buffLimit),
        balloon: cardBalloonText(explainedCard, reason, names.opponent, view.config.buffLimit),
      }
    : null;
  const noteText = handNote?.text ?? null;
  useEffect(() => {
    if (noteText === null) return;
    const timer = setTimeout(() => setExplained(null), readingMs(noteText));
    return () => clearTimeout(timer);
  }, [noteText, explained]);
  const explainCard = (id: string) => {
    if (locked) return;
    setExplained(explainedCard?.id === id ? null : { epoch: state.epoch, cardId: id });
  };
  const explaining = !acting && !passed && !forcedReaction && phase !== 'GAME_OVER';

  const selectCard = (id: string) => {
    if (locked || passed) return;
    // A carta parada (nem joga, nem é barrada) não se escolhe: o toque explica, e a escolha de agora fica.
    if (liveCards !== null && !liveCards.has(id) && !barredCards.has(id)) {
      explainCard(id);
      return;
    }
    setPointedId(null);
    setSelection(cardId === id ? null : { epoch: state.epoch, cardId: id, playKey: null });
  };

  /** Põe a especial na mesa como rascunho (o foco segue no painel, que o leva ao passo seguinte). */
  const addSpecial = (special: EquipSpecial) => {
    if (locked) return;
    clear();
    session.equipAddSpecial(special);
  };

  /**
   * No Equipar do começo (regras 19), o toque numa J, Q ou K que cabe a põe na mesa como rascunho; no Selvagem (regras 26), abre a escolha do papel
   * no painel (outro toque a fecha); nas outras, explica.
   */
  const equipSpecial = (id: string) => {
    if (locked) return;
    if (!openingIds.has(id)) explainCard(id);
    else if (view.self.hand.find((c) => c.id === id)?.kind === 'WILD') setSelection(cardId === id ? null : { epoch: state.epoch, cardId: id, playKey: null });
    else addSpecial(id);
  };

  /** A soltura de uma carta da mão (as zonas e a lista legal são as do último `state`, lidas na hora da soltura). */
  const dropCard = (id: string, key: DropKey | null) => {
    if (key === null || locked || passed) return;
    const outcome = resolvePlayDrop(playDropZones(id, plays).get(key));
    if (outcome === null) return;
    if (outcome.kind === 'send') {
      send(outcome.action);
      return;
    }
    // Mais de uma jogada na zona: escolhe a carta e a barra lista as jogadas, como o toque. Não alterna: soltar a carta que já estava
    // escolhida a mantém escolhida.
    setPointedId(null);
    setSelection({ epoch: state.epoch, cardId: id, playKey: null });
  };

  const choosePlay = (option: CardPlay) => {
    if (locked || card === null) return;
    if (option.targets === null) send(option.make());
    else setSelection({ epoch: state.epoch, cardId: card.id, playKey: option.key });
  };

  const chooseTarget = (targetId: string) => {
    if (play) send(play.make(targetId));
  };

  const cancel = () => {
    const id = cardId;
    clear();
    focusCard(id);
  };

  // Esc cancela a escolha (e só ela). O ouvinte é do documento: depois de escolher, o foco pode estar no corpo da página.
  // O Esc já tratado por um diálogo ou pela gaveta do histórico (`defaultPrevented`) não chega a cancelar nada.
  useEffect(() => {
    if (cardId === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      clear();
      focusCard(cardId);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [cardId, clear, focusCard]);

  // Escolher a carta leva o foco à primeira jogada; escolher uma jogada com alvo, ao primeiro alvo: o da lista da barra ou, no Roubo, a
  // primeira numérica-alvo na mesa (o foco também a traz à vista nos campos que rolam).
  useEffect(() => {
    if (cardId === null) return;
    if (tableOnly) {
      moveFocus(document.querySelector<HTMLElement>('[data-campos] [data-alvo]'));
      return;
    }
    const step = hasTargets ? 'targets' : 'plays';
    // O foco não para numa barrada (abriria a explicação sozinho): sem jogada que valha, vai ao Cancelar.
    const bar = barRef.current;
    const target = bar?.querySelector<HTMLElement>(`[data-step="${step}"] button:not(:disabled):not([aria-disabled])`);
    moveFocus(target ?? bar?.querySelector<HTMLElement>('[data-cancelar]') ?? null);
  }, [cardId, playKey, hasTargets, tableOnly, moveFocus]);

  // O `state` de uma época nova fecha a explicação de um botão barrado: o motivo pode já não ser o mesmo.
  useEffect(() => {
    if (currentTip()?.startsWith('barrado-')) openTip(null);
  }, [state.epoch]);

  // Chegou a sua vez de jogar (época nova): o foco vai para o painel, sem roubar de quem digita ou de um diálogo. Na revanche
  // o `state` novo pode chegar antes de o painel de fim sair: quando ele sai (`showEnd`), a vez conta de novo.
  const turnEpoch = acting || equipping || ordering || resurrecting || plays.extraDraw ? state.epoch : null;
  useEffect(() => {
    if (turnEpoch === null || drawing) return;
    if (document.querySelector('dialog[open]') || isTextEntry(document.activeElement)) return;
    focusBar();
  }, [turnEpoch, showEnd, drawing, focusBar]);

  // No celular e no tablet os campos rolam por dentro (spec §3.2) e não cabem numa tela baixa. Na sua vez de atacar, depois de as
  // batidas pararem (o mesmo `state` pode trazer o ataque do oponente, e a sua vida e a sua Defesa precisam ficar à vista enquanto
  // o dano conta), se a sua fileira de Ataque ou a Defesa do oponente (o alvo) não está inteira na janela dos campos, a sua fileira
  // desce até o pé dela, com a fileira de Ataque do oponente, a faixa e a Defesa dele acima. No PC a mesa cabe, e a vida do
  // oponente tem de ficar à vista na sua vez: nada rola. Uma vez por época, como o foco, e sem brigar com o jogador: se ele mesmo
  // rolou os campos nesta época (roda, toque arrastado, teclas de rolagem), nada rola. A rolagem é sempre instantânea (nunca suave,
  // nem sem movimento reduzido) e não mexe no foco, que segue no painel de baixo.
  const attackEpoch = acting && phase === 'ATTACK_MAIN' ? state.epoch : null;
  const scrolledEpoch = useRef<number | null>(null);
  const userScrolledEpoch = useRef<number | null>(null);
  const me = view.me;
  const opponent = view.opponent.id;
  useEffect(() => {
    const fields = document.querySelector('[data-campos]');
    if (attackEpoch === null || !fields) return;
    const mark = () => {
      userScrolledEpoch.current = attackEpoch;
    };
    const onKey = (event: Event) => {
      if (SCROLL_KEYS.has((event as KeyboardEvent).key)) mark();
    };
    fields.addEventListener('wheel', mark, { passive: true });
    fields.addEventListener('touchmove', mark, { passive: true });
    fields.addEventListener('keydown', onKey);
    return () => {
      fields.removeEventListener('wheel', mark);
      fields.removeEventListener('touchmove', mark);
      fields.removeEventListener('keydown', onKey);
    };
  }, [attackEpoch]);
  useEffect(() => {
    if (attackEpoch === null || busy || scrolledEpoch.current === attackEpoch) return;
    scrolledEpoch.current = attackEpoch;
    if (userScrolledEpoch.current === attackEpoch || window.matchMedia?.(PC_QUERY).matches) return;
    const mine = document.querySelector(`[data-fileira="${rowKey(me, 'ATK')}"]`);
    const target = document.querySelector(`[data-fileira="${rowKey(opponent, 'DEF')}"]`);
    if (!mine || (insideFields(mine) && (target === null || insideFields(target)))) return;
    mine.scrollIntoView?.({ block: 'end', behavior: 'auto' });
  }, [attackEpoch, busy, me, opponent]);

  // Depois de ressuscitar pelo diálogo, o foco vai para a barra: o botão que abriu pode já nem existir.
  useEffect(() => {
    if (graveyard !== null || !closedByPick.current) return;
    closedByPick.current = false;
    focusBar();
  }, [graveyard, focusBar]);

  const confirmCollection = (action: PlayerAction) => {
    // A mesa fica inerte até o diálogo fechar. O foco volta na troca de modo.
    if (locked) return;
    closedByPick.current = true;
    setGraveyardChoice(null);
    send(action, false);
  };

  const targetIds = useMemo(() => new Set(play?.targets?.map((t) => t.id) ?? []), [play]);
  // A prévia de cada alvo do Roubo (o dano e a cura, do motor), que vai no nome e na dica da carta da mesa.
  const tableTargets = useMemo(
    () =>
      tableOnly
        ? new Map(
            play?.targets?.map((t) => {
              const outcome = stealPreview(view, t.id);
              return [t.id, outcome ? stealEffectText(outcome, names.opponent) : ''] as const;
            }),
          )
        : undefined,
    [tableOnly, play, view, names.opponent],
  );

  const keep = useKeep(store);
  /** O menu troca as preferências: vão para a conta ou o navegador, para o som e para a sessão, que as aplica já. */
  const changePrefs = useCallback(
    (prefs: Prefs) => {
      // Só o que mudou: o resto pode ter mudado em outro aparelho desde que a mesa abriu.
      const old = session.snapshot().prefs;
      keep(Object.fromEntries(Object.entries(prefs).filter(([key, value]) => old[key as keyof Prefs] !== value)));
      // Já, e não só pelo efeito da mesa: o clique na chave "Som" chega ao ouvinte do documento depois do React, e é
      // esse ouvinte que ativa o áudio. Não depende de o React esvaziar os efeitos antes de o clique chegar lá.
      sound.setEnabled(prefs.sound);
      sound.setMusicEnabled(prefs.music);
      sound.setMusicVolume(prefs.musicVolume);
      session.setPrefs(prefs);
    },
    [keep, session, sound],
  );

  let panel: ReactNode;
  if (barPhase) {
    panel = (
      <ActionBar
        view={view}
        names={names}
        plays={plays}
        acting={acting}
        pending={pending}
        disabled={locked}
        passed={passed}
        events={state.events}
        card={card}
        play={play}
        pointedId={pointedId}
        notice={snapshot.notice}
        marked={snapshot.marks.cards}
        // O foco que a própria mesa leva ao primeiro alvo não aponta nem apaga a marca: só o do jogador.
        onSeen={(id) => {
          if (!programmatic.current) session.markSeen(id);
        }}
        onPoint={(id) => {
          if (!programmatic.current) setPointedId(id);
        }}
        onPlay={choosePlay}
        onTarget={chooseTarget}
        onSend={send}
        onResurrect={() => openGraveyard('resurrect')}
        onCancel={cancel}
        barRef={barRef}
      />
    );
  } else if (phase === 'EQUIP') {
    panel = (
      <EquipPanel
        view={view}
        names={names}
        legal={legal}
        draft={snapshot.equipDraft}
        specials={snapshot.equipSpecials}
        confirmed={snapshot.equipConfirmed}
        pending={pending}
        notice={snapshot.notice}
        disabled={locked}
        wild={
          openingWildId === null || wildRoles === null
            ? null
            : { roles: wildRoles, onChoose: (wildAs) => addSpecial({ cardId: openingWildId, wildAs }), onCancel: cancel }
        }
        onPick={clear}
        onChoose={(destination, cardId) => {
          if (!locked) session.equipChoose(destination, cardId);
        }}
        onUndo={() => {
          if (!locked) session.equipUndo();
        }}
        onReset={() => {
          if (locked) return;
          clear();
          session.equipReset();
        }}
        onConfirm={() => {
          if (!locked) void session.equipConfirm().catch(noop);
        }}
        panelRef={barRef}
      />
    );
  } else if (phase === 'RESURRECTION') {
    panel = (
      <ResurrectionPanel
        names={names}
        deciding={resurrecting}
        disabled={locked}
        sameTurn={view.config.resurrectSameTurn}
        fusion={view.phase.kind === 'RESURRECTION' && view.phase.source === 'FUSION'}
        notice={snapshot.notice}
        onResurrect={() => openGraveyard('resurrect')}
        onKeep={() => send({ type: 'PASS' })}
        panelRef={barRef}
      />
    );
  } else if (phase === 'EXTRA_DRAW') {
    panel = <ExtraDrawPanel names={names} deciding={plays.extraDraw} disabled={locked} notice={snapshot.notice} onSend={send} panelRef={barRef} />;
  } else if (phase === 'LUCK_SLOT') {
    panel = (
      <LuckPanel
        names={names}
        extra={view.phase.kind === 'LUCK_SLOT' && view.phase.source === 'EXTRA_DRAW' ? view.phase.card : null}
        deciding={luckChoosing}
        disabled={locked}
        notice={snapshot.notice}
        onChoose={() => openGraveyard('luck')}
        panelRef={barRef}
      />
    );
  } else if (phase === 'ORDER_CHOICE') {
    panel = (
      <OrderPanel
        view={view}
        names={names}
        choosing={ordering}
        disabled={locked}
        notice={snapshot.notice}
        onChoose={(action) => send(action)}
        panelRef={barRef}
      />
    );
  }

  return (
    <>
      <MatchMusic view={view} />
      <Table
        snapshot={snapshot}
        remainingMs={remainingMs}
        locked={locked}
        liveCards={liveCards}
        barredCards={barredCards}
        selectedCardId={phase === 'EQUIP' ? openingWildId : cardId}
        targetIds={targetIds}
        tableTargets={tableTargets}
        onSelectCard={acting && !passed ? selectCard : openingIds.size > 0 ? equipSpecial : undefined}
        onExplainCard={explaining ? explainCard : undefined}
        handNote={!passed && phase !== 'GAME_OVER' ? handNote : null}
        onCloseNote={() => setExplained(null)}
        onSelectTarget={hasTargets ? chooseTarget : undefined}
        handDrag={acting && !passed ? { zones: (id) => new Set(playDropZones(id, plays).keys()), onDrop: dropCard } : undefined}
        // O foco que a própria mesa move (incluindo o que ela devolve depois de um pulo) não apaga marca.
        onSeen={(key) => {
          if (!programmatic.current) session.markSeen(key);
        }}
        onOpenGraveyard={() => openGraveyard('view')}
        onOpenMenu={() => setMenuOpen(true)}
        actionBar={panel}
        training={training}
        tutorial={tutorial}
        hint={hint}
        titleRef={titleRef}
        drawing={drawing ? { held: true } : null}
      />
      {draw === null ? null : (
        <IntroBoundary key={room?.gameNo} onError={endDrawing}>
          {createElement(draw, {
            view,
            names,
            seed: training === undefined ? `${room?.code}/${room?.gameNo}` : view.self.hand.map(({ id }) => id).join(),
            reduced: anim.reduced,
            onDone: endDrawing,
          })}
        </IntroBoundary>
      )}
      <GraveyardDialog
        mode={graveyard}
        graveyard={view.graveyard}
        options={plays.resurrect}
        blocked={plays.resurrectBlocked}
        rowCounts={{ ATK: view.self.attackRow.length, DEF: view.self.defenseRow.length }}
        rowLimit={view.config.rowLimit}
        mausoleum={pile.mausoleum}
        collection={{
          view,
          disabled: locked,
          plus: plays.resurrectionPlus,
          onConfirm: confirmCollection,
        }}
        luck={{ view, disabled: locked, special: plays.luckSpecial, rows: plays.extraRows, onConfirm: confirmCollection }}
        onPick={(cardId, row) => confirmCollection({ type: 'RESURRECT', cardId, row })}
        onClose={() => setGraveyardChoice(null)}
      />
      <GameMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        prefs={snapshot.prefs}
        onPrefs={changePrefs}
        inviteLink={inviteLink}
        loadVersion={loadVersion}
        onExit={onExit}
        trainingLevel={training}
        tutorial={tutorial}
        look={
          chosenLook({ training, tutorial })
            ? { value: snapshot.prefs.look ?? DEFAULT_LOOK, onChange: (look) => changePrefs({ ...snapshot.prefs, look }) }
            : undefined
        }
        // Online, a aparência da sala é a do assento (H2): no lugar do seletor, a linha que diz isso (H3).
        lookNote={training === undefined ? LOOK_ROOM_FIXED : undefined}
        concedeWarning={xpWarning ?? concedeWarning}
        canConcede={room?.status === 'PLAYING' && phase !== 'GAME_OVER'}
        concedeDisabled={snapshot.status === 'reconnecting'}
        onConcede={() => void session.concede().catch(noop)}
        onLeaveGame={leaveMatch}
      />
      {showEnd ? (
        <EndPanel
          // O recolhimento ("Ver a mesa") vale para uma partida só.
          key={outcome.gameNo}
          outcome={outcome}
          score={room.score}
          me={view.me}
          names={names}
          story={story}
          mineWants={room.seats.find((seat) => seat.playerId === view.me)?.wantsRematch ?? false}
          theirsWants={room.seats.find((seat) => seat.playerId !== view.me)?.wantsRematch ?? false}
          away={room.seats.find((seat) => seat.playerId !== view.me)?.connected === false}
          disabled={snapshot.status === 'reconnecting'}
          onRematch={(want) => session.rematch(want)}
          note={endNote}
          onNewRoom={onNewRoom && (() => onNewRoom(story?.comeback ?? null))}
          newRoomLabel={newRoomLabel}
          onHome={onHome}
          // No treino a entrada do histórico é trocada (o Voltar do replay vai ao início, não a um treino novo da mesma URL);
          // online ela é empilhada (o Voltar volta à sala).
          onReview={
            pastGame?.replay === undefined
              ? undefined
              : () => navigate(`/partidas/${pastGame.id}`, { replace: training !== undefined })
          }
          xp={
            gameXp === null ? undefined : (
              <XpResult xp={gameXp} outcome={outcome} opponent={names.opponent} onMedals={() => setMedalsOf(gameXp)} />
            )
          }
          friend={gameFriend === null ? undefined : <GameFriend step={gameFriend.step} opponent={names.opponent} onPress={gameFriend.press} />}
          // Um convite só: o do XP já chama o convidado para entrar.
          saveNote={guest && gameXp === null ? REVIEW_INVITE_TEXT : notSaved ? GAME_NOT_SAVED_TEXT : undefined}
        />
      ) : null}
      {showEnd && gameXp?.kind === 'line' ? (
        <MedalList open={medalsOf === gameXp} won={gameXp.line.achievements} onClose={() => setMedalsOf(null)} />
      ) : null}
    </>
  );
}
