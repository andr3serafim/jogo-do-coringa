import { describe, expect, it } from 'vitest';
import { FLASH_MAX_SWITCHES, FLASH_WINDOW_MS, FlashLock, withinFlashLimit } from '../../src/model/flash.ts';
import type { GameEvent } from '@coringa/engine';
import { plannedBannerSwitches } from '../../src/model/effects.ts';
import { buildTimeline, INVERT_COOLDOWN_MS } from '../../src/model/timeline.ts';

describe('withinFlashLimit (spec §10.4: no máximo 3 trocas claro ↔ escuro em 1 s)', () => {
  it('as constantes são as da spec', () => {
    expect(FLASH_MAX_SWITCHES).toBe(3);
    expect(FLASH_WINDOW_MS).toBe(1_000);
  });

  it('sem trocas anteriores, uma inversão (2 trocas) passa', () => {
    expect(withinFlashLimit([], [0, 600])).toBe(true);
  });

  it('3 trocas numa janela de 1 s passam; a quarta não', () => {
    expect(withinFlashLimit([0, 100], [200])).toBe(true);
    expect(withinFlashLimit([0, 100, 200], [300])).toBe(false);
  });

  it('a quarta troca a 1 s ou mais da primeira já passa', () => {
    expect(withinFlashLimit([0, 100, 200], [1_000])).toBe(true);
    expect(withinFlashLimit([0, 100, 200], [999])).toBe(false);
  });

  it('confere a janela deslizante inteira, não só a ponta', () => {
    // Duas inversões coladas: 4 trocas em 450 ms.
    expect(withinFlashLimit([0, 150], [300, 450])).toBe(false);
    // Duas inversões separadas por 2 s: nenhuma janela de 1 s pega mais de 2 trocas.
    expect(withinFlashLimit([0, 600], [2_600, 3_200])).toBe(true);
  });

  it('não depende da ordem em que as trocas chegam', () => {
    expect(withinFlashLimit([300, 0], [100, 200])).toBe(false);
  });
});

describe('FlashLock: a trava global do palco', () => {
  it('a primeira inversão passa', () => {
    expect(new FlashLock().request(1_000, 600)).toBe(true);
  });

  it('uma segunda inversão durante a primeira é recusada (cena de outro state, 200 ms depois)', () => {
    const lock = new FlashLock();
    expect(lock.request(150, 600)).toBe(true);
    expect(lock.request(350, 600)).toBe(false);
  });

  it('depois do fim da primeira, ainda vale o resfriamento de INVERT_COOLDOWN_MS', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true); // liga em 0, desliga em 600
    expect(lock.request(600 + INVERT_COOLDOWN_MS - 1, 600)).toBe(false);
    expect(lock.request(600 + INVERT_COOLDOWN_MS, 600)).toBe(true);
  });

  it('uma recusa não grava nada: a inversão seguinte é julgada só pelas que aconteceram', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true);
    expect(lock.request(400, 600)).toBe(false);
    expect(lock.request(2_600, 600)).toBe(true);
  });

  it('o desligar antecipado (pulo) vale pelo instante real: o resfriamento conta dele', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true);
    lock.release(100); // o jogador pulou 100 ms depois de ligar
    expect(lock.request(100 + INVERT_COOLDOWN_MS - 1, 600)).toBe(false);
    expect(lock.request(100 + INVERT_COOLDOWN_MS, 600)).toBe(true);
  });

  it('soltar depois do fim previsto, ou sem inversão, não muda nada', () => {
    const lock = new FlashLock();
    expect(lock.release(50)).toBe(50); // sem inversão nenhuma
    expect(lock.request(0, 600)).toBe(true);
    expect(lock.release(900)).toBe(900); // depois do fim previsto (600)
    expect(lock.request(600 + INVERT_COOLDOWN_MS, 600)).toBe(true);
  });

  it('release devolve o instante em que a inversão desliga de fato (o pedido, se a conta deixa)', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true);
    expect(lock.release(100)).toBe(100);
  });

  it('a conta de 1 s vale mesmo que o resfriamento seja zerado (a regra da spec sozinha)', () => {
    // Defesa em profundidade: a janela é conferida à parte do resfriamento.
    const lock = new FlashLock({ cooldownMs: 0 });
    expect(lock.request(0, 100)).toBe(true); // trocas em 0 e 100
    expect(lock.request(200, 100)).toBe(false); // 4 trocas em 300 ms
    expect(lock.request(1_000, 100)).toBe(true); // a janela de 1 s já passou
  });

  it('o desligar antecipado troca o desligar da inversão, não a última troca gravada (a da cortina vem depois)', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true); // 0 e 600
    expect(lock.toggle(300)).toBe(true); // a cortina troca no meio: 0, 300, 600
    lock.release(400); // a inversão desliga em 400, não em 600
    expect(lock.recentSwitches()).toEqual([0, 300, 400]);
  });

  it('não acumula trocas velhas sem fim', () => {
    const lock = new FlashLock();
    for (let i = 0; i < 50; i++) expect(lock.request(i * 10_000, 600)).toBe(true);
    expect(lock.recentSwitches()).toHaveLength(2);
  });
});

describe('FlashLock: a cortina da cena entra na mesma conta (spec §10.4: soma tudo o que estiver na tela)', () => {
  it('toggle grava uma troca que cabe e recusa a que faria a quarta numa janela de 1 s', () => {
    const lock = new FlashLock();
    expect(lock.toggle(0)).toBe(true);
    expect(lock.toggle(100)).toBe(true);
    expect(lock.toggle(200)).toBe(true);
    expect(lock.toggle(300)).toBe(false);
    expect(lock.recentSwitches()).toEqual([0, 100, 200]);
    expect(lock.toggle(1_000)).toBe(true);
  });

  it('a inversão conta as trocas da cortina: cortina sobe, inversão liga e desliga, e a descida só cabe 1 s depois da subida', () => {
    const lock = new FlashLock();
    expect(lock.toggle(0)).toBe(true); // a cortina sobe
    expect(lock.request(150, 600)).toBe(true); // 150 e 750
    expect(lock.toggle(600)).toBe(false); // descer aos 600 faria 4 trocas em 750 ms
    expect(lock.nextAllowed(600)).toBe(1_000);
    expect(lock.toggle(1_000)).toBe(true);
  });

  it('a inversão é recusada se as trocas da cortina já enchem a janela', () => {
    const lock = new FlashLock({ cooldownMs: 0 });
    lock.toggle(0);
    lock.toggle(100);
    lock.toggle(200);
    expect(lock.request(300, 400)).toBe(false);
  });

  it('nextAllowed devolve o próprio instante quando cabe', () => {
    const lock = new FlashLock();
    expect(lock.nextAllowed(500)).toBe(500);
    lock.toggle(0);
    expect(lock.nextAllowed(500)).toBe(500);
  });

  it('nextAllowed espera pelo primeiro instante em que a troca cabe, contando as trocas já agendadas (o desligar da inversão)', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    lock.request(150, 600); // gravadas: 0, 150, 750
    expect(lock.nextAllowed(0)).toBe(1_000);
    expect(lock.nextAllowed(1_200)).toBe(1_200);
  });

  it('uma troca recusada não deixa rastro', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    lock.toggle(100);
    lock.toggle(200);
    lock.toggle(300);
    expect(lock.recentSwitches()).toEqual([0, 100, 200]);
  });
});

describe('FlashLock.nextRequest: a inversão que a conta recusa espera; a que o resfriamento recusa, não', () => {
  it('sem nada na janela, é o próprio instante', () => {
    expect(new FlashLock().nextRequest(500, 600)).toBe(500);
  });

  it('a faixa (subiu e desceu) e a cortina enchem a janela: o par cabe quando a primeira troca sai dela', () => {
    const lock = new FlashLock();
    lock.toggle(300); // a faixa sobe
    lock.toggle(700); // e desce
    lock.toggle(710); // a cortina da cena sobe
    expect(lock.request(860, 600)).toBe(false);
    expect(lock.nextRequest(860, 600)).toBe(1_300);
    expect(lock.request(1_300, 600)).toBe(true);
    expect(lock.recentSwitches()).toEqual([700, 710, 1_300, 1_900]);
  });

  it('o desligar também precisa caber: espera até as duas pontas caberem', () => {
    const lock = new FlashLock({ cooldownMs: 0 });
    lock.toggle(0);
    lock.toggle(100);
    lock.toggle(1_050);
    // Ligar aos 200 caberia, mas desligar aos 600 seria a quarta troca com 0 e 100; aos 600, o desligar dos 1000 seria a quarta
    // com 100 e 1050. Aos 700 as duas pontas cabem.
    expect(lock.nextRequest(200, 400)).toBe(700);
    expect(withinFlashLimit([0, 100, 1_050], [700, 1_100])).toBe(true);
    expect(lock.request(700, 400)).toBe(true);
  });

  it('nunca devolve um instante que o request recusaria', () => {
    for (const switches of [[0], [0, 50], [0, 50, 100], [0, 400, 900], [100, 200, 950]]) {
      for (const start of [0, 100, 300, 600, 1_000]) {
        const lock = new FlashLock({ cooldownMs: 0 });
        switches.forEach((instant) => lock.toggle(instant));
        const at = lock.nextRequest(start, 600);
        expect(at).not.toBeNull();
        expect(at!).toBeGreaterThanOrEqual(start);
        expect(lock.request(at!, 600)).toBe(true);
      }
    }
  });

  it('durante o resfriamento de outra inversão não há espera: a cena seguida perde a inversão', () => {
    const lock = new FlashLock();
    expect(lock.request(0, 600)).toBe(true);
    expect(lock.nextRequest(1_000, 600)).toBeNull();
    expect(lock.nextRequest(600 + INVERT_COOLDOWN_MS, 600)).toBe(600 + INVERT_COOLDOWN_MS);
  });
});

describe('FlashLock.release: o desligar antecipado também respeita as 3 trocas por segundo', () => {
  it('o pulo não desliga a inversão antes de a conta deixar: ela fica ligada até o instante em que cabe', () => {
    const lock = new FlashLock();
    // A cortina de uma cena anterior (0 sobe, 1000 desce) e a de uma cena nova (1250 sobe).
    expect(lock.toggle(0)).toBe(true);
    expect(lock.toggle(1_000)).toBe(true);
    expect(lock.toggle(1_250)).toBe(true);
    expect(lock.request(1_400, 600)).toBe(true); // liga em 1400 e desliga em 2000: a quarta troca fica a exatos 1000 ms da primeira
    // O jogador pula aos 1500: desligar agora seria a quarta troca em 500 ms (1000, 1250, 1400, 1500).
    expect(lock.release(1_500)).toBe(2_000);
    expect(lock.recentSwitches()).toEqual([1_000, 1_250, 1_400, 2_000]);
  });

  it('se uma parte do caminho cabe, o desligar antecipado vai até o primeiro instante que cabe', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    lock.toggle(100);
    expect(lock.request(150, 1_000)).toBe(true); // 150 e 1150
    // Aos 200 seriam 4 trocas em 200 ms; a primeira troca sai da janela aos 1000 e aí cabe.
    expect(lock.release(200)).toBe(1_000);
    expect(lock.recentSwitches()).toEqual([0, 100, 150, 1_000]);
  });

  it('o resfriamento conta do desligar que valeu', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    lock.toggle(1_000);
    lock.toggle(1_250);
    expect(lock.request(1_400, 600)).toBe(true);
    expect(lock.release(1_500)).toBe(2_000);
    expect(lock.request(2_000 + INVERT_COOLDOWN_MS - 1, 600)).toBe(false);
  });

  it('com as trocas da cortina longe, soltar antes vale como sempre', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    expect(lock.request(1_200, 600)).toBe(true);
    expect(lock.release(1_300)).toBe(1_300);
  });
});

describe('FlashLock.flash: a luz curta do golpe (impacto no combate §7)', () => {
  it('na trava vazia, a luz passa e grava o par', () => {
    const lock = new FlashLock();
    expect(lock.flash(0, 620, [])).toBe(true);
    expect(lock.recentSwitches()).toEqual([0, 620]);
  });

  it('recusada pela conta das 3 trocas, não grava nada', () => {
    const lock = new FlashLock();
    lock.toggle(0);
    lock.toggle(100);
    expect(lock.flash(150, 110, [])).toBe(false);
    expect(lock.recentSwitches()).toEqual([0, 100]);
  });

  it('conta as trocas de faixa previstas: a luz não toma o lugar da faixa que vem', () => {
    const lock = new FlashLock();
    lock.toggle(-50);
    expect(lock.flash(0, 620, [900])).toBe(false);
    expect(lock.flash(0, 620, [])).toBe(true);
  });

  it('não mexe no resfriamento da inversão', () => {
    const lock = new FlashLock();
    expect(lock.flash(0, 110, [])).toBe(true);
    expect(lock.request(1_200, 600)).toBe(true);
    const other = new FlashLock();
    expect(other.request(0, 600)).toBe(true);
    expect(other.flash(2_000, 110, [])).toBe(true);
  });
});

describe('plannedBannerSwitches: as trocas da faixa que a linha do tempo ainda vai pedir', () => {
  const READ = 3_000;
  const readMs = () => READ;
  const hit: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 80, defense: 30, damage: 50 };
  const turn: GameEvent = { type: 'TurnStarted', player: 'p1' };
  const LIVE = { mode: 'live', reducedMotion: false, decisionPending: false } as const;

  it('golpe → "Sua vez", com a faixa fora: ela sobe na vez e desce quando a leitura acaba', () => {
    const beats = buildTimeline([hit, turn], LIVE);
    const at = beats[1]!.startMs;
    expect(plannedBannerSwitches(beats, 0, 0, { up: false, lingerEndMs: null }, readMs)).toEqual([at, at + READ]);
  });

  it('com a faixa de antes ainda no ar e a leitura já cumprida, ela desce no começo do golpe', () => {
    const beats = buildTimeline([hit, turn], LIVE);
    const at = beats[1]!.startMs;
    expect(plannedBannerSwitches(beats, 0, 0, { up: true, lingerEndMs: -10 }, readMs)).toEqual([0, at, at + READ]);
  });

  it('o caminho mais frequente: "pode reagir" segue no ar e vira "Sua vez" sem descer (só o texto muda)', () => {
    const beats = buildTimeline([hit, turn], LIVE);
    const at = beats[1]!.startMs;
    expect(plannedBannerSwitches(beats, 0, 0, { up: true, lingerEndMs: 5_000 }, readMs)).toEqual([at + READ]);
  });

  it('a cena com cortina derruba a faixa no começo dela', () => {
    const beats = buildTimeline([hit, turn, { type: 'AbsoluteAttack', player: 'p2' }], LIVE);
    const [, vez, cena] = beats;
    expect(plannedBannerSwitches(beats, 0, 0, { up: false, lingerEndMs: null }, readMs)).toEqual([vez!.startMs, cena!.startMs]);
  });

  it('no relógio da trava: os instantes somam o começo da linha do tempo', () => {
    const beats = buildTimeline([hit, turn], LIVE);
    const at = beats[1]!.startMs;
    expect(plannedBannerSwitches(beats, 0, 10_000, { up: false, lingerEndMs: null }, readMs)).toEqual([10_000 + at, 10_000 + at + READ]);
  });
});
