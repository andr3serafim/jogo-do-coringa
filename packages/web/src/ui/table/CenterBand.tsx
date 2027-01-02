// A faixa central de tinta (spec §3.1 e §10.1): o que é dos dois jogadores e não mora no placar do topo (sub-projeto 6 §3). A
// fase por extenso e de quem é a vez (com "Tempo esgotado" e o turno pausado do relógio, que não cabem na placa do celular), o
// monte e o cemitério. Os números de jogo usam a fonte de texto com algarismos tabulares e nenhuma textura (spec §10.7). Os
// anúncios para leitor de tela saem por uma região viva escondida que mora aqui, fora do relógio (`live`, de `useClock`). No
// treino (spec §2.6) não há prazo: a faixa diz "Treino · Médio, sem relógio" (com o nível do bot), e a mesma região anuncia a vez
// do jogador. Na mesa do replay (`replay`) ela diz "Revendo a partida".
//
// Desde o bloco D dos pontos do playtest (ponto 14, spec do playtest §6.2) a faixa é uma grade de três colunas: a situação da rodada à
// esquerda, o monte e o cemitério no centro da mesa, lado a lado, e o treino (ou o replay) à direita; online a direita fica vazia, e o
// centro segue no centro. O monte é uma pilha de versos; o cemitério, uma lápide de pedra com a carta do topo encostada (a poeira da
// carta que chega é do `Leaving`, que sabe a batida da chegada). As âncoras `data-monte` e `data-cemiterio` continuam: os voos e as cenas medem por elas.
import type { PlayerView } from '@coringa/engine';
import type { ReactNode } from 'react';
import type { ClockFace } from '../../model/clock.ts';
import { pausedTurnShown } from '../../model/clock.ts';
import { GRAVEYARD_EMPTY_TIP, pausedTurnText, REPLAY_BAND_TEXT, TIMES_UP_TEXT, trainingBandText, TUTORIAL_BAND_TEXT } from '../../model/copy.ts';
import type { TrainingLevel } from '../../model/local-room.ts';
import { DROP } from '../../model/drag.ts';
import { FullscreenButton } from '../fullscreen/FullscreenButton.tsx';
import { fullscreenSupported } from '../fullscreen/fullscreen-context.ts';
import { Card, cardName } from '../cards/Card.tsx';
import { useTableUi } from './context.ts';
import { graveyardName, turnText, type TableNames } from './labels.ts';
import type { ClockLive } from './useClock.ts';
import { MausoleumArt } from './MausoleumArt.tsx';
import { useAnim } from '../anim/context.ts';
import { BlockedSeal, useBlockedTip } from '../tip/useBlockedTip.tsx';
import { openTip } from './mark-tip.ts';
import { pileFor } from '../../model/pile.ts';

export interface CenterBandProps {
  view: PlayerView;
  names: TableNames;
  /** A face do relógio (o número mora no placar): aqui só "Tempo esgotado" e o turno pausado. */
  face: ClockFace | null;
  /** O anúncio do relógio ou da vez, para a região viva (`useClock`). */
  live: ClockLive;
  /** Treino contra o bot, e o nível dele: a faixa diz o nível e que não há relógio. */
  training?: TrainingLevel;
  /** A mesa do replay: a faixa diz "Revendo a partida" (vale mais que o treino). */
  replay?: true;
  /** O tutorial (um treino guiado): a faixa diz "Tutorial, sem relógio", e não o nível do bot. */
  tutorial?: true;
  onOpenGraveyard?: () => void;
  /**
   * O carimbo da consulta de ataques especiais (e, online, o do chat ao lado), abaixo do PC: flutua no canto esquerdo, fora da grade. O aviso do relógio (só online) passa
   * então para a coluna da direita, que online fica vazia: ao lado do carimbo sobrariam ~24 px, e ele invadiria o monte.
   */
  guide?: ReactNode;
}

export function CenterBand({ view, names, face, live, training, replay, tutorial, onOpenGraveyard, guide }: CenterBandProps) {
  const note = face?.expired
    ? TIMES_UP_TEXT
    : // O turno de quem espera fica congelado durante a janela de reação do outro; na coleta da fusão, o Ataque congelado é o do dono da janela;
      // no Slot da Sorte, o de quem estava no turno quando o Slot abriu (`pausedTurnShown`).
      face && face.pausedTurnSeconds !== null && pausedTurnShown(view, face)
      ? pausedTurnText(face.pausedTurnSeconds)
      : null;
  const noteText = note ? (
    <p data-numero className="font-texto text-[11px] font-bold leading-tight tabular-nums">
      {note}
    </p>
  ) : null;
  // A ponta direita é do botão da tela cheia, menos no replay, que tem o texto dele ali. O aviso do relógio a divide com ele abaixo do PC (`guide`):
  // no celular em pé o botão cede o lugar; no resto, o aviso chega para o lado.
  const corner = !replay && fullscreenSupported();
  const shared = note !== null && guide !== undefined;
  // As laterais são estreitas no celular: uma palavra comprida (um apelido) quebra em vez de invadir o centro.
  const side = 'text-[11px] font-bold uppercase leading-tight tracking-[0.08em] text-ouro [overflow-wrap:anywhere] pc:text-xs pc:tracking-[0.12em]';
  return (
    <section
      aria-label="Situação da rodada"
      // Com os dois carimbos (96 px), a coluna da esquerda não encolhe até eles: o monte e o cemitério cedem uns pixels para a direita.
      className="relative grid flex-none grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] has-data-chat-botao:grid-cols-[minmax(6rem,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 trilho-madeira px-3 py-1.5 text-papel pc:gap-x-7 pc:px-6 pc:py-1"
    >
      <div className="flex min-w-0 flex-col">
        {/* A fase e a vez só para o leitor de tela (decisoes.md 2026-11-28 (7)): a mesa já mostra de quem é a vez (o relógio, a barra, o placar). */}
        <p className="sr-only">{turnText(view, names)}</p>
        {note && !guide ? noteText : null}
      </div>
      {guide ? <div className="absolute left-3 top-1/2 z-10 -translate-y-1/2">{guide}</div> : null}

      {/* A região viva dos anúncios fica sempre montada: uma região criada já preenchida pode não ser lida. */}
      <div aria-live="assertive" aria-atomic="true" data-anuncio className="sr-only">
        {live.text === '' ? null : <span key={live.id}>{live.text}</span>}
      </div>

      {/* O centro da mesa: o monte e o cemitério, lado a lado. As cartas da faixa são menores que as "mini" da mesa (o tamanho "mini" e a
          pilha leem estas duas variáveis): no PC a faixa fica compacta, ~72 px, porque uma mais alta fazia os campos rolarem em 1440 × 900. */}
      <div className="grid grid-cols-[auto_auto] items-end gap-x-2.5 [--mini-h:36px] [--mini-w:26px] pc:gap-x-5 pc:[--mini-h:44px] pc:[--mini-w:31px]">
        <Deck count={view.deckCount} />
        <Graveyard view={view} onOpen={onOpenGraveyard} />
      </div>

      {/* A coluna da direita existe sempre, para o centro ficar no centro. Na mesa do replay ela diz "Revendo a partida"; no treino e no
          tutorial o "Treino · Médio, sem relógio" ficou só para o leitor de tela (decisoes.md 2026-11-28 (7)). Não é região viva: o anúncio é
          o da vez, acima. */}
      <div className={`flex min-w-0 justify-end text-right ${corner && shared ? 'tablet:pr-14' : ''}`}>
        {note && guide ? noteText : null}
        {face ? null : replay ? (
          <p className={side}>{REPLAY_BAND_TEXT}</p>
        ) : training !== undefined ? (
          <p className="sr-only">{tutorial ? TUTORIAL_BAND_TEXT : trainingBandText(training)}</p>
        ) : null}
      </div>
      {corner ? (
        <div className={`absolute right-3 top-1/2 z-10 -translate-y-1/2 pc:right-6 ${shared ? 'max-tablet:hidden' : ''}`}>
          <FullscreenButton />
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------

/** O monte: uma pilha de até três versos (só desenho) e a conta. É de onde a compra voa (`data-monte`, sub-projeto 6 §8). */
function Deck({ count }: { count: number }) {
  const layers = Math.min(count, 3);
  return (
    <div data-monte className="flex items-center gap-1.5 pc:gap-2.5">
      <span aria-hidden="true" data-monte-vazio={layers === 0 ? '' : undefined} className="monte-pilha">
        {Array.from({ length: layers }, (_, i) => (
          <span key={i} data-monte-verso />
        ))}
      </span>
      <span className="flex flex-col items-start">
        {/* No celular a pilha de versos com o número já diz que é o monte: o rótulo fica só para o leitor de tela. */}
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] max-tablet:sr-only pc:text-[13px]">Monte</span>{' '}
        <span data-numero className="font-texto text-[15px] font-bold tabular-nums pc:text-xl">
          {count}
        </span>
      </span>
    </div>
  );
}

/** As rachas da pedra: desenho original, dois traços. */
function Cracks() {
  return (
    <svg aria-hidden="true" data-rachas viewBox="0 0 120 104" preserveAspectRatio="none" className="lapide-rachas" fill="none">
      <path d="M82 14l-6 14 7 8-5 12" stroke="#2a2420" strokeWidth="1.6" />
      <path d="M22 58l8 6-3 9" stroke="#2a2420" strokeWidth="1.4" />
    </svg>
  );
}

function Graveyard({ view, onOpen }: { view: PlayerView; onOpen: (() => void) | undefined }) {
  const { marked, onSeen } = useTableUi();
  const { mausoleum: scenePose, mausoleumBefore, mausoleumPile, graveHold } = useAnim();
  // A cena só mexe na pilha de quem ganha (a evolução) ou perde o Mausoléu (a fachada esmaece); para os outros, ela chega ao campo do dono.
  const pose = mausoleumPile === 'gain' ? scenePose : null;
  const leaving = mausoleumPile === 'lose' && (scenePose === 'emerging' || scenePose === 'revealing');
  const { graveyard } = view;
  // Durante a carga a pilha segue a mesa de antes; a trava é sempre a de agora (a coleta da fusão não a muda).
  const mausoleum = pose !== 'charging' && pileFor(mausoleumBefore ?? view).mausoleum;
  const { blockedThrough } = pileFor(view);
  const blocked = blockedThrough !== undefined;
  const reason = blocked ? `A coleta está bloqueada até o fim da rodada ${blockedThrough}.` : null;
  // O cemitério que vira monte (2026-12-14): até o último verso descolar, a lápide mostra o cemitério de antes (`graveHold`).
  const count = graveHold?.count ?? graveyard.length;
  const top = graveHold ? graveHold.top : (graveyard.at(-1) ?? null);
  // A lápide vazia explica a regra no mouse e no foco (spec do ritmo de leitura, 2026-12-14), no mesmo cartão da coleta bloqueada.
  const emptyTip = !blocked && !mausoleum && top === null ? GRAVEYARD_EMPTY_TIP : null;
  const { anchorRef, open, handlers, tip } = useBlockedTip<HTMLButtonElement>(onOpen ? (reason ?? emptyTip) : null);
  // Ela não é barrada: o clique segue abrindo o diálogo (que diz o mesmo) e fecha a dica; o balão no clique é só do botão barrado.
  const tipHandlers = handlers !== null && !blocked ? { ...handlers, onClick: () => { if (open) openTip(null); onOpen?.(); } } : handlers;
  const news = graveyard.filter((card) => marked.has(card.id));
  const seen = onSeen && news.length > 0 ? () => news.forEach((card) => onSeen(card.id)) : undefined;
  const baseName = mausoleum && !top ? 'Cemitério vazio, 0 cartas' : graveyardName(count, top === null ? null : cardName(top));
  const name = `${mausoleum ? baseName.replace('Cemitério', 'Mausoléu') : baseName}${blocked ? `, coleta bloqueada até o fim da rodada ${blockedThrough}` : ''}`;
  // A carta de cima fica fora do botão, para o texto visível dele ser só "Cemitério 3": o axe (WCAG 2.5.3, rótulo no nome)
  // exige que o texto visível seja trecho contínuo do nome acessível, que já diz a carta de cima. Com o botão, ela é só desenho. É a
  // primeira filha da caixa, e fica à direita, encostada na pedra (`order-2`). Fica em pé: o Motion mede a carta que voa até aqui, e
  // uma carta inclinada mediria maior do que é.
  const previousTop = pose === 'charging' ? mausoleumBefore?.graveyard.at(-1) : undefined;
  const hasOldTop = previousTop && previousTop.id !== top?.id;
  const farEdge = mausoleum || view.config.resurrectSameTurn ? ' ms-auto' : '';
  // A carta pintada sobre a área do botão deixa o toque chegar ao `::after` que cobre a caixa.
  const cardSlot = `order-2${farEdge}${onOpen ? ' pointer-events-none' : ''}`;
  const card = top ? (
    <span aria-hidden={onOpen ? true : undefined} className={`${cardSlot} relative flex`}>
      {/* A `key` remonta a carta quando o topo muda: a que chega escondida (o `snap` do momento) só começa apagada na montagem. */}
      <Card key={top.id} card={top} size="mini" grave />
      {hasOldTop ? <div className="absolute inset-0"><Card card={previousTop} size="mini" animated={false} grave ghost /></div> : null}
    </span>
  ) : (
    <span aria-hidden="true" className={`${cardSlot} h-(--mini-h) w-(--mini-w) rounded-[3px] border-[1.5px] border-dashed border-papel/50`} />
  );
  const label = (
    <span className="flex flex-col items-start">
      <span className={mausoleum ? 'sr-only' : 'lapide-gravado text-[9px] font-bold uppercase tracking-[0.1em] pc:text-xs pc:tracking-[0.05em]'}>{mausoleum ? 'Mausoléu' : 'Cemitério'}</span>
      {/* Entre itens de flex o espaço some (o layout não muda), mas separa as palavras do texto visível: "Cemitério vazio", e não "Cemitériovazio". */}{' '}
      <span className="flex items-center gap-1.5">
        {mausoleum ? null : top ? (
          <span data-numero className="font-texto text-[15px] font-bold leading-tight tabular-nums pc:text-xl">
            {count}
          </span>
        ) : (
          // O "vazio" só para o leitor de tela (decisoes.md 2026-11-28 (7)): a lápide sem carta já diz que está vazia.
          <span className="sr-only">vazio</span>
        )}
      </span>
    </span>
  );
  // Só desenho, depois da carta e do botão: as rachas, o canto de papel da segunda carta (a de verdade poria outro `data-card-id` na
  // mesa, e os voos e as cenas procuram as cartas por ele).
  const art = (
    <>
      {pose === 'charging' ? <span className="lapide mausoleu-pedra" aria-hidden="true"><Cracks /></span> : null}
      {pose === 'charging' ? <span className="lapide mausoleu-silhueta-lapide" aria-hidden="true" /> : null}
      {mausoleum ? <MausoleumArt /> : <Cracks />}
      {pose === 'charging' || pose === 'emerging' || pose === 'revealing' ? <MausoleumArt silhouette /> : null}
      {leaving ? <MausoleumArt leaving /> : null}
      {!mausoleum && count >= 2 ? <span aria-hidden="true" data-segunda className="lapide-segunda" /> : null}
    </>
  );
  const box = 'lapide relative flex min-h-11 items-end gap-1.5 px-2 pb-1 pt-2.5 pc:gap-2.5 pc:px-3 pc:pb-1 pc:pt-1.5';
  const styles = { 'data-mausoleu': mausoleum ? '' : undefined, 'data-mausoleu-cena': pose ?? (leaving ? 'perde' : undefined), 'data-mausoleu-regra': view.config.resurrectSameTurn ? '' : undefined, 'data-coleta-bloqueada': blocked ? '' : undefined };
  if (onOpen) {
    // Na lápide, o ::after estende o rótulo sobre a caixa. No Mausoléu, o botão inteiro ocupa a caixa e ancora o balão.
    const buttonPosition = mausoleum ? 'absolute inset-0 flex items-center px-2 pc:px-3' : 'self-center after:absolute after:inset-0';
    return (
      <div
        data-cemiterio=""
        data-lapide=""
        {...styles}
        data-soltar={DROP.graveyard}
        className={`${box} has-[:focus-visible]:shadow-[0_0_0_6px_var(--color-tinta)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ouro`}
      >
        {card}
        <button
          ref={anchorRef}
          type="button"
          aria-label={name}
          aria-disabled={blocked || undefined}
          aria-expanded={blocked ? open : undefined}
          data-barrado={blocked ? '' : undefined}
          className={`${buttonPosition} bg-transparent p-0 text-left text-papel focus-visible:shadow-none focus-visible:outline-none`}
          onClick={onOpen}
          onPointerEnter={seen}
          onPointerDown={seen}
          onFocus={seen}
          {...tipHandlers}
        >
          {label}
          {tip}
        </button>
        {art}
        {blocked ? <BlockedSeal /> : null}
      </div>
    );
  }
  return (
    <div data-cemiterio="" data-lapide="" {...styles} data-soltar={DROP.graveyard} className={box} onPointerEnter={seen} onPointerDown={seen}>
      {card}
      <span className="self-center">{label}</span>
      {mausoleum || blocked ? <span className="sr-only">{name}</span> : null}
      {art}
      {blocked ? <BlockedSeal /> : null}
    </div>
  );
}
