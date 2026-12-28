# O Roubo de vida e o J ou a Q a mais (regras 27)

Pedido do autor, 2026-12-28. `RULES_VERSION` 27, chave `lifeSteal: { base: 20, perKing: 10 }` (ligada no `DEFAULT_CONFIG`). `PROTOCOL_VERSION` 11: eventos
novos e a escolha `buffAction`, e a aba aberta antes do deploy recarrega uma vez. O manual (11.2, 11.2.1 e 11.10) traz a regra por inteiro.

## A regra

- O 4º J dispara o Ataque Absoluto **uma vez**, e **nenhum J sai** (antes, saía 1).
- Do próximo ataque em diante, com os 4 J, vale o **Roubo de vida**: ATK × 5, ataque comum (1 K do oponente segura e quebra; o escudo segura), e quem
  ataca cura 20%, mais 10% por K **próprio**, do dano que o oponente perde de vida. Para na vida inicial. O Ataque Absoluto nunca cura.
- Com 4 J (ou 4 Q) na mesa, um J (ou uma Q) a mais **entra no lugar do último**, que vai ao cemitério, e reativa o Absoluto na hora. O autor:
  "nunca será exibido 5 cartas especiais equipadas na mesa". O Selvagem vale.
- A carta a mais vem **de qualquer origem** (mão, Slot, Compra extra, cemitério) e também serve de Sacrifício. No Slot e na Compra extra há
  Descartar.

### Leituras, contadas ao autor na regra escrita e no visual, e aprovadas

- A cura arredonda para cima. Com menos de 4 J o Roubo de vida acaba, e voltar a 4 arma o Absoluto de novo.
- O limite de 1 J e 1 Q por turno segue só para quem tem a iniciativa, com a carta a mais da mão incluída. As outras origens não contam nele.
- Com o Absoluto ainda armado, ou o escudo ainda ligado, a carta a mais não reativa nada e não joga assim.
- No tempo esgotado, ou sem nenhuma saída, a carta sorteada ou comprada vai ao cemitério. Com vaga nos Bônus, ela entra direto, como antes.
- O Roubo S+ com 4 J ou 4 Q próprios segue barrado.
- O Reflect contra o Absoluto o gasta, como antes, e os 4 J ficam. Reflect contra Reflect não o gasta.

## Abordagens

1. **Uma marca no jogador** (`absoluteSpent`), que diz que os 4 J de agora já usaram o Absoluto (a escolhida). Some quando os J caem abaixo de 4 ou
   quando a carta a mais entra. "Armado" e "Roubo de vida" saem dela, da contagem de J e da config, no motor (`preview.ts`), e a prévia, o
   combate, os bots e a mesa leem a mesma conta. O escudo da Q já tinha a marca dele (`absoluteDefense`).
2. Contar rodadas desde o Absoluto: erra quando o ataque é anulado ou quando os J caem e voltam no mesmo turno.
3. Uma quinta vaga temporária nos Bônus: contraria o autor e quebra a trava de `buffLimit`, que várias telas usam.

## Onde mora

- Motor: `buff-block.ts` (`canReactivate`, `buffsAreClosed`), `equipBuff` (a troca, `BuffPlayed.replaced`), `combat.ts` (`stealLife`), `mausoleum.ts`
  (`fullBuffChoices`: as saídas da carta que não vem da mão). Eventos `LifeStealReady` e `LifeStolen` (`gross`, a conta; `amount`, o que entrou).
- Partidas em andamento e replays antigos: a config guardada não tem `lifeSteal`, então seguem como começaram (1 J sai, sem cura).
- Relógio: a cura dá a folga de sempre (`HEAL_MS`) e a faixa que liga o Roubo de vida tem ritmo próprio (`PACE_MS.LifeStealReady`, 1,6 s).
- A faixa da iniciativa passou a dividir o teto do ritmo (`PACE_CAP_MS`) com as outras batidas, como a folga do protocolo já fazia: com a faixa nova, um
  passo cheio passava 58 ms da folga.
- Bots: usam a carta a mais só quando o Absoluto muda o golpe (K ou escudo do outro lado) ou quando o escudo seguraria dano (`reactivationValue`).

## Na mesa (visual aprovado pelo autor em 2026-12-28)

- Uma marca só para os 4 J: a espada do Absoluto armado ou a gota do Roubo de vida, com a porcentagem de agora no selo. A zona dos J muda de ouro para
  vermelho.
- A cura sai como uma gota do retrato de quem apanhou até a vida de quem bateu, com o carimbo "+20" e a conta "40% de 50". O golpe que um K segurou diz
  "sem cura · o K segurou".
- O seu J a mais tem uma fita ("Ataque Absoluto de volta"), porque no celular a mão cobre os Bônus. O do oponente tem a carta grande; a Q, a cena do
  escudo.
- O J ou a Q do Slot, da Compra extra e do cemitério abre a escolha com Reativar, Sacrificar e, nas duas primeiras, Descartar.

## Equilíbrio medido

Bot contra bot, 500 de vida. Quem faz o primeiro Ataque Absoluto vence 81% com as regras 26 e 87% com estas (Médio, 8 mil partidas). Quem chega primeiro a
4 J vence 78% e 85% (Difícil, 400 partidas a partir dali, margem de 4 pontos). O reforço vem dos J que ficam: com a cura zerada, o Médio dá os mesmos
87%. Partidas com Ataque Absoluto: 18% nas duas. Se um dia pesar, tirar 1 J depois do primeiro golpe com Roubo de vida traz o Médio a 83%.
