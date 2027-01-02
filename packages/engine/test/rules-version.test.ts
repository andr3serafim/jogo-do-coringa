import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULES_VERSION } from '../src/index.ts';

/**
 * Digest SHA-256 de cada versão das regras, calculado sobre o resumo das partidas de referência
 * (`__snapshots__/golden/*.json`). Mudou o resultado de uma partida (snapshot aceito com `-u`)?
 * Suba `RULES_VERSION` (`src/version.ts`) e acrescente aqui a linha com o digest novo: os replays
 * guardados no navegador pela versão antiga abrem com aviso. Não apague as linhas antigas.
 */
const RULES_DIGESTS: Record<number, string> = {
  1: '0b68077c4621f6317248faef9affbfddc981e71de6fb82bc8c35217efdf84a3a',
  // 2: a Pressão da mesa saiu (sub-projeto 5); o anti-travamento padrão passou de 5 para 3 rodadas.
  2: 'f2201819fc174dc3241fe7b4f0256ca507a485568870bd815987ba64f90367f7',
  // 3 (E1 do sub-projeto 5): sem anti-travamento (nem empate), a Defesa Absoluta dura até o oponente atacar, e as partidas de
  // referência passaram à config atual (vida 500, fileiras de 8, 8 Ás).
  3: '4507a11fa8301154c5b9ea32ac3acb50ff486c79066c0f50438755487207df9e',
  // 4 (bloco E3 + F2 + F3 do sub-projeto 5): o Reflect reativo (F2), a Devastação (F3), o Roubo e a cura (E3). Os commits
  // seguintes da mesma branch trocam só este digest.
  4: '56ed17cbf482f3cb9e8ba2d51710bb1e5441023b357bca52950f1986d76553ca',
  // 5 (ponto 16 do playtest): a Ressurreição no instante da quadra (a janela depois da revelação do Equipar, a troca da última carta
  // com as duas fileiras cheias e a quadra protegida) e os bots que a usam. Os commits seguintes da mesma branch trocam só este digest.
  5: '5e37bfa45e7e7db16a210cd08afdcf8b3216d55b7199ca12dbf387812de1dcd3',
  // 6 (decisoes.md 2026-11-16 (1) e (3)): o Roubo vale a carta com o buff da fileira de onde ela sai (× (1 + J) ou × (1 + Q), sem a
  // quadra), e o K não o anula; os bots avaliam o Roubo pela conta nova. Os commits seguintes da mesma branch trocam só este digest.
  6: '33a8ef357f7400f64d052697c20d13b0752dacb9eca51134251ef3dcbb680faa',
  7: '96b8a308f7188e993b4e5140dc2c82c34cc607caf770305651e03d36dbf4654f',
  // 8 (decisoes.md 2026-11-30 (1) e (2)): a carta da frente do Ataque fica contra a Defesa vazia (também no Reflect), e o evento
  // `RowCardKept` avisa as duas cartas que ficam. Os commits seguintes da mesma branch trocam só este digest.
  8: 'a5cf12cf8a28d0f743964ee708434bc76156ac8e6678dde8eb6e651ffb726a73',
  // 9 (decisoes.md 2026-12-01 (3) a (5)): quem tem a iniciativa fica com 1 J e 1 Q por Equipar; o segundo vai ao cemitério com o evento
  // `InitiativeCapPenalty`. Os commits seguintes da mesma branch trocam só este digest.
  9: 'feeb1ac62c49f1cb83ab0db751ec50564f56acf7bc2cfc9c158b8c3283ce8cd7',
  // 10 (decisoes.md 2026-12-01 (25)): quem tem a iniciativa põe 1 J e 1 Q por turno nos Bônus (o Selvagem conta pelo papel); o corte
  // ao receber da regra 9 sai do padrão. Os commits seguintes da mesma branch trocam só este digest.
  10: '4d68eed29387163f9f3e4f9189e080d2ba46b728ef7df136f6950fb331da902b',
  // 11 (spec 2026-12-03-roubo-s-mais): o Roubo S+ — 2 Ases da mão (o Selvagem vale como A) levam um J ou uma Q dos Bônus do oponente
  // para os seus, sem contar no limite da iniciativa; os bots o jogam. Mudaram greedy-0, greedy-1, greedy-3, turtle-0, random-0 e
  // sem-selvagens (os vencedores, não).
  11: 'd7f97cc676c523fd87cf2526a7e655dda902dc4933c0575218f56667d7519ef4',
  // 12 (decisão do autor em 2026-12-04): a Fortaleza só segura a frente da Defesa enquanto a fileira de Defesa não estiver cheia;
  // com a fileira cheia (8 cartas), a frente volta a sair depois do ataque. Mudaram turtle-0 (agora vence por vida, não por Exódia)
  // e turtle-1 (41 rodadas, não 45).
  12: '254137cd107a66ac500724ea598993f7f1ede1aafe1dccf19109c30672aedbff',
  // 13: coleta no mesmo turno, trava de três rodadas e Mausoléu com coleta especial imediata.
  13: '5919421d1a61b2477a431422fb19c40fcd94077f06ac520920344b40126fcb97',
  // 14: trava e Mausoléu temporário por jogador, contagem parada só para o dono e fusão em dois passos (especial depois, sem trava).
  14: 'aab29685ace7dc6ff106d7f5e30d24799526dc9a557d45940776915a41ec37c8',
  // 15 (autor em 2026-12-08): a compra reduzida. Cada especial na mão é uma carta a menos no Equipar (2 na mão, compra 2; 4, nenhuma), e a
  // especial que ainda passasse do limite volta ao monte embaralhado, em vez do cemitério (`specialLimit.penalty` RETURN). Mudaram as 11
  // partidas; o vencedor trocou em greedy-0, greedy-3, random-0, random-tudo-desligado, sem-escolha, sem-selvagens e turtle-0.
  15: '1832ad0a4467f8fe1c73447c870dff23ff149cb02bfcc7b3a73a429732745f58',
  // 16 (autor em 2026-12-08): o Reflect quebra todas as Q de quem atacou e 1 K segura o dano devolvido (o Ataque Absoluto quebra todos e
  // passa); na escolha da ordem, Defender toma o lugar de atacar em segundo (a DEF base dobra, sem turno nem reação na rodada). Mudaram 9
  // das 11 partidas (sem-escolha e random-tudo-desligado não têm as chaves); o vencedor trocou em greedy-0, random-1, sem-selvagens, turtle-0 e turtle-1.
  16: 'a760ba440bc72c531bcfcd399fe1027d45b9871e0dac6690d3fb4f5f6b6361d4',
  // 17 (autor em 2026-12-15): na janela da jogada de K, a Armadilha mira J, Q ou K, como contra o ataque (`kingReactionAnyTarget`).
  // Mudou só random-1 (o bot aleatório sorteia entre mais Armadilhas); o vencedor segue p2, agora pela Exódia.
  17: '3addd0e6132836555300b36ac2b925fce25258e33094f7fdc618482d96f94ecc',
  // 18 (spec 2026-12-16-slot-da-sorte-design.md): a quina numérica abre o Slot da Sorte (`luckSlot`). Mudaram greedy-1 e sem-selvagens,
  // as únicas partidas de referência com `LuckSlotDrawn`/`LuckPrizeLost`; as outras nove ficaram iguais.
  18: '7e7613ce0388515d58a1aa04bc4263290f0bf9e62858219b78a3a6df5cfc675d',
  // 19 (spec 2026-12-21-especiais-no-equipar-do-comeco-design.md): J, Q e K também se equipam nas duas rodadas de Equipar do começo
  // (`openingSpecials`), sem efeito até a 3ª rodada. As onze partidas de referência foram regravadas: os bots equipam o que cabe.
  19: '7b6ddd9cbe6287d28434a1ea892c666e0924d1eaf80b778b667ed8a9f187585e',
  // 20 (spec 2026-12-22-compra-extra-design.md): a trinca formada no turno de quem está sem a iniciativa vale uma Compra extra
  // (`extraDraw`). As onze partidas foram regravadas com a chave; só mudaram greedy-0, greedy-1 e turtle-0, com `ExtraDrawn`, e random-0,
  // só com a trinca que valeu (`ExtraDrawEarned`) e não foi usada.
  20: 'd8175b81c7af4b4ce072d76cb0b53b3889d156fbfae206bb591b7d0a85c58cf3',
  // 21 (autor em 2026-12-22): uma especial só em cada rodada de Equipar do começo, para os dois jogadores (`openingSingleSpecial`), e os bots
  // põem a que mais vale na mesa. Mudaram 8 das 11 partidas (random-0, greedy-1 e turtle-0, não); o vencedor trocou em random-1 e sem-selvagens.
  21: 'bfd2756fdd5dc5e7bc1738badacc6b788116a46cc7bdc6903076e1b4648b388f',
  // 22 (autor em 2026-12-23): a trinca que quem está sem a iniciativa forma no Equipar da rodada 4 em diante também vale uma Compra extra, usada
  // no turno de Ataque (`extraDrawFromEquip`). Mudaram as onze partidas: todas têm pelo menos uma Compra extra.
  22: '65d5373ce849bb89050fc1ba5ff38b48c4f8688715f6aad5db82dd452b8aecbf',
  // 23 (autor em 2026-12-23): a trinca do Equipar ativa a Compra extra na hora em que se forma, e não mais no começo do turno; o uso segue no turno
  // do dono. Em greedy-3 e random-tudo-desligado contam agora as que o oponente desfez antes da vez do dono; nenhum resultado mudou.
  23: 'a4e6df4ddb792513d27ef70e797bc75036d975fec2b9ae03d0c3efcecad7dc6f',
  // 24 (autor em 2026-12-24): a Compra extra da trinca do Equipar é usada na hora, numa janela logo depois da revelação, como a Ressurreição; dispensar a
  // perde (`extraDrawWindow`). As onze partidas foram regravadas, e todas abrem a janela; mudaram 8 snapshots (greedy-1, greedy-2 e turtle-0, não), e o
  // vencedor trocou em random-tudo-desligado.
  24: '58ec29729263d9cd84bc130235b0684acf5c1a1f4ff1f801879afd4e1873771c',
  // 25 (autor em 2026-12-24): em cada rodada de Equipar do começo, até uma especial de cada tipo (`openingOnePerKind`), e não mais uma ao todo. As
  // onze partidas foram regravadas; mudaram 4 snapshots (greedy-0, greedy-2, random-tudo-desligado e sem-selvagens), e o vencedor trocou em
  // greedy-0 e em sem-selvagens.
  25: '27b398ddfa791c79262530bc9cd00b8cd9a48090cda31a2d628878b137e6e371',
  // 26 (autor em 2026-12-24): nas rodadas de Equipar do começo, o Selvagem também se equipa, como J ou como Q, na vaga desse papel (`openingWild`), e
  // os bots o equipam quando a vaga sobra. As onze partidas foram regravadas; mudaram 2 snapshots (turtle-0 e random-1), e o vencedor trocou em
  // random-1.
  26: 'e81587324473268517bac362b6ecff1d0c4d27ab1d8bbb83a1b8cbdece470993',
  // 27 (autor em 2026-12-28): depois do Ataque Absoluto nenhum J sai e vale o Roubo de vida (`lifeSteal`); com os 4 J ou as 4 Q equipados, a carta a
  // mais, de qualquer origem, entra no lugar da última e reativa o Absoluto. As onze partidas foram regravadas; mudou 1 snapshot (random-0, a única
  // com Ataque Absoluto e jogo depois dele), e nela o vencedor trocou.
  27: 'fb0a5e316b56e1751869e490c1407d102b67300f394307474da473ff3ff631bc',
  // 28 (autor em 2026-12-31): os cinco efeitos dos pares da mão (`effects`), e os bots que os lançam. As onze partidas foram regravadas; mudaram 7
  // snapshots (greedy-1, greedy-3, turtle-1, random-0, random-1, sem-selvagens e random-tudo-desligado), e o vencedor trocou só em turtle-1.
  28: 'b565984a9f04bfaf6fabcfb316ec067163927bcbc2e0bfd74aaf876bd1390d82',
  // 29 (autor em 2027-01-02): com as duas fileiras cheias, a numérica da Compra extra também pode ser descartada (`extraDrawDiscard`), e os bots
  // descartam a que pioraria a mesa. As onze partidas foram regravadas; mudaram 4 snapshots (greedy-1, turtle-0, turtle-1 e random-1), e nenhum
  // vencedor trocou.
  29: '2b49c11d9e9a05dfab1c25b999a737dbe892c0df5f50bd6105a4242d49287ce4',
};

const GOLDEN_DIR = new URL('./__snapshots__/golden/', import.meta.url);

/**
 * Cada arquivo entra como `JSON.stringify(JSON.parse(texto))`, junto com o nome, em ordem de nome:
 * o resultado é o mesmo no Windows e no Linux da CI, com ou sem CRLF, e não depende da ordem do readdir.
 */
function goldenDigest(): { digest: string; files: number } {
  const names = readdirSync(GOLDEN_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort();
  const hash = createHash('sha256');
  for (const name of names) {
    const normalized = JSON.stringify(JSON.parse(readFileSync(new URL(name, GOLDEN_DIR), 'utf8')));
    hash.update(`${name}\n${normalized}\n`);
  }
  return { digest: hash.digest('hex'), files: names.length };
}

describe('versão das regras', () => {
  it('a versão das regras corresponde às partidas de referência', () => {
    const { digest, files } = goldenDigest();
    expect(files).toBeGreaterThan(0);
    // Versão já registrada = o resultado mudou depois dela; sem registro = a versão foi subida e falta a linha.
    const next = RULES_VERSION in RULES_DIGESTS ? RULES_VERSION + 1 : RULES_VERSION;
    const todo =
      next === RULES_VERSION
        ? `RULES_VERSION ${RULES_VERSION} ainda não tem digest`
        : `subiu o resultado de uma partida de referência: suba RULES_VERSION (hoje ${RULES_VERSION}) para ${next} em packages/engine/src/version.ts`;
    expect(RULES_DIGESTS[RULES_VERSION], `${todo} e registre o digest novo em RULES_DIGESTS (${next}: '${digest}')`).toBe(digest);
  });
});
