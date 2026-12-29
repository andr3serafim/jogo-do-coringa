// O objetivo do jogo em três linhas, para quem chega pelo link sem nunca ter jogado (spec 2026-12-28-convite-amigo §3.3).
import type { ReactNode } from 'react';
import { Card } from '../cards/Card.tsx';
import { AttackIcon, DefenseIcon } from '../table/icons.tsx';

function Line({ figure, children }: { figure: ReactNode; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3">
      <span aria-hidden="true" className="flex h-11 items-center justify-center gap-1">
        {figure}
      </span>
      <span className="min-w-0 leading-snug [overflow-wrap:anywhere]">{children}</span>
    </li>
  );
}

/** Uma carta só de enfeite: a `mini` da mesa, reduzida ao tamanho da linha. */
function Figure({ kind, suit }: { kind: 'J' | 'K'; suit: 'espadas' | 'copas' }) {
  return (
    <span className="block h-11 w-8 overflow-hidden">
      <span className="block w-12 origin-top-left scale-[.62]">
        <Card card={{ id: `objetivo-${kind}`, kind, suit }} size="mini" animated={false} ghost />
      </span>
    </span>
  );
}

export function Goal({ host }: { host: string }) {
  return (
    <ul className="flex flex-col gap-2 text-[15px]">
      <Line
        figure={
          <>
            <AttackIcon className="size-7" />
            <DefenseIcon className="size-7" />
          </>
        }
      >
        Cada carta com número vai para o seu <b>Ataque</b> ou para a sua <b>Defesa</b>.
      </Line>
      <Line
        figure={
          <>
            <Figure kind="J" suit="espadas" />
            <Figure kind="K" suit="copas" />
          </>
        }
      >
        As cartas com letra são <b>poderes</b>.
      </Line>
      <Line figure={<b className="text-2xl text-vermelho tabular-nums">−50</b>}>
        Seu Ataque passou da Defesa? <b>A diferença sai da vida</b> de {host}. Quem zerar primeiro perde.
      </Line>
    </ul>
  );
}
