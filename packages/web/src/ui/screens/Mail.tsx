// O correio (`/correio`; painel, §4.1): as cartas do jogo, da mais nova para a mais velha, com o presente de cada uma. Entra sob demanda
// (`app/App.tsx`).
import { useEffect, useRef, useState } from 'react';
import { MAIL_LABEL } from '../../model/copy.ts';
import { ownedItems } from '../../model/items.ts';
import {
  COINS_OFF_TEXT,
  MAIL_GUEST_TEXT,
  MAIL_LINE,
  MAIL_LOADING_TEXT,
  NEW_LABEL,
  NO_LETTERS_TEXT,
  NO_MAIL_TEXT,
  SIGNATURE,
  SOME_GIFT_LABEL,
  TAKE_FAILED_TEXT,
  TAKE_LABEL,
  TAKEN_LABEL,
  takenText,
} from '../../model/mail-copy.ts';
import { hasGift, type Letter } from '../../model/mail.ts';
import { NO_ANSWER_TITLE, numberText, whenText } from '../../model/progress-copy.ts';
import { useAccount } from '../account-context.ts';
import { pieceUrl } from '../coins/art.ts';
import { TopBar } from '../coins/TopBar.tsx';
import { useCountUp, type CountUp } from '../coins/useCountUp.ts';
import { useLetters } from '../mail/useLetters.ts';
import { useMail } from '../mail-context.ts';
import { BlockedPanel } from '../menu/BlockedNotice.tsx';
import { useMenuMotion } from '../menu/menu-theme.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { MenuTitle, StampButton } from '../menu/parts.tsx';
import { RetryPanel } from '../menu/RetryPanel.tsx';
import { SignInButton } from '../menu/SignInButton.tsx';
import { useSound } from '../sound-context.ts';
import '../mail/mail.css';

function Top({ balance = null }: { balance?: CountUp | null }) {
  return (
    <>
      <TopBar balance={balance} />
      <MenuTitle line={MAIL_LINE} focusOnMount>
        {MAIL_LABEL}
      </MenuTitle>
    </>
  );
}

function Present({ letter }: { letter: Letter }) {
  const items = ownedItems(letter.items);
  return (
    <span className="co-presente">
      {letter.coins === 0 ? null : (
        <span className="gz-valor">
          <img src={pieceUrl('guizo')} alt="" width={34} height={34} draggable={false} />
          {numberText(letter.coins)}
          <span className="sr-only"> {letter.coins === 1 ? 'guizo' : 'guizos'}</span>
        </span>
      )}
      {items.map(({ item }) => (
        <span key={item.id} className="gz-valor">
          <img src={pieceUrl(item.art)} alt="" width={34} height={34} draggable={false} />
          {item.name}
        </span>
      ))}
      {letter.coins === 0 && items.length === 0 ? <span className="gz-valor">{SOME_GIFT_LABEL}</span> : null}
    </span>
  );
}

interface LetterCardProps {
  letter: Letter;
  /** Era nova nesta visita. */
  fresh: boolean;
  /** Os guizos estão ligados: sem eles, presente nenhum se pega. */
  on: boolean;
  /** Um presente, deste ou de outra carta, está sendo pego. */
  busy: boolean;
  /** Acabou de ser pego: o foco, que estava no botão, vai para o carimbo. */
  arrived: boolean;
  failed: boolean;
  now: number;
  onTake: () => void;
}

function LetterCard({ letter, fresh, on, busy, arrived, failed, now, onTake }: LetterCardProps) {
  const stamp = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (arrived) stamp.current?.focus({ preventScroll: true });
  }, [arrived]);
  return (
    <li className="menu-painel co-carta">
      <p className="co-data">
        {whenText(letter.sentAt, now)}
        {fresh ? <em className="co-nova">{NEW_LABEL}</em> : null}
      </p>
      <p className="co-corpo">{letter.body}</p>
      {!hasGift(letter) ? null : (
        <div className="co-pe" data-pego={letter.taken ? '' : undefined}>
          <Present letter={letter} />
          {letter.taken ? (
            <span ref={stamp} tabIndex={-1} className="co-carimbo">
              {TAKEN_LABEL}
            </span>
          ) : on ? (
            <StampButton tone="gold" size="small" disabled={busy} onClick={onTake}>
              {TAKE_LABEL}
            </StampButton>
          ) : (
            <span className="co-espera">{COINS_OFF_TEXT}</span>
          )}
        </div>
      )}
      {failed ? (
        <p role="alert" className="menu-erro">
          {TAKE_FAILED_TEXT}
        </p>
      ) : null}
      <p className="co-assina">{SIGNATURE}</p>
    </li>
  );
}

/** O correio de uma conta. Trocou a conta, é outro (`key`): nenhuma carta passa de uma para a outra. */
function MyMail() {
  const { blocked } = useMail();
  const { mail, failed, fresh, taking, last, ask, take } = useLetters();
  const { reduced } = useMenuMotion();
  const balance = useCountUp(mail?.coins ?? null, reduced);
  const [now] = useState(() => Date.now());
  const taken = last?.ok ? mail?.letters.find(({ id }) => id === last.id) : undefined;
  const arrived = taken?.taken ? taken.id : null;
  const sound = useSound();
  useEffect(() => {
    if (arrived !== null) sound.play('guizos');
  }, [arrived, sound]);
  if (blocked) {
    return (
      <>
        <Top />
        <BlockedPanel />
      </>
    );
  }
  return (
    <>
      <Top balance={balance} />
      {/* Sempre na tela: o leitor de tela só diz o que muda numa região que já existia. */}
      <p role="status" className="sr-only">
        {mail === null && !failed ? MAIL_LOADING_TEXT : taken?.taken ? takenText(taken) : ''}
      </p>
      {mail !== null ? (
        mail.letters.length === 0 ? (
          <p className="co-vazio">{NO_LETTERS_TEXT}</p>
        ) : (
          <ul className="co-cartas">
            {mail.letters.map((letter) => (
              <LetterCard
                key={letter.id}
                letter={letter}
                fresh={fresh.has(letter.id)}
                on={mail.coins !== null}
                busy={taking !== null}
                arrived={taken?.id === letter.id}
                failed={last?.ok === false && last.id === letter.id}
                now={now}
                onTake={() => void take(letter.id)}
              />
            ))}
          </ul>
        )
      ) : failed ? (
        <RetryPanel title={NO_ANSWER_TITLE} text={NO_MAIL_TEXT} ask={ask} order={1} />
      ) : (
        <p aria-hidden="true">{MAIL_LOADING_TEXT}</p>
      )}
    </>
  );
}

export default function Mail() {
  const { account } = useAccount();
  return (
    <MenuScreen>
      {account === null ? (
        <>
          <Top />
          <p>{MAIL_GUEST_TEXT}</p>
          <SignInButton />
        </>
      ) : (
        <MyMail key={account.id} />
      )}
    </MenuScreen>
  );
}
