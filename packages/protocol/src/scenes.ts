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

/** A fusão e os efeitos da especial recolhida precisam caber integralmente na mesma folga. */
export function sceneAllowanceCapMs(events: readonly { type: string }[]): number {
  return events.some((event) => event.type === 'MausoleumActivated' || event.type === 'SpecialResurrected') ? 16_000 : SCENE_ALLOWANCE_CAP_MS;
}

export function mausoleumActivationMs(event: { source: string }): number {
  return event.source === 'FUSION' ? MAUSOLEUM_FUSION_MS : MAUSOLEUM_REVEAL_MS;
}

/** A folga que os eventos de um passo dão ao prazo: a soma das cenas, até o teto. */
export function sceneAllowanceMs(events: readonly { type: string; source?: string }[]): number {
  let total = 0;
  for (const event of events) {
    total += event.type === 'MausoleumActivated'
      ? mausoleumActivationMs({ source: event.source ?? 'FUSION' })
      : SCENE_MS[event.type as GameEvent['type']] ?? 0;
  }
  return Math.min(total, sceneAllowanceCapMs(events));
}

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
]);

/** As jogadas especiais que viram momento para quem não jogou. O Reflect, a Devastação e a Ressurreição têm cena própria. */
export const MOMENT_PLAYS: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>([
  'BuffPlayed',
  'GuardPlayed',
  'TrapUsed',
  'Sacrificed',
  'CardStolen',
  'BuffStolen',
]);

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

/** A folga das curas de um passo: `HEAL_MS` por `Healed`. */
export function healsMs(events: readonly { type: string }[]): number {
  return events.filter((event) => event.type === 'Healed').length * HEAL_MS;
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
 * no mesmo passo (`SpecialResurrected`) não sai da mão: não voa.
 */
function ownEquipsMs(events: readonly GameEvent[], viewer: PlayerId | null): number {
  if (viewer === null) return 0;
  const fromGrave = new Set<string>();
  let flights = 0;
  for (const event of events) {
    if (event.type === 'SpecialResurrected') fromGrave.add(event.card.id);
    if ((event.type !== 'BuffPlayed' && event.type !== 'GuardPlayed') || event.player !== viewer) continue;
    const played = event.type === 'BuffPlayed' ? event.card : event.cards[0];
    if (played && !fromGrave.has(played.id)) flights += 1;
  }
  return flights * SPECIAL_EQUIP_MS;
}

/**
 * A folga de um passo: as cenas, os momentos que quem vê do lado `viewer` assiste, o seu Roubo S+, o voo das suas especiais, as curas e as
 * saídas de fileira, até o teto.
 */
export function stepAllowanceMs(events: readonly GameEvent[], viewer: PlayerId | null, before = 0): number {
  const moments = momentsMs(events, viewer, before).ms + ownSuperStealsMs(events, viewer) + ownEquipsMs(events, viewer);
  return Math.min(sceneAllowanceCapMs(events), sceneAllowanceMs(events) + moments + healsMs(events) + rowExitsMs(events));
}
