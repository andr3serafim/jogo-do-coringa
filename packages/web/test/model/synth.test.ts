import { describe, expect, it } from 'vitest';
import type { Cue } from '../../src/model/sound.ts';
import { DRAW } from '../../src/model/initiative-draw.ts';
import { HEAL_MOTION } from '../../src/model/heal-motion.ts';
import { REEL, SLOT_AT, SLOT_SPECIAL_AT, reelTicks } from '../../src/model/slot-motion.ts';
import { SCENE_MOMENTS } from '../../src/model/scene-moments.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import type { BankName, SampleBank } from '../../src/sound/bank.ts';
import createSynthDefault, { createSynth } from '../../src/sound/synth.ts';
import { SPECIAL_EQUIP_MS } from '@coringa/protocol';

// O Node não tem Web Audio: um `AudioContext` falso, mínimo, que guarda o grafo (quem liga em quem) e a agenda dos parâmetros.
// Ele imita os erros que o navegador lança de verdade e que um sintetizador distraído provocaria (rampa exponencial até zero,
// `start` duas vezes, `stop` antes do `start`), para o teste pegar isso aqui e não no ouvido de quem joga.

const NOW = 5;

class FakeParam {
  value = 0;
  /** Todo valor agendado (`setValueAtTime` e rampas), para conferir o pico. */
  readonly scheduled: number[] = [];

  private schedule(value: number, time: number): this {
    if (!Number.isFinite(value) || !Number.isFinite(time)) throw new TypeError('valor ou tempo não finito');
    if (time < 0) throw new RangeError('tempo negativo');
    this.scheduled.push(value);
    return this;
  }

  setValueAtTime(value: number, time: number): this {
    return this.schedule(value, time);
  }

  linearRampToValueAtTime(value: number, time: number): this {
    return this.schedule(value, time);
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    if (value === 0) throw new RangeError('uma rampa exponencial não chega a zero');
    return this.schedule(value, time);
  }
}

class FakeNode {
  readonly kind: string;
  connections: FakeNode[] = [];

  constructor(kind: string) {
    this.kind = kind;
  }

  connect<T extends FakeNode>(target: T): T {
    this.connections.push(target);
    return target;
  }

  disconnect(): void {
    this.connections = [];
  }
}

class FakeSource extends FakeNode {
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;

  start(time: number): void {
    if (this.startedAt !== null) throw new Error('InvalidStateError: start duas vezes');
    this.startedAt = time;
  }

  stop(time: number): void {
    if (this.startedAt === null) throw new Error('InvalidStateError: stop antes do start');
    this.stoppedAt = time;
  }
}

class FakeOscillator extends FakeSource {
  type = 'sine';
  readonly frequency = new FakeParam();
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
  loop = false;
  readonly playbackRate = new FakeParam();
}

class FakeConvolver extends FakeNode {
  buffer: FakeBuffer | null = null;
  normalize = true;
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
}

class FakeCompressor extends FakeNode {
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
}

class FakeBuffer {
  readonly length: number;
  readonly channels: number;
  readonly duration: number;
  readonly data: Float32Array;
  private readonly rest: Float32Array[];

  constructor(length: number, channels = 1, sampleRate = 48_000) {
    this.length = length;
    this.channels = channels;
    this.duration = length / sampleRate;
    this.data = new Float32Array(length);
    this.rest = Array.from({ length: channels - 1 }, () => new Float32Array(length));
  }

  getChannelData(channel = 0): Float32Array {
    return channel === 0 ? this.data : this.rest[channel - 1]!;
  }
}

class FakeAudioContext {
  currentTime = NOW;
  readonly sampleRate = 48_000;
  readonly destination = new FakeNode('destination');
  readonly created: FakeNode[] = [];
  readonly buffers: FakeBuffer[] = [];

  private track<T extends FakeNode>(node: T): T {
    this.created.push(node);
    return node;
  }

  createOscillator() {
    return this.track(new FakeOscillator('oscillator'));
  }

  createBufferSource() {
    return this.track(new FakeBufferSource('bufferSource'));
  }

  createGain() {
    return this.track(new FakeGain('gain'));
  }

  createBiquadFilter() {
    return this.track(new FakeFilter('filter'));
  }

  createDynamicsCompressor() {
    return this.track(new FakeCompressor('compressor'));
  }

  createConvolver() {
    return this.track(new FakeConvolver('convolver'));
  }

  createBuffer(channels: number, length: number) {
    expect([1, 2]).toContain(channels);
    const buffer = new FakeBuffer(length, channels);
    this.buffers.push(buffer);
    return buffer;
  }
}

/** Toda pista, na ordem que o compilador exigir: se o `Cue` ganhar uma pista, este registro não compila sem ela. */
const ALL_CUES: Record<Cue, true> = {
  carta: true,
  'carta-curva': true,
  pouso: true,
  momento: true,
  fusao: true,
  compra: true,
  quebra: true,
  'golpe-leve': true,
  'golpe-medio': true,
  'golpe-forte': true,
  vez: true,
  chat: true,
  vitoria: true,
  derrota: true,
  urgencia: true,
  espada: true,
  fita: true,
  quadra: true,
  'ataque-absoluto': true,
  'defesa-absoluta': true,
  exodia: true,
  devastacao: true,
  'devastacao-cancelada': true,
  'reflect-armado': true,
  'reflect-cometa': true,
  'reflect-segurado': true,
  'reflect-cancelado': true,
  ressurreicao: true,
  cura: true,
  veneno: true,
  'veneno-gota': true,
  morte: true,
  silencio: true,
  gelo: true,
  'gelo-quebra': true,
  pureza: true,
  'golpe-final': true,
  'abertura-titulo': true,
  'peleja-pano': true,
  'peleja-choque': true,
  embaralhar: true,
  descarte: true,
  mausoleu: true,
  'ui-foco': true,
  'ui-clique': true,
  'slot-alavanca': true,
  'slot-giro': true,
  'slot-trava': true,
  'slot-fanfarra': true,
  'slot-fanfarra-especial': true,
  oponente: true,
  'menu-entra': true,
  'menu-volta': true,
  'menu-escolhe': true,
  'menu-liga': true,
  'menu-desliga': true,
  guizos: true,
  busca: true,
  'sorteio-sobe': true,
  'sorteio-giro': true,
  'sorteio-tique': true,
  'sorteio-tique-lento': true,
  'sorteio-seu': true,
  'sorteio-dele': true,
};
const CUES = Object.keys(ALL_CUES) as Cue[];

/** Cria o sintetizador sobre o contexto falso e devolve o que cada chamada de `play` acrescentou ao grafo. */
function setup(options?: Parameters<typeof createSynth>[1]) {
  const ctx = new FakeAudioContext();
  const synth = createSynth(ctx as unknown as AudioContext, options);
  const compressors = ctx.created.filter((node): node is FakeCompressor => node instanceof FakeCompressor);
  const before = ctx.created.length;
  return {
    ctx,
    synth,
    compressors,
    /** Os nós criados por `play`, depois da cadeia de saída que o `createSynth` monta. */
    play(cue: Cue): FakeNode[] {
      const start = ctx.created.length;
      synth.play(cue);
      return ctx.created.slice(start);
    },
    before,
  };
}

/** Todo caminho que sai de `node` termina no destino e passa pelo compressor (o limitador) no caminho. */
function everyPathEndsAtLimiter(node: FakeNode, destination: FakeNode, limiter: FakeNode, through = false): boolean {
  if (node === destination) return through;
  if (node.connections.length === 0) return false;
  return node.connections.every((next) => everyPathEndsAtLimiter(next, destination, limiter, through || next === limiter));
}

const isSource = (node: FakeNode): node is FakeSource => node instanceof FakeSource;

describe('os sons das jogadas comuns seguem o movimento delas (sub-projeto 6 §8, fatia 5)', () => {
  const startsAt = (nodes: FakeNode[]) => nodes.filter(isSource).map((source) => Number((source.startedAt! - NOW).toFixed(3)));

  it('carta: o sopro do voo logo no começo, e a batida seca no pouso (depois do recuo e da mola)', () => {
    const times = startsAt(setup().play('carta'));
    expect(times).toContain(0);
    expect(times).toContain((TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs) / 1000);
  });

  it('pouso: a batida seca quando a carta assenta', () => {
    const times = startsAt(setup().play('pouso'));
    expect(Math.min(...times)).toBe(TABLE_MOTION.dropMs / 1000);
  });

  it('quebra: o estalo no estouro, depois do tremor', () => {
    const times = startsAt(setup().play('quebra'));
    expect(Math.min(...times)).toBe(TABLE_MOTION.crackShakeMs / 1000);
  });

  it('compra: quatro estalos de papel, 40 ms um depois do outro', () => {
    const times = startsAt(setup().play('compra'));
    expect([...new Set(times)].sort((a, b) => a - b)).toEqual([0, 0.04, 0.08, 0.12]);
  });
});

describe('o oponente encontrado (spec 2026-12-22-busca-casual §2.3)', () => {
  it('dois tambores graves e quatro notas que sobem, com o brilho na última', () => {
    const tones = setup({ random: () => 0.5 }).play('oponente').filter((node): node is FakeOscillator => node instanceof FakeOscillator);
    const at = (node: FakeOscillator) => Number((node.startedAt! - NOW).toFixed(2));
    const notes = tones.map((node) => [at(node), Math.round(node.frequency.scheduled[0]!)]);
    expect(notes).toEqual([
      [0, 130],
      [0.2, 130],
      [0.42, 587],
      [0.52, 740],
      [0.62, 880],
      [0.72, 1175],
      [0.72, 3520],
    ]);
  });
});

describe('a chamada da busca (spec 2026-12-29-som-fora-da-partida)', () => {
  it('abre com os dois tambores do oponente encontrado, mais baixos, e a trompa pergunta em Ré e Lá', () => {
    const tones = (cue: Cue) => setup({ random: () => 0.5 }).play(cue).filter((node): node is FakeOscillator => node instanceof FakeOscillator);
    const at = (node: FakeOscillator) => Number((node.startedAt! - NOW).toFixed(2));
    expect(tones('busca').slice(0, 2).map(at)).toEqual(tones('oponente').slice(0, 2).map(at));
    expect(tones('busca').slice(2).map((node) => [at(node), Math.round(node.frequency.scheduled[0]!)])).toEqual([
      [0.36, 294],
      [0.36, 294],
      [0.36, 587],
      [0.54, 440],
      [0.54, 440],
      [0.54, 880],
    ]);
  });
});

describe('os sons das cenas absolutas seguem o pico de cada uma (sub-projeto 6 §10)', () => {
  const startsAt = (nodes: FakeNode[]) => nodes.filter(isSource).map((source) => Number((source.startedAt! - NOW).toFixed(3)));

  it('o Ataque Absoluto: o ronco desde as tarjas, o estrondo da transformação, a carga da bola e o impacto do feixe', () => {
    const { play } = setup();
    const times = startsAt(play('ataque-absoluto'));
    const m = SCENE_MOMENTS.ABSOLUTE_ATTACK;
    for (const ms of [m.barsIn, m.transformAt, m.ballAt, m.hitAt]) expect(times).toContain(ms / 1000);
  });

  it('a Defesa Absoluta: o baque do escudo, um tinido em cada Q e o clangor da trava', () => {
    const { play } = setup();
    const times = startsAt(play('defesa-absoluta'));
    const m = SCENE_MOMENTS.ABSOLUTE_DEFENSE;
    expect(times).toContain(m.shieldLandsAt / 1000);
    for (const ms of m.queensAt) expect(times).toContain(ms / 1000);
    expect(times).toContain(m.lockAt / 1000);
  });

  it('o Juízo Final: um baque em cada K, o portal, o ronco, o rugido, o sopro, o estrondo na inversão e o acorde que desce com a vida', () => {
    const { play } = setup();
    const times = startsAt(play('exodia'));
    const m = SCENE_MOMENTS.EXODIA;
    for (const ms of m.kingsAt) expect(times).toContain(ms / 1000);
    for (const ms of [m.portalAt, m.emergeAt, m.roarAt, m.breathAt, m.hitAt, m.drainAt]) expect(times).toContain(ms / 1000);
    // Nada soa depois da cena.
    expect(Math.max(...times)).toBeLessThan(5.8);
  });

  it('a Devastação: o ronco que cresce desde o começo, o estalo da fenda, o estrondo do chão e o entulho logo depois', () => {
    const { play } = setup();
    const times = startsAt(play('devastacao'));
    const m = SCENE_MOMENTS.DEVASTATION;
    expect(times).toContain(0);
    expect(times).toContain(m.crackAt / 1000);
    expect(times).toContain(m.openAt / 1000);
    expect(times.some((t) => t > m.openAt / 1000)).toBe(true);
  });

  it('a cancelada: o ronco cresce e morre quando a fenda para, sem estrondo', () => {
    const { play } = setup();
    const sources = play('devastacao-cancelada').filter(isSource);
    const m = SCENE_MOMENTS.DEVASTATION_CANCELED;
    expect(startsAt(sources)).toContain(0);
    expect(startsAt(sources)).toContain(m.crackAt / 1000);
    for (const source of sources) {
      expect(source.startedAt! - NOW).toBeLessThan(m.stopAt / 1000);
      expect(source.stoppedAt! - NOW).toBeLessThanOrEqual(m.stopAt / 1000 + 1e-9);
    }
  });

  it('o espelho que se forma: um tinido em cada carta que chega, e o sino de vidro', () => {
    const { play } = setup();
    const times = startsAt(play('reflect-armado'));
    const m = SCENE_MOMENTS.REFLECT_PLAYED;
    for (const ms of m.cardsAt) expect(times).toContain((ms + 220) / 1000);
    expect(times).toContain(m.mirrorAt / 1000);
  });

  it('o cometa: a carga desde o começo, o sopro, o tempo lento, a batida no espelho, a volta e o baque com o vidro', () => {
    const { play } = setup();
    const times = startsAt(play('reflect-cometa'));
    const m = SCENE_MOMENTS.REFLECT_TRIGGERED;
    for (const ms of [0, m.launchAt, m.slowAt, m.mirrorHitAt, m.returnHitAt]) expect(times).toContain(ms / 1000);
  });

  it('o cometa segurado: igual até a batida, e depois só o vidro, sem o sopro da volta nem o baque', () => {
    const { play } = setup();
    const m = SCENE_MOMENTS.REFLECT_TRIGGERED;
    const full = play('reflect-cometa').filter(isSource);
    const { play: playHeld } = setup();
    const held = playHeld('reflect-segurado').filter(isSource);
    const times = startsAt(held);
    expect(times).toContain(m.mirrorHitAt / 1000);
    expect(times).toContain(m.returnHitAt / 1000);
    expect(held.length).toBeLessThan(full.length);
    const atReturn = (nodes: FakeNode[]) => startsAt(nodes).filter((t) => t === m.returnHitAt / 1000).length;
    expect(atReturn(held)).toBeLessThan(atReturn(full));
  });

  it('os dois espelhos que trincam: dois estalos de vidro, sem estrondo', () => {
    const { play } = setup();
    const times = startsAt(play('reflect-cancelado'));
    const m = SCENE_MOMENTS.REFLECT_CANCELED;
    expect(times).toContain(m.crackAt / 1000);
    expect(times.some((t) => t > m.crackAt / 1000)).toBe(true);
  });

  it('a Ressurreição: o brilho dos fios, o sopro do portal, a escala que sobe com a carta, o acorde na cor e o toque ao pousar', () => {
    const { play } = setup();
    const times = startsAt(play('ressurreicao'));
    const m = SCENE_MOMENTS.RESURRECTED;
    for (const ms of [m.threadsAt, m.portalAt, m.riseAt, m.colorAt, m.landAt]) expect(times).toContain(ms / 1000);
    // O acorde é de várias vozes juntas, e a escala sobe nota a nota antes dele.
    expect(times.filter((t) => t === m.colorAt / 1000).length).toBeGreaterThanOrEqual(3);
    expect(times.filter((t) => t > m.riseAt / 1000 && t < m.colorAt / 1000).length).toBeGreaterThanOrEqual(3);
  });

  it('o golpe final: o estalo do contato, quando a mesa congela, e o baque grave quando ela solta', () => {
    const { play } = setup();
    const times = startsAt(play('golpe-final'));
    const m = SCENE_MOMENTS.FINAL_BLOW;
    for (const ms of [m.contactAt, m.hitAt]) expect(times).toContain(ms / 1000);
    // O impacto é de várias vozes juntas (o grave, o corpo e o ruído).
    expect(times.filter((t) => t === m.hitAt / 1000).length).toBeGreaterThanOrEqual(3);
    expect(times.every((t) => t < m.endAt / 1000)).toBe(true);
  });

  it('cut() leva a saída das pistas tocando a zero em 80 ms (o pulo da cena corta o som dela)', () => {
    const { synth, play, ctx } = setup();
    const nodes = play('ataque-absoluto');
    // O primeiro ganho criado é o volume geral; o da pista é o que a pista liga nele.
    const master = ctx.created.find((node) => node instanceof FakeGain)!;
    const bus = nodes.find((node) => node instanceof FakeGain && node.connections.includes(master));
    synth.cut();
    expect((bus as FakeGain).gain.scheduled.at(-1)).toBe(0);
  });
});

describe('os sons do Slot da Sorte', () => {
  const SLOT_CUES = ['slot-alavanca', 'slot-giro', 'slot-trava', 'slot-fanfarra', 'slot-fanfarra-especial'] as const;
  it('as pistas do Slot tocam no contexto falso sem erro', () => {
    const { ctx, compressors, play } = setup();
    for (const cue of SLOT_CUES) {
      const sources = play(cue).filter(isSource);
      expect(sources.length).toBeGreaterThan(0);
      for (const source of sources) expect(everyPathEndsAtLimiter(source, ctx.destination, compressors[0]!)).toBe(true);
    }
  });

  it('o giro agenda um tique por carta, com intervalos crescentes depois de 1,2 s', () => {
    // O corpo do tique é a única voz quadrada do giro: uma por carta que cruza o centro, no instante dela.
    const ticks = setup()
      .play('slot-giro')
      .filter((node): node is FakeOscillator => node instanceof FakeOscillator && node.type === 'square')
      .map((tick) => tick.startedAt! - NOW)
      .sort((a, b) => a - b);
    const expected = reelTicks(REEL.cards - 1, false);
    // Uma receita só serve às duas: a especial gira igual até a pausa (só a pausa e a revelação são mais lentas).
    expect(reelTicks(REEL.cards - 1, true)).toEqual(expected);
    expect(ticks).toHaveLength(expected.length);
    ticks.forEach((at, i) => expect(at).toBeCloseTo(expected[i]! / 1000, 9));
    const slow = ticks.filter((at) => at >= SLOT_AT.fastEnd / 1000);
    expect(slow.length).toBeGreaterThan(3);
    const gaps = slow.slice(1).map((at, i) => at - slow[i]!);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]!);
  });

  it('o giro segue os instantes do modelo: a tensão até fastEnd, o coração de fastEnd a decelEnd, e nada na pausa', () => {
    const sources = setup().play('slot-giro').filter(isSource);
    const fast = SLOT_AT.fastEnd / 1000;
    const slow = SLOT_AT.decelEnd / 1000;
    // O coração: as vozes graves (abaixo de 70 Hz) que não são a subida da tensão (a que sobe de 55 Hz até `fastEnd`).
    const heart = sources.filter(
      (source): source is FakeOscillator => source instanceof FakeOscillator && source.type === 'sine' && source.frequency.scheduled[0]! < 70,
    );
    expect(heart.length).toBeGreaterThanOrEqual(6);
    for (const beat of heart) {
      expect(beat.startedAt! - NOW).toBeGreaterThanOrEqual(fast - 1e-9);
      expect(beat.stoppedAt! - NOW).toBeLessThanOrEqual(slow + 1e-9);
    }
    // A tensão (as vozes que começam no clique e não são tiques) acaba logo depois de `fastEnd`.
    const rise = sources.filter((source) => source.startedAt === NOW && !(source instanceof FakeOscillator && source.type === 'square'));
    expect(rise.length).toBeGreaterThan(0);
    for (const voice of rise) expect(voice.stoppedAt! - NOW).toBeLessThanOrEqual(fast + 0.1 + 1e-9);
    // O rolo para (quase alinhado) em `decelEnd`: dali até `pauseEnd`, silêncio. Só a cauda do último tique pode passar um instante.
    expect(Math.max(...sources.map((source) => source.stoppedAt! - NOW))).toBeLessThanOrEqual(slow + 0.05);
  });

  it('a fanfarra especial é mais longa que a comum', () => {
    const end = (cue: 'slot-fanfarra' | 'slot-fanfarra-especial') =>
      Math.max(...setup().play(cue).filter(isSource).map((source) => source.stoppedAt!));
    expect(end('slot-fanfarra-especial')).toBeGreaterThan(end('slot-fanfarra') + 0.3);
  });
});

describe('createSynth', () => {
  it('o módulo exporta o sintetizador também como default (é o que o import() dinâmico usa)', () => {
    expect(createSynthDefault).toBe(createSynth);
  });

  it('a cadeia de saída é um compressor-limitador antes do destino, montada uma vez só', () => {
    const { ctx, compressors, before } = setup();
    expect(compressors).toHaveLength(1);
    const [limiter] = compressors;
    expect(limiter!.connections).toEqual([ctx.destination]);
    // limitador de verdade: limiar abaixo de zero, razão alta, ataque rápido
    expect(limiter!.threshold.value).toBeLessThan(0);
    expect(limiter!.ratio.value).toBeGreaterThanOrEqual(10);
    expect(limiter!.attack.value).toBeLessThanOrEqual(0.01);
    // o contexto falso ainda não viu nenhum oscilador: só a cadeia de saída (e o ruído) nasceu
    expect(ctx.created.slice(0, before).some(isSource)).toBe(false);
  });

  it.each(CUES)('%s: cria nós, nenhum lança, e tudo chega ao destino pelo limitador', (cue) => {
    const { ctx, compressors, play } = setup();
    const nodes = play(cue);
    const sources = nodes.filter(isSource);
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
      expect(source.startedAt).not.toBeNull();
      expect(source.stoppedAt).not.toBeNull();
      expect(source.stoppedAt!).toBeGreaterThan(source.startedAt!);
      expect(everyPathEndsAtLimiter(source, ctx.destination, compressors[0]!)).toBe(true);
    }
    // só o limitador toca o destino
    const touching = ctx.created.filter((node) => node.connections.includes(ctx.destination));
    expect(touching).toEqual(compressors);
  });

  // A longa: a espada (o voo de ~0,85 s e o tinido de quando ela crava).
  const LONG: ReadonlySet<Cue> = new Set(['espada', 'mausoleu']);
  /** As pistas das cenas absolutas (sub-projeto 6 §10) acompanham a cena inteira: terminam antes do fim dela. */
  const SCENE: Partial<Record<Cue, number>> = {
    'ataque-absoluto': 4.5,
    'defesa-absoluta': 4.8,
    exodia: 5.8,
    devastacao: 3.1,
    'devastacao-cancelada': 1.4,
    'reflect-armado': 1.5,
    'reflect-cometa': 3.8,
    'reflect-segurado': 3.8,
    'reflect-cancelado': 1.4,
    ressurreicao: 4.6,
    'golpe-final': 2.4,
    // A da abertura: a subida e a chamada do título.
    'abertura-titulo': 1.5,
    // A da cura acompanha a batida dela (a gota que sobe e a chegada à barra): termina antes do fim dela.
    cura: HEAL_MOTION.beatMs / 1000,
    'veneno-gota': HEAL_MOTION.beatMs / 1000,
    // A da sua especial em curva (2026-12-12) acompanha o voo: o assentar no toque da vaga, antes do fim da batida.
    'carta-curva': SPECIAL_EQUIP_MS / 1000,
    // O oponente encontrado: os tambores, as quatro notas e a última que fica no ar. Chama quem largou o celular na mesa.
    oponente: 1.42,
    // A chamada da busca: os dois tambores e as duas notas de trompa.
    busca: 1.14,
    // O sorteio da iniciativa: a subida, o giro até a ponta parar, e a chamada, que acaba antes de a espada descer.
    'sorteio-sobe': DRAW.spinAt / 1000,
    'sorteio-giro': (DRAW.stopAt - DRAW.spinAt - DRAW.windMs) / 1000,
    'sorteio-seu': (DRAW.leaveAt - DRAW.stopAt) / 1000,
    'sorteio-dele': (DRAW.leaveAt - DRAW.stopAt) / 1000,
    // O giro do Slot: os tiques, a tensão e o coração, e o silêncio da pausa quase alinhada (nada soa depois de `pauseEnd`).
    'slot-giro': SLOT_AT.pauseEnd / 1000,
    // As fanfarras tocam na trava e acabam antes do fim da batida do Slot.
    'slot-fanfarra': (SLOT_AT.end - SLOT_AT.lockAt) / 1000,
    'slot-fanfarra-especial': (SLOT_SPECIAL_AT.end - SLOT_SPECIAL_AT.lockAt) / 1000,
  };

  it.each(CUES)('%s: dura no máximo 600 ms (a espada, 1,2 s; as das cenas, a cena) e começa agora', (cue) => {
    const { play } = setup();
    const sources = play(cue).filter(isSource);
    const limit = SCENE[cue] ?? (LONG.has(cue) ? 1.2 : 0.6);
    for (const source of sources) {
      expect(source.startedAt!).toBeGreaterThanOrEqual(NOW);
      expect(source.stoppedAt!).toBeLessThanOrEqual(NOW + limit + 1e-9);
    }
    // a pista não é vazia: o fim do último nó passa de 40 ms
    expect(Math.max(...sources.map((source) => source.stoppedAt!))).toBeGreaterThan(NOW + 0.04);
  });

  it.each(CUES)('%s: nenhuma voz passa de metade da escala (sem picos)', (cue) => {
    const { play } = setup();
    const gains = play(cue).filter((node): node is FakeGain => node instanceof FakeGain);
    expect(gains.length).toBeGreaterThan(0);
    for (const gain of gains) expect(Math.max(...gain.gain.scheduled)).toBeLessThanOrEqual(0.5);
  });

  it('as pistas podem soar em seguida e sobrepostas: a cadeia de saída é compartilhada', () => {
    const { ctx, play, compressors } = setup();
    for (const cue of CUES) play(cue);
    play('golpe-forte');
    play('golpe-forte');
    expect(ctx.created.filter((node) => node instanceof FakeCompressor)).toEqual(compressors);
  });

  it('o ruído é um buffer só, feito uma vez, com amostras entre -1 e 1', () => {
    const { ctx, play } = setup();
    const mono = () => ctx.buffers.filter((buffer) => buffer.channels === 1);
    expect(mono()).toHaveLength(1);
    play('quebra');
    play('exodia');
    expect(mono()).toHaveLength(1);
    const samples = mono()[0]!.data;
    expect(samples.some((sample) => sample !== 0)).toBe(true);
    expect(samples.every((sample) => sample >= -1 && sample <= 1)).toBe(true);
  });

  it('a pista de ruído passa por um filtro antes da voz', () => {
    const { ctx, play, compressors } = setup();
    const nodes = play('quebra');
    const noise = nodes.filter((node): node is FakeBufferSource => node instanceof FakeBufferSource);
    expect(noise.length).toBeGreaterThan(0);
    for (const source of noise) {
      expect(source.loop).toBe(true);
      expect(source.buffer).toBe(ctx.buffers.find((buffer) => buffer.channels === 1));
      expect(source.connections[0]).toBeInstanceOf(FakeFilter);
      expect(everyPathEndsAtLimiter(source, ctx.destination, compressors[0]!)).toBe(true);
    }
  });

  it('ao fim da fonte, a voz solta o resto da cadeia', () => {
    const { play, compressors, ctx } = setup();
    const source = play('carta').find((node) => node instanceof FakeOscillator)!;
    const voice = source.connections[0]!;
    expect(voice.connections.length).toBeGreaterThan(0);
    source.onended!();
    expect(voice.connections).toEqual([]);
    // a cadeia de saída, essa, continua de pé para a próxima pista
    expect(compressors[0]!.connections).toEqual([ctx.destination]);
  });
});

describe('a hierarquia de volume contra a fadiga (spec dos sons premium §5.5)', () => {
  const FREQUENT: Cue[] = ['carta', 'pouso', 'compra', 'momento', 'quebra', 'fita', 'embaralhar', 'descarte', 'ui-foco', 'ui-clique', 'menu-entra', 'menu-volta', 'menu-escolhe', 'menu-liga', 'menu-desliga'];
  const peaks = (cue: Cue) =>
    setup({ bank: { pick: () => new FakeBuffer(9_600) as unknown as AudioBuffer } })
      .play(cue)
      .filter((node): node is FakeGain => node instanceof FakeGain)
      .flatMap((gain) => gain.gain.scheduled);

  it.each(FREQUENT)('%s: nenhuma voz passa de 0,35', (cue) => {
    expect(Math.max(...peaks(cue))).toBeLessThanOrEqual(0.35);
  });

  it('o foco de UI é um sussurro (≤ 0,12) e o clique é curto e baixo (≤ 0,2)', () => {
    expect(Math.max(...peaks('ui-foco'))).toBeLessThanOrEqual(0.12);
    expect(Math.max(...peaks('ui-clique'))).toBeLessThanOrEqual(0.2);
  });

  it('o foco e o clique de UI são secos: nem criam envio à sala', () => {
    for (const cue of ['ui-foco', 'ui-clique'] as const) {
      const { ctx, play } = setup();
      const convolver = ctx.created.find((node) => node instanceof FakeConvolver)!;
      expect(play(cue).some((node) => node.connections.includes(convolver))).toBe(false);
    }
  });
});

describe('a pista da cura (spec da cura §4.5)', () => {
  it('é baixa: nenhuma voz passa de 0,14, porque a cura é frequente', () => {
    const { play } = setup();
    const gains = play('cura').filter((node): node is FakeGain => node instanceof FakeGain);
    expect(gains.length).toBeGreaterThan(0);
    for (const gain of gains) expect(Math.max(...gain.gain.scheduled)).toBeLessThanOrEqual(0.14);
  });

  it('só soa quando a vida enche (decisoes.md 2026-11-23 (11)): o arpejo na chegada da gota, nada antes e nenhum sopro', () => {
    const { play } = setup();
    const nodes = play('cura');
    const tones = nodes.filter((node): node is FakeOscillator => node instanceof FakeOscillator);
    const starts = tones.map((tone) => tone.startedAt! - NOW);
    expect(Math.min(...starts)).toBeCloseTo(HEAL_MOTION.arriveAt / 1000, 6);
    expect(nodes.some((node) => node instanceof FakeBufferSource)).toBe(false);
  });
});

describe('o motor dos sons premium (spec dos sons premium §5.3 e §5.5)', () => {
  /** Um banco falso: cada banco devolve um buffer próprio, de 0,3 s, para o teste saber de onde a fonte veio. */
  function fakeBank() {
    const made = new Map<BankName, FakeBuffer>();
    const bank: SampleBank = {
      pick: (name) => {
        if (!made.has(name)) made.set(name, new FakeBuffer(14_400));
        return made.get(name)! as unknown as AudioBuffer;
      },
    };
    return { bank, made };
  }
  const startsAt = (nodes: FakeNode[]) => nodes.filter(isSource).map((source) => Number((source.startedAt! - NOW).toFixed(3)));
  const sampled = (nodes: FakeNode[]) => nodes.filter((node): node is FakeBufferSource => node instanceof FakeBufferSource && node.buffer?.channels === 1 && !node.loop);

  it.each(CUES)('%s: sem banco, toca só a síntese e nada lança', (cue) => {
    const { play } = setup();
    expect(() => play(cue)).not.toThrow();
  });

  it('com banco, a carta toca a amostra do voo no começo e a do assenta no pouso', () => {
    const { bank, made } = fakeBank();
    const { play } = setup({ bank });
    const sources = sampled(play('carta'));
    const land = (TABLE_MOTION.recoilMs + TABLE_MOTION.landAfterMs) / 1000;
    const voo = sources.find((source) => source.buffer === made.get('voo'));
    const assenta = sources.find((source) => source.buffer === made.get('assenta'));
    expect(Number((voo!.startedAt! - NOW).toFixed(3))).toBe(0);
    expect(Number((assenta!.startedAt! - NOW).toFixed(3))).toBe(land);
  });

  it('o banco pode chegar depois: setBank liga as amostras dali em diante', () => {
    const { bank, made } = fakeBank();
    const { synth, play } = setup();
    expect(sampled(play('pouso'))).toHaveLength(0);
    synth.setBank(bank);
    expect(sampled(play('pouso')).some((source) => source.buffer === made.get('assenta'))).toBe(true);
  });

  it('a variação muda a altura, não o instante', () => {
    const low = setup({ random: () => 0 }).play('golpe-medio');
    const high = setup({ random: () => 0.99 }).play('golpe-medio');
    expect(startsAt(low)).toEqual(startsAt(high));
    const freq = (nodes: FakeNode[]) => nodes.filter((node): node is FakeOscillator => node instanceof FakeOscillator).map((osc) => osc.frequency.scheduled[0]);
    expect(freq(low)).not.toEqual(freq(high));
  });

  it('a variação de volume nunca passa do pico da receita', () => {
    const { play } = setup({ random: () => 0.99 });
    const gains = play('golpe-forte').filter((node): node is FakeGain => node instanceof FakeGain);
    for (const gain of gains) expect(Math.max(...gain.gain.scheduled)).toBeLessThanOrEqual(0.5);
  });

  it('a reverberação é uma só, criada com o sintetizador, e o limitador fica depois dela', () => {
    const { ctx, compressors, play } = setup();
    const convolvers = () => ctx.created.filter((node) => node instanceof FakeConvolver);
    expect(convolvers()).toHaveLength(1);
    const convolver = convolvers()[0] as FakeConvolver;
    expect(convolver.buffer?.channels).toBe(2);
    expect(everyPathEndsAtLimiter(convolver, ctx.destination, compressors[0]!)).toBe(true);
    play('ressurreicao');
    play('carta');
    expect(convolvers()).toHaveLength(1);
  });

  it('cada pista manda à reverberação pelo envio dela: pouco no frequente, mais na cena rara', () => {
    const sendOf = (cue: Cue) => {
      const { ctx, play } = setup();
      const convolver = ctx.created.find((node) => node instanceof FakeConvolver)!;
      const send = play(cue).find((node): node is FakeGain => node instanceof FakeGain && node.connections.includes(convolver));
      return send!.gain.value;
    };
    expect(sendOf('pouso')).toBeLessThanOrEqual(0.08);
    expect(sendOf('ressurreicao')).toBeGreaterThanOrEqual(0.3);
  });

  it('cut() zera o seco e o envio da pista', () => {
    const { synth, ctx, play } = setup();
    const convolver = ctx.created.find((node) => node instanceof FakeConvolver)!;
    const nodes = play('ressurreicao');
    const send = nodes.find((node): node is FakeGain => node instanceof FakeGain && node.connections.includes(convolver))!;
    synth.cut();
    expect(send.gain.scheduled.at(-1)).toBe(0);
  });

  it('a mesma pista de novo em menos de 40 ms soa 6 dB abaixo', () => {
    const { ctx, play } = setup();
    const master = ctx.created.find((node) => node instanceof FakeGain)!;
    const busOf = (nodes: FakeNode[]) => nodes.find((node): node is FakeGain => node instanceof FakeGain && node.connections.includes(master))!;
    const first = busOf(play('pouso'));
    const second = busOf(play('pouso'));
    expect(first.gain.value).toBe(1);
    expect(second.gain.value).toBeCloseTo(0.5, 2);
    // Outra pista no mesmo instante não é repetição.
    expect(busOf(play('carta')).gain.value).toBe(1);
  });
});

describe('o corte e a limpeza da sala (revisão final dos sons premium)', () => {
  /** O retorno da sala: o ganho que liga a reverberação ao volume geral. */
  const wetOf = (ctx: FakeAudioContext, convolver: FakeNode) => {
    const master = ctx.created.find((node) => node instanceof FakeGain)!;
    const wet = convolver.connections[0] as FakeGain;
    expect(wet).toBeInstanceOf(FakeGain);
    expect(wet.connections).toContain(master);
    return wet;
  };

  it('cut() cala a cauda da sala: o retorno vai a zero e as próximas pistas usam uma sala nova', () => {
    const { ctx, synth, play } = setup();
    const first = ctx.created.find((node) => node instanceof FakeConvolver)!;
    const wet = wetOf(ctx, first);
    play('ressurreicao');
    synth.cut();
    expect(wet.gain.scheduled.at(-1)).toBe(0);
    const send = play('ressurreicao').find((node): node is FakeGain => node instanceof FakeGain && node.connections.some((next) => next instanceof FakeConvolver))!;
    const next = send.connections.find((node) => node instanceof FakeConvolver)!;
    expect(next).not.toBe(first);
    expect((next as FakeConvolver).buffer).toBe((first as FakeConvolver).buffer);
    expect(wetOf(ctx, next).gain.value).toBe(1);
  });

  it('a pista que acabou solta o seu ganho e o seu envio da cadeia', () => {
    const { ctx, play } = setup();
    const master = ctx.created.find((node) => node instanceof FakeGain)!;
    const bus = play('pouso').find((node): node is FakeGain => node instanceof FakeGain && node.connections.includes(master))!;
    expect(bus.connections.length).toBeGreaterThan(0);
    ctx.currentTime = NOW + 5;
    play('carta');
    expect(bus.connections).toEqual([]);
  });
});
