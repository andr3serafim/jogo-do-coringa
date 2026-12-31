/** Tempos da sala em milissegundos (spec §6.1). */
export const TIMERS = {
  equipMs: 40_000,
  orderMs: 10_000,
  /** A janela da Ressurreição (ponto 16), por jogador, e a da Compra extra (regras 24): 15 s (autor, 2026-11-03 (6)). */
  resurrectionMs: 15_000,
  /** A escolha da especial do Slot da Sorte (Ás com alvo ou Selvagem): 15 s; o tempo esgotado devolve a carta ao cemitério. */
  luckSlotMs: 15_000,
  turnMs: 30_000,
  reactionMs: 8_000,
  reactionMinMs: 2_000,
  reconnectMs: 60_000,
  /**
   * A partida 1 da sala por link: quem abriu o jogo pelo convite ainda lê a mesa (convite, §2). A reação, a revanche e a busca seguem como estão.
   */
  firstGame: { equipMs: 90_000, orderMs: 20_000, turnMs: 60_000 },
  afkStrikes: 3,
  graceMs: 500,
  presenceSweepMs: 20_000,
  silentDropMs: 45_000,
  helloTimeoutMs: 10_000,
  /** Quanto a sala da busca espera os dois conectarem antes de fechar com 4010. */
  arrivalMs: 20_000,
  /** Quanto a sala sem ninguém conectado dura. */
  idleExpiryMs: 1_800_000,
  /** O mesmo, na sala por link que ainda espera o amigo: quem mandou o convite fecha o jogo, e o link segue valendo (convite, §3.2). */
  inviteExpiryMs: 86_400_000,
  /** O teto da sala, contado da criação e, na largada da partida 1, de novo a partir dela: a partida não morre no meio. */
  hardExpiryMs: 86_400_000,
} as const;

/**
 * Versão do formato gravado no storage (spec §9.3). 2: o estado perdeu a `pressure` (a Pressão da mesa saiu no sub-projeto 5).
 * 3: o estado perdeu `noDamageStreak` e `hpLostThisRound`, e o placar os empates (o anti-travamento saiu na E1).
 * 4: o Reflect deixou de ficar armado (F2): `reflect` só existe na resposta a ele, e a reação `REFLECT_PLAYED` mudou de dono.
 * 5: a fase `RESURRECTION` e a troca da Ressurreição (ponto 16).
 * 6: a decisão da iniciativa (`lastInitiative`) ganhou a sequência (`streak`; bloco C dos pontos do playtest, ponto 11).
 * 7: a Defesa Absoluta em duas fases e o Reflect novo (regra 7).
 * 8: a carta do Ataque que fica contra a Defesa vazia (regra 8, decisoes.md 2026-11-30 (1)): salas abertas no deploy são encerradas.
 * 9: o corte da iniciativa ao receber (regra 9).
 * 10: o J e a Q postos no turno (`turnBuffs`, regra 10, decisoes.md 2026-12-01 (25)).
 * 11: o Roubo S+ (`superSteal`): salas abertas no deploy são encerradas.
 * 12: a Fortaleza passa a perder a frente com a fileira cheia. Salas abertas no deploy são encerradas.
 * 13: prazo e bloqueio da Ressurreição, posses temporária e permanente do Mausoléu e coleta especial imediata.
 * 14: a fusão direta abre janela posterior exclusiva de especial, com retorno ao turno pausado.
 */
export const STATE_SCHEMA = 14;

/** Limites por sala (spec §4, §8). */
export const ROOM_LIMITS = {
  sockets: 8,
  unauthSockets: 4,
  bucketCapacity: 20,
  bucketRefillPerSec: 10,
  chatBucketCapacity: 4,
  chatBucketRefillPerSec: 1,
  maxDrops: 100,
  maxMalformed: 20,
  recentSteps: 50,
  ackHistory: 64,
  createAttempts: 5,
} as const;
