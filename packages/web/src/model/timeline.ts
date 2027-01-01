// Linha do tempo das animações (spec §4 e §10.4). Puro: sem React, DOM nem timers. Recebe os eventos
// de um `state` e devolve as batidas em ordem, com início e duração absolutos (ms desde o começo da
// linha do tempo); quem toca as batidas é a interface (Tarefa 22), e `timelineMs` dá a duração total.
//
// As batidas são contíguas: `startMs` da batida i+1 = `startMs + durationMs` da batida i. Não há
// sobreposição; o número de dano, a faixa e a tremida acontecem dentro da duração da própria batida.
import type { GameEvent, PlayerId, SpecialCard } from '@coringa/engine';
import { EFFECT_MOMENT_MS, HEAL_MS, INITIATIVE_BANNER_MS, MOMENT_TAIL_MS, MOMENT_TAIL_PLAYS, SCENE_MS, SPECIAL_EQUIP_MS, SPECIAL_MOMENT_MS, SUPER_STEAL_MS, isReturnedExtra, mausoleumActivationMs, momentsMs, paceBeatsMs, SLOT_INTRO_MS, SLOT_WAIT_MS, slotAllowanceMs, slotSpinMs } from '@coringa/protocol';
import { HEAL_MOTION } from './heal-motion.ts';
import { ROW_EXIT } from './table-motion.ts';
import { SUPER_STEAL_AT } from './super-steal-motion.ts';
import { FINAL_BLOW_MS, SCENE_MOMENTS } from './scene-moments.ts';

/** Duração de uma cena na tabela do protocolo (a mesma que dá a folga do relógio no servidor, sub-projeto 6 §9). */
const sceneMs = (type: GameEvent['type']): number => SCENE_MS[type] ?? 0;

/** Duração base de cada tipo de batida (spec §4.1). As cenas têm a sua, em `RARE_SCENE_MS`. */
export const BEAT_MS = { move: 300, damage: 600, banner: 400 } as const;
/**
 * As cenas raras (sub-projeto 5, U3): longas, e fora do teto de decisão (o resto da linha do tempo encolhe para
 * caber nele; elas não). Desde a fatia 4 do sub-projeto 6 são todas as cenas. São raras, a Exódia acaba a partida, e o toque ou o Esc pulam na hora. Os Absolutos passaram de 2,6 s
 * para 3 s a pedido do autor (2026-10-30). Os tempos vêm da tabela do protocolo.
 */
export const RARE_SCENE_MS = {
  EXODIA: sceneMs('Exodia'),
  ABSOLUTE_ATTACK: sceneMs('AbsoluteAttack'),
  ABSOLUTE_DEFENSE: sceneMs('AbsoluteDefenseStarted'),
  DEVASTATION: sceneMs('RowDevastated'),
  DEVASTATION_CANCELED: sceneMs('DevastationCanceled'),
  REFLECT_PLAYED: sceneMs('ReflectPlayed'),
  REFLECT_TRIGGERED: sceneMs('ReflectTriggered'),
  REFLECT_CANCELED: sceneMs('ReflectCanceled'),
  RESURRECTED: sceneMs('Resurrected'),
  // O golpe final não é um evento: é o `DamageDealt` que acaba a partida, e a duração mora na web (sem folga no relógio).
  FINAL_BLOW: FINAL_BLOW_MS,
  // O Slot da Sorte dura a folga dele, fora do teto das cenas, e a especial soma o extra: a batida lê `slotAllowanceMs` do evento
  // (`buildTimeline`). Aqui fica só o registro exaustivo, com a da numérica.
  LUCK_SLOT: slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } }),
} as const;
/**
 * O momento da especial do oponente (bloco A dos pontos do playtest, ponto 1): a carta vira e cresce no centro (`flipMs`), a placa diz
 * o que ela fez (`plateMs`) e ela voa ao destino ou ao alvo (`flyMs`). O segundo do turno em diante é mais curto. As somas são as do
 * protocolo (`SPECIAL_MOMENT_MS`), que dá a folga do relógio. Fica fora do teto de decisão: é a informação que o jogador precisa para
 * decidir a reação.
 */
export const MOMENT_MS = {
  first: { flipMs: 300, plateMs: 1_000, flyMs: 300 },
  next: { flipMs: 250, plateMs: 600, flyMs: 250 },
  // O efeito do oponente (spec 2026-12-31-efeitos-rpg): o mesmo passo, com a placa no ar por mais tempo.
  effect: { flipMs: 300, plateMs: EFFECT_MOMENT_MS - 600, flyMs: 300 },
} as const;
/** Teto de uma linha do tempo que antecede uma decisão do jogador. */
export const DECISION_CAP_MS = 1_000;
/** Teto de uma linha do tempo de `catchUp` (eventos perdidos na reconexão). */
export const CATCH_UP_CAP_MS = 3_000;
/** Tempo mínimo que uma inversão fica no ar (spec §10.4). */
export const INVERT_MIN_HOLD_MS = 300;
/**
 * Depois de uma inversão, a próxima só começa 2 s depois do fim dela. É mais rígido que o piso da
 * WCAG 2.3.1 (3 trocas por segundo), que já sai garantido: duas inversões ficam a mais de 1 s uma da
 * outra, então nenhuma janela de 1 s pega mais de 3 trocas. Duas cenas coladas viram um pisca-pisca
 * mesmo dentro do piso, então a regra vence a cena: a segunda perde a inversão.
 */
export const INVERT_COOLDOWN_MS = 2_000;

export type SceneKind =
  | 'EXODIA'
  | 'ABSOLUTE_ATTACK'
  | 'ABSOLUTE_DEFENSE'
  | 'DEVASTATION'
  | 'DEVASTATION_CANCELED'
  | 'REFLECT_PLAYED'
  | 'REFLECT_TRIGGERED'
  | 'REFLECT_CANCELED'
  | 'RESURRECTED'
  | 'FINAL_BLOW'
  | 'LUCK_SLOT';

/**
 * Onde, dentro da cena, a inversão acontece: no pico dela (`SCENE_MOMENTS`): o feixe que acerta o retrato, a trava do escudo, a
 * chama do Lusacan que chega à câmera no Juízo Final, o chão que se abre na Devastação e o cometa que bate no espelho. A inversão
 * dura sempre o mesmo, e é uma só por cena. As canceladas e o espelho que se forma não têm (`NO_INVERT`).
 */
export const SCENE_INVERT_LEAD_MS: Record<SceneKind, number> = {
  REFLECT_PLAYED: 0,
  REFLECT_TRIGGERED: SCENE_MOMENTS.REFLECT_TRIGGERED.mirrorHitAt,
  REFLECT_CANCELED: 0,
  RESURRECTED: 0,
  ABSOLUTE_ATTACK: SCENE_MOMENTS.ABSOLUTE_ATTACK.hitAt,
  ABSOLUTE_DEFENSE: SCENE_MOMENTS.ABSOLUTE_DEFENSE.lockAt,
  DEVASTATION: SCENE_MOMENTS.DEVASTATION.openAt,
  DEVASTATION_CANCELED: 0,
  EXODIA: SCENE_MOMENTS.EXODIA.hitAt,
  FINAL_BLOW: 0,
  LUCK_SLOT: 0,
};
/**
 * As cenas sem inversão: a Devastação cancelada (a terra ronca e para, sem abismo; sub-projeto 6 §7.4), o espelho que se forma e os
 * dois que trincam (§7.5: o negativo da gravura fica com o cometa que bate), a Ressurreição (§7) e o golpe final, que é um golpe comum
 * com congelamento (a inversão é das cenas raras; canvas de 2026-12-08, direção A). O Slot da Sorte também não inverte: a cortina sobe e
 * desce uma vez por Slot, e a explosão da especial fica contida na moldura.
 */
export const NO_INVERT: ReadonlySet<SceneKind> = new Set(['DEVASTATION_CANCELED', 'REFLECT_PLAYED', 'REFLECT_CANCELED', 'RESURRECTED', 'FINAL_BLOW', 'LUCK_SLOT']);
/**
 * As cenas de campo: acontecem sobre a fileira atingida, sem cortina nem faixa (sub-projeto 6 §7.4; escurecer a mesa esconderia o que
 * cai, como no protótipo). Os dois espelhos que trincam também acontecem na mesa, à vista, e o golpe final também (é o golpe comum: a
 * fileira que investe precisa aparecer).
 */
export const FIELD_SCENES: ReadonlySet<SceneKind> = new Set(['DEVASTATION', 'DEVASTATION_CANCELED', 'REFLECT_CANCELED', 'FINAL_BLOW']);
/** As cenas sem nome carimbado: o motivo vai na fita, no ar durante a cena (§7.4, §7.5). */
export const RIBBON_SCENES: ReadonlySet<SceneKind> = new Set(['DEVASTATION_CANCELED', 'REFLECT_CANCELED']);
/** O instante, dentro da cena, em que o golpe dela acende: o feixe no retrato ou a volta dourada do cometa. */
const HIT_AT: Partial<Record<SceneKind, number>> = {
  ABSOLUTE_ATTACK: SCENE_MOMENTS.ABSOLUTE_ATTACK.hitAt,
  REFLECT_TRIGGERED: SCENE_MOMENTS.REFLECT_TRIGGERED.returnHitAt,
  FINAL_BLOW: SCENE_MOMENTS.FINAL_BLOW.hitAt,
};
/** Quanto dura a inversão de uma cena (a cinemática do Juízo Final simula a mesma no portão de flash). */
export const SCENE_INVERT_HOLD_MS = 600;

export interface Beat {
  event: GameEvent;
  kind: 'move' | 'damage' | 'banner' | 'scene' | 'quiet' | 'moment' | 'heal' | 'mausoleum';
  /** Instante de início, em ms desde o começo da linha do tempo. */
  startMs: number;
  durationMs: number;
  /** Ids das cartas que o evento move. Pode ficar vazio (o evento não traz ids, ou vieram redigidos). */
  cards: string[];
  scene: SceneKind | null;
  /** Inversão da tela inteira; `atMs` é absoluto, como `startMs`. Sempre `null` fora de cena. */
  invert: { atMs: number; holdMs: number } | null;
  /**
   * O golpe que acende dentro da cena, em `atMs` (absoluto). No Ataque Absoluto (sub-projeto 6 §7.1), é o `DamageDealt` que vem logo
   * depois dela; no Reflect (§7.5), é o próprio `ReflectTriggered`, na volta dourada, se devolveu dano. `null` nas outras batidas.
   */
  hit: { event: Extract<GameEvent, { type: 'DamageDealt' | 'ReflectTriggered' }>; atMs: number } | null;
  /** É o `DamageDealt` que virou o golpe da cena: batida quieta, de 0 ms, sem som nem efeito. */
  absorbed: boolean;
  /**
   * A batida ficou fora do teto de decisão (cena, momento, cura, saída, voo, ritmo de leitura): toca inteira e o protocolo dá a folga dela.
   * Só a guarda da folga lê (`pace-guard.test.ts`).
   */
  held: boolean;
  /** O Ataque Absoluto que um Reflect intercepta: o feixe não dispara no retrato, porque nada o acerta (§7.5). */
  intercepted: boolean;
  /**
   * No momento da especial do oponente: quando a carta grande começa a voar (`flyAtMs`) e quando chega ao destino ou ao alvo
   * (`impactAtMs`, o fim da batida), absolutos como `startMs`. O pouso, a saída das cartas e os atrasos de layout contam do impacto.
   * No Roubo S+ (a Lâmina, `SUPER_STEAL_AT`), o voo é o da carta fundida e o impacto é o golpe, no meio da batida: a carta roubada
   * atravessa a mesa depois dele, num voo próprio, e chega aos Bônus de quem roubou em `arriveAtMs`. Ele é momento dos dois lados, e o de
   * quem roubou tem `own` (a faixa fica com ele; a vítima tem a placa). A carta da Compra extra também tem `own`, dos dois lados: é a faixa
   * que diz o que ela é. `null` fora do momento.
   */
  moment: { flyAtMs: number; impactAtMs: number; arriveAtMs?: number; own?: true } | null;
  /**
   * A primeira cura passiva da partida (bloco A dos pontos do playtest, ponto 9): a faixa da batida explica a regra com a conta
   * (`healRibbon`).
   */
  teach: boolean;
  /**
   * A batida da cura ao vivo (spec `2026-11-23-cura-placas-historico-design.md` §4): quando a gota chega à barra (`arriveAtMs`, absoluto,
   * como `startMs`) e, no Roubo, o `value` do `StealDamage` do passo (o bruto, com o bônus da fileira do oponente). `null` nas outras.
   */
  heal: { arriveAtMs: number; stealValue: number | null } | null;
  /** O K que segurou um ataque comum (o `GuardBroken` sem Absoluto nem Reflect no passo): com o Roubo de vida ligado, a mesa diz que não curou. */
  stealHeld?: true;
  /**
   * A batida mostra a fita sem ser faixa (spec do ritmo de leitura, 2026-12-14): o turno do oponente que acabou sem ataque (`RowCardKept`
   * `NO_ATTACK` da sua Defesa) e o seu J a mais que arma o Ataque Absoluto de novo (regras 27: no celular a mão cobre os Bônus). Só ao vivo e
   * com quem vê.
   */
  ribbon?: true;
  /** A carta desta jogada veio do cemitério, identificada no evento de coleta. */
  fromGrave?: SpecialCard;
  /** A especial de `fromGrave` veio do monte (a Compra extra, regras 20): o voo parte do centro da mesa, onde ela apareceu grande. */
  fromDeck?: true;
  /** Instante absoluto em que a Armadilha ou o Roubo de quem vê alcança o alvo desde o cemitério. */
  graveImpactAtMs?: number;
  /**
   * A cena do Slot da Sorte ao vivo (`LUCK_SLOT`): o índice do `LuckSlotDrawn` entre os do passo (0, 1, …, o `slot` do `spin`), o dono
   * da quina e as três fases da folga do protocolo (a abertura, a espera do GIRAR e o giro, que na especial soma o extra). A batida dura
   * a soma delas, fora do teto. No `catchUp` o Slot é faixa, sem isto.
   */
  slot?: { index: number; owner: PlayerId; introMs: number; waitMs: number; spinMs: number; special: boolean };
  /**
   * A jogada da especial que a roleta do Slot já levou até a zona (`reelDelivered`): a carta assenta no começo da batida, quando a cena
   * acaba, sem o voo do cemitério nem, do outro lado, o desenho e o véu do momento. A batida segue com o tipo e a duração de sempre (o
   * protocolo conta os mesmos tempos no servidor e no Bot): a folga fica parada.
   */
  reeled?: true;
}

export interface TimelineOptions {
  mode: 'live' | 'catchUp' | 'resync';
  reducedMotion: boolean;
  /** Há uma decisão do jogador esperando: tudo cabe em `DECISION_CAP_MS`. */
  decisionPending: boolean;
  /** A janela local só tem Passar. A mesa ao vivo pula o convite para reagir. */
  skipForcedReaction?: boolean;
  /** Quem vê esta mesa: a especial do outro vira momento (ao vivo e no replay, do lado de quem gravou). Sem ele, nenhum momento. */
  viewer?: PlayerId | null;
  /** Quantos momentos o turno já teve nos `state`s anteriores (`momentsMs`). */
  momentsBefore?: number;
  /**
   * Online (decisoes.md 2026-11-03 (5), A9a): a sua especial segura o tempo do momento que o oponente vê, sem a carta grande e fora do
   * teto, para a sua jogada seguinte não cortar o momento dele.
   */
  holdOwnMoments?: boolean;
  /** Quantas especiais suas o turno já teve, na conta do momento que o oponente vê. */
  ownMomentsBefore?: number;
  /** Este `state` trouxe a primeira cura passiva da partida (`SessionSnapshot.firstHealSeq`): a batida dela ensina. */
  teachHeal?: boolean;
}

interface Classified {
  /**
   * O momento não sai da tabela: é a especial de quem não é `viewer`, decidida depois (`buildTimeline`). A cura ao vivo também
   * (`heal`): a tabela dá a da reconexão.
   */
  kind: Exclude<Beat['kind'], 'moment' | 'heal' | 'mausoleum'>;
  cards: string[];
  scene: SceneKind | null;
}

const move = (cards: string[] = []): Classified => ({ kind: 'move', cards, scene: null });
const plain = (kind: 'banner' | 'damage' | 'quiet'): Classified => ({ kind, cards: [], scene: null });
/** Faixa que também move cartas (o Roubo, a queimada, o lançamento da Devastação). */
const bannerMoving = (cards: string[]): Classified => ({ kind: 'banner', cards, scene: null });
const scene = (kindOfScene: SceneKind, cards: string[] = []): Classified => ({
  kind: 'scene',
  cards,
  scene: kindOfScene,
});

/** Tabela evento → batida (spec §4.2). O `never` do fim garante que nenhum evento fica de fora. */
function classify(event: GameEvent): Classified {
  switch (event.type) {
    case 'RoundStarted':
    case 'TurnStarted':
    case 'OrderChosen':
    case 'ReactionWindowOpened':
    case 'InitiativeDecided':
    case 'QuadFormed':
    case 'QuadBroken':
    case 'MausoleumActivated':
    case 'MausoleumExpired':
    case 'GameOver':
    case 'LifeStealReady':
      return plain('banner');
    case 'EffectCast':
      return bannerMoving(event.cards.map((c) => c.id));
    case 'SpecialResurrected':
      // A jogada imediata ou o equipamento já trazem a batida que move a carta.
      return plain(event.outcome === 'RETURNED' ? 'banner' : 'quiet');
    case 'EquipSubmitted':
    case 'ReactionWindowClosed':
      return plain('quiet');
    case 'DamageDealt':
      return plain('damage');
    case 'Exodia':
      return scene('EXODIA');
    case 'AbsoluteAttack':
      return scene('ABSOLUTE_ATTACK');
    case 'AbsoluteDefenseStarted':
      return scene('ABSOLUTE_DEFENSE');
    case 'ReflectPlayed':
      return scene('REFLECT_PLAYED', [event.reflect.k.id, event.reflect.j.id, event.reflect.q.id]);
    case 'ReflectTriggered':
      return scene('REFLECT_TRIGGERED');
    case 'ReflectCanceled':
      return scene('REFLECT_CANCELED');
    case 'CardsDealt':
      return move(event.cards?.map((c) => c.id));
    case 'CardsPlaced':
      return move(event.placements.flatMap((p) => (p.replaced ? [p.card.id, p.replaced.id] : [p.card.id])));
    case 'BuffPlayed':
      // Com os Bônus cheios (regras 27), a carta entra no lugar da última, que vai ao cemitério.
      return move(event.replaced ? [event.card.id, event.replaced.id] : [event.card.id]);
    case 'Resurrected':
      return scene('RESURRECTED', [event.card.id]);
    case 'GuardPlayed':
    case 'GuardBroken':
    case 'DefenseBuffsBroken':
    case 'BuffRemoved':
      return move(event.cards.map((c) => c.id));
    case 'CardsRemovedFromRow':
      return move(event.cards.map((c) => c.id));
    case 'TrapUsed':
    case 'Sacrificed':
      return move([event.card.id, event.target.id]);
    case 'RowDevastated':
      // A cena desenha as cópias caindo no abismo; as cartas da mesa vão ao cemitério na hora (sub-projeto 6 §7.4).
      return scene('DEVASTATION');
    case 'CardStolen':
      return bannerMoving([event.card.id, event.ace.id]);
    case 'BuffStolen':
      return bannerMoving([event.card.id, ...event.aces.map((c) => c.id)]);
    case 'HandLimitPenalty':
      // A compra reduzida (FEWER, a cada Equipar de quem tem especiais na mão, regra 15) não move carta: passa quieta e fica no histórico.
      return event.cards.length === 0 ? plain('quiet') : bannerMoving(event.cards.map((c) => c.id));
    case 'InitiativeCapPenalty':
      return bannerMoving(event.cards.map((c) => c.id));
    case 'DevastationCast':
      // Só abre a janela de reação do alvo: a cena é a da fileira que cai (`RowDevastated`) ou a cancelada.
      return bannerMoving([event.k.id, event.a.id, event.x.id]);
    case 'DevastationCanceled':
      return scene('DEVASTATION_CANCELED');
    case 'LuckPrizeLost':
      // O prêmio do Slot se desfaz (a quina acabou): uma batida curta, sem carta da mesa, em que o selo esmaece na fileira (`fx.prizeLost`).
      return move();
    case 'LuckSlotDrawn':
      // A roleta: ao vivo dura a folga do Slot no protocolo (`slotAllowanceMs`, em `buildTimeline`); no `catchUp`, como as outras cenas,
      // vira a faixa com o texto. A especial sorteada é usada logo depois, nas batidas dela.
      return scene('LUCK_SLOT');
    case 'LuckSlotEmpty':
      return plain('banner');
    case 'ExtraDrawEarned':
      // As três cartas brilham e os fios de luz vão ao monte (`TrioThreads`): nenhuma carta sai do lugar.
      return move();
    case 'ExtraDrawn':
      // A faixa diz a carta comprada; ao vivo ela aparece grande no centro (o momento, abaixo) e entra no jogo na batida seguinte.
      return plain('banner');
    case 'ExtraPlaced':
      // Sem fileira que a aceite, ela vai ao cemitério, e a faixa diz.
      return event.row ? move([event.card.id]) : bannerMoving([event.card.id]);
    case 'LuckSpecialUsed':
      // O efeito da especial tem a batida própria (`BuffPlayed`, `GuardPlayed`, `TrapUsed`...); este só diz como terminou. Na Compra extra,
      // sem a cena do Slot, a que volta ao cemitério diz isso na faixa.
      return plain(isReturnedExtra(event) ? 'banner' : 'quiet');
    case 'StealDamage':
    case 'PoisonTicked':
      return plain('damage');
    case 'EffectEnded':
      // Só o gelo tem batida: ele quebra. As outras marcas somem com a do lançamento que as tirou, ou no prazo, caladas.
      return event.effect === 'FREEZE' ? move((event.dead ?? []).map((c) => c.id)) : plain('quiet');
    case 'LifeStolen':
    case 'Healed':
      // A da reconexão (`catchUp`): o "+N" de antes, e a que não curou nada passa quieta. Ao vivo, `buildTimeline` a faz batida de cura.
      return plain(event.amount > 0 ? 'damage' : 'quiet');
    // A carta que fica (`RowCardKept`, regra 8, decisoes.md 2026-11-30 (3)): a batida só liga o cadeado dela (`keptShown`), dentro do teto
    // de decisão.
    case 'DeckReshuffled':
    case 'AttackDeclared':
    case 'AbsoluteDefenseEnded':
    case 'RowCardKept':
      return move();
    case 'DeathTicked':
      // Se uma se desfaz, as vizinhas esperam para fechar o lugar dela. Sem morta, nenhuma sai do lugar.
      return move(event.dead.length > 0 ? event.cards : []);
    default: {
      const unreachable: never = event;
      throw new Error(`evento sem batida: ${JSON.stringify(unreachable)}`);
    }
  }
}

function baseDuration(kind: Classified['kind'], scene: SceneKind | null): number {
  if (kind === 'quiet') return 0;
  return kind === 'scene' ? RARE_SCENE_MS[scene!] : BEAT_MS[kind];
}

/**
 * Os eventos só têm batida quieta (a confirmação do Equipar, a janela que fecha): o `state` não anima nada e não corta a linha do tempo
 * em curso (`useBeatPlayer`; decisoes.md 2026-11-03 (1), ponto 17). Sem evento nenhum não conta: é o começo de uma partida.
 */
export function quietOnly(events: readonly GameEvent[]): boolean {
  // A cura toca ao vivo também com a vida cheia (decisoes.md 2026-11-23 (10)): nunca é quieta.
  return events.length > 0 && events.every((event) => event.type !== 'Healed' && event.type !== 'LifeStolen' && classify(event).kind === 'quiet');
}

/** O que é seu e ganha fita sem ser faixa: a frente da sua Defesa que fica, e o J a mais que arma o Absoluto de novo. */
const hasOwnRibbon = (event: GameEvent): boolean =>
  event.type === 'RowCardKept' ? event.reason === 'NO_ATTACK' : event.type === 'BuffPlayed' && event.as === 'J' && event.replaced !== undefined;

export function buildTimeline(events: GameEvent[], options: TimelineOptions): Beat[] {
  if (options.mode === 'resync') return [];
  const catchUp = options.mode === 'catchUp';

  // 1. Tipo e duração base. No `catchUp` as cenas viram faixa e tudo anda em velocidade dobrada.
  const visibleEvents = !catchUp && options.skipForcedReaction
    ? events.filter((event) => event.type !== 'ReactionWindowOpened' || event.responder !== options.viewer)
    : events;
  const plainAttack = !visibleEvents.some(({ type }) => type === 'AbsoluteAttack' || type === 'ReflectTriggered');
  // Os Slots do passo, na ordem: o índice é o que o `spin` leva (os dois lados contam igual, a partir dos mesmos eventos).
  let slots = 0;
  const items = visibleEvents.map((event, index) => {
    // A cura ao vivo (decisoes.md 2026-11-23 (9) e (10)): batida própria, sem teto, também com a vida cheia; a folga dela no relógio é
    // `healsMs` (protocolo), e no Roubo o bruto é o `value` do `StealDamage` de quem curou, mais perto antes dela no passo.
    if (!catchUp && (event.type === 'Healed' || event.type === 'LifeStolen' || event.type === 'PoisonTicked')) {
      const steal = event.type === 'Healed' && event.source === 'STEAL' ? visibleEvents.slice(0, index).findLast((before) => before.type === 'StealDamage' && before.player === event.player) : undefined;
      return {
        event,
        kind: 'heal' as Beat['kind'],
        cards: [] as string[],
        scene: null as SceneKind | null,
        baseMs: HEAL_MS,
        uncapped: true,
        hit: null as Beat['hit'],
        absorbed: false,
        phases: null as (typeof MOMENT_MS)[keyof typeof MOMENT_MS] | null,
        superSteal: null as { own: boolean } | null,
        teach: false,
        stealValue: steal?.type === 'StealDamage' ? steal.value : null,
        slot: null as Beat['slot'] | null,
      };
    }
    const classified = classify(event);
    const flattened = catchUp && classified.kind === 'scene';
    const kind: Classified['kind'] = flattened ? 'banner' : classified.kind;
    const scene = flattened ? null : classified.scene;
    // A roleta ao vivo: a abertura, a espera do GIRAR e o giro, somados à folga do protocolo (`slotAllowanceMs`). Também com movimento
    // reduzido: o relógio segue a folga do servidor, como no pular.
    const slot: Beat['slot'] | null = !catchUp && event.type === 'LuckSlotDrawn'
      ? { index: slots++, owner: event.player, introMs: SLOT_INTRO_MS, waitMs: SLOT_WAIT_MS, spinMs: slotSpinMs(event), special: event.card.kind !== 'NUM' }
      : null;
    const held = !catchUp && event.type === 'InitiativeDecided';
    const activation = event.type === 'MausoleumActivated' && !catchUp;
    const baseMs = activation ? (options.reducedMotion ? 0 : mausoleumActivationMs(event))
      : slot ? slot.introMs + slot.waitMs + slot.spinMs : held ? INITIATIVE_BANNER_MS : baseDuration(kind, scene) / (catchUp ? 2 : 1);
    return {
      event,
      kind: (activation ? 'mausoleum' : kind) as Beat['kind'],
      cards: classified.cards,
      scene,
      baseMs,
      uncapped: activation || held || slot !== null || scene !== null,
      hit: null as Beat['hit'],
      absorbed: false,
      phases: null as (typeof MOMENT_MS)[keyof typeof MOMENT_MS] | null,
      superSteal: null as { own: boolean } | null,
      teach: false,
      stealValue: null as number | null,
      slot,
    };
  });
  // A faixa que ensina a cura passiva, só ao vivo: na primeira cura da Defesa que curou algo.
  if (!catchUp && options.teachHeal) {
    const first = items.find(({ event }) => event.type === 'Healed' && event.source === 'DEFENSE' && event.amount > 0);
    if (first) first.teach = true;
  }
  // Os momentos (bloco A dos pontos do playtest, ponto 1), só ao vivo: a especial de quem não é `viewer` vira `moment`; online (A9a), a
  // sua segura o tempo do momento que o oponente vê. As duas contas seguem `momentsMs`, evento a evento (o `TurnStarted` zera).
  const viewer = options.viewer ?? null;
  if (!catchUp && viewer !== null) {
    const other: PlayerId = viewer === 'p1' ? 'p2' : 'p1';
    let theirs = options.momentsBefore ?? 0;
    let mine = options.ownMomentsBefore ?? 0;
    for (const item of items) {
      const seen = momentsMs([item.event], viewer, theirs);
      theirs = seen.count;
      if (seen.ms > 0) {
        item.kind = 'moment';
        item.baseMs = seen.ms;
        item.uncapped = true;
        item.phases = item.event.type === 'EffectCast' ? MOMENT_MS.effect : seen.ms === SPECIAL_MOMENT_MS.first ? MOMENT_MS.first : MOMENT_MS.next;
      }
      // A carta da Compra extra sai do monte e fica grande no centro, dos dois lados, com a faixa e sem véu; a duração é a do ritmo.
      if (item.event.type === 'ExtraDrawn') {
        item.kind = 'moment';
        item.phases = MOMENT_MS.first;
      }
      // O Roubo S+ (spec 2026-12-03-roubo-s-mais §6.1): a Lâmina toca dos dois lados, com as fases dela; quem roubou também assiste.
      if (item.event.type === 'BuffStolen') {
        item.kind = 'moment';
        item.baseMs = SUPER_STEAL_MS;
        item.uncapped = true;
        item.phases = null;
        item.superSteal = { own: item.event.player === viewer };
      }
      if (!options.holdOwnMoments) continue;
      const shown = momentsMs([item.event], other, mine);
      mine = shown.count;
      if (shown.ms > 0) {
        // O Ás, o Sacrifício e o Roubo quebram ou levam uma carta no impacto: a sua jogada seguinte espera também o fim dele.
        item.baseMs = shown.ms + (MOMENT_TAIL_PLAYS.has(item.event.type) ? MOMENT_TAIL_MS : 0);
        item.uncapped = true;
      }
    }
  }
  // O golpe do Ataque Absoluto acontece dentro da cena dele (sub-projeto 6 §7.1): o `DamageDealt` do mesmo atacante que vem
  // depois da cena vira o golpe dela. Entre os dois só pode haver a Guarda que o Ataque Absoluto quebra inteira (`GuardBroken`,
  // que segue como batida própria), as Q que o Reflect quebra (`DefenseBuffsBroken`, regras 16) e batidas quietas.
  items.forEach((item, i) => {
    // O dano devolvido pelo Reflect já é o evento da cena: acende nela, na volta dourada, e não há batida a absorver.
    if (item.scene === 'REFLECT_TRIGGERED' && item.event.type === 'ReflectTriggered' && item.event.damage > 0) item.hit = { event: item.event, atMs: 0 };
    if (item.scene !== 'ABSOLUTE_ATTACK' || item.event.type !== 'AbsoluteAttack') return;
    const attacker = item.event.player;
    for (const next of items.slice(i + 1)) {
      if (next.kind === 'quiet' || next.event.type === 'GuardBroken' || next.event.type === 'DefenseBuffsBroken') continue;
      if (next.event.type === 'DamageDealt' && next.event.attacker === attacker) {
        item.hit = { event: next.event, atMs: 0 };
        next.kind = 'quiet';
        next.baseMs = 0;
        next.absorbed = true;
      }
      return;
    }
  });
  // O golpe final (bloco B dos pontos do playtest, ponto 15), só ao vivo: o `DamageDealt` do vencedor que leva a vida do outro a zero
  // (a batida não quieta mais perto antes do `GameOver` pela vida) vira a cena, com o golpe nela mesma, como o Reflect que devolve dano.
  // O golpe absorvido pelo Ataque Absoluto já é quieto aqui, e o dano devolvido pelo Reflect não é `DamageDealt`: ficam com as cenas deles.
  if (!catchUp) {
    items.forEach((item, i) => {
      const over = item.event;
      if (over.type !== 'GameOver' || over.result.kind !== 'WIN' || over.result.reason !== 'HP') return;
      const blow = items.slice(0, i).findLast((before) => before.kind !== 'quiet');
      if (blow?.event.type !== 'DamageDealt' || blow.event.attacker !== over.result.winner) return;
      blow.kind = 'scene';
      blow.scene = 'FINAL_BLOW';
      blow.baseMs = RARE_SCENE_MS.FINAL_BLOW;
      blow.uncapped = true;
      blow.hit = { event: blow.event, atMs: 0 };
    });
  }

  // A saída de fileira ao cemitério (2026-12-11, "Saída 1 + 3"), só ao vivo e com movimento: as saídas seguidas (as duas do golpe)
  // dividem uma batida de `ROW_EXIT.beatMs`, a seguinte partindo `staggerMs` depois. Ficam fora do teto, como a cura (pedido do autor: contra o
  // bot o voo era espremido no teto ou cortado pela jogada dele): o protocolo dá a folga (`ROW_EXIT_MS` em `stepAllowanceMs`), e o bot espera.
  if (!catchUp && !options.reducedMotion) {
    let run: typeof items = [];
    const flush = () => {
      const tail = Math.max(ROW_EXIT.beatMs - ROW_EXIT.staggerMs * (run.length - 1), ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs);
      run.forEach((item, i) => {
        item.baseMs = i < run.length - 1 ? ROW_EXIT.staggerMs : tail;
        item.uncapped = true;
      });
      run = [];
    };
    for (const item of items) {
      if (item.kind === 'quiet') continue;
      if (item.event.type === 'CardsRemovedFromRow' && item.kind === 'move') run.push(item);
      else flush();
    }
    flush();
  }

  // A especial que você equipa da mão (2026-12-12) voa em curva até a vaga, como a saída ao cemitério: só ao vivo e com movimento, a batida
  // dura o voo inteiro (`SPECIAL_EQUIP_MS`), fora do teto. Online ela já segura o momento que o oponente vê, mais longo. A que voltou do
  // cemitério no mesmo passo (a mesma conta do `fromGrave`, abaixo) não sai da mão: segue como está.
  if (options.mode === 'live' && !options.reducedMotion && viewer !== null) {
    const back = new Set<string>();
    for (const item of items) {
      const { event } = item;
      if (event.type === 'SpecialResurrected' && event.outcome !== 'RETURNED') back.add(event.card.id);
      // A especial que o Slot sorteou também vem do cemitério, e não da mão. O `LuckSpecialUsed` é quem marca (como o `SpecialResurrected`):
      // o Ás com alvo e o Selvagem chegam num `state` à parte, depois da escolha do dono, sem o `LuckSlotDrawn`. A da Compra extra voa do
      // centro da mesa, com a mesma folga da que sai da mão.
      if (event.type === 'LuckSpecialUsed' && event.outcome !== 'RETURNED' && event.source !== 'EXTRA_DRAW') back.add(event.card.id);
      if ((event.type !== 'BuffPlayed' && event.type !== 'GuardPlayed') || event.player !== viewer || item.kind !== 'move') continue;
      const played = event.type === 'BuffPlayed' ? event.card : event.cards[0];
      if (played === undefined || back.delete(played.id)) continue;
      item.baseMs = Math.max(item.baseMs, SPECIAL_EQUIP_MS);
      item.uncapped = true;
    }
  }

  // O ritmo de leitura (spec 2026-12-14): a fronteira dos turnos (as faixas, a ordem, a janela do oponente, o golpe, a Guarda, a revelação, o
  // turno sem ataque, o reembaralhar, a iniciativa) toca no tempo do protocolo, fora do teto de decisão, que dá a folga dela. Só ao vivo e com
  // quem vê (como os momentos); a batida que outra regra já tirou do teto (cena, momento, cura, saída, voo) fica com a duração dela. A lista é a
  // já filtrada: a janela que o `skipForcedReaction` tira é a sua, de ritmo 0.
  if (options.mode === 'live' && viewer !== null) {
    const paces = paceBeatsMs(visibleEvents, viewer);
    items.forEach((item, i) => {
      const pace = paces[i] ?? 0;
      // A faixa da iniciativa já está fora do teto de decisão, mas divide o do ritmo (`PACE_CAP_MS`) com as outras, como na folga do protocolo.
      if (item.event.type === 'InitiativeDecided') item.baseMs = Math.min(item.baseMs, pace);
      if (pace === 0 || item.uncapped || item.kind === 'quiet') return;
      item.baseMs = pace;
      item.uncapped = true;
    });
  }

  // 2. Escala proporcional para caber no teto (o menor dos que valem). As cenas raras e a faixa da iniciativa ficam de fora: não
  // encolhem nem contam no teto. Arredonda para baixo, para nunca passar do teto por causa do arredondamento.
  const caps: number[] = [];
  if (catchUp) caps.push(CATCH_UP_CAP_MS);
  if (options.decisionPending) caps.push(DECISION_CAP_MS);
  const totalMs = items.reduce((sum, item) => sum + (item.uncapped ? 0 : item.baseMs), 0);
  const cap = Math.min(...caps, Infinity);
  const scale = totalMs > cap ? cap / totalMs : 1;

  // 3. Início absoluto de cada batida e, nas cenas, a inversão (se a regra deixar). O Ataque Absoluto que bate num Reflect
  // cede a inversão à cena do Reflect que devolve o golpe, que vem logo depois: o negativo da gravura fica com o desfecho.
  const reflected = items.some((item) => item.scene === 'REFLECT_TRIGGERED');
  const beats: Beat[] = [];
  const collected = new Map<string, SpecialCard>();
  const bought = new Set<string>();
  let startMs = 0;
  let lastInvertEndMs = -Infinity;
  for (const item of items) {
    const itemScale = item.uncapped ? 1 : scale;
    const durationMs = Math.floor(item.baseMs * itemScale);
    let invert: Beat['invert'] = null;
    const yields = reflected && item.scene === 'ABSOLUTE_ATTACK';
    if (item.scene !== null && !NO_INVERT.has(item.scene) && !options.reducedMotion && !yields) {
      const holdMs = Math.floor(SCENE_INVERT_HOLD_MS * itemScale);
      const atMs = startMs + Math.floor(SCENE_INVERT_LEAD_MS[item.scene] * itemScale);
      if (holdMs >= INVERT_MIN_HOLD_MS && atMs - lastInvertEndMs >= INVERT_COOLDOWN_MS) {
        invert = { atMs, holdMs };
        lastInvertEndMs = atMs + holdMs;
      }
    }
    const hit = item.hit && { event: item.hit.event, atMs: startMs + HIT_AT[item.scene!]! };
    const moment: Beat['moment'] = item.superSteal
      ? {
          flyAtMs: startMs + SUPER_STEAL_AT.strikeAt,
          impactAtMs: startMs + SUPER_STEAL_AT.impactAt,
          arriveAtMs: startMs + SUPER_STEAL_AT.arriveAt,
          ...(item.superSteal.own ? { own: true as const } : {}),
        }
      : item.phases && {
          flyAtMs: startMs + item.phases.flipMs + item.phases.plateMs,
          impactAtMs: startMs + durationMs,
          ...(item.event.type === 'ExtraDrawn' ? { own: true as const } : {}),
        };
    const { event } = item;
    if (event.type === 'SpecialResurrected' && event.outcome !== 'RETURNED') collected.set(event.card.id, event.card);
    // O Slot usa a especial sorteada como a Ressurreição S+: ela sai do cemitério, nunca da mão. A que volta ao cemitério não voa a lugar nenhum.
    if (event.type === 'LuckSpecialUsed' && event.outcome !== 'RETURNED') {
      collected.set(event.card.id, event.card);
      if (event.source === 'EXTRA_DRAW') bought.add(event.card.id);
    }
    const playedId = event.type === 'BuffPlayed' || event.type === 'TrapUsed' ? event.card.id
      : event.type === 'GuardPlayed' ? event.cards[0]?.id
      : event.type === 'CardStolen' ? event.ace.id : undefined;
    const fromGrave = playedId && !catchUp ? collected.get(playedId) : undefined;
    if (fromGrave) collected.delete(fromGrave.id);
    const graveImpactAtMs = fromGrave && !moment && !options.reducedMotion && (event.type === 'TrapUsed' || event.type === 'CardStolen')
      ? startMs + Math.min(350, Math.floor(durationMs * 0.72)) : undefined;
    beats.push({
      event: item.event,
      kind: item.kind,
      startMs,
      durationMs,
      cards: item.cards,
      scene: item.scene,
      invert,
      hit,
      absorbed: item.absorbed,
      held: item.uncapped,
      intercepted: yields,
      moment,
      teach: item.teach,
      heal: item.kind === 'heal' ? { arriveAtMs: startMs + HEAL_MOTION.arriveAt, stealValue: item.stealValue } : null,
      ...(options.mode === 'live' && 'player' in event && event.player === viewer && hasOwnRibbon(event) ? { ribbon: true as const } : {}),
      ...(fromGrave ? { fromGrave, ...(bought.has(fromGrave.id) ? { fromDeck: true as const } : {}) } : {}),
      ...(graveImpactAtMs !== undefined ? { graveImpactAtMs } : {}),
      ...(item.slot ? { slot: item.slot } : {}),
      ...(!catchUp && event.type === 'GuardBroken' && plainAttack ? { stealHeld: true as const } : {}),
    });
    startMs += durationMs;
  }
  const reeled = reelDelivered(beats);
  for (const beat of beats) if (beat.fromGrave && reeled.has(beat.fromGrave.id)) beat.reeled = true;
  return beats;
}

/** Para onde a carta do Slot vai na entrega: a fileira (o número), os Bônus, a Guarda, a escolha do dono ou o cemitério. */
export type SlotDelivery = 'ROW' | 'ATK_BUFFS' | 'DEF_BUFFS' | 'GUARD' | 'CHOICE' | 'GRAVEYARD';

/**
 * O destino da carta sorteada na batida `index` (o `LuckSlotDrawn`). A numérica vai à fileira. A especial segue o `LuckSpecialUsed` seguinte
 * da mesma carta, pelo papel (o Selvagem como J vai aos Bônus do Ataque): J nos Bônus do Ataque, Q nos da Defesa, K na Guarda, e a devolvida
 * (`RETURNED`) ao cemitério. Sem ele, o dono escolhe depois da cena (o Ás com alvo e o Selvagem): a escolha. O Ás usado no mesmo passo não
 * acontece hoje (o Ás com alvo pede a escolha, e o sem alvo volta ao cemitério); se vier, também fica na escolha, o centro da roleta.
 */
export function slotDelivery(beats: readonly Beat[], index: number): SlotDelivery {
  const event = beats[index]?.event;
  if (event?.type !== 'LuckSlotDrawn' || event.card.kind === 'NUM') return 'ROW';
  const cardId = event.card.id;
  const used = beats.slice(index + 1).find((beat) => beat.event.type === 'LuckSpecialUsed' && beat.event.card.id === cardId)?.event;
  if (used?.type !== 'LuckSpecialUsed') return 'CHOICE';
  if (used.outcome === 'RETURNED') return 'GRAVEYARD';
  switch (used.role) {
    case 'J':
      return 'ATK_BUFFS';
    case 'Q':
      return 'DEF_BUFFS';
    case 'K':
      return 'GUARD';
    default:
      return 'CHOICE';
  }
}

/** As especiais que a cena da roleta (`LUCK_SLOT`) leva até uma zona da mesa (os Bônus ou a Guarda): as que ela voa até lá. */
export function reelDelivered(beats: readonly Beat[]): ReadonlySet<string> {
  const ids = new Set<string>();
  beats.forEach((beat, index) => {
    if (beat.scene !== 'LUCK_SLOT' || beat.event.type !== 'LuckSlotDrawn') return;
    const delivery = slotDelivery(beats, index);
    if (delivery === 'ATK_BUFFS' || delivery === 'DEF_BUFFS' || delivery === 'GUARD') ids.add(beat.event.card.id);
  });
  return ids;
}

/** Duração total da linha do tempo, em ms. */
export function timelineMs(beats: Beat[]): number {
  const last = beats.at(-1);
  return last ? last.startMs + last.durationMs : 0;
}

/** Instante (ms desde o começo) de cada troca claro ↔ escuro, em ordem: a ida e a volta de cada inversão. */
export function luminanceSwitches(beats: Beat[]): number[] {
  return beats.flatMap((beat) => (beat.invert ? [beat.invert.atMs, beat.invert.atMs + beat.invert.holdMs] : []));
}
