/** Constantes do protocolo compartilhadas entre servidor e clientes (spec §4). */

export const PROTOCOL_VERSION = 10;

/**
 * As vidas iniciais que a sala pode escolher na criação (sub-projeto 5, R3): o padrão é a do motor (`DEFAULT_CONFIG.hp`, 500). O
 * servidor recusa outra; o treino oferece as mesmas.
 */
export const HP_CHOICES: readonly number[] = [300, 500, 800];

/** Limites de tamanho de frames, corpos e campos (spec §4.1, §4.3, §3). */
export const LIMITS = {
  frameBytes: 4096,
  httpBodyBytes: 1024,
  idLength: 64,
  cardIdLength: 32,
  destinations: 16,
  kCards: 8,
  /** O descarte do limite de especiais (CHOOSE, E3): o excesso da mão; 8 cobre qualquer mão. */
  discardCards: 8,
  /** As especiais do Equipar do começo (regras 19): a mão inteira; 8 cobre qualquer mão. */
  equipSpecials: 8,
  nicknameLength: 20,
  /** Cabe inteira no balão do celular (spec 2026-12-24-chat-fala). */
  chatLength: 120,
  /** Os Slots da Sorte de um passo: o `slot` do `spin` vai de 0 a 7. */
  slotsPerStep: 8,
  tokenLength: 43,
  /** O login da conta (JWT do Supabase): cabe no frame da busca com o resto do `enter`. Quem passa disso joga como convidado. */
  loginBytes: 3072,
} as const;

/** Códigos de fechamento do WebSocket (spec §4.2). */
export const CLOSE = {
  LEAVE: 1000,
  BINARY: 1003,
  ABUSE: 1008,
  TOO_BIG: 1009,
  ROOM_GONE: 4000,
  PROTOCOL: 4001,
  AUTH: 4003,
  HELLO: 4008,
  OTHER_TAB: 4009,
  /** A sala da busca não largou: o oponente não chegou a tempo. Quem estava nela volta à busca. */
  NO_SHOW: 4010,
  LIMITED: 4029,
} as const;

/** Fechamentos depois dos quais o cliente não reconecta. */
export const FINAL_CLOSE_CODES: readonly number[] = [1000, 4000, 4001, 4003, 4009, 4010];

/** Fechamentos depois dos quais o cliente espera `SLOW_RETRY_MS` antes de reconectar. */
export const SLOW_RETRY_CODES: readonly number[] = [1008, 4029];

/** Intervalo do texto literal `ping` enviado pelo cliente. */
export const PING_INTERVAL_MS = 15_000;

/** Prazo do `pong` depois de um `ping` de `wake()`: sem ele, o socket é dado como morto (spec web §6.2). */
export const PONG_TIMEOUT_MS = 2_000;

/** Prazo do `ack` de um `act`/`concede`: sem ele, o socket é dado como morto (spec web §6.2). */
export const ACK_TIMEOUT_MS = 5_000;

/** Espera entre tentativas de reconexão; a última se repete. */
export const RECONNECT_DELAYS_MS = [500, 1000, 2000, 4000, 5000] as const;

/** Fração de variação aleatória aplicada a cada espera de reconexão. */
export const RECONNECT_JITTER = 0.2;

export const SLOW_RETRY_MS = 30_000;
