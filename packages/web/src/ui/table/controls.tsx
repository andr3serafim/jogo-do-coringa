// Peças de controle que a barra de ação e os painéis das fases (Equipar, ordem, reação) dividem. Desde o bloco D dos pontos do playtest
// (ponto 5, spec do playtest §6.1) são carimbos de madeira (`.carimbo`, no `styles.css`): borda grossa de tinta, sombra dura da cor da
// madeira (a barra é de tinta) e, no toque, o carimbo afunda. O pequeno é de papel, com texto (alvos e opções de jogada); os botões de jogada
// são quadrados só com a figura, todos do mesmo tamanho (`TileButton`, decisoes.md 2026-11-28 (5)). Alvo de toque ≥ 44 px (spec §3.2).
import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import type { Notice } from '../../model/session.ts';

const OFF = 'disabled:cursor-wait disabled:opacity-60';

/** O carimbo pequeno, de papel: as opções de jogada e os alvos. Sem o grão: leva prévias e contas (spec §10.7). */
export const SECONDARY = `carimbo carimbo-papel min-h-11 px-3.5 py-1.5 text-left text-[15px] font-bold ${OFF}`;

/**
 * O botão de jogada (decisoes.md 2026-11-28 (5)): um quadrado só com a figura, sempre do mesmo tamanho (`.carimbo-botao`), empilhado ou em
 * linha. A cor da face é o que distingue os botões: vermelho (Atacar), tinta (as jogadas especiais), ouro (Confirmar e a escolha principal) e
 * papel (o resto). O texto não aparece: o nome (e o detalhe, se houver: a prévia do Atacar, o que sai da mão) fica em `span` `sr-only`, que dão
 * o nome acessível pelo `aria-labelledby` (WCAG 2.5.3: o nome é o mesmo de quando o texto era visível), e na dica do mouse (`title`).
 */
const TILE = `carimbo carimbo-grande carimbo-botao ${OFF}`;
const TILE_TONE = { ataque: 'carimbo-atacar', especial: 'carimbo-tinta', ouro: 'carimbo-ouro', papel: 'carimbo-papel' } as const;
export type TileTone = keyof typeof TILE_TONE;

/** O desenho dentro do botão quadrado (cabe nos 58 px de dentro do carimbo do celular e nos 66 px do PC). */
export const MAIN_ICON = 'size-10 pc:size-11 flex-none';

export function TileButton({
  tone,
  icon,
  label,
  detail,
  wide = false,
  className = '',
  ...rest
}: Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'title'> & {
  tone: TileTone;
  icon: ReactNode;
  label: string;
  detail?: string;
  /** O botão principal da fase: a mesma altura, a largura do vão dos dois destinos do Equipar (decisoes.md 2026-11-28 (6)). */
  wide?: boolean;
}) {
  const labelId = useId();
  const detailId = useId();
  return (
    <button
      type="button"
      aria-labelledby={detail ? `${labelId} ${detailId}` : labelId}
      title={detail ? `${label} ${detail}` : label}
      className={`${TILE} ${TILE_TONE[tone]} ${wide ? 'carimbo-botao-largo' : ''} ${className}`}
      {...rest}
    >
      {icon}
      <span id={labelId} className="sr-only">
        {label}
      </span>
      {detail ? (
        <>
          {' '}
          <span id={detailId} className="sr-only">
            {detail}
          </span>
        </>
      ) : null}
    </button>
  );
}

/**
 * O selo redondo (Desfazer, Recomeçar): o desenho gira no toque. Sem legenda (decisoes.md 2026-11-25 (3)): o nome fica no `aria-label` e
 * na dica do mouse.
 */
export function Seal({ label, icon, ...rest }: Omit<ComponentPropsWithoutRef<'button'>, 'children'> & { label: string; icon: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className={`carimbo-selo min-h-11 min-w-11 ${OFF}`} {...rest}>
      <span data-selo>{icon}</span>
    </button>
  );
}

/** A seta que volta: desfazer um passo. Desenho original, no traço cheio de tinta das figuras da mesa. */
export function UndoIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M9 5 3 10l6 5v-3.5c5 0 8 1.5 10 6-1-6-4-9.5-10-10V5Z" />
    </svg>
  );
}

/** A seta em círculo: recomeçar do início. */
export function ResetIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3l5-4.5L12 1Z" />
    </svg>
  );
}

/** O aviso de uma jogada recusada (`rate`, `rule`, spec §6.4): os controles voltam e a linha diz o porquê. */
export function NoticeLine({ notice }: { notice: Notice | null }) {
  if (notice === null || (notice.kind !== 'rate' && notice.kind !== 'rule')) return null;
  return (
    <p role="status" className="text-sm font-bold leading-snug text-ouro">
      {notice.text}
    </p>
  );
}

interface TwoLineProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'title'> {
  title: string;
  detail?: string;
  titleClass?: string;
  detailClass?: string;
}

/**
 * Botão de duas linhas (os alvos que quebram uma especial do oponente: sem arte, decisoes.md 2026-11-28 (11)). O nome é o título e a segunda
 * linha, juntos (`aria-labelledby` nos dois): o axe (WCAG 2.5.3, rótulo no nome) exige que o texto visível do botão seja trecho contínuo do
 * nome, e o texto visível é o das duas linhas. O espaço entre os dois `span` separa as palavras do texto visível ("Quebrar o K Duda, antes
 * 27 × 3", e não "…K Duda, antes27 × 3").
 */
export function TwoLine({ title, detail, titleClass = '', detailClass = '', className = '', ...rest }: TwoLineProps) {
  const titleId = useId();
  const detailId = useId();
  return (
    <button
      type="button"
      aria-labelledby={detail ? `${titleId} ${detailId}` : titleId}
      className={`flex flex-col items-start ${className}`}
      {...rest}
    >
      <span id={titleId} className={titleClass}>
        {title}
      </span>
      {detail ? (
        <>
          {' '}
          <span id={detailId} className={detailClass}>
            {detail}
          </span>
        </>
      ) : null}
    </button>
  );
}
