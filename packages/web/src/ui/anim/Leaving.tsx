// As cartas que saem da mesa na batida delas (sub-projeto 6 §8, fatia 5, E2 e E5). Sem `AnimatePresence`, a carta que vai ao cemitério sem
// ser a de cima desmonta quando o `state` chega, antes da batida dela: de uma Guarda de 4 K quebrada, só 1 voava. Aqui, antes de o React
// mexer no DOM (`getSnapshotBeforeUpdate`), cada carta que a linha do tempo nova tira da mesa é lida (o lugar e um clone), e a cópia fica no
// lugar dela, na camada dos efeitos, até a batida. Na batida, a cópia voa ao cemitério e some, ou, se a carta quebra (o K da Guarda, o
// alvo da Armadilha e do Sacrifício), racha, treme e estoura em cacos de papel.
//
// - A carta de verdade que estoura e já está na mesa (o topo do cemitério) chega lá sem transição (`instant`, no `Stage`) e fica escondida
//   até o estouro, como a da Ressurreição.
// - As cópias não levam `data-card-id` (o seletor da carta de verdade nunca pega uma), e a camada é `aria-hidden`.
// - Só age quando a linha do tempo muda: o palco redesenha a cada batida, e as cópias não podem nascer de novo a cada desenho.
// - O pulo (`cut`) e o `state` seguinte tiram todas as cópias e devolvem as cartas escondidas. Com movimento reduzido, a cópia fica até a
//   batida e esmaece, sem voo, tremor nem cacos.
// - A carta que sai da fileira (`leaving.curve`, pedido do autor 2026-12-11, "Saída 1 + 3") voa sempre pela cópia, também quando é o topo do
//   cemitério: descola, tomba para a lápide, faz a curva (`model/exit-curve.ts`), assenta achatando um pouco, e no pouso levanta dois grãos de
//   poeira, solta cinco morcegos miúdos e faz o número do cemitério pular. A de verdade chega lá na hora (`instant`), escondida até o fim do
//   assentar, e o topo de antes fica desenhado na lápide até o primeiro pouso. Sem véu nem desfoque (pedido do autor, 2026-12-12).
// - A sua especial que vai da mão à mesa (`run.arrivals`, pedido do autor 2026-12-12) faz o mesmo voo, até a vaga dela: a cópia sai do lugar
//   da carta na mão (`data-chegando`, nunca `data-saindo`), descola, tomba, arqueia e assenta na vaga; a de verdade chega lá na hora
//   (`instant`), escondida até o fim do assentar, e aparece soltando a poeira da mesa. Sem morcegos nem pulo do número.
// - Depois de um Slot da Sorte, o mesmo passo pode tirar cartas da mesa (a barreira do Slot, `model/slot-segments.ts`): cada segmento é um
//   grupo, e o de um segmento ainda fechado só põe as cópias no lugar. Quando ele abre, o grupo se arma, com os tempos contados dali.
// - A numérica que o oponente revela no Equipar dele (`run.reveals`, spec do ritmo de leitura, 2026-12-14) faz a mesma curva, mais rápida
//   (`REVEAL`): a cópia (`data-revelando`) sai do centro da área da mão dele, do tamanho de um verso, e cresce até a vaga, uma carta depois
//   da outra; a de verdade chega lá na hora (`instant`), escondida até o fim do assentar, e aparece soltando a poeira da mesa.
import { Component, type ContextType } from 'react';
import { exitCurveFrames } from '../../model/exit-curve.ts';
import { dustPerCard, REVEAL, ROW_EXIT, shardsPerCard, TABLE_MOTION, type Leaving as LeavingCard } from '../../model/table-motion.ts';
import { takeDropOrigin } from './drop-origin.ts';
import { FxLayerContext } from './FxLayer.tsx';
import type { Run } from './useBeatPlayer.ts';
import { segmentAtMs, type Segment } from '../../model/slot-segments.ts';

export interface LeavingProps {
  run: Run;
  cut: boolean;
  reduced: boolean;
  /** Os segmentos da barreira do Slot e o aberto: as cópias de um segmento ainda fechado ficam paradas no lugar até ele abrir. */
  segments?: readonly Segment[];
  open?: number;
  /** O pulo antes do Slot encerrou a linha do tempo até este instante: as cópias dos segmentos que ele passou saem. */
  skippedBefore?: number;
}

const NO_SEGMENTS: readonly Segment[] = [];

/** O que um segmento armou (as cópias, as cartas escondidas, os timers e os voos): sai junto quando ele é desfeito ou armado de novo. */
interface Group {
  copies: HTMLElement[];
  hidden: HTMLElement[];
  timers: number[];
  moves: (Animation | undefined)[];
}

/** Um lugar e um tamanho na tela. */
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Os tempos de uma curva (ms): descola, voa, assenta. */
interface CurveTiming {
  liftAtMs: number;
  flightMs: number;
  settleMs: number;
}

/** A curva da saída ao cemitério, no passo da corrida (o teto encolhe tudo junto). */
const exitTiming = (pace: number): CurveTiming => ({
  liftAtMs: Math.round(ROW_EXIT.liftAtMs * pace),
  flightMs: Math.round(ROW_EXIT.flightMs * pace),
  settleMs: Math.round(ROW_EXIT.settleMs * pace),
});

interface Snapshot {
  id: string;
  rect: DOMRect;
  clone: HTMLElement;
  leaving: LeavingCard;
}

/** O topo do cemitério antes do `state`: fica desenhado na lápide até a primeira carta em curva pousar. */
interface GraveTop {
  id: string;
  rect: DOMRect;
  clone: HTMLElement;
}

/** A sua especial que vai à mesa em curva: o lugar e o clone dela na mão, antes do `state`. */
interface Arrival {
  id: string;
  rect: DOMRect;
  clone: HTMLElement;
  startMs: number;
}

/** De onde sai a numérica revelada do oponente: a área da mão dele e a largura de um verso, antes do `state`. */
interface RevealFrom {
  hand: DOMRect;
  backWidth: number | null;
}

interface Snapshots {
  cards: Snapshot[];
  graveTop: GraveTop | null;
  arrivals: Arrival[];
  revealFrom: RevealFrom | null;
}

/** A carta de verdade no palco, nunca o fantasma do arrasto (ele é um clone com o mesmo `data-card-id`). */
export function realCard(stage: HTMLElement, id: string): HTMLElement | null {
  for (const el of stage.querySelectorAll<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`)) if (el.closest('[data-fantasma]') === null) return el;
  return null;
}

/** O traço da rachadura, o mesmo que a carta mostrava (viewBox 40 × 56). */
const CRACK_PATH = 'M22 0 L15 15 L26 24 L12 38 L21 56';
const SVG = 'http://www.w3.org/2000/svg';

function crackOver(copy: HTMLElement): void {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 40 56');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('data-rachadura', '');
  svg.setAttribute('class', 'pointer-events-none absolute inset-0 size-full');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', CRACK_PATH);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'var(--color-tinta)');
  path.setAttribute('stroke-width', '3.5');
  path.setAttribute('stroke-linejoin', 'miter');
  svg.appendChild(path);
  copy.appendChild(svg);
}

/** O clone vira cópia: sem os ids da carta de verdade, sem o que o Motion deixou no estilo, preso ao lugar antigo na camada. */
export function asCopy(clone: HTMLElement, id: string, rect: Box, layer: DOMRect, mark: 'saindo' | 'chegando' | 'revelando' | 'golpeando' = 'saindo'): HTMLElement {
  for (const el of [clone, ...clone.querySelectorAll<HTMLElement>('[data-card-id]')]) el.removeAttribute('data-card-id');
  // O clone de uma carta ainda escondida (o topo do cemitério de um voo anterior) levaria a marca, e a regra `!important` a esconderia.
  for (const el of [clone, ...clone.querySelectorAll<HTMLElement>('[data-saindo-escondida], [data-chegando-escondida]')]) {
    el.removeAttribute('data-saindo-escondida');
    el.removeAttribute('data-chegando-escondida');
  }
  // A que cruza a mesa no golpe pode ser o clone da cópia parada da que sai (`StrikeFlight`): a marca dela não vai junto.
  clone.removeAttribute('data-saindo');
  clone.removeAttribute('data-saindo-id');
  clone.removeAttribute('id');
  clone.removeAttribute('tabindex');
  // A chegada e a revelação levam a marca delas: o momento e os testes procuram `data-saindo-id` nas cartas que vão ao cemitério.
  clone.setAttribute(`data-${mark}`, '');
  clone.setAttribute(`data-${mark}-id`, id);
  clone.setAttribute('aria-hidden', 'true');
  // A cópia de uma carta da mão é um botão: `inert` a tira do Tab (escondida do leitor de tela, ela não pode receber foco).
  clone.setAttribute('inert', '');
  const style = clone.style;
  style.position = 'absolute';
  style.margin = '0';
  style.left = `${rect.left - layer.left}px`;
  style.top = `${rect.top - layer.top}px`;
  // A largura explícita: a carta de campo usa `w-full`, e solta na camada ela encolheria até o conteúdo (achado da fatia 4b).
  style.width = `${rect.width}px`;
  style.height = `${rect.height}px`;
  style.transform = 'none';
  style.translate = 'none';
  style.scale = 'none';
  style.opacity = '1';
  style.visibility = 'visible';
  return clone;
}

/** A poeira da lápide: quantos grãos, e por quanto tempo sobem (o `poeira-lapide` do `styles.css` dura o mesmo). */
const DUST_GRAINS = 5;
const DUST_MS = 480;
/** A poeira da carta que pousa em curva é mais miúda (o quadro "Saída final"): dois grãos. */
const CURVE_DUST_GRAINS = 2;
/** Os morcegos de um pouso partem um depois do outro. */
const BAT_STAGGER_MS = 32;
/** O pulo do número do cemitério no pouso. */
const COUNT_POP_MS = 256;
/** O morcego, 12 × 7: tinta, com o contorno de papel que o separa do feltro escuro. */
const BAT_PATH = 'M0 3.2Q2.2 0 4 2.2 5 1.2 6 2.4 7 1.2 8 2.2 9.8 0 12 3.2 9.4 3.4 8.2 5.6 7.1 4.3 6 5.8 4.9 4.3 3.8 5.6 2.6 3.4 0 3.2Z';

export class Leaving extends Component<LeavingProps> {
  static contextType = FxLayerContext;
  declare context: ContextType<typeof FxLayerContext>;

  /** Os grupos por segmento; `g` é o que se arma agora, `shift` o `originMs` dele e `parked` se ele só põe as cópias no lugar. */
  private groups = new Map<number, Group>();
  private g: Group = { copies: [], hidden: [], timers: [], moves: [] };
  private shift = 0;
  private parked = false;
  /** Os grupos já armados de verdade, e as medidas do `state` (os de depois de um Slot se armam com elas quando o segmento abre). */
  private armed = new Set<number>();
  private snapshots: Snapshots | null = null;

  /** O palco: a carta de verdade se procura nele. */
  private stage(): HTMLElement | null {
    return this.context.layer()?.parentElement ?? null;
  }

  getSnapshotBeforeUpdate(prev: LeavingProps): Snapshots | null {
    const { run } = this.props;
    if (prev.run === run || (run.leaving.size === 0 && run.arrivals.size === 0 && run.reveals.size === 0)) return null;
    const stage = this.stage();
    if (stage === null) return null;
    const cards: Snapshot[] = [];
    for (const [id, leaving] of run.leaving) {
      const el = realCard(stage, id);
      if (el === null) continue;
      cards.push({ id, rect: el.getBoundingClientRect(), clone: el.cloneNode(true) as HTMLElement, leaving });
    }
    const arrivals: Arrival[] = [];
    for (const [id, startMs] of run.arrivals) {
      const el = realCard(stage, id);
      if (el === null) continue;
      // Solta por arrasto, ela parte de onde o fantasma ficou, e não da vaga da mão (`drop-origin.ts`).
      const rect = takeDropOrigin(id) ?? el.getBoundingClientRect();
      arrivals.push({ id, rect, clone: el.cloneNode(true) as HTMLElement, startMs });
    }
    const top = cards.some((card) => card.leaving.curve) ? stage.querySelector<HTMLElement>('[data-cemiterio] [data-card-id]') : null;
    const topId = top?.getAttribute('data-card-id') ?? null;
    const graveTop = top && topId !== null && !this.props.run.leaving.has(topId)
      ? { id: topId, rect: top.getBoundingClientRect(), clone: top.cloneNode(true) as HTMLElement }
      : null;
    // A área da mão do oponente, de onde sai a revelação: medida antes do `state`, como as outras.
    const other = run.state?.view.me === 'p2' ? 'p1' : 'p2';
    const hand = run.reveals.size > 0 ? stage.querySelector<HTMLElement>(`[data-area-mao="${other}"]`) : null;
    const revealFrom = hand === null ? null : { hand: hand.getBoundingClientRect(), backWidth: hand.querySelector('[data-verso]')?.getBoundingClientRect().width ?? null };
    return { cards, graveTop, arrivals, revealFrom };
  }

  componentDidUpdate(prev: LeavingProps, _state: unknown, snapshots: Snapshots | null): void {
    const { run, cut, segments = NO_SEGMENTS, open = 0, skippedBefore = 0 } = this.props;
    if (prev.run !== run || (cut && !prev.cut)) {
      this.clear();
      this.snapshots = null;
    }
    if (cut) return;
    if (snapshots !== null) {
      this.snapshots = snapshots;
      // Cada segmento é um grupo. Os já abertos se armam agora; os de depois de um Slot ficam estacionados (as cópias paradas no lugar, as
      // cartas de verdade escondidas) até o segmento abrir. Sem Slot, um grupo só, armado agora, como sempre.
      const count = Math.max(1, segments.length);
      for (let s = 0; s < count; s++) this.arm(snapshots, s, s > open, false);
      return;
    }
    if (prev.run !== run || this.snapshots === null) return;
    // O pulo antes do Slot encerra os grupos dos segmentos que ele passou: as cópias saem e as cartas aparecem.
    if (skippedBefore > (prev.skippedBefore ?? 0)) {
      segments.forEach((segment, s) => {
        const group = this.groups.get(s);
        if (segment.originMs < skippedBefore && group !== undefined) this.clearGroup(group);
      });
    }
    // Um segmento abriu: o grupo dele se arma de novo, com o tempo contado daqui.
    for (let s = (prev.open ?? 0) + 1; s <= open; s++) {
      if (this.armed.has(s)) continue;
      const group = this.groups.get(s);
      if (group !== undefined) this.clearGroup(group);
      this.arm(this.snapshots, s, false, true);
    }
  }

  /**
   * Arma o grupo do segmento `s`: as cópias das cartas que saem, chegam ou se revelam nele, com os tempos vistos do segmento. Estacionado,
   * só põe as cópias no lugar. `fresh` tira clones novos dos guardados: o grupo estacionado já usou os dele.
   */
  private arm(snapshots: Snapshots, s: number, parked: boolean, fresh: boolean): void {
    const layer = this.context.layer();
    const stage = this.stage();
    if (layer === null || stage === null) return;
    const segments = this.props.segments ?? NO_SEGMENTS;
    const mine = (ms: number) => segments.length <= 1 || segmentAtMs(segments, ms) === s;
    const take = (clone: HTMLElement) => (fresh || parked ? (clone.cloneNode(true) as HTMLElement) : clone);
    const group: Group = this.groups.get(s) ?? { copies: [], hidden: [], timers: [], moves: [] };
    this.groups.set(s, group);
    if (!parked) this.armed.add(s);
    this.g = group;
    this.parked = parked;
    this.shift = segments[s]?.originMs ?? 0;
    try {
      const layerBox = layer.getBoundingClientRect();
      const arrivals = snapshots.arrivals.filter(({ startMs }) => mine(startMs)).map((arrival) => ({ ...arrival, clone: take(arrival.clone) }));
      this.arrive(arrivals, stage, layer, layerBox);
      const reveals = new Map([...this.props.run.reveals].filter(([, startMs]) => mine(startMs)));
      this.revealFlights(snapshots.revealFrom, reveals, stage, layer, layerBox);
      const snapshot = snapshots.cards.filter(({ leaving }) => mine(leaving.startMs));
      if (snapshot.length === 0) return;
      const grave = stage.querySelector('[data-cemiterio]')?.getBoundingClientRect() ?? null;
      const shattering = new Map<number, number>();
      for (const { leaving } of snapshot) if (leaving.shatter) shattering.set(leaving.startMs, (shattering.get(leaving.startMs) ?? 0) + 1);
      // A carta que chega ao cemitério levanta poeira no pé da lápide (bloco D dos pontos do playtest, ponto 14): uma vez por batida de
      // saída, na chegada do voo. As que estouram em cacos não voam, e com movimento reduzido não há poeira.
      if (grave !== null && !this.props.reduced) {
        const arrivalsAt = new Set<number>();
        for (const { leaving } of snapshot) if (!leaving.shatter && !leaving.curve) arrivalsAt.add(leaving.startMs + TABLE_MOTION.exitMs);
        for (const atMs of arrivalsAt) this.dust(grave, layerBox, atMs, DUST_GRAINS);
      }
      // Onde a carta em curva pousa: a carta do topo da lápide (a de verdade, que já chegou lá escondida), ou o meio da lápide.
      const pile = stage.querySelector<HTMLElement>('[data-cemiterio] [data-card-id]')?.getBoundingClientRect() ?? null;
      const curving = this.props.reduced ? [] : snapshot.filter(({ leaving }) => leaving.curve !== undefined);
      if (curving.length > 0) {
        const landings = [...new Set(curving.map(({ leaving }) => this.landsAt(leaving)))];
        // O topo de antes fica com o grupo da primeira carta em curva do passo.
        const first = Math.min(...snapshots.cards.filter(({ leaving }) => leaving.curve !== undefined).map(({ leaving }) => leaving.startMs));
        const graveTop = mine(first) ? snapshots.graveTop : null;
        if (graveTop && pile !== null) this.keepGraveTop({ ...graveTop, clone: take(graveTop.clone) }, layerBox, Math.min(...landings));
        for (const atMs of landings) this.landing(grave ?? pile, pile, layerBox, atMs, stage);
      }
      for (const { id, rect, clone, leaving } of snapshot) {
        const real = stage.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`);
        // A que segue na mesa sem quebrar nem fazer a curva (o topo do cemitério) voa pelo `layoutId`: não precisa de cópia.
        if (real !== null && !leaving.shatter && !leaving.curve) continue;
        const copy = asCopy(take(clone), id, rect, layerBox);
        layer.appendChild(copy);
        this.g.copies.push(copy);
        if (real !== null) {
          // O atributo segura a carta escondida: o Motion devolve o `visibility` do topo do cemitério (o layoutId dele) logo depois.
          real.style.visibility = 'hidden';
          real.setAttribute('data-saindo-escondida', '');
          this.g.hidden.push(real);
        }
        if (leaving.shatter) this.shatter(copy, real, leaving.startMs, shattering.get(leaving.startMs) ?? 1);
        else if (leaving.curve && !this.props.reduced) this.curve(copy, real, rect, pile ?? grave, leaving.startMs, exitTiming(leaving.curve.pace));
        else this.exit(copy, rect, grave, leaving.startMs, this.props.run.recoils.has(id), real);
      }
    } finally {
      this.parked = false;
      this.shift = 0;
    }
  }

  componentWillUnmount(): void {
    this.clear();
  }

  /** O instante `ms` da linha do tempo visto do segmento do grupo que se arma (`localMs`): sem Slot, o mesmo. */
  private t(ms: number): number {
    return ms - this.shift;
  }

  /** Agenda `action` no instante `ms` da linha do tempo. Num grupo estacionado, nada: ele se arma quando o segmento dele abrir. */
  private at(ms: number, action: () => void): void {
    if (this.parked) return;
    this.g.timers.push(window.setTimeout(action, this.t(ms)));
  }

  /** Anima `el` com o atraso `options.delay` (um instante da linha do tempo). Num grupo estacionado, a cópia fica parada no lugar. */
  private move(el: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions & { delay: number }): void {
    if (this.parked) return;
    this.g.moves.push(el?.animate?.(frames, { ...options, delay: this.t(options.delay) }));
  }

  private gone(copy: HTMLElement): void {
    copy.remove();
    for (const group of this.groups.values()) group.copies = group.copies.filter((other) => other !== copy);
  }

  /** A carta de verdade escondida volta a aparecer. */
  private reveal(real: HTMLElement | null): void {
    if (real === null) return;
    real.style.visibility = '';
    real.removeAttribute('data-saindo-escondida');
    real.removeAttribute('data-chegando-escondida');
    for (const group of this.groups.values()) group.hidden = group.hidden.filter((el) => el !== real);
  }

  /** Quando a carta em curva toca a pilha (o fim do voo), com o passo da corrida. */
  private landsAt(leaving: LeavingCard): number {
    const pace = leaving.curve?.pace ?? 1;
    return leaving.startMs + Math.round((ROW_EXIT.liftAtMs + ROW_EXIT.flightMs) * pace);
  }

  /** O topo de antes segue desenhado na lápide (a de verdade já é a carta que chega, escondida) até o primeiro pouso. */
  private keepGraveTop({ id, rect, clone }: GraveTop, layer: DOMRect, untilMs: number): void {
    const copy = asCopy(clone, id, rect, layer);
    copy.removeAttribute('data-saindo');
    copy.removeAttribute('data-saindo-id');
    copy.setAttribute('data-cemiterio-antes', '');
    const host = this.context.layer();
    if (host === null) return;
    host.insertBefore(copy, host.firstChild);
    this.g.copies.push(copy);
    this.at(untilMs, () => this.gone(copy));
  }

  /** O pouso de uma carta em curva: dois grãos de poeira no pé da lápide, cinco morcegos que sobem do topo da pilha e o pulo do número. */
  private landing(grave: DOMRect | null, pile: DOMRect | null, layer: DOMRect, atMs: number, stage: HTMLElement): void {
    if (grave !== null) this.dust(grave, layer, atMs, CURVE_DUST_GRAINS);
    const from = pile ?? grave;
    if (from !== null) this.bats(from, layer, atMs);
    const count = stage.querySelector<HTMLElement>('[data-cemiterio] [data-numero]');
    this.move(count, [{ scale: '1' }, { scale: '1.45', color: 'var(--color-ouro)', offset: 0.4 }, { scale: '1' }], {
      duration: COUNT_POP_MS,
      delay: atMs,
      easing: 'ease-out',
    });
  }

  /** Os morcegos miúdos (o desenho e o voo em leque são do `styles.css`), um a cada `BAT_STAGGER_MS`, e saem da página ao fim. */
  private bats(from: DOMRect, layer: DOMRect, atMs: number): void {
    const host = this.context.layer();
    if (host === null || this.parked) return;
    const left = from.left + from.width / 2 - layer.left - 5;
    const top = from.top - layer.top;
    const flock: HTMLElement[] = [];
    for (let i = 0; i < ROW_EXIT.bats; i += 1) {
      const bat = document.createElement('span');
      bat.setAttribute('data-morcego', '');
      bat.setAttribute('aria-hidden', 'true');
      bat.className = `morcego morcego-${i + 1}`;
      bat.style.left = `${left.toFixed(1)}px`;
      bat.style.top = `${top.toFixed(1)}px`;
      bat.style.setProperty('--morcego-atraso', `${Math.round(this.t(atMs + BAT_STAGGER_MS * i))}ms`);
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '0 0 12 7');
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', BAT_PATH);
      svg.appendChild(path);
      bat.appendChild(svg);
      host.appendChild(bat);
      this.g.copies.push(bat);
      flock.push(bat);
    }
    this.at(atMs + BAT_STAGGER_MS * (ROW_EXIT.bats - 1) + ROW_EXIT.batMs, () => flock.forEach((bat) => this.gone(bat)));
  }

  /**
   * A carta que sai da fileira: descola e voa em curva até a pilha (`target`), tombando para a lápide, e assenta achatando um pouco; a de
   * verdade aparece no fim do assentar. Os tempos são os do quadro aprovado, vezes o passo da corrida (o teto encolhe tudo junto).
   */
  private curve(copy: HTMLElement, real: HTMLElement | null, from: Box, target: Box | null, startMs: number, timing: CurveTiming, onSettled?: () => void, startScale = 1): void {
    const dx = target ? target.left + target.width / 2 - (from.left + from.width / 2) : 0;
    const dy = target ? target.top + target.height / 2 - (from.top + from.height / 2) : 24;
    const endScale = target && from.width > 0 ? target.width / from.width : 1;
    const { flightMs, settleMs } = timing;
    const flyAt = startMs + timing.liftAtMs;
    const landAt = flyAt + flightMs;
    copy.style.zIndex = '1';
    // A cópia espera a partida no tamanho de partida (a revelação sai pequena, do tamanho de um verso).
    if (startScale !== 1) copy.style.transform = `scale(${startScale.toFixed(3)})`;
    this.move(copy, exitCurveFrames(dx, dy, endScale, startScale), { duration: flightMs, delay: flyAt, easing: 'linear', fill: 'forwards' });
    const at = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    this.move(
      copy,
      [{ transform: `${at} scale(${(endScale * 1.06).toFixed(3)}, ${(endScale * 0.9).toFixed(3)})` }, { transform: `${at} scale(${endScale.toFixed(3)})` }],
      { duration: settleMs, delay: landAt, easing: 'ease-out', fill: 'forwards' },
    );
    this.at(landAt + settleMs, () => {
      this.gone(copy);
      this.reveal(real);
      onSettled?.();
    });
  }

  /**
   * A sua especial que vai à mesa em curva (2026-12-12): a cópia sai do lugar da mão e faz a curva até a vaga, onde a de verdade já está,
   * escondida; no fim do assentar, ela aparece soltando a poeira da mesa (`dustPerCard` das que pousam juntas). Com movimento reduzido não
   * há chegadas (`run.arrivals` vem vazio).
   */
  private arrive(arrivals: Arrival[], stage: HTMLElement, layer: HTMLElement, layerBox: DOMRect): void {
    if (arrivals.length === 0) return;
    const together = new Map<number, number>();
    for (const { startMs } of arrivals) together.set(startMs, (together.get(startMs) ?? 0) + 1);
    for (const { id, rect, clone, startMs } of arrivals) {
      const real = realCard(stage, id);
      if (real === null) continue;
      const copy = asCopy(clone, id, rect, layerBox, 'chegando');
      layer.appendChild(copy);
      this.g.copies.push(copy);
      real.style.visibility = 'hidden';
      real.setAttribute('data-chegando-escondida', '');
      this.g.hidden.push(real);
      const dust = dustPerCard(together.get(startMs) ?? 1);
      this.curve(copy, real, rect, real.getBoundingClientRect(), startMs, exitTiming(1), () => this.context.burst('dust', real, dust));
    }
  }

  /**
   * As numéricas que o oponente revela no Equipar dele (2026-12-14): cada cópia sai do centro da área da mão dele, do tamanho de um verso, e
   * faz a curva até a vaga, onde a de verdade já está, escondida; no fim do assentar, ela aparece soltando a poeira da mesa. Com movimento
   * reduzido não há revelações (`run.reveals` vem vazio).
   */
  private revealFlights(from: RevealFrom | null, reveals: ReadonlyMap<string, number>, stage: HTMLElement, layer: HTMLElement, layerBox: DOMRect): void {
    if (from === null || reveals.size === 0) return;
    const dust = dustPerCard(reveals.size);
    for (const [id, startMs] of reveals) {
      const real = realCard(stage, id);
      if (real === null) continue;
      const rect = real.getBoundingClientRect();
      // Do tamanho da carta, centrada na área da mão: a escala de partida a faz do tamanho de um verso.
      const origin: Box = { left: from.hand.left + from.hand.width / 2 - rect.width / 2, top: from.hand.top + from.hand.height / 2 - rect.height / 2, width: rect.width, height: rect.height };
      const startScale = from.backWidth !== null && from.backWidth > 0 && rect.width > 0 ? from.backWidth / rect.width : 1;
      const copy = asCopy(real.cloneNode(true) as HTMLElement, id, origin, layerBox, 'revelando');
      // De face, ela só aparece na hora dela: antes, a área da mão do oponente não mostra o valor da carta.
      copy.style.opacity = '0';
      this.at(startMs, () => {
        copy.style.opacity = '1';
      });
      layer.appendChild(copy);
      this.g.copies.push(copy);
      real.style.visibility = 'hidden';
      real.setAttribute('data-chegando-escondida', '');
      this.g.hidden.push(real);
      this.curve(copy, real, origin, rect, startMs, REVEAL, () => this.context.burst('dust', real, dust), startScale);
    }
  }

  /** Grãos de poeira sobem do pé da lápide na chegada da carta (o desenho e o tempo são do `styles.css`), e saem da página ao fim. */
  private dust(grave: DOMRect, layer: DOMRect, atMs: number, grains: number): void {
    if (this.parked) return;
    const puff = document.createElement('span');
    puff.setAttribute('data-poeira', '');
    puff.setAttribute('aria-hidden', 'true');
    puff.className = 'lapide-poeira';
    puff.style.left = `${(grave.left - layer.left).toFixed(1)}px`;
    puff.style.top = `${(grave.bottom - layer.top).toFixed(1)}px`;
    puff.style.width = `${grave.width.toFixed(1)}px`;
    puff.style.setProperty('--poeira-atraso', `${Math.round(this.t(atMs))}ms`);
    for (let i = 0; i < grains; i += 1) puff.appendChild(document.createElement('span'));
    this.context.layer()?.appendChild(puff);
    this.g.copies.push(puff);
    this.at(atMs + DUST_MS, () => this.gone(puff));
  }

  /** A cópia voa ao centro do cemitério, encolhendo e apagando; a sua, da mão, recua antes. */
  private exit(copy: HTMLElement, from: DOMRect, grave: DOMRect | null, startMs: number, recoil: boolean, real: HTMLElement | null): void {
    const { exitMs, recoilMs, recoilPx } = TABLE_MOTION;
    if (this.props.reduced) {
      this.move(copy, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: startMs, fill: 'forwards' });
      this.at(startMs + 200, () => {
        this.gone(copy);
        // A carta em curva que é o topo do cemitério ficou escondida: com movimento reduzido, ela aparece quando a cópia some.
        this.reveal(real);
      });
      return;
    }
    let delay = startMs;
    if (recoil) {
      this.move(copy, [{ translate: '0 0' }, { translate: `0 ${recoilPx}px` }, { translate: '0 0' }], { duration: recoilMs, delay, easing: 'ease-in-out' });
      delay += recoilMs;
    }
    const dx = grave ? grave.left + grave.width / 2 - (from.left + from.width / 2) : 0;
    const dy = grave ? grave.top + grave.height / 2 - (from.top + from.height / 2) : 24;
    this.move(
      copy,
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.5)`, opacity: 0 },
      ],
      { duration: exitMs, delay, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' },
    );
    this.at(delay + exitMs, () => this.gone(copy));
  }

  /** A cópia racha, treme e estoura em cacos; a carta de verdade (o topo do cemitério) aparece no estouro. */
  private shatter(copy: HTMLElement, real: HTMLElement | null, startMs: number, together: number): void {
    const { crackShakeMs } = TABLE_MOTION;
    const reveal = () => this.reveal(real);
    this.at(startMs, () => crackOver(copy));
    if (this.props.reduced) {
      this.move(copy, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: startMs, fill: 'forwards' });
      this.at(startMs + 200, () => {
        this.gone(copy);
        reveal();
      });
      return;
    }
    this.move(copy, [{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '4deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '0deg' }], {
      duration: crackShakeMs,
      delay: startMs,
    });
    this.at(startMs + crackShakeMs, () => {
      this.context.burst('shards', copy, shardsPerCard(together));
      this.gone(copy);
      reveal();
    });
  }

  /** Desfaz um grupo: os timers, os voos, as cópias, e as cartas escondidas voltam. */
  private clearGroup(group: Group): void {
    group.timers.forEach((timer) => window.clearTimeout(timer));
    group.timers = [];
    group.moves.forEach((move) => move?.cancel());
    group.moves = [];
    group.copies.forEach((copy) => copy.remove());
    group.copies = [];
    group.hidden.forEach((el) => {
      el.style.visibility = '';
      el.removeAttribute('data-saindo-escondida');
      el.removeAttribute('data-chegando-escondida');
    });
    group.hidden = [];
  }

  private clear(): void {
    for (const group of this.groups.values()) this.clearGroup(group);
    this.groups.clear();
    this.armed.clear();
  }

  render(): null {
    return null;
  }
}
