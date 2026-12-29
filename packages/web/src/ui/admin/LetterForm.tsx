// Escrever uma carta (painel, §3.4): a mensagem, o presente, a pergunta antes de mandar, e o que fazer se a resposta não vem.
//
// Uma carta em dobro daria o presente duas vezes. Por isso o id nasce com a pergunta e é o mesmo enquanto ela for a mesma carta: o banco
// reconhece a que já recebeu. Carta diferente tem outro id, ou ele a recusaria.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Deed } from '../../app/admin.ts';
import {
  BACK_LABEL,
  COINS_FIELD_LABEL,
  COINS_LIMIT,
  countText,
  giftSentence,
  ITEMS_LABEL,
  letterTitle,
  MESSAGE_LABEL,
  MESSAGE_LIMIT,
  MESSAGE_PLACEHOLDER,
  NO_COINS_LABEL,
  NO_MESSAGE_TEXT,
  QUICK_COINS,
  QUICK_LABEL,
  SEND_LABEL,
  sendQuestion,
  SURE_LABEL,
  TOO_MANY_COINS_TEXT,
} from '../../model/admin-copy.ts';
import type { Draft, Player } from '../../model/admin.ts';
import { CANCEL_LABEL } from '../../model/copy.ts';
import { giftItems } from '../../model/items.ts';
import { pieceUrl } from '../coins/art.ts';
import { MenuField, MenuSwitch, StampButton } from '../menu/parts.tsx';
import { DeedLine } from './DeedLine.tsx';
import type { DeedState } from './useAdmin.ts';

/** Duas cartas com o mesmo conteúdo são a mesma. */
const contentOf = ({ body, coins, items }: Omit<Draft, 'id'>): string => JSON.stringify([body, coins, items]);

export interface LetterFormProps {
  player: Player;
  letterItems: string[];
  /** O pedido desta carta, se ela já foi mandada. */
  deed: DeedState | null;
  onAct: (deed: Deed) => void;
  onAgain: () => void;
  onLeave: () => void;
  /** Desiste de repetir: busca a lista, que diz se a carta chegou. */
  onDrop: () => Promise<void>;
  onClose: () => void;
}

export function LetterForm({ player, letterItems, deed, onAct, onAgain, onLeave, onDrop, onClose }: LetterFormProps) {
  const [body, setBody] = useState('');
  const [amount, setAmount] = useState('');
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [errors, setErrors] = useState<{ body?: string; coins?: string }>({});
  /** A carta por confirmar. */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checking, setChecking] = useState(false);
  const [coinsOff, setCoinsOff] = useState(false);
  /** O id de cada carta que já se perguntou, pelo conteúdo: quem muda e desfaz a mudança volta à mesma. */
  const ids = useRef(new Map<string, string>());
  const text = useRef<HTMLTextAreaElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const id = useId();

  const refused = deed?.state === 'refused' ? deed.code : null;
  // O banco disse que os guizos estão desligados, e a lista nova, que também o diria, pode não chegar.
  if (refused === '55000' && !coinsOff) setCoinsOff(true);
  const withGift = player.coins !== null && !coinsOff;
  const items = withGift ? giftItems(letterItems) : [];
  const coins = withGift ? Number(amount) : 0;
  const locked = draft !== null || deed?.state === 'sending' || deed?.state === 'silent';

  useEffect(() => {
    if (draft !== null) question.current?.focus();
  }, [draft]);
  // O botão que tinha o foco sumiu: volta-se a escrever.
  useEffect(() => {
    if (!locked && (document.activeElement === null || document.activeElement === document.body)) text.current?.focus();
  }, [locked]);

  function check(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    const words = body.trim();
    const wrong: typeof errors = {};
    if (words === '') wrong.body = NO_MESSAGE_TEXT;
    if (coins > COINS_LIMIT) wrong.coins = TOO_MANY_COINS_TEXT;
    setErrors(wrong);
    // O id recusado não serve mais: ele nunca chegou a ser uma carta desta conta.
    if (deed?.state === 'refused' && deed.deed.kind === 'send') ids.current.delete(contentOf(deed.deed.letter));
    onLeave();
    if (Object.keys(wrong).length > 0) return;
    const next = { body: words, coins, items: Object.fromEntries(items.filter((item) => chosen.includes(item.id)).map((item) => [item.id, 1 as const])) };
    const content = contentOf(next);
    const letter = ids.current.get(content) ?? crypto.randomUUID();
    ids.current.set(content, letter);
    setDraft({ id: letter, ...next });
  }

  async function drop() {
    setChecking(true);
    await onDrop();
    setChecking(false);
  }

  function pick(value: string) {
    setAmount(value);
    setErrors({ ...errors, coins: undefined });
  }

  return (
    <form className="pn-form" onSubmit={check} noValidate>
      <h3>{letterTitle(player)}</h3>
      <div className="menu-campo">
        <label htmlFor={`${id}-texto`} className="menu-rotulo">
          {MESSAGE_LABEL}
        </label>
        <textarea
          ref={text}
          id={`${id}-texto`}
          className="menu-entrada pn-texto"
          rows={3}
          maxLength={MESSAGE_LIMIT}
          placeholder={MESSAGE_PLACEHOLDER}
          value={body}
          disabled={locked}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={`${id}-dica`}
          onChange={(event) => {
            setBody(event.target.value);
            setErrors({ ...errors, body: undefined });
          }}
        />
        {errors.body ? (
          <p id={`${id}-dica`} role="alert" className="menu-erro">
            {errors.body}
          </p>
        ) : (
          <p id={`${id}-dica`} className="menu-dica">
            {countText(body.length)}
          </p>
        )}
      </div>
      {withGift ? (
        <>
          <div className="pn-atalhos" role="group" aria-label={QUICK_LABEL}>
            {QUICK_COINS.map((value) => (
              <button key={value} type="button" aria-pressed={coins === value} disabled={locked} onClick={() => pick(value === 0 ? '' : String(value))}>
                {value === 0 ? NO_COINS_LABEL : value}
              </button>
            ))}
          </div>
          <MenuField
            label={COINS_FIELD_LABEL}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={amount}
            disabled={locked}
            error={errors.coins ?? null}
            onChange={(event) => pick(event.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </>
      ) : null}
      {items.length === 0 ? null : (
        <div className="pn-itens" role="group" aria-labelledby={`${id}-itens`}>
          <p id={`${id}-itens`} className="menu-rotulo">
            {ITEMS_LABEL}
          </p>
          {items.map((item) => (
            <MenuSwitch
              key={item.id}
              label={item.name}
              checked={chosen.includes(item.id)}
              disabled={locked}
              onChange={(on) => setChosen(on ? [...chosen, item.id] : chosen.filter((each) => each !== item.id))}
              icon={<img src={pieceUrl(item.art)} alt="" width={34} height={34} draggable={false} />}
            />
          ))}
        </div>
      )}
      {deed === null ? null : (
        <DeedLine state={deed} player={player} onAgain={onAgain} disabled={checking}>
          <StampButton size="small" disabled={checking} onClick={() => void drop()}>
            {BACK_LABEL}
          </StampButton>
        </DeedLine>
      )}
      {draft !== null ? (
        <>
          <p ref={question} tabIndex={-1} className="pn-pergunta">
            <b>{sendQuestion(player)}</b> {giftSentence(draft)}
          </p>
          <div className="pn-botoes">
            <StampButton
              tone="gold"
              onClick={() => {
                setDraft(null);
                onAct({ kind: 'send', player: player.id, letter: draft });
              }}
            >
              {SURE_LABEL}
            </StampButton>
            <StampButton onClick={() => setDraft(null)}>{BACK_LABEL}</StampButton>
          </div>
        </>
      ) : locked ? null : (
        <div className="pn-botoes">
          <StampButton tone="gold" type="submit">
            {SEND_LABEL}
          </StampButton>
          <StampButton onClick={onClose}>{CANCEL_LABEL}</StampButton>
        </div>
      )}
    </form>
  );
}
