// Treino contra o bot (spec §2.6, §12): a mesma mesa da sala, sobre uma `LocalRoom` que roda no próprio navegador, sem
// servidor, sem lobby e sem relógio. A `Session` é a de sempre, e a `PlayTable` não sabe qual conexão está usando.
//
// O módulo da sala local puxa o bot (`@coringa/sim/bots`), que só o treino e o tutorial usam: ele entra por `import()`
// dinâmico, num chunk à parte, para não pesar no JavaScript inicial (o `scripts/smoke.ts` confere). Aqui só se importam TIPOS
// dele (apagados na compilação); os valores (a lista dos níveis, `trainingLevel`) vêm do módulo carregado. A criação da sala e da
// sessão, a falha e o diagnóstico são de `local-game.tsx`, que o tutorial também usa. O nível do bot vem de
// `?nivel=` ou da escolha que a tela mostra antes da mesa (o último fica em `coringa:nivel` e vem focado). A sala nasce e morre
// com o efeito: ele cria a sessão e a conexão (na hora, com o nível da URL, ou quando a pessoa escolhe), e a limpeza solta uma e
// fecha a outra. Isso também vale para o modo estrito, que monta duas vezes, e para um módulo que chega depois de a tela
// sair de cena (`live`): nesse caso não nasce sala nenhuma, e o timer do bot não vaza.
import { DEFAULT_CONFIG } from '@coringa/engine';
import { useEffect, useState } from 'react';
import { navigate } from '../../app/router.ts';
import { requestChallenge } from '../../model/challenge-intent.ts';
import {
  BACK_HOME_LABEL,
  CHALLENGE_LABEL,
  LEVEL_LINE,
  LEVEL_NAME,
  TRAINING_CHOICE_HINT,
  TRAINING_CHOICE_LABEL,
  TRAINING_CHOICE_TITLE,
  TRAINING_CONCEDE_WARNING,
  TRAINING_FAILED_TITLE,
  TRAINING_LOADING_TEXT,
} from '../../model/copy.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import { botLook } from '../../model/looks.ts';
import type { Session } from '../../model/session.ts';
import { introSkipped, loadLevel, loadPrefs, type KeyValueStore } from '../../model/storage.ts';
import { useKeep } from '../account-context.ts';
import { requestLook } from '../cards/LooksProvider.tsx';
import { loadDraw } from '../draw/draw-loader.ts';
import { HpChoice } from '../HpChoice.tsx';
import { Button, Screen, Title } from '../parts.tsx';
import { PlayTable } from '../table/PlayTable.tsx';
import { ResultFace, type ResultMood } from '../table/ResultMedal.tsx';
import {
  defaultReload,
  goHome,
  loadLocalRoom,
  LocalRoomFailed,
  LocalRoomLoading,
  openLocalRoom,
  randomUnit,
  useGameDiagnostic,
  type LocalRoomModule,
} from './local-game.tsx';

export type { LocalRoomModule };

export interface TrainingProps {
  /** Onde as preferências do convidado ficam guardadas; as de quem entrou ficam na conta. */
  store: KeyValueStore;
  /** Carrega o módulo da sala local (os testes trocam). Tem que ser estável entre renderizações. */
  load?: () => Promise<LocalRoomModule>;
  /** Recarrega a página, se o módulo não carregar (padrão: `location.reload`). Os testes trocam. */
  reload?: () => void;
}

type Step =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | {
      /** Sem `?nivel=` válido: a pessoa escolhe o nível antes da mesa. */
      kind: 'choosing';
      levels: readonly TrainingLevel[];
      /** O nível que vem focado: o último escolhido, ou o Médio. */
      initial: TrainingLevel;
      /** A vida inicial que vem marcada: a de `?vida=`, ou a padrão (R3 do sub-projeto 5). */
      initialHp: number;
      choose: (level: TrainingLevel, hp: number) => void;
    }
  | {
      kind: 'playing';
      session: Session;
      level: TrainingLevel;
      /** A semente da partida `n` desta sala: abrir `?semente=<ela>&nivel=<nível>` repete a partida. */
      seedOf: (gameNo: number) => string;
    };

/**
 * Os efeitos ainda estão desligados na regra: para testar antes, o treino do `pnpm dev:web` os liga, e o E2E, com `?efeitos` num build de
 * `VITE_EFEITOS`. O build publicado não tem nenhum dos dois.
 */
const effectsOn = (search: string): boolean =>
  (import.meta.env.DEV && import.meta.env.MODE !== 'test') || (import.meta.env.VITE_EFEITOS === '1' && new URLSearchParams(search).has('efeitos'));

export function Training({ store, load = loadLocalRoom, reload = defaultReload }: TrainingProps) {
  const [step, setStep] = useState<Step>({ kind: 'loading' });
  const keep = useKeep(store);

  useEffect(() => {
    let live = true;
    let dispose: (() => void) | null = null;
    const fail = (): void => {
      dispose?.();
      dispose = null;
      if (live) setStep({ kind: 'failed' });
    };
    /** Cria a sala e a sessão no nível dado e abre a mesa. */
    const begin = (module: LocalRoomModule, level: TrainingLevel, hp: number): void => {
      const seed = module.trainingSeed(window.location.search, randomUnit);
      const game = openLocalRoom(module, { seed, level, store, hp, drawing: !introSkipped(store), effects: effectsOn(window.location.search) });
      dispose = game.dispose;
      setStep({ kind: 'playing', session: game.session, level, seedOf: game.seedOf });
    };
    // Os pacotes da aparência guardada e os da do bot (G1) vêm junto com o módulo da sala, sem esperar por eles e sem falhar (decks e
    // raças, fatia 2): a mesa que nasce depois deles já tem a arte, sem um quadro de cordel.
    // O sorteio da iniciativa abre a partida: pedido já.
    loadDraw().catch(() => undefined);
    const { look } = loadPrefs(store);
    requestLook(look);
    if (look !== undefined) requestLook(botLook(look));
    // O `catch` fica depois do `then`: uma exceção ao criar a sala (e não só o módulo que não carrega) cai na tela de falha, e
    // não numa rejeição solta com a tela presa em "Preparando…".
    load()
      .then((module) => {
        if (!live) return;
        const fromUrl = module.trainingLevel(window.location.search);
        // A vida inicial (R3): `?vida=` na URL, ou a escolhida na tela; sem nenhuma, a padrão.
        const hpFromUrl = module.trainingHp(window.location.search);
        if (fromUrl !== null) {
          begin(module, fromUrl, hpFromUrl ?? DEFAULT_CONFIG.hp);
          return;
        }
        const saved = loadLevel(store);
        setStep({
          kind: 'choosing',
          levels: module.TRAINING_LEVELS,
          initial: module.TRAINING_LEVELS.find((level) => level === saved) ?? 'medio',
          initialHp: hpFromUrl ?? DEFAULT_CONFIG.hp,
          choose: (level, hp) => {
            // Uma sala só: o segundo clique antes de a mesa aparecer não cria outra.
            if (!live || dispose !== null) return;
            keep({ level });
            try {
              begin(module, level, hp);
            } catch {
              fail();
            }
          },
        });
      })
      .catch(fail);
    return () => {
      live = false;
      dispose?.();
    };
  }, [keep, load, store]);

  switch (step.kind) {
    case 'loading':
      return <LocalRoomLoading>{TRAINING_LOADING_TEXT}</LocalRoomLoading>;
    case 'failed':
      return <LocalRoomFailed title={TRAINING_FAILED_TITLE} reload={reload} />;
    case 'choosing':
      return <LevelChoice levels={step.levels} initial={step.initial} initialHp={step.initialHp} onChoose={step.choose} />;
    case 'playing':
      return <TrainingTable session={step.session} level={step.level} seedOf={step.seedOf} store={store} />;
  }
}

interface LevelChoiceProps {
  levels: readonly TrainingLevel[];
  initial: TrainingLevel;
  initialHp: number;
  onChoose: (level: TrainingLevel, hp: number) => void;
}

/** O rosto do Coringa de cada nível (decisoes.md 2026-11-25 (3)): feliz no Fácil, sério no Médio, bravo no Difícil. */
const LEVEL_MOOD: Record<TrainingLevel, ResultMood> = { facil: 'feliz', medio: 'serio', dificil: 'bravo' };

/**
 * A escolha do nível (spec da fatia 1, §3.3): um botão grande por nível, com o nome e uma linha, e o inicial já focado. Cada um tem a sua
 * identidade (decisoes.md 2026-11-25 (3), direção A): o carimbo de papel com a faixa da cor do nível e o rosto do Coringa num medalhão.
 */
function LevelChoice({ levels, initial, initialHp, onChoose }: LevelChoiceProps) {
  const [hp, setHp] = useState(initialHp);
  return (
    <Screen>
      <Title>{TRAINING_CHOICE_TITLE}</Title>
      <p className="menu-texto">{TRAINING_CHOICE_HINT}</p>
      <HpChoice value={hp} onChange={setHp} skin="menu" />
      <div role="group" aria-label={TRAINING_CHOICE_LABEL} className="flex flex-col gap-3">
        {levels.map((level) => (
          <button
            key={level}
            type="button"
            // O nome do botão é o texto visível inteiro, nível e linha (WCAG 2.5.3: o axe barra um nome que não o contenha).
            autoFocus={level === initial}
            onClick={() => onChoose(level, hp)}
            data-nivel={level}
            className="carimbo carimbo-grande carimbo-papel menu-carimbo menu-nivel"
          >
            <span aria-hidden="true" data-humor={LEVEL_MOOD[level]} className="menu-nivel-medalha">
              <ResultFace mood={LEVEL_MOOD[level]} />
            </span>
            <span className="menu-nivel-texto">
              <span className="menu-nivel-nome">{LEVEL_NAME[level]}</span>
              {/* Entre itens de flex o espaço some (o layout não muda), mas separa as palavras do nome acessível: "Fácil Joga…", e não "FácilJoga…". */}{' '}
              <span className="menu-nivel-linha">{LEVEL_LINE[level]}</span>
            </span>
          </button>
        ))}
      </div>
      <Button variant="secondary" onClick={goHome}>
        {BACK_HOME_LABEL}
      </Button>
    </Screen>
  );
}

interface TrainingTableProps {
  session: Session;
  level: TrainingLevel;
  seedOf: (gameNo: number) => string;
  store: KeyValueStore;
}

/** "Desafiar um amigo", no fim da partida. */
const goChallenge = (comeback: number | null): void => {
  requestChallenge({ comeback });
  navigate('/jogar');
};

function TrainingTable({ session, level, seedOf, store }: TrainingTableProps) {
  useGameDiagnostic(session, 'TREINO', level, seedOf);
  return (
    <PlayTable
      session={session}
      store={store}
      training={level}
      onNewRoom={goChallenge}
      newRoomLabel={CHALLENGE_LABEL}
      onHome={goHome}
      onExit={goHome}
      concedeWarning={TRAINING_CONCEDE_WARNING}
    />
  );
}
