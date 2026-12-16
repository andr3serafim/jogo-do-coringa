// O seletor da aparência (spec dos decks e raças, §6): dois grupos de rádio no molde do `HpChoice` (rádios escondidos com cara de botão,
// alvo de toque ≥ 44 px, o anel ouro no foco), o Deck e o Coringa, e uma amostra do que está escolhido. Toda troca passa pelo
// `normalizeLook`: com o deck Cordel, o Coringa fica travado no Bufão (§2.1), e uma linha diz por quê (a descrição do grupo Coringa).
// Passar pelo Cordel não desfaz a raça: enquanto o seletor está aberto, ele lembra a última escolhida fora do Cordel e a devolve na saída.
import type { Card as EngineCard } from '@coringa/engine';
import { DECK_IDS, isCordelDeck, normalizeLook, RACE_IDS, type Look, type RaceId } from '@coringa/protocol';
import { useId, useRef } from 'react';
import { DECK_LABEL, RACE_LABEL } from '../looks/catalog.ts';
import { LOOK_DECK_LABEL, LOOK_LOCK_NOTE, LOOK_RACE_LABEL } from '../model/copy.ts';
import { Card } from './cards/Card.tsx';
import { LooksProvider } from './cards/LooksProvider.tsx';
import type { LooksValue } from './cards/looks-context.ts';
import { BlockedSeal, useBlockedTip } from './tip/useBlockedTip.tsx';

/** A amostra (§6): uma numérica baixa, uma alta e uma especial. */
const SAMPLE: EngineCard[] = [
  { id: 'amostra-3', kind: 'NUM', value: 3, suit: 'copas' },
  { id: 'amostra-10', kind: 'NUM', value: 10, suit: 'espadas' },
  { id: 'amostra-k', kind: 'K', suit: 'paus' },
];

// Na mesa (o menu da partida), cada opção é o carimbo de papel em relevo, e a marcada afunda em tinta (`.carimbo[data-marcada]`,
// decisoes.md 2026-12-01 (14)), como as do Início (`.menu-opcao`).
const OPTION =
  'carimbo carimbo-papel relative flex min-h-11 flex-1 cursor-pointer items-center justify-center px-3 py-1.5 text-center font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ouro';

interface OptionProps {
  name: string;
  value: string;
  label: string;
  checked: boolean;
  /** Por que a opção está travada; null: livre. */
  why: string | null;
  onChange: () => void;
  menu: boolean;
}

// A opção travada segue um rádio com disabled nativo (com aria-disabled, a seta entraria nele e trocaria a escolha): o toque cai no
// rótulo, que explica no balão. No teclado e no leitor de tela, o caminho é a linha à vista.
function Option({ name, value, label, checked, why, onChange, menu }: OptionProps) {
  const { anchorRef, handlers, tip } = useBlockedTip<HTMLLabelElement>(why);
  const locked = why !== null;
  return (
    <label
      ref={anchorRef}
      data-marcada={checked ? '' : undefined}
      data-barrado={locked ? '' : undefined}
      {...handlers}
      className={menu ? 'menu-opcao' : OPTION}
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
      {label}
      {locked ? <BlockedSeal /> : null}
      {tip}
    </label>
  );
}

interface GroupProps<T extends string> {
  legend: string;
  ids: readonly T[];
  labels: Record<T, string>;
  value: T;
  /** O id do texto que descreve o grupo (`aria-describedby`). */
  describedBy?: string;
  /** Por que a opção está travada; sem isto, ou com null, ela é livre. */
  why?: (id: T) => string | null;
  onChange: (id: T) => void;
  menu: boolean;
}

function Group<T extends string>({ legend, ids, labels, value, describedBy, why, onChange, menu }: GroupProps<T>) {
  const name = useId();
  return (
    <fieldset aria-describedby={describedBy} className="flex flex-col gap-2 border-0 p-0">
      <legend className={menu ? 'menu-legenda' : 'mb-2 font-bold'}>{legend}</legend>
      <div className={menu ? 'menu-opcoes' : 'flex flex-wrap gap-2'}>
        {ids.map((id) => (
          <Option
            key={id}
            name={name}
            value={id}
            label={labels[id]}
            checked={value === id}
            why={why?.(id) ?? null}
            onChange={() => onChange(id)}
            menu={menu}
          />
        ))}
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
  const menu = skin === 'menu';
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
      <Group legend={LOOK_DECK_LABEL} ids={DECK_IDS} labels={DECK_LABEL} value={value.deck} onChange={(deck) => change({ deck })} menu={menu} />
      <Group
        legend={LOOK_RACE_LABEL}
        ids={RACE_IDS}
        labels={RACE_LABEL}
        value={value.race}
        describedBy={locked ? lockNote : undefined}
        why={(id) => (locked && id !== 'bufao' ? LOOK_LOCK_NOTE : null)}
        onChange={(id) => change({ race: id })}
        menu={menu}
      />
      {locked ? (
        // Só para o leitor de tela (autor, 2026-12-16): à vista, quem explica é o balão da raça travada.
        <p id={lockNote} className="sr-only">
          {LOOK_LOCK_NOTE}
        </p>
      ) : null}
      <LooksProvider look={value} packs={packs}>
        <div data-amostra aria-hidden="true" className="flex justify-center gap-3">
          {SAMPLE.map((card) => (
            <Card key={card.id} card={card} size="hand" animated={false} ghost />
          ))}
        </div>
      </LooksProvider>
      {note ? <p className={menu ? 'menu-dica' : 'text-sm'}>{note}</p> : null}
    </div>
  );
}
