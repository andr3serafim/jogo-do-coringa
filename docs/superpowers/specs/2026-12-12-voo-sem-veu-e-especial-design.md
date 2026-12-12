# Saída ao cemitério sem véu, e a especial equipada no mesmo voo

Pedido do autor, 2026-12-12. Continua `2026-12-11-leitura-ataque-defesa-design.md` (a saída da fileira em curva).

## Decisões do autor

1. O véu escuro e o desfoque da saída ao cemitério saem. O resto do voo fica: curva, tombo, anel de ouro, poeira, morcegos, pulo do número
   e a batida de `ROW_EXIT_MS` (1330 ms).
2. A especial que **você** joga da mão (J, Q, K e o Selvagem como J ou Q: `BuffPlayed` e `GuardPlayed`) vai à mesa no voo em curva do
   cemitério. A do oponente segue no momento de hoje; a que volta do cemitério (Ressurreição), também.
3. A batida ganha o voo inteiro (~1 s), sem encolher.
4. No pouso: assentar e poeira, sem morcegos. A poeira é a de hoje da mesa (o sopro do `Card`, até 5 grãos), não a miúda da lápide.
5. Sem o recuo de 6 px antes de voar (o descolar faz esse papel, como no cemitério).
6. Vários K juntos voam juntos, cada um da sua vaga da mão à sua vaga da Guarda, sem escalonar.

## Desenho

### Sem véu

Some o `ExitVeil` (componente, CSS `.veu-saida*`), o `exitVeil` do `useBeatPlayer` (subir e descer com a trava de flash), o
`exitVeilsOf` e o campo `veil` da `LeavingCurve`, e `ROW_EXIT.veilInMs`/`veilOutMs`. O `pace` da corrida segue a mesma conta (do início da
1ª saída ao fim da última). Com isso a saída deixa de gastar trocas claro ↔ escuro.

### A especial em curva

- **Quais:** a sua `BuffPlayed`/`GuardPlayed`, ao vivo, com movimento, sem `moment` e sem `fromGrave`. Com movimento reduzido, nada muda
  (como hoje).
- **Batida:** `baseMs = max(atual, SPECIAL_EQUIP_MS)`, fora do teto. Online ela já dura o momento que o oponente vê (1100 ou 1600 ms):
  nada muda lá. No treino passa de 300 ms para `SPECIAL_EQUIP_MS`.
- **Folga (protocolo):** `SPECIAL_EQUIP_MS = 1_030` (descolar 127 + voo 720 + assentar 176 = 1023, com folga; um teste da web garante
  `liftAtMs + flightMs + settleMs ≤ SPECIAL_EQUIP_MS`). `stepAllowanceMs(events, viewer)` soma `SPECIAL_EQUIP_MS` por
  `BuffPlayed`/`GuardPlayed` do próprio `viewer`, como o `ownSuperStealsMs`; com `viewer` `null` (o servidor) é 0, porque o momento do outro
  lado já cobre. Sem isso, no treino, o K abre a janela de reação e o bot responde na hora, cortando o voo.
- **Uma fonte só:** `arrivalsOf(beats, me)` (id → início da batida), com as condições acima. Dela saem o `instant`, a exclusão em
  `recoilsOf` e `landingsOf` (o `Card` não faz nada com essas cartas) e o fechar da mão em `shiftDelaysOf` (as vizinhas fecham o buraco
  quando a carta descola, como na fileira). `catchUp` e movimento reduzido ficam como hoje.
- **Voo:** o `Leaving` ganha as chegadas (`run.arrivals`), separadas das saídas: a cópia leva `data-chegando`, nunca `data-saindo` (o
  momento e os testes procuram `data-saindo-id`). Antes do `state`, guarda o lugar e o clone da carta na mão (nunca o fantasma do arrasto);
  a de verdade vai ao destino sem a mola (`instant`) e escondida (`visibility`); a cópia faz o `curve()` de hoje até o lugar novo dela
  (descola, tomba, arqueia, assenta achatando 1,06 × 0,9), sem morcegos, pulo do número nem o topo antigo da lápide. No fim do assentar, a de
  verdade aparece e solta a poeira da mesa (`dustPerCard` das cartas que pousam juntas).
- **Batida e cemitério:** quem volta do cemitério só é conhecido no laço das batidas (`fromGrave`); a batida cresce ali, e não antes, para
  a especial ressuscitada não ganhar 1 s parado.
- **Total da zona:** o total e o nível das zonas (`useLandingHold`) seguem sem contar a carta até ela pousar: a chegada entra com o
  instante do fim do assentar.
- **Som:** a sua especial em curva toca uma pista própria (`carta-curva`): o sopro no começo e o "assenta" no toque da pilha
  (`liftAtMs + flightMs`), e não aos 510 ms da mola. A pista `carta` de hoje fica para os outros usos (o Roubo S+).
- **Arrastar e soltar:** ao soltar, a carta de verdade ainda está na mão, e a cópia nasceria lá, voltando 1 s até a zona onde o dedo
  acabou de soltar (conferido no navegador). O gesto anota onde o fantasma estava na soltura (`drop-origin.ts`), e a chegada parte de lá
  quando o `state` daquela carta chega em até 2 s: a carta dá o pulo curto e assenta na vaga.

## Riscos

- `exitCurveFrames` foi feita para descer à lápide. Subindo da mão à zona de bônus (`dy` negativo), o ponto de controle `dy - 100` pode
  passar acima do alvo; conferir no navegador antes de ajustar.
- Pulo (`cut`) e `state` novo no meio do voo: a cópia some e a de verdade aparece, como na saída.

## Testes

- `table-motion`: sem `exitVeilsOf`; `arrivalsOf`; a especial sua sai de `recoilsOf` e `landingsOf`; a mão fecha na descolada.
- `timeline`: a batida da sua especial no treino dura `SPECIAL_EQUIP_MS` e fica fora do teto; online, a do momento.
- `protocol`: a folga da sua especial por `viewer`; `viewer` `null` não muda; testes do servidor não mudam.
- `local-room`: o bot espera `SPECIAL_EQUIP_MS` a mais depois da sua especial (teste que fixava o tempo muda de propósito).
- `Leaving`: a chegada voa com `data-chegando`, a de verdade some até o fim do assentar e aparece com poeira; pulo limpa.
- Os testes do véu e da trava de flash que o contavam saem; os de fotossensibilidade não afrouxam. e2e: procurar `veu-saida` e asserções
  logo depois de equipar especial (a carta de verdade fica escondida ~1 s).

## Plano

1. Protocolo: `SPECIAL_EQUIP_MS` e o termo da sua especial em `stepAllowanceMs`, com testes.
2. Web: tirar o véu (componente, CSS, `useBeatPlayer`, `exitVeilsOf`, `veil`, `veilInMs`/`veilOutMs`, comentários), com os testes.
3. Web: `arrivalsOf` em `table-motion`, a batida em `timeline`, `instant` no `Stage`, `run.arrivals` no `useBeatPlayer`, com testes.
4. Web: as chegadas no `Leaving`, com testes.
5. `pnpm check`, e2e, e conferir no navegador (treino) J, Q, K, vários K e o arrastar; olhar a curva subindo.
