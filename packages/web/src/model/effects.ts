// O que cada batida mostra (spec §4.2): efeitos nas cartas e nas fileiras, o número do dano, o texto das faixas e das
// cenas, e o atraso das transições de layout. Puro: sem React nem DOM. Quem desenha é a interface (`ui/anim`).
import { defenseHealOf, lifeStealActive, quadValues, type DevastationState, type GameEvent, type NumCard, type PlayerId, type PlayerView, type Rank, type RowName } from '@coringa/engine';
import { cardText, eventText, type Names } from '@coringa/sim/text';
import { castRibbon, poisonCaption } from './effect-copy.ts';
import { ABSOLUTE_REARMED_RIBBON, finalBlowTitle, healCaption, lifeStealCaption, LIFE_STEAL_HELD, lifeStealReadyRibbon, initiativeRibbon, LUCK_EMPTY_TEXT, luckDrawnRibbon, RESHUFFLE_REASON, SCENE_TITLE, type Ribbon } from './copy.ts';
import { blowOf, type Blow } from './blow.ts';
import { impactForce, type ImpactForce } from './impact.ts';
import { TABLE_MOTION, touchMs } from './table-motion.ts';
import { RIBBON_SCENES, type Beat } from './timeline.ts';

/** Chave de uma fileira de um jogador, para o conjunto de fileiras acesas: "p1:ATK". */
export const rowKey = (player: PlayerId, row: RowName): string => `${player}:${row}`;

/**
 * O efeito numa carta: a carta do escudo do Reflect, a carta da quadra que acende. A carta que quebra (o K da Guarda, o alvo da Armadilha e
 * do Sacrifício) não tem efeito aqui: quem racha e estoura é a cópia dela, no lugar antigo (`ui/anim/Leaving.tsx`, sub-projeto 6 §8).
 */
export type CardFx = 'shield' | 'light' | 'cause' | 'trio';

export interface BeatEffects {
  cards: ReadonlyMap<string, CardFx>;
  /** Fileiras acesas (`rowKey`). */
  rows: ReadonlySet<string>;
  /** O número do dano (ou, com `heal`, o da cura: "+N") que sobe no Coringa de `target`. */
  damage: { target: PlayerId; amount: number; heal?: true } | null;
  /** O escudo do Reflect de `owner` quebra: a `view` já não o tem, então é só uma sobreposição no Coringa dele. */
  shieldBreak: PlayerId | null;
  /**
   * A decisão da iniciativa (sub-projeto 6 §4): quem ficou com ela e se mudou de mão. A espada voa para o retrato novo (ou salta no
   * mesmo) na batida, e não quando o `state` chega.
   */
  initiative: { holder: PlayerId; changed: boolean; streak: number } | null;
  /** O golpe (sub-projeto 6 §5): quem apanhou e com que peso. A mesa treme e respinga tinta no retrato dele. */
  impact: { target: PlayerId; force: ImpactForce } | null;
  /** A cura ao vivo (a batida `heal`): o que a camada da cura desenha. `null` fora dela. */
  heal: HealFx | null;
  /**
   * O momento do golpe comum para quem olha (impacto no combate §0): dano em você, dano nele, a sua defesa ou o seu ataque defendido.
   * `null` fora do golpe e nas cenas, que seguem com o cinema delas.
   */
  blow: Blow | null;
  /**
   * A quina do Slot da Sorte, na cena `LUCK_SLOT`: quem, que fileira e que valor, como o motor disse no `LuckSlotDrawn`. A `Row` acende as
   * numéricas da fileira com esse valor; a web não conta cartas nem procura quinas. `null` fora da cena (também no `catchUp`, faixa).
   */
  luckQuina: { player: PlayerId; row: RowName; value: Rank } | null;
  /**
   * O prêmio do Slot que se desfaz (a quina acabou), na batida do `LuckPrizeLost`: o evento traz quem, a fileira, o valor e a carta. A `Row`
   * do dono desenha o selo esmaecendo; a `view` já não o tem. `null` fora dela.
   */
  prizeLost: { player: PlayerId; row: RowName; value: Rank; card: NumCard } | null;
}

/**
 * A cura da batida `heal` (spec `2026-11-23-cura-placas-historico-design.md` §4.1; decisoes.md 2026-11-23 (9) e (10)): o carimbo mostra o
 * bruto (`gross`, a conta da regra) e a vida sobe o líquido (`net`, o `amount` do motor, que para na vida inicial). `origin`, de onde a gota sai: o cemitério (a cura passiva; a carta de cima pode ser outra, no Equipar) ou a carta roubada.
 */
export interface HealFx {
  target: PlayerId;
  gross: number;
  net: number;
  caption: string;
  /** `portrait`: o Roubo de vida (regras 27), em que a gota sai do retrato de quem apanhou. */
  origin: { kind: 'graveyard'; id: string } | { kind: 'card'; id: string } | { kind: 'portrait'; player: PlayerId } | { kind: 'mark'; player: PlayerId };
  /** O Veneno (spec 2026-12-31-efeitos-rpg): a gota sai da marca, e o carimbo diz o que ela tirou (`gross` e `net` são negativos). */
  poison?: true;
  /** O K segurou o golpe de quem tem o Roubo de vida: só o carimbo escuro, sem gota nem cura. */
  held?: true;
}

export const NO_EFFECTS: BeatEffects = { cards: new Map(), rows: new Set(), damage: null, shieldBreak: null, initiative: null, impact: null, heal: null, blow: null, luckQuina: null, prizeLost: null };

/** As cartas da fileira da quadra: as da fileira com o valor dela (a `view` já é a de depois do evento). */
function quadCards(view: PlayerView, player: PlayerId, row: RowName, value: number): string[] {
  const side = view.me === player ? view.self : view.opponent;
  return (row === 'ATK' ? side.attackRow : side.defenseRow).filter((card) => card.value === value).map((card) => card.id);
}

const fxMap = (ids: string[], fx: CardFx): ReadonlyMap<string, CardFx> => new Map(ids.map((id) => [id, fx] as const));

/** O golpe em `target`, se o dano pesa alguma coisa. */
function impactOn(target: PlayerId, damage: number): BeatEffects['impact'] {
  const force = impactForce(damage);
  return force === null ? null : { target, force };
}

function effectsOfEvent(event: GameEvent, view: PlayerView): Partial<BeatEffects> {
  switch (event.type) {
    case 'AttackDeclared':
    case 'AbsoluteAttack':
      return { rows: new Set([rowKey(event.player, 'ATK')]) };
    case 'DamageDealt':
      return {
        rows: new Set([rowKey(event.attacker, 'ATK'), rowKey(event.defender, 'DEF')]),
        damage: event.damage > 0 ? { target: event.defender, amount: event.damage } : null,
        impact: impactOn(event.defender, event.damage),
      };
    case 'ReflectTriggered':
      return {
        damage: event.damage > 0 ? { target: event.attacker, amount: event.damage } : null,
        impact: impactOn(event.attacker, event.damage),
      };
    case 'StealDamage':
      return {
        damage: event.damage > 0 ? { target: event.victim, amount: event.damage } : null,
        impact: impactOn(event.victim, event.damage),
      };
    case 'Healed': {
      const damage = event.amount > 0 ? { target: event.player, amount: event.amount, heal: true as const } : null;
      if (event.source !== 'DEFENSE' || damage === null) return { damage };
      // A causa da cura passiva acende junto (bloco A dos pontos do playtest, ponto 9): os K da Guarda de quem curou.
      const side = view.me === event.player ? view.self : view.opponent;
      return { damage, cards: fxMap(side.guard.map((card) => card.id), 'cause') };
    }
    case 'ReflectCanceled':
      return { shieldBreak: event.owner };
    case 'LuckPrizeLost':
      return { prizeLost: { player: event.player, row: event.row, value: event.value, card: event.card } };
    case 'InitiativeDecided':
      return { initiative: { holder: event.player, changed: event.changed, streak: event.streak } };
    case 'ReflectPlayed':
      return { cards: fxMap([event.reflect.k.id, event.reflect.j.id, event.reflect.q.id], 'shield') };
    // As três cartas da trinca que vale uma Compra extra brilham no começo da batida (`EXTRA_AT.glow`).
    case 'ExtraDrawEarned':
      return { cards: fxMap(event.cards.map((card) => card.id), 'trio') };
    case 'QuadFormed':
    case 'QuadBroken':
      return { cards: fxMap(quadCards(view, event.player, event.quad.row, event.quad.value), 'light') };
    default:
      return {};
  }
}

/** Os efeitos da batida em curso, sobre a `view` do `state` que a trouxe. Sem batida, nenhum. */
/**
 * Os efeitos da batida. Na cena com golpe (o Ataque Absoluto, o gatilho do Reflect), depois que ele acerta (`landed`), somam-se os dele
 * (o número, os respingos, as fileiras), e o tremor é sempre o forte (sub-projeto 6 §7.1), qualquer que seja o dano. Com
 * `sceneNumber`, a cena desenhada mostra o número ela mesma (o placar não passa por cima dela) e o placar não o repete.
 */
export function effectsOf(beat: Beat | null, view: PlayerView, landed = false, sceneNumber = false): BeatEffects {
  if (beat === null) return NO_EFFECTS;
  if (beat.heal !== null && beat.event.type === 'Healed') return healEffects(beat.event, beat.heal.stealValue, view);
  if (beat.heal !== null && beat.event.type === 'PoisonTicked') return poisonEffects(beat.event);
  if (beat.heal !== null && beat.event.type === 'LifeStolen') return lifeStealEffects(beat.event);
  // A roleta do Slot: a quina é a do evento (o motor diz quem, a fileira e o valor).
  if (beat.scene === 'LUCK_SLOT' && beat.event.type === 'LuckSlotDrawn') {
    const { player, row, value } = beat.event;
    return { ...NO_EFFECTS, luckQuina: { player, row, value } };
  }
  // Os dois espelhos que trincam já dizem o que o escudo do placar diria.
  if (beat.scene === 'REFLECT_CANCELED' && sceneNumber) return NO_EFFECTS;
  // O golpe que é o próprio evento da cena (o dano devolvido pelo Reflect) só vale quando acende. No golpe final, a fileira de Ataque de
  // quem bate investe desde o começo, como no golpe comum, e a cena a congela no contato até o golpe acender (canvas de 2026-12-08, direção A).
  const own =
    beat.hit?.event !== beat.event ? effectsOfEvent(beat.event, view)
    : beat.scene === 'FINAL_BLOW' && beat.event.type === 'DamageDealt' ? { rows: new Set([rowKey(beat.event.attacker, 'ATK')]) }
    : {};
  // O golpe comum diz o momento dele (impacto no combate §0); a cena com golpe, não.
  const blow = beat.scene === null ? blowOf(beat.event, view.me) : null;
  if (beat.stealHeld && beat.event.type === 'GuardBroken') return { ...NO_EFFECTS, ...own, blow, heal: heldEffect(beat.event.player, view) };
  if (beat.hit === null || !landed) return { ...NO_EFFECTS, ...own, blow };
  const hit = effectsOfEvent(beat.hit.event, view);
  const impact = hit.impact ? { target: hit.impact.target, force: 'forte' as const } : null;
  return { ...NO_EFFECTS, ...own, ...hit, impact, damage: sceneNumber ? null : (hit.damage ?? null) };
}

/**
 * Os efeitos da batida de cura: o `HealFx` (o bruto do motor na cura passiva, o `value` do Roubo no Roubo) e, na passiva, os K da Guarda de
 * quem curou acesos (a causa). Sem o número de dano: quem mostra é a camada da cura. O lado é o do fim do passo, e ele vale para o bruto
 * (`engine/test/heal-gross.test.ts`).
 */
function healEffects(event: Extract<GameEvent, { type: 'Healed' }>, stealValue: number | null, view: PlayerView): BeatEffects {
  const side = view.me === event.player ? view.self : view.opponent;
  const passive = event.source === 'DEFENSE';
  const gross = passive ? defenseHealOf(event.card, side) : (stealValue ?? event.amount);
  const heal: HealFx = {
    target: event.player,
    gross,
    net: event.amount,
    caption: healCaption(event.card, gross),
    origin: { kind: passive ? 'graveyard' : 'card', id: event.card.id },
  };
  return { ...NO_EFFECTS, heal, cards: passive ? fxMap(side.guard.map((card) => card.id), 'cause') : NO_EFFECTS.cards };
}

const rival = (player: PlayerId): PlayerId => (player === 'p1' ? 'p2' : 'p1');

/** O Roubo de vida (regras 27): a gota sai do retrato de quem apanhou, e o carimbo diz a conta ("40% de 50"), com os números do evento. */
/** A gota do Veneno: sai da marca de quem está envenenado e bate na própria barra. */
function poisonEffects({ player, damage, left }: Extract<GameEvent, { type: 'PoisonTicked' }>): BeatEffects {
  return { ...NO_EFFECTS, heal: { target: player, gross: -damage, net: -damage, caption: poisonCaption(left), origin: { kind: 'mark', player }, poison: true } };
}

function lifeStealEffects(event: Extract<GameEvent, { type: 'LifeStolen' }>): BeatEffects {
  const { player, damage, percent, gross, amount } = event;
  return { ...NO_EFFECTS, heal: { target: player, gross, net: amount, caption: lifeStealCaption(percent, damage), origin: { kind: 'portrait', player: rival(player) } } };
}

/** O K de `defender` segurou o golpe comum: com o Roubo de vida de quem bateu ligado, o carimbo diz que não houve cura. */
function heldEffect(defender: PlayerId, view: PlayerView): HealFx | null {
  const attacker = rival(defender);
  if (!lifeStealActive(attacker === view.me ? view.self : view.opponent, view.config)) return null;
  return { target: attacker, gross: 0, net: 0, caption: LIFE_STEAL_HELD, origin: { kind: 'portrait', player: defender }, held: true };
}

/**
 * O Roubo de vida como a mesa o mostra na batida `index` (como a `insigniaShown`): `active` é o da `view`, que já é a de depois. Ele liga na
 * faixa do `LifeStealReady`, e não na cena do Ataque Absoluto; e a carta que reativa o Absoluto só o desliga quando entra.
 */
export function lifeStealShown(beats: readonly Beat[], index: number, player: PlayerId, active: boolean): boolean {
  if (active) return !beats.some(({ event }, i) => i > index && event.type === 'LifeStealReady' && event.player === player);
  return beats.some(({ event }, i) => i >= index && event.type === 'BuffPlayed' && event.as === 'J' && event.replaced !== undefined && event.player === player);
}

/**
 * A insígnia da Defesa Absoluta no retrato de `player` na batida `index` (sub-projeto 6 §7.2). `active` é a Defesa da `view`, que
 * já é a de depois da linha do tempo: com ela, a insígnia espera a cena do `AbsoluteDefenseStarted` passar; sem ela, fica até a
 * batida do `AbsoluteDefenseEnded`.
 */
export function insigniaShown(beats: readonly Beat[], index: number, player: PlayerId, active: boolean): boolean {
  const ahead = (type: 'AbsoluteDefenseStarted' | 'AbsoluteDefenseEnded', from: number) =>
    beats.some((beat, i) => i >= from && beat.event.type === type && beat.event.player === player);
  return active ? !ahead('AbsoluteDefenseStarted', index) : ahead('AbsoluteDefenseEnded', index + 1);
}

/**
 * A desolação da fileira `key` na batida `index` (sub-projeto 6 §7.4). `stored` é a da sessão, que já é a de depois da linha do tempo:
 * com a queda da fileira nesta linha, ela espera a batida da queda e a poeira assentar (`settled`: a batida em que isso já aconteceu).
 */
export function desolationShown(beats: readonly Beat[], index: number, key: string, stored: boolean, settled: Beat | null): boolean {
  if (!stored) return false;
  const fall = beats.findLastIndex((beat) => beat.event.type === 'RowDevastated' && rowKey(beat.event.player, beat.event.row) === key);
  if (fall < 0 || index > fall) return true;
  if (index < fall) return false;
  // No `catchUp` a queda é faixa, sem cena: vale na batida dela.
  return beats[fall]!.scene === null || settled === beats[fall];
}

/**
 * O cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (3)) na batida `index`: sem cadeado guardado, nada; com a batida do
 * `RowCardKept` dela nesta linha do tempo, só a partir dela; sem, já estava (o de antes).
 */
export function keptShown(beats: readonly Beat[], index: number, cardId: string, stored: boolean): boolean {
  if (!stored) return false;
  const kept = beats.findLastIndex((beat) => beat.event.type === 'RowCardKept' && beat.event.card.id === cardId);
  return kept < 0 || index >= kept;
}

/**
 * O retrato do perdedor rachado na batida `index` (`decisoes.md` 2026-11-07 (3), B2: toda derrota pela vida racha, como a Exódia). A
 * batida fatal é a da Exódia ou a do golpe final: antes dela, inteiro; nela, a partir do instante dela (`cracked`: o `crackAt` da Exódia,
 * o impacto do golpe final; no `catchUp`, sem cena, na hora); depois dela, rachado. Sem batida fatal (o Ataque Absoluto e o Reflect que
 * matam ficam com as cenas deles), racha na batida do `GameOver`. Sem nenhuma das duas na linha do tempo, a partida acabou antes: rachado.
 */
export function defeatShown(beats: readonly Beat[], index: number, cracked: boolean): boolean {
  const fatal = beats.findLastIndex((beat) => beat.event.type === 'Exodia' || beat.scene === 'FINAL_BLOW');
  if (fatal >= 0) return index === fatal ? beats[fatal]!.scene === null || cracked : index > fatal;
  const over = beats.findIndex((beat) => beat.event.type === 'GameOver');
  return over < 0 || index >= over;
}

/**
 * O prêmio numérico `cardId` ainda não foi entregue na batida `index`: a `view` já o tem preso à quina, mas o total e o selo só o contam
 * no pouso do número, na entrega do Slot. Segura nas batidas antes da cena `LUCK_SLOT` que o sorteou e na dela, até ela entrar em
 * `delivered`. Sem essa cena nesta linha do tempo (o prêmio é de antes, ou o `catchUp`, em que o Slot é faixa), não segura. A mesma
 * numérica pode ser sorteada duas vezes no passo (a quina se desfaz, ela volta ao cemitério e outro Slot a tira): vale o Slot dela mais
 * perto, a partir de `index`.
 */
export function prizeHeld(beats: readonly Beat[], index: number, cardId: string, delivered: ReadonlySet<Beat>): boolean {
  const at = beats.findIndex((beat, i) => i >= index && beat.event.type === 'LuckSlotDrawn' && beat.event.card.kind === 'NUM' && beat.event.card.id === cardId);
  if (at < 0 || beats[at]!.scene !== 'LUCK_SLOT') return false;
  return index <= at && !delivered.has(beats[at]!);
}

/**
 * Quantas Compras extras de `player` a mesa ainda não mostra na batida `index`: a `view` já as tem, mas o botão só aparece quando os fios de
 * luz da trinca chegam ao monte (o fim da batida do `ExtraDrawEarned`).
 */
export function extraDrawsHeld(beats: readonly Beat[], index: number, player: PlayerId): number {
  return beats.filter((beat, i) => i >= index && beat.event.type === 'ExtraDrawEarned' && beat.event.player === player).length;
}

// O destino da carta do Slot mora na linha do tempo (`reelDelivered` marca as batidas com ele); daqui segue exportado para a mesa e as cenas.
export { slotDelivery, type SlotDelivery } from './timeline.ts';

/** O que a cena da Ressurreição lê da mesa: a vaga onde a carta pousa (`-1` sem ela) e a quadra que acende. */
export interface RisingInfo {
  landIndex: number;
  quad: { row: RowName; indices: number[]; cards: NumCard[] } | null;
}

/**
 * Lê da `view` a Ressurreição (sub-projeto 6 §7.6). O evento não diz de qual quadra ela veio, e dizer mudaria as partidas de referência e o
 * `RULES_VERSION` por um detalhe visual (`decisoes.md` 2026-11-02 (4)): acende a quadra que estiver na mesa, primeiro na fileira de destino,
 * a de maior valor. A carta que volta não conta, porque ela ainda não pousou. Sem quadra (ela pode ter se desfeito), nenhuma carta acende.
 */
export function resurrectionInfo(event: GameEvent, view: PlayerView): RisingInfo | null {
  if (event.type !== 'Resurrected') return null;
  const side = view.me === event.player ? view.self : view.opponent;
  const rowOf = (row: RowName): NumCard[] => (row === 'ATK' ? side.attackRow : side.defenseRow);
  const landIndex = rowOf(event.row).findIndex((card) => card.id === event.card.id);
  for (const row of [event.row, event.row === 'ATK' ? 'DEF' : 'ATK'] as const) {
    const cards = rowOf(row);
    const value = quadValues(cards.filter((card) => card.id !== event.card.id)).at(-1);
    if (value === undefined) continue;
    const indices = cards.flatMap((card, i) => (card.value === value && card.id !== event.card.id ? [i] : [])).slice(0, 4);
    return { landIndex, quad: { row, indices, cards: indices.map((i) => cards[i]!) } };
  }
  return { landIndex, quad: null };
}

/** A fileira onde a cena de campo acontece. */
export interface FieldTarget {
  player: PlayerId;
  row: RowName;
}

/**
 * A fileira da cena de campo (sub-projeto 6 §7.4): a que caiu, ou a que a cancelada ia derrubar. A cancelada não traz a fileira:
 * ela vem da Devastação em curso no `state` de antes (`cast`), e o dono é o alvo (nos Reflects) ou quem lançou, para quem ela tinha
 * voltado (na Defesa Absoluta). `null` sem isso.
 */
export function fieldTarget(event: GameEvent, cast: Pick<DevastationState, 'row'> | null, me: PlayerId, opponent: PlayerId): FieldTarget | null {
  if (event.type === 'RowDevastated') return { player: event.player, row: event.row };
  if (event.type !== 'DevastationCanceled' || cast === null) return null;
  const other = event.player === me ? opponent : me;
  return { player: event.reason === 'REFLECT_CLASH' ? other : event.player, row: cast.row };
}

/**
 * Quando cada elemento com `layoutId` (as cartas) começa a se mexer: o início, em ms, da
 * batida que o move (no momento da especial do oponente, o impacto). Se mais de uma batida mexe na carta, vale a última: a carta fica
 * onde estava até lá.
 */
export function delaysOf(beats: readonly Beat[]): ReadonlyMap<string, number> {
  const delays = new Map<string, number>();
  for (const beat of beats) {
    for (const id of beat.cards) delays.set(id, touchMs(beat));
  }
  return delays;
}

export interface Deals {
  /** Cartas com id que entram (as suas): id → quando, em ms (o início da batida do `CardsDealt`, em leque). */
  cards: ReadonlyMap<string, number>;
  /** Cartas sem id (o verso na mão do oponente): quantas entram, quando entra a primeira e o intervalo do leque. */
  backs: ReadonlyMap<PlayerId, { count: number; startMs: number; staggerMs: number }>;
}

/**
 * O intervalo do leque (sub-projeto 6 §8): `fanStaggerMs`, encolhido para as `count` cartas caberem na batida (a encolhida pelo teto de
 * decisão também). Nunca aumenta a batida.
 */
const fanStagger = (beat: Beat, count: number): number =>
  count <= 1 ? 0 : Math.min(TABLE_MOTION.fanStaggerMs, Math.floor(beat.durationMs / count));

/**
 * As cartas que entram na mesa na batida do `CardsDealt` (spec §4.2): esperam a batida e esmaecem, em vez de já estarem lá. Desde a fatia 5
 * do sub-projeto 6, chegam em leque, uma depois da outra, na ordem da compra.
 */
export function dealsOf(beats: readonly Beat[]): Deals {
  const cards = new Map<string, number>();
  const backs = new Map<PlayerId, { count: number; startMs: number; staggerMs: number }>();
  for (const beat of beats) {
    if (beat.event.type !== 'CardsDealt') continue;
    const { player, count, cards: dealt } = beat.event;
    if (dealt) {
      const stagger = fanStagger(beat, dealt.length);
      dealt.forEach((card, i) => cards.set(card.id, beat.startMs + i * stagger));
    } else {
      const before = backs.get(player);
      backs.set(player, before ? { ...before, count: before.count + count } : { count, startMs: beat.startMs, staggerMs: fanStagger(beat, count) });
    }
  }
  return { cards, backs };
}

/**
 * A batida que mexe na vida, que os totais das fileiras esperam (`totalsAt`): o dano (também o que a cena do Ataque Absoluto absorveu), o
 * devolvido pelo Reflect, o do Roubo ou a cura; -1 sem ela.
 */
export function damageBeatIndex(beats: readonly Beat[]): number {
  const counts = new Set<GameEvent['type']>(['DamageDealt', 'ReflectTriggered', 'StealDamage', 'Healed']);
  // A cura de 0 (a vida já cheia) toca ao vivo (decisoes.md 2026-11-23 (10)), mas não mexe na vida: não é ela que conta.
  return beats.findIndex(
    (beat) => counts.has(beat.event.type) && (beat.kind !== 'quiet' || beat.absorbed) && !(beat.event.type === 'Healed' && beat.event.amount === 0),
  );
}

/**
 * O quanto o evento muda a vida, e de quem: o golpe, o dano devolvido pelo Reflect, o do Roubo e a cura. Cada jogador conta a
 * vida na batida que mexe nela (decisoes.md 2026-11-01 (1)): a cura sobe junto com o "+N", e não na batida do golpe.
 */
export function lifeChange(event: GameEvent): { player: PlayerId; delta: number } | null {
  switch (event.type) {
    case 'DamageDealt':
      return event.damage > 0 ? { player: event.defender, delta: -event.damage } : null;
    case 'ReflectTriggered':
      return event.damage > 0 ? { player: event.attacker, delta: -event.damage } : null;
    case 'StealDamage':
      return event.damage > 0 ? { player: event.victim, delta: -event.damage } : null;
    case 'PoisonTicked':
      return event.damage > 0 ? { player: event.player, delta: -event.damage } : null;
    case 'Healed':
    case 'LifeStolen':
      return event.amount > 0 ? { player: event.player, delta: event.amount } : null;
    default:
      return null;
  }
}

/** A fileira com o dono: "o seu Ataque", "a Defesa de Duda"; com `from`, "do seu Ataque", "da Defesa de Duda". */
function rowText(row: RowName, owner: PlayerId, names: Names, from = false): string {
  const attack = row === 'ATK';
  const lead = from ? (attack ? 'do' : 'da') : attack ? 'o' : 'a';
  const name = attack ? 'Ataque' : 'Defesa';
  return owner === names.me ? `${lead} ${attack ? 'seu' : 'sua'} ${name}` : `${lead} ${name} de ${names.of(owner)}`;
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "O Ataque de Duda foi devastado"; refletida, "A Devastação voltou: a sua Defesa foi devastada". */
function devastatedText(event: Extract<GameEvent, { type: 'RowDevastated' }>, names: Names): string {
  const done = `${rowText(event.row, event.player, names)} foi ${event.row === 'ATK' ? 'devastado' : 'devastada'}`;
  return event.reflected ? `A Devastação voltou: ${done}` : capitalized(done);
}

const listText = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;

/**
 * A faixa de um evento (spec §4.2), ou `null` se o evento não tem faixa. As cenas (Exódia, Absolutos, Reflect) também têm
 * texto: no `catchUp` elas viram faixa (spec §4.1: sem cenas especiais na volta).
 */
export function bannerText(event: GameEvent, names: Names): string | null {
  switch (event.type) {
    case 'RoundStarted':
      return `Rodada ${event.round} · ${event.kind === 'EQUIP' ? 'Equipar' : 'Ataque'}`;
    case 'TurnStarted':
      return event.player === names.me ? 'Sua vez' : `Vez de ${names.of(event.player)}`;
    case 'ReactionWindowOpened':
      return event.responder === names.me ? 'Você pode reagir' : `${names.of(event.responder)} pode reagir`;
    case 'DeckReshuffled':
      return 'O cemitério virou o monte';
    // O turno do oponente que acabou sem ataque: a carta da frente da sua Defesa fica (o `player` é o dono dela, `actions/main.ts`).
    case 'RowCardKept': {
      if (event.reason !== 'NO_ATTACK' || event.player !== names.me) return null;
      const other = event.player === 'p1' ? 'p2' : 'p1';
      return `${names.of(other)} encerrou a vez sem atacar`;
    }
    // O Roubo S+: a mesma frase do histórico (spec 2026-12-03-roubo-s-mais §7.2).
    case 'BuffStolen':
      return eventText(event, names);
    case 'EffectCast':
      return ribbonText(castRibbon(event, names));
    case 'CardStolen':
      return `${names.of(event.player)} roubou o ${cardText(event.card)} ${rowText(event.fromRow, event.from, names, true)}`;
    case 'HandLimitPenalty': {
      // A BURN (replays antigos) e a RETURN (regra 15) passam na faixa; a FEWER, sem carta, passa quieta (`timeline.ts`).
      if (event.penalty !== 'BURN' && event.penalty !== 'RETURN') return eventText(event, names);
      const cards = event.cards.map(cardText);
      const hand = event.player === names.me ? 'Sua mão' : `A mão de ${names.of(event.player)}`;
      const one = cards.length === 1;
      const where = event.penalty === 'BURN' ? `${one ? 'foi' : 'foram'} para o cemitério` : `${one ? 'voltou' : 'voltaram'} ao monte, embaralhado`;
      return `${hand} já tem 4 especiais: ${listText(cards)} ${where}`;
    }
    case 'RowDevastated':
      return devastatedText(event, names);
    case 'LuckSlotDrawn':
      return ribbonText(luckDrawnRibbon(event, names));
    case 'LuckSlotEmpty':
      return LUCK_EMPTY_TEXT;
    case 'LifeStealReady':
      return ribbonText(lifeStealReadyRibbon(event.player, names));
    case 'BuffPlayed':
      // Só a batida com `ribbon` (o seu J a mais) mostra: `hasBanner`.
      return event.as === 'J' && event.replaced ? ribbonText(ABSOLUTE_REARMED_RIBBON) : null;
    case 'ReflectCanceled':
      return 'Os Reflects se anularam';
    case 'DevastationCanceled': {
      if (event.reason === 'REFLECT_CLASH') return 'Os Reflects se anularam: a Devastação não aconteceu';
      if (event.reason === 'FROZEN') return `O gelo na ${event.player === names.me ? 'sua fileira' : `fileira de ${names.of(event.player)}`} segurou a Devastação devolvida`;
      // A Devastação refletida voltou para quem a lançou, e a Defesa Absoluta dele a segurou.
      const defense = event.player === names.me ? 'A sua Defesa Absoluta' : `A Defesa Absoluta de ${names.of(event.player)}`;
      return `${defense} segurou a Devastação devolvida`;
    }
    case 'DevastationCast':
      return `${SCENE_TITLE.DEVASTATION.replace('!', '')} de ${names.of(event.player)}!`;
    case 'OrderChosen':
      // Defender ×2 (spec 2026-12-14 §3): a faixa diz o efeito, que o pino mostra no selo; o histórico segue a frase do simulador.
      return event.defend === true ? `${names.of(event.player)} escolheu Defender: Defesa ×2` : eventText(event, names);
    case 'InitiativeDecided':
    case 'QuadFormed':
    case 'QuadBroken':
    case 'GameOver':
    case 'Exodia':
    case 'AbsoluteAttack':
    case 'AbsoluteDefenseStarted':
    case 'ReflectPlayed':
    case 'ReflectTriggered':
    case 'Resurrected':
    case 'MausoleumActivated':
    case 'MausoleumExpired':
    case 'SpecialResurrected':
    case 'ExtraDrawn':
    case 'ExtraPlaced': // só a que nenhuma fileira aceitou tem faixa (`timeline.ts`)
    case 'LuckSpecialUsed': // só a da Compra extra que volta ao cemitério (idem)
    case 'InitiativeCapPenalty': // o corte da iniciativa (regra 9): a mesma frase do histórico
      return eventText(event, names);
    default:
      return null;
  }
}

/**
 * A faixa de um evento como fita de cordel (sub-projeto 6 §4: a fita é o padrão de todas as faixas da mesa): a da iniciativa
 * tem título e motivo; as outras, o texto de `bannerText` como título.
 */
export function bannerRibbon(event: GameEvent, names: Names): Ribbon | null {
  if (event.type === 'InitiativeDecided') return initiativeRibbon(event, names);
  if (event.type === 'LuckSlotDrawn') return luckDrawnRibbon(event, names);
  if (event.type === 'LifeStealReady') return lifeStealReadyRibbon(event.player, names);
  if (event.type === 'EffectCast') return castRibbon(event, names);
  if (event.type === 'BuffPlayed' && event.as === 'J' && event.replaced) return ABSOLUTE_REARMED_RIBBON;
  if (event.type === 'DeckReshuffled') return { title: bannerText(event, names)!, reason: RESHUFFLE_REASON };
  const title = bannerText(event, names);
  return title === null ? null : { title, reason: null };
}

/** A fita numa linha: o título e, se houver, " · " e o motivo (o `data-faixa` e o tempo de leitura). */
export const ribbonText = (ribbon: Ribbon): string => (ribbon.reason === null ? ribbon.title : `${ribbon.title} · ${ribbon.reason}`);

/**
 * A batida mostra uma faixa? As cenas só chegam aqui no `catchUp` (viram `banner`), menos as que não carimbam nome e dizem o motivo
 * na fita (`RIBBON_SCENES`); o `DeckReshuffled` é `move` com faixa.
 */
function hasBanner(beat: Beat): boolean {
  return beat.kind === 'banner' || beat.teach || beat.ribbon === true || beat.moment?.own === true || beat.event.type === 'DeckReshuffled' || (beat.scene !== null && RIBBON_SCENES.has(beat.scene));
}

/**
 * A batida tira a faixa do ar: a cena com cortina (as que dizem o motivo na fita não) e o momento da especial do oponente, com o véu (o da
 * especial que a roleta do Slot já levou não tem véu).
 */
function dropsBanner(beat: Beat): boolean {
  return (beat.kind === 'scene' && beat.scene !== null && !RIBBON_SCENES.has(beat.scene)) || (beat.kind === 'moment' && beat.moment?.own !== true && !beat.reeled);
}

/**
 * As trocas da faixa (sobe, desce) que a linha do tempo ainda vai pedir depois da batida `fromIndex`, no relógio da trava (`runStartMs` mais o
 * começo de cada batida). Ao vivo (impacto no combate §7): a luz do golpe as conta para nunca atrasar a faixa. Segue o `useBeatPlayer`: a
 * batida com faixa a quer no ar e começa a contar a leitura (`readMs`); a cena com cortina e o véu a tiram; nas outras, ela fica enquanto a
 * leitura da última faixa não acabou. `now` é a faixa de agora: se está no ar e até quando a leitura dela a segura.
 */
export function plannedBannerSwitches(
  beats: readonly Beat[],
  fromIndex: number,
  runStartMs: number,
  now: { up: boolean; lingerEndMs: number | null },
  readMs: (beat: Beat) => number,
): number[] {
  const switches: number[] = [];
  let up = now.up;
  // Até quando a faixa no ar fica sem uma batida com faixa: o fim da leitura, ou o fim da batida com faixa, o que vier depois.
  let holdUntil = now.lingerEndMs ?? -Infinity;
  const toggle = (want: boolean, at: number) => {
    if (want === up) return;
    switches.push(at);
    up = want;
  };
  const current = beats[fromIndex];
  if (current !== undefined && up && holdUntil <= runStartMs + current.startMs) toggle(false, runStartMs + current.startMs);
  for (let i = fromIndex + 1; i < beats.length; i++) {
    const beat = beats[i]!;
    if (beat.durationMs <= 0) continue;
    const at = runStartMs + beat.startMs;
    if (up && holdUntil <= at) toggle(false, holdUntil);
    if (dropsBanner(beat)) {
      toggle(false, at);
      holdUntil = -Infinity;
    } else if (hasBanner(beat)) {
      toggle(true, at);
      holdUntil = Math.max(at + readMs(beat), at + beat.durationMs);
    }
  }
  if (up && Number.isFinite(holdUntil)) toggle(false, holdUntil);
  return switches;
}

/**
 * A batida cuja faixa está no ar quando a batida `index` toca (é dela o texto), ou `null` sem faixa.
 *
 * - Ao vivo: a faixa é a da própria batida, se ela tem uma.
 * - No `catchUp` (spec §4.1, §10.4): a faixa fica no ar da primeira à última batida com faixa da linha do tempo, com o texto
 *   da última que passou. Uma subida e uma descida por linha do tempo, e não uma por faixa: com eventos de movimento
 *   entre elas (`CardsRemovedFromRow`, `Sacrificed`...), a camada subiria e desceria várias vezes por segundo.
 */
export function bannerBeatAt(beats: readonly Beat[], index: number, catchUp: boolean): Beat | null {
  const beat = beats[index];
  if (beat === undefined) return null;
  if (!catchUp) return hasBanner(beat) ? beat : null;
  // Da primeira à última faixa da linha do tempo a camada fica no ar; antes e depois dela, apagada.
  if (index > beats.findLastIndex(hasBanner)) return null;
  for (let i = index; i >= 0; i--) {
    const earlier = beats[i]!;
    if (hasBanner(earlier)) return earlier;
  }
  return null;
}

/** O título e a linha de baixo da cena da batida; vazios se a batida não é uma cena. */
export function sceneText(beat: Beat, names: Names): { title: string; detail: string } {
  const { event, scene } = beat;
  if (scene === null) return { title: '', detail: '' };
  const title = SCENE_TITLE[scene];
  switch (event.type) {
    case 'Exodia':
      return { title, detail: `${names.of(event.player)} reuniu os quatro K e vence!` };
    case 'AbsoluteAttack':
    case 'AbsoluteDefenseStarted':
      return { title, detail: names.of(event.player) };
    case 'ReflectPlayed':
      return { title, detail: `${names.of(event.player)} armou o escudo` };
    case 'ReflectTriggered': {
      const target = event.attacker === names.me ? 'você' : names.of(event.attacker);
      return { title, detail: `O ataque voltou: ${event.damage} de dano em ${target}` };
    }
    case 'RowDevastated':
      return { title, detail: devastatedText(event, names) };
    case 'Resurrected':
      return { title, detail: eventText(event, names) ?? '' };
    case 'DamageDealt': {
      // O golpe final (bloco B dos pontos do playtest, ponto 15): o carimbo é de quem vê.
      if (scene !== 'FINAL_BLOW') return { title, detail: '' };
      const detail = event.attacker === names.me ? `Você derrubou ${names.of(event.defender)}` : `${names.of(event.attacker)} derrubou você`;
      return { title: finalBlowTitle(event.attacker, names.me), detail };
    }
    default:
      return { title, detail: '' };
  }
}
