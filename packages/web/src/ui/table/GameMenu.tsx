// O menu da partida (spec §2.4, §7), na moldura de feltro da consulta de ataques especiais (`FeltDialog`, 2026-12-16): em "Partida", copiar o
// link da sala, o resumo das regras, Desistir (com confirmação), sair do treino e sair do jogo; em "Preferências", as chaves (movimento reduzido, som,
// música), o volume e a aparência; no pé, a versão publicada. O Fechar fica no topo, ao lado do título. É um `<dialog>` modal; o resumo
// e a confirmação são diálogos irmãos, abertos por cima dele, e o menu continua aberto por baixo (o foco volta ao botão que os abriu).
//
// Não conhece a sessão, o armazenamento nem o HTTP: recebe as preferências e os ouvintes por props, e o que depende da
// sala (o link, a versão) é opcional e some quando falta. Assim o treino contra o bot usa o mesmo menu.
import type { Look } from '@coringa/protocol';
import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  CHOICES_NOT_SAVED_TEXT,
  CONCEDE_LABEL,
  CONCEDE_TITLE,
  CONCEDE_WARNING,
  CONFIRM_LABEL,
  COPY_LINK_LABEL,
  MENU_MATCH_SECTION,
  MENU_PREFS_SECTION,
  EXIT_TRAINING_LABEL,
  LEAVE_GAME_LABEL,
  LEAVE_GAME_TITLE,
  LEAVE_GAME_WARNING,
  MENU_LABEL,
  MUSIC_LABEL,
  MUSIC_VOLUME_LABEL,
  REDUCE_MOTION_LABEL,
  REDUCE_MOTION_SYSTEM_HINT,
  RULES_LABEL,
  SOUND_LABEL,
  trainingLevelText,
  TUTORIAL_MENU_TEXT,
  versionText,
} from '../../model/copy.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import type { Prefs } from '../../model/storage.ts';
import { useUnsaved } from '../account-context.ts';
import { useSystemReducedMotion } from '../anim/useReducedMotion.ts';
import { copyText } from '../clipboard.ts';
import { FullscreenPrefs } from '../fullscreen/FullscreenPrefs.tsx';
import { LookChoice } from '../LookChoice.tsx';
import { Slider, Switch } from '../parts.tsx';
import { COPY_FAILED, LINK_COPIED } from '../text.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { FELT_SECTION_TITLE, FeltDialog } from './FeltDialog.tsx';
import { RulesDialog } from './RulesDialog.tsx';

// As ações do menu são o carimbo em relevo de papel, como os botões da mesa (decisoes.md 2026-12-01 (13)); o Desistir, com a borda e o texto
// vermelhos.
const BASE = 'carimbo carimbo-papel min-h-11 px-4 py-1.5 text-left font-bold disabled:opacity-60';
const ITEM = BASE;
const DANGER = `${BASE} border-vermelho text-vermelho`;

export interface MenuButtonProps {
  onClick: () => void;
  /** Onde o botão mora: na capa colorida (tinta) ou na coluna escura do histórico (papel). */
  tone?: 'tinta' | 'papel';
  /** Visibilidade por ponto de quebra: o celular e o PC têm cada um o seu botão, e o CSS esconde um deles. */
  className?: string;
}

/** O botão que abre o menu (alvo de toque de 44 px). */
export function MenuButton({ onClick, tone = 'tinta', className = '' }: MenuButtonProps) {
  // O carimbo em relevo (decisoes.md 2026-12-01 (14)): no fundo claro, o de papel com o ícone de tinta; no escuro (o campo), o de tinta.
  const color = tone === 'tinta' ? 'carimbo-papel' : 'carimbo-tinta';
  return (
    <button
      type="button"
      aria-label={MENU_LABEL}
      aria-haspopup="dialog"
      onClick={onClick}
      className={`carimbo grid size-11 place-items-center ${color} ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5" fill="currentColor">
        <circle cx="12" cy="5" r="2.2" />
        <circle cx="12" cy="12" r="2.2" />
        <circle cx="12" cy="19" r="2.2" />
      </svg>
    </button>
  );
}

export interface GameMenuProps {
  open: boolean;
  onClose: () => void;
  prefs: Prefs;
  /** As preferências novas: quem chama guarda no armazenamento e avisa a sessão. */
  onPrefs: (prefs: Prefs) => void;
  /** O link da sala; sem ele (treino) não há o que copiar. */
  inviteLink?: string;
  /** Busca a versão publicada, uma vez a cada abertura do menu; `null` ou falha não mostram nada. Tem que ser estável. */
  loadVersion?: () => Promise<string | null>;
  /** Só no treino: sai da partida na hora, sem resultado (a sala local não tem o que avisar a ninguém). */
  onExit?: () => void;
  /** O aviso da confirmação de Desistir (padrão: perder por W.O.). O treino não tem W.O. e diz só que a partida se perde. */
  concedeWarning?: ReactNode;
  /** Só no treino: o nível do bot, escrito logo abaixo do título ("Treino · Médio"). */
  trainingLevel?: TrainingLevel;
  /** O tutorial (um treino guiado): o menu diz "Tutorial" no lugar do nível do bot. */
  tutorial?: true;
  /**
   * A aparência das cartas (decks e raças, fatia 1): com ela, o seletor aparece abaixo das chaves. Só o treino a passa: na sala online a
   * aparência é a do assento (fatia 3, que mostra o `lookNote` no lugar), e o tutorial é sempre de cordel.
   */
  look?: { value: Look; onChange: (look: Look) => void };
  /** Uma linha no lugar do seletor quando `look` não vem (a sala online, H3: a aparência da sala é a do assento). */
  lookNote?: string;
  /** Há partida em curso para desistir. */
  canConcede: boolean;
  /** Sem conexão não dá para desistir (o pedido se perderia). */
  concedeDisabled: boolean;
  onConcede: () => void;
  /** "Sair do jogo". Com uma partida online em curso, só depois da confirmação: quem chama desiste dela antes de sair. */
  onLeaveGame: () => void;
}

type Feedback = 'copied' | 'copyFailed' | null;

export function GameMenu({
  open,
  onClose,
  prefs,
  onPrefs,
  inviteLink,
  loadVersion,
  onExit,
  concedeWarning = CONCEDE_WARNING,
  trainingLevel,
  tutorial,
  look,
  lookNote,
  canConcede,
  concedeDisabled,
  onConcede,
  onLeaveGame,
}: GameMenuProps) {
  const titleId = useId();
  const systemReduced = useSystemReducedMotion();
  const unsaved = useUnsaved();
  const [rulesOpen, setRulesOpen] = useState(false);
  /** O que se confirma: desistir, ou sair do jogo no meio de uma partida online. */
  const [confirm, setConfirm] = useState<'concede' | 'leave' | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [version, setVersion] = useState<string | null>(null);

  // Fechar o menu leva junto o que ele abriu e o aviso de "copiado". Estado derivado na renderização, sem efeito.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setRulesOpen(false);
      setConfirm(null);
      setFeedback(null);
    }
  }

  // A partida que acaba com a confirmação aberta (o oponente desistiu, o tempo estourou) a fecha: não há mais o que
  // desistir, e ela não fica armada para quando uma partida nova (revanche) começar.
  if (!canConcede && confirm !== null) setConfirm(null);

  // A versão publicada: uma busca a cada abertura. Falhar não é erro; só não aparece nada.
  useEffect(() => {
    if (!open || loadVersion === undefined) return;
    let live = true;
    loadVersion().then(
      (found) => {
        if (live && found !== null) setVersion(found);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [open, loadVersion]);

  async function copy(link: string) {
    setFeedback((await copyText(link)) ? 'copied' : 'copyFailed');
  }

  const sectionId = useId();
  return (
    <>
      <FeltDialog open={open} onClose={onClose} title={MENU_LABEL} titleId={titleId}>
        {trainingLevel === undefined ? null : (
          <p className="-mt-2 text-xs font-extrabold uppercase tracking-wide text-ouro">
            {tutorial ? TUTORIAL_MENU_TEXT : trainingLevelText(trainingLevel)}
          </p>
        )}

        <section aria-labelledby={`${sectionId}-partida`} className="flex flex-col gap-2">
          <h3 id={`${sectionId}-partida`} className={FELT_SECTION_TITLE}>
            {MENU_MATCH_SECTION}
          </h3>
          {inviteLink === undefined ? null : (
            <>
              <button type="button" className={ITEM} onClick={() => void copy(inviteLink)}>
                {COPY_LINK_LABEL}
              </button>
              <div aria-live="polite">
                {feedback === null ? null : <p className="font-bold">{feedback === 'copied' ? LINK_COPIED : COPY_FAILED}</p>}
              </div>
            </>
          )}
          <button type="button" className={ITEM} onClick={() => setRulesOpen(true)}>
            {RULES_LABEL}
          </button>
          {canConcede ? (
            <button type="button" disabled={concedeDisabled} className={DANGER} onClick={() => setConfirm('concede')}>
              {CONCEDE_LABEL}
            </button>
          ) : null}
          {onExit ? (
            <button type="button" className={ITEM} onClick={onExit}>
              {EXIT_TRAINING_LABEL}
            </button>
          ) : null}
          {/* Sem conexão ele segue aceso: ninguém fica preso na tela cheia. */}
          <button type="button" className={ITEM} onClick={() => (canConcede && trainingLevel === undefined ? setConfirm('leave') : onLeaveGame())}>
            {LEAVE_GAME_LABEL}
          </button>
        </section>

        <section aria-labelledby={`${sectionId}-preferencias`} className="flex flex-col gap-2 border-t border-dashed border-papel/25 pt-3">
          <h3 id={`${sectionId}-preferencias`} className={FELT_SECTION_TITLE}>
            {MENU_PREFS_SECTION}
          </h3>
          <FullscreenPrefs />
          <Switch
            label={REDUCE_MOTION_LABEL}
            checked={prefs.reduceMotion || systemReduced}
            disabled={systemReduced}
            why={REDUCE_MOTION_SYSTEM_HINT}
            hint={systemReduced ? REDUCE_MOTION_SYSTEM_HINT : undefined}
            onChange={(reduceMotion) => onPrefs({ ...prefs, reduceMotion })}
          />
          <Switch label={SOUND_LABEL} checked={prefs.sound} onChange={(sound) => onPrefs({ ...prefs, sound })} />
          <Switch label={MUSIC_LABEL} checked={prefs.music} onChange={(music) => onPrefs({ ...prefs, music })} />
          <Slider label={MUSIC_VOLUME_LABEL} value={prefs.musicVolume} onChange={(musicVolume) => onPrefs({ ...prefs, musicVolume })} />
          {look === undefined ? (
            lookNote === undefined ? null : <p className="text-sm">{lookNote}</p>
          ) : (
            <div className="mt-1">
              <LookChoice value={look.value} onChange={look.onChange} />
            </div>
          )}
          {unsaved ? (
            <p role="alert" className="font-bold">
              {CHOICES_NOT_SAVED_TEXT}
            </p>
          ) : null}
        </section>

        {version === null ? null : (
          <p data-numero className="border-t-[3px] border-ouro/50 pt-3 font-texto text-sm tabular-nums text-papel/80">
            {versionText(version)}
          </p>
        )}
      </FeltDialog>

      <RulesDialog open={open && rulesOpen} onClose={() => setRulesOpen(false)} />
      <ConfirmDialog
        open={open && confirm !== null}
        title={confirm === 'leave' ? LEAVE_GAME_TITLE : CONCEDE_TITLE}
        text={
          confirm === 'leave' ? (
            <>
              {LEAVE_GAME_WARNING} {concedeWarning}
            </>
          ) : (
            concedeWarning
          )
        }
        confirmLabel={confirm === 'leave' ? LEAVE_GAME_LABEL : CONFIRM_LABEL}
        felt
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (confirm === 'leave') onLeaveGame();
          else onConcede();
          onClose();
        }}
      />
    </>
  );
}
