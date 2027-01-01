// A metade da mesa de um jogador, na capa colorida dele (spec §3.1 e §10.1): a Guarda e os buffs, as marcas de estado e as
// duas fileiras; no do oponente, a mão dele (o verso das cartas), a presença e o Equipar. O Coringa, o apelido e a vida moram no
// placar do topo (sub-projeto 6 §3). Em cima o oponente (verde), embaixo você (rosa); os dois se distinguem por posição e por
// rótulo, nunca só pela cor. O arranjo (celular em coluna, PC em colunas) é de CSS: a árvore é uma só.
import { defenseHealActive, fullDefense, graveyardIsBlocked, isSilenced, lifeStealActive, lifeStealPercent, ownsPermanentMausoleum, type PlayerView, type PublicPlayer, type SpecialCard } from '@coringa/engine';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { cardDropKey, DROP, type DropKey } from '../../model/drag.ts';
import { rowKey } from '../../model/effects.ts';
import { zoneLevel, type ZoneKind, type ZoneLevel } from '../../model/zone-level.ts';
import { BlowMarks } from '../anim/BlowMarks.tsx';
import { useAnim } from '../anim/context.ts';
import { CardBack } from '../cards/Card.tsx';
import { useTableUi } from './context.ts';
import {
  AbsoluteAttackIcon,
  AbsoluteDefenseIcon,
  AttackBuffIcon,
  DefenseBuffIcon,
  FortressIcon,
  GuardIcon,
  HealIcon,
  LifeStealIcon,
  LockIcon,
  ReflectIcon,
  VACANCY_ART_CLASS,
  VacancyArt,
} from './icons.tsx';
import { lifeStealName, plateLine, type PlateKind } from '../../model/copy.ts';
import { ABSOLUTE_WAITS, SHIELD_WAITS } from '../../model/effect-copy.ts';
import { handCountText, resurrectionsText } from './labels.ts';
import { EffectMarks } from './EffectMarks.tsx';
import { MarkFigure } from './MarkFigure.tsx';
import { MausoleumIcon } from './MausoleumIcon.tsx';
import { ResurrectIcon } from './ResurrectIcon.tsx';
import { Row } from './Row.tsx';
import { rowHasBonus, RowBonus } from './RowBonus.tsx';
import { useLandingHold, withoutCards } from './landing-hold.ts';
import { TableCard } from './TableCard.tsx';
import { MirrorMark } from './MirrorMark.tsx';
import { ZonePower } from './ZonePower.tsx';

export interface PlayerFieldProps {
  side: 'self' | 'opponent';
  view: PlayerView;
  player: PublicPlayer;
  /** Apelido (os nomes dos grupos e das listas do campo; o apelido visível mora no placar). */
  name: string;
  /** Oponente fora da sala (só no campo dele). */
  away?: boolean;
  /** O que ele faz no Equipar: "pronto" ou, sem a nuvem de pensamento (replay, batidas), "montando 3 cartas…" (só no campo dele, só no Equipar). */
  equip?: string;
  /** A nuvem de pensamento dele está no placar: o `equip` some, mas guarda a linha (o campo não muda de altura quando o "pronto" chega). */
  thinking?: boolean;
  /** Controles do cabeçalho do oponente no celular (o botão do histórico). */
  tool?: ReactNode;
  /** A conversa aberta (`ChatTalk`), por cima do campo dele sem mudar o tamanho de nada. */
  talk?: ReactNode;
}

export function PlayerField({ side, view, player, name, away = false, equip, thinking = false, tool, talk }: PlayerFieldProps) {
  const self = side === 'self';
  const { desolated: desolatedRows } = useTableUi();
  const anim = useAnim();
  const rowLabel = (kind: 'ataque' | 'defesa') => (self ? `Sua fileira de ${kind}` : `Fileira de ${kind} de ${name}`);
  const limit = view.config.rowLimit;
  // O ouro de quem lidera só no momento da luta (pedido do autor, 2026-12-08): antes de atacar (o turno de Ataque, de quem for) e enquanto o
  // ataque é respondido. No Equipar e nas outras escolhas, nenhum.
  const fight = view.phase.kind === 'ATTACK_MAIN' || view.phase.kind === 'REACTION';
  const attack = (
    <Row
      label={rowLabel('ataque')}
      kind="ATK"
      side={player}
      limit={limit}
      aim={self ? 'up' : 'down'}
      droppable={self}
      targets={!self}
      showLead={fight}
    />
  );
  const defense = (
    <Row
      label={rowLabel('defesa')}
      owner={self ? undefined : name}
      kind="DEF"
      side={player}
      limit={limit}
      aim={self ? 'up' : 'down'}
      droppable={self}
      targets={!self}
      showLead={fight}
    />
  );
  // O campo com uma fileira desolada perde a cor (sub-projeto 6 §7.4).
  const apagado = (['ATK', 'DEF'] as const).some((kind) => {
    const key = rowKey(player.id, kind);
    return anim.desolated(key, desolatedRows.has(key));
  });
  // No seu campo não sobra nada do Coringa: a mão é a de baixo e a vida mora no placar.
  const info = self ? null : <Info player={player} name={name} away={away} equip={equip} thinking={thinking} tool={tool} />;
  const zones = <Zones player={player} name={name} view={view} self={self} />;

  return (
    <section
      aria-label={self ? 'Seu campo' : `Campo de ${name}`}
      data-campo={player.id}
      data-apagado={apagado ? '' : undefined}
      // O pano de feltro do dono (a mesa no Feltro, spec 2026-11-19 §5): rosa o seu, verde o do oponente; o texto do campo em papel.
      className={`campo feltro relative isolate px-3 py-2.5 text-papel pc:min-h-[286px] pc:px-6 pc:py-5 pc-baixo:min-h-0 pc-baixo:py-(--campo-py) ${self ? 'feltro-voce' : 'pc:flex pc:flex-col pc:justify-end feltro-oponente'}`}
    >
      <span aria-hidden="true" data-grao className="grao pointer-events-none absolute inset-0 -z-10 opacity-30 mix-blend-multiply" />
      {/* `--limite`: as vagas de uma fileira, para o CSS achar o vão entre elas e os totais (onde ficam os efeitos ativos no PC). */}
      <div className={`campo-grade ${self ? 'campo-grade--voce' : 'campo-grade--oponente'}`} style={{ '--limite': limit } as CSSProperties}>
        {self ? (
          <>
            <div className="campo-filas">
              {attack}
              {defense}
            </div>
            {zones}
            {info}
          </>
        ) : (
          <>
            {info}
            {talk}
            {zones}
            <div className="campo-filas">
              {defense}
              {attack}
            </div>
          </>
        )}
      </div>
      <BlowMarks player={player.id} />
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// O oponente: a mão (o verso das cartas), a presença, o Equipar e os botões do celular

interface InfoProps {
  player: PublicPlayer;
  name: string;
  away: boolean;
  equip: string | undefined;
  thinking: boolean;
  tool: ReactNode;
}

function Info({ player, name, away, equip, thinking, tool }: InfoProps) {
  const anim = useAnim();
  const dealtBacks = anim.backs(player.id);
  const flyingBacks = anim.backsAt(player.id);
  /** O atraso do verso `index` (os que chegam são os últimos da mão), em leque; `null` para os que já estavam. */
  const backAt = (deal: { count: number; delay: number; stagger: number } | null, index: number): number | null => {
    // A compra pode contar mais cartas que os versos novos (as numéricas vão para o painel dele): o leque conta dos versos que há.
    const first = Math.max(0, player.handCount - (deal?.count ?? 0));
    // Arredondado ao milissegundo: a soma em segundos deixa resto de ponto flutuante (0,7799… em vez de 0,78).
    return deal === null || index < first ? null : Math.round((deal.delay + (index - first) * deal.stagger) * 1000) / 1000;
  };
  return (
    <div className="campo-info">
      {/* A âncora de onde sai a numérica revelada no Equipar dele (o voo da revelação, 2026-12-14). */}
      <div data-area-mao={player.id} className="area-mao flex min-w-0 items-center gap-1.5">
        <span aria-hidden="true" className="text-[10px] font-bold uppercase tracking-[0.12em] pc:text-[13px]">
          Mão
        </span>
        {/* Sem lugar para todos (a mão cheia ao lado dos botões), os versos se sobrepõem em leque: a vaga de cada um encolhe, menos a do último. */}
        <span role="img" aria-label={handCountText(name, player.handCount)} className="flex min-w-0 items-center gap-[3px]">
          {Array.from({ length: player.handCount }, (_, index) => (
            // As cartas que o `CardsDealt` traz (as últimas da mão) esmaecem na batida dela, em leque, e voam do monte (fatia 5). As que chegam
            // depois de um Slot remontam quando o segmento delas abre: o esmaecer conta dali. A chave lê o voo primeiro: ele dura além do fim
            // das batidas (o `busy`), e uma chave que voltasse ao segmento 0 ali remontaria as cartas e tocaria o voo do monte outra vez.
            <span key={`${index}:${(flyingBacks ?? dealtBacks)?.segment ?? 0}`} className="flex min-w-[5px] last:flex-none">
              <CardBack enter={backAt(dealtBacks, index)} fly={backAt(flyingBacks, index)} />
            </span>
          ))}
        </span>
      </div>
      {away || equip ? (
        <div className="area-nome min-w-0">
          {away ? <p className="text-xs font-bold">fora da sala</p> : null}
          {equip ? <p className={`text-xs font-bold ${thinking ? 'invisible' : ''}`}>{equip}</p> : null}
        </div>
      ) : null}
      {tool ? <div className="area-ferr">{tool}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Guarda, buffs, Reflect e as marcas de estado

function Zones({ player, name, view, self }: { player: PublicPlayer; name: string; view: PlayerView; self: boolean }) {
  const anim = useAnim();
  // Cada marca é só a figura (decisoes.md 2026-11-23 (8)): o medalhão com a figura de antes (decisoes.md 2026-11-01 (1)); o nome e a linha do
  // que ela faz, do lado de quem a vê, ficam no nome acessível e na dica (`MarkFigure`).
  const plates: ReactNode[] = [];
  const icon = 'size-4 pc:size-[22px]';
  // No PC largo, os efeitos ativos ficam no centro do campo, maiores: o tamanho vem do CSS (`--marca-figura`, no `.campo-estado`).
  const markIcon = 'size-4 pc:size-(--marca-figura,22px)';
  // O Mausoléu é uma casa inteira: do tamanho das outras figuras, some no medalhão; um pouco maior, preenche o disco sem a base passar dele.
  const mausoleumIcon = 'size-[17px] pc:size-[calc(var(--marca-figura,22px)*1.35)]';
  const mark = (kind: PlateKind, markName: string, art: ReactNode, count?: number, seal?: string) => (
    <li key={kind} data-placa-estado={kind}>
      <MarkFigure kind={kind} id={`${player.id}-${kind}`} name={markName} does={plateLine(kind, self, view)} icon={art} count={count} seal={seal} large />
    </li>
  );
  // Os efeitos ativos vêm primeiro: são eles que mudam a jogada de agora. `isSilenced` segura os Absolutos.
  const silenced = isSilenced(player);
  const shown = anim.effects(player.id, player.effects);
  if (shown.effects && view.config.effects) plates.push(<EffectMarks key="efeitos" player={player.id} shown={shown} self={self} rules={view.config.effects} />);
  if (player.effects?.shieldOwed) plates.push(mark('defesa', SHIELD_WAITS, <AbsoluteDefenseIcon className={`${markIcon} opacity-40 grayscale`} />));
  if (player.absoluteDefense) plates.push(mark('defesa', 'Defesa Absoluta', <AbsoluteDefenseIcon className={markIcon} />));
  // A figura do Mausoléu fica no campo do dono, à vista dos dois (como a cura passiva): a pilha do centro só vira Mausoléu para ele.
  // Durante a carga da fusão, a figura segue a mesa de antes e chega com a revelação; a que vai chegar já ocupa o lugar, invisível,
  // para a cena do oponente pousar nela.
  const before = anim.mausoleumBefore;
  const owner = before ? (before.self.id === player.id ? before.self : before.opponent) : player;
  const shownPermanent = ownsPermanentMausoleum(before ?? view, player.id);
  const shownTemporary = owner.temporaryMausoleumThroughRound !== undefined;
  const arriving = !shownPermanent && !shownTemporary && (ownsPermanentMausoleum(view, player.id) || player.temporaryMausoleumThroughRound !== undefined);
  const permanent = arriving ? ownsPermanentMausoleum(view, player.id) : shownPermanent;
  const temporaryThrough = arriving ? player.temporaryMausoleumThroughRound : owner.temporaryMausoleumThroughRound;
  const temporary = temporaryThrough !== undefined;
  if (permanent || temporary) {
    const mode = permanent && temporary ? 'permanente e temporário' : permanent ? 'permanente' : 'temporário';
    const blockedThrough = graveyardIsBlocked(view, player) ? player.collectionBlockedThroughRound : undefined;
    // Frases inteiras, como as das outras marcas (`plateLine`): o que ele permite, até quando dura e a trava, se houver.
    const who = self ? { forms: 'você forma', blocked: 'As suas coletas' } : { forms: 'ele forma', blocked: 'As coletas dele' };
    const until = blockedThrough === undefined ? '' : ` ${who.blocked} estão bloqueadas até o fim da rodada ${blockedThrough}.`;
    const expiry = temporary ? ` ${permanent ? 'O temporário' : 'Ele'} acaba no fim da rodada ${temporaryThrough}.` : '';
    plates.push(
      <li key="mausoleu" data-placa-estado="mausoleu" data-mausoleu-chegando={arriving ? '' : undefined} aria-hidden={arriving || undefined} className={arriving ? 'invisible' : undefined}>
        <MarkFigure
          kind="mausoleu"
          id={`${player.id}-mausoleu`}
          name={`Mausoléu ${mode}`}
          does={`Quando ${who.forms} uma quadra, pode recolher do cemitério 1 carta numérica e 1 especial.${expiry}${until}`}
          icon={<MausoleumIcon className={mausoleumIcon} />}
          large
        />
      </li>,
    );
  }
  // Enquanto houver 2 K ou mais na Guarda (a regra é do motor): as numéricas da Defesa que caem curam o dono.
  if (defenseHealActive(player, view.config)) plates.push(mark('cura', 'Cura passiva', <HealIcon className={markIcon} />));
  if (player.resurrectionCount > 0) {
    // O número visível do selo vai no nome acessível (WCAG 2.5.3): "2 Ressurreições disponíveis".
    plates.push(mark('res', resurrectionsText(player.resurrectionCount), <ResurrectIcon className={markIcon} />, player.resurrectionCount));
  }
  // Um sinal só para os 4 J (regras 27): armado, ou, depois do Absoluto, o Roubo de vida com a porcentagem de agora. A troca segue a linha do tempo.
  const steals = anim.lifeSteal(player.id, lifeStealActive(player, view.config));
  if (steals) {
    plates.push(mark('roubo', lifeStealName(player, view.config), <LifeStealIcon className={markIcon} />, undefined, `${lifeStealPercent(player, view.config)}%`));
  } else if (player.attackBuffs.length >= view.config.buffLimit) {
    plates.push(mark('ataque', silenced ? ABSOLUTE_WAITS : 'Ataque Absoluto armado', <AbsoluteAttackIcon className={silenced ? `${markIcon} opacity-40 grayscale` : markIcon} />));
  }
  // Os K das duas primeiras rodadas (regras 19) que chegaram ao limite: o Juízo Final travado, explicado na dica. Com a Guarda já abaixo
  // do limite, o selo sai (a trava só se desfaz no motor quando entra o próximo K).
  if (player.exodiaLocked === true && player.guard.length >= view.config.exodiaGuard) plates.push(mark('juizo', 'Juízo Final travado', <LockIcon className={markIcon} />));

  // Os bônus em escala acompanham a mesa que toca, como o total e o ouro de quem lidera: a carta que ainda voa até a zona só conta no pouso
  // dela, e o escudo de ouro dos Q (a Defesa Absoluta) chega e sai com a insígnia do retrato.
  const hold = useLandingHold([...player.guard, ...player.attackBuffs, ...player.defenseBuffs].map((card) => card.id));
  const landed = hold.pending.size === 0 ? player : withoutCards(player, hold.pending);
  const settled = { ...landed, absoluteDefense: anim.insignia(player.id, player.absoluteDefense), absoluteSpent: steals };
  // A Fortaleza (os 4 Q sem o escudo) só depois que o escudo acaba de verdade: durante a cena do começo dele a insígnia ainda não chegou, e
  // os 4 Q seguem na muralha, como antes do escudo.
  const queens = zoneLevel('Q', settled, view.config);
  const queenLevel = queens === 4 && player.absoluteDefense ? 2 : queens;
  if (fullDefense(landed, view.config)) plates.push(mark('fortaleza', 'Fortaleza', <FortressIcon className={markIcon} />));
  // Os selos de bônus das fileiras (prévia do autor, 2026-12-21): no centro do campo, antes dos efeitos, na ordem das fileiras do campo.
  const bonus = (self ? (['ATK', 'DEF'] as const) : (['DEF', 'ATK'] as const)).map((kind) => <RowBonus key={`selos-${kind}`} side={player} kind={kind} />);
  const hasBonus = (['ATK', 'DEF'] as const).some((kind) => rowHasBonus(player, kind) || (anim.fx.prizeLost?.player === player.id && !anim.reduced));
  const marks = plates.length > 0 || hasBonus ? (
    // O toque numa figura abre a dica dela e preserva a batida do palco.
    <ul role="list" aria-label={`Estado do Coringa de ${name}`} data-sem-pulo="" className="campo-estado">
      {bonus}
      {plates}
    </ul>
  ) : null;
  // No lado de baixo, o Mausoléu e os selos de bônus das fileiras ficam junto a elas, acima dos Bônus que podem escapar da vista no celular
  // (a gaveta da mão os cobre).
  // As marcas dos 4 J (o Absoluto armado e o Roubo de vida, regras 27) também: uma vira a outra no mesmo lugar, sem mexer na mesa.
  const fourJacks = view.config.lifeSteal !== undefined && player.attackBuffs.length >= view.config.buffLimit;
  const nearRows = self && (shown.effects !== undefined || permanent || temporary || hasBonus || fourJacks);

  // No seu campo, a zona inteira recebe a carta da mão (J, Q, K); no do oponente, cada carta é um alvo possível (A, Selvagem, Sacrifício).
  const guard = (
    <Zone
      key="guarda"
      label="Guarda"
      icon={<GuardIcon className={ZONE_ICON} />}
      cards={player.guard}
      count
      drop={self ? DROP.guard : 'targets'}
      power={{ kind: 'K', level: zoneLevel('K', settled, view.config) }}
      pending={hold.pending}
    />
  );
  const attackBuffs = (
    <Zone
      key="ataque"
      label="Bônus de ataque"
      icon={<AttackBuffIcon className={ZONE_ICON} />}
      cards={player.attackBuffs}
      wildAs="J"
      drop={self ? DROP.attackBuffs : 'targets'}
      power={{ kind: 'J', level: steals ? 4 : zoneLevel('J', settled, view.config) }}
      pending={hold.pending}
    />
  );
  const defenseBuffs = (
    <Zone
      key="defesa"
      label="Bônus de defesa"
      icon={<DefenseBuffIcon className={ZONE_ICON} />}
      cards={player.defenseBuffs}
      wildAs="Q"
      drop={self ? DROP.defenseBuffs : 'targets'}
      power={{ kind: 'Q', level: queenLevel }}
      pending={hold.pending}
    />
  );
  // A ordem espelha as fileiras (pedido do autor, 2026-12-08): o Bônus de ataque fica junto da fileira de Ataque, perto do centro da mesa, e a
  // Guarda na ponta de fora. No seu campo, de cima para baixo: ataque, defesa, Guarda; no do oponente, Guarda, defesa, ataque.
  const zones = self ? [attackBuffs, defenseBuffs, guard] : [guard, defenseBuffs, attackBuffs];
  const reflect = player.reflect ? (
    <Zone
      label="Reflect ativo"
      figure={
        <MarkFigure kind="reflect" id={`${player.id}-reflect`} name="Reflect ativo" does={plateLine('reflect', self, view)} icon={<ReflectIcon className={icon} />} />
      }
      icon={<ReflectIcon className={ZONE_ICON} />}
      listLabel="Cartas do Reflect"
      mark={<MirrorMark owner={player.id} />}
      cards={[player.reflect.k, player.reflect.j, player.reflect.q]}
      wildAs={{ 1: 'J', 2: 'Q' }}
    />
  ) : null;

  return (
    <div className="campo-zonas">
      {nearRows ? marks : null}
      {/* O Reflect fica na ponta de fora, como a Guarda: o Bônus de ataque segue colado à fileira de Ataque. */}
      {self ? null : reflect}
      {zones}
      {self ? reflect : null}
      {nearRows ? null : marks}
    </div>
  );
}

/**
 * A figura no título de uma zona: desenhada 20% maior (pedido do autor, 2026-12-12) por `scale`, sobre a caixa de 14/16 px de antes. A caixa
 * não cresce: o rótulo não quebra em mais uma linha e o campo do celular fica da altura de antes (a marca e as fileiras seguem à vista).
 */
const ZONE_ICON = 'size-3.5 scale-[1.2] pc:size-4';

interface ZoneProps {
  label: string;
  /** A figura antes do rótulo (decisoes.md 2026-11-01 (1)). */
  icon: ReactNode;
  /** Nome da lista, quando difere do rótulo visível. */
  listLabel?: string;
  cards: SpecialCard[];
  /** Papel que o Selvagem assume nesta zona: um só, ou um por posição (o Reflect tem K, J e Q). */
  wildAs?: 'J' | 'Q' | Record<number, 'J' | 'Q'>;
  /** Mostra a contagem ao lado do rótulo. */
  count?: boolean;
  /** O que fica no canto da zona, sem mudar a altura dela (o espelho do Reflect). */
  mark?: ReactNode;
  /**
   * A figura no lugar do título (o Reflect, decisoes.md 2026-11-23 (9)): o nome e o que a zona faz moram no nome acessível dela e na dica, e
   * o título de texto sai da vista. A lista segue com o `listLabel`.
   */
  figure?: ReactNode;
  /** O arrasto: a chave da zona inteira (a sua), `'targets'` (cada carta é uma zona `carta:<id>`, a do oponente) ou nada (o Reflect). */
  drop?: DropKey | 'targets';
  /** Os bônus em escala (bloco C dos pontos do playtest, ponto 10): o tipo da zona e o nível dela (`zoneLevel`). O Reflect não tem. */
  power?: { kind: ZoneKind; level: ZoneLevel };
  /** As cartas que ainda voam até a zona: a vaga delas fica marcada (`data-pousando`) e não acende antes do pouso. */
  pending?: ReadonlySet<string>;
}

function Zone({ label, icon, listLabel, cards, wildAs, count = false, mark, drop, figure, power, pending }: ZoneProps) {
  const labelId = useId();
  const anim = useAnim();
  const level = power?.level ?? 0;
  // Só uma Guarda grande (muitos K) precisa de cartas sobrepostas para caber na linha.
  const overlap = cards.length > 4;
  const roleAt = (index: number) => (typeof wildAs === 'object' ? wildAs[index] : wildAs);
  // A figura da vaga vazia é a da carta da zona (pedido do autor, 2026-12-10): o J nos bônus de ataque, a Q nos de defesa, o K na Guarda.
  const vacancy = power?.kind;
  return (
    <div
      className={`campo-zona [--soltar-folga:-4px] ${mark ? 'relative' : ''}`}
      data-soltar={drop !== undefined && drop !== 'targets' ? drop : undefined}
      data-poder={power?.kind}
      data-nivel={level > 0 ? level : undefined}
      data-anima={power && level > 0 && !anim.reduced ? `${power.kind}${level}` : undefined}
    >
      {mark}
      {/* A linha do que a zona faz (o Reflect) fica embaixo do título, na largura dele: ao lado, no PC, ela se espremia entre o título e
          as cartas, uma ou duas palavras por linha. O título fica por cima das camadas de poder (`z-[1]`, como as cartas): no celular, a
          aura dos 4 J sobe até o título da zona e o da zona de baixo. */}
      {figure ? (
        // `data-sem-pulo`: o toque na figura é só da dica dela.
        <div className="zona-titulo relative z-[1] flex" data-sem-pulo="">
          {figure}
        </div>
      ) : (
        <div className="zona-titulo relative z-[1] flex flex-col gap-0.5">
          <div className="flex items-center gap-1">
            {icon}
            <span id={labelId} className="text-[10px] font-bold uppercase tracking-[0.12em] pc:text-[length:var(--rotulo-f)] pc:leading-tight pc:tracking-[0.06em]">
              {label}
            </span>
            {count && cards.length > 0 ? (
              <span data-numero className="font-texto text-[11px] font-bold tabular-nums pc:text-[15px]">
                {cards.length}
              </span>
            ) : null}
          </div>
        </div>
      )}
      {/* A camada de poder fica atrás das cartas (vem antes da lista), no tamanho da lista. */}
      <div className="relative">
      {power && level > 0 ? <ZonePower kind={power.kind} level={level} reduced={anim.reduced} busy={anim.busy} /> : null}
      <ul
        role="list"
        aria-label={listLabel}
        aria-labelledby={listLabel ? undefined : labelId}
        className="flex min-h-(--mini-h) list-none items-center p-0"
      >
        {/* As cartas ficam por cima de toda camada de poder (`z-[1]`): a aura dos 4 J sobe até a Guarda, e não pode cobrir os K de lá. */}
        {cards.map((card, index) => (
          <li
            key={card.id}
            data-soltar={drop === 'targets' ? cardDropKey(card.id) : undefined}
            data-pousando={pending?.has(card.id) ? '' : undefined}
            className="relative z-[1] flex-none [--soltar-folga:-4px]"
            style={index > 0 ? { marginLeft: overlap ? 'calc(var(--mini-w) * -0.34)' : '3px' } : undefined}
          >
            <TableCard card={card} size="mini" as={card.kind === 'WILD' ? roleAt(index) : undefined} />
          </li>
        ))}
        {cards.length === 0 ? (
          <li
            aria-hidden="true"
            data-vaga
            className="h-(--mini-h) w-(--mini-w) rounded-[3px] border-[1.5px] border-dashed border-papel/30"
          >
            {vacancy ? <VacancyArt kind={vacancy} className={VACANCY_ART_CLASS} /> : null}
          </li>
        ) : null}
      </ul>
      </div>
    </div>
  );
}
