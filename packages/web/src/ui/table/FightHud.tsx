// O placar de luta no topo da mesa (sub-projeto 6 §3): você à esquerda, o oponente à direita, como num jogo de luta; os campos
// seguem com você embaixo. Cada lado tem o retrato (o Coringa na cor da capa do jogador ou, no seu lado e com a conta aberta, a foto dela
// na insígnia da patente; o de quem tem a iniciativa fica com a moldura de ouro), o apelido, a barra de vida espelhada (encolhe na direção do retrato) e o número. No meio, a placa: a rodada,
// o relógio (o número grande; sem prazo, a rodada fica grande no lugar dele), a fase curta e, no Ataque, o placar de dano que
// decide a iniciativa. Os números de jogo usam a fonte de texto com algarismos tabulares (spec da web §10.7). O relógio segue o de
// antes (spec da web §3.8): urgência por cor e forma, sem piscar; na reação, maior; a pista `urgencia` toca uma vez por prazo seu.
// Sobre o placar moram a espada da iniciativa (§4: ela e a moldura de ouro trocam de dono na batida da decisão, não quando o
// `state` chega) e a fita de cordel das batidas, que desce logo abaixo dele, centrada na placa.
import type { PlayerView, PublicPlayer } from '@coringa/engine';
import type { Deadline } from '@coringa/protocol';
import { useEffect, useRef, useState } from 'react';
import type { ClockFace } from '../../model/clock.ts';
import { CLOCK_LABEL, CLOCK_URGENT_LABEL, thinkingText } from '../../model/copy.ts';
import { zoneKey, type MarkZone } from '../../model/marks.ts';
import { rankLevelText } from '../../model/progress-copy.ts';
import { useAccount } from '../account-context.ts';
import { useAnim, type Anim } from '../anim/context.ts';
import { DamageNumber, InkSplat, ShieldBreak } from '../anim/Effects.tsx';
import { fitPiece } from '../../model/blow-motion.ts';
import { RibbonLayer } from '../anim/Ribbon.tsx';
import { useCountedLife } from '../anim/useCountedNumber.ts';
import { Coringa } from '../cards/Coringa.tsx';
import { LookZone } from '../cards/LooksProvider.tsx';
import { usePortrait } from '../cards/looks-context.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { useProgress } from '../progress-context.ts';
import { useSound } from '../sound-context.ts';
import { useTableUi } from './context.ts';
import { Insignia } from './Insignia.tsx';
import { InitiativeAura, StreakSeal } from './InitiativeAura.tsx';
import { InitiativeSword, SWORD_FLIGHT_MS, type SwordMove, type SwordSide } from './InitiativeSword.tsx';
import { initiativeTier, streakSealShown } from '../../model/initiative-aura.ts';
import { initiativeScore, initiativeScoreText, initiativeText, phaseShortText, type TableNames } from './labels.ts';
import { MausoleumProgress } from './MausoleumProgress.tsx';
import { ThinkingCloud } from './ThinkingCloud.tsx';
import { deadlineKey } from './useClock.ts';

export interface FightHudProps {
  view: PlayerView;
  names: TableNames;
  /** A face do relógio (`useClock`); sem prazo, `null`. */
  face: ClockFace | null;
  /** O prazo da face (o encurtado pelo giro do Slot, se houver). */
  deadline: Deadline | null;
  /**
   * O prazo de origem (`state.deadline`): identifica o prazo para a pista de urgência tocar uma vez só. O prazo encurtado pelo Slot é
   * o mesmo prazo e não toca de novo. Padrão: `deadline`.
   */
  keyDeadline?: Deadline | null;
  /**
   * O título visível do oponente, quando não é o apelido: no treino, o apelido com o nível do bot ("Bot (Médio)", pedido do autor 2026-12-10).
   * Só o `<h2>`; a vida ("Vida de Bot") e os textos do leitor de tela seguem com `names`.
   */
  opponentTitle?: string | undefined;
  /** A decisão pendente é do oponente e a mesa está parada: a nuvem de pensamento no retrato dele. */
  thinking?: boolean;
  /** O replay: os retratos são os gravados com a partida, e não a foto da conta de agora. */
  replay?: true | undefined;
  /** O sorteio da iniciativa está no ar: ninguém a tem ainda, e a espada está na frente da mesa. */
  drawing?: boolean;
}

export function FightHud({ view, names, face, deadline, keyDeadline = deadline, opponentTitle, thinking = false, replay, drawing = false }: FightHudProps) {
  // A urgência soa uma vez por prazo (o `deadlineKey` do prazo de origem identifica o prazo), e só no prazo do jogador.
  const sound = useSound();
  const urgentKey = face?.urgent && face.mine ? deadlineKey(keyDeadline) : null;
  const cuedKey = useRef<string | null>(null);
  useEffect(() => {
    if (urgentKey === null || urgentKey === cuedKey.current) return;
    cuedKey.current = urgentKey;
    sound.play('urgencia');
  }, [urgentKey, sound]);

  const anim = useAnim();
  const hud = useRef<HTMLElement>(null);
  const [drawn, setDrawn] = useState(drawing);
  if (drawing && !drawn) setDrawn(true);
  const sword = useSword(view, anim);
  const aura = useInitiativeAura(view, anim);
  const auraOf = (side: SwordSide) => ({ streak: aura.holder === side ? aura.streak : 0, puff: aura.puff?.side === side ? aura.puff.serial : 0 });
  // Enquanto o golpe toca, a placa é a da rodada dele (`plateAt`); o relógio não espera, porque o prazo é de verdade.
  const plate = anim.plate ?? view;
  const score = initiativeScore(plate);
  return (
    <section ref={hud} aria-label="Placar" data-placar className="placar madeira-escura filete-ouro-baixo relative flex-none text-papel">
      {/* Cada lado no lugar do dono (decks e raças, fatia 2): o retrato veste a raça dele. O LookZone não põe nó no DOM. */}
      <LookZone owner={view.self.id}>
        <Side side="voce" view={view} player={view.self} name={names.self} holder={!drawing && sword.shown === 'voce'} aura={auraOf('voce')} ownPhoto={!replay} />
      </LookZone>
      <div data-placa className="placar-placa flex flex-col items-center text-center">
        {/* Letra lisa, como no protótipo: a textura de madeira borra o rótulo nesse tamanho. O número grande é tipo de madeira. */}
        <h2 className="text-[9px] font-bold uppercase leading-[1.15] tracking-[0.16em] text-papel/70 pc:text-xs">
          Rodada{' '}
          {face ? (
            <Shown seen={plate.round} real={view.round} />
          ) : (
            <span data-rodada-grande className="block font-madeira text-[26px] leading-none tracking-normal text-papel pc:text-[34px]">
              <Shown seen={plate.round} real={view.round} />
            </span>
          )}
        </h2>
        {face ? <ClockBlock face={face} /> : null}
        <p data-fase-curta className="text-[9px] font-bold uppercase leading-[1.15] tracking-[0.12em] text-ouro pc:text-xs">
          <Shown seen={phaseShortText(plate)} real={phaseShortText(view)} />
        </p>
        {score ? (
          <p
            aria-hidden="true"
            data-numero
            data-placar-iniciativa
            className="font-texto text-[10px] font-semibold leading-[1.1] tabular-nums text-papel/85 pc:text-[13px]"
          >
            {score[0]} × {score[1]}
          </p>
        ) : null}
        {/* Para o leitor de tela, quem tem a iniciativa e por quê (na tela, a espada e a moldura de ouro dizem de quem é). */}
        <p className="sr-only">Iniciativa: {initiativeText(view, names)}</p>
        <p className="sr-only">{initiativeScoreText(view, names)}</p>
      </div>
      <LookZone owner={view.opponent.id}>
        <Side side="oponente" view={view} player={view.opponent} name={names.opponent} title={opponentTitle} holder={!drawing && sword.shown === 'oponente'} aura={auraOf('oponente')} thinking={thinking} />
      </LookZone>
      {drawing ? null : <InitiativeSword holder={sword.shown} move={sword.move} reduced={anim.reduced} busy={anim.busy} hud={hud} landed={drawn} />}
      <RibbonLayer ribbon={anim.ribbon} reduced={anim.reduced} />
    </section>
  );
}

/** O que a tela mostra enquanto espera o golpe acabar; o leitor de tela já lê o de verdade. */
function Shown({ seen, real }: { seen: string | number; real: string | number }) {
  if (seen === real) return seen;
  return (
    <>
      <span aria-hidden="true">{seen}</span>
      <span className="sr-only">{real}</span>
    </>
  );
}

interface AuraState {
  holder: SwordSide;
  streak: number;
  /** O último sopro: do lado de quem perdeu a iniciativa com a aura acesa (a contagem faz o sopro tocar de novo). */
  puff: { side: SwordSide; serial: number } | null;
}

/**
 * A aura da iniciativa (bloco C dos pontos do playtest, ponto 11; decisoes.md 2026-11-08 (2), C3): como a espada, ela muda na batida da decisão
 * (`fx.initiative`, com a sequência do motor), e não quando o `state` chega; fora das batidas (a mesa parada, o pulo, o `resync`) vale a `view`, sem
 * sopro. Quando a iniciativa troca de mão com a aura acesa, ela apaga com o sopro de fumaça.
 */
function useInitiativeAura(view: PlayerView, anim: Anim): AuraState {
  const viewHolder: SwordSide = view.initiative === view.me ? 'voce' : 'oponente';
  const viewStreak = view.lastInitiative?.streak ?? 0;
  const [aura, setAura] = useState<AuraState>({ holder: viewHolder, streak: viewStreak, puff: null });
  const decided = anim.fx.initiative;
  let current = aura;
  if (decided !== null) {
    const holder: SwordSide = decided.holder === view.me ? 'voce' : 'oponente';
    if (holder !== aura.holder || decided.streak !== aura.streak) {
      const lit = initiativeTier(aura.streak) > 0;
      const puff = decided.changed && lit ? { side: aura.holder, serial: (aura.puff?.serial ?? 0) + 1 } : aura.puff;
      current = { holder, streak: decided.streak, puff };
      setAura(current);
    }
  } else if (!anim.busy && (viewHolder !== aura.holder || viewStreak !== aura.streak)) {
    current = { ...aura, holder: viewHolder, streak: viewStreak };
    setAura(current);
  }
  return current;
}

interface SwordState {
  shown: SwordSide;
  /** O voo em curso (de onde a espada saiu), ou `null`. */
  flight: { from: SwordSide; serial: number } | null;
  serial: number;
}

/**
 * Quem a espada (e a moldura de ouro) mostra como dono, e o que ela faz agora. Na batida da decisão (`fx.initiative`) ela voa
 * para o dono novo ou salta no mesmo; fora das batidas (a mesa parada, o pulo, o `resync`, o primeiro desenho) ela já está no
 * dono da `view`, sem voo. Como a inversão e a cortina (`useBeatPlayer`), o voo segue o relógio dele depois de começar: no treino
 * o bot responde logo e o `state` dele troca a linha do tempo no meio da batida da decisão, mas a espada termina de cravar.
 */
function useSword(view: PlayerView, anim: Anim): { shown: SwordSide; move: SwordMove } {
  const holder: SwordSide = view.initiative === view.me ? 'voce' : 'oponente';
  const [sword, setSword] = useState<SwordState>({ shown: holder, flight: null, serial: 0 });
  const decided = anim.fx.initiative;
  const target: SwordSide | null = decided?.changed ? (decided.holder === view.me ? 'voce' : 'oponente') : null;
  let current = sword;
  if (target !== null && target !== sword.shown) {
    const serial = sword.serial + 1;
    current = { shown: target, flight: anim.reduced ? null : { from: sword.shown, serial }, serial };
    setSword(current);
  } else if (!anim.busy && current.flight === null && holder !== sword.shown) {
    current = { ...sword, shown: holder };
    setSword(current);
  }
  const flightSerial = current.flight?.serial ?? null;
  useEffect(() => {
    if (flightSerial === null) return;
    const id = setTimeout(
      () => setSword((now) => (now.flight?.serial === flightSerial ? { ...now, flight: null } : now)),
      SWORD_FLIGHT_MS + 120,
    );
    return () => clearTimeout(id);
  }, [flightSerial]);
  const move: SwordMove = current.flight
    ? { kind: 'fly', ...current.flight }
    : decided && !decided.changed
      ? { kind: 'hop' }
      : { kind: 'rest' };
  return { shown: current.shown, move };
}

// ---------------------------------------------------------------------------------------------
// Um lado: retrato, apelido, barra e número

interface SideProps {
  side: 'voce' | 'oponente';
  view: PlayerView;
  player: PublicPlayer;
  name: string;
  /** O texto do título, quando não é o `name`. */
  title?: string | undefined;
  /** Quem tem a iniciativa: o retrato ganha a moldura de ouro (`data-dono`). */
  holder: boolean;
  /** A aura da iniciativa deste lado: a sequência (0 sem aura) e o sopro (0, nenhum). */
  aura: { streak: number; puff: number };
  /** A nuvem de pensamento no retrato (só no do oponente). */
  thinking?: boolean;
  /** Com a conta aberta, o retrato é a foto dela, na insígnia do nível. */
  ownPhoto?: boolean;
}

/**
 * O rosto do retrato: o da raça do lugar (o Anúbis, uma imagem decorativa, quando o pacote dela chegou) ou o Coringa de cordel (o Bufão, ou
 * o pacote por chegar ou falho). A rachadura, a insígnia, a quebra do escudo e o número de dano ficam por cima, como antes.
 */
export function PortraitFace() {
  const url = usePortrait();
  if (url === null) return <Coringa className="size-[82%]" />;
  return <img src={url} alt="" draggable={false} decoding="async" className="size-[82%] object-cover" />;
}

/** A conta do seu retrato, o nível dela e a moldura em uso. A mesa não espera o nível: até ele chegar (ou sem ele), a foto fica na moldura de sempre. */
export function useOwnPhoto(wanted: boolean) {
  const { account } = useAccount();
  const { store, progress } = useProgress();
  // Quem abriu a mesa direto, sem passar pelo Início, ainda não perguntou o nível.
  useEffect(() => {
    if (wanted && store !== null && store.getSnapshot().progress === null) void store.refresh();
  }, [wanted, store]);
  return wanted && account !== null ? { account, level: progress?.level, frame: progress?.worn.frame } : null;
}

function Side({ side, view, player, name, title, holder, aura, thinking = false, ownPhoto = false }: SideProps) {
  const own = useOwnPhoto(ownPhoto);
  const self = side === 'voce';
  const zone: MarkZone = self ? 'selfHp' : 'opponentHp';
  const { zones, onSeen } = useTableUi();
  const marked = zones.has(zone);
  const seen = onSeen && marked ? () => onSeen(zoneKey(zone)) : undefined;
  const max = view.config.hp;
  const anim = useAnim();
  // A Exódia do outro acabou a partida (sub-projeto 6 §7.3): a vida vai a zero, também para o leitor de tela. O retrato racha nela e em
  // toda derrota pela vida (decisoes.md 2026-11-07 (3), B2); a W.O. e o abandono não racham.
  const { phase } = view;
  const beaten = phase.kind === 'GAME_OVER' && phase.result.winner !== player.id;
  const byExodia = beaten && phase.result.reason === 'EXODIA';
  const lost = byExodia || (beaten && phase.result.reason === 'HP');
  // O golpe que passa da vida que restava deixa o motor com vida negativa; a mesa mostra 0 (bloco B dos pontos do playtest: a vida zera).
  const hp = byExodia ? 0 : Math.max(0, player.hp);
  const defeated = anim.defeated(player.id, lost);
  // A vida mostrada conta na batida que mexe nela (o golpe, a cura) até o valor da `view`, que é a verdade (aria-valuenow). Na derrota pela
  // vida a `view` já a traz e o golpe a desce; só a Exódia a escorre.
  const counted = useCountedLife(player.id, player.hp, anim.drained(player.id, byExodia));
  const shownHp = Math.max(0, counted.shown);
  const hpTarget = Math.max(0, counted.target);
  const damage = anim.fx.damage?.target === player.id ? anim.fx.damage : null;
  const impact = anim.fx.impact?.target === player.id ? anim.fx.impact : null;
  // O golpe defendido (impacto no combate §3, §4): o "0" riscado no retrato de quem defendeu, também com movimento reduzido e na reconexão.
  const defended = anim.blow !== null && anim.blow.defender === player.id && (anim.blow.kind === 'guarded' || anim.blow.kind === 'blocked');
  const contactMs = anim.blow?.contactMs ?? 0;
  const zeroTiming = fitPiece('zero', anim.beatMs, contactMs);
  const hpName = `Vida de ${name}`;
  // A cura chegou e a vida sobe (spec da cura §4.2): o número pulsa uma vez. Com movimento reduzido, nada.
  const rising = !anim.reduced && hpTarget > shownHp;

  return (
    <div data-lado={side} className={`placar-lado placar-lado--${side}`}>
      {/* A aura da iniciativa fica atrás do retrato (vem antes dele), e o selo ao lado; o invólucro não muda o tamanho do placar. */}
      <span className="relative flex-none">
      <InitiativeAura streak={aura.streak} reduced={anim.reduced} busy={anim.busy} puff={aura.puff} />
      <span
        data-retrato={side}
        data-dono={holder ? '' : undefined}
        data-derrotado={defeated ? '' : undefined}
        data-nivel={own?.level}
        className={`placar-retrato ${own?.level !== undefined ? '' : self ? 'bg-capa-voce' : 'bg-capa-oponente'}`}
      >
        {own === null ? (
          <PortraitFace />
        ) : own.level === undefined ? (
          <span className="placar-foto">
            <AccountPhoto account={own.account} />
          </span>
        ) : (
          <LevelFrame level={own.level} size="table" plate frame={own.frame}>
            <AccountPhoto account={own.account} />
          </LevelFrame>
        )}
        {defeated ? <PortraitCrack reduced={anim.reduced} /> : null}
        {/* A insígnia da Defesa Absoluta (sub-projeto 6 §7.2), no canto de baixo, por fora: a espada da iniciativa fica no de cima.
            Com o selo "×N", que mora no mesmo canto, ela fica logo acima dele (na mesa compacta, menor, para caber
            embaixo da nuvem de pensamento). */}
        {anim.insignia(player.id, player.absoluteDefense) ? (
          <Insignia className={`absolute z-10 h-[20px] w-[17px] drop-shadow-[1px_1px_0_var(--color-tinta)] pc:h-[32px] pc:w-[27px] ${streakSealShown(aura.streak) ? 'bottom-[9px] pc:bottom-3 pc-baixo:h-[26px] pc-baixo:w-[22px]' : '-bottom-2 pc:-bottom-3'} ${self ? '-left-2 pc:-left-3' : '-right-2 pc:-right-3'}`} />
        ) : null}
        {anim.fx.shieldBreak === player.id ? <ShieldBreak ms={anim.beatMs} reduced={anim.reduced} /> : null}
        {impact ? <InkSplat force={impact.force} ms={anim.beatMs} delayMs={contactMs} reduced={anim.reduced} /> : null}
        {damage ? (
          <DamageNumber
            amount={damage.amount}
            heal={damage.heal === true}
            ms={anim.beatMs}
            reduced={anim.reduced}
            edge={self ? 'left' : 'right'}
          />
        ) : null}
        {defended ? (
          <DamageNumber
            amount={0}
            blocked
            ms={zeroTiming.durationMs}
            delayMs={zeroTiming.startMs}
            reduced={anim.reduced}
            edge={self ? 'left' : 'right'}
          />
        ) : null}
      </span>
      {own?.level === undefined ? null : <span className="sr-only">{rankLevelText(own.level)}</span>}
      <StreakSeal streak={aura.streak} side={side} />
      {thinking ? <ThinkingCloud text={thinkingText(name)} reduced={anim.reduced} /> : null}
      </span>
      {/* Posicionado, o nome e a barra ficam por cima da aura da iniciativa (que é posicionada e vem antes): a aura não cobre a vida. */}
      <div className="placar-info relative">
        <h2 className="w-full truncate font-madeira text-xs leading-tight uppercase tracking-[0.02em] pc:text-[17px]">
          {title ?? name}
          {self && name !== 'Você' ? <span className="font-texto text-[10px] font-normal normal-case pc:text-sm"> (você)</span> : null}
        </h2>
        {/* A contagem rumo ao Mausoléu fica na ponta da barra, do lado de dentro do placar (rumo à placa), nos dois lados. */}
        <div className="placar-trilho">
          <HpBar
            label={hpName}
            hp={hp}
            shown={shownHp}
            target={hpTarget}
            max={max}
            reduced={anim.reduced}
            self={self}
            onSeen={seen}
          />
          <MausoleumProgress view={view} player={player} self={self} />
        </div>
        <p className="flex items-baseline gap-1 leading-none" onPointerEnter={seen} onPointerDown={seen}>
          <span data-hp data-vida-pulsa={rising ? '' : undefined} className="font-texto text-[13px] font-extrabold tabular-nums pc:text-xl">
            {shownHp}
          </span>
          <span aria-hidden="true" className="font-texto text-[10px] font-semibold tabular-nums text-papel/65 pc:text-sm">
            /{max}
          </span>
        </p>
      </div>
    </div>
  );
}

/**
 * A fenda de tinta do retrato do perdedor da Exódia (sub-projeto 6 §7.3, o desenho do protótipo): entra grande e assenta; o
 * retrato perde a cor (`[data-derrotado]`, no CSS). Com movimento reduzido, só aparece.
 */
function PortraitCrack({ reduced }: { reduced: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (reduced) return;
    const motion = ref.current?.animate?.([{ opacity: 0, transform: 'scale(1.4)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
    return () => motion?.cancel();
  }, [reduced]);
  const crack = 'M38 0 L34 18 L44 30 L30 44 L40 58 L34 76';
  return (
    <svg ref={ref} data-fenda-retrato viewBox="0 0 76 76" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
      <path d={`${crack} M44 30 L62 26 L76 34 M30 44 L12 50 L0 46`} fill="none" stroke="var(--color-tinta)" strokeWidth="4" />
      <path d={crack} fill="none" stroke="var(--color-papel)" strokeWidth="1.2" />
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// A barra de vida

/** Quanto o rastro vermelho fica na vida de antes, depois que ela começa a cair, antes de escorrer (em 600 ms, no CSS). */
export const TRAIL_HOLD_MS = 450;

const percentOf = (hp: number, max: number): number => Math.max(0, Math.min(100, (hp / max) * 100));

/**
 * A barra espelhada (o lado vem do `.placar-lado`): o ouro encolhe na direção do retrato; a vida perdida fica hachurada. No golpe,
 * o ouro cai com o número (`shown`) e o rastro vermelho fica na vida de antes, escorrendo até onde o golpe a leva (`target`)
 * depois de `TRAIL_HOLD_MS`. Na cura (decisoes.md 2026-11-01 (1)) o trecho que ela devolve aparece em verde, à frente do ouro,
 * que enche atrás dele. Com movimento reduzido, sem rastro nem verde.
 */
function HpBar({
  label,
  hp,
  shown,
  target,
  max,
  reduced,
  self,
  onSeen,
}: {
  label: string;
  /** A vida da `view` (a verdade, para o leitor de tela). */
  hp: number;
  /** A vida que a tela mostra agora (`useCountedLife`). */
  shown: number;
  /** Onde a batida de agora leva a vida: abaixo de `shown`, um golpe; acima, uma cura. */
  target: number;
  max: number;
  reduced: boolean;
  /** A sua barra: o rastro segue vermelho; na dele, o rastro é claro (papel), o seu acerto (impacto no combate §2). */
  self: boolean;
  onSeen: (() => void) | undefined;
}) {
  const trail = useHpTrail(shown, target, reduced);
  const healing = !reduced && target > shown;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={hp}
      aria-valuetext={`${hp} de ${max}`}
      onPointerEnter={onSeen}
      onPointerDown={onSeen}
      className="placar-barra"
    >
      {/* `scaleX`, e não `width`: a contagem e o rastro mudam a barra a cada quadro, e a escala não refaz o layout. */}
      {reduced ? null : <div data-rastro data-rastro-claro={self ? undefined : ''} style={{ transform: `scaleX(${percentOf(trail, max) / 100})` }} />}
      {healing ? <div data-cura-barra style={{ transform: `scaleX(${percentOf(target, max) / 100})` }} /> : null}
      <div data-vida style={{ transform: `scaleX(${percentOf(shown, max) / 100})` }} />
      {/* O brilho que corre uma vez pela vida nova quando a cura chega (spec da cura §4.2), por cima do ouro e do verde. */}
      {healing ? <div data-cura-brilho aria-hidden="true" style={{ transform: `scaleX(${percentOf(target, max) / 100})` }} /> : null}
    </div>
  );
}

/**
 * A vida que o rastro marca. Parado ou na cura, a mesma da tela. Quando a da tela cai abaixo dele, o rastro espera
 * `TRAIL_HOLD_MS` contados do começo da queda (não de cada passo da contagem) e vai direto para onde o golpe leva a vida.
 */
function useHpTrail(shown: number, to: number, reduced: boolean): number {
  const [trail, setTrail] = useState(shown);
  // Sem queda em curso (a batida de agora não leva a vida abaixo da mostrada): o rastro acompanha a tela.
  const follow = reduced ? trail !== shown : to >= shown && shown > trail;
  if (follow) setTrail(shown);
  const dropping = !reduced && shown < trail;
  // O alvo do rastro é onde a vida está indo no momento em que ele parte (um segundo golpe durante a espera também conta).
  const target = useRef(to);
  useEffect(() => {
    target.current = to;
  }, [to]);
  useEffect(() => {
    if (!dropping) return;
    const id = setTimeout(() => setTrail(target.current), TRAIL_HOLD_MS);
    return () => clearTimeout(id);
  }, [dropping]);
  return follow ? shown : trail;
}

// ---------------------------------------------------------------------------------------------
// O relógio

const DISC_SMALL = 'size-7 text-sm pc:size-[46px] pc:text-[22px]';
/** Na janela de reação o prazo é de 8 s e a decisão é urgente: o relógio cresce. */
const DISC_BIG = 'size-8 text-base pc:size-[52px] pc:text-[26px]';

/**
 * O número do relógio. Urgência por cor e por forma (disco vermelho, número em papel, anel mais grosso) e sem animação nenhuma.
 * "Tempo esgotado" e o turno pausado moram na faixa do meio, junto da fase por extenso (não cabem na placa do celular).
 */
function ClockBlock({ face }: { face: ClockFace }) {
  const big = face.kind === 'REACTION';
  const look = face.expired
    ? 'border-[3px] border-papel/60 pc:border-4'
    : face.urgent
      ? 'border-[5px] border-ouro bg-vermelho text-papel pc:border-[7px]'
      : 'border-[3px] border-ouro pc:border-4';
  return (
    <div
      role="timer"
      aria-label={face.urgent ? CLOCK_URGENT_LABEL : CLOCK_LABEL}
      data-urgente={face.urgent ? 'true' : undefined}
      data-relogio={big ? 'grande' : 'pequeno'}
      className={`my-px grid flex-none place-items-center rounded-full font-texto font-extrabold leading-none tabular-nums ${big ? DISC_BIG : DISC_SMALL} ${look}`}
    >
      {face.seconds}
    </div>
  );
}
