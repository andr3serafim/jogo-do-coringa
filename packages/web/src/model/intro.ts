// A abertura do jogo (decisoes.md 2026-11-16 (5); sem a logo LUSACAN desde 2026-11-19 (6)): a intro do jogo, até o menu. Desde 2027-01-01 o maço
// vira a moeda da logo, e a logo pousa no lugar dela no Início (spec 2027-01-01-final-da-abertura-design.md). Puro: só os
// tempos, as pistas de som e a regra do que pula. O componente (`ui/intro/Intro.tsx`) entrega estes números ao CSS como variáveis, e o
// sintetizador os usa para pôr o impacto no instante certo: quem muda o ritmo da abertura muda aqui, e só aqui.
import type { Cue } from './sound.ts';

/**
 * Os instantes da abertura completa, em ms desde que ela aparece. Antes dela, a capa escura cobre o tempo de o pedaço dela chegar
 * (`intro-loader.ts`, ~0,1 a 0,5 s), e a pessoa vê as duas como uma coisa só.
 */
export const INTRO = {
  /** O aviso de pular. */
  hintAt: 500,
  /** A primeira carta sobe (um respiro depois da capa escura). */
  themeAt: 150,
  /** O atraso de cada uma das quatro cartas depois de `themeAt`: cada intervalo é menor que o anterior. */
  cardDelays: [0, 170, 310, 420],
  /** Quanto cada carta leva para subir até o leque. */
  cardRiseMs: 420,
  /** Quando ela encosta no lugar, a partir do começo da subida: a curva do CSS chega lá na metade do tempo, e o resto é a mola. */
  cardLandMs: 200,
  /** As cartas se juntam no centro. */
  gatherAt: 1000,
  /** O maço vira e some de perfil. */
  flipAt: 1300,
  /** A moeda nasce de perfil, da altura do maço, quando ele termina de sair (o gesto de 150 ms do CSS), e gira. */
  coinAt: 1450,
  /** A moeda pousa de frente e o Coringa salta dela; a chamada do som cai aqui (2026-11-26 (4)). */
  revealAt: 1900,
  /** A pista da chamada: a subida começa aqui, 300 ms antes do pouso. */
  revealCueAt: 1600,
  /** As quatro cartas abrem de trás da moeda, na ordem do leque (A, K, Q, J): as de dentro antes das de fora. */
  fanAts: [2095, 2130, 2010, 2045],
  /** As duas linhas do letreiro batem. */
  letteringAts: [2300, 2410],
  /** Quanto o golpe de cada linha leva até encostar. */
  letteringMs: 110,
  /** O escuro começa a sumir, e a logo vai para o lugar dela no menu. */
  fadeAt: 2740,
  /** O menu começa a entrar. O primeiro item espera 300 ms (`menu.css`): ele sobe quando a logo pousa. */
  menuAt: 2920,
  /** A logo está no lugar: a do menu aparece por baixo (140 ms, `menu.css`), e a da abertura se desfaz em cima dela. */
  landAt: 3220,
  /** O menu. */
  total: 3420,
} as const;

/** A versão curta, com movimento reduzido (o sistema ou o menu do jogo): a logo parada, já no lugar dela, um esmaecer na entrada e outro na saída, sem som. */
export const INTRO_REDUCED = {
  hintAt: 500,
  fadeAt: 1400,
  total: 1800,
} as const;

/** Quanto leva o esmaecer de quem pulou. */
export const SKIP_FADE_MS = 150;

/** O `pouso` bate `TABLE_MOTION.dropMs` depois de começar: quem o chama começa antes, para ele cair no golpe. */
const dropCue = (hitAt: number) => ({ at: hitAt - 220, cue: 'pouso' }) as const;

/**
 * As pistas de som da completa, todas do jogo. As quatro cartas do começo soam como as que o Equipar distribui, uma batida em cada uma, quando
 * encosta. A carta do leque soa uma vez por par.
 */
export const INTRO_CUES: readonly { at: number; cue: Cue }[] = [
  ...INTRO.cardDelays.map((delay) => dropCue(INTRO.themeAt + delay + INTRO.cardLandMs)),
  { at: INTRO.revealCueAt, cue: 'abertura-titulo' },
  { at: INTRO.fanAts[2], cue: 'carta' },
  { at: INTRO.revealAt + 180, cue: 'guizos' },
  { at: INTRO.fanAts[0], cue: 'carta' },
  ...INTRO.letteringAts.map((at) => dropCue(at + INTRO.letteringMs)),
  { at: INTRO.menuAt, cue: 'peleja-pano' },
];

/** Como o Início chega de baixo da abertura: `menuArrival` no `App`, `data-chegada` no CSS do menu. */
export type MenuArrival =
  /** Coberto: nada dele entra ainda, e a logo está escondida. */
  | 'espera'
  /** As peças entram; a logo segue escondida, porque é a da abertura que está a caminho. */
  | 'sobe'
  /** A logo da abertura pousou: a do menu aparece no mesmo lugar. */
  | 'pousou'
  /** Sem a passagem (pulou, movimento reduzido, a abertura não chegou): tudo já no lugar. */
  | 'pronto';

export interface IntroPlan {
  variant: 'completa' | 'curta';
  hintAt: number;
  /** A partir daqui a abertura já esmaece para o menu. */
  fadeAt: number;
  total: number;
  /** As pistas de som, cada uma no instante dela. */
  cues: readonly { at: number; cue: Cue }[];
}

/** O que a abertura faz no tempo, na versão completa ou na curta (`reduced`). */
export function introPlan(reduced: boolean): IntroPlan {
  if (reduced) {
    return {
      variant: 'curta',
      hintAt: INTRO_REDUCED.hintAt,
      fadeAt: INTRO_REDUCED.fadeAt,
      total: INTRO_REDUCED.total,
      cues: [],
    };
  }
  return {
    variant: 'completa',
    hintAt: INTRO.hintAt,
    fadeAt: INTRO.fadeAt,
    total: INTRO.total,
    cues: INTRO_CUES,
  };
}

/** O que a regra do pulo lê de um `KeyboardEvent`. */
export interface IntroKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/** As teclas que não são "qualquer tecla": as de modificador e de trava, e as que o teclado manda sem a pessoa escolher (IME, tecla morta). */
const QUIET_KEYS: ReadonlySet<string> = new Set([
  'Shift',
  'Control',
  'Alt',
  'AltGraph',
  'Meta',
  'OS',
  'Fn',
  'FnLock',
  'Hyper',
  'Super',
  'Symbol',
  'SymbolLock',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'ContextMenu',
  'PrintScreen',
  'Pause',
  'Unidentified',
  'Dead',
  'Process',
]);

/** As teclas de função (F1 a F24) e as de mídia e de sistema do teclado (volume, brilho, lançar um programa…). */
const SYSTEM_KEY = /^(F\d{1,2}|Audio|Media|Brightness|Launch|Browser|Power|Sleep|WakeUp|Eject)/;

/**
 * `true` se a tecla pula a abertura. "Qualquer tecla" pula, menos o que a pessoa aperta para outra coisa: um atalho do navegador ou do
 * sistema (com Ctrl, Cmd ou Alt: recarregar, trocar de aba, de janela), uma tecla de modificador sozinha, as de função (F5, F11,
 * F12) e as de mídia.
 */
export function skipsIntro({ key, ctrlKey, metaKey, altKey }: IntroKey): boolean {
  if (ctrlKey || metaKey || altKey) return false;
  return !QUIET_KEYS.has(key) && !SYSTEM_KEY.test(key);
}
