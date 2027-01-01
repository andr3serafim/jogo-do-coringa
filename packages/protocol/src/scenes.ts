// Folga de cena (sub-projeto 6 §9): durante uma cena rara o relógio para. A tabela é uma só, lida pelo núcleo do servidor
// (que estende o prazo da decisão pela folga) e pela linha do tempo da web (que toca a cena nesse tempo). Desde o bloco A dos pontos do
// playtest, o momento da especial do oponente também dá folga (`momentsMs`), e o bot do treino espera os dois do mesmo jeito.
import type { GameEvent, PlayerId } from '@coringa/engine';

/**
 * Duração (ms) da cena de cada evento que tem uma. Cada fatia do sub-projeto 6 atualiza o valor da cena que refaz: a fatia 2 deu
 * ao Ataque e à Defesa Absolutos os tempos do protótipo (4,5 s e 4,8 s); a fatia 3, à Exódia (5,8 s) e à Devastação, que passou a
 * ser a da fileira que cai (`RowDevastated`, 3,1 s) ou a cancelada (1,4 s). O lançamento (`DevastationCast`) só abre a janela de
 * reação do alvo, e não tem cena. A fatia 4 deu ao Reflect as três cenas dele: o espelho que se forma (1,5 s), o cometa que volta dele
 * (3,8 s) e os dois espelhos que trincam (1,4 s). A fatia 4b deu à Ressurreição, que não tinha cena, os 4,6 s do protótipo.
 */
export const SCENE_MS: Readonly<Partial<Record<GameEvent['type'], number>>> = {
  Exodia: 5_800,
  AbsoluteAttack: 4_500,
  AbsoluteDefenseStarted: 4_800,
  RowDevastated: 3_100,
  DevastationCanceled: 1_400,
  ReflectPlayed: 1_500,
  ReflectTriggered: 3_800,
  ReflectCanceled: 1_400,
  Resurrected: 4_600,
};

/** Teto da folga de um passo: duas cenas no mesmo passo somam, até aqui. */
export const SCENE_ALLOWANCE_CAP_MS = 8_000;
export const MAUSOLEUM_FUSION_MS = 4_060;
export const MAUSOLEUM_REVEAL_MS = 760;

/**
 * A fusão e os efeitos da especial recolhida precisam caber integralmente na mesma folga. O Veneno e a Morte também: agem no começo da rodada, no
 * mesmo passo da cena que fechou a anterior.
 */
const WHOLE_STEP: ReadonlySet<string> = new Set(['MausoleumActivated', 'SpecialResurrected', 'LuckSpecialUsed', 'PoisonTicked', 'DeathTicked']);
export function sceneAllowanceCapMs(events: readonly { type: string }[]): number {
  return events.some((event) => WHOLE_STEP.has(event.type)) ? 16_000 : SCENE_ALLOWANCE_CAP_MS;
}

export function mausoleumActivationMs(event: { source: string }): number {
  return event.source === 'FUSION' ? MAUSOLEUM_FUSION_MS : MAUSOLEUM_REVEAL_MS;
}

/** A folga que os eventos de um passo dão ao prazo: a soma das cenas, até o teto. */
export function sceneAllowanceMs(events: readonly (SlotEvent & { source?: string })[]): number {
  let total = 0;
  for (const event of events) {
    total += event.type === 'MausoleumActivated'
      ? mausoleumActivationMs({ source: event.source ?? 'FUSION' })
      : SCENE_MS[event.type as GameEvent['type']] ?? 0;
  }
  return Math.min(total, sceneAllowanceCapMs(events));
}

/**
 * A abertura com os decks (spec 2026-12-22-busca-casual §2.4): na partida 1 de toda sala online, os dois lados se apresentam antes do
 * Equipar. Fica fora do `stepAllowanceMs` de propósito: não vem de evento, e o treino, que lê a mesma conta, não tem abertura. O servidor a
 * soma à folga da largada e marca o `state` (`opening`); a web a toca inteira neste tempo (`model/opening.ts`).
 */
export const OPENING_MS = 4_450;

/**
 * O sorteio da iniciativa: em toda partida, antes da rodada 1, a espada gira e mostra quem começa com ela. Como a abertura, não vem de evento:
 * o servidor o soma à folga da largada e marca o `state` (`drawing`), e a sala do treino faz o mesmo. A web toca neste tempo
 * (`model/initiative-draw.ts`).
 */
export const INITIATIVE_DRAW_MS = 5_700;

/**
 * O momento da jogada especial do oponente (bloco A dos pontos do playtest, ponto 1; `decisoes.md` 2026-11-03 (4) e (5)): quem não
 * jogou vê a carta grande no centro da mesa e uma placa com o que ela fez. O primeiro do turno dura `first`; os seguintes, no mesmo
 * turno, `next` (o Bot joga em média 1,1 especial por turno, e um quarto dos turnos tem duas).
 */
export const SPECIAL_MOMENT_MS = { first: 1_600, next: 1_100 } as const;

/**
 * O que o impacto do momento ainda mostra depois do fim da batida: o racha e o tremor do alvo e a ida da carta ao cemitério (a web confere a
 * conta contra os tempos da mesa). Quem age sem pensar logo depois do momento de um Ás espera também isto, ou a jogada seguinte corta o alvo
 * quebrando: o PASS do respondente depois do Ás dele na janela de reação (o passe automático, online), o Bot na janela, no treino, e,
 * online, a sua jogada seguinte depois da sua especial que tem impacto (`MOMENT_TAIL_PLAYS`).
 */
export const MOMENT_TAIL_MS = 480;

/** As especiais cujo impacto quebra ou leva uma carta (o alvo estoura, o Ás vai ao cemitério, a numérica roubada voa): as que têm cauda. */
export const MOMENT_TAIL_PLAYS: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>([
  'TrapUsed',
  'Sacrificed',
  'CardStolen',
  'BuffStolen',
  'EffectCast',
]);

/** As jogadas especiais que viram momento para quem não jogou. O Reflect, a Devastação e a Ressurreição têm cena própria. */
export const MOMENT_PLAYS: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>([
  'BuffPlayed',
  'GuardPlayed',
  'TrapUsed',
  'Sacrificed',
  'CardStolen',
  'BuffStolen',
  'EffectCast',
]);

/**
 * O efeito lançado pelo oponente (spec 2026-12-31-efeitos-rpg): o par vira junto no centro, e a placa diz o que ele faz. Mais longo que as outras
 * especiais, sempre: é a hora em que o jogador aprende o efeito.
 */
export const EFFECT_MOMENT_MS = 2_200;

/**
 * O Roubo S+ (spec 2026-12-03-roubo-s-mais §6): os 2 Ases sobem, viram um, cortam a carta dele e ela pousa nos Bônus de quem roubou. O
 * momento tem duração própria, no lugar de `SPECIAL_MOMENT_MS`, e quem roubou também assiste: o relógio dele não corre na animação.
 * 2,4 s (D11): o autor achou a 1ª versão, de 1,8 s, rápida demais da fusão ao equipar, e na 2ª pediu o golpe acelerado.
 */
export const SUPER_STEAL_MS = 2_400;

/** Quem jogou a especial do evento, ou `null` se ele não é uma das `MOMENT_PLAYS`. */
function momentPlayer(event: GameEvent): PlayerId | null {
  switch (event.type) {
    case 'BuffPlayed':
    case 'GuardPlayed':
    case 'TrapUsed':
    case 'Sacrificed':
    case 'CardStolen':
    case 'BuffStolen':
    case 'EffectCast':
      return event.player;
    default:
      return null;
  }
}

/** O evento é um momento para quem vê do lado `viewer`: uma especial que outro jogou (com `viewer` `null`, a de qualquer um). */
export function isMomentFor(event: GameEvent, viewer: PlayerId | null): boolean {
  const player = momentPlayer(event);
  return player !== null && player !== viewer;
}

/**
 * O tempo dos momentos que `events` dão a quem vê do lado `viewer` (`null`: os dois lados contam) e a conta do turno depois deles.
 * `before` é quantos momentos o turno já teve; o `TurnStarted` zera a conta.
 */
export function momentsMs(events: readonly GameEvent[], viewer: PlayerId | null, before = 0): { ms: number; count: number } {
  let ms = 0;
  let count = before;
  for (const event of events) {
    if (event.type === 'TurnStarted') {
      count = 0;
    } else if (isMomentFor(event, viewer)) {
      if (event.type === 'BuffStolen') ms += SUPER_STEAL_MS;
      else if (event.type === 'EffectCast') ms += EFFECT_MOMENT_MS;
      else ms += count === 0 ? SPECIAL_MOMENT_MS.first : SPECIAL_MOMENT_MS.next;
      count += 1;
    }
  }
  return { ms, count };
}

/**
 * A cura (`decisoes.md` 2026-11-23 (9) e (10)): a carta que cura vira uma gota que sobe até a barra, e o carimbo bate com o bruto. A batida
 * fica fora do teto de decisão, e por isso dá folga ao relógio, como as cenas. Toca em todo `Healed`, também com a vida já cheia (o líquido
 * 0): a folga vale para todos.
 */
export const HEAL_MS = 1_400;

/** A folga das curas de um passo: `HEAL_MS` por `Healed`, por golpe do Roubo de vida (`LifeStolen`) e por gota do Veneno, que usa a mesma batida. */
export function healsMs(events: readonly { type: string }[]): number {
  return events.filter((event) => event.type === 'Healed' || event.type === 'LifeStolen' || event.type === 'PoisonTicked').length * HEAL_MS;
}

/**
 * A saída de fileira (2026-12-11): a carta gasta ou guardada descola, voa em curva ao cemitério e pousa com poeira e morcegos. As saídas
 * seguidas (as duas do golpe) dividem uma batida desta duração, fora do teto de decisão, e por isso dão folga ao relógio (e o bot do treino
 * espera o pouso), como a cura. Antes, contra o bot, o voo era cortado pela jogada dele ou espremido no teto.
 */
export const ROW_EXIT_MS = 1_330;

/** A folga das saídas de fileira de um passo: `ROW_EXIT_MS` por corrida de `CardsRemovedFromRow` seguidos. */
export function rowExitsMs(events: readonly { type: string }[]): number {
  let runs = 0;
  events.forEach((event, i) => {
    if (event.type === 'CardsRemovedFromRow' && events[i - 1]?.type !== 'CardsRemovedFromRow') runs += 1;
  });
  return runs * ROW_EXIT_MS;
}

/** O Roubo S+ de quem vê do lado `viewer`: ele também assiste (com `viewer` `null`, o momento já conta para os dois lados). */
function ownSuperStealsMs(events: readonly GameEvent[], viewer: PlayerId | null): number {
  if (viewer === null) return 0;
  return events.filter((event) => event.type === 'BuffStolen' && event.player === viewer).length * SUPER_STEAL_MS;
}

/**
 * A especial que você equipa da mão (2026-12-12): descola e voa em curva até a vaga, como a carta que vai ao cemitério, e assenta. É o voo
 * inteiro (o descolar, o voo e o assentar de `ROW_EXIT` na web, 1023 ms) com folga. Quem jogou não vê o momento: sem esta folga, no treino,
 * o K abre a janela de reação e o bot responde na hora, cortando o voo. Para o outro lado (e o servidor, com `viewer` `null`), o momento já
 * cobre.
 */
export const SPECIAL_EQUIP_MS = 1_030;

/**
 * O voo das especiais que `viewer` equipou da mão (com `viewer` `null`, o momento já conta para os dois lados). A que voltou do cemitério
 * no mesmo passo (`SpecialResurrected`), ou que o Slot da Sorte trouxe (`LuckSpecialUsed`), não sai da mão: não voa. A da Compra extra voa
 * do centro da mesa, onde os dois a viram, até a vaga, e conta.
 */
function ownEquipsMs(events: readonly GameEvent[], viewer: PlayerId | null): number {
  if (viewer === null) return 0;
  const fromGrave = new Set<string>();
  let flights = 0;
  for (const event of events) {
    if (event.type === 'SpecialResurrected' || (event.type === 'LuckSpecialUsed' && event.source !== 'EXTRA_DRAW')) fromGrave.add(event.card.id);
    if ((event.type !== 'BuffPlayed' && event.type !== 'GuardPlayed') || event.player !== viewer) continue;
    const played = event.type === 'BuffPlayed' ? event.card : event.cards[0];
    if (played && !fromGrave.has(played.id)) flights += 1;
  }
  return flights * SPECIAL_EQUIP_MS;
}

/**
 * O ritmo de leitura (spec `2026-12-14-ritmo-de-leitura-design.md`; o primeiro jogador novo desistiu porque "tudo acontecia muito rápido"): o
 * que acontece na fronteira dos turnos (as faixas de vez e rodada, a escolha da ordem, a janela de reação do oponente, o golpe, a Guarda e
 * as Q que quebram, a revelação do Equipar, o turno sem ataque, o cemitério que vira monte, a decisão da iniciativa) toca com um tempo
 * próprio, fora do teto de decisão da web, e dá folga ao relógio, para o bot do treino e o prazo do servidor esperarem. O nome é "ritmo",
 * e não "leitura": a web já chama de leitura o tempo em que a faixa fica no ar (`bannerReadMs`).
 */
export const PACE_MS: Readonly<Partial<Record<GameEvent['type'], number>>> = {
  RoundStarted: 900,
  TurnStarted: 900,
  OrderChosen: 1_100,
  ReactionWindowOpened: 900,
  AttackDeclared: 500,
  DamageDealt: 1_100,
  GuardBroken: 700,
  DefenseBuffsBroken: 700,
  RowCardKept: 900,
  InitiativeDecided: 1_200,
  // O Ataque Absoluto usado, com os 4 J que ficam (regras 27): a marca vira a do Roubo de vida, com a faixa.
  LifeStealReady: 1_600,
  // A trinca que vale uma Compra extra (regras 20; autor, 2026-12-22: até 2 s): as cartas brilham e os fios de luz vão ao monte.
  ExtraDrawEarned: 1_800,
  // A carta comprada, grande no centro da mesa e na faixa, antes de ela entrar no jogo; depois, o voo dela até a fileira (ou o cemitério).
  ExtraDrawn: 1_600,
  ExtraPlaced: 800,
  // A Morte (spec 2026-12-31-efeitos-rpg): os números caem juntos, e as cartas em 0 vão ao cemitério.
  DeathTicked: 1_100,
};

/** O gelo que quebra no fim do Congelamento. O fim dos outros efeitos não tem batida: a marca some sozinha. */
export const ICE_BREAK_MS = 700;

/** A faixa da decisão da iniciativa (autor, 2026-10-31); desde 2026-12-14 com folga, como o resto do ritmo. */
export const INITIATIVE_BANNER_MS = 1_200;
/** A revelação do Equipar do oponente: a primeira numérica voa nisto, e cada uma a mais parte `REVEAL_STAGGER_MS` depois. */
export const REVEAL_FLIGHT_MS = 740;
export const REVEAL_STAGGER_MS = 70;
/** Os versos do cemitério que voam ao monte quando ele acaba. */
export const RESHUFFLE_MS = 1_400;
/** Teto do ritmo de um passo: acima dele, as batidas de ritmo encolhem na proporção (para não ficar entediante). */
export const PACE_CAP_MS = 6_000;

/** A especial da Compra extra que voltou ao cemitério: sem vaga, sem alvo ou no tempo esgotado. */
export const isReturnedExtra = (event: GameEvent): boolean =>
  event.type === 'LuckSpecialUsed' && event.source === 'EXTRA_DRAW' && event.outcome === 'RETURNED';

/** O ritmo de um evento para quem vê do lado `viewer` (sem o teto). */
function eventPaceMs(event: GameEvent, viewer: PlayerId, absorbed: ReadonlySet<PlayerId>): number {
  switch (event.type) {
    case 'CardsPlaced':
      // A revelação: só a do outro lado voa; o seu rascunho já está na mesa.
      return event.player !== viewer && event.placements.length > 0 ? REVEAL_FLIGHT_MS + REVEAL_STAGGER_MS * (event.placements.length - 1) : 0;
    case 'ReactionWindowOpened':
      return event.responder !== viewer ? PACE_MS.ReactionWindowOpened! : 0;
    case 'RowCardKept':
      // No motor, `player` é o dono da carta que fica; quem encerrou a vez sem atacar é o outro.
      return event.reason === 'NO_ATTACK' && event.player === viewer ? PACE_MS.RowCardKept! : 0;
    case 'DamageDealt':
      // O golpe do Ataque Absoluto acontece dentro da cena dele, que já dá o tempo.
      return absorbed.has(event.attacker) ? 0 : PACE_MS.DamageDealt!;
    case 'LuckSpecialUsed':
      // A especial da Compra extra que não coube voa do centro ao cemitério, como a numérica.
      return isReturnedExtra(event) ? PACE_MS.ExtraPlaced! : 0;
    case 'EffectEnded':
      return event.effect === 'FREEZE' ? ICE_BREAK_MS : 0;
    case 'DeckReshuffled':
      return RESHUFFLE_MS;
    default:
      return PACE_MS[event.type] ?? 0;
  }
}

function sidePaceMs(events: readonly GameEvent[], viewer: PlayerId): number[] {
  const absorbed = new Set<PlayerId>();
  const raw = events.map((event) => {
    if (event.type === 'AbsoluteAttack') absorbed.add(event.player);
    return eventPaceMs(event, viewer, absorbed);
  });
  const total = raw.reduce((sum, ms) => sum + ms, 0);
  return total > PACE_CAP_MS ? raw.map((ms) => Math.floor((ms * PACE_CAP_MS) / total)) : raw;
}

const sum = (list: readonly number[]): number => list.reduce((total, ms) => total + ms, 0);

/**
 * O ritmo de cada evento do passo (0 para quem não tem), já encolhido para caber em `PACE_CAP_MS`. Com `viewer` `null` (o servidor), o do
 * lado que mais espera entre os dois assentos, nunca a soma: a revelação traz o `CardsPlaced` dos dois, e cada cliente toca só o do outro.
 */
export function paceBeatsMs(events: readonly GameEvent[], viewer: PlayerId | null): number[] {
  if (viewer !== null) return sidePaceMs(events, viewer);
  const p1 = sidePaceMs(events, 'p1');
  const p2 = sidePaceMs(events, 'p2');
  return sum(p2) > sum(p1) ? p2 : p1;
}

/** A soma do ritmo de um passo (`paceBeatsMs`). */
export function paceMs(events: readonly GameEvent[], viewer: PlayerId | null): number {
  return sum(paceBeatsMs(events, viewer));
}

/**
 * O Slot da Sorte (spec `2026-12-16-slot-da-sorte-design.md`, "Protocolo e servidor"): a roleta abre, espera o GIRAR do dono e gira até
 * entregar o prêmio. Os tempos que o relógio do servidor e o Bot do treino esperam moram aqui; os instantes finos do giro, na web
 * (`slot-motion.ts`), amarrados a estes por um teste.
 */
/** A moldura abre e a pool aparece, até o botão GIRAR. */
export const SLOT_INTRO_MS = 1_600;
/** A espera do GIRAR, contada de quando o botão aparece: sem clique, a roleta gira sozinha no fim dela. */
export const SLOT_WAIT_MS = 5_000;
/** O giro da numérica, do clique ao fim da entrega (6 s desde a prévia do autor, 2026-12-21: mais suspense no fim). */
export const SLOT_SPIN_MS = 6_000;
/** O que a especial soma ao giro: a câmera lenta e o carimbo "CARTA ESPECIAL!". */
export const SLOT_SPECIAL_EXTRA_MS = 600;
/** A espera do Bot (e do replay) antes de girar. */
export const SLOT_BOT_WAIT_MS = 1_000;

/**
 * O que as contas do Slot leem de um evento. O tipo serve a qualquer evento; só o `LuckSlotDrawn` entra nas contas, e ele sempre tem o
 * `player` (o dono do Slot) e a `card`.
 */
export type SlotEvent = { type: string; player?: PlayerId; card?: { kind: string } };

/** A espera do GIRAR do Slot de `owner`: `SLOT_WAIT_MS` para quem joga, `SLOT_BOT_WAIT_MS` para o Bot do treino. */
export type SlotWait = (owner: PlayerId) => number;

/** O giro de um Slot, do clique ao fim da entrega: a especial soma o extra dela. */
export function slotSpinMs(event: SlotEvent): number {
  return SLOT_SPIN_MS + (event.card?.kind !== 'NUM' ? SLOT_SPECIAL_EXTRA_MS : 0);
}

/** A folga de um Slot: abertura, espera do GIRAR e giro. */
export function slotAllowanceMs(event: SlotEvent, waitMs = SLOT_WAIT_MS): number {
  return SLOT_INTRO_MS + waitMs + slotSpinMs(event);
}

const slotWaitMs = (event: SlotEvent, slotWait?: SlotWait): number => (slotWait ? slotWait(event.player!) : SLOT_WAIT_MS);

/** A folga dos Slots de um passo: a de cada `LuckSlotDrawn`, fora do teto das cenas. */
export function slotsMs(events: readonly SlotEvent[], slotWait?: SlotWait): number {
  return events.reduce((total, event) => total + (event.type === 'LuckSlotDrawn' ? slotAllowanceMs(event, slotWaitMs(event, slotWait)) : 0), 0);
}

/**
 * A folga sem Slot de um passo (ou de uma fatia dele): as cenas, os momentos que quem vê do lado `viewer` assiste, o seu Roubo S+, o voo
 * das suas especiais, as curas e as saídas de fileira, até o teto; e, fora dele, o ritmo de leitura, que tem o teto dele (`PACE_CAP_MS`).
 */
function unslottedAllowanceMs(events: readonly GameEvent[], viewer: PlayerId | null, before = 0): number {
  const moments = momentsMs(events, viewer, before).ms + ownSuperStealsMs(events, viewer) + ownEquipsMs(events, viewer);
  return Math.min(sceneAllowanceCapMs(events), sceneAllowanceMs(events) + moments + healsMs(events) + rowExitsMs(events)) + paceMs(events, viewer);
}

/** As posições dos `LuckSlotDrawn` do passo, na ordem. */
function slotIndexes(events: readonly GameEvent[]): number[] {
  return events.flatMap((event, index) => (event.type === 'LuckSlotDrawn' ? [index] : []));
}

/**
 * O que toca antes do `slot`-ésimo Slot do passo (0, 1, …), a partir do Slot anterior (ou do começo do passo): a folga sem Slot dessa
 * fatia, vista pelo servidor (os dois lados). Sem esse Slot, 0.
 */
export function slotLeadMs(events: readonly GameEvent[], slot: number): number {
  const indexes = slotIndexes(events);
  const at = indexes[slot];
  if (at === undefined) return 0;
  return unslottedAllowanceMs(events.slice(slot === 0 ? 0 : indexes[slot - 1]! + 1, at), null);
}

/**
 * O que falta do passo quando o `slot`-ésimo Slot gira: o giro dele, cada Slot seguinte (o que toca antes dele e a folga dele) e a folga
 * sem Slot do que vem depois do último. O servidor não passa `slotWait` (dois humanos, `SLOT_WAIT_MS`); o treino passa a do Bot. Sem esse
 * Slot, 0.
 *
 * As fatias somam, e o teto das cenas e o do ritmo não são aditivos entre elas: num passo com duas cenas grandes, a soma passa do
 * `stepAllowanceMs`, e o `spin` simplesmente não encurta o relógio.
 */
export function slotRemainingMs(events: readonly GameEvent[], slot: number, slotWait?: SlotWait): number {
  const indexes = slotIndexes(events);
  const at = indexes[slot];
  if (at === undefined) return 0;
  let total = slotSpinMs(events[at]!);
  for (let k = slot + 1; k < indexes.length; k++) {
    const event = events[indexes[k]!]!;
    total += slotLeadMs(events, k) + slotAllowanceMs(event, slotWaitMs(event, slotWait));
  }
  return total + unslottedAllowanceMs(events.slice(indexes.at(-1)! + 1), null);
}

/**
 * A folga de um passo: a folga sem Slot (as cenas e o que vai até o teto, mais o ritmo de leitura) e, também fora do teto, a de cada Slot
 * (`slotsMs`), que precisa da entrega inteira.
 */
export function stepAllowanceMs(events: readonly GameEvent[], viewer: PlayerId | null, before = 0, slotWait?: SlotWait): number {
  return unslottedAllowanceMs(events, viewer, before) + slotsMs(events, slotWait);
}
