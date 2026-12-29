// A Carta do dia (progressão, §5): a fila com o prêmio à vista, e uma para virar por dia. A tela pede sempre o número que mostra: repetir o pedido
// não vira outra, e quem diz se era a da vez é o banco. A carta só gira depois que ele responde.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { knownWon } from '../../model/achievements.ts';
import { ownedItems } from '../../model/items.ts';
import { TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import type { Prize, Won } from '../../model/progress.ts';
import {
  bonusTitle,
  CARD_ONLY_TEXT,
  CARD_TEXT,
  CARD_TITLE,
  MOVED_TEXT,
  OFFLINE_TEXT,
  slotText,
  TURN_LABEL,
  turnedText,
  TURNED_TEXT,
  WALLET_LOADING_TEXT,
} from '../../model/wallet-copy.ts';
import { dealOf, type DailyCard as Card, type SlotState, type Turn, type Wallet } from '../../model/wallet.ts';
import { MedalNotice } from '../achievements/MedalNotice.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { StampButton } from '../menu/parts.tsx';
import { useSound } from '../sound-context.ts';
import { pieceUrl } from './art.ts';
import './daily-card.css';

/** O giro da carta; o CSS o lê por `--vira`. */
export const FLIP_MS = 560;

const Piece = ({ name, className }: { name: Parameters<typeof pieceUrl>[0]; className: string }) => (
  <img src={pieceUrl(name)} alt="" draggable={false} className={className} />
);
const Pile = () => [0, 1, 2].map((i) => <Piece key={i} name="guizo" className="cd-peca cd-monte" />);

interface SlotProps {
  index: number;
  prize: Prize;
  state: SlotState;
  /** Ocupa duas colunas: cabe o monte de guizos, e o item ao lado. */
  wide: boolean;
  onTurn: () => void;
}

/** Uma carta. O elemento é o mesmo antes e depois de virar: trocado, ele nasceria virado, sem girar. O caminho do teclado é o botão do painel. */
function Slot({ index, prize, state, wide, onTurn }: SlotProps) {
  const items = ownedItems(prize.items);
  const coins = prize.coins === 0 ? null : wide ? <Pile /> : <Piece name="guizo" className="cd-peca" />;
  return (
    <li className="cd-vaga" data-estado={state} data-larga={wide ? '' : undefined} data-item={items.length === 0 ? undefined : ''}>
      <span className="cd-carta" onClick={state === 'hoje' ? onTurn : undefined}>
        <span className="sr-only">{slotText(index, prize, state)}</span>
        <span className="cd-dentro" aria-hidden="true">
          <span className="cd-verso">
            <i className="cd-numero">{index + 1}</i>
            {coins === null ? null : (
              <span className="cd-medalha">
                {coins}
                <b className="cd-placa">{prize.coins}</b>
              </span>
            )}
            {items.map(({ item }) => (
              <span key={item.id} className="cd-medalha cd-medalha-item">
                <Piece name={item.art} className="cd-peca" />
              </span>
            ))}
          </span>
          <span className="cd-face">
            <i className="cd-numero">{index + 1}</i>
            <svg className="cd-feito" viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" strokeWidth="4">
              <path d="M4 13l5 5L20 6" />
            </svg>
            <span className="cd-junto">
              {coins}
              {items.map(({ item }) => (
                <Piece key={item.id} name={item.art} className="cd-peca cd-peca-item" />
              ))}
            </span>
            {coins === null ? null : <b>+{prize.coins}</b>}
          </span>
        </span>
      </span>
    </li>
  );
}

/** O prêmio extra e quantas cartas já foram para ele. */
function Bonus({ prize, groups, count, every }: { prize: Prize; groups: boolean[][]; count: number; every: number }) {
  const title = bonusTitle(prize);
  if (title === '') return null;
  const item = ownedItems(prize.items)[0]?.item;
  return (
    <div className="cd-lua">
      <Piece name={item?.art ?? 'guizo'} className={`cd-lua-img ${item === undefined ? 'cd-lua-guizo' : ''}`} />
      <div className="min-w-0">
        <p className="cd-lua-nome">
          <b>{title}</b>
        </p>
        <span className="cd-contas" aria-hidden="true">
          {groups.map((group, i) => (
            <span key={i}>
              {group.map((filled, bead) => (
                <i key={bead} data-cheia={filled ? '' : undefined} />
              ))}
            </span>
          ))}
        </span>
        <p className="menu-dica">
          <b>{count}</b> de {every} cartas.{item?.cardOnly === true ? ` ${CARD_ONLY_TEXT}` : ''}
        </p>
      </div>
    </div>
  );
}

const Title = () => (
  <h2 className="menu-painel-tit">
    <span className="textura">{CARD_TITLE}</span>
  </h2>
);

/**
 * Enquanto a carteira não chega, o painel já ocupa o lugar dele, para a tela não pular. As cartas em branco são só desenho: a fila de verdade vem do
 * banco. `open`: há carta para virar, e o botão vai pedir espaço.
 */
export function WaitingCard({ open }: { open: boolean }) {
  return (
    <section aria-label={CARD_TITLE} className="menu-painel cd" data-aberta={open ? '' : undefined}>
      <Title />
      <div className="cd-fila" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="cd-vaga" data-estado="fechada" data-larga={i === 6 ? '' : undefined}>
            <span className="cd-verso" />
          </span>
        ))}
      </div>
      <div className="cd-pe">
        <p role="status" className="cd-recado cd-espera">
          {WALLET_LOADING_TEXT}
        </p>
      </div>
      <div className="cd-lua" aria-hidden="true">
        <span className="cd-lua-img" />
      </div>
    </section>
  );
}

/** O que a última tentativa deixou na tela. Vale só para a carta de que fala: o dia que vira traz outra, e o recado de sempre volta. */
type Phase =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'turning'; number: number }
  | { kind: 'failed'; number: number }
  | { kind: 'said'; text: string; turned: number; open: boolean; won: boolean; medals: readonly Won[] };

export interface DailyCardProps {
  card: Card;
  /** Vira a carta deste número; `null`: sem resposta. */
  onTurn: (card: number) => Promise<Turn | null>;
  /** Quando a carta acaba de girar: a carteira de depois e as medalhas que a carta deu, também se foi outro aparelho que a virou. */
  onTurned: (wallet: Wallet, medals: readonly Won[]) => void;
}

export function DailyCard({ card, onTurn, onTurned }: DailyCardProps) {
  const { reduced } = useMenuMotion();
  const sound = useSound();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const busy = useRef(false);
  const button = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement>(null);

  const next = card.turned + 1;
  const turning = phase.kind === 'turning' && card.open && phase.number === next;
  const failed = phase.kind === 'failed' && card.open && phase.number === next;
  const said = phase.kind === 'said' && phase.turned === card.turned && phase.open === card.open ? phase : null;
  // Girando, a fila já mostra a carta virada; a conta do prêmio extra espera a carteira nova.
  const { slots, wide } = dealOf(turning ? { ...card, open: false, turned: next } : card);
  const { groups, count } = dealOf(card);

  async function turn() {
    if (busy.current || !card.open) return;
    busy.current = true;
    setPhase({ kind: 'asking' });
    const answer = await onTurn(next);
    if (answer === null) {
      setPhase({ kind: 'failed', number: next });
    } else {
      const { card: won, wallet, achievements } = answer;
      const now = wallet.card;
      // Só se comemora a carta de hoje: a que outro aparelho virou num outro dia volta do banco igual, com a fila já adiante.
      if (won !== null && now !== null && !now.open && now.turned === won.number) {
        setPhase({ kind: 'turning', number: next });
        if (!reduced) {
          sound.play('momento');
          await new Promise((resolve) => setTimeout(resolve, FLIP_MS));
        }
        sound.play('guizos');
        const text = turnedText(won, now.turned % now.row.length === 0);
        setPhase({ kind: 'said', text, turned: now.turned, open: false, won: true, medals: knownWon(achievements) });
      } else if (now !== null) {
        setPhase({ kind: 'said', text: now.open ? MOVED_TEXT : TURNED_TEXT, turned: now.turned, open: now.open, won: false, medals: [] });
      }
      onTurned(wallet, achievements);
    }
    busy.current = false;
  }

  // O botão se apaga enquanto espera e some depois de virar: quem está no teclado segue no recado, ou de volta nele se não deu certo.
  useEffect(() => {
    if (phase.kind === 'failed') button.current?.querySelector('button')?.focus({ preventScroll: true });
    if (phase.kind === 'said') message.current?.focus({ preventScroll: true });
  }, [phase]);

  return (
    <section
      aria-label={CARD_TITLE}
      className="menu-painel cd"
      style={{ '--vira': `${FLIP_MS}ms` } as CSSProperties}
      data-ocupada={phase.kind === 'asking' ? '' : undefined}
      data-aberta={card.open ? '' : undefined}
      data-virou={said?.won === true ? '' : undefined}
    >
      <Title />
      <ol className="cd-fila">
        {slots.map(({ prize, state }, i) => (
          <Slot key={i} index={i} prize={prize} state={state} wide={wide && i === slots.length - 1} onTurn={() => void turn()} />
        ))}
      </ol>
      <div ref={button} className="cd-pe">
        {card.open ? (
          <StampButton tone="gold" disabled={phase.kind === 'asking' || turning} onClick={() => void turn()}>
            {failed ? TRY_AGAIN_LABEL : TURN_LABEL}
          </StampButton>
        ) : null}
        {/* O recado e as medalhas numa região só: o foco vem a ela, e tudo é lido junto. */}
        <div ref={message} role="status" tabIndex={-1} className="cd-dito">
          <p className="cd-recado">{said?.text ?? (failed ? OFFLINE_TEXT : card.open ? CARD_TEXT : TURNED_TEXT)}</p>
          {said?.medals.map((medal) => (
            <MedalNotice key={`${medal.id} ${medal.step}`} won={[medal]} />
          ))}
        </div>
      </div>
      <Bonus prize={card.bonus.prize} groups={groups} count={count} every={card.bonus.every} />
    </section>
  );
}
