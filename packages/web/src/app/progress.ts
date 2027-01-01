// O nível e o XP de quem está na conta: a última resposta do banco, dividida pelas telas (o Início, a Jornada, a mesa). Nada espera por ela, e
// nenhum pedido daqui rejeita. Trocar ou sair da conta esvazia a memória. Não passa pela fila do histórico: o XP não espera a gravação do replay.
import type { NicknameResponse } from '@coringa/protocol';
import type { TrainingLevel } from '../model/local-room.ts';
import { settleNickname, type Claim } from '../model/nickname-claim.ts';
import { parseProgress, parseTrainingXp, type Progress, type Worn, type XpGame } from '../model/progress.ts';
import type { Wallet } from '../model/wallet.ts';
import { BLOCKED_CODE, bankCode, type AccountController } from './account.ts';
import { limited } from './limited.ts';
import { mailOf } from './mail.ts';

export interface ProgressSnapshot {
  /** `failed`: a última pergunta não deu certo; o `progress` é o que já se sabia. */
  status: 'loading' | 'ready' | 'failed';
  progress: Progress | null;
}

/**
 * As esperas antes de cada pergunta pelo XP de uma partida que acabou. O servidor do jogo entrega o recibo ao banco no fim dela, quase sempre em
 * menos de um segundo, e o painel do fim só abre depois da cena.
 */
export const GAME_WAITS_MS: readonly number[] = [300, 1_200, 2_500, 5_000];

/** Quanto a pessoa espera, no máximo, pela reserva do apelido antes de jogar. */
export const CLAIM_LIMIT_MS = 2_000;

/** As tentativas de registrar a vitória no treino: na hora, e depois destas esperas. */
export const TRAINING_WAITS_MS: readonly number[] = [0, 2_000, 5_000];

/** O que o banco respondeu à vitória no treino. */
export type TrainingAnswer =
  | { kind: 'line'; line: XpGame; progress: Progress }
  /** O limite do dia já estava gasto: ela não vale nada, e não há linha dela. */
  | { kind: 'capped'; progress: Progress }
  /** O XP entrou, mas o nível de agora não veio. */
  | { kind: 'late' }
  /** Não entrou. */
  | { kind: 'failed' }
  /** O XP está desligado, ou não dá para saber. */
  | { kind: 'off' };

const EMPTY: ProgressSnapshot = { status: 'loading', progress: null };

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class ProgressStore {
  readonly #controller: AccountController;
  readonly #listeners = new Set<() => void>();
  /** As saídas que a pessoa já viu nesta página: uma resposta que saiu antes do "Entendi" não as traz de volta. */
  readonly #seen = new Set<string>();
  /** Os treinos já pedidos nesta página. Trocar de conta não os esquece: a mesma vitória nunca é pedida de novo, nem por outra pessoa. */
  readonly #trainings = new Map<string, Promise<TrainingAnswer>>();
  #snapshot = EMPTY;
  #owner: string | null = null;
  /** O apelido reservado nesta página, mais novo que o do `progress`. */
  #claimed: string | null = null;
  /** O saldo, a Carta e a loja da carteira mais nova, e o último pedido que já tinha saído quando ela chegou. */
  #wallet: { asked: number; now: Pick<Progress, 'coins' | 'card' | 'shop'> } | null = null;
  /** O mesmo, para o que a coleção acabou de trocar. */
  #worn: { asked: number; now: Worn } | null = null;
  /** O número do pedido mais novo que já respondeu, e o do último que saiu. */
  #answered = 0;
  #asked = 0;

  constructor(controller: AccountController) {
    this.#controller = controller;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** Alguma tela já perguntou pelo nível nesta página. */
  get asked(): boolean {
    return this.#asked > 0;
  }

  readonly getSnapshot = (): ProgressSnapshot => {
    this.#sync();
    return this.#snapshot;
  };

  /** Pergunta de novo. `null` sem conta, sem resposta ou se a conta trocou no caminho. */
  async refresh(): Promise<Progress | null> {
    const owner = this.#sync();
    if (owner === null) return null;
    const turn = ++this.#asked;
    let progress: Progress | null = null;
    let blocked = false;
    try {
      progress = parseProgress(await limited(this.#controller.run((port) => port.progress())));
    } catch (error) {
      // Sem resposta: fica o que já se sabia.
      blocked = bankCode(error) === BLOCKED_CODE;
    }
    if (this.#sync() !== owner || turn < this.#answered) return null;
    this.#answered = turn;
    if (blocked || progress !== null) mailOf(this.#controller).noteBlock(blocked);
    if (progress !== null) progress = { ...progress, losses: progress.losses.filter(({ appliedAt }) => !this.#seen.has(appliedAt)) };
    // A pergunta que saiu antes da carteira traz o nível, mas o saldo e a Carta dela já são velhos.
    if (progress !== null && this.#wallet !== null && turn <= this.#wallet.asked) progress = { ...progress, ...this.#wallet.now };
    if (progress !== null && this.#worn !== null && turn <= this.#worn.asked) progress = { ...progress, worn: this.#worn.now };
    this.#publish(progress === null ? { status: 'failed', progress: this.#snapshot.progress } : { status: 'ready', progress });
    return progress;
  }

  /** Pergunta até o XP daquela partida aparecer. `null` se as esperas acabarem, com o XP desligado, ou quando `live` disser que ninguém mais quer saber. */
  async waitForGame(code: string, gameNo: number, live: () => boolean): Promise<XpGame | null> {
    const room = code.toUpperCase();
    for (const ms of GAME_WAITS_MS) {
      await wait(ms);
      if (!live()) return null;
      const progress = await this.refresh();
      if (progress?.on === false) return null;
      const game = progress?.games.find((line) => line.code?.toUpperCase() === room && line.gameNo === gameNo);
      if (game !== undefined) return game;
    }
    return null;
  }

  /**
   * A vitória no treino `id`: o único XP que o navegador declara. Ninguém mais sabe dela, e por isso se tenta algumas vezes, sempre com o mesmo
   * `id`: a tentativa que estourou o tempo pode já ter pago.
   */
  recordTraining(id: string, level: TrainingLevel): Promise<TrainingAnswer> {
    const answer = this.#trainings.get(id) ?? this.#record(id, level);
    this.#trainings.set(id, answer);
    return answer;
  }

  async #record(id: string, level: TrainingLevel): Promise<TrainingAnswer> {
    const owner = this.#sync();
    if (owner === null) return { kind: 'failed' };
    let gained: number | null = null;
    for (const ms of TRAINING_WAITS_MS) {
      if (ms > 0) await wait(ms);
      if (this.#sync() !== owner) return { kind: 'failed' };
      try {
        const request = this.#controller.run((port) => {
          // O banco paga a quem está na conta neste instante, e o cliente pode ter demorado a chegar.
          if (this.#sync() !== owner) throw new Error('a conta mudou');
          return port.recordTraining(id, level);
        });
        gained = parseTrainingXp(await limited(request));
      } catch (error) {
        if (bankCode(error) === BLOCKED_CODE) {
          if (this.#sync() === owner) mailOf(this.#controller).noteBlock(true);
          return { kind: 'off' };
        }
        // O resto se tenta de novo, até acabarem as esperas.
      }
      if (gained !== null) break;
    }
    if (gained === null) return { kind: 'failed' };
    await this.refresh();
    if (this.#sync() !== owner) return { kind: gained > 0 ? 'late' : 'off' };
    const { status, progress } = this.#snapshot;
    // Sem linha, o nível não mudou: o que já se sabia ainda vale.
    if (gained === 0) return progress?.on ? { kind: 'capped', progress } : { kind: 'off' };
    // A linha não diz de que partida é: vale a mais nova do treino, se o valor é o que acabou de entrar.
    const line = progress?.games.find(({ pool }) => pool === 'TRAINING');
    return status === 'ready' && progress !== null && line?.xp === gained ? { kind: 'line', line, progress } : { kind: 'late' };
  }

  /** A pessoa viu o que perdeu, até a saída de `until` (o `appliedAt` dela, como veio). Some na hora; se o banco não souber, o aviso volta outro dia. */
  dismissLosses(until: string): void {
    this.#sync();
    const { progress } = this.#snapshot;
    const last = progress?.losses.findIndex(({ appliedAt }) => appliedAt === until) ?? -1;
    if (progress === null || last < 0) return;
    for (const { appliedAt } of progress.losses.slice(0, last + 1)) this.#seen.add(appliedAt);
    this.#publish({ ...this.#snapshot, progress: { ...progress, losses: progress.losses.slice(last + 1) } });
    this.#controller.run((port) => port.dismissLosses(until)).catch(() => undefined);
  }

  /** A carteira que uma tela acabou de receber acerta o saldo, o ponto do Início e a porta da loja, sem outra pergunta. */
  noteWallet({ coins, card, shop }: Wallet): void {
    this.#sync();
    const now = { coins, card: card === null ? null : { open: card.open, turned: card.turned }, shop: shop !== null };
    this.#wallet = { asked: this.#asked, now };
    const { progress } = this.#snapshot;
    if (progress !== null) this.#publish({ ...this.#snapshot, progress: { ...progress, ...now } });
  }

  /** A moldura e o título que a coleção acabou de trocar: o Início, a Jornada e a mesa os mostram sem outra pergunta. */
  noteWorn(worn: Worn): void {
    this.#sync();
    this.#worn = { asked: this.#asked, now: worn };
    const { progress } = this.#snapshot;
    if (progress !== null) this.#publish({ ...this.#snapshot, progress: { ...progress, worn } });
  }

  /** O apelido que o banco já disse ser desta conta. `null`: não tem, ou ainda não se sabe. */
  confirmedNickname(): string | null {
    this.#sync();
    return this.#claimed ?? this.#snapshot.progress?.nickname ?? null;
  }

  /** O que foi reservado nesta página. */
  claimedNickname(): string | null {
    this.#sync();
    return this.#claimed;
  }

  /**
   * O apelido com que jogar: reserva `wanted`, se ele ainda não é da conta. `chosen`: a pessoa mexeu no campo. Quem não mexeu não está pedindo
   * troca: se ainda não se sabe qual apelido o banco tem, pergunta-se antes, e a cópia guardada na conta, que pode ser velha, só é reservada
   * se ele disser que não tem nenhum. Tudo dentro do mesmo limite.
   */
  async claimNickname(wanted: string, ask: (nickname: string) => Promise<NicknameResponse>, chosen = true): Promise<Claim> {
    const start = Date.now();
    if (!chosen && this.confirmedNickname() === null && this.#snapshot.progress === null) {
      await limited(this.refresh(), CLAIM_LIMIT_MS).catch(() => null);
      const known = this.confirmedNickname();
      if (known !== null || this.#snapshot.progress === null) return { kind: 'play', nickname: known ?? wanted };
    }
    const owner = this.#sync();
    return settleNickname(wanted, this.confirmedNickname(), (nickname) => {
      // A resposta boa que chega depois do limite, ou com a tela já fechada, ainda vale: o banco já o deu.
      const answer = ask(nickname).then((response) => {
        if (this.#sync() === owner) {
          this.#claimed = response.nickname;
          this.#publish({ ...this.#snapshot });
          void this.#controller.keep({ nickname: response.nickname });
        }
        return response;
      });
      return limited(answer, Math.max(0, start + CLAIM_LIMIT_MS - Date.now()));
    });
  }

  /** Quem está na conta agora. Se mudou, o que está na memória era de outra pessoa e sai. */
  #sync(): string | null {
    const id = this.#controller.getSnapshot()?.id ?? null;
    if (id !== this.#owner) {
      this.#owner = id;
      this.#seen.clear();
      this.#claimed = null;
      this.#wallet = null;
      this.#worn = null;
      this.#snapshot = EMPTY;
    }
    return id;
  }

  #publish(snapshot: ProgressSnapshot): void {
    this.#snapshot = snapshot;
    for (const listener of this.#listeners) listener();
  }
}

const stores = new WeakMap<AccountController, ProgressStore>();

/** O progresso desta conta: um por controlador, que é um por página. */
export function progressOf(controller: AccountController): ProgressStore {
  const known = stores.get(controller) ?? new ProgressStore(controller);
  stores.set(controller, known);
  return known;
}
