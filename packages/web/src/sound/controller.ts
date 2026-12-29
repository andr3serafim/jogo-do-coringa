// O controlador de som (Fase C, fatia 1): decide QUANDO existe um `AudioContext` e quando uma pista pode soar. Fica no bundle
// inicial, por isso é pequeno e não importa o sintetizador: este só entra por `import()` dinâmico (`browserSoundDeps`), num
// chunk à parte, depois do primeiro gesto do usuário.
//
// Por que os eventos de ativação: o Chrome e o Safari só contam como ativação do usuário o `pointerup`, o `touchend`, o `click`
// e o `keydown`. Um `pointerdown` de toque NÃO destrava o áudio, então ele sozinho não cria o contexto. Antes de um gesto não há
// contexto, nem sintetizador, nem pista na fila: `play` descarta.
import { DEFAULT_MUSIC_VOLUME, type Mood, type Track } from '../model/music.ts';
import type { Cue } from '../model/sound.ts';
import type { SampleBank } from './bank.ts';

/**
 * O que o controlador usa de um `AudioContext`; o `AudioContext` do navegador cumpre isto, e os testes usam um falso. O Safari
 * acrescenta o estado `interrupted` (uma ligação, outro app com o áudio): como qualquer estado fora de `running`, ele pede `resume()`.
 */
export interface AudioContextLike {
  readonly state: 'suspended' | 'running' | 'closed' | 'interrupted';
  resume(): Promise<void>;
  suspend(): Promise<void>;
}

/** O sintetizador toca uma pista agora, num contexto que já existe. */
export interface Synth {
  play(cue: Cue): void;
  /** Corta o que está soando (o pulo das batidas: o som da cena pulada não segue tocando). */
  cut?(): void;
  /** Entrega o banco de amostras, que chega depois do sintetizador (spec dos sons premium §5.2). */
  setBank?(bank: SampleBank): void;
}

/** O tocador da música de fundo (spec 2026-12-10-musica-de-fundo §4.2), num contexto que já toca. */
export interface Music {
  /** Toca a faixa (a troca é cruzada), ou apaga a música com `null`. */
  setTrack(track: Track | null): void;
  /** Abaixa a música por alguns segundos: uma cena forte vai soar. */
  duck(): void;
  /** O volume escolhido no menu, de 0 a 1 (`musicGain` dá o ganho). */
  setVolume(volume: number): void;
}

export interface SoundControllerDeps {
  createContext(): AudioContextLike;
  /** Carrega o sintetizador que toca neste contexto (no navegador, o `import()` do `synth.ts`). */
  loadSynth(ctx: AudioContextLike): Promise<Synth>;
  /** Carrega o tocador da música (no navegador, o `import()` do `music.ts`); sem ele, não há música. */
  loadMusic?(ctx: AudioContextLike): Promise<Music>;
}

/** As pistas das cenas fortes, e as chamadas da busca: a música abaixa enquanto elas soam. */
const DUCKING_CUES: ReadonlySet<Cue> = new Set<Cue>([
  'exodia',
  'devastacao',
  'ataque-absoluto',
  'defesa-absoluta',
  'ressurreicao',
  'golpe-final',
  'reflect-cometa',
  // O giro do Slot (o coração tem de se ouvir) e as fanfarras da trava.
  'slot-giro',
  'slot-fanfarra',
  'slot-fanfarra-especial',
  // O sorteio da iniciativa: as tachas têm de se ouvir.
  'sorteio-giro',
  // Fora da partida, sobre o tema: entrar na fila, e o oponente (ou o amigo) que chega, que chama quem largou o celular.
  'busca',
  'oponente',
]);

/** Os gestos que o navegador conta como ativação do usuário, e que por isso podem criar e retomar o contexto. */
export const ACTIVATION_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

// Fase de bolha, e não de captura, de propósito: o clique na chave "Som" que LIGA o som tem de chegar aqui depois do handler do
// React (que roda na raiz, antes do `document`) já ter chamado `setEnabled(true)`; na captura o ouvinte veria o som ainda
// desligado e a ativação se perderia até o gesto seguinte. O custo: o clique que a interface engole com `stopPropagation` (o do
// toque que só pulou as batidas, no `Stage`) não chega aqui; o `pointerup` e o `touchend` do mesmo gesto chegam. Passivo,
// porque o controlador nunca cancela nada.
const LISTENER_OPTIONS = { passive: true } as const;

const ignore = () => {};

/** O alvo é um documento escondido (outra aba à frente, a janela minimizada). Um alvo sem `visibilityState` conta como à vista. */
const isHidden = (target: EventTarget): boolean => (target as Partial<Pick<Document, 'visibilityState'>>).visibilityState === 'hidden';

export class SoundController {
  private readonly deps: SoundControllerDeps;
  private enabled: boolean;
  private ctx: AudioContextLike | null = null;
  private synth: Synth | null = null;
  private loading = false;
  /** O que a mesa pede: um clima, silêncio (`null`), ou nada (`undefined`: não há mesa). Guardado mesmo sem tocador, para tocar quando ele chegar. */
  private mood: Mood | null | undefined = undefined;
  /** Uma tela fora da partida está aberta: sem mesa, toca o tema. */
  private menu = false;
  private musicEnabled: boolean;
  private musicVolume: number;
  private musicPlayer: Music | null = null;
  private musicLoading = false;
  /** A aba está escondida (`visibilityState` do documento): a música apaga até ela voltar. */
  private hidden = false;

  constructor(deps: SoundControllerDeps, enabled: boolean, musicEnabled = true, musicVolume = DEFAULT_MUSIC_VOLUME) {
    this.deps = deps;
    this.enabled = enabled;
    this.musicEnabled = musicEnabled;
    this.musicVolume = musicVolume;
  }

  /** Passa a ouvir os gestos de ativação em `target` (o `document`); devolve a função que tira os ouvintes. */
  attach(target: EventTarget): () => void {
    const onGesture = () => this.onGesture();
    for (const type of ACTIVATION_EVENTS) target.addEventListener(type, onGesture, LISTENER_OPTIONS);
    // A música só toca na aba à vista: duas abas do jogo abertas não tocam duas músicas, e a aba escondida fica em silêncio.
    const onVisibility = () => {
      this.hidden = isHidden(target);
      this.applyMusic();
    };
    this.hidden = isHidden(target);
    target.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const type of ACTIVATION_EVENTS) target.removeEventListener(type, onGesture);
      target.removeEventListener('visibilitychange', onVisibility);
    };
  }

  /**
   * Liga ou desliga o som. Desligar suspende o contexto vivo. Ligar não cria nem retoma nada por si: isso espera um gesto,
   * que é o único momento em que o navegador deixa (o do próprio clique na chave, que ainda chega ao ouvinte depois do
   * React, ou o seguinte).
   */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    if (!on) this.ctx?.suspend().catch(ignore);
    this.applyMusic();
  }

  /** O que a mesa quer: a faixa do clima, ou silêncio (`null`: o fim da partida). `undefined` devolve a música às telas, quando a mesa se fecha. */
  music(mood: Mood | null | undefined): void {
    this.mood = mood;
    this.applyMusic();
  }

  /** Liga ou desliga o tema das telas fora da partida. Enquanto há mesa, quem manda é ela. */
  menuMusic(on: boolean): void {
    this.menu = on;
    this.applyMusic();
  }

  /** O volume da música (0 a 1), do menu; vale já na faixa que toca. */
  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    try {
      this.musicPlayer?.setVolume(volume);
    } catch {
      // A música é enfeite, como o som.
    }
  }

  /** Liga ou desliga só a música; a chave "Som" continua sendo a geral (sem som, nada toca). */
  setMusicEnabled(on: boolean): void {
    if (on === this.musicEnabled) return;
    this.musicEnabled = on;
    this.applyMusic();
  }

  /**
   * Toca a pista, se der. Sem som ligado, sem sintetizador carregado ou com o contexto parado (suspenso, interrompido), a
   * pista é descartada: não há fila, senão elas soariam todas juntas na retomada.
   */
  play(cue: Cue): void {
    if (this.enabled && DUCKING_CUES.has(cue)) {
      try {
        this.musicPlayer?.duck();
      } catch {
        // A música é enfeite, como o som.
      }
    }
    if (!this.enabled || this.synth === null || this.ctx?.state !== 'running') return;
    try {
      this.synth.play(cue);
    } catch {
      // O som é enfeite: um nó que o navegador recusa nunca derruba a partida.
    }
  }

  /**
   * Tenta ligar o áudio sem gesto: só a abertura do jogo chama (decisoes.md 2026-11-16 (5)), porque ela toca antes de a pessoa
   * tocar em qualquer coisa. Onde o navegador deixa (o site liberado, um app instalado), o contexto passa a tocar e o sintetizador
   * carrega. Onde não deixa, que é o comum, a retomada fica à espera e nada soa, sem erro: o contexto fica guardado, suspenso, e o
   * primeiro gesto o retoma pelo caminho de sempre (`onGesture`). O Chrome escreve um aviso no console (não um erro) ao criar o
   * contexto fora de um gesto.
   */
  prime(): void {
    if (!this.enabled || this.ctx !== null) return;
    let ctx: AudioContextLike;
    try {
      ctx = this.deps.createContext();
    } catch {
      return; // sem Web Audio neste navegador
    }
    this.ctx = ctx;
    if (ctx.state === 'running') {
      void this.load(ctx);
      this.applyMusic();
      return;
    }
    // A retomada pode resolver só depois do primeiro gesto, que então já carregou (ou está carregando) o sintetizador.
    ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running' && this.synth === null) void this.load(ctx);
        this.applyMusic();
      })
      .catch(ignore);
  }

  /** Corta as pistas que estão soando (o pulo das batidas, sub-projeto 6 §10). Sem sintetizador, não há o que cortar. */
  cut(): void {
    try {
      this.synth?.cut?.();
    } catch {
      // Idem: o som nunca derruba a partida.
    }
  }

  private onGesture(): void {
    if (!this.enabled) return;
    if (this.ctx === null) {
      try {
        this.ctx = this.deps.createContext();
      } catch {
        return; // sem Web Audio neste navegador: o próximo gesto tenta de novo, sem custo
      }
      // Um contexto criado fora de um gesto nasce suspenso, mas este É um gesto: retoma já, para tocar desde a primeira pista.
      this.resumeThenMusic(this.ctx);
      void this.load(this.ctx);
      return;
    }
    this.resumeThenMusic(this.ctx);
    if (this.synth === null) void this.load(this.ctx);
  }

  /** Retoma o contexto parado e, tocando, aplica a música (que só carrega com o contexto tocando). */
  private resumeThenMusic(ctx: AudioContextLike): void {
    if (ctx.state === 'running') {
      this.applyMusic();
      return;
    }
    ctx
      .resume()
      .then(() => this.applyMusic())
      .catch(ignore);
  }

  /** A faixa que deve soar agora, se o som e a música estão ligados: a da mesa e, sem mesa, o tema do menu. */
  private wantedTrack(): Track | null {
    if (!this.enabled || !this.musicEnabled || this.hidden) return null;
    return this.mood === undefined ? (this.menu ? 'menu' : null) : this.mood;
  }

  /** Leva a faixa ao tocador; sem ele, carrega-o se há o que tocar e um contexto tocando. */
  private applyMusic(): void {
    const track = this.wantedTrack();
    if (this.musicPlayer !== null) {
      try {
        this.musicPlayer.setTrack(track);
      } catch {
        // Idem.
      }
      return;
    }
    if (track === null || this.ctx?.state !== 'running' || this.deps.loadMusic === undefined) return;
    void this.loadMusic(this.ctx);
  }

  /** Carrega o tocador; se falhar (sem rede), o gesto seguinte tenta de novo. */
  private async loadMusic(ctx: AudioContextLike): Promise<void> {
    if (this.musicLoading || this.deps.loadMusic === undefined) return;
    this.musicLoading = true;
    try {
      this.musicPlayer = await this.deps.loadMusic(ctx);
    } catch {
      return;
    } finally {
      this.musicLoading = false;
    }
    this.setMusicVolume(this.musicVolume);
    this.applyMusic();
  }

  /** Carrega o sintetizador; se falhar (sem rede), o gesto seguinte tenta de novo no mesmo contexto. */
  private async load(ctx: AudioContextLike): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    try {
      this.synth = await this.deps.loadSynth(ctx);
    } catch {
      // fica sem sintetizador até a próxima tentativa
    } finally {
      this.loading = false;
    }
  }
}

/** A sessão de áudio do Safari (Audio Session API, experimental: só o WebKit a tem); fora dele, `navigator.audioSession` não existe. */
interface AudioSessionLike {
  type: string;
}

/**
 * No iPhone o Web Audio nasce na sessão `auto`, que o Safari trata como ambiente: a chave de silencioso cala tudo, efeitos e música,
 * e a pessoa acha que o jogo não tem som. Como `playback` o jogo soa com a chave em silencioso, como um vídeo, e (o preço) pausa a
 * música de outro app ao começar a tocar. Antes de criar o contexto; nos outros navegadores não faz nada.
 */
export function preferPlaybackSession(nav: { audioSession?: AudioSessionLike } = navigator as { audioSession?: AudioSessionLike }): void {
  try {
    if (nav.audioSession) nav.audioSession.type = 'playback';
  } catch {
    // Um tipo recusado não impede o som: fica a sessão padrão.
  }
}

/** As dependências reais: o `AudioContext` do navegador e o sintetizador num chunk à parte (fora do JavaScript inicial). */
export const browserSoundDeps: SoundControllerDeps = {
  createContext: () => {
    preferPlaybackSession();
    return new AudioContext();
  },
  loadSynth: async (ctx) => {
    const { default: createSynth, loadBank, bankUrls } = await import('./synth.ts');
    const synth = createSynth(ctx as AudioContext);
    // As amostras chegam depois, sem segurar o sintetizador: até lá (ou se falharem) as pistas tocam só a síntese.
    loadBank(ctx as AudioContext, bankUrls()).then(synth.setBank, ignore);
    return synth;
  },
  // A música é outro chunk, que só chega depois do primeiro gesto, quando uma tela pede uma faixa.
  loadMusic: async (ctx) => {
    const { createMusic } = await import('./music.ts');
    return createMusic(ctx as AudioContext);
  },
};
