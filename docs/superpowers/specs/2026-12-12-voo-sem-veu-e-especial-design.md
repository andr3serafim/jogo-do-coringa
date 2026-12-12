# Saída ao cemitério sem véu, e a especial equipada no mesmo voo

Pedido do autor, 2026-12-12. Continua `2026-12-11-leitura-ataque-defesa-design.md` (a saída da fileira em curva).

## Decisões do autor

1. O véu escuro e o desfoque da saída ao cemitério saem. O resto do voo fica: curva, tombo, anel de ouro, poeira, morcegos, pulo do número
   e a batida de `ROW_EXIT_MS` (1330 ms).
2. A especial que **você** joga da mão (J, Q, K e o Selvagem como J ou Q: `BuffPlayed` e `GuardPlayed`) vai à mesa no voo em curva do
   cemitério. A do oponente segue no momento de hoje; a que volta do cemitério (Ressurreição), também.
3. A batida ganha o voo inteiro (~1 s), sem encolher.
4. No pouso: assentar e poeira, sem morcegos.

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
- **Folga (protocolo):** `SPECIAL_EQUIP_MS = 1_010` (descolar 127 + voo 720 + assentar 160). `stepAllowanceMs(events, viewer)` soma
  `SPECIAL_EQUIP_MS` por `BuffPlayed`/`GuardPlayed` do próprio `viewer`, como o `ownSuperStealsMs`; com `viewer` `null` (o servidor) é 0,
  porque o momento do outro lado já cobre. Sem isso, no treino, o K abre a janela de reação e o bot responde na hora, cortando o voo.
- **Voo:** o `Leaving` ganha as chegadas. Antes do `state`, guarda o lugar e o clone da carta na mão; a de verdade vai ao destino sem a mola
  (`instant`) e escondida; a cópia descola e faz a curva de `exitCurveFrames` até o lugar novo dela (tamanho final = o do lugar novo) e
  some no toque. Aí a de verdade aparece com o achatamento e a poeira do `Card` (o pouso `snap`, o mesmo da especial do oponente).
- **Sem recuo:** a carta não recua 6 px antes de voar (o descolar do voo faz esse papel, como no cemitério).
- **Mão:** as vizinhas fecham o buraco quando a carta descola, como na fileira.
- **Vários K juntos:** voam juntos, cada um da sua vaga da mão à sua vaga da Guarda, sem escalonar (a folga é uma por evento).
- **Arrastar e soltar:** ao soltar, a carta de verdade ainda está na mão: o voo parte de lá, como a mola parte hoje.

## Riscos

- `exitCurveFrames` foi feita para descer à lápide. Subindo da mão à zona de bônus (`dy` negativo), o ponto de controle `dy - 100` pode
  passar acima do alvo; conferir no navegador antes de ajustar.
- Pulo (`cut`) e `state` novo no meio do voo: a cópia some e a de verdade aparece, como na saída.

## Testes

- `table-motion`: sem `exitVeilsOf`; a especial sua sai de `recoilsOf`, entra em `landingsOf` com `snap` no fim do voo e nas chegadas.
- `timeline`: a batida da sua especial no treino dura `SPECIAL_EQUIP_MS` e fica fora do teto; online, a do momento.
- `protocol`: a folga da sua especial por `viewer`; `viewer` `null` não muda; testes do servidor não mudam.
- Os testes do véu e da trava de flash que o contavam saem; os de fotossensibilidade não afrouxam.
