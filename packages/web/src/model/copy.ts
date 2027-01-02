// Textos das jogadas da mesa, em pt-BR (spec §3.4). Fora da meta de cobertura: é só texto.
import {
  absoluteAttackArmed,
  attackPower,
  defenseHealActive,
  defenseHealOf,
  defensePower,
  EFFECT_RULES,
  lifeStealPercent,
  openingSpecialsOn,
  type AttackPreview,
  type Card,
  type GameEvent,
  type NoPlayReason,
  type NumCard,
  type PlayerId,
  type PlayerView,
  type PublicPlayer,
  type RowName,
  type RulesConfig,
  type SpecialCard,
  type StealOutcome,
} from '@coringa/engine';
import type { DeadlineKind, Outcome, Score } from '@coringa/protocol';
import { cardText, ROW_NAME, type Names } from '@coringa/sim/text';
import { castPlate } from './effect-copy.ts';
import type { TrainingLevel } from './local-room.ts';
import { previewChanged, type Lives, type Previews } from './preview.ts';
import type { SceneKind } from './timeline.ts';

export { cardText, ROW_NAME };

/** Onde fica uma especial do oponente que pode ser alvo (Armadilha, Sacrifício). */
export type BuffZone = 'attackBuffs' | 'defenseBuffs' | 'guard';
/** Onde fica uma numérica do oponente que pode ser alvo (o Roubo, E3). */
export type RowZone = 'attackRow' | 'defenseRow';
/** Onde fica uma carta do oponente que pode ser alvo. */
export type TargetZone = BuffZone | RowZone;

export const isRowZone = (zone: TargetZone): zone is RowZone => zone === 'attackRow' || zone === 'defenseRow';

const ZONE_TEXT: Record<TargetZone, string> = {
  attackBuffs: 'Bônus de ataque',
  defenseBuffs: 'Bônus de defesa',
  guard: 'Guarda',
  attackRow: 'Ataque',
  defenseRow: 'Defesa',
};

/** "K♥ (Guarda)", "9♠ (Ataque)": o alvo na lista da barra de ação. */
export const targetText = (card: Card, zone: TargetZone): string => `${cardText(card)} (${ZONE_TEXT[zone]})`;

export const PLAY_TEXT = {
  PLAY_J: 'Bônus de ataque',
  PLAY_Q: 'Bônus de defesa',
  /** Com os Bônus cheios (regras 27), no lugar do último. */
  REACTIVATE_J: 'Reativar o Ataque Absoluto',
  REACTIVATE_Q: 'Reativar a Defesa Absoluta',
  TRAP: 'Armadilha',
  SACRIFICE: 'Sacrifício',
  SUPER_STEAL: 'Roubo S+',
  FUSE_ACES: 'Fundir três Ases',
} as const;

/** A dica do botão do Roubo S+ (spec 2026-12-03-roubo-s-mais §7.1, D4). */
export const SUPER_STEAL_DETAIL = '2 Ases para roubar J ou Q';

/**
 * O Roubo (E3): uma jogada do A por fileira de destino, a do próprio ladrão. O botão diz "Roubar p/" (pedido do autor, 2026-12-31;
 * antes, "Capturar para"), o mesmo nome das regras e do histórico.
 */
export const STEAL_TEXT: Record<RowName, string> = {
  ATK: 'Roubar para o seu Ataque',
  DEF: 'Roubar para a sua Defesa',
};
/** O rótulo à vista no botão do Roubo, acima da figura da fileira de destino (pedido do autor 2026-12-11, com o nome da fileira embaixo). */
export const STEAL_LABEL = 'ROUBAR P/';
/** O nome da fileira de destino, à vista embaixo da figura no botão do Roubo. */
export const STEAL_ROW_LABEL: Record<RowName, string> = { ATK: 'ATAQUE', DEF: 'DEFESA' };

/** O texto da barra que enche enquanto se segura uma carta (a inspeção, pedido do autor 2026-12-10): texto à vista na mesa por exceção. */
export const INSPECT_HOLD_TEXT = 'Mantenha para inspecionar carta';

/**
 * A prévia do Roubo no botão do alvo, com a conta do motor (`stealPreview`, o valor com o buff da fileira de onde a carta sai):
 * "−27 para Duda · +27 para você"; o dano cortado ("não mata") e a vida já cheia também aparecem. O K que anula só existe sem
 * `stealBuffed` (as regras de antes da RULES_VERSION 6).
 */
export function stealEffectText(outcome: StealOutcome, opponent: string): string {
  const damage = outcome.blocked
    ? `o K de ${opponent} anula o dano`
    : `−${outcome.damage} para ${opponent}${outcome.damage < outcome.value ? ' (o roubo não mata)' : ''}`;
  const heal = outcome.heal > 0 ? `+${outcome.heal} para você` : 'sua vida já está cheia';
  return `${damage} · ${heal}`;
}

/** Papel que o Selvagem assume: "como J: Bônus de ataque". */
export const asRoleText = (role: 'J' | 'Q' | 'A', play: string): string => `como ${role}: ${play}`;

/** "Pôr na Guarda" com um K só na mão; com vários, "Pôr 1 K", "Pôr 2 K"… */
export const guardText = (count: number, kingsInHand: number): string =>
  kingsInHand === 1 ? 'Pôr na Guarda' : `Pôr ${count} K`;

export const RESURRECT_ROW_TEXT: Record<RowName, string> = {
  ATK: `fileira de ${ROW_NAME.ATK}`,
  DEF: `fileira de ${ROW_NAME.DEF}`,
};

/** Aviso do ack `RATE_LIMITED` (spec §6.4). */
export const RATE_NOTICE = 'Devagar: muitas jogadas seguidas.';

/** Aviso do passe automático (spec §3.7). */
export const AUTO_PASS_NOTICE = 'Sem resposta possível; passando';

// ---------------------------------------------------------------------------------------------
// Barra de ação (spec §3.4)

export const SENDING_TEXT = 'Enviando…';
export const ATTACK_LABEL = 'Atacar';
export const END_TURN_LABEL = 'Encerrar turno';
/** Sob o "Encerrar turno": por que o botão principal não é "Atacar". */
export const EMPTY_ATTACK_TEXT = 'Sua fileira de Ataque está vazia';
export const CANCEL_LABEL = 'Cancelar';
export const REFLECT_LABEL = 'Lançar Reflect';
export const CANCEL_REFLECT_LABEL = 'Anular o Reflect';
/** A Devastação (F3): esvazia a fileira do oponente. */
export const devastateLabel = (row: RowName): string => (row === 'ATK' ? 'Devastar o Ataque' : 'Devastar a Defesa');
export const RESURRECT_LABEL = 'Ressuscitar';

export const chooseCardText = (card: SpecialCard): string => `${cardText(card)}: escolha a jogada`;
/** No Equipar do começo (regras 26), a escolha do Selvagem tocado. */
export const WILD_ROLE_TEXT = 'Selvagem: escolha se ele entra como J ou como Q';
/**
 * Por que a carta não tem jogada agora (B2 do sub-projeto 5). O motivo é do motor (`noPlayReason`); aqui só o texto. O limite
 * de buffs vem da config da partida.
 */
export function noPlayReasonText(card: SpecialCard, reason: NoPlayReason | null, opponent: string, buffLimit: number): string {
  switch (reason) {
    case 'GAME_OVER':
      return 'a partida acabou';
    case 'EQUIP_ROUND':
      return 'no Equipar as especiais esperam na mão; elas se jogam nas rodadas de Ataque, no seu turno';
    case 'OPENING_LIMIT':
      return card.kind === 'WILD'
        ? 'nas duas rodadas iniciais o Selvagem entra como J ou como Q, na vaga desse papel, e as duas já estão ocupadas; ele espera na mão'
        : 'só é possível equipar uma de cada tipo (um J, uma Q e um K) em cada uma das duas rodadas iniciais; as repetidas esperam na mão';
    case 'OPENING_DONE':
      return 'o seu Equipar desta rodada já está fechado; a especial espera na mão';
    case 'OPENING_KIND':
      return `nas duas rodadas iniciais ${card.kind === 'A' ? 'o Ás não se equipa; ele se joga' : 'só J, Q e K se equipam; o Selvagem se joga'} nas rodadas de Ataque, no seu turno`;
    case 'FUSION_COLLECTION':
      return 'a fusão abriu a coleta de uma especial; escolha no Mausoléu ou dispense, e o turno segue';
    case 'LUCK_SLOT_CHOICE':
      return 'há uma carta esperando a sua escolha, do Slot da Sorte ou da Compra extra; decida, e o jogo segue';
    case 'ORDER_CHOICE':
      return 'espere a escolha de quem ataca primeiro';
    case 'OPPONENT_TURN':
      return `espere a sua vez (agora é a de ${opponent})`;
    case 'REACTION_TRAP_ONLY':
      return 'na janela de reação só o A (ou o Selvagem como A) responde';
    case 'REACTION_REFLECT':
      return 'contra o Reflect, só outro Reflect (K + J + Q da mão)';
    case 'REACTION_DEVASTATION':
      return 'contra a Devastação, só o Reflect (K + J + Q da mão)';
    case 'BUFF_LIMIT':
      if (card.kind === 'K') return 'sua Guarda já está no limite de K; não cabe mais um';
      return card.kind === 'Q'
        ? `seus Bônus de defesa já têm ${buffLimit} Q, o limite`
        : `seus Bônus de ataque já têm ${buffLimit} J, o limite`;
    case 'INITIATIVE_LIMIT':
      return card.kind === 'Q'
        ? 'com a iniciativa, só 1 Q por turno nos Bônus; esta espera o próximo turno'
        : 'com a iniciativa, só 1 J por turno nos Bônus; este espera o próximo turno';
    case 'NO_TARGET':
      return `${opponent} não tem J, Q nem K para a Armadilha (as cartas do Reflect não contam)`;
    case 'NO_GUARD_TARGET':
      return `contra K jogado a Armadilha só mira a Guarda, e a de ${opponent} está vazia`;
    case 'TARGET_PROTECTED':
      return `${opponent} está no escudo da Defesa Absoluta: nada de Armadilha nem Sacrifício`;
    case 'NO_ROLE':
      return `agora ele não entra nos seus Bônus e ${opponent} não tem alvo para a Armadilha`;
    case null:
      return 'nenhuma jogada possível agora';
  }
}

/** "J♥: seus Bônus de ataque já têm 4 J, o limite". */
export const noPlaysText = (card: SpecialCard, reason: NoPlayReason | null, opponent: string, buffLimit: number): string =>
  `${cardText(card)}: ${noPlayReasonText(card, reason, opponent, buffLimit)}`;
export const chooseTargetText = (play: string, card: SpecialCard, opponent: string): string =>
  `${play} (${cardText(card)}): escolha o alvo de ${opponent}`;
export const waitingText = (opponent: string): string => `Esperando ${opponent} jogar…`;
export const reactingText = (opponent: string): string => `${opponent} pode reagir…`;

/** Quais cartas saem numa jogada de várias: "sai J♥ + Q♣ + K♥ do seu campo". */
export const leavesText = (cards: SpecialCard[], from: 'hand' | 'field'): string =>
  `sai ${cards.map(cardText).join(' + ')} ${from === 'hand' ? 'da sua mão' : 'do seu campo'}`;

const TARGET_PLACE: Record<TargetZone, string> = {
  guard: 'da Guarda de',
  attackBuffs: 'dos Bônus de Ataque de',
  defenseBuffs: 'dos Bônus de Defesa de',
  attackRow: 'do Ataque de',
  defenseRow: 'da Defesa de',
};

const TARGET_ROLE: Record<BuffZone, 'K' | 'J' | 'Q'> = { guard: 'K', attackBuffs: 'J', defenseBuffs: 'Q' };

/** O papel da especial do oponente que é alvo: o Selvagem nos buffs conta como J ou Q. */
export const targetRole = (zone: BuffZone): 'K' | 'J' | 'Q' => TARGET_ROLE[zone];

/** O alvo como botão grande da barra: "K♣ da Guarda de Duda", "J♠ dos Bônus de Ataque de Duda", "9♦ do Ataque de Duda". */
export function targetButtonText(card: SpecialCard | NumCard, zone: TargetZone, owner: string): string {
  const who = card.kind === 'WILD' && !isRowZone(zone) ? `Selvagem como ${TARGET_ROLE[zone]}` : cardText(card);
  return `${who} ${TARGET_PLACE[zone]} ${owner}`;
}

// Prévias: a conta é do motor (`previewAttack`); aqui só ficam as frases de cada desfecho.

/**
 * " · derruba Duda" quando o `damage` que o motor calculou zera a `life` que resta (dano igual à vida derruba; dano 0, da Guarda
 * ou da Defesa Absoluta que absorvem, nunca). Nunca se deduz de ATK − DEF: o dano já vem depois da Guarda, da Defesa Absoluta e do Reflect.
 */
const knockoutText = (damage: number, life: number, who: string): string =>
  damage > 0 && damage >= life ? ` · derruba ${who}` : '';

/** O que o seu ataque derruba: o oponente (dano) ou você (o que o Reflect dele devolve); os dois nunca juntos. */
const myKnockoutText = (p: AttackPreview, opponent: string, lives: Lives): string =>
  knockoutText(p.damage, lives.opponent, opponent) + knockoutText(p.reflected, lives.self, 'você');

/** O que o ataque do oponente derruba: você (dano) ou ele (o que o seu Reflect devolve). */
const threatKnockoutText = (p: AttackPreview, opponent: string, lives: Lives): string =>
  knockoutText(p.damage, lives.self, 'você') + knockoutText(p.reflected, lives.opponent, opponent);

/** O que acontece com o seu ataque, depois da conta "ATK × DEF". */
/**
 * O que quem atacou perde no Reflect das regras 16 (" · você perde 2 Q e 1 K"), lido dos `breaks` da prévia do motor; vazio na regra 7
 * (sem `attackerDefenseBuffs`) e quando nada quebra.
 */
function reflectLossText(p: AttackPreview, loser: string): string {
  if (p.breaks.attackerDefenseBuffs === undefined) return '';
  const parts = [
    ...(p.breaks.attackerDefenseBuffs > 0 ? [`${p.breaks.attackerDefenseBuffs} Q`] : []),
    ...(p.breaks.attackerGuard > 0 ? [`${p.breaks.attackerGuard} K`] : []),
  ];
  return parts.length === 0 ? '' : ` · ${loser} perde ${parts.join(' e ')}`;
}

function attackOutcomeText(p: AttackPreview, opponent: string): string {
  switch (p.outcome) {
    case 'NO_ATTACK':
      return 'sem ataque';
    case 'GUARD_ABSORBS':
      return `o K de ${opponent} absorve, dano 0`;
    case 'ABSOLUTE_DEFENSE':
      return `Defesa Absoluta de ${opponent}, dano 0`;
    case 'REFLECTED':
      return `Reflect de ${opponent}: ${p.reflected > 0 ? `${p.reflected} de dano volta para você` : 'nada volta para você'}${reflectLossText(p, 'você')}`;
    case 'DAMAGE':
      return `${p.absolute ? 'Ataque Absoluto, ' : ''}dano ${p.damage}${p.lifeSteal ? ` · você cura ${p.lifeSteal.heal}` : ''}`;
  }
}

/** "152 × 42 · o K de Duda absorve, dano 0": o texto do botão Atacar. Acrescenta "· derruba Duda" (ou "· derruba você", contra o Reflect). */
export const attackPreviewText = (p: AttackPreview, opponent: string, lives: Lives): string =>
  `${p.attack} × ${p.defense} · ${attackOutcomeText(p, opponent)}${myKnockoutText(p, opponent, lives)}`;

/** O Roubo de vida do golpe dele: " · Duda cura 20". */
const threatHealText = (p: AttackPreview, opponent: string): string => (p.lifeSteal ? ` · ${opponent} cura ${p.lifeSteal.heal}` : '');

/** O ataque do oponente contra a sua Defesa: "84 × sua Defesa 46 · seu K absorve, dano 0", ou "· dano 38 · derruba você". */
export function threatPreviewText(p: AttackPreview, opponent: string, lives: Lives): string {
  switch (p.outcome) {
    case 'NO_ATTACK':
      return 'sem ataque';
    // Com Reflect o motor usa a DEF base de quem ataca (sem os Q, regra 7), e não a sua Defesa.
    case 'REFLECTED':
      return `${p.attack} × ${p.defense} · ${
        p.reflected > 0
          ? `seu Reflect devolve ${p.reflected} de dano a ${opponent}${reflectLossText(p, opponent)}${threatKnockoutText(p, opponent, lives)}`
          : `seu Reflect anula o ataque, dano 0${reflectLossText(p, opponent)}`
      }`;
    case 'GUARD_ABSORBS':
      return `${p.attack} × sua Defesa ${p.defense} · seu K absorve, dano 0`;
    case 'ABSOLUTE_DEFENSE':
      return `${p.attack} × sua Defesa ${p.defense} · sua Defesa Absoluta anula, dano 0`;
    case 'DAMAGE':
      return `${p.attack} × sua Defesa ${p.defense} · ${p.absolute ? 'Ataque Absoluto, ' : ''}dano ${p.damage}${threatHealText(p, opponent)}${threatKnockoutText(p, opponent, lives)}`;
  }
}

export const brokenLabel = (role: 'K' | 'J' | 'Q'): string => `Quebrando o ${role} antes`;

/** O desfecho do seu ataque na frase curta do alvo ("110 de dano"). */
function attackEffectText(p: AttackPreview, opponent: string): string {
  return p.outcome === 'DAMAGE' ? `${p.absolute ? 'Ataque Absoluto, ' : ''}${p.damage} de dano${p.lifeSteal ? `, cura ${p.lifeSteal.heal}` : ''}` : attackOutcomeText(p, opponent);
}

/**
 * O que muda no seu ataque se a carta do alvo sair. Na forma `short` é a frase do botão do alvo ("110 de dano"); na `long`, a linha
 * inteira da prévia ("152 × 42 · dano 110"). A ameaça do oponente não entra: quem joga a observa sozinho (decisoes.md 2026-11-02 (9)).
 */
export function brokenEffectText(before: Previews, after: Previews, opponent: string, form: 'short' | 'long'): string {
  if (!previewChanged(before.mine, after.mine)) return 'sem mudança no seu ataque';
  return form === 'long' ? attackPreviewText(after.mine, opponent, after.lives) : attackEffectText(after.mine, opponent);
}

/** A frase sob o botão do alvo: "quebrando o K: 110 de dano". */
export const targetEffectText = (role: 'K' | 'J' | 'Q', effect: string): string => `quebrando o ${role}: ${effect}`;

// Cemitério (spec §3.4, §7)

export const GRAVEYARD_TITLE = 'Cemitério';
export const RESURRECT_TITLE = 'Ressuscitar';
export const GRAVEYARD_EMPTY_TEXT = 'O cemitério está vazio. Quando o monte acaba, o cemitério é embaralhado e vira o monte novo.';
/** A dica da lápide vazia (spec do ritmo de leitura, 2026-12-14): a mesma regra, sem o "está vazio", que a lápide já mostra. */
export const GRAVEYARD_EMPTY_TIP = 'Quando o monte acaba, o cemitério é embaralhado e vira o monte novo.';
/** O motivo na fita do reembaralhar (spec do ritmo de leitura, 2026-12-14). */
export const RESHUFFLE_REASON = 'o monte acabou, e o cemitério foi embaralhado';
export const graveyardListText = (count: number): string =>
  `${count} ${count === 1 ? 'carta' : 'cartas'}, a de cima primeiro.`;
export const RESURRECT_PICK_TEXT = 'Escolha a carta numérica que volta ao jogo.';
export const NO_RESURRECT_TEXT = 'Nenhuma carta pode ser ressuscitada agora.';
export const resurrectRowText = (card: Card): string => `Em qual fileira entra ${cardText(card)}?`;
export const resurrectRowDetail = (count: number, limit: number): string => `no fim da fileira · ${count} de ${limit}`;
export const CLOSE_LABEL = 'Fechar';
export const BACK_LABEL = 'Voltar';

// ---------------------------------------------------------------------------------------------
// Equipar (spec §3.5)

export const UNDO_LABEL = 'Desfazer';
export const RESET_LABEL = 'Recomeçar';
export const CONFIRM_LABEL = 'Confirmar';
/** Os destinos de fileira do Equipar, com o desenho (decisoes.md 2026-11-27 (2)). */
export const EQUIP_ATTACK_LABEL = 'Equipar ataque';
export const EQUIP_DEFENSE_LABEL = 'Equipar defesa';

/** Quantas numéricas faltam pôr (E2: todas à vista, em qualquer ordem): "Faltam 3 cartas", "Falta 1 carta". */
export const equipLeftText = (left: number): string => (left === 1 ? 'Falta 1 carta' : `Faltam ${left} cartas`);
export const equipWaitingText = (opponent: string): string => `Esperando ${opponent} montar…`;
export const equipConfirmedText = (opponent: string): string => `Você já confirmou; esperando ${opponent}`;
export const NO_PENDING_TEXT = 'Você não recebeu numéricas nesta rodada';
export const EQUIP_READY_TEXT = 'Tudo no lugar: confira a montagem e confirme.';

/** A quadra que o rascunho forma: o bônus é o valor, e cada quadra nova dá uma Ressurreição. */
export const equipQuadText = (value: number): string => `forma quadra de ${value}: +${value} e 1 Ressurreição`;

/** O nome do selo da quadra na fileira (2026-12-11, Q3): "Quadra de 3 · +3 no Ataque". */
export const quadSealName = (value: number, row: 'ATK' | 'DEF'): string =>
  `Quadra de ${value} · +${value} ${row === 'ATK' ? 'no Ataque' : 'na Defesa'}`;

/** A regra no balão do selo da quadra, com as cartas daquele valor que a fileira tem agora (`count`, 4 ou mais). */
export const quadSealText = (value: number, count: number): string =>
  `${count} cartas de valor ${value} nesta fileira (4 ou mais iguais formam a quadra). O valor delas soma uma vez ao total. ` +
  'Cada quadra nova dá 1 Ressurreição. Se ficarem menos de 4, a quadra e o bônus somem.';

/** O que sai da fileira numa troca: " (sai 9♠)". */
export const leavingText = (card: Card): string => ` (sai ${cardText(card)})`;

/**
 * O que o oponente está fazendo no Equipar, no campo dele: "pronto" depois de montar; antes, a nuvem de pensamento no retrato e, quando ela
 * não aparece (no replay e durante as batidas), "montando N cartas…".
 */
export const equipOpponentText = (pendingCount: number, submitted: boolean, automatic = pendingCount === 0): string =>
  submitted || automatic ? 'pronto' : pendingCount === 0 ? 'montando…' : `montando ${pendingCount} ${pendingCount === 1 ? 'carta' : 'cartas'}…`;

/** O que o leitor de tela ouve da nuvem de pensamento do oponente, enquanto a decisão é dele: "André está pensando." */
export const thinkingText = (name: string): string => `${name} está pensando.`;

/** A carta já posicionada no resumo: "7♥ → Fileira de Ataque". */
export const placedText = (card: Card, destination: string): string => `${cardText(card)} → ${destination}`;

// ---------------------------------------------------------------------------------------------
// Escolha da ordem (spec §3.6)
/** Só para o leitor de tela (decisoes.md 2026-11-26 (7), ponto 6): à vista ficam os dois botões e a linha do porquê. Com Defender (regras 16), a segunda opção é defender. */
export const orderQuestionText = (config: Pick<RulesConfig, 'defendChoice'>): string =>
  `Você tem a iniciativa: atacar primeiro ou ${config.defendChoice === true ? 'defender' : 'em segundo'}?`;
export const orderWaitingText = (opponent: string): string => `${opponent} está escolhendo a ordem…`;
/** A dica do mouse do botão Defender (pedido do autor, 2026-12-12). */
export const DEFEND_TIP = 'Defender: Defesa dobra mas perde ação e reação.';

// ---------------------------------------------------------------------------------------------
// Janela de reação (spec §3.7)

export const PASS_LABEL = 'Passar';
export const PASSED_TEXT = 'Você passou; esperando a janela fechar…';

/** O gatilho e a prévia, para quem responde. A conta é do motor (`previewAttack`); aqui só a frase. */
export function attackDeclaredText(p: AttackPreview, opponent: string, lives: Lives): string {
  const head = `${opponent} declarou ataque:`;
  switch (p.outcome) {
    case 'NO_ATTACK':
      return `${head} sem cartas no Ataque`;
    // Com Reflect a conta não é contra a sua Defesa: o motor usa a DEF base de quem ataca (sem os Q, regra 7).
    case 'REFLECTED':
      return `${head} ${p.attack} → ${
        p.reflected > 0
          ? `seu Reflect devolve ${p.reflected} de dano a ${opponent}${reflectLossText(p, opponent)}${threatKnockoutText(p, opponent, lives)}`
          : `seu Reflect anula o ataque${reflectLossText(p, opponent)}`
      }`;
    case 'GUARD_ABSORBS':
      return `${head} ${p.attack} contra sua Defesa ${p.defense} → seu K absorve`;
    case 'ABSOLUTE_DEFENSE':
      return `${head} ${p.attack} contra sua Defesa ${p.defense} → sua Defesa Absoluta anula`;
    case 'DAMAGE':
      return `${head} ${p.attack} contra sua Defesa ${p.defense} → ${p.absolute ? 'Ataque Absoluto, ' : ''}dano ${p.damage}${threatHealText(p, opponent)}${threatKnockoutText(p, opponent, lives)}`;
  }
}

/** "Duda pôs 2 K na Guarda"; sem os eventos (recarga, resync) não se sabe quantos: "Duda pôs K na Guarda". */
export const guardPlayedText = (opponent: string, count: number | null): string =>
  `${opponent} pôs ${count === null ? '' : `${count} `}K na Guarda`;

export const reflectPlayedText = (opponent: string): string => `${opponent} lançou um Reflect`;
/** O gatilho da janela da Devastação (F3): a fileira que você perde se não responder com um Reflect. */
export const devastationCastText = (opponent: string, row: RowName): string =>
  `${opponent} lançou uma Devastação na sua fileira de ${row === 'ATK' ? 'Ataque' : 'Defesa'}`;

/** O turno do jogador que espera, congelado durante a janela de reação. */
export const pausedTurnText = (seconds: number): string => `seu turno: ${seconds} s, pausado`;

// ---------------------------------------------------------------------------------------------
// Relógio e avisos (spec §3.8, §3.9, §6.2)

export const TIMES_UP_TEXT = 'Tempo esgotado';
export const CLOCK_LABEL = 'Tempo do prazo';
export const CLOCK_URGENT_LABEL = 'Tempo do prazo: pouco tempo';
export const RECONNECTING_TEXT = 'Reconectando…';
export const SLOW_RETRY_TEXT = 'Muitas mensagens; reconectando em 30 s…';

/** O anúncio (leitor de tela) do começo de um prazo do próprio jogador, por tipo de prazo. */
const CLOCK_START_TEXT: Record<DeadlineKind, string> = {
  TURN: 'Sua vez',
  REACTION: 'Sua reação',
  EQUIP: 'Monte suas cartas',
  ORDER: 'Escolha a ordem',
  RESURRECTION: 'Sua Ressurreição',
  EXTRA_DRAW: 'Sua Compra extra',
  LUCK_SLOT: 'Escolha o uso da carta',
};

const secondsText = (seconds: number): string => `${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`;

/** O mesmo anúncio sem os segundos, para quando não há prazo (treino): "Sua vez", "Sua reação". */
export const turnCueText = (kind: DeadlineKind): string => CLOCK_START_TEXT[kind];

export function clockAnnouncementText(kind: DeadlineKind, announcement: 'start' | 'ten' | 'five', seconds: number): string {
  if (announcement === 'start') return `${CLOCK_START_TEXT[kind]}: ${secondsText(seconds)}`;
  return announcement === 'ten' ? '10 segundos' : '5 segundos';
}

/** "m:ss", para a contagem do W.O. */
export function mmss(totalSeconds: number): string {
  const seconds = Math.max(0, totalSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** O aviso de queda; sem `woAt` ainda não há contagem. */
export const droppedText = (opponent: string, remaining: string | null): string =>
  remaining === null ? `${opponent} caiu.` : `${opponent} caiu. Se não voltar em ${remaining}, você vence por W.O.`;

/** A versão fixa do aviso, para a região viva do leitor de tela (a contagem não é anunciada). */
export const droppedAnnouncement = (opponent: string): string =>
  `${opponent} caiu. Se não voltar a tempo, você vence por W.O.`;

/** Uma faixa da mesa em forma de fita de cordel (sub-projeto 6 §4): o título e, se houver, o motivo em letra menor. */
export interface Ribbon {
  title: string;
  reason: string | null;
}

/**
 * A conta do carimbo da cura (spec `2026-11-23-cura-placas-historico-design.md` §4.1): a carta e, se o bônus multiplica, " × N"
 * ("7♥ × 4"). Sem multiplicador, só a carta ("7♥").
 */
export function healCaption(card: NumCard, gross: number): string {
  const times = gross / card.value;
  return times > 1 ? `${cardText(card)} × ${times}` : cardText(card);
}

/** A conta do carimbo do Roubo de vida: "40% de 50". */
export const lifeStealCaption = (percent: number, damage: number): string => `${percent}% de ${damage}`;
/** O carimbo do golpe que um K segurou, com o Roubo de vida ligado: não tirou vida, não curou. */
export const LIFE_STEAL_HELD = 'o K segurou';

/** A faixa que liga o Roubo de vida, logo depois do Ataque Absoluto (regras 27): os J ficam, e o que eles passam a fazer. */
export const lifeStealReadyRibbon = (player: PlayerId, names: Names): Ribbon =>
  player === names.me
    ? { title: 'Roubo de vida ligado', reason: 'os seus J ficam · parte do dano que você causar vira vida' }
    : { title: `${names.of(player)} ligou o Roubo de vida`, reason: 'os J dele ficam · parte do dano que você levar vira vida para ele' };

/** A fita do seu J a mais, que entrou no lugar do último (regras 27). */
export const ABSOLUTE_REARMED_RIBBON: Ribbon = { title: 'Ataque Absoluto de volta', reason: 'o próximo ataque quebra todos os K dele, sem curar você' };

/**
 * A faixa da primeira cura passiva da partida (bloco A dos pontos do playtest, ponto 9): a regra e a conta, com o bruto do motor
 * (`defenseHealOf`) e os Q que ele multiplica (a divisão do bruto pelo valor, como a conta da fileira). Se a vida chegou ao máximo antes, o
 * que entrou foi menos: a faixa diz.
 */
export function healRibbon(event: Extract<GameEvent, { type: 'Healed' }>, view: PlayerView): Ribbon {
  const side = event.player === view.me ? view.self : view.opponent;
  const gross = defenseHealOf(event.card, side);
  const queens = gross / event.card.value - 1;
  const capped = event.amount < gross ? ' · até a vida cheia' : '';
  return {
    title: 'Cura passiva',
    reason: `${side.guard.length} K na Guarda: a Defesa que cai vira vida · ${event.card.value} × (1 + ${queens} Q) = ${gross}${capped}`,
  };
}

/** As placas de estado do Coringa (bloco A dos pontos do playtest, ponto 6) e a zona do Reflect. */
export type PlateKind = 'cura' | 'res' | 'defesa' | 'fortaleza' | 'ataque' | 'roubo' | 'reflect' | 'juizo';

/**
 * O que cada marca faz, para quem nunca jogou (pedido do autor, 2026-12-07): frases inteiras, sem jargão, com a condição que a liga e,
 * quando há, o prazo. No seu campo e no do oponente. Os números da regra (os K da cura, os Q e os J) vêm da configuração.
 */
const PLATE_LINE: Record<PlateKind, (config: PlayerView['config']) => readonly [self: string, opponent: string]> = {
  cura: ({ defenseHealGuard: k }) => [
    `Com ${k} K ou mais na sua Guarda, cada carta da sua Defesa que vai para o cemitério devolve vida a você.`,
    `Com ${k} K ou mais na Guarda dele, cada carta da Defesa dele que vai para o cemitério devolve vida a ele.`,
  ],
  res: () => [
    'Você pode trazer 1 carta numérica do cemitério de volta para uma fileira sua. Use ainda neste turno, ou a chance se perde.',
    'Ele pode trazer 1 carta numérica do cemitério de volta para uma fileira dele.',
  ],
  defesa: () => [
    'Ataques não tiram a sua vida, e Armadilha, Roubo, Sacrifício e Devastação não pegam em você. Só o Ataque Absoluto passa. Acaba depois do próximo ataque dele.',
    'Ataques não tiram a vida dele, e Armadilha, Roubo, Sacrifício e Devastação não pegam nele. Só o Ataque Absoluto passa. Acaba depois do seu próximo ataque.',
  ],
  fortaleza: ({ buffLimit: q }) => [
    `Com ${q} Q, a primeira carta da sua Defesa fica na mesa depois dos ataques. Com a fileira cheia, ela sai como sempre.`,
    `Com ${q} Q, a primeira carta da Defesa dele fica na mesa depois dos ataques. Com a fileira cheia, ela sai como sempre.`,
  ],
  ataque: ({ buffLimit: j, lifeSteal }) => [
    `Com ${j} J, o seu próximo ataque quebra todos os K dele e passa até pela Defesa Absoluta. Depois dele, ${lifeSteal ? 'os J ficam e ligam o Roubo de vida' : 'você perde 1 J'}.`,
    `Com ${j} J, o próximo ataque dele quebra todos os seus K e passa até pela Defesa Absoluta.${lifeSteal ? ' Depois dele, os J ficam e ligam o Roubo de vida.' : ''}`,
  ],
  // Regras 27: a porcentagem de agora vai no selo e no nome da marca.
  roubo: ({ buffLimit: j, lifeSteal: rule = { base: 0, perKing: 0 } }) => [
    `O dano dos seus ataques cura você: ${rule.base}%, mais ${rule.perKing}% por K na sua Guarda. Se um K dele segurar o golpe, não há cura. Vale enquanto você tiver ${j} J; mais um J no lugar do último arma de novo o Ataque Absoluto.`,
    `O dano dos ataques dele cura ele: ${rule.base}%, mais ${rule.perKing}% por K na Guarda dele. Se um K seu segurar o golpe, não há cura. Vale enquanto ele tiver ${j} J.`,
  ],
  reflect: () => ['O próximo ataque dele volta contra ele.', 'O seu próximo ataque volta contra você.'],
  // Regras 19 (autor em 2026-12-21): os K da Guarda que chegaram ao limite no Equipar do começo não invocam o Juízo Final.
  juizo: ({ exodiaGuard: k }) => [
    `Os seus ${k} K vieram nas duas primeiras rodadas, então não invocam o Juízo Final. Ele só vale se a sua Guarda cair para menos de ${k} K e voltar a ${k} da 3ª rodada em diante.`,
    `Os ${k} K dele vieram nas duas primeiras rodadas, então não invocam o Juízo Final. Ele só vale se a Guarda dele cair para menos de ${k} K e voltar a ${k} da 3ª rodada em diante.`,
  ],
};

/** A linha do caso de borda, em que o golpe que a marca promete não é o que o motor dá (decisoes.md 2026-11-04 (1) e 2026-11-06 (1)). */
const PLATE_EDGE: Partial<Record<PlateKind, readonly [self: string, opponent: string]>> = {
  cura: [
    'O Ataque Absoluto dele quebra todos os seus K antes, e esse golpe não devolve vida a você.',
    'O seu Ataque Absoluto quebra todos os K dele antes, e esse golpe não devolve vida a ele.',
  ],
  ataque: ['O Reflect dele vai segurar o seu próximo ataque.', 'O seu Reflect vai segurar o próximo ataque dele.'],
  roubo: ['O Reflect dele vai segurar o seu próximo ataque, e ele não cura você.', 'O seu Reflect vai segurar o próximo ataque dele, e ele não se cura.'],
  reflect: [
    'Como ele está na Defesa Absoluta, o Reflect só segura o próximo ataque dele, sem devolver.',
    'Como você está na Defesa Absoluta, o Reflect dele só segura o seu próximo ataque, sem devolver.',
  ],
};

/** No mínimo da cura, a linha que diz que o golpe que quebra um K a desliga (`healAtMinimum`). */
const healAtMinimumLine = (self: boolean, k: number): string =>
  self
    ? `Cada carta da sua Defesa que vai para o cemitério devolve vida a você, se ainda sobrarem ${k} K na sua Guarda depois do golpe.`
    : `Cada carta da Defesa dele que vai para o cemitério devolve vida a ele, se ainda sobrarem ${k} K na Guarda dele depois do golpe.`;

type PlateSide = Pick<PublicPlayer, 'attackBuffs' | 'absoluteDefense' | 'reflect'>;

/** A marca de `owner` está no caso de borda contra `other`, na ordem em que o motor decide o golpe (`previewBetween`). */
function plateEdge(kind: PlateKind, owner: PlateSide, other: PlateSide, view: PlayerView): boolean {
  switch (kind) {
    // O Reflect vem antes da Defesa Absoluta, e só o Ataque Absoluto fura a imunidade. Ele também quebra a Guarda inteira antes de a
    // Defesa cair, e a cura conta os K que sobram (`resolveAttack`).
    case 'cura':
      return !owner.reflect && absoluteAttackArmed(other, view.config);
    case 'ataque':
    case 'roubo':
      return Boolean(other.reflect);
    // Contra quem ataca sob Defesa Absoluta, o Reflect segura o golpe e não devolve nada.
    case 'reflect':
      return other.absoluteDefense;
    default:
      return false;
  }
}

/** No mínimo da cura, o golpe que um K absorve deixa a Guarda abaixo dele, e aquele golpe não cura (decisoes.md 2026-11-06 (1)). */
const healAtMinimum = (owner: { guard: readonly unknown[] }, view: PlayerView): boolean => owner.guard.length === view.config.defenseHealGuard;

/** A linha do que a marca faz, do lado de quem a vê, e a do caso de borda quando a mesa está nele. */
export function plateLine(kind: PlateKind, self: boolean, view: PlayerView): string {
  const [owner, other] = self ? [view.self, view.opponent] : [view.opponent, view.self];
  const side = self ? 0 : 1;
  if (plateEdge(kind, owner, other, view)) return PLATE_EDGE[kind]![side];
  if (kind === 'cura' && healAtMinimum(owner, view)) return healAtMinimumLine(self, owner.guard.length);
  // Ativa desde o Equipar do começo, a cura só começa a valer na 3ª rodada (regras 19).
  if (kind === 'cura' && openingSpecialsOn(view.config, view.round)) return `${PLATE_LINE.cura(view.config)[side]} Começa a valer na 3ª rodada.`;
  return PLATE_LINE[kind](view.config)[side];
}

/** O nome da marca do Roubo de vida, com o número do selo (WCAG 2.5.3): "Roubo de vida 40%". */
export const lifeStealName = (owner: { guard: readonly unknown[] }, config: RulesConfig): string => `Roubo de vida ${lifeStealPercent(owner, config)}%`;

/** A cura na placa do momento do K, curta como as outras consequências (a da marca é a frase inteira da dica). */
const healMomentLine = (self: boolean, guard: number): string =>
  `com ${guard} K depois do golpe, a ${self ? 'sua Defesa' : 'Defesa dele'} que cai vira vida`;

/** A placa do momento da especial do oponente: o que ela fez e, quando o evento diz, a consequência com os números do motor. */
export interface MomentPlate {
  title: string;
  consequence: string | null;
}

/** "1 J", "o Selvagem como J": a carta que o oponente jogou, no papel dela. */
const playedText = (card: SpecialCard, as: 'J' | 'Q' | 'A'): string => (card.kind === 'WILD' ? `o Selvagem como ${as}` : `1 ${card.kind}`);

/** O que a carta quebrada tirava de você: o total da fileira que ela multiplicava, ou a Guarda que sobrou. */
function brokenConsequence(target: SpecialCard, self: PublicPlayer): string | null {
  switch (target.kind) {
    case 'J':
      return `o seu Ataque cai para ${attackPower(self)}`;
    case 'Q':
      return `a sua Defesa cai para ${defensePower(self)}`;
    case 'K':
      return self.guard.length > 0 ? `a sua Guarda fica com ${self.guard.length} K` : 'a sua Guarda ficou vazia';
    default:
      // O Selvagem: o evento não diz de que zona ele saiu (decisoes.md 2026-11-03 (5), A5).
      return null;
  }
}

const brokenText = (target: SpecialCard): string => (target.kind === 'WILD' ? 'o seu Selvagem' : `1 ${target.kind} seu`);

/**
 * A placa do momento (bloco A dos pontos do playtest, ponto 1): o que a especial do oponente fez, numa linha, e a consequência, com os
 * totais do motor na `view` de depois do passo (A5: o total, não o multiplicador). Nenhuma fala da Exódia, nem com 3 K (decisoes.md
 * 2026-11-03 (4), ponto 4). `null` para os eventos que não são momento.
 */
export function momentPlate(event: GameEvent, view: PlayerView, names: Names): MomentPlate | null {
  const self = view.self;
  const side = (id: PlayerId): PublicPlayer => (id === view.me ? view.self : view.opponent);
  switch (event.type) {
    case 'BuffPlayed': {
      const who = names.of(event.player);
      const owner = side(event.player);
      if (event.as === 'J') {
        return {
          title: event.replaced ? `${who} pôs ${playedText(event.card, 'J')} no lugar do último` : `${who} pôs ${playedText(event.card, 'J')} nos Bônus de ataque`,
          consequence: absoluteAttackArmed(owner, view.config)
            ? `${view.config.buffLimit} J: o próximo ataque dele é Absoluto`
            : `o Ataque dele vai a ${attackPower(owner)}`,
        };
      }
      return {
        title: event.replaced ? `${who} pôs ${playedText(event.card, 'Q')} no lugar da última` : `${who} pôs ${playedText(event.card, 'Q')} nos Bônus de defesa`,
        consequence: owner.absoluteDefense ? `${view.config.buffLimit} Q: a Defesa Absoluta começa` : `a Defesa dele vai a ${defensePower(owner)}`,
      };
    }
    case 'GuardPlayed': {
      const owner = side(event.player);
      const count = event.cards.length;
      // O seu Ataque Absoluto quebra a Guarda inteira antes de tudo (e a cura dele conta os K que sobram): ele vem antes; o Reflect dele
      // o seguraria (decisoes.md 2026-11-04 (1)). No mínimo da cura, a linha da placa de estado: o golpe que um K absorve deixa a Guarda
      // abaixo dele e não cura (decisoes.md 2026-11-07 (1)).
      const consequence =
        !owner.reflect && absoluteAttackArmed(self, view.config)
          ? 'o seu Ataque Absoluto quebra todos os K'
          : defenseHealActive(owner, view.config)
            ? healAtMinimum(owner, view)
              ? healMomentLine(event.player === view.me, owner.guard.length)
              : `com ${owner.guard.length} K, a Defesa dele que cai o cura`
            : count === 1
              ? 'o K absorve um golpe inteiro'
              : 'cada K absorve um golpe inteiro';
      return { title: `${names.of(event.player)} pôs ${count} K na Guarda`, consequence };
    }
    case 'TrapUsed':
      return { title: `${names.of(event.player)} quebra ${brokenText(event.target)}`, consequence: brokenConsequence(event.target, self) };
    case 'Sacrificed': {
      const role = event.as ?? (event.card.kind === 'Q' ? 'Q' : 'J');
      return {
        title: `${names.of(event.player)} sacrifica ${playedText(event.card, role)} e quebra ${brokenText(event.target)}`,
        consequence: brokenConsequence(event.target, self),
      };
    }
    case 'BuffStolen': {
      // A placa é da vítima (spec 2026-12-03-roubo-s-mais §7.3); quem roubou também assiste à Lâmina, mas com a faixa (§7.2). A `view` já é
      // a de depois, então "tinha 4" é ter 4 − 1.
      if (event.from !== view.me) return null;
      const yours = event.card.kind === 'Q' ? 'a sua' : 'o seu';
      const title = `${names.of(event.player)} rouba ${yours} ${cardText(event.card)} com o Roubo S+`;
      const hadFull = (event.as === 'J' ? self.attackBuffs : self.defenseBuffs).length + 1 >= view.config.buffLimit;
      const consequence =
        event.as === 'J'
          ? hadFull
            ? 'o seu Ataque Absoluto se desfaz'
            : `o seu Ataque cai para ${attackPower(self)}`
          : hadFull
            ? 'a sua Fortaleza cai'
            : `a sua Defesa cai para ${defensePower(self)}`;
      return { title, consequence };
    }
    case 'CardStolen': {
      const from = event.fromRow === 'ATK' ? 'do Ataque' : 'da Defesa';
      return {
        title: `${names.of(event.player)} rouba o seu ${event.card.value} ${from}`,
        consequence: event.fromRow === 'ATK' ? `o seu Ataque cai para ${attackPower(self)}` : `a sua Defesa cai para ${defensePower(self)}`,
      };
    }
    case 'EffectCast':
      return castPlate(event, names, view.config.effects ?? EFFECT_RULES);
    default:
      return null;
  }
}

/**
 * A fita da decisão da iniciativa (sub-projeto 6 §4): quem ataca primeiro na próxima rodada e por quê, com o dano de quem ficou
 * com ela primeiro. Substitui a frase do bloco E3 ("Duda causou mais dano (9 × 3) e ficou com a iniciativa").
 */
export function initiativeRibbon(event: Extract<GameEvent, { type: 'InitiativeDecided' }>, names: Names): Ribbon {
  const holder = names.of(event.player);
  const other = Object.keys(event.damage).find((id) => id !== event.player);
  const mine = event.damage[event.player] ?? 0;
  const theirs = other === undefined ? 0 : (event.damage[other] ?? 0);
  return {
    title: event.changed ? `${holder} ataca primeiro` : `${holder} segue atacando primeiro`,
    reason: mine === theirs ? `empate em dano · ${mine} × ${theirs}` : `causou mais dano na rodada · ${mine} × ${theirs}`,
  };
}

/** O nome do prêmio preso à quina, na fileira: "Prêmio do Slot da Sorte: 9♥, +9 no Ataque, enquanto a quina de 7 durar". */
export const luckPrizeName = (card: NumCard, quinaValue: number, row: 'ATK' | 'DEF'): string =>
  `Prêmio do Slot da Sorte: ${cardText(card)}, +${card.value} ${row === 'ATK' ? 'no Ataque' : 'na Defesa'}, enquanto a quina de ${quinaValue} durar`;

/** O aviso do Slot da Sorte sem carta no cemitério (spec do Slot, item 6): a quina segue valendo como quadra. */
export const LUCK_EMPTY_TEXT = 'Slot da Sorte: o cemitério não tem carta para sortear';

/**
 * A fita do sorteio do Slot da Sorte: quem tirou o quê e, se a carta é numérica, o prêmio preso à quina. A especial não tem prêmio: o
 * efeito dela vem na batida seguinte.
 */
export function luckDrawnRibbon(event: Extract<GameEvent, { type: 'LuckSlotDrawn' }>, names: Names): Ribbon {
  const { card } = event;
  return {
    title: `Slot da Sorte: ${names.of(event.player)} tirou ${cardText(card)}`,
    reason: card.kind === 'NUM' ? `+${card.value} ${event.row === 'ATK' ? 'no Ataque' : 'na Defesa'}` : null,
  };
}

/** O título grande de cada cena (spec §10.1). */
export const SCENE_TITLE: Record<SceneKind, string> = {
  EXODIA: 'JUÍZO FINAL',
  ABSOLUTE_ATTACK: 'ATAQUE ABSOLUTO',
  ABSOLUTE_DEFENSE: 'DEFESA ABSOLUTA',
  DEVASTATION: 'DEVASTAÇÃO!',
  // A cancelada não carimba nome: a terra ronca e para, e o motivo vai na fita (sub-projeto 6 §7.4).
  DEVASTATION_CANCELED: '',
  REFLECT_PLAYED: 'REFLECT',
  REFLECT_TRIGGERED: 'REFLECT',
  // Os dois espelhos trincam sem nome: o motivo vai na fita (sub-projeto 6 §7.5).
  REFLECT_CANCELED: '',
  RESURRECTED: 'RESSURREIÇÃO',
  // O golpe final carimba isto para quem bate; quem leva vê `FINAL_BLOW_LOSS_TITLE` (`finalBlowTitle`).
  FINAL_BLOW: 'GOLPE FINAL!',
  // A roleta do Slot da Sorte: o título surge quando a moldura abre (e é o do painel, sem o chunk das cenas).
  LUCK_SLOT: 'Slot da Sorte',
};

/** O carimbo do golpe final para quem leva (bloco B dos pontos do playtest, ponto 15: a mesma cena, espelhada). */
export const FINAL_BLOW_LOSS_TITLE = 'DERROTA';

/** O carimbo do golpe final do lado de quem vê: `me` bateu, ou levou. */
export const finalBlowTitle = (attacker: PlayerId, me: PlayerId): string => (attacker === me ? SCENE_TITLE.FINAL_BLOW : FINAL_BLOW_LOSS_TITLE);

// ---------------------------------------------------------------------------------------------
// Fim da partida e revanche (spec §2.5)

/** Os apelidos da sala, do ponto de vista de quem olha (`tableNames`). */
export interface OutcomeNames {
  self: string;
  opponent: string;
}

/** A dica do cadeado da carta que fica (regra 8, decisoes.md 2026-11-30 (3)): só o motivo. */
export const KEPT_TEXT = { EMPTY_DEFENSE: 'Defesa vazia: a carta fica.', NO_ATTACK: 'Sem ataque: a carta fica.', FROZEN: 'Fileira congelada: a carta fica.' } as const;
export const END_EYEBROW = 'Fim da partida';
/** O nome da faixa em que o painel de fim se recolhe. */
export const END_RESULT_LABEL = 'Resultado da partida';
export const REMATCH_LABEL = 'Revanche';
export const VIEW_TABLE_LABEL = 'Ver a mesa';
export const CHALLENGE_OTHER_LABEL = 'Desafiar outro amigo';
export const SHOW_RESULT_LABEL = 'Mostrar o resultado';
export const SCORE_LABEL = 'Placar';
/** No painel de fim, quando a partida ficou guardada com replay: leva ao visualizador. */
export const REVIEW_GAME_LABEL = 'Rever a partida';
/** No lugar dele, para o convidado. "Próximas": a que acabou não vai para a conta. */
export const REVIEW_INVITE_TEXT = 'Entre pelo Início para guardar e rever as próximas partidas.';
export const GAME_NOT_SAVED_TEXT = 'Não deu para guardar esta partida.';

/** Quem é o jogador `id` na frase: "Você" ou o apelido do oponente. */
const whoText = (id: PlayerId, me: PlayerId, names: OutcomeNames): string => (id === me ? 'Você' : names.opponent);

export const DURATION_LABEL = 'Duração';
export const BIGGEST_LABEL = 'Maior golpe';
export const TOTAL_DAMAGE_LABEL = 'Dano total';
/** De quem é cada número do dano total, na ordem. */
export const TOTAL_DAMAGE_NOTE = 'seu × dele';

/** A escolha da vida inicial, na criação da sala e no treino (sub-projeto 5, R3). */
export const HP_CHOICE_LABEL = 'Vida inicial';
export const hpChoiceText = (hp: number, isDefault: boolean): string => (isDefault ? `${hp} · padrão` : String(hp));

/** A aparência das cartas (decks e raças, fatia 1): o painel do Início e o do menu do treino. */
export const LOOK_PANEL_LABEL = 'Aparência';
export const LOOK_DECK_LABEL = 'Deck';
export const LOOK_RACE_LABEL = 'Coringa';
export const LOOK_LOCK_NOTE = 'O deck Cordel joga com o Coringa Bufão.';
/** A nota do painel do Início (fatia 3, H4): na sala online, a aparência é a do assento, a que você tinha ao criar ou entrar. */
export const LOOK_ONLINE_NOTE = 'Na sala online, vale a que você tinha ao entrar.';
/** No menu da partida online, no lugar do seletor (fatia 3, H3): a aparência da sala é a do assento. */
export const LOOK_ROOM_FIXED = 'A aparência desta sala é a que você tinha ao entrar.';

/** O tempo de partida no painel de fim (U5): "12:34", ou "1:02:03" passando de uma hora. */
export function durationText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** O título do painel de fim termina em exclamação quando tem resultado ("Duda venceu!"); sem resultado, não. */
/**
 * A palavra do carimbo do fim (a Faixa de feira, decisoes.md 2026-11-24 (11) e (13)), do seu ponto de vista: "Vitória!", "Derrota", "Empate"
 * (só nas partidas velhas) ou "Sem resultado". É desenho: o nome do diálogo é o `resultTitle`.
 */
export function resultStamp(outcome: Pick<Outcome, 'result'>, me: PlayerId): string {
  const { result } = outcome;
  if (result === null) return 'Sem resultado';
  if (result.kind !== 'WIN') return 'Empate';
  return result.winner === me ? 'Vitória!' : 'Derrota';
}

/** "Você venceu", "Duda venceu" ou "Partida sem resultado". */
export function resultTitle(outcome: Outcome, me: PlayerId, names: OutcomeNames): string {
  const { result } = outcome;
  if (result === null) return 'Partida sem resultado';
  return `${whoText(result.winner, me, names)} venceu`;
}

/**
 * Por que a partida acabou. Uma `cause` diferente de `NORMAL` vem do servidor (W.O.) e vale mais que o motivo do motor,
 * que nesses casos é só `FORFEIT`. Nos W.O., quem perdeu é o outro jogador, e a frase muda de pessoa ("Você" ou o apelido).
 */
export function reasonText(outcome: Outcome, me: PlayerId, names: OutcomeNames): string {
  const { result, cause } = outcome;
  if (result === null) return 'Os dois saíram da sala';
  const won = result.winner === me;
  const loser = won ? names.opponent : 'Você';
  if (cause === 'RECONNECT_TIMEOUT') return `${loser} caiu e não voltou em 60 s`;
  if (cause === 'AFK') return `${loser} estourou o tempo três vezes seguidas`;
  if (cause === 'CONCEDE') return `${loser} desistiu`;
  switch (result.reason) {
    case 'HP':
      return won ? `A vida de ${names.opponent} chegou a 0` : 'Sua vida chegou a 0';
    case 'EXODIA':
      return `${won ? 'Você' : names.opponent} invocou o Juízo Final`;
    case 'FORFEIT':
      return `${loser} perdeu por W.O.`;
  }
}

/** "André 1 × 0 Duda": o placar da sala do ponto de vista de quem olha. */
export function scoreText(score: Score, me: PlayerId, names: OutcomeNames): string {
  const [mine, theirs] = me === 'p1' ? [score.p1, score.p2] : [score.p2, score.p1];
  return `${names.self} ${mine} × ${theirs} ${names.opponent}`;
}

/** O estado da revanche sob o botão; `null` quando nenhum dos dois pediu e o oponente está na sala. */
export function rematchStatusText(opponent: string, mine: boolean, theirs: boolean, away: boolean): string | null {
  if (mine) return away ? `esperando ${opponent} voltar` : theirs ? 'começando a revanche…' : `esperando ${opponent}`;
  if (theirs) return `${opponent} quer revanche`;
  return away ? `${opponent} saiu da sala` : null;
}

// ---------------------------------------------------------------------------------------------
// Menu da partida (spec §2.4)

export const MENU_LABEL = 'Menu da partida';
export const COPY_LINK_LABEL = 'Copiar link da sala';
/** Os títulos das duas seções do menu (2026-12-16): o que é da partida e as preferências. */
export const MENU_MATCH_SECTION = 'Partida';
export const MENU_PREFS_SECTION = 'Preferências';
export const REDUCE_MOTION_LABEL = 'Reduzir animações';
export const REDUCE_MOTION_SYSTEM_HINT = 'Ligada porque o seu sistema pede menos movimento.';
export const SOUND_LABEL = 'Som';
// A tela cheia (spec 2027-01-01-tela-cheia): a pergunta antes da partida, o ícone da mesa e a opção dos menus.
export const FULLSCREEN_TITLE = 'Jogar em tela cheia?';
export const FULLSCREEN_TEXT = 'Para uma melhor experiência, jogue em tela cheia: a mesa cresce e as barras do navegador somem.';
export const FULLSCREEN_YES = 'Sim';
export const FULLSCREEN_NO = 'Agora não';
export const FULLSCREEN_ALWAYS = 'Sempre';
export const FULLSCREEN_NEVER = 'Nunca';
export const FULLSCREEN_ASK = 'Perguntar';
export const FULLSCREEN_REMEMBER = 'Lembrar minha escolha';
export const FULLSCREEN_REMEMBER_HINT = 'Não pergunta de novo. Você muda em Opções ou no menu da partida.';
export const FULLSCREEN_LABEL = 'Tela cheia';
export const FULLSCREEN_LEAVE_LABEL = 'Sair da tela cheia';
export const FULLSCREEN_NOW_LABEL = 'Tela cheia agora';
export const FULLSCREEN_START_LABEL = 'Tela cheia ao começar uma partida';
/** A chave da música de fundo (spec 2026-12-10-musica-de-fundo), ao lado da "Som". */
export const MUSIC_LABEL = 'Música';
/** A barra do volume da música, logo abaixo da chave. */
export const MUSIC_VOLUME_LABEL = 'Volume da música';
/** O aviso discreto da abertura do jogo (decisoes.md 2026-11-16 (5)); numa tela de toque não há tecla. */
export const INTRO_SKIP_HINT = 'Pressione qualquer tecla para pular';
export const INTRO_SKIP_HINT_TOUCH = 'Toque para pular';
export const SWITCH_ON = 'Ligado';
export const SWITCH_OFF = 'Desligado';
export const RULES_LABEL = 'Resumo das regras';
export const CONCEDE_LABEL = 'Desistir';
export const CONCEDE_TITLE = 'Desistir da partida?';
export const CONCEDE_WARNING = 'Você perde esta partida por W.O.';
/** No Início e no menu da partida (spec 2027-01-02-sair-do-jogo). O "Sair" da conta é o `SIGN_OUT_LABEL`. */
export const LEAVE_GAME_LABEL = 'Sair do jogo';
export const LEAVE_GAME_TITLE = 'Sair do jogo?';
/** Online, antes do preço de desistir. */
export const LEAVE_GAME_WARNING = 'Sair agora encerra a partida.';
export const FAREWELL_TITLE = 'Até a próxima!';
export const FAREWELL_TEXT = 'Você saiu do jogo. Já pode fechar esta aba ou o navegador.';
/** A tela cheia ligada pelo teclado: a página não consegue desligá-la. */
export const FAREWELL_F11_TEXT = 'Para sair da tela cheia, aperte F11.';
export const FAREWELL_BACK_LABEL = 'Voltar ao jogo';
export const versionText = (version: string): string => `Versão publicada: ${version}`;

// ---------------------------------------------------------------------------------------------
// Treino contra o bot (spec §2.6)

/** Os níveis do bot (spec da fatia 1, §3): o nome, nos botões da escolha, na faixa central e no menu da partida. */
export const LEVEL_NAME: Record<TrainingLevel, string> = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
/** O título do bot no placar do treino, com o nível (pedido do autor, 2026-12-10): "Bot (Médio)"; o CSS do placar põe em caixa-alta. */
export const botTitle = (name: string, level: TrainingLevel): string => `${name} (${LEVEL_NAME[level]})`;
/** A linha de cada nível na escolha. O Fácil joga ao acaso em boa parte das decisões; o Médio é o `greedy`; o Difícil busca. */
export const LEVEL_LINE: Record<TrainingLevel, string> = {
  facil: 'Erra bastante: bom para aprender',
  medio: 'Pensa só na jogada da vez',
  dificil: 'Pensa nas próximas rodadas',
};
export const TRAINING_CHOICE_TITLE = 'Treino';
export const TRAINING_CHOICE_HINT = 'Escolha o nível do bot.';
export const TRAINING_CHOICE_LABEL = 'Nível do bot';
/** No menu da partida, e a primeira parte da faixa central. */
export const trainingLevelText = (level: TrainingLevel): string => `Treino · ${LEVEL_NAME[level]}`;
/** Na faixa central, no lugar do relógio. */
export const trainingBandText = (level: TrainingLevel): string => `${trainingLevelText(level)}, sem relógio`;
/** O tutorial (`/tutorial`, spec do polimento, fatia 4): o nome do botão da tela inicial e o aviso de quando o pedaço dele não chega. */
export const LEARN_LABEL = 'Aprender jogando';
/** Na faixa central do tutorial, no lugar do relógio e do nível do bot. */
export const TUTORIAL_BAND_TEXT = 'Tutorial, sem relógio';
/** No menu da partida do tutorial. */
export const TUTORIAL_MENU_TEXT = 'Tutorial';
/** No menu da partida: sai do treino na hora, sem resultado. */
export const EXIT_TRAINING_LABEL = 'Sair do treino';
/** No painel de fim do treino. */
export const CHALLENGE_LABEL = 'Desafiar um amigo';
export const BACK_HOME_LABEL = 'Voltar ao início';
/** Desistir no treino não tem W.O.: não há quem dê a vitória por ausência. */
export const TRAINING_CONCEDE_WARNING = 'Você perde esta partida.';
export const TRAINING_LOADING_TEXT = 'Preparando o treino…';
export const TRAINING_FAILED_TITLE = 'Não deu para carregar o treino';
export const TRAINING_FAILED_TEXT = 'Confira a internet e tente de novo.';

// ---------------------------------------------------------------------------------------------
// O menu do Início no Folheto (decisoes.md 2026-11-18 (2) a (5)): as entradas, as linhas curtas e o tema

/** O nome da lista do Início, para o leitor de tela. */
export const MENU_NAV_LABEL = 'Menu';
/** O carimbo que volta ao Início nas telas de cada entrada. */
export const HOME_LABEL = 'Início';
export const PLAY_ONLINE_LABEL = 'Jogar online';
export const PLAY_ONLINE_LINE = 'Buscar oponente ou criar sala';
/** O painel de criar sala, em Jogar online, e o que se lê enquanto a do desafio nasce (spec 2026-12-28-convite-amigo §3.6). */
export const FRIEND_TITLE = 'Jogar com um amigo';
/** O caminho de Jogar online para desafiar quem já é amigo. */
export const FROM_FRIENDS_LABEL = 'Escolher na sua lista de amigos';
export const CREATING_ROOM_TEXT = 'Criando a sala…';
/** O painel Buscar, em Jogar online (spec 2026-12-22-busca-casual §2.1). O resto da busca mora no `queue-copy.ts`, que chega com a tela dela. */
export const SEARCH_TITLE = 'Buscar oponente';
export const SEARCH_LINE = 'Jogue com quem estiver online.';
export const SEARCH_LABEL = 'Buscar';
export const SEARCH_PLACE_NOTE = 'Seu país e estado aparecem para o oponente.';
export const FIRST_TIME_LABEL = 'Primeira vez? Aprenda jogando';
export const PRACTICE_LABEL = 'Treinar';
export const PRACTICE_LINE = 'Jogar com o bot ou aprender jogando';
export const OPTIONS_LABEL = 'Opções';
export const OPTIONS_LINE = 'Aparência e preferências';
/** As duas escolhas de Treinar. */
export const PLAY_BOT_LABEL = 'Jogar com o bot';
export const PLAY_BOT_LINE = 'Fácil, Médio ou Difícil';
export const LEARN_LINE = '';
/** O painel das preferências nas Opções. */
export const PREFERENCES_LABEL = 'Preferências';
/** O controle discreto do tema, no canto do Início: o nome fixo, o estado no aria-pressed (ligado é o verde). */
export const MENU_THEME_LABEL = 'Fundo verde';

// ---------------------------------------------------------------------------------------------
// A conta (desenho das contas, 2026-12-23)

export const SIGN_IN_LABEL = 'Entrar com Google';
export const SIGN_IN_BUSY = 'Abrindo o Google…';
export const SIGN_IN_FAILED = 'Não deu para entrar agora. Você pode jogar como convidado.';
export const PRIVACY_LABEL = 'Política de privacidade';
/** A conta bloqueada (painel, §4.2). Depois do texto vem `PRIVACY_WORD`, que é o link, e o ponto. */
export const BLOCKED_TITLE = 'Sua conta está bloqueada';
export const BLOCKED_TEXT = 'Você ainda pode treinar. Para falar com a gente, use o contato em';
export const PRIVACY_WORD = 'Privacidade';
export const BLOCKED_TRAIN_LABEL = 'Treinar';
export const MAIL_LABEL = 'Correio';
/** O nome do envelope do Início, com quantas cartas esperam. */
export const mailLabel = (count: number): string => (count === 0 ? MAIL_LABEL : `${MAIL_LABEL}, ${count} por abrir`);
export const FRIENDS_LABEL = 'Amigos';
/** O nome do medalhão dos amigos no Início, com quantos pedidos esperam. */
export const friendsLabel = (count: number): string => (count === 0 ? FRIENDS_LABEL : `${FRIENDS_LABEL}, ${count} ${count === 1 ? 'novidade' : 'novidades'}`);
export const USER_MENU_LABEL = 'Sua conta';
/** No lugar do apelido, enquanto a conta não tem um: leva a Jogar online, onde ele é pedido. */
export const CHOOSE_NICKNAME_LABEL = 'Escolher apelido';
/** Nas Opções e no menu da partida, quando a conta não respondeu. */
export const CHOICES_NOT_SAVED_TEXT = 'Não deu para salvar na sua conta. Suas escolhas valem até você fechar a página.';
export const SIGN_OUT_LABEL = 'Sair da conta';
export const DELETE_ACCOUNT_LABEL = 'Excluir conta';
export const DELETE_ACCOUNT_TITLE = 'Excluir conta?';
export const DELETE_ACCOUNT_TEXT = 'Sua conta e tudo o que ela guarda somem. Não dá para desfazer.';
export const DELETE_ACCOUNT_FAILED = 'Não deu para excluir a conta. Tente de novo.';

// ---------------------------------------------------------------------------------------------
// Partidas anteriores (spec do polimento §4.3; na conta desde 2026-12-23): a lista e o replay, telas que chegam sob demanda

/** O item do menu da pessoa e o título da lista. */
export const PAST_GAMES_LABEL = 'Partidas anteriores';
/** Do visualizador de volta à lista. */
export const BACK_TO_LIST_LABEL = 'Voltar à lista';
/** Enquanto o pedaço de uma tela carregada sob demanda não chega. */
export const SCREEN_LOADING_TEXT = 'Carregando…';
/**
 * Quando o pedaço de uma tela carregada sob demanda não chega (a rede caiu, o deploy novo tirou o arquivo velho) e o botão que
 * recarrega a página. Moram aqui, e não no `past-games-copy.ts`: quem os mostra é a casca, e o pedaço que falhou não chegaria.
 */
export const SCREEN_LOAD_FAILED_TEXT = 'Não deu para abrir esta tela. Atualize a página.';
export const REFRESH_LABEL = 'Atualizar';
/** Na faixa central da mesa do replay, no lugar do relógio (a mesa é a de sempre, só de vista). Mora aqui porque a `CenterBand` está no JavaScript inicial. */
export const REPLAY_BAND_TEXT = 'Revendo a partida';

// ---------------------------------------------------------------------------------------------
// Resumo das regras (spec 1 §1.6 a §1.8; revisado pela sessão principal em 2026-10-21, por delegação do autor)

export interface RulesSection {
  title: string;
  items: readonly string[];
}

export const RULES_SECTIONS: readonly RulesSection[] = [
  {
    title: 'Objetivo',
    items: ['Zere a vida do Coringa do oponente (cada um começa com 500, ou com a vida que a sala escolheu) ou invoque o Juízo Final.'],
  },
  {
    title: 'Rodadas',
    items: [
      'O ciclo é Equipar, Equipar, Ataque, Equipar, Ataque, e assim por diante.',
      'Equipar: cada jogador recebe 4 cartas, uma a menos por especial que já tem na mão (com 4 especiais, nenhuma). As especiais (J, Q, K, A e Coringa Selvagem) vão para a mão. As numéricas vão para o campo: você vê todas de uma vez e você escolhe a fileira e a ordem de cada uma, Ataque ou Defesa (8 cartas no máximo em cada); a primeira que você põe numa fileira fica na frente da fila. Com as duas cheias, a nova carta substitui a última de uma fileira (a antiga vai para o cemitério) ou é descartada. Os dois montam ao mesmo tempo, em segredo.',
      'Nas duas primeiras rodadas (as de Equipar do começo), cada jogador também pode equipar especiais da mão, até uma de cada tipo por rodada: um J, uma Q e um K, em segredo, junto com as numéricas. O Coringa Selvagem entra como J ou como Q, à sua escolha, e ocupa a vaga dessa carta. Os efeitos valem a partir da 3ª rodada. O Ás espera o Ataque.',
      'A mão guarda no máximo 4 especiais: a que passaria disso volta ao monte, que é embaralhado.',
      'Ataque: quem tem a iniciativa escolhe atacar primeiro ou defender. Cada jogador tem um turno: joga as especiais que quiser e declara o ataque, que é obrigatório se a fileira de Ataque tiver cartas. Quem defende abre mão do turno e das reações da rodada; em troca, a Defesa base dele dobra antes dos Q (30 com 2 Q: 30 × 2 × 3 = 180).',
      'Iniciativa: começa sorteada. No fim de cada rodada de Ataque, fica com quem causou mais dano nela (o dano devolvido por um Reflect conta para quem o lançou; o do Roubo, não). No empate, inclusive 0 a 0, não muda. Durante o Ataque, a faixa do centro mostra o dano de cada um na rodada.',
      'Com a iniciativa, no seu turno você põe nos Bônus no máximo 1 J e 1 Q (o Coringa Selvagem conta pelo papel: como J ou como Q); o outro espera na mão o próximo turno. O J ou a Q do Roubo S+ não contam. Quem não tem a iniciativa não tem esse limite.',
    ],
  },
  {
    title: 'O ataque',
    items: [
      'ATK = (soma da fileira de Ataque + bônus de quadra + prêmio do Slot da Sorte) × (1 + número de J).',
      'DEF = (soma da fileira de Defesa + bônus de quadra + prêmio do Slot da Sorte) × (1 + número de Q).',
      'O dano é ATK menos DEF, no mínimo 0. Depois, a primeira carta da fileira de Ataque de quem atacou e a primeira da fileira de Defesa de quem defendeu vão para o cemitério. Contra a fileira de Defesa vazia, a do Ataque fica; e quem encerra o turno sem atacar (Ataque vazio) não tira a da Defesa do oponente.',
      'Se o ataque causaria dano e o alvo tem K na Guarda, 1 K absorve todo o dano e quebra.',
    ],
  },
  {
    title: 'Cartas especiais',
    items: [
      'J (Bônus de Ataque) e Q (Bônus de Defesa): cada um soma 1 ao multiplicador de ataque ou de defesa. Cabem 4 de cada. Com os 4 já postos, mais um pode entrar no lugar do último e reativar o Absoluto (veja Combos).',
      'K (Guarda): absorve o dano, como acima. Você pode jogar vários K de uma vez; o oponente ganha uma janela de reação.',
      'Cura passiva (pela Defesa): Com 2 K ou mais na Guarda, cada numérica da sua fileira de Defesa que vai para o cemitério cura você o valor dela × (1 + número de Q), até a vida inicial. As cartas que a Devastação destrói não curam.',
      'A (Armadilha ou Roubo): como Armadilha, destrói 1 J, Q ou K do campo do oponente, no seu turno ou na janela de reação. Como Roubo, só no seu turno: leva uma numérica de qualquer fileira do oponente para o fim da fileira que você escolher; ele perde de vida o valor dela com o bônus da fileira de onde ela sai (× (1 + J) do Ataque, × (1 + Q) da Defesa, sem a quadra; o K não anula, e o roubo nunca mata) e você cura o mesmo valor, até a vida inicial. Nada disso alcança quem está no escudo da Defesa Absoluta.',
      'Sacrifício: no seu turno, descarte um J da mão para destruir um J do oponente, ou um Q para destruir um Q. Não funciona contra o escudo da Defesa Absoluta.',
      'Coringa Selvagem: assume o papel de J, Q ou A, nunca o de K.',
      'Reflect (K + J + Q da mão): só na janela de reação, contra um ataque ou uma Devastação. Contra o ataque, quem atacou leva de volta o próprio ataque, com o multiplicador, menos a Defesa base dele, sem o multiplicador dos Q (o dano nunca fica abaixo de 0), e perde todos os Q. Se ele tiver K, 1 K segura o dano e quebra; o Ataque Absoluto quebra todos os K e o dano passa; você não leva nada. Se ele estiver no escudo da Defesa Absoluta, o Reflect só segura o golpe. Contra a Devastação, ela volta para quem a lançou.',
      'Devastação (K + A + J, ou K + A + Q, da mão, no seu turno): esvazia a fileira de Ataque do oponente (com o J) ou a de Defesa (com o Q). As numéricas dela vão para o cemitério, os bônus ficam. Só o Reflect responde. Não vale contra fileira vazia nem contra o escudo da Defesa Absoluta. O Selvagem faz o A, o J ou o Q, nunca o K.',
      'Roubo S+ (A + A da mão, no seu turno): leva um J dos Bônus de Ataque do oponente para o fim dos seus Bônus de Ataque, ou uma Q dos Bônus de Defesa dele para o fim dos seus Bônus de Defesa; os 2 Ases vão para o cemitério. Não conta no limite da iniciativa, não abre janela de reação e ninguém perde nem cura vida. Com 4 J nos seus Bônus de Ataque você não rouba J; com 4 Q nos de Defesa, não rouba Q; o K não pode ser roubado. A carta roubada passa a ser sua (a 4ª Q liga o seu escudo, o 4º J arma o seu Ataque Absoluto) e pode ser roubada de volta. O Selvagem faz o A, e um Selvagem roubado continua no mesmo papel. Não vale contra o escudo da Defesa Absoluta.',
    ],
  },
  {
    title: 'Efeitos',
    items: [
      'Cinco pares da mão, lançados no seu turno, antes de atacar. As duas cartas vão ao cemitério, ninguém pode reagir e o J e a Q do par não contam no limite da iniciativa. O Selvagem faz o A, o J ou a Q, nunca o K. Lançar de novo renova o prazo, sem somar, e efeitos diferentes convivem. O escudo da Defesa Absoluta barra o Veneno, a Morte e o Silêncio que chegam; o que já estava ativo continua.',
      'Veneno (A + J): o oponente perde 50 de vida no começo de cada uma das 3 rodadas de Ataque seguintes. O K não segura, a vida dele para em 1 e o dano não conta para a iniciativa.',
      'Morte (K + J): no começo de cada uma das 5 rodadas de Ataque seguintes, cada numérica das duas fileiras do oponente perde 1, também as que entraram depois. A que chega a 0 vai ao cemitério, sem curar, e volta ao valor da face. Quando o efeito acaba, as outras ficam com o valor que têm. Trinca, quadra ou quina nascida da queda não dá prêmio.',
      'Silêncio (K + Q): por 2 turnos dele, o oponente fica sem os combos de 2 cartas ou mais, também na reação, e sem os dois Absolutos. Ás, J, Q e K sozinhos, Sacrifício, Juízo Final, Purificação, Ressurreição, Compra extra e Slot da Sorte seguem livres. O Ataque Absoluto armado e a 4ª Q esperam o fim. Defender conta como turno, menos se ele já tinha escolhido Defender quando o Silêncio chegou.',
      'Congelamento (A + Q): por 3 rodadas de Ataque, com a atual, nenhuma carta sai da fileira sua que você escolher: nem a da frente depois do ataque, nem por Roubo ou Devastação. As especiais seguem expostas. Com a fileira cheia, a carta nova vai para a outra; com a outra também cheia, entra no lugar da última dela; com as duas congeladas e cheias, vai ao cemitério. O gelo não protege da Morte: a carta em 0 fica, sem valor, e sai quando ele acaba.',
      'Purificação (A + K): tira de você o Veneno, a Morte e o Silêncio de uma vez, também em silêncio. Só vale com algum deles ativo. A vida perdida e os valores que caíram não voltam.',
    ],
  },
  {
    title: 'Janela de reação',
    items: [
      'Abre para o oponente quando você declara ataque, joga K ou lança uma Devastação, mesmo que ele não tenha resposta.',
      'Quem responde pode usar A quantas vezes quiser e depois passa: contra o ataque, o A destrói um J, Q ou K de quem atacou; contra um K jogado, só um K da Guarda. Contra o ataque, também pode lançar um Reflect; contra a Devastação, o Reflect é a única resposta. Quem levou o Reflect pode responder com outro: os dois se anulam e o golpe não acontece.',
    ],
  },
  {
    title: 'Combos',
    items: [
      'Quadra: 4 ou mais numéricas do mesmo valor na mesma fileira, seguidas ou não, somam esse valor à fileira e dão 1 Ressurreição. Uma fileira pode ter duas quadras de valores diferentes, e cada uma conta.',
      'Ressurreição: cada quadra nova permite recolher 1 numérica do cemitério. Use no mesmo turno ou, quando a quadra se forma no Equipar, logo depois da revelação, antes do ataque. A oportunidade se perde ao dispensar, ficar sem carta elegível ou deixar o tempo acabar. O bônus vale enquanto a quadra existir.',
      'A numérica entra no fim de uma fileira com vaga. Com as duas fileiras cheias, ela entra no lugar da última, que vai ao cemitério. A última que faz parte da quadra fica, e a troca na Defesa aplica a cura passiva. A coleta bloqueia só a coleta de quem a fez, até o fim das 3 rodadas seguintes, incluindo Equipar e Ataque; a pilha dele fica cinza, com um cadeado.',
      'Mausoléu temporário: a terceira coleta numérica no cemitério também permite recolher 1 especial na mesma oportunidade. O Mausoléu é só de quem o ativou e dura até o fim da rodada de Ataque completa. Se nasceu no Equipar, dura até terminar a rodada de Ataque seguinte.',
      'Mausoléu permanente: funda 3 Ases da mão no seu turno. O Selvagem vale como Ás. Os três vão ao cemitério e podem ser recolhidos na coleta imediata de 1 especial, que vale mesmo durante a trava e não a inicia. A fusão mais recente controla o permanente até o fim da partida. O temporário pode continuar ativo ao mesmo tempo. Para quem não é dono, a pilha segue Cemitério, e o Mausoléu do outro aparece no campo dele. Cada ativação zera a contagem de quem ativou. A contagem de cada um cresce só enquanto ele não tem Mausoléu.',
      'Ressurreição S+: cada quadra do dono de um Mausoléu permite recolher até 1 numérica e até 1 especial na mesma jogada. J e Q entram nos Bônus sem gastar o limite da iniciativa. A quarta Q liga o escudo. K vai para a Guarda e abre reação. Ás usa Armadilha ou Roubo comum na hora, e o Selvagem pode ser J, Q ou A. Com 4 J ou 4 Q equipados, o J ou a Q a mais reativa o Absoluto ou serve de Sacrifício. Sem espaço para equipar ou sem alvo para usar o Ás, a especial volta ao cemitério e a coleta aplica a trava.',
      'Quina e Slot da Sorte: 5 ou mais numéricas do mesmo valor na mesma fileira formam uma quina, que também é quadra e mantém o bônus dela. Cada quina nova, ao fim da jogada que a formou, sorteia 1 carta do cemitério (na revelação do Equipar, antes da Ressurreição, primeiro quem tem a iniciativa). Com a quina que se desfaz antes do sorteio, nada sai; a sexta carta igual não abre outro Slot.',
      'Numérica sorteada: sai do cemitério e fica presa à quina; o valor dela soma na base da fileira, antes do multiplicador (Defesa ×2 do Defender incluído). Quando a quina se desfaz, a carta presa volta ao cemitério, sem curar. Com o Mausoléu de quem formou a quina (temporário ou permanente), as especiais do cemitério também entram no sorteio; sem carta elegível, a mesa avisa e a quina segue valendo como quadra.',
      'Especial sorteada: é usada na hora, como na Ressurreição S+, e nunca vai para a mão. J e Q entram nos Bônus sem gastar o limite da iniciativa; K vai para a Guarda e abre reação; o Ás, o Selvagem e o J ou a Q a mais, com os 4 já equipados, pedem a sua escolha (o tempo esgotado devolve a carta ao cemitério). Sem espaço nos Bônus ou sem alvo para o Ás, a carta volta ao cemitério. O Slot não é coleta: funciona na trava e não a inicia nem renova.',
      'Compra extra: 3 ou mais numéricas do mesmo valor na mesma fileira formam uma trinca, que não soma valor. Se você está sem a iniciativa, cada trinca nova vale 1 carta do monte, comprada assim que ela se forma. Vale a do seu turno, por Roubo ou Ressurreição, usada até o ataque, e a do Equipar, da rodada 4 em diante, usada logo depois da revelação. Sem usar na hora, ou se a trinca se desfizer antes, a compra se perde. A numérica entra na fileira que você escolher; com as duas cheias, no lugar da última, que vai ao cemitério (a da quadra fica). A especial é usada na hora, como a do Slot da Sorte. Se a carta comprada formar outra trinca, vale outra Compra extra.',
      'Defesa Absoluta (4 Q): o 4º Q liga o escudo. Até o fim do primeiro turno do oponente que termina com ataque, você é imune a dano, a Armadilha, a Roubo, a Roubo S+, a Sacrifício e a Devastação; só o Ataque Absoluto fura a imunidade a dano (quebra os seus K e causa o dano normal). Enquanto você tiver os 4 Q, a DEF segue × 5. A Fortaleza vale durante o escudo e depois dele. Após um ataque, a carta da frente da Defesa fica se a fileira tiver menos de 8 cartas. Com a fileira cheia, a frente vai para o cemitério. Quando o escudo acaba, os 4 Q ficam e podem ser alvo de Armadilha, Sacrifício e Roubo S+. Todo 4º Q que entra liga o escudo de novo. Com o escudo já acabado, uma Q a mais entra no lugar da última e também o liga.',
      'Ataque Absoluto (4 J): multiplicador 5× e quebra todos os K do alvo, também através do escudo. Vale para um ataque, e nenhum J sai. Ele arma de novo quando você volta a ter 4 J ou põe um J a mais no lugar do último.',
      'Roubo de vida (4 J depois do Ataque Absoluto): o ataque segue × 5, mas é comum: 1 K do alvo segura o golpe e quebra. Do dano que o oponente perder de vida, você cura 20%, mais 10% por K na sua Guarda, arredondado para cima, até a vida inicial. Sem dano, sem cura. Com menos de 4 J, ele acaba.',
      'O J ou a Q a mais, com 4 já equipados: entra no lugar do último, que vai ao cemitério, e reativa na hora o Ataque Absoluto já usado ou o escudo já acabado. Vale da mão (conta no limite da iniciativa), do cemitério, do Slot da Sorte e da Compra extra; nestas três também serve de Sacrifício, e nas duas últimas dá para descartar.',
      'Juízo Final (4 K na Guarda): vence na hora, depois da janela de reação.',
    ],
  },
  {
    title: 'Fim da partida',
    items: [
      'Vida em 0 perde na hora.',
      'Não há limite de rodadas: a partida só acaba pela vida, pelo Juízo Final ou por W.O.',
      'W.O.: perde quem fica mais de 1 minuto fora da sala ou estoura o tempo três vezes seguidas.',
    ],
  },
];
