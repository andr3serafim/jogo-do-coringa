# Especiais seguidas: quanto a sorte nos J pesa (2026-11-30)

Pedido do autor (`decisoes.md` 2026-11-30 (5), item 1): medir antes de mudar a regra. Script: `node packages/sim/scripts/medir-especiais.ts
[partidas] [bot]` (relatório completo do greedy em `packages/sim/reports/especiais-sem-limite.md`; o nome mudou quando o limite virou a regra 9). Monte de hoje: **um só, de 100 cartas, dos dois
jogadores** (6 J, 6 Q, 6 K, 8 A, 2 Selvagens). Regra 8, `DEFAULT_CONFIG`. 2000 partidas por bot, todas terminadas.

## Quanto chega

- Numa rodada de Equipar (4 cartas), cada jogador recebe 0 J em ~77%, 1 J em ~21%, 2 J em ~2% (a conta exata do monte cheio dá o mesmo:
  77,8 / 20,5 / 1,7%). Com o Selvagem: 0 em 69,5%, 1 em 26,8%, 2 em 3,5%, 3 em 0,2%.
- "Várias seguidas" **raramente é na mesma rodada**: duas rodadas seguidas com 2+ J para o mesmo jogador aconteceram 41 vezes em 58 314
  rodadas (0,1%). O que acontece é **acumular**: a maior sequência de rodadas seguidas com pelo menos 1 J é 3 ou mais para ~19% dos
  jogadores (3: 14,7%; 4: 3,8%; 5: 0,7%; 6: 0,1%).
- Especiais queimadas pelo limite da mão: 0,07 por jogador por partida (quase nunca).

## Quanto pesa (greedy × greedy; o Fácil dá o mesmo desenho, um pouco mais fraco)

- Para comparar: quem começa com a iniciativa vence 50,6% (o sorteio é justo).
- **Quem faz o primeiro Ataque Absoluto (4 J) vence 85,8%** (Fácil: 87,1%). Há Absoluto em ~19% das partidas.
- Quem recebeu mais J (+ Selvagem) nos **6 primeiros Equipar** vence:

| Diferença | greedy | Fácil |
| --- | --- | --- |
| +1 | 60,1% | 58,1% |
| +2 | 69,7% | 66,8% |
| +3 ou mais | 84,5% | 77,7% |

- **Controle, o mesmo para cada tipo** (greedy, 6 primeiros Equipar; entre parênteses, as partidas):

| Tipo | +1 | +2 | +3 ou mais |
| --- | --- | --- | --- |
| J + Selvagem | 60,1% (729) | 69,7% (492) | 84,5% (343) |
| Q | 57,5% (808) | 58,5% (482) | 67,7% (232) |
| A | 59,2% (752) | 61,8% (519) | 70,5% (336) |
| K | 47,4% (797) | 43,8% (496) | 42,1% (259) |
| todas as especiais | 61,6% (458) | 65,0% (417) | 78,3% (831) |

## A variante dele: no máximo 1 J e 1 Q por Equipar para quem tem a iniciativa (`decisoes.md` 2026-11-30 (7))

Chave `initiativeFaceCap` (fora do `DEFAULT_CONFIG` na época; hoje é a regra 9, ligada no padrão), mesmas sementes, 2000 partidas (relatório do greedy em
`packages/sim/reports/especiais.md`, antes `especiais-variante.md`).

| | hoje (greedy) | variante (greedy) | variante (Fácil) |
| --- | --- | --- | --- |
| J e Q que vão ao cemitério pela variante | — | 0,50 por partida | 0,61 por partida |
| Partidas com Ataque Absoluto | 19,3% | 15,6% | 15,7% |
| Quem faz o primeiro Absoluto vence | 85,8% | 80,4% | 86,3% |
| +2 J nos 6 primeiros Equipar → vence | 69,7% | 70,2% | 66,0% |
| +3 J → vence | 81,9% | 80,7% | 74,7% |
| Quem começa com a iniciativa vence | 50,6% | 50,1% | 48,0% |
| Rodadas de Ataque por partida (média) | 14,6 | 15,3 | 18,2 |

**Leitura:** a variante quase não mexe no peso do J. Ela só corta o 2º J de uma mesma rodada (o que acontece em ~2% das rodadas, e só para
um dos dois), e a sorte nos J vem de **acumular ao longo de várias rodadas**, não de dois J juntos. O Absoluto fica um pouco mais raro (19 →
16% das partidas), mas quem o faz segue vencendo ~80 a 86%.

## Leitura

- O J é a especial que mais decide: +2 J no começo já dá ~70% de vitória, e o Absoluto quase fecha a partida. O Q e o A pesam bem menos;
  o K, nos bots, até atrapalha (pode ser o bot que joga mal o K, não a carta: o Difícil não foi medido, é lento).
- Limite: são bots (greedy e Fácil), não pessoas; o Difícil ficou de fora pelo tempo. A medida é correlação (quem recebeu mais J venceu
  mais), não um experimento com a regra trocada: uma regra nova pede rodar a mesma medição com a variante.
