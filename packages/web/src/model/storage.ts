// Persistência no navegador (spec §6.1 e §6.5). Núcleo puro: o `Storage` entra por parâmetro e toda
// operação fica num try/catch. O token é segredo e nunca sai daqui para o diagnóstico.
import type { PlayerId } from '@coringa/engine';
import { normalizeLook, type Look } from '@coringa/protocol';
import { readAccount } from './account.ts';
import { DEFAULT_MUSIC_VOLUME } from './music.ts';

export interface KeyValueStore {
  get(key: string): string | null;
  /** Pode lançar (cota estourada, bloqueio): o `safeStore` guarda a cópia em memória e relança. Quem grava por melhor esforço engole. */
  set(key: string, value: string): void;
  remove(key: string): void;
}

const PROBE_KEY = 'coringa:sonda';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

function probe(raw: Storage): boolean {
  try {
    raw.setItem(PROBE_KEY, '1');
    const ok = raw.getItem(PROBE_KEY) === '1';
    raw.removeItem(PROBE_KEY);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Embrulha o `Storage` do navegador. Sem `Storage` (aba privada, bloqueio) ou com um que lança, vira
 * memória com `available: false`: o jogo funciona, mas recarregar a página perde o assento.
 * Se um `Storage` que passou na sonda falhar depois (cota cheia), a leitura cai em memória e o `set` guarda o valor lá
 * (a sessão segue com o mais novo) e **relança** a exceção: quem grava sabe que não foi para o disco. `writeValue`
 * engole (persistir é por melhor esforço); a lista de partidas corta replays e grava de novo.
 */
export function safeStore(raw: Storage | undefined): { store: KeyValueStore; available: boolean } {
  const memory = memoryStore();
  if (raw === undefined || !probe(raw)) return { store: memory, available: false };
  const store: KeyValueStore = {
    get(key) {
      // O que caiu em memória por falha de escrita é o valor mais novo.
      const pending = memory.get(key);
      if (pending !== null) return pending;
      try {
        return raw.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        raw.setItem(key, value);
        memory.remove(key);
      } catch (error) {
        memory.set(key, value);
        throw error;
      }
    },
    remove(key) {
      memory.remove(key);
      try {
        raw.removeItem(key);
      } catch {
        // Sem como apagar do Storage; a cópia em memória já saiu.
      }
    },
  };
  return { store, available: true };
}

function readJson(store: KeyValueStore, key: string): unknown {
  try {
    const text = store.get(key);
    return text === null ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

function writeValue(store: KeyValueStore, key: string, value: string): void {
  try {
    store.set(key, value);
  } catch {
    // Persistir é por melhor esforço: o jogo segue sem.
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// --- Assento por sala ---

export interface SeatSession {
  token: string;
  playerId: PlayerId;
  nickname: string;
  lastSeq?: number;
  /** O chat do oponente está silenciado nesta sala (só na busca). */
  muted?: true;
  /** A conta de quem sentou (`null`: convidado). É dela o XP da partida, quem quer que esteja na conta depois. Falta nos assentos de antes. */
  owner?: string | null;
  /** Primeira partida de quem nunca jogou: a mesa mostra as dicas. Fica no assento para sobreviver à recarga (o apelido, nessa hora, já existe). */
  guided?: true;
}

const seatKey = (code: string): string => `coringa:sala:${code}`;

export function loadSeat(store: KeyValueStore, code: string): SeatSession | null {
  const value = readJson(store, seatKey(code));
  if (!isRecord(value)) return null;
  const { token, playerId, nickname, lastSeq, muted, owner, guided } = value;
  if (typeof token !== 'string' || token === '') return null;
  if (typeof playerId !== 'string' || typeof nickname !== 'string') return null;
  const seat: SeatSession = { token, playerId, nickname };
  if (typeof lastSeq === 'number' && Number.isInteger(lastSeq) && lastSeq >= 0) seat.lastSeq = lastSeq;
  if (muted === true) seat.muted = true;
  if (owner === null || typeof owner === 'string') seat.owner = owner;
  if (guided === true) seat.guided = true;
  return seat;
}

export function saveSeat(store: KeyValueStore, code: string, seat: SeatSession): void {
  writeValue(store, seatKey(code), JSON.stringify(seat));
}

/** Atualiza só o `lastSeq`, mantendo o token. Sem assento salvo, não cria nada. */
export function saveLastSeq(store: KeyValueStore, code: string, seq: number): void {
  const seat = loadSeat(store, code);
  if (seat === null) return;
  saveSeat(store, code, { ...seat, lastSeq: seq });
}

export function forgetSeat(store: KeyValueStore, code: string): void {
  try {
    store.remove(seatKey(code));
  } catch {
    // Nada a fazer.
  }
}

// --- Preferências e apelido ---

export interface Prefs {
  /** Campo legado preservado ao gravar as outras preferências. */
  autoPass: boolean;
  reduceMotion: boolean;
  /** Os sons da mesa (Fase C): ligados por padrão; a pessoa desliga no menu da partida ou na tela inicial. */
  sound: boolean;
  /** A música de fundo da partida (spec 2026-12-10-musica-de-fundo): ligada por padrão; sem "Som", nada toca, nem ela. */
  music: boolean;
  /** O volume da música, de 0 a 1 (a barra do menu); o padrão (`DEFAULT_MUSIC_VOLUME`) é bem baixo, só de fundo. */
  musicVolume: number;
  /**
   * A aparência das cartas (decks e raças, fatia 1): opcional, e ausente quando nunca foi escolhida. Quem lê usa
   * `prefs.look ?? DEFAULT_LOOK` (de `@coringa/protocol`).
   */
  look?: Look;
  /**
   * O fundo das telas fora da mesa (decisoes.md 2026-11-18 (5)): opcional, como o `look`, e ausente até a pessoa trocar. Quem lê usa
   * `menuThemeOf(prefs)`, que dá o verde, o padrão (decisoes.md 2026-12-01).
   */
  menuTheme?: MenuTheme;
}

/** Os dois fundos do menu: verde (a mesa de baralho, o padrão) e rosa (a capa da mesa). */
export type MenuTheme = 'pink' | 'green';

export const DEFAULT_PREFS: Prefs = { autoPass: true, reduceMotion: false, sound: true, music: true, musicVolume: DEFAULT_MUSIC_VOLUME };

export const menuThemeOf = (prefs: Prefs): MenuTheme => prefs.menuTheme ?? 'green';

const PREFS_KEY = 'coringa:prefs';
const NICKNAME_KEY = 'coringa:apelido';

/** As de quem entrou vêm da conta; as do convidado, e as de uma conta que ainda não guardou nada, deste navegador. */
export function loadPrefs(store: KeyValueStore): Prefs {
  const saved = readAccount(store)?.saved ?? {};
  const value = Object.keys(saved).length > 0 ? saved : readJson(store, PREFS_KEY);
  const prefs: Prefs = { ...DEFAULT_PREFS };
  if (!isRecord(value)) return prefs;
  if (typeof value.autoPass === 'boolean') prefs.autoPass = value.autoPass;
  if (typeof value.reduceMotion === 'boolean') prefs.reduceMotion = value.reduceMotion;
  if (typeof value.sound === 'boolean') prefs.sound = value.sound;
  if (typeof value.music === 'boolean') prefs.music = value.music;
  if (typeof value.musicVolume === 'number' && value.musicVolume >= 0 && value.musicVolume <= 1) prefs.musicVolume = value.musicVolume;
  if ('look' in value) prefs.look = normalizeLook(value.look);
  if (value.menuTheme === 'pink' || value.menuTheme === 'green') prefs.menuTheme = value.menuTheme;
  return prefs;
}

export function savePrefs(store: KeyValueStore, prefs: Prefs): void {
  writeValue(store, PREFS_KEY, JSON.stringify(prefs));
}

export function loadNickname(store: KeyValueStore): string {
  try {
    return readAccount(store)?.nickname ?? store.get(NICKNAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveNickname(store: KeyValueStore, nickname: string): void {
  writeValue(store, NICKNAME_KEY, nickname);
}

/** Tudo o que a pessoa escolhe e o jogo lembra. */
export interface Choices extends Partial<Prefs> {
  nickname?: string;
  /** O último nível do treino. */
  level?: string;
  tutorial?: TutorialState;
}

/** Guarda as escolhas do convidado neste navegador, sem apagar as outras. As de quem entrou vão para a conta: quem decide é o `useKeep`. */
export function saveChoices(store: KeyValueStore, { nickname, level, tutorial, ...prefs }: Choices): void {
  if (nickname !== undefined) saveNickname(store, nickname);
  if (level !== undefined) saveLevel(store, level);
  if (tutorial !== undefined) saveTutorialState(store, tutorial);
  if (Object.keys(prefs).length > 0) savePrefs(store, { ...loadPrefs(store), ...prefs });
}

/** As que já estão neste navegador, menos o apelido: a conta que ainda não guardou nada começa com elas. */
export function browserChoices(store: KeyValueStore): Choices {
  const choices: Choices = {};
  const level = store.get(LEVEL_KEY);
  const tutorial = store.get(TUTORIAL_KEY);
  if (level !== null) choices.level = level;
  if (tutorial === 'done' || tutorial === 'skipped') choices.tutorial = tutorial;
  // Só se a pessoa já mexeu em alguma: o padrão não é uma escolha.
  return store.get(PREFS_KEY) === null ? choices : { ...loadPrefs(store), ...choices };
}

// --- Id do navegador (a busca) ---

const BROWSER_KEY = 'coringa:navegador';
const BROWSER_ID = /^[0-9a-f]{32}$/;

/**
 * O id aleatório deste navegador, que a fila da busca usa para ele não jogar contra si (spec 2026-12-22-busca-casual §4.3). Não identifica
 * ninguém e só vai na mensagem `enter`: nunca a URL, log ou diagnóstico. Sorteado na primeira busca; um valor fora do formato é refeito.
 */
export function loadBrowserId(store: KeyValueStore, randomBytes: (n: number) => Uint8Array): string {
  try {
    const saved = store.get(BROWSER_KEY);
    if (saved !== null && BROWSER_ID.test(saved)) return saved;
  } catch {
    // Sem leitura: sorteia um para esta visita.
  }
  const id = Array.from(randomBytes(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  writeValue(store, BROWSER_KEY, id);
  return id;
}

// --- Nível do treino ---

const LEVEL_KEY = 'coringa:nivel';

/**
 * O último nível escolhido no treino, como foi guardado (ou `null`). Quem lê confere se ainda é um nível: a lista dos níveis mora
 * no módulo da sala local (com o bot), que o armazenamento, no JavaScript inicial, não importa.
 */
export function loadLevel(store: KeyValueStore): string | null {
  try {
    const saved = readAccount(store)?.saved.level;
    return typeof saved === 'string' ? saved : store.get(LEVEL_KEY);
  } catch {
    return null;
  }
}

export function saveLevel(store: KeyValueStore, level: string): void {
  writeValue(store, LEVEL_KEY, level);
}

// --- Tutorial ---

/** Como o tutorial acabou: a pessoa chegou à dica do fim (`done`) ou a pulou (`skipped`). Sem o valor, ele ainda não foi feito. */
export type TutorialState = 'done' | 'skipped';

const TUTORIAL_KEY = 'coringa:tutorial';

/** O que ficou guardado do tutorial, ou `null` (nunca feito, ou um valor que não é um estado). */
export function loadTutorialState(store: KeyValueStore): TutorialState | null {
  try {
    const value = readAccount(store)?.saved.tutorial ?? store.get(TUTORIAL_KEY);
    return value === 'done' || value === 'skipped' ? value : null;
  } catch {
    return null;
  }
}

/** Nunca fez nem pulou o tutorial e nunca salvou um apelido. */
export const neverPlayed = (store: KeyValueStore): boolean => loadTutorialState(store) === null && loadNickname(store) === '';

export function saveTutorialState(store: KeyValueStore, state: TutorialState): void {
  writeValue(store, TUTORIAL_KEY, state);
}

// --- Tela cheia ---

/** O que fazer com a tela cheia ao começar uma partida. */
export type FullscreenChoice = 'ask' | 'always' | 'never';

const FULLSCREEN_KEY = 'coringa:tela-cheia';

/** Mora no navegador, e nunca na conta: o PC e o celular podem querer coisas diferentes. */
export function loadFullscreen(store: KeyValueStore): FullscreenChoice {
  try {
    const value = store.get(FULLSCREEN_KEY);
    return value === 'always' || value === 'never' ? value : 'ask';
  } catch {
    return 'ask';
  }
}

export function saveFullscreen(store: KeyValueStore, choice: FullscreenChoice): void {
  writeValue(store, FULLSCREEN_KEY, choice);
}

// --- A abertura do jogo ---

const INTRO_KEY = 'coringa:abertura';

/**
 * `true` se a abertura não deve tocar neste navegador. É a marca dos testes de ponta a ponta (o `playwright.config.ts` grava
 * `pular`, para cada teste que abre no Início não esperar a abertura); o jogo nunca grava esta chave, e não há "já vi" guardado:
 * para quem joga, a abertura toca inteira em toda abertura (decisoes.md 2026-11-16 (5)). Vale também para a abertura com os decks, antes da
 * partida (spec 2026-12-22-busca-casual §2.4).
 */
export function introSkipped(store: KeyValueStore): boolean {
  try {
    return store.get(INTRO_KEY) === 'pular';
  } catch {
    return false;
  }
}

// --- Diagnóstico copiável (spec §6.5) ---

// O token do servidor é base64url de 32 bytes (43 caracteres). Mascara qualquer corrida desse tamanho ou maior.
const TOKEN_RUN = /[A-Za-z0-9_-]{43,}/g;
const MASK = '[token oculto]';

function mask(text: string): string {
  return text.replace(TOKEN_RUN, MASK);
}

export function diagnostic(info: {
  code: string | null;
  seq: number | null;
  epoch: number | null;
  version: string;
  message: string;
}): string {
  const show = (value: string | number | null): string => (value === null ? '—' : mask(String(value)));
  return [
    `Sala: ${show(info.code)}`,
    `seq: ${show(info.seq)}`,
    `Época: ${show(info.epoch)}`,
    `Versão: ${show(info.version)}`,
    `Mensagem: ${show(info.message)}`,
  ].join('\n');
}
