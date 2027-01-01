// O mapa batida → pista dos sons (Fase C, fatia 1): qual som soa em cada batida da linha do tempo, ou nenhum. Puro: sem
// React, DOM nem Audio. Quem toca é a interface (o `Stage`, que chama `cueOf` na hora de tocar a batida); o que cada pista
// é (síntese, volume, quando fica mudo) é problema do player de áudio, não deste módulo.
import type { EffectName, PlayerId } from '@coringa/engine';
import { isReturnedExtra } from '@coringa/protocol';
import { impactForce } from './impact.ts';
import type { Beat } from './timeline.ts';

/** Uma pista de som: o nome é o do gesto do jogo, não o do arquivo ou do sintetizador. */
export type Cue =
  | 'carta'
  /** A sua especial que vai à mesa em curva (2026-12-12): o sopro e o assentar no toque da vaga. O palco a escolhe (`run.arrivals`). */
  | 'carta-curva'
  | 'pouso'
  | 'momento'
  /** A fusão dos 2 Ases no Roubo S+ (spec 2026-12-03-roubo-s-mais §6.3): quem a toca é a camada da Lâmina, não uma batida. */
  | 'fusao'
  | 'compra'
  | 'quebra'
  | 'golpe-leve'
  | 'golpe-medio'
  | 'golpe-forte'
  | 'vez'
  | 'chat'
  | 'vitoria'
  | 'derrota'
  | 'urgencia'
  | 'espada'
  | 'fita'
  | 'quadra'
  | 'ataque-absoluto'
  | 'defesa-absoluta'
  | 'exodia'
  | 'devastacao'
  | 'devastacao-cancelada'
  | 'reflect-armado'
  | 'reflect-cometa'
  | 'reflect-segurado'
  | 'reflect-cancelado'
  | 'ressurreicao'
  /** A cura que vira vida (decisoes.md 2026-11-23 (10)): o brilho da carta, a subida da gota e o arpejo na chegada à barra. */
  | 'cura'
  /** Os efeitos (spec 2026-12-31-efeitos-rpg): o lançamento de cada um; o Veneno e a Morte também soam quando agem. */
  | 'veneno'
  | 'veneno-gota'
  | 'morte'
  | 'silencio'
  | 'gelo'
  | 'gelo-quebra'
  | 'pureza'
  | 'golpe-final'
  /** A da abertura do jogo (`model/intro.ts`): não vem de batida nenhuma, quem a toca é a tela da abertura. */
  | 'abertura-titulo'
  /** Os dois panos que fecham a tela na abertura com os decks, antes da partida (`model/opening.ts`): quem toca é a cena dela. */
  | 'peleja-pano'
  /** Os dois Coringas que batem no meio, na mesma cena. */
  | 'peleja-choque'
  /** O baralho reembaralhado (spec dos sons premium §5.4). */
  | 'embaralhar'
  /** As cartas que vão ao cemitério por penalidade ou remoção (spec dos sons premium §5.4). */
  | 'descarte'
  /** O Mausoléu que se ativa (spec dos sons premium §5.4). */
  | 'mausoleu'
  /** O foco do ponteiro ou do Tab numa carta da mão ou num botão de jogada: não vem de batida, quem toca é `ui/ui-sounds.ts`. */
  | 'ui-foco'
  /** O clique num botão: idem. */
  | 'ui-clique'
  // O Slot da Sorte (spec 2026-12-16): não vêm de batida, quem os toca é a cena da roleta (`LuckSlot`), nos instantes do giro.
  /** A alavanca pesada que solta o rolo, no giro. */
  | 'slot-alavanca'
  /** O giro inteiro, numa receita só: um tique por carta que cruza o centro, a tensão, o coração e o silêncio da pausa. */
  | 'slot-giro'
  /** O baque seco da trava. */
  | 'slot-trava'
  /** A fanfarra da numérica, na trava. */
  | 'slot-fanfarra'
  /** A da especial: mais longa e mais cheia. */
  | 'slot-fanfarra-especial'
  /** O oponente encontrado na busca (spec 2026-12-22-busca-casual §2.3): não vem de batida, quem a toca é a tela do par. */
  | 'oponente'
  // As telas fora da partida: não vêm de batida, quem as toca é `ui/ui-sounds.ts` (e a tela, onde o som espera uma resposta).
  /** A entrada do menu escolhida: a carta vira e a tela abre. */
  | 'menu-entra'
  /** A volta ao Início. */
  | 'menu-volta'
  /** Uma escolha entre opções (o deck, o Coringa, a vida inicial). */
  | 'menu-escolhe'
  /** Uma chave que liga, e a que desliga. */
  | 'menu-liga'
  | 'menu-desliga'
  /** Os guizos que caem na bolsa: a Carta do dia virada e o presente do correio. */
  | 'guizos'
  /** A chamada de quem entra na fila; o `oponente` responde. */
  | 'busca'
  // O sorteio da iniciativa: quem os toca é a cena dele (`model/initiative-draw.ts`). A espada que sai do placar e vem à frente; o sopro do giro;
  // a tacha que a ponta cruza, correndo e na freada; e a parada, com a chamada de quem ganhou ou a do oponente.
  | 'sorteio-sobe'
  | 'sorteio-giro'
  | 'sorteio-tique'
  | 'sorteio-tique-lento'
  | 'sorteio-seu'
  | 'sorteio-dele';

/** A pista do golpe de `damage` pontos, pelo peso dele (`impactForce`, o mesmo do tremor); dano zero (a defesa segurou tudo) é mudo. */
/** O som de cada efeito, no lançamento. O do oponente soa no impacto do momento. */
export const castCue = (effect: EffectName): Cue =>
  (({ POISON: 'veneno', DEATH: 'morte', SILENCE: 'silencio', FREEZE: 'gelo', PURIFY: 'pureza' }) as const)[effect];

function strikeCue(damage: number): Cue | null {
  const force = impactForce(damage);
  return force === null ? null : `golpe-${force}`;
}

/**
 * A pista da batida, ou `null` se ela é muda. Só alguns eventos soam; o resto (distribuir cartas, a limpeza da fileira de
 * ataque...) passa em silêncio. A decisão da iniciativa soa (sub-projeto 6 §10): a espada que voa e crava quando muda de mão, o
 * estalo da fita quando fica; a quadra formada, um acorde curto. `me` é o jogador deste lado da tela: a vez e a janela
 * de reação só soam para quem tem de jogar, e o fim da partida soa como vitória ou derrota conforme o lado.
 *
 * A pista `urgencia` não vem de nenhuma batida (é o relógio, quando falta pouco): quem a toca é o player.
 */
export function cueOf(beat: Beat, me: PlayerId): Cue | null {
  const { event } = beat;
  // O golpe que a cena do Ataque Absoluto absorveu soa dentro dela, no impacto do feixe.
  if (beat.absorbed) return null;
  // O golpe final (bloco B dos pontos do playtest, ponto 15): a pista da cena, que segue o corte, o impacto e o carimbo, no lugar do golpe comum.
  if (beat.scene === 'FINAL_BLOW') return 'golpe-final';
  // O momento da especial do oponente (bloco A dos pontos do playtest, ponto 1): a virada da carta no começo. O impacto (o pouso ou a
  // quebra) soa na camada do momento, no instante em que a carta grande chega.
  // O Roubo S+, dos dois lados: o sopro quando os Ases saem da mão; a fusão e o pouso soam na camada da Lâmina (`superStealCues`).
  if (beat.kind === 'moment' && event.type === 'BuffStolen') return 'carta';
  // A especial que a roleta do Slot já levou até a zona: sem momento, ela só assenta.
  if (beat.reeled) return 'pouso';
  if (beat.kind === 'moment' && event.type === 'ExtraDrawn') return 'compra';
  if (beat.kind === 'moment') return 'momento';
  // A cura ao vivo (a batida `heal`), dos dois lados e também com a vida cheia; a da reconexão (o "+N" de antes) é muda.
  if (beat.kind === 'heal') return event.type === 'PoisonTicked' ? 'veneno-gota' : 'cura';
  switch (event.type) {
    // Sub-projeto 6 §8 (fatia 5): a sua carta voa da mão (o sopro e a batida no pouso); a do Bot e as do Equipar caem no destino e assentam.
    case 'BuffPlayed':
    case 'GuardPlayed':
      return event.player === me ? 'carta' : 'pouso';
    case 'ExtraDrawn':
      return 'compra';
    case 'ExtraPlaced':
    case 'CardsPlaced':
      return 'pouso';
    // A especial da Compra extra que não coube assenta no cemitério, como a numérica.
    case 'LuckSpecialUsed':
      return isReturnedExtra(event) ? 'pouso' : null;
    case 'CardsDealt':
      return event.player === me ? 'compra' : null;
    case 'GuardBroken':
    case 'DefenseBuffsBroken':
    case 'TrapUsed':
    case 'Sacrificed':
    case 'DevastationCast':
      return 'quebra';
    case 'CardsRemovedFromRow':
      // Só a defesa que cai é uma quebra; a fileira de ataque é gasta no golpe, que já tem o som dele.
      return event.row === 'DEF' ? 'quebra' : null;
    case 'DamageDealt':
      return strikeCue(event.damage);
    case 'StealDamage':
      return strikeCue(event.damage);
    // As cenas refeitas no sub-projeto 6 (fatias 2 a 4b) têm a pista delas, que segue o pico de cada uma (§10).
    case 'ReflectPlayed':
      return 'reflect-armado';
    case 'ReflectTriggered':
      // Sem dano de volta, o cometa se desfaz no espelho: a pista não tem a volta nem o baque no retrato.
      return event.damage > 0 ? 'reflect-cometa' : 'reflect-segurado';
    case 'ReflectCanceled':
      return 'reflect-cancelado';
    case 'Resurrected':
      return 'ressurreicao';
    case 'AbsoluteAttack':
      return 'ataque-absoluto';
    case 'AbsoluteDefenseStarted':
      return 'defesa-absoluta';
    case 'Exodia':
      return 'exodia';
    case 'RowDevastated':
      return 'devastacao';
    case 'DevastationCanceled':
      return 'devastacao-cancelada';
    case 'TurnStarted':
      return event.player === me ? 'vez' : null;
    case 'ReactionWindowOpened':
      return event.responder === me ? 'vez' : null;
    case 'GameOver':
      return event.result.winner === me ? 'vitoria' : 'derrota';
    case 'InitiativeDecided':
      return event.changed ? 'espada' : 'fita';
    case 'QuadFormed':
      return 'quadra';
    // Os sons premium (spec 2026-12-09 §5.4): eventos que já tinham batida e passavam mudos.
    case 'DeckReshuffled':
      return 'embaralhar';
    case 'HandLimitPenalty':
      // A compra reduzida não move carta: segue muda.
      return event.cards.length > 0 ? 'descarte' : null;
    case 'InitiativeCapPenalty':
    case 'BuffRemoved':
      return 'descarte';
    case 'MausoleumActivated':
      return 'mausoleu';
    case 'EffectCast':
      return castCue(event.effect);
    case 'DeathTicked':
      return 'morte';
    case 'EffectEnded':
      return event.effect === 'FREEZE' ? 'gelo-quebra' : null;
    default:
      return null;
  }
}
