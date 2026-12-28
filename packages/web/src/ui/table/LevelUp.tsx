// A comemoração do nível novo no fim da partida: por cima de tudo, a insígnia do painel salta para o meio, puxa as brasas e treme, bate e vira a
// nova, com os raios, os naipes voando e o carimbo do nível, e volta para o lugar dela. É só desenho: quem diz o nível ao leitor de tela é o painel. Quem manda nas fases é o relógio da barra
// (`model/xp-growth.ts`); o clique, o toque, o Enter, o espaço e o Esc a pulam. Sem flash: o fundo escurece uma vez e fica.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { levelText } from '../../model/progress-copy.ts';
import { rankOf } from '../../model/ranks.ts';
import { LEVEL_UP, type LevelUpPhase } from '../../model/xp-growth.ts';
import { useAccount } from '../account-context.ts';
import { rng, sparks } from '../anim/particles.ts';
import { LevelFrame } from '../level/LevelFrame.tsx';
import { AccountPhoto } from '../menu/AccountPhoto.tsx';
import { gather, suitBurst } from './xp-sparks.ts';
import './level-up.css';

export interface LevelUpProps {
  from: number;
  to: number;
  phase: LevelUpPhase;
  onSkip: () => void;
}

const SKIP_KEYS = new Set(['Enter', ' ', 'Escape']);
const swallow = (event: KeyboardEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

export function LevelUp({ from, to, phase, onSkip }: LevelUpProps) {
  const { account } = useAccount();
  const layer = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLSpanElement>(null);
  const rank = rankOf(to);
  const promoted = rank !== rankOf(from);
  // Quem pula antes da batida só vê a cena sair, sem o estouro.
  const [struck, setStruck] = useState(false);
  if (phase === 'hit' && !struck) setStruck(true);

  // Antes do diálogo: o Enter não aperta a Revanche escondida atrás da cena, o Esc não recolhe o painel, e o Tab não anda por botões cobertos.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab') return swallow(event);
      if (!SKIP_KEYS.has(event.key)) return;
      swallow(event);
      if (event.repeat) return;
      // O espaço aperta o botão ao soltar, que pode vir depois de a cena sair.
      window.addEventListener('keyup', swallow, { capture: true, once: true });
      onSkip();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onSkip]);

  // A insígnia sai do lugar dela no painel, que fica vazio enquanto a cena dura, e volta para lá. O lugar se mede de novo na volta (a história da
  // partida pode ter chegado no meio e movido o painel), e ela parte de onde está: quem pula cedo a pega no ar.
  const leaving = phase === 'leave';
  useLayoutEffect(() => {
    const [el, fly] = [layer.current, flight.current];
    const big = badge.current?.getBoundingClientRect();
    const small = el?.closest('[data-xp-fim]')?.querySelector('.xp-troca .nivel-retrato')?.getBoundingClientRect();
    if (!el || !fly || !big || !small || big.width === 0) return;
    const at = { x: big.left + big.width / 2, y: big.top + big.height / 2 };
    const home = `translate(${small.left + small.width / 2 - at.x}px, ${small.top + small.height / 2 - at.y}px) scale(${small.width / big.width})`;
    if (leaving) {
      fly.animate?.([{ transform: getComputedStyle(fly).transform }, { transform: home }], { duration: LEVEL_UP.totalMs - LEVEL_UP.leaveMs, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' });
      return;
    }
    fly.animate?.([{ transform: home }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(0.3, 1.15, 0.4, 1)' });
    const timers: number[] = [];
    gather(timers, el, at, 26, big.width * 1.5, LEVEL_UP.hitMs - 40, rng(to * 31 + 5));
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      el.querySelectorAll('.xp-brasa').forEach((node) => node.remove());
    };
  }, [leaving, to]);

  useEffect(() => {
    const [el, center] = [layer.current, badge.current?.getBoundingClientRect()];
    if (!struck || el === null || center === undefined) return;
    const timers: number[] = [];
    const at = { x: center.left + center.width / 2, y: center.top + center.height / 2 };
    const random = rng(to * 97 + 11);
    const reach = Math.min(Math.max(el.clientWidth, el.clientHeight) * 0.6, 760);
    suitBurst(timers, el, at, 38, reach, random);
    // A patente nova é mais rara: um segundo estouro, quando o primeiro começa a cair.
    if (promoted) timers.push(window.setTimeout(() => suitBurst(timers, el, at, 30, reach * 0.8, random), 480));
    sparks(timers, el, at, promoted ? 34 : 24, reach * 0.6, random);
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [struck, promoted, to]);

  return (
    <div data-subida={phase} data-bateu={struck ? '' : undefined} aria-hidden="true" className="subida" onClick={onSkip}>
      <div className="subida-fundo" />
      <div className="subida-raios" />
      <div ref={layer} className="subida-camada" />
      <div className="subida-palco">
        <div ref={badge} className="subida-insignia">
          <span className="subida-anel" />
          <span ref={flight} className="subida-voo">
            {/* A `key` faz a nova nascer na batida, com a entrada dela. A imagem já chegou: o painel, atrás, a tem desde o começo. */}
            <span key={struck ? 'nova' : 'antes'} className="subida-moldura">
              <LevelFrame level={struck || leaving ? to : from} size="large" plate>
                {account === null ? null : <AccountPhoto account={account} />}
              </LevelFrame>
            </span>
          </span>
        </div>
        <div className="subida-texto">
          <p className="subida-chamada">{promoted ? 'Patente nova' : 'Você subiu de nível'}</p>
          <p className="subida-carimbo textura">{promoted ? `${rank.name}!` : `${levelText(to)}!`}</p>
          <p className="subida-patente">{promoted ? levelText(to) : rank.name}</p>
        </div>
      </div>
    </div>
  );
}
