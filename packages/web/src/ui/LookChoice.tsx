// O seletor da aparência (spec dos decks e raças, §6): dois grupos de rádio (rádios escondidos com cara de botão, alvo de toque ≥ 44 px, o anel
// ouro no foco), o Deck e o Coringa, e uma amostra do que está escolhido. Cada deck fica casado com o Coringa da raça dele, sobre o pano dessa
// raça (pedido do autor, 2026-12-28): no celular, a Faixa (uma raça por linha, o Deck à esquerda e o Coringa à direita); da largura do tablet
// para cima, o Estandarte (uma raça por coluna, o Deck em cima do Coringa). É o mesmo DOM nos dois, e só o `look-choice.css` muda o desenho:
// o pano é uma camada à parte, fora do leitor de tela, e as setas andam no grupo, sempre na mesma ordem.
// Toda troca passa pelo `normalizeLook`: com o deck Cordel, o Coringa fica travado no Bufão (§2.1), e uma linha diz por quê (a descrição do
// grupo Coringa). Passar pelo Cordel não desfaz a raça: enquanto o seletor está aberto, ele lembra a última escolhida fora do Cordel e a
// devolve na saída.
import type { Card as EngineCard } from '@coringa/engine';
import { DECK_IDS, isCordelDeck, normalizeLook, type DeckId, type Look, type RaceId } from '@coringa/protocol';
import { useId, useRef } from 'react';
import { DECK_LABEL, DECK_RACE, RACE_LABEL } from '../looks/catalog.ts';
import { LOOK_DECK_LABEL, LOOK_LOCK_NOTE, LOOK_RACE_LABEL } from '../model/copy.ts';
import { Card } from './cards/Card.tsx';
import { LooksProvider } from './cards/LooksProvider.tsx';
import type { LooksValue } from './cards/looks-context.ts';
import { LookEmblem } from './LookEmblem.tsx';
import { BlockedSeal, useBlockedTip } from './tip/useBlockedTip.tsx';
import './look-choice.css';

/** A amostra (autor, 2026-12-28): 2, 10, Q, J e K; no celular, sem o Q e o J (`wide`, escondidos no `look-choice.css`). */
const SAMPLE: { card: EngineCard; wide?: true }[] = [
  { card: { id: 'amostra-2', kind: 'NUM', value: 2, suit: 'copas' } },
  { card: { id: 'amostra-10', kind: 'NUM', value: 10, suit: 'espadas' } },
  { card: { id: 'amostra-q', kind: 'Q', suit: 'ouros' }, wide: true },
  { card: { id: 'amostra-j', kind: 'J', suit: 'copas' }, wide: true },
  { card: { id: 'amostra-k', kind: 'K', suit: 'paus' } },
];

interface OptionProps {
  name: string;
  value: string;
  label: string;
  /** O deck do par: dá as cores da raça. */
  pair: DeckId;
  checked: boolean;
  /** Por que a opção está travada; null: livre. */
  why: string | null;
  onChange: () => void;
}

// A opção travada segue um rádio com disabled nativo (com aria-disabled, a seta entraria nele e trocaria a escolha): o toque cai no
// rótulo, que explica no balão. No teclado e no leitor de tela, o caminho é a descrição do grupo.
function Option({ name, value, label, pair, checked, why, onChange }: OptionProps) {
  const { anchorRef, handlers, tip } = useBlockedTip<HTMLLabelElement>(why);
  const locked = why !== null;
  return (
    <label
      ref={anchorRef}
      data-par={pair}
      data-marcada={checked ? '' : undefined}
      data-barrado={locked ? '' : undefined}
      {...handlers}
      className="par-opcao"
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={locked}
        onChange={onChange}
        className={locked ? 'pointer-events-none sr-only' : 'sr-only'}
      />
      <span className="par-face">
        <span className="par-nome">{label}</span>
        {locked ? <BlockedSeal /> : null}
      </span>
      {tip}
    </label>
  );
}

interface GroupProps<T extends string> {
  kind: 'deck' | 'coringa';
  legend: string;
  /** A opção deste grupo em cada par. */
  idOf: (deck: DeckId) => T;
  labels: Record<T, string>;
  value: T;
  /** O id do texto que descreve o grupo (`aria-describedby`). */
  describedBy?: string;
  /** Por que a opção está travada; sem isto, ou com null, ela é livre. */
  why?: (id: T) => string | null;
  onChange: (id: T) => void;
}

function Group<T extends string>({ kind, legend, idOf, labels, value, describedBy, why, onChange }: GroupProps<T>) {
  const name = useId();
  return (
    <fieldset aria-describedby={describedBy} data-grupo={kind} className="par-grupo">
      <legend className="par-titulo">{legend}</legend>
      <div className="par-lista">
        {DECK_IDS.map((deck) => {
          const id = idOf(deck);
          return (
            <Option
              key={id}
              name={name}
              value={id}
              label={labels[id]}
              pair={deck}
              checked={value === id}
              why={why?.(id) ?? null}
              onChange={() => onChange(id)}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

export interface LookChoiceProps {
  value: Look;
  onChange: (look: Look) => void;
  /** Uma linha embaixo (o Início diz que por enquanto vale no treino: F1). */
  note?: string;
  /** Os pacotes prontos para a amostra (os testes); sem eles, a amostra os pede como a mesa. */
  packs?: LooksValue['packs'];
  /** A roupa das telas fora da mesa (spec 2026-11-18-menus-folheto-design.md §5); o menu da partida usa a de hoje. */
  skin?: 'menu';
}

export function LookChoice({ value, onChange, note, packs, skin }: LookChoiceProps) {
  const locked = isCordelDeck(value.deck);
  const lockNote = useId();
  // A última raça escolhida fora dos Cordel: a que volta quando o deck sai deles.
  const race = useRef<RaceId>(value.race);
  const change = (next: Partial<Look>) => {
    const leaving = locked && next.deck !== undefined && !isCordelDeck(next.deck);
    const look = normalizeLook({ ...value, ...next, ...(leaving ? { race: race.current } : {}) });
    if (!isCordelDeck(look.deck)) race.current = look.race;
    onChange(look);
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="pares">
        <div aria-hidden="true" className="pares-panos">
          {DECK_IDS.map((deck) => (
            <span
              key={deck}
              data-par={deck}
              data-completo={value.deck === deck && value.race === DECK_RACE[deck] ? '' : undefined}
              className="par-pano"
            >
              <span className="par-selo">
                <LookEmblem deck={deck} />
              </span>
              <span className="par-legenda">{LOOK_DECK_LABEL}</span>
              <span className="par-legenda">{LOOK_RACE_LABEL}</span>
            </span>
          ))}
        </div>
        <Group kind="deck" legend={LOOK_DECK_LABEL} idOf={(deck) => deck} labels={DECK_LABEL} value={value.deck} onChange={(deck) => change({ deck })} />
        <Group
          kind="coringa"
          legend={LOOK_RACE_LABEL}
          idOf={(deck) => DECK_RACE[deck]}
          labels={RACE_LABEL}
          value={value.race}
          describedBy={locked ? lockNote : undefined}
          why={(id) => (locked && id !== 'bufao' ? LOOK_LOCK_NOTE : null)}
          onChange={(id) => change({ race: id })}
        />
      </div>
      {locked ? (
        // Só para o leitor de tela (autor, 2026-12-16): à vista, quem explica é o balão da raça travada.
        <p id={lockNote} className="sr-only">
          {LOOK_LOCK_NOTE}
        </p>
      ) : null}
      <LooksProvider look={value} packs={packs}>
        <div className="amostra-caixa">
          <div data-amostra aria-hidden="true" className="amostra">
            {SAMPLE.map(({ card, wide }) => (
              <div key={card.id} className={wide ? 'amostra-larga' : undefined}>
                <Card card={card} size="hand" animated={false} ghost />
              </div>
            ))}
          </div>
        </div>
      </LooksProvider>
      {note ? <p className={skin === 'menu' ? 'menu-dica' : 'text-sm'}>{note}</p> : null}
    </div>
  );
}
