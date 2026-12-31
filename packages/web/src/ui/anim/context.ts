// O que o palco (`Stage`) diz ao resto da mesa enquanto toca as batidas (spec §4): se há batida em curso, quando cada
// carta começa a se mexer, os efeitos da batida de agora e a fase da contagem dos números. Fora de um `Stage` (os
// testes de vista, a carta solta) vale o `IDLE_ANIM`: sem batida, sem atraso, sem efeito.
import type { Card, PlayerEffects, PlayerId, PlayerView } from '@coringa/engine';
import { createContext, useContext } from 'react';
import type { Ribbon } from '../../model/copy.ts';
import type { Blow } from '../../model/blow.ts';
import type { BlowLight, Shining } from '../../model/blow-motion.ts';
import { NO_EFFECTS, type BeatEffects } from '../../model/effects.ts';
import { stillEffects, type EffectsShown } from '../../model/effects-shown.ts';
import type { MausoleumPile, MausoleumPose, MausoleumTally } from '../../model/mausoleum-motion.ts';
import { IDLE_TOTALS, type TotalsClock } from '../../model/scoreboard.ts';

/**
 * A vida de um jogador na linha do tempo (decisoes.md 2026-11-01 (1)): cada um conta na batida que mexe na vida dele, o golpe
 * descendo e a cura subindo, em vez de tudo na primeira batida de dano.
 */
export interface LifeCount {
  /** Há batidas tocando (sem isso, ou com movimento reduzido, a vida é a da `view`). */
  playing: boolean;
  /** A soma das mudanças das batidas que já passaram nesta linha do tempo. */
  done: number;
  /** A mudança da batida de agora, se ela mexe na vida deste jogador; 0 sem ela. */
  step: number;
  /** Quanto dura a batida de agora: o tempo da contagem do `step`. */
  ms: number;
  /** A soma de todas as mudanças da linha do tempo (para achar a vida de antes a partir da de depois). */
  total: number;
}

/**
 * O golpe comum como a mesa o mostra (impacto no combate): o momento (`Blow`) e o que vale nesta batida. Existe com movimento reduzido
 * também (o "0" riscado e o número precisam dele).
 */
export interface BlowView extends Blow {
  /** Um por batida: as marcas do campo recomeçam a cada golpe, e não quando a decisão da luz chega. */
  id: number;
  /** As peças novas tocam: só ao vivo (nem `catchUp` nem `resync`), sem movimento reduzido e sem pulo. */
  layers: boolean;
  /** A luz concedida a este golpe, ou `null` (recusada, que não cabe, ou sem luz). */
  light: BlowLight | null;
  /** O contato da carta que cruza a mesa, em ms do começo da batida: as peças do golpe contam dele. 0 sem ela (o Roubo, o golpe que um K já segurou). */
  contactMs: number;
  /** O campo que treme: o de quem apanhou no seu acerto; o seu, no dano em você só sem a vinheta; nenhum na defesa. */
  shake: PlayerId | null;
}

/** Nenhuma queda da Morte por mostrar. */
export const NO_DEATH = { ahead: 0, now: false } as const;

export const IDLE_LIFE: LifeCount = { playing: false, done: 0, step: 0, ms: 0, total: 0 };

export interface Anim {
  /** Há batida em curso: os controles ficam desligados (spec §4.1). */
  busy: boolean;
  /** Movimento reduzido: sem deslocamento, sem tremida e sem inversão. */
  reduced: boolean;
  /** Pose da lápide enquanto a ativação ainda está em curso. */
  mausoleum: MausoleumPose | null;
  /** A mesa de antes da ativação, enquanto a pedra ainda carrega: a pilha e as figuras seguem nela até a revelação. */
  mausoleumBefore: PlayerView | null;
  /** Se a pilha de quem vê muda nesta cena (`MausoleumPile`). */
  mausoleumPile: MausoleumPile;
  /** A contagem rumo ao Mausoléu de `player` na batida de agora (`mausoleumTally`); `after` é a da `view`, que vale parado. */
  mausoleumTally(player: PlayerId, after: number): MausoleumTally;
  /** Atraso (em segundos) da transição de layout do elemento com este `layoutId`: o início da batida que o move. */
  delayOf(id: string): number;
  /**
   * A duração (em segundos) do voo próprio do elemento com este `layoutId`, no lugar da mola: a carta roubada do Roubo S+ (spec
   * 2026-12-03-roubo-s-mais §8.1). `null` sem voo próprio, com movimento reduzido e no pulo.
   */
  flightOf(id: string): number | null;
  /**
   * A carta com este id entra na mesa na batida do `CardsDealt` (spec §4.2): fica apagada e esmaece depois de `n` segundos.
   * `null` se nenhuma batida a traz.
   */
  enterDelay(id: string): number | null;
  /** A carta recua no começo da batida que a tira da sua mão (sub-projeto 6 §8): em segundos, ou `null` (e com movimento reduzido). */
  recoilAt(id: string): number | null;
  /**
   * Quando a carta pousa (em segundos) e se ela cai no destino por não ter de onde voar (sub-projeto 6 §8), ou `null`. Vale além do fim
   * natural das batidas, porque a mola assenta depois delas; o pulo o apaga.
   */
  landAt(id: string): { at: number; drop: boolean; dust: number; snap?: boolean } | null;
  /**
   * Quando a sua especial em curva (2026-12-12) termina de assentar na vaga, em segundos, ou `null`. Ela não tem `landAt` (quem voa e
   * assenta é a cópia do `Leaving`), mas o total e o nível das zonas só a contam daí (`useLandingHold`). O pulo o apaga.
   */
  arriveAt(id: string): number | null;
  /**
   * O cemitério que vira monte (2026-12-14): enquanto os versos não descolaram da lápide, ela mostra o cemitério como estava no instante do
   * reembaralhar (o topo e a conta), e não o da `view` (já vazio). `null` fora disso; o pulo o apaga.
   */
  graveHold: { top: Card | null; count: number } | null;
  /**
   * Quantas cartas de verso (a mão do oponente) entram na batida, depois de quantos segundos e o intervalo do leque; `null` sem batida.
   * `segment` é o segmento depois de um Slot que as trouxe, já aberto (a mão as remonta, para o esmaecer contar da abertura).
   */
  backs(player: PlayerId): { count: number; delay: number; stagger: number; segment?: number } | null;
  /**
   * O voo do monte da carta que a compra traz (sub-projeto 6 §8, fatia 5): quando ela sai, em segundos, ou `null`. Vale além do fim
   * natural das batidas (o voo passa dele); o pulo o apaga, e não há voo no `catchUp` nem com movimento reduzido.
   */
  dealAt(id: string): number | null;
  /** O mesmo voo para os versos da mão de `player`. */
  backsAt(player: PlayerId): { count: number; delay: number; stagger: number; segment?: number } | null;
  /**
   * O prêmio numérico do Slot `cardId` ainda não foi entregue (`prizeHeld` de `effects.ts`): a `view` já o tem preso à quina, mas o total e o
   * selo só o contam no pouso do número, na entrega do Slot.
   */
  prizeHeld(cardId: string): boolean;
  /** Quantas Compras extras de `player` ainda esperam os fios de luz da trinca chegarem ao monte (`extraDrawsHeld` de `effects.ts`). */
  extraDrawsHeld(player: PlayerId): number;
  /** O último encerramento na hora de transições (pulo, `state` novo): quais cartas remontaram. A mesa devolve o foco. */
  remounted: { serial: number; ids: ReadonlySet<string> };
  /** `key` do elemento com este `layoutId`: muda quando as transições dele são encerradas na hora (pulo, `state` novo). */
  markOf(id: string): number;
  /**
   * O elemento chega ao lugar sem animar: a transição dele acabou de ser encerrada na hora, ou o `state` é um salto (`resync`:
   * a reconexão fora do anel, e no replay o voltar, o "Início" e a rodada), que troca a mesa de uma vez sem deslize. O `catchUp`
   * e o `state` ao vivo seguem animando.
   */
  instant(id: string): boolean;
  /**
   * O `layoutDependency` dos elementos com `layoutId`: o Motion só mede a mesa quando ele muda (a cada `state` e quando as
   * batidas acabam), e não a cada desenho. Medir de novo não encerra uma transição em andamento; isso é `markOf`/`instant`.
   */
  layoutKey: string;
  /** Efeitos da batida de agora. */
  fx: BeatEffects;
  /** O golpe comum da batida de agora, como a mesa o mostra (impacto no combate), ou `null`. */
  blow: BlowView | null;
  /** A luz do golpe acesa agora (a piscada do campo dele a lê), até o fim dela; `null` com movimento reduzido. */
  shining: Shining | null;
  /**
   * A fita no ar (sub-projeto 6 §4), ou `null`: o placar a desenha, logo abaixo dele. Quem decide quando ela sobe e desce é o
   * `useBeatPlayer`, pela mesma trava de flash da cena (spec §10.4); entre uma faixa e a seguinte só o texto troca.
   */
  ribbon: Ribbon | null;
  /** Duração, em ms, da batida de agora (os efeitos acendem e apagam dentro dela). */
  beatMs: number;
  /** Os totais das fileiras (`model/scoreboard.ts`): se esperam, contam ou já são os da `view`, e a conta do golpe que mostram. */
  totals: TotalsClock;
  /** A mesa que a placa do meio mostra enquanto o golpe toca (a rodada, a fase e o dano dela), ou `null` para a `view`. */
  plate: PlayerView | null;
  /** A vida de `player` na linha do tempo. */
  life(player: PlayerId): LifeCount;
  /**
   * A insígnia da Defesa Absoluta no retrato de `player` (sub-projeto 6 §7.2). `active` é a Defesa da `view`: parado, vale ela; com
   * as batidas tocando, a insígnia espera a cena dela e some na batida do fim dela.
   */
  insignia(player: PlayerId, active: boolean): boolean;
  /** O Roubo de vida de `player` (regras 27): como a insígnia, a marca liga na faixa dele, depois da cena do Ataque Absoluto (`lifeStealShown`). */
  lifeSteal(player: PlayerId, active: boolean): boolean;
  /** Os efeitos ativos de `player` na batida de agora (`effectsShown`); `after` são os da `view`, que valem com a mesa parada. */
  effects(player: PlayerId, after: PlayerEffects | undefined): EffectsShown;
  /** A Morte na carta `id`: quanto o número ainda está acima do da `view`, e se ele cai agora (`deathShown`). */
  death(id: string): { ahead: number; now: boolean };
  /**
   * O retrato de `player` racha (sub-projeto 6 §7.3; decisoes.md 2026-11-07 (3), B2). `lost` diz se a `view` acabou com a Exódia do outro
   * ou pela vida: parado, vale ele; com as batidas tocando, a partir do instante da batida fatal (`crackAt` na Exódia, o impacto no golpe
   * final, a faixa do fim no Ataque Absoluto e no Reflect que matam; `defeatShown`), e no pulo, na hora.
   */
  defeated(player: PlayerId, lost: boolean): boolean;
  /** A vida de `player` escorre até zero: como `defeated`, mas a partir de `drainAt`, um pouco antes da rachadura. */
  drained(player: PlayerId, lost: boolean): boolean;
  /**
   * A fileira `key` aparece desolada (sub-projeto 6 §7.4). `stored` é a da sessão: parado, vale ela; com a queda da fileira tocando,
   * só quando a poeira assenta (`settleAt`), e no pulo, na hora.
   */
  desolated(key: string, stored: boolean): boolean;
  /** O cadeado da carta `cardId` aparece (regra 8). `stored` é o da sessão: parado, vale ele; com a batida dele tocando, a partir dela. */
  kept(cardId: string, stored: boolean): boolean;
  /**
   * A marca de Defender de `player` que a mesa mostra (Defender ×2): `stored` é a da sessão. Com a linha do tempo tocando ao vivo, a da
   * batida (`defendingShown`), e `live` diz que o pino anima e o total espera ele assentar; parado, no pulo, no `catchUp`, sem o quadro de
   * antes ou com movimento reduzido, vale `stored`, sem animar.
   */
  defending(player: PlayerId, stored: boolean): { on: boolean; live: boolean };
}

export const IDLE_ANIM: Anim = {
  busy: false,
  reduced: false,
  mausoleum: null,
  mausoleumBefore: null,
  mausoleumPile: null,
  mausoleumTally: (_player, after) => ({ count: after, vanishAtMs: null }),
  delayOf: () => 0,
  flightOf: () => null,
  enterDelay: () => null,
  recoilAt: () => null,
  landAt: () => null,
  arriveAt: () => null,
  graveHold: null,
  backs: () => null,
  dealAt: () => null,
  backsAt: () => null,
  prizeHeld: () => false,
  extraDrawsHeld: () => 0,
  remounted: { serial: 0, ids: new Set() },
  markOf: () => 0,
  instant: () => false,
  layoutKey: '',
  fx: NO_EFFECTS,
  blow: null,
  shining: null,
  ribbon: null,
  beatMs: 0,
  totals: IDLE_TOTALS,
  plate: null,
  life: () => IDLE_LIFE,
  insignia: (_player, active) => active,
  lifeSteal: (_player, active) => active,
  effects: (_player, after) => stillEffects(after),
  death: () => NO_DEATH,
  defeated: (_player, lost) => lost,
  drained: (_player, lost) => lost,
  desolated: (_key, stored) => stored,
  kept: (_cardId, stored) => stored,
  defending: (_player, stored) => ({ on: stored, live: false }),
};

export const AnimContext = createContext<Anim>(IDLE_ANIM);

export const useAnim = (): Anim => useContext(AnimContext);

/** Verdadeiro enquanto há batida: a mesa desliga os controles e eles voltam no fim ou no pulo. */
export const useBoardBusy = (): boolean => useAnim().busy;
