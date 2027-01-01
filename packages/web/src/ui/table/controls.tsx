// Peças de controle que a barra de ação e os painéis das fases (Equipar, ordem, reação) dividem. Desde o bloco D dos pontos do playtest
// (ponto 5, spec do playtest §6.1) são carimbos de madeira (`.carimbo`, no `styles.css`): borda grossa de tinta, sombra dura da cor da
// madeira (a barra é de tinta) e, no toque, o carimbo afunda. Os botões de jogada (também as jogadas da carta, os alvos e o Desfazer)
// são quadrados só com a figura, todos do mesmo tamanho (`TileButton`, decisoes.md 2026-11-28 (5)). Alvo de toque ≥ 44 px (spec §3.2).
import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import type { Notice } from '../../model/session.ts';
import { askedText, type SkillHelp } from '../../model/skill-help.ts';
import { useAnim } from '../anim/context.ts';
import { BlockedSeal, useBlockedTip } from '../tip/useBlockedTip.tsx';
import { useSkillTip } from '../tip/useSkillTip.tsx';

const OFF = 'disabled:cursor-wait disabled:opacity-60';

/**
 * O botão de jogada (decisoes.md 2026-11-28 (5)): um quadrado só com a figura, sempre do mesmo tamanho (`.carimbo-botao`), empilhado ou em
 * linha. A cor da face é o que distingue os botões: vermelho (Atacar), tinta (as jogadas especiais), ouro (Confirmar e a escolha principal) e
 * papel (o resto). O texto não aparece: o nome (e o detalhe, se houver: a prévia do Atacar, o que sai da mão) fica em `span` `sr-only`, que dão
 * o nome acessível pelo `aria-labelledby` (WCAG 2.5.3: o nome é o mesmo de quando o texto era visível), e na dica do mouse (`title`).
 *
 * Barrado por regra (`blocked`, o motivo), ele continua tocável, mas não manda nada: apagado, com o selo do cadeado, diz o motivo no nome
 * (ou na descrição) e abre a dica ou o balão. A trava curta (`disabled`: batidas, envio, reconexão, prazo) vale por cima.
 *
 * Toda jogada especial que se pode usar tem a luz que gira na borda (pedido do autor, 2026-12-23): some com o botão barrado ou travado e com movimento
 * reduzido. Nos combos, a luz leva a cor do efeito (`light`; pedido do autor, 2026-12-31).
 *
 * Com `help`, o botão explica a jogada num balão (segurar no celular, mouse ou teclado no PC), no lugar da dica do navegador.
 */
const TILE = `carimbo carimbo-grande carimbo-botao ${OFF}`;
const TILE_TONE = { ataque: 'carimbo-atacar', especial: 'carimbo-tinta', ouro: 'carimbo-ouro', papel: 'carimbo-papel' } as const;
export type TileTone = keyof typeof TILE_TONE;

/** Os combos (duas cartas ou mais) com a luz na cor do efeito; as cores moram no `styles.css` (`.carimbo[data-luz-combo]`). */
const LIGHTS = {
  devastate: 'devastacao',
  reflect: 'reflect',
  cancel: 'anular',
  FUSE_ACES: 'mausoleu',
  POISON: 'veneno',
  DEATH: 'morte',
  SILENCE: 'silencio',
  FREEZE: 'gelo',
  PURIFY: 'pura',
} as const;
export type ComboLight = (typeof LIGHTS)[keyof typeof LIGHTS];

/** A luz pela chave da jogada (`devastate-ATK`, `FUSE_ACES:0`). Sem cor própria, a luz é a de ouro: o Roubo S+ e as jogadas de uma carta. */
export function lightOf(key: string): ComboLight | undefined {
  const kind = key.split(/[:-]/)[0]!;
  return kind in LIGHTS ? LIGHTS[kind as keyof typeof LIGHTS] : undefined;
}

/** O desenho dentro do botão quadrado (cabe nos 58 px de dentro do carimbo do celular e nos 66 px do PC). */
export const MAIN_ICON = 'size-10 pc:size-11 flex-none';

/** A figura cheia das jogadas da carta e a dos combos (`play-figures.tsx`): a arte sozinha enche o botão. */
export const PLAY_ICON = 'size-12 pc:size-[55px] flex-none';
export const COMBO_ICON = 'size-[50px] pc:size-[57px] flex-none';

export function TileButton({
  tone,
  icon,
  label,
  detail,
  wide = false,
  className = '',
  blocked,
  blockedIn = 'nome',
  hint,
  light,
  help,
  ...rest
}: Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'title'> & {
  tone: TileTone;
  icon: ReactNode;
  label: string;
  detail?: string;
  /** O botão principal da fase: a mesma altura, a largura do vão dos dois destinos do Equipar (decisoes.md 2026-11-28 (6)). */
  wide?: boolean;
  /** O motivo por que uma regra barra o botão agora. */
  blocked?: string;
  /** Onde o motivo entra: no fim do nome (as jogadas) ou na descrição (o nome do botão fica o de sempre). */
  blockedIn?: 'nome' | 'descricao';
  /** A dica do mouse no lugar de "nome detalhe", sem mudar o nome acessível (o `title` vira a descrição). */
  hint?: string;
  /** A cor da luz que gira na borda: a do efeito do combo. Sem ela, o ouro. */
  light?: ComboLight | undefined;
  /** O balão da jogada: o que ela faz e as cartas que pede (`useSkillTip`). */
  help?: SkillHelp | undefined;
}) {
  const labelId = useId();
  const detailId = useId();
  const reasonId = useId();
  const helpId = useId();
  const refusal = blocked !== undefined && !rest.disabled ? blocked : null;
  const { reduced } = useAnim();
  const lit = tone === 'especial' && blocked === undefined && !rest.disabled && !reduced;
  // Com ajuda, o balão dela também diz o motivo do barrado.
  const blockedTip = useBlockedTip<HTMLButtonElement>(help ? null : refusal);
  const { anchorRef } = blockedTip;
  const skillTip = useSkillTip({ help, reason: refusal, locked: rest.disabled === true, anchorRef, onClick: rest.onClick });
  const { open, handlers, tip } = help ? skillTip : blockedTip;
  const named = [labelId, detail ? detailId : null, refusal && blockedIn === 'nome' ? reasonId : null];
  const described = [rest['aria-describedby'], help ? helpId : null, refusal && blockedIn === 'descricao' ? reasonId : null];
  // Os tratadores da explicação entram no lugar dos de fora: barrado, o `onClick` de fora não corre; com ajuda, quem o chama é o toque curto.
  const barred: ComponentPropsWithoutRef<'button'> | null = refusal === null ? null : { 'aria-disabled': true, 'aria-expanded': open };
  return (
    <button
      type="button"
      aria-labelledby={named.filter(Boolean).join(' ')}
      title={refusal || help ? undefined : (hint ?? (detail ? `${label} ${detail}` : label))}
      className={`${TILE} ${TILE_TONE[tone]} ${wide ? 'carimbo-botao-largo' : ''} ${refusal ? 'relative' : ''} ${className}`}
      {...rest}
      {...handlers}
      {...barred}
      data-ajuda={help ? '' : undefined}
      ref={anchorRef}
      data-barrado={refusal ? '' : undefined}
      data-luz-combo={lit ? light : undefined}
      aria-describedby={described.filter(Boolean).join(' ') || undefined}
    >
      {icon}
      {lit ? <span aria-hidden="true" data-luz-especial className="carimbo-luz" /> : null}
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
      {refusal ? (
        <>
          {' '}
          <span id={reasonId} className="sr-only">
            {refusal}
          </span>
          <BlockedSeal />
        </>
      ) : null}
      {help ? (
        <span id={helpId} className="sr-only">
          {askedText(help)}
        </span>
      ) : null}
      {tip}
    </button>
  );
}

/**
 * A seta que volta: desfazer um passo. Desenho original, no traço cheio de tinta das figuras da mesa. Mora no quadrado de papel do
 * `TileButton`, como os outros botões de jogada (decisoes.md 2026-11-30 (5), item 2; antes era o selo redondo).
 */
export function UndoIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M9 5 3 10l6 5v-3.5c5 0 8 1.5 10 6-1-6-4-9.5-10-10V5Z" />
    </svg>
  );
}

/** A seta em círculo: recomeçar do início. */
export function ResetIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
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
