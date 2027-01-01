// As marcas do Coringa só com a figura (decisoes.md 2026-11-23 (8) a (10); spec `2026-11-23-cura-placas-historico-design.md` §5): no lugar
// da placa com o nome e a linha, o medalhão (36 px; 44 px no PC) com a figura e os gestos lentos de antes (a cruz da cura que bate, a alma
// da Ressurreição e os gestos dos outros efeitos, `Gesture`; o selo com o número). Ele é um botão: o nome acessível diz o nome e o que a marca faz ("Cura passiva: a sua Defesa que
// cai vira vida"; na Ressurreição, o número visível do selo vai no nome, WCAG 2.5.3). A dica (o mesmo texto, num cartão de papel com
// contorno de tinta e sombra dura) abre ao passar o mouse e ao focar pelo teclado, e vira balão ao clicar ou tocar (`useMarkTip`,
// `ui/tip/TipCard.tsx`); uma por vez (`mark-tip.ts`). Fica escondida do leitor de tela: o nome do botão já diz tudo.
import { useRef, type ReactNode } from 'react';
import type { PlateKind } from '../../model/copy.ts';
import type { EffectMark } from '../../model/effect-copy.ts';
import { useAnim } from '../anim/context.ts';
import { TipCard } from '../tip/TipCard.tsx';
import { useMarkTip } from './useMarkTip.ts';

export type MarkKind = PlateKind | 'mausoleu' | EffectMark;

/**
 * O disco do medalhão, na cor da marca: as fortes (os Absolutos) no ouro. Do tamanho do disco de ouro do ataque de quem lidera
 * (`decisoes.md` 2026-11-23 (11); 24 px no celular, o mínimo de alvo de toque, e 32 px no PC); a cura leva o acabamento dele em verde
 * (`.marca-cura`, no `styles.css`).
 */
const DISK: Record<MarkKind, string> = {
  cura: 'marca-cura',
  res: 'bg-tinta',
  defesa: 'bg-ouro',
  fortaleza: 'bg-tinta',
  ataque: 'bg-ouro',
  roubo: 'marca-roubo',
  reflect: 'bg-tinta',
  mausoleu: 'bg-tinta',
  juizo: 'bg-tinta',
  // Os efeitos: `effects.css`.
  veneno: 'marca-veneno',
  morte: 'marca-morte',
  silencio: 'marca-silencio',
  'gelo-atk': 'marca-gelo',
  'gelo-def': 'marca-gelo',
};

/**
 * Os gestos lentos de cada efeito (pedido do autor, 2026-12-07: todos animados, cada um no sentido dele), a cada ~3 s, só com `translate`,
 * `scale` e `opacity` (`styles.css`):
 * - a Ressurreição: a alma (uma cartinha de papel) sobe do túmulo (`alma`);
 * - o Mausoléu: sobem duas, a numérica de papel e, logo depois, a especial de ouro, o que ele deixa recolher (`alma`, uma atrás da outra);
 * - a Defesa Absoluta: um anel de escudo se abre em volta do medalhão e some (`onda`);
 * - o Ataque Absoluto armado: a espada sobe num golpe curto e solta uma faísca na ponta (`estocada` e `faisca`);
 * - a Fortaleza: uma cartinha desce e assenta no alto da muralha, a carta da frente que fica (`pedra`).
 * - o Roubo de vida: o coração bate e uma gota de sangue entra nele por cima (`cura` e `seiva`);
 * - o Veneno: o coração bate e uma gota roxa escorre dele; a Morte, o Silêncio e o gelo movem a própria figura (`effects.css`).
 * A cura tem a cruz que bate e o "+"; o Reflect, o brilho do espelho da zona. O atraso tira os efeitos de compasso, para não se moverem
 * todos juntos.
 */
const DELAY: Partial<Record<MarkKind, string>> = { res: '0s', mausoleu: '-0.8s', defesa: '-1.6s', ataque: '-2.2s', fortaleza: '-0.4s', roubo: '-1.2s', veneno: '-0.6s' };
const CARD = 'absolute -translate-x-1/2 rounded-[1px] border border-tinta';

function Gesture({ kind }: { kind: MarkKind }) {
  const delay = DELAY[kind];
  const at = (extra = '0s') => ({ animationDelay: `calc(${delay} + ${extra})` });
  switch (kind) {
    case 'res':
      return <span aria-hidden="true" data-gesto="alma" className={`${CARD} left-1/2 top-0.5 h-2.5 w-2 bg-papel`} style={at()} />;
    case 'mausoleu':
      return (
        <>
          <span aria-hidden="true" data-gesto="alma" data-alma="numerica" className={`${CARD} left-[38%] top-0.5 h-2.5 w-2 bg-papel`} style={at()} />
          <span aria-hidden="true" data-gesto="alma" data-alma="especial" className={`${CARD} left-[62%] top-0.5 h-2.5 w-2 bg-ouro`} style={at('0.35s')} />
        </>
      );
    case 'defesa':
      return <span aria-hidden="true" data-gesto="onda" className="pointer-events-none absolute -inset-[3px] rounded-full border-2 border-ouro" style={at()} />;
    case 'ataque':
      return (
        <span aria-hidden="true" data-gesto="faisca" className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rotate-45 border border-tinta bg-ouro" style={at()} />
      );
    case 'roubo':
      return <span aria-hidden="true" data-gesto="seiva" className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-[50%_0_50%_50%] border border-tinta bg-vermelho" style={at()} />;
    case 'veneno':
      return <span aria-hidden="true" data-gesto="seiva" className="absolute -bottom-0.5 left-1/2 size-2 -translate-x-1/2 rounded-[50%_0_50%_50%] border border-tinta bg-[#c08be8]" style={at()} />;
    case 'fortaleza':
      return <span aria-hidden="true" data-gesto="pedra" className={`${CARD} -top-1 left-1/2 h-2 w-2.5 bg-papel`} style={at()} />;
    default:
      return null;
  }
}

export interface MarkFigureProps {
  kind: MarkKind;
  /** Único na mesa (o dono e a marca): a dica aberta é uma só. */
  id: string;
  /** O nome que a dica mostra e o começo do nome acessível ("Cura passiva"; na Ressurreição, com o número: "2 Ressurreições disponíveis"). */
  name: string;
  /** A linha do que a marca faz, do lado de quem a vê (`plateLine`). */
  does: string;
  icon: ReactNode;
  /** O número do selo: as Ressurreições, ou o que falta do efeito. */
  count?: number;
  /** O selo largo, no lugar do número (a porcentagem do Roubo de vida). */
  seal?: string;
  /** Os efeitos ativos do campo: no PC largo eles moram no centro do campo, com o medalhão maior (`--marca`, no `.campo-estado` do `styles.css`). */
  large?: boolean;
}

export function MarkFigure({ kind, id, name, does, icon, count, seal, large = false }: MarkFigureProps) {
  const { reduced } = useAnim();
  const button = useRef<HTMLButtonElement>(null);
  const { open, kind: tip, handlers } = useMarkTip(id, button);

  return (
    <button
      ref={button}
      type="button"
      data-marca={kind}
      data-anima-efeito={reduced ? undefined : kind === 'morte' || kind === 'silencio' ? kind : kind.startsWith('gelo') ? 'gelo' : undefined}
      aria-label={`${name}: ${does}`}
      aria-expanded={open}
      className={`marca-medalhao relative grid size-6 shrink-0 cursor-help place-items-center rounded-full border-2 border-tinta ${large ? 'pc:size-(--marca,2rem)' : 'pc:size-8'} ${DISK[kind]}`}
      {...handlers}
    >
      <span
        aria-hidden="true"
        data-gesto={reduced ? undefined : kind === 'cura' || kind === 'roubo' || kind === 'veneno' ? 'cura' : kind === 'ataque' ? 'estocada' : undefined}
        className="grid place-items-center"
        style={!reduced && kind === 'ataque' ? { animationDelay: DELAY.ataque } : undefined}
      >
        {icon}
      </span>
      {!reduced && kind === 'cura' ? (
        <span aria-hidden="true" data-gesto-mais className="absolute -top-1.5 right-0 font-texto text-[11px] font-extrabold leading-none text-cura">
          +
        </span>
      ) : null}
      {reduced ? null : <Gesture kind={kind} />}
      {count !== undefined ? (
        <span
          aria-hidden="true"
          data-selo
          className="absolute -bottom-1.5 -right-2 grid size-[15px] place-items-center rounded-full border-[1.5px] border-tinta bg-ouro font-texto text-[10px] font-extrabold leading-none tabular-nums text-tinta"
        >
          {count}
        </span>
      ) : null}
      {seal !== undefined ? (
        <span
          aria-hidden="true"
          data-selo
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border-[1.5px] border-tinta bg-papel px-1 font-texto text-[10px] font-extrabold leading-[1.25] tabular-nums text-tinta pc:-bottom-2.5 pc:text-[12px]"
        >
          {seal}
        </span>
      ) : null}
      {open ? <TipCard anchor={button} kind={tip} name={name} text={does} /> : null}
    </button>
  );
}
