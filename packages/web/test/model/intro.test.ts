// A abertura do jogo (decisoes.md 2026-11-16 (5); sem a logo LUSACAN desde 2026-11-19 (6); o final de 2027-01-01): os tempos, as pistas de som e o que pula. O
// que a pessoa vê (a ordem das cenas, o aviso, o esmaecer) sai destes números: o CSS da abertura só lê as variáveis que o componente
// monta a partir daqui.
import { describe, expect, it } from 'vitest';
import { INTRO, INTRO_CUES, INTRO_REDUCED, SKIP_FADE_MS, introPlan, skipsIntro, type IntroKey } from '../../src/model/intro.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';

const key = (name: string, mods: Partial<IntroKey> = {}): IntroKey => ({ key: name, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe('a abertura: os tempos', () => {
  it('até a fusão é a de sempre (o autor, 2027-01-01: "a intro está boa"), e o final dela a leva a no máximo 3,45 s', () => {
    expect(INTRO).toMatchObject({ themeAt: 150, cardDelays: [0, 170, 310, 420], cardRiseMs: 420, gatherAt: 1000, flipAt: 1300 });
    expect(INTRO.total).toBeGreaterThanOrEqual(2000);
    expect(INTRO.total).toBeLessThanOrEqual(3450);
  });

  it('a primeira carta sobe logo, com um respiro curto depois da capa escura', () => {
    expect(INTRO.themeAt).toBeGreaterThan(0);
    expect(INTRO.themeAt).toBeLessThanOrEqual(300);
  });

  it('as cenas vêm em ordem: as cartas, a junção, a moeda, o Coringa, o leque, o letreiro, a viagem e o menu', () => {
    const order = [
      0,
      INTRO.themeAt,
      INTRO.gatherAt,
      INTRO.flipAt,
      INTRO.coinAt,
      INTRO.revealAt,
      Math.min(...INTRO.fanAts),
      ...INTRO.letteringAts,
      INTRO.fadeAt,
      INTRO.menuAt,
      INTRO.landAt,
      INTRO.total,
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
  });

  it('a chamada do som cai no pouso do Coringa, junto do pulo (2026-11-26 (4)): a subida começa 300 ms antes, depois da virada', () => {
    expect(INTRO.revealAt - INTRO.revealCueAt).toBe(300);
    expect(INTRO.revealCueAt).toBeGreaterThan(INTRO.flipAt);
  });

  it('as quatro cartas sobem uma depois da outra, cada vez mais depressa, e todas pousam antes de se juntarem', () => {
    expect(INTRO.cardDelays).toHaveLength(4);
    const gaps = INTRO.cardDelays.slice(1).map((delay, i) => delay - INTRO.cardDelays[i]!);
    expect(gaps.every((gap) => gap > 0)).toBe(true);
    expect([...gaps].sort((a, b) => b - a)).toEqual(gaps);
    expect(INTRO.themeAt + INTRO.cardDelays[3]! + INTRO.cardRiseMs).toBeLessThanOrEqual(INTRO.gatherAt);
  });

  it('a moeda nasce quando o maço termina de sair (150 ms, o gesto do CSS)', () => {
    expect(INTRO.coinAt).toBe(INTRO.flipAt + 150);
  });

  it('as cartas de dentro abrem antes das de fora, e todas pousam (390 ms) antes de a logo partir', () => {
    const [ace, king, queen, jack] = INTRO.fanAts;
    expect(Math.max(queen, jack)).toBeLessThan(Math.min(ace, king));
    expect(Math.max(...INTRO.fanAts) + 390).toBeLessThan(INTRO.fadeAt);
  });

  it('a logo pronta fica parada um instante antes de partir, e o primeiro item do menu sobe quando ela pousa (300 ms de espera, no CSS)', () => {
    expect(INTRO.fadeAt - (INTRO.letteringAts[1] + INTRO.letteringMs)).toBeGreaterThanOrEqual(200);
    expect(INTRO.landAt - INTRO.menuAt).toBe(300);
  });

  it('o aviso de pular entra aos 0,5 s, nas duas versões', () => {
    expect(INTRO.hintAt).toBe(500);
    expect(INTRO_REDUCED.hintAt).toBe(500);
  });

  it('a passagem do escuro para o menu é um esmaecer só, de pelo menos 300 ms (fotossensibilidade, spec §10.4)', () => {
    expect(INTRO.total - INTRO.fadeAt).toBeGreaterThanOrEqual(300);
    expect(INTRO_REDUCED.total - INTRO_REDUCED.fadeAt).toBeGreaterThanOrEqual(300);
  });

  it('com movimento reduzido é curta: a logo parada e o esmaecer, em menos de 2 s', () => {
    expect(INTRO_REDUCED.total).toBeLessThan(2000);
    expect(INTRO_REDUCED.fadeAt).toBeGreaterThan(INTRO_REDUCED.hintAt);
  });

  it('o pulo esmaece depressa', () => {
    expect(SKIP_FADE_MS).toBeGreaterThan(0);
    expect(SKIP_FADE_MS).toBeLessThanOrEqual(200);
  });
});

describe('a abertura: o plano de cada versão', () => {
  it('a completa toca as quatro cartas, a chamada e as outras pistas, na ordem', () => {
    expect(introPlan(false)).toEqual({ variant: 'completa', hintAt: INTRO.hintAt, fadeAt: INTRO.fadeAt, total: INTRO.total, cues: INTRO_CUES });
    expect(INTRO_CUES[4]).toEqual({ at: INTRO.revealCueAt, cue: 'abertura-titulo' });
    const ats = INTRO_CUES.map(({ at }) => at);
    expect([...ats].sort((a, b) => a - b)).toEqual(ats);
    expect(Math.min(...ats)).toBeGreaterThan(0);
    expect(Math.max(...ats)).toBeLessThan(INTRO.total);
  });

  it('a batida de cada carta cai quando ela encosta, e a de cada linha do letreiro, no golpe dela', () => {
    const hits = INTRO_CUES.filter(({ cue }) => cue === 'pouso').map(({ at }) => at + TABLE_MOTION.dropMs);
    const cards = INTRO.cardDelays.map((delay) => INTRO.themeAt + delay + INTRO.cardLandMs);
    expect(hits).toEqual([...cards, ...INTRO.letteringAts.map((at) => at + INTRO.letteringMs)]);
    // As quatro se calam antes de o maço virar: a cauda da gravação dura 350 ms.
    expect(cards[3]! + 350).toBeLessThan(INTRO.flipAt);
  });

  it('a curta, parada, é muda', () => {
    expect(introPlan(true)).toEqual({
      variant: 'curta',
      hintAt: INTRO_REDUCED.hintAt,
      fadeAt: INTRO_REDUCED.fadeAt,
      total: INTRO_REDUCED.total,
      cues: [],
    });
  });
});

describe('a abertura: o que pula', () => {
  it.each(['Enter', ' ', 'Escape', 'a', 'Z', '5', 'ArrowDown', 'Tab', 'Backspace'])('a tecla %j pula', (name) => {
    expect(skipsIntro(key(name))).toBe(true);
  });

  it.each(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'NumLock', 'ScrollLock', 'Fn', 'OS'])('a tecla de modificador %j sozinha não pula', (name) => {
    expect(skipsIntro(key(name))).toBe(false);
  });

  it('um atalho do navegador ou do sistema não pula (Ctrl+R, Cmd+L, Alt+Tab)', () => {
    expect(skipsIntro(key('r', { ctrlKey: true }))).toBe(false);
    expect(skipsIntro(key('l', { metaKey: true }))).toBe(false);
    expect(skipsIntro(key('Tab', { altKey: true }))).toBe(false);
  });

  it.each(['F5', 'F11', 'F12', 'AudioVolumeUp', 'AudioVolumeMute', 'MediaPlayPause', 'PrintScreen', 'ContextMenu', 'Unidentified', 'Dead', 'Process'])(
    'a tecla %j (função, mídia, sem nome) não pula',
    (name) => {
      expect(skipsIntro(key(name))).toBe(false);
    },
  );

  it('Enter, Espaço e Esc pulam mesmo com o Shift (que não está entre os modificadores de atalho)', () => {
    expect(skipsIntro({ key: 'Enter', ctrlKey: false, metaKey: false, altKey: false })).toBe(true);
  });
});
