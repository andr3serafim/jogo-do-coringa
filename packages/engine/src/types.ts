/** Tipos centrais do motor do Jogo do Coringa (spec §1 e §2). */

export type PlayerId = string;
export type Suit = 'copas' | 'ouros' | 'espadas' | 'paus';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type FaceKind = 'J' | 'Q' | 'K' | 'A';
export type RowName = 'ATK' | 'DEF';

export interface NumCard {
  id: string;
  kind: 'NUM';
  value: Rank;
  suit: Suit;
  /** O valor da face, só depois que a Morte baixou `value` (que aí pode chegar a 1 ou a 0, abaixo de qualquer `Rank`). */
  printed?: Rank;
}

/** Os efeitos de um par da mão (`effects`): Veneno, Morte, Silêncio, Congelamento e Purificação. */
export type EffectName = 'POISON' | 'DEATH' | 'SILENCE' | 'FREEZE' | 'PURIFY';

/** O que está ativo num jogador: quanto falta de cada efeito, em rodadas de Ataque (no Silêncio, em turnos dele). Só existe com algum ativo. */
export interface PlayerEffects {
  poison?: number;
  death?: number;
  silence?: number;
  /** A 4ª Q entrou em silêncio: o escudo liga quando ele acabar. */
  shieldOwed?: true;
  /** As próprias fileiras congeladas. */
  freeze?: Partial<Record<RowName, number>>;
}

export interface FaceCard {
  id: string;
  kind: FaceKind;
  suit: Suit;
}

/** Coringa Selvagem: assume o papel de J, Q ou A — nunca K. O papel é implícito pela zona. */
export interface WildCard {
  id: string;
  kind: 'WILD';
}

export type SpecialCard = FaceCard | WildCard;
export type SpecialKind = SpecialCard['kind'];
export type Card = NumCard | SpecialCard;

/** O prêmio numérico do Slot da Sorte, preso à quina `row:value` enquanto ela durar; fora de toda pilha conhecida. */
export interface LuckPrize {
  row: RowName;
  value: Rank;
  card: NumCard;
}

/** Um Slot esperando o sorteio: a quina que o abriu. */
export interface LuckTicket {
  player: PlayerId;
  row: RowName;
  value: Rank;
}

export interface RulesConfig {
  /** Slot da Sorte: a quina numérica (5 iguais numa fileira) sorteia uma carta do cemitério. Sem o campo, nada muda. */
  luckSlot?: boolean;
  hp: number;
  rowLimit: number;
  /** Limite de J (e de Q). Atingi-lo ativa Ataque/Defesa Absoluta. */
  buffLimit: number;
  cardsPerEquip: number;
  exodiaGuard: number;
  resurrectMinRounds: number;
  /**
   * Cópias de cada numérica e de cada figura (J, Q, K), e dos Ás. Sem `aceCopies` (replays de antes do sub-projeto 5), os Ás têm
   * `faceCopies` cópias, como as outras figuras.
   */
  deck: { numericCopies: number; faceCopies: number; aceCopies?: number };
  initiativeChoice: boolean;
  wildJokers: boolean;
  /**
   * Cura passiva (E3 do sub-projeto 5): com pelo menos este número de K na Guarda, cada numérica da própria Fileira de Defesa que
   * vai ao cemitério cura valor × (1 + nº de Q). Sem o campo (replays de antes da E3, ou a medição sem cura), nada cura.
   */
  defenseHealGuard?: number;
  /**
   * Limite de especiais na mão (E3), com a penalidade na compra: `BURN`, a especial que passa do limite vai direto ao cemitério;
   * `CHOOSE`, o jogador descarta o excesso (`DISCARD`) antes de confirmar o Equipar; `FEWER`, quem passou do limite compra menos
   * no Equipar seguinte. `RETURN` (a do padrão desde a regra 15, autor em 2026-12-08): cada especial na mão é uma carta a menos na compra
   * (com 4 por Equipar: 2 especiais na mão, 2 cartas; 4, nenhuma), e a especial que ainda passasse do limite volta ao monte, que é
   * embaralhado. Sem o campo (replays antigos), nada limita.
   */
  specialLimit?: { max: number; penalty: 'BURN' | 'CHOOSE' | 'FEWER' | 'RETURN' };
  /**
   * A Ressurreição no instante da quadra (ponto 16 do playtest, autor em 2026-11-03): a janela depois da revelação do Equipar e, com
   * as duas fileiras cheias, a troca da última carta (a da quadra não sai). Sem o campo (replays de antes), a regra de antes: só na
   * fase principal, só em fileira com vaga.
   */
  resurrectOnQuad?: boolean;
  /** Ressurreição no mesmo turno, trava compartilhada e Mausoléu. Ausente em replays com coleta adiada. */
  resurrectSameTurn?: boolean;
  /**
   * O Roubo com o buff da fileira (RULES_VERSION 6, decisoes.md 2026-11-16 (1) e (3)): o valor é o da carta × (1 + J) do Ataque ou
   * × (1 + Q) da Defesa, sem a quadra, e o K não anula o dano. Sem o campo (replays de antes), a regra de antes: o valor seco, e um K na
   * Guarda da vítima anula o dano.
   */
  stealBuffed?: boolean;
  /**
   * A carta do Ataque que fica contra a Defesa vazia (RULES_VERSION 8, decisoes.md 2026-11-30 (1)): se a Fileira de Defesa de quem defende
   * está vazia (também a de quem refletiu), a frente do Ataque de quem atacou fica. Sem o campo (replays de antes), a regra de antes: ela
   * sai sempre.
   */
  keepAttackOnEmptyDefense?: boolean;
  /**
   * O limite da iniciativa (regra 9, decisoes.md 2026-12-01 (3)): quem tem a iniciativa fica com no máximo 1 J e 1 Q das cartas de cada
   * Equipar, e o segundo J (ou a segunda Q) da mesma rodada vai direto ao cemitério, com o evento `InitiativeCapPenalty`; o Selvagem não
   * conta. Ligada no `DEFAULT_CONFIG`; as configs gravadas sem a chave (os replays de antes da regra 9) rodam sem o corte.
   */
  initiativeFaceCap?: boolean;
  /**
   * O limite da iniciativa ao pôr nos Bônus (regra 10, decisoes.md 2026-12-01 (25), que substitui a regra 9 no padrão): no turno de Ataque,
   * quem tem a iniciativa põe nos Bônus no máximo 1 J e 1 Q (o Selvagem conta pelo papel); o segundo do mesmo papel não é jogada
   * (`INITIATIVE_LIMIT`) e fica na mão. Os combos não contam. Ligada no `DEFAULT_CONFIG`; sem a chave (replays de antes), sem o limite.
   */
  initiativeBuffCap?: boolean;
  /**
   * O Roubo S+ (RULES_VERSION 11, spec 2026-12-03-roubo-s-mais-design.md): 2 Ases da mão (o Selvagem vale como A) levam um J dos Bônus de
   * Ataque do oponente para o fim dos seus Bônus de Ataque, ou uma Q dos Bônus de Defesa dele para o fim dos seus. Ligada no `DEFAULT_CONFIG`;
   * sem a chave (replays e estados de antes), a jogada não existe.
   */
  superSteal?: boolean;
  /**
   * O Reflect quebra os Q (regras 16, spec 2026-12-08-reflect-quebra-q-e-defender-design.md): no ataque refletido, fora do escudo da
   * Defesa Absoluta, todas as Q de quem atacou quebram, sempre, e a Guarda dele funciona como no ataque normal (1 K segura o dano devolvido
   * e quebra; o Ataque Absoluto quebra todos os K e o dano passa). Sem a chave (replays de antes), a regra 7: todos os K quebram, os Q ficam.
   */
  reflectBreaksDefenseBuffs?: boolean;
  /**
   * Defender (regras 16, spec 2026-12-08-reflect-quebra-q-e-defender-design.md): na escolha da ordem, "atacar em segundo" vira `DEFEND`.
   * Quem defende tem a DEF base dobrada antes dos Q na conta do ataque e não tem turno nem reação na rodada. Sem a chave (replays de
   * antes), atacar primeiro ou em segundo.
   */
  defendChoice?: boolean;
  /**
   * Regras 17 (autor em 2026-12-15): na janela aberta por uma jogada de K, a Armadilha mira J, Q ou K do oponente, como contra o
   * ataque. Sem a chave (replays de antes), só o K da Guarda.
   */
  kingReactionAnyTarget?: boolean;
  /**
   * Regras 19 (autor em 2026-12-21): nas duas rodadas de Equipar do começo, J, Q e K da mão também se equipam (J nos Bônus de Ataque, Q nos
   * de Defesa, K na Guarda), em segredo, com as numéricas, sem nenhum efeito na hora: sem janela de reação, sem escudo, sem Juízo Final e
   * sem cura passiva até a 3ª rodada. Com ela, a Guarda também passa a caber `exodiaGuard` K em todo o jogo (nunca 5 ou mais; o K que
   * passa fica na mão, ou volta ao cemitério quando vem do Slot ou de uma coleta). Sem a chave (replays de antes), as especiais ficam na
   * mão no Equipar e a Guarda não tem limite.
   */
  openingSpecials?: boolean;
  /**
   * Regras 21 (autor em 2026-12-22): em cada rodada de Equipar do começo, cada jogador equipa no máximo uma especial da mão (J, Q ou K), com ou
   * sem a iniciativa. Só vale com `openingSpecials`. Sem a chave (replays das regras 19 e 20), quantas couberem.
   * Trocada pela de baixo nas regras 25.
   */
  openingSingleSpecial?: boolean;
  /**
   * Regras 25 (autor em 2026-12-24): em cada rodada de Equipar do começo, cada jogador equipa até uma especial de cada tipo: um J, uma Q e um K.
   * Só vale com `openingSpecials`, e no lugar de `openingSingleSpecial`.
   */
  openingOnePerKind?: boolean;
  /**
   * Regras 26 (autor em 2026-12-24): o Selvagem também se equipa nas rodadas de Equipar do começo, como J ou como Q (quem equipa escolhe), e
   * ocupa a vaga desse papel na rodada. Só vale com `openingSpecials`. Sem a chave (replays de antes), ele fica na mão.
   */
  openingWild?: boolean;
  /**
   * Regras 20 (autor em 2026-12-22): a trinca numérica (3 iguais na mesma fileira) que quem está sem a iniciativa forma no próprio turno
   * vale uma Compra extra, antes do ataque. Sem a chave (replays de antes), a trinca não vale nada.
   */
  extraDraw?: boolean;
  /**
   * Regras 22 (autor em 2026-12-23): a trinca que quem está sem a iniciativa forma no Equipar da rodada 4 em diante também vale uma Compra
   * extra. Só vale com `extraDraw`. Sem a chave (replays das regras 20 e 21), só a do próprio turno.
   */
  extraDrawFromEquip?: boolean;
  /**
   * Regras 24 (autor em 2026-12-24): a Compra extra da trinca do Equipar é usada na hora, numa janela logo depois da revelação e antes da
   * Ressurreição; passar, ou deixar o tempo acabar, a perde. Sem a chave (replays das regras 22 e 23), ela espera a vez do dono de atacar.
   */
  extraDrawWindow?: boolean;
  /**
   * Regras 29 (autor em 2027-01-02): com as duas fileiras cheias, a numérica da Compra extra também pode ser descartada (`DISCARD_EXTRA`), como no
   * Equipar. Sem a chave (replays e salas de antes), só entra no lugar da última de uma fileira.
   */
  extraDrawDiscard?: boolean;
  /**
   * Regras 27 (autor em 2026-12-28): o Roubo de vida, em porcentagem inteira do dano (`base`, mais `perKing` por K na própria Guarda). Com a chave:
   * o Ataque Absoluto não gasta mais o J; usado, os 4 J passam ao Roubo de vida (`absoluteSpent`); e o J ou a Q a mais, de qualquer origem, entra
   * no lugar do último dos Bônus cheios e reativa o Absoluto daquela zona. Sem a chave (replays de antes), o Absoluto gasta o J mais antigo,
   * nada cura no ataque e os Bônus cheios não aceitam carta.
   */
  lifeSteal?: { base: number; perKing: number };
  /**
   * Os efeitos de um par da mão (spec 2026-12-31-efeitos-rpg): a vida que o Veneno tira por rodada e a duração de cada um, em rodadas de Ataque (o
   * Silêncio, em turnos de quem o sofre). Sem o campo, não existem.
   */
  effects?: { poison: { damage: number; rounds: number }; death: { rounds: number }; silence: { turns: number }; freeze: { rounds: number } };
}

export type Destination = 'ATK' | 'DEF' | 'REPLACE_LAST_ATK' | 'REPLACE_LAST_DEF' | 'DISCARD';

export interface Placement {
  card: NumCard;
  destination: Destination;
  replaced?: NumCard;
}

export interface ReflectState {
  k: SpecialCard;
  j: SpecialCard;
  q: SpecialCard;
}

export interface Quad {
  row: RowName;
  value: Rank;
}

export interface Resurrection {
  row: RowName;
  value: Rank;
  formedAtRound: number;
}

/** O permanente é único na mesa; o temporário e a trava são de cada jogador (`PlayerState`). */
export interface MausoleumState {
  permanentOwner: PlayerId | null;
}

interface MausoleumActivation {
  player: PlayerId;
  source: 'FUSION' | 'COLLECTIONS';
  /** Dono do permanente antes da fusão; numa ativação por coletas, o permanente que segue na mesa. */
  previousPermanentOwner: PlayerId | null;
  /** O temporário criado pelas coletas expira ao fim desta rodada de Ataque. */
  temporaryThroughRound?: number;
  aces?: SpecialCard[];
}

export type ResurrectionRole = 'J' | 'Q' | 'K' | 'A';
export type ResurrectionAceAction = { type: 'TRAP'; targetId: string } | { type: 'STEAL'; targetId: string; row: RowName };

export type ResurrectionBuffAction = { type: 'SACRIFICE'; targetId: string } | { type: 'DISCARD' };

export interface SpecialResurrectionChoice {
  cardId: string;
  wildAs?: 'J' | 'Q' | 'A';
  aceAction?: ResurrectionAceAction;
  /**
   * Só o J ou a Q (ou o Selvagem nesse papel) com os Bônus daquele papel cheios (regras 27): sacrificar um igual do oponente, ou descartar a
   * carta sorteada ou comprada. Sem o campo, ela entra no lugar do último dos Bônus e reativa o Absoluto.
   */
  buffAction?: ResurrectionBuffAction;
}

/**
 * Onde a ressuscitada pode entrar numa fileira (spec §1.8, ponto 16): no fim (`APPEND`), no lugar da última (`REPLACE`, a `leaving` vai
 * ao cemitério) ou não entra (`BLOCKED`): `FULL`, a fileira cheia com vaga na outra (ou sem a troca), `QUAD`, a última é da quadra.
 */
export type ResurrectionRow =
  | { kind: 'APPEND' }
  | { kind: 'REPLACE'; leaving: NumCard }
  | { kind: 'BLOCKED'; reason: 'FULL' | 'QUAD' | 'FROZEN'; last: NumCard };

export interface PlayerState {
  id: PlayerId;
  hp: number;
  /** Só especiais (J, Q, K, A, Selvagem). */
  hand: SpecialCard[];
  /** Numéricas recebidas no Equipar, na ordem de compra, aguardando destino (depois de confirmar, na ordem escolhida). */
  pending: NumCard[];
  equipSubmitted: boolean;
  submittedDestinations: Destination[] | null;
  /** As especiais da mão que entram na revelação do Equipar do começo (regras 19 e 26); só existe enquanto há alguma. */
  submittedSpecials?: EquipSpecial[];
  /**
   * Os K da Guarda chegaram a `exodiaGuard` no Equipar do começo (regras 19): o Juízo Final fica travado até a Guarda cair abaixo disso e
   * voltar a ele com um K jogado no Ataque. Só existe quando verdadeiro.
   */
  exodiaLocked?: boolean;
  attackRow: NumCard[];
  defenseRow: NumCard[];
  /** J ou Selvagem no papel de J. */
  attackBuffs: SpecialCard[];
  /** Q ou Selvagem no papel de Q. */
  defenseBuffs: SpecialCard[];
  guard: SpecialCard[];
  /**
   * O Reflect lançado e ainda não resolvido (F2 do sub-projeto 5): ele só existe entre o lançamento, na reação a um golpe, e a
   * resposta de quem é refletido. Nunca fica armado de um turno para outro.
   */
  reflect: ReflectState | null;
  absoluteDefense: boolean;
  /**
   * O Ataque Absoluto dos J de agora já foi usado (regras 27): com os 4 J, vale o Roubo de vida. Sai quando os J caem abaixo do limite ou quando um
   * J entra no lugar do último. Só existe quando verdadeiro.
   */
  absoluteSpent?: boolean;
  /** Os efeitos ativos neste jogador. */
  effects?: PlayerEffects;
  /** Escolheu Defender nesta rodada de Ataque (regras 16, `defendChoice`): DEF base dobrada, sem turno e sem reação. Só existe quando verdadeiro. */
  defending?: boolean;
  /** Escolheu Defender já em silêncio: a rodada conta como um turno do Silêncio. */
  defendedSilenced?: true;
  quads: Quad[];
  /** As quinas de agora (5+ iguais numa fileira); sem o campo (sala antiga), vazio. */
  quinas?: Quad[];
  /** Os prêmios numéricos do Slot presos às quinas; sem o campo, vazio. */
  luckPrizes?: LuckPrize[];
  /** As trincas de agora (3+ iguais numa fileira; regras 20); sem o campo, vazio. */
  trios?: Quad[];
  /** As trincas novas que ainda valem uma Compra extra (regras 20); zeradas no fim do turno do dono. */
  extraDraws?: Quad[];
  resurrections: Resurrection[];
  numericResurrectionProgress?: number;
  /** As coletas deste jogador ficam bloqueadas até o fim desta rodada, inclusive. */
  collectionBlockedThroughRound?: number;
  /** O Mausoléu temporário deste jogador expira ao fim desta rodada de Ataque. */
  temporaryMausoleumThroughRound?: number;
  damageThisRound: number;
}

/** `REFLECT_PLAYED`: a resposta de quem foi refletido (F2). `DEVASTATION`: a janela aberta pela Devastação (F3). */
export type ReactionTrigger = 'ATTACK' | 'K_PLAYED' | 'DEVASTATION' | 'REFLECT_PLAYED';

/** A Devastação em curso (F3): quem lançou, a fileira do oponente que ela esvazia e as 3 cartas (K, o A e o J ou o Q). */
export interface DevastationState {
  player: PlayerId;
  row: RowName;
  k: SpecialCard;
  a: SpecialCard;
  x: SpecialCard;
}

/** Sem anti-travamento (E1 do sub-projeto 5) não há empate: a partida acaba por vida, Exódia ou W.O. */
export type GameResult = { kind: 'WIN'; winner: PlayerId; reason: 'HP' | 'EXODIA' | 'FORFEIT' };

export interface ResurrectionWindow {
  player: PlayerId;
  next: PlayerId | null;
  /** A escolha posterior à fusão retorna ao mesmo turno de Ataque, sem avançar rodada nem reiniciar bônus. */
  source?: 'FUSION';
}

export type Phase =
  | { kind: 'EQUIP' }
  /**
   * Na revelação do Equipar, decide `player`; `next` é o outro se também formou quadra e ainda tiver jogada.
   * Com origem `FUSION`, oferece só uma especial e depois retoma o Ataque do mesmo jogador.
   */
  | ({ kind: 'RESURRECTION' } & ResurrectionWindow)
  /** A janela da Compra extra (regras 24): a trinca de `player` nasceu no Equipar, e ele a usa agora ou a perde (`PASS`). */
  | { kind: 'EXTRA_DRAW'; player: PlayerId }
  | { kind: 'ORDER_CHOICE'; player: PlayerId }
  | { kind: 'ATTACK_MAIN'; player: PlayerId }
  /**
   * `resurrection` conserva a janela de coleta suspensa enquanto se reage ao K coletado. `luckResume` é a fase em que o Slot da Sorte
   * sorteou o K: o passe volta a ela, sem avançar a janela.
   */
  | {
    kind: 'REACTION';
    responder: PlayerId;
    trigger: ReactionTrigger;
    devastation?: DevastationState;
    resurrection?: ResurrectionWindow;
    luckResume?: Phase;
  }
  /**
   * O dono escolhe como usar o Ás ou o Selvagem sorteado pelo Slot da Sorte; `card` fica na fase e `resume` é a fase a retomar. Com origem
   * `EXTRA_DRAW` (regras 20), a carta veio da Compra extra, e a numérica (só dela) espera a fileira (`PLACE_EXTRA`) ou o descarte (`DISCARD_EXTRA`).
   */
  | { kind: 'LUCK_SLOT'; player: PlayerId; card: Card; resume: Phase; source?: 'EXTRA_DRAW' }
  | { kind: 'GAME_OVER'; result: GameResult };

export type RngState = [number, number, number, number];

export interface GameState {
  config: RulesConfig;
  rng: RngState;
  players: [PlayerState, PlayerState];
  /** Topo do monte = índice 0. */
  deck: Card[];
  graveyard: Card[];
  mausoleum?: MausoleumState;
  round: number;
  roundKind: 'EQUIP' | 'ATTACK';
  initiative: PlayerId;
  /** A última decisão da iniciativa (spec §1.10); `null` enquanto ela é a sorteada na criação. */
  lastInitiative: InitiativeDecision | null;
  turnOrder: [PlayerId, PlayerId];
  turnIndex: 0 | 1;
  /** O J e a Q já postos nos Bônus no turno de Ataque em curso (regra 10); zerados no começo de cada turno (`startTurn`). */
  turnBuffs: TurnBuffs;
  /** Os Slots esperando o sorteio, na ordem em que as quinas se formaram. */
  luckQueue?: LuckTicket[];
  /**
   * A revelação do Equipar suspensa por um Slot (a escolha do Ás ou do Selvagem, ou a reação ao K) ou pela janela da Compra extra: quem
   * formou quadra nela, quem tem a iniciativa primeiro. Resolvidos os dois, a revelação termina (`finishReveal`).
   */
  pendingReveal?: PlayerId[];
  phase: Phase;
}

export interface TurnBuffs {
  J: boolean;
  Q: boolean;
}

/**
 * O fim de uma rodada de Ataque (spec §1.10): com quem a iniciativa ficou, se mudou de mão e o dano de cada um na rodada (o que
 * decidiu). Sai sempre, mudando ou não, para a tela dizer o porquê (autor, 2026-10-31).
 */
export interface InitiativeDecision {
  player: PlayerId;
  changed: boolean;
  damage: Record<PlayerId, number>;
  /**
   * Quantas rodadas de Ataque seguidas terminaram com a iniciativa em `player`, contando esta (bloco C dos pontos do playtest, ponto 11: a
   * aura de quem a segura). Volta a 1 quando ela troca de mão; o empate a mantém e soma. Não muda nenhuma regra.
   */
  streak: number;
}

/** Uma especial do Equipar do começo: o id do J, da Q ou do K; o Selvagem vai com o papel escolhido (regras 26). */
export type EquipSpecial = string | { cardId: string; wildAs: 'J' | 'Q' };

export type Action =
  /**
   * `destinations[i]` vale para a carta `order[i]` (ids das numéricas pendentes, na ordem em que entram: E2 do sub-projeto 5).
   * Sem `order`, a ordem de compra. `specials`: as especiais da mão que entram no Equipar do começo (regras 19 e 26).
   */
  | { type: 'EQUIP'; destinations: Destination[]; order?: string[]; specials?: EquipSpecial[] }
  | { type: 'CHOOSE_ORDER'; first: boolean }
  /** Defender (regras 16, `defendChoice`): no lugar de atacar em segundo, só na escolha da ordem. */
  | { type: 'DEFEND' }
  | { type: 'PLAY_J'; cardId: string }
  | { type: 'PLAY_Q'; cardId: string }
  | { type: 'PLAY_K'; cardIds: string[] }
  | { type: 'TRAP'; cardId: string; targetId: string }
  | { type: 'SACRIFICE'; cardId: string; targetId: string }
  /** Só na reação a um golpe (F2): K + J + Q da mão. */
  | { type: 'REFLECT'; kId: string; jId: string; qId: string }
  /** Reflect contra Reflect: só na resposta a um Reflect, com K + J + Q da mão. */
  | { type: 'CANCEL_REFLECT'; kId: string; jId: string; qId: string }
  | { type: 'RESURRECT'; cardId: string; row: RowName }
  | { type: 'RESURRECT_PLUS'; numeric?: { cardId: string; row: RowName }; special: SpecialResurrectionChoice }
  | { type: 'FUSE_ACES'; aceIds: [string, string, string] }
  /**
   * Devastação (F3): K + A + J esvazia a Fileira de Ataque do oponente, K + A + Q a de Defesa. `row` é a fileira **do oponente**;
   * `xId` é o J (Ataque) ou o Q (Defesa). O Selvagem vale como A, J ou Q.
   */
  | { type: 'DEVASTATE'; kId: string; aId: string; xId: string; row: RowName }
  /** Limite de especiais com a penalidade `CHOOSE` (E3): descarta exatamente o excesso da mão, na rodada de Equipar. */
  | { type: 'DISCARD'; cardIds: string[] }
  /** Roubo (E3): o Ás (ou o Selvagem como A) leva a numérica `targetId` do oponente para o fim da fileira `row` do ladrão. */
  | { type: 'STEAL'; cardId: string; targetId: string; row: RowName }
  /** Roubo S+: os 2 Ases (A ou Selvagem como A) levam o J ou a Q `targetId` dos Bônus do oponente para o fim dos mesmos Bônus do ladrão. */
  | { type: 'SUPER_STEAL'; aceIds: [string, string]; targetId: string }
  /** Um efeito, pelo par da mão: `cardIds` na ordem de `EFFECT_PAIR`. `row`, só no Congelamento: a fileira sua que congela. */
  | { type: 'CAST_EFFECT'; effect: EffectName; cardIds: [string, string]; row?: RowName }
  | { type: 'DECLARE_ATTACK' }
  | { type: 'END_TURN' }
  /** Na fase `LUCK_SLOT`: como usar a especial sorteada pelo Slot da Sorte. `special.cardId` é o da carta sorteada. */
  | { type: 'USE_LUCK_SPECIAL'; special: SpecialResurrectionChoice }
  /** Compra extra (regras 20): na fase principal ou na janela dela (regras 24), com uma trinca que a liberou. */
  | { type: 'EXTRA_DRAW' }
  /** Na fase `LUCK_SLOT` com a numérica da Compra extra: a fileira em que ela entra. */
  | { type: 'PLACE_EXTRA'; row: RowName }
  /** No lugar de `PLACE_EXTRA`, com as duas fileiras cheias (regras 29): a numérica comprada vai ao cemitério. */
  | { type: 'DISCARD_EXTRA' }
  | { type: 'PASS' }
  | { type: 'TIMEOUT' }
  | { type: 'FORFEIT'; loser: PlayerId };

/** Uma ação da partida gravada: quem agiu e o quê. */
export interface ReplayStep {
  player: PlayerId | 'system';
  action: Action;
}

/**
 * Partida gravada: semente + config completa + ações. Mesmo formato das fixtures de
 * `test/fixtures/golden-replays.json`, dos arquivos salvos pelo `pnpm play` e do log do servidor.
 */
export interface Replay {
  name: string;
  config: RulesConfig;
  seed: string;
  players: [PlayerId, PlayerId];
  steps: ReplayStep[];
}

export type GameEvent =
  | { type: 'RoundStarted'; round: number; kind: 'EQUIP' | 'ATTACK' }
  | { type: 'DeckReshuffled'; count: number }
  | { type: 'CardsDealt'; player: PlayerId; count: number; cards?: Card[] }
  | { type: 'EquipSubmitted'; player: PlayerId }
  | { type: 'CardsPlaced'; player: PlayerId; placements: Placement[] }
  /** `defend`: quem tem a iniciativa escolheu Defender (regras 16); `first` é falso. */
  | { type: 'OrderChosen'; player: PlayerId; first: boolean; defend?: true; turnOrder: [PlayerId, PlayerId] }
  | { type: 'TurnStarted'; player: PlayerId }
  /** `replaced` (regras 27): com os Bônus cheios, a carta entrou no lugar desta, a última, que foi ao cemitério, e reativou o Absoluto. */
  | { type: 'BuffPlayed'; player: PlayerId; card: SpecialCard; as: 'J' | 'Q'; replaced?: SpecialCard }
  | { type: 'GuardPlayed'; player: PlayerId; cards: SpecialCard[] }
  /** `as` só quando a carta usada é um Selvagem (no papel de A). */
  | { type: 'TrapUsed'; player: PlayerId; card: SpecialCard; as?: 'A'; target: SpecialCard; targetOwner: PlayerId }
  /** `as` só quando a carta sacrificada é um Selvagem (no papel de J ou de Q, o do alvo). */
  | { type: 'Sacrificed'; player: PlayerId; card: SpecialCard; as?: 'J' | 'Q'; target: SpecialCard; targetOwner: PlayerId }
  /** `against`: o golpe que o Reflect responde. */
  | { type: 'ReflectPlayed'; player: PlayerId; reflect: ReflectState; against: 'ATTACK' | 'DEVASTATION' }
  /** Reflect contra Reflect: `player` respondeu ao Reflect de `owner`; os dois se anulam e o golpe não acontece. */
  | { type: 'ReflectCanceled'; player: PlayerId; owner: PlayerId }
  | { type: 'ReflectTriggered'; owner: PlayerId; attacker: PlayerId; damage: number }
  /** `target`: o dono da fileira que a Devastação esvazia, se ninguém responder. */
  | { type: 'DevastationCast'; player: PlayerId; target: PlayerId; row: RowName; k: SpecialCard; a: SpecialCard; x: SpecialCard }
  /** `player` perdeu a fileira inteira; `reflected`: foi a própria Devastação, devolvida por um Reflect. */
  | { type: 'RowDevastated'; player: PlayerId; row: RowName; cards: NumCard[]; reflected: boolean }
  /** A Devastação de `player` não aconteceu: Reflect contra Reflect, ou o Reflect contra quem está sob Defesa Absoluta. */
  | { type: 'DevastationCanceled'; player: PlayerId; reason: 'REFLECT_CLASH' | 'ABSOLUTE_DEFENSE' | 'FROZEN' }
  /** Roubo (E3): `player` levou `card` da fileira `fromRow` de `from` para a própria `toRow`, gastando `ace` (`as` com o Selvagem). */
  | { type: 'CardStolen'; player: PlayerId; from: PlayerId; card: NumCard; fromRow: RowName; toRow: RowName; ace: SpecialCard; as?: 'A' }
  /**
   * O dano do roubo: `value` é o valor do roubo (`stealAmount`); `damage`, o que saiu da vida (no mínimo 1 fica); `blocked`, um K anulou
   * o dano (só sem `stealBuffed`, nos replays de antes).
   */
  /** Roubo S+: `player` levou `card` (no papel `as`) dos Bônus de `from` para o fim dos próprios, gastando os 2 Ases `aces`. */
  | { type: 'BuffStolen'; player: PlayerId; from: PlayerId; card: SpecialCard; as: 'J' | 'Q'; aces: [SpecialCard, SpecialCard] }
  | { type: 'StealDamage'; player: PlayerId; victim: PlayerId; value: number; damage: number; blocked: boolean }
  /** Cura (E3): `amount` é o que entrou na vida (nunca passa da inicial); `card`, a carta que curou. */
  | { type: 'Healed'; player: PlayerId; amount: number; source: 'STEAL' | 'DEFENSE'; card: NumCard }
  /**
   * Penalidade do limite de especiais (E3): `cards` foram ao cemitério (BURN, CHOOSE) ou voltaram ao monte (RETURN); `fewer`, as cartas a
   * menos na compra (FEWER, e a compra reduzida da forma RETURN, que sai como FEWER).
   */
  | { type: 'HandLimitPenalty'; player: PlayerId; penalty: 'BURN' | 'CHOOSE' | 'FEWER' | 'RETURN'; cards: SpecialCard[]; fewer: number }
  /** O limite da iniciativa (regra 9): o segundo J ou a segunda Q que `player` recebeu no Equipar foram ao cemitério. Público. */
  | { type: 'InitiativeCapPenalty'; player: PlayerId; cards: SpecialCard[] }
  | { type: 'ReactionWindowOpened'; responder: PlayerId; trigger: ReactionTrigger }
  | { type: 'ReactionWindowClosed'; responder: PlayerId; trigger: ReactionTrigger }
  | { type: 'AttackDeclared'; player: PlayerId }
  | { type: 'AbsoluteAttack'; player: PlayerId }
  | { type: 'DamageDealt'; attacker: PlayerId; defender: PlayerId; attack: number; defense: number; damage: number }
  /** O Ataque Absoluto de `player` foi usado e os J ficaram: o Roubo de vida vale a partir do próximo ataque dele (regras 27). */
  | { type: 'LifeStealReady'; player: PlayerId }
  /**
   * O Roubo de vida (regras 27): do `damage` que o ataque tirou, `player` rouba `percent`% (`gross`, arredondado para cima); `amount` é o que entrou
   * na vida, que para na inicial.
   */
  | { type: 'LifeStolen'; player: PlayerId; damage: number; percent: number; gross: number; amount: number }
  | { type: 'GuardBroken'; player: PlayerId; cards: SpecialCard[] }
  /** As Q (Bônus de Defesa) de `player` quebraram no ataque refletido (regras 16, `reflectBreaksDefenseBuffs`). */
  | { type: 'DefenseBuffsBroken'; player: PlayerId; cards: SpecialCard[] }
  | { type: 'BuffRemoved'; player: PlayerId; cards: SpecialCard[] }
  | { type: 'CardsRemovedFromRow'; player: PlayerId; row: RowName; cards: NumCard[] }
  /**
   * A carta da frente que fica (decisoes.md 2026-11-30 (1)): `EMPTY_DEFENSE`, a do Ataque de quem atacou a Defesa vazia; `NO_ATTACK`, a
   * da Defesa do oponente quando o turno acaba com o Ataque vazio. Só o aviso: o estado não muda.
   */
  | { type: 'RowCardKept'; player: PlayerId; row: RowName; card: NumCard; reason: 'EMPTY_DEFENSE' | 'NO_ATTACK' | 'FROZEN' }
  | { type: 'QuadFormed'; player: PlayerId; quad: Quad }
  | { type: 'QuadBroken'; player: PlayerId; quad: Quad }
  /** A quina se desfez: o prêmio numérico preso a ela volta ao cemitério, sem cura. */
  | { type: 'LuckPrizeLost'; player: PlayerId; row: RowName; value: Rank; card: NumCard }
  /** O Slot da Sorte sorteou `card` entre as cartas de `pool` (as ids, na ordem do cemitério), a pedido da quina de `row` e `value`. */
  | { type: 'LuckSlotDrawn'; player: PlayerId; row: RowName; value: Rank; card: Card; pool: string[] }
  /** O Slot da Sorte não tinha carta para sortear: a quina gastou o seu Slot sem prêmio. */
  | { type: 'LuckSlotEmpty'; player: PlayerId; row: RowName; value: Rank }
  /**
   * A especial sorteada pelo Slot da Sorte, usada na hora: equipada, usada pelo Ás ou devolvida ao cemitério (sem vaga, sem alvo, tempo).
   * Sem `role` só quando ninguém escolheu o papel: o Selvagem no tempo esgotado.
   */
  | { type: 'LuckSpecialUsed'; player: PlayerId; card: SpecialCard; role?: ResurrectionRole; outcome: 'EQUIPPED' | 'USED' | 'RETURNED'; source?: 'EXTRA_DRAW' }
  /**
   * A trinca de `player`, sem a iniciativa, ativou uma Compra extra na hora em que se formou: no turno dele (regras 20), usada até o ataque, ou no
   * Equipar (regras 22), usada na janela dela (regras 24). As cartas dela.
   */
  | { type: 'ExtraDrawEarned'; player: PlayerId; row: RowName; value: Rank; cards: NumCard[] }
  /** Compra extra (regras 20): `player` usou a trinca de `row` e `value` e comprou `card` do monte, à vista dos dois. */
  | { type: 'ExtraDrawn'; player: PlayerId; row: RowName; value: Rank; card: Card }
  /** A numérica da Compra extra entrou no fim de `row`; sem `row`, foi ao cemitério (nenhuma fileira a aceitou, ou o tempo com as duas cheias). */
  | { type: 'ExtraPlaced'; player: PlayerId; card: NumCard; row?: RowName }
  | { type: 'Resurrected'; player: PlayerId; card: NumCard; row: RowName }
  | { type: 'SpecialResurrected'; player: PlayerId; card: SpecialCard; role: ResurrectionRole; outcome: 'EQUIPPED' | 'USED' | 'RETURNED' }
  | ({ type: 'MausoleumActivated' } & MausoleumActivation)
  | { type: 'MausoleumExpired'; player: PlayerId }
  | { type: 'AbsoluteDefenseStarted'; player: PlayerId }
  | { type: 'AbsoluteDefenseEnded'; player: PlayerId }
  | ({ type: 'InitiativeDecided' } & InitiativeDecision)
  /** `target`: quem recebe o efeito (o próprio `player` no Congelamento e na Purificação). `row`: a fileira congelada. */
  | { type: 'EffectCast'; player: PlayerId; target: PlayerId; effect: EffectName; cards: SpecialCard[]; row?: RowName }
  /** O Veneno no começo da rodada de Ataque. `damage` é o que saiu de fato (a vida para em 1); `left`, as rodadas que faltam. */
  | { type: 'PoisonTicked'; player: PlayerId; damage: number; left: number }
  /** A Morte no começo da rodada de Ataque: as cartas que perderam 1 e, delas, as que foram ao cemitério (com o valor 0). */
  | { type: 'DeathTicked'; player: PlayerId; cards: string[]; dead: NumCard[]; left: number }
  /** Um efeito acabou, no prazo ou pela Purificação. No Congelamento, `dead` são as cartas em 0 que ele segurava. */
  | { type: 'EffectEnded'; player: PlayerId; effect: EffectName; reason: 'TIME' | 'PURIFIED'; row?: RowName; dead?: NumCard[] }
  | { type: 'Exodia'; player: PlayerId }
  | { type: 'GameOver'; result: GameResult };

export type RuleErrorCode =
  | 'GAME_OVER'
  | 'WRONG_PHASE'
  | 'NOT_YOUR_TURN'
  | 'UNKNOWN_PLAYER'
  | 'SYSTEM_ONLY'
  | 'PLAYER_ONLY'
  | 'INVALID_ACTION'
  | 'CARD_NOT_IN_HAND'
  | 'CARD_NOT_IN_GRAVEYARD'
  | 'INVALID_CARD'
  | 'DUPLICATE_CARDS'
  | 'BUFF_LIMIT'
  | 'INITIATIVE_LIMIT'
  | 'INVALID_TARGET'
  | 'TARGET_PROTECTED'
  | 'NO_REFLECT'
  | 'INVALID_DESTINATIONS'
  | 'ALREADY_SUBMITTED'
  | 'NO_RESURRECTION'
  | 'NO_EXTRA_DRAW'
  | 'ROW_FULL'
  | 'QUAD_PROTECTED'
  | 'ATTACK_ROW_EMPTY'
  | 'ATTACK_ROW_NOT_EMPTY'
  | 'SILENCED'
  | 'ROW_FROZEN'
  | 'HAND_LIMIT';

export interface RuleError {
  code: RuleErrorCode;
  message: string;
}

export interface ConfigError {
  code: 'INVALID_CONFIG' | 'INVALID_PLAYERS';
  message: string;
}

export type ActionResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: RuleError };

/**
 * `events`: só o que a distribuição da rodada 1 precisa mostrar, o corte da iniciativa (`InitiativeCapPenalty`, regra 9). A distribuição em
 * si não vira batida (a partida abre com as cartas já na mão), mas a carta cortada vai ao cemitério e precisa de explicação.
 */
export type CreateGameResult = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: ConfigError };

export interface PublicPlayer {
  id: PlayerId;
  hp: number;
  attackRow: NumCard[];
  defenseRow: NumCard[];
  attackBuffs: SpecialCard[];
  defenseBuffs: SpecialCard[];
  guard: SpecialCard[];
  reflect: ReflectState | null;
  absoluteDefense: boolean;
  /** O Ataque Absoluto dos J de agora já foi usado (regras 27). Só existe quando verdadeiro. */
  absoluteSpent?: boolean;
  /** Os efeitos ativos neste jogador, à vista dos dois. */
  effects?: PlayerEffects;
  /** Defende nesta rodada de Ataque (regras 16). Só existe quando verdadeiro. */
  defending?: boolean;
  quads: Quad[];
  /** O prêmio do Slot preso às quinas; só com `luckSlot` ligado. */
  luckPrizes?: LuckPrize[];
  /** As trincas que valem uma Compra extra agora (regras 20); presente só com a chave `extraDraw`. */
  extraDraws?: Quad[];
  resurrectionCount: number;
  numericResurrectionProgress?: number;
  collectionBlockedThroughRound?: number;
  temporaryMausoleumThroughRound?: number;
  handCount: number;
  pendingCount: number;
  equipSubmitted: boolean;
  /** O Juízo Final travado pelos K do Equipar do começo (regras 19). Só existe quando verdadeiro. */
  exodiaLocked?: boolean;
  /** O dano causado nesta rodada de Ataque, que decide a iniciativa (o do Roubo não conta). */
  damageThisRound: number;
}

export interface SelfView extends PublicPlayer {
  hand: SpecialCard[];
  pending: NumCard[];
  resurrections: Resurrection[];
}

export interface PlayerView {
  me: PlayerId;
  config: RulesConfig;
  round: number;
  roundKind: 'EQUIP' | 'ATTACK';
  initiative: PlayerId;
  lastInitiative: InitiativeDecision | null;
  turnOrder: [PlayerId, PlayerId];
  turnIndex: 0 | 1;
  turnBuffs: TurnBuffs;
  phase: Phase;
  deckCount: number;
  graveyard: Card[];
  mausoleum?: MausoleumState;
  self: SelfView;
  opponent: PublicPlayer;
}
