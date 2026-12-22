// A espera por um oponente e os fins da busca (spec 2026-12-22-busca-casual §2.2), no Folheto dos menus. Só desenho: quem fala com a fila é a
// `Search`.
import { DECK_IDS } from '@coringa/protocol';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BACK_CLASS } from '../../looks/catalog.ts';
import {
  CANCEL_LABEL,
  clockText,
  INVITE_LABEL,
  LEAVE_AND_INVITE_LABEL,
  LEAVE_AND_TRAIN_LABEL,
  LEAVE_INTRO,
  NOBODY_LABEL,
  RECONNECTING_TITLE,
  SEARCHING_TITLE,
  SLOW_LINE,
  TRAIN_LABEL,
  waitStage,
  WHO_LABEL,
} from '../../model/queue-copy.ts';
import { Card } from '../cards/Card.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { StampButton } from '../menu/parts.tsx';
import { TipsPanel } from './TipsPanel.tsx';
import './search.css';

const TICK_MS = 250;

/** O relógio local, redesenhado quatro vezes por segundo. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** O título da tela, com o foco ao abrir: o botão que a trouxe já não existe. */
function Heading({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <h1 ref={ref} tabIndex={-1} className="busca-titulo textura">
      {children}
    </h1>
  );
}

/** O seu Coringa diante de quem ainda não chegou: um verso que gira e troca de deck. Parado no fim da busca e com movimento reduzido. */
function Duel({ nickname, over = false }: { nickname: string; over?: boolean }) {
  return (
    <div className="busca-duelo" aria-hidden="true">
      <div className="busca-lado">
        <div className="busca-minha">
          <Card card={{ id: 'busca-coringa', kind: 'WILD' }} size="mini" animated={false} ghost />
        </div>
        <span className="busca-nome">{nickname}</span>
      </div>
      <span className="busca-vezes">×</span>
      <div className="busca-lado">
        <div className="busca-dela">
          <span className="busca-verso">
            {over ? (
              <i className={`border-2 ${BACK_CLASS.cordel}`} />
            ) : (
              DECK_IDS.map((deck) => <i key={deck} className={`border-2 ${BACK_CLASS[deck]}`} />)
            )}
            {over ? null : <b>?</b>}
          </span>
        </div>
        <span className="busca-nome">{over ? NOBODY_LABEL : WHO_LABEL}</span>
      </div>
    </div>
  );
}

export type Exit = '/jogar' | '/treinar';

function ExitLink({ to, onLeave, children }: { to: Exit; onLeave: (to: Exit) => void; children: string }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        // Com Ctrl, Cmd ou Shift, abre em outra aba e a busca segue nesta.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        onLeave(to);
      }}
    >
      {children}
    </a>
  );
}

export interface WaitingProps {
  nickname: string;
  /** Quando a pessoa entrou na fila, no relógio local; `null` enquanto a conexão não responde. */
  since: number | null;
  reconnecting: boolean;
  /** O aviso de um par que falhou, até `until`. */
  notice: { line: string; until: number } | null;
  onLeave: (to: Exit) => void;
}

export function Waiting({ nickname, since, reconnecting, notice, onLeave }: WaitingProps) {
  const now = useNow();
  const elapsed = since === null ? 0 : now - since;
  const slow = waitStage(elapsed) === 'slow';
  const line = notice !== null && now < notice.until ? notice.line : slow ? SLOW_LINE : '';
  return (
    <MenuScreen>
      <div className="busca">
        <header className="busca-topo">
          <Heading>{reconnecting ? RECONNECTING_TITLE : SEARCHING_TITLE}</Heading>
          <p className="busca-relogio">{clockText(elapsed)}</p>
          <p role="status" className="busca-aviso">
            {line}
            {/* À vista, quem diz é o título. */}
            {reconnecting ? <span className="sr-only">{RECONNECTING_TITLE}</span> : null}
          </p>
        </header>
        <Duel nickname={nickname} />
        <TipsPanel />
        <div className="busca-botoes">
          <div className="busca-dupla">
            {slow ? (
              <StampButton tone="gold" onClick={() => onLeave('/treinar')}>
                {LEAVE_AND_TRAIN_LABEL}
              </StampButton>
            ) : null}
            <StampButton onClick={() => onLeave('/jogar')}>{CANCEL_LABEL}</StampButton>
          </div>
          <div className="busca-saidas">
            {slow ? null : <span>{LEAVE_INTRO}</span>}
            <span className="busca-links">
              {slow ? null : (
                <ExitLink to="/treinar" onLeave={onLeave}>
                  {TRAIN_LABEL}
                </ExitLink>
              )}
              <ExitLink to="/jogar" onLeave={onLeave}>
                {slow ? LEAVE_AND_INVITE_LABEL : INVITE_LABEL}
              </ExitLink>
            </span>
          </div>
        </div>
      </div>
    </MenuScreen>
  );
}

/** A busca parou: o porquê e o que dá para fazer. */
export function SearchOver({ title, line, nickname, children }: { title: string; line?: string; nickname: string; children: ReactNode }) {
  return (
    <MenuScreen>
      <div className="busca" data-fim="">
        <header className="busca-topo">
          <Heading>{title}</Heading>
          {line ? <p className="busca-aviso">{line}</p> : null}
        </header>
        <Duel nickname={nickname} over />
        <div className="busca-botoes">{children}</div>
      </div>
    </MenuScreen>
  );
}
