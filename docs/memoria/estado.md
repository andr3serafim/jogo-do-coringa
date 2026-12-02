# Estado do projeto

> Sobrescrito a cada atualização. **Última: 2026-12-01.** Só o presente: o histórico dos blocos está no `diario.md` (e no
> `arquivo/`), e o estado longo de antes desta limpeza em `arquivo/estado-ate-2026-11-23.md`. Antes de seguir, confira se não há versão
> mais nova em outra branch (regra 1 da seção "Memória compartilhada" do `CLAUDE.md`).

## Agora

- **PR #35 (2026-12-02): o J e a Q da lista de jogadas com o "+" vermelho do K** no lugar do "^^" verde (`decisoes.md` 2026-12-02 (2)),
  branch `fix/icones-jq-mais`, worktree `D:/jc-jq`. Só arte; ele conferiu no navegador; merge por squash pedido por ele (`decisoes.md`
  2026-12-02 (31)), esperando a CI deste commit de memória. **Próximo passo:** conferir o #35 na `main`; o deploy é só dele. O worktree
  `D:/jc-jq` pode ser apagado depois (`git worktree remove D:/jc-jq`).
- **PR #34 mesclado por squash (2026-12-02): o Início sem rolagem, o hover do Coringa, a mesa sem o filete marrom e com profundidade** (`decisoes.md`
  2026-12-01 (26) e 2026-12-02 (27) a (30); diário 2026-12-01 (8) e 2026-12-02 (9) a (11)), branch `fix/inicio-sem-scroll` (saiu da `main` `84a93cc`; a
  `main` `a678e20`, com a regra 10, foi mesclada nela, só com conflito na memória). Só interface (`menu.css`, `useMenuTilt`, `Emblem`, `styles.css`,
  `Table.tsx`); sem mudança de `RULES_VERSION`, `STATE_SCHEMA` nem `PROTOCOL_VERSION`. `check` e `e2e` verdes; merge pedido por ele (`decisoes.md`
  2026-12-02 (30)). **Próximo passo:** conferir o #34 na `main`; o deploy é só dele (junto com o da regra 10, que encerra as salas abertas e
  recarrega as abas velhas). **Para ele:** conferir no PC e no celular depois do deploy; a profundidade só vale no PC, o celular segue liso. O
  worktree `D:/jc-inicio` pode ser apagado (`git worktree remove D:/jc-inicio`) depois que esta memória entrar.
- **PR #33 mesclado na `main` (`a678e20`, 2026-12-02): a regra da iniciativa ao pôr o J ou a Q nos Bônus** (`decisoes.md` 2026-12-01 (25)), na branch
  `fix/iniciativa-no-bonus` (saiu da `main` `88258ec`; a `main` `84a93cc`, com os PRs #29 a #32, foi mesclada nela). Quem tem a iniciativa põe no máximo 1 J e 1 Q por turno de Ataque (o Selvagem
  conta); o 2º fica na mão; o corte ao receber (5.3a, regra 9) sai. Spec `docs/superpowers/specs/2026-12-01-iniciativa-no-bonus-design.md`
  (revisada pelo advisor); código no commit `11a6cbf` (motor, versões 10/10/5, partidas de referência, servidor, web, tutorial, regras),
  diário 2026-12-01 (7). `pnpm check` verde depois do merge da `main` (JS inicial 200,5 de 205 KB); conferido no treino (semente
  `rj40-1`: o 2º J e a Q travados depois do J e do Selvagem como Q). Portão do Difícil medido do zero e **aprovado** (a 67,0%, b 74,5%, p95 139 ms;
  calibração greedy × greedy: mediana 13, iniciativa 49,5%). Revisão final do advisor feita. PR #33: `check` e `e2e` verdes;
  merge pedido por ele (`decisoes.md` 2026-12-02 (1)), por squash com o auto-merge esperando a CI deste commit de memória. **Próximo
  passo:** conferir o PR #33 mesclado na `main`; o deploy é só dele (encerra as salas abertas e recarrega as abas velhas). **Para ele:** os textos novos à vista (motivo do cadeado, Selvagem sem papel, resumo de regras, 6.3, dica
  do tutorial); o commit de merge desta branch (`6b670b9`) levou por engano a pasta de fotos `2026-12-01-ajustes-icones-fotos` ao
  GitHub (tirada em `02158a0`; o squash não a leva à `main`, mas ela fica no histórico da branch: reescrever só com o "sim" dele);
  outra sessão mexe neste checkout (`packages/web/src/ui/menu/menu.css` alterado, sem commit, não é desta regra: não mexer).
  **Armadilha:** a `main` já usou as decisões (12) a (24) de 2026-12-01; a desta regra é a (25).
- **Bloco fechado (2026-12-01): os PRs #29, #30 e #31 na `main` e no ar** (pedidos por ele, `decisoes.md` 2026-12-01 (23)). Todos por squash,
  com `check` e `e2e` verdes: o #29 (`1d23521`, a barra de rolagem que piscava no PC), o #30 (o alvo do Roubo tocado na mesa;
  `decisoes.md` (11)) e o #31 (`698ee01`: o relevo nos botões, nos controles, no Início, nas cartas, no monte, no cemitério e nos totais,
  o emblema com profundidade, o teto do JS inicial em 205 KB; `decisoes.md` (12) a (22); **e, junto, o commit de outra sessão na mesma
  branch: o tema verde como padrão do menu e o rosa mais claro, `decisoes.md` (24), que ele ainda não viu no navegador**). Deploy feito
  nesta sessão, a pedido dele, de um worktree à parte (`D:/andr3/jc-deploy`, a `main` em `698ee01`): o `/api/health` responde `698ee01`.
  Sem mudança de `RULES_VERSION`, `STATE_SCHEMA` nem `PROTOCOL_VERSION`. **Em curso noutra sessão:** a regra 10 (`fix/iniciativa-no-bonus`,
  em `D:/andr3/jogo-coringa`, com specs editadas e sem commit); não mexer lá. **Para ele:** confirmar no PC que a barra não pisca mais num
  combate de verdade (o #29 foi provado com o estado forçado); conferir o tom do rosa (a (24)). O worktree `D:/andr3/jc-deploy` pode ser
  apagado (`git worktree remove D:/andr3/jc-deploy`) depois que esta memória entrar.
- **Bloco fechado (2026-12-01): as figuras na `main` e no ar.** O PR #27 (`99da6d1`, squash, `check` e `e2e` verdes, merge pedido por ele,
  `decisoes.md` 2026-12-01 (9)): o "+" vermelho no K da Guarda, o "^^" verde fino nos bônus, o ROUBAR com as espadas de prata e o escudo azul,
  e o espelho triangular da cena no Reflect (botão, marca, zona e Anular) (`decisoes.md` 2026-12-01 (8); o diário 2026-12-01 (2)). **Deploy
  feito nesta sessão, a pedido dele** (`decisoes.md` 2026-12-01 (10)): no ar `99da6d1`, com a regra 9 junto (as salas abertas foram encerradas
  e as abas velhas recarregam). **Próximo passo:** nenhum trabalho pedido em aberto; ele começa outra task numa sessão nova. Fotos (página de
  rascunho, não a mesa) em `docs/superpowers/specs/2026-12-01-ajustes-icones-fotos/` (fora do git). **Para ele:** o teto do JavaScript
  inicial subiu para 205 KB (`decisoes.md` 2026-12-01 (21), no PR #31); a zona "Reflect ativo" mostra dois triângulos (o do título e o
  espelho pequeno do `MirrorMark`). As branches mescladas ficam; o auto-merge do repositório está ligado e a `main` exige `check` e `e2e`
  verdes (2026-12-01 (1) e (2)); o `e2e` da CI às vezes cai ao instalar o Chromium (servidores do Ubuntu sem resposta): rodar o job de novo.
- **Regra 9 na `main` e no ar, substituída pela regra 10 nesta branch** (PR #26, `7cd95f7`): quem tem a iniciativa fica com 1 J e 1 Q por Equipar (`decisoes.md` 2026-12-01 (3) a
  (7)); `RULES_VERSION` 9, `STATE_SCHEMA` 9, `PROTOCOL_VERSION` 4.
- **PR #22 mesclado** (`afca408`, squash): a regra 8 e o cadeado, mais o menu que fecha ao tocar fora.
- **O que a regra 8 é** (`decisoes.md` 2026-11-30 (1) a (4); spec `docs/superpowers/specs/2026-11-30-carta-fica-design.md`; o diário
  2026-11-30):
  - Contra a Fileira de Defesa vazia (também no Reflect), a carta da frente do Ataque de quem atacou **fica**; o J gasto do Ataque Absoluto
    sai como sempre. O caso "do oposto" (Ataque vazio → a frente da Defesa do oponente fica) já existia e só ganhou o aviso. O Reflect
    contra Reflect não avisa.
  - O aviso: **um cadeado pequeno no canto superior direito da carta**, até o fim do turno seguinte, com a dica curta ("Defesa vazia: a
    carta fica." / "Sem ataque: a carta fica.") no mouse, no foco e no toque; e uma linha no histórico.
  - Motor: evento `RowCardKept`; chave `keepAttackOnEmptyDefense` no `RulesConfig` (sem ela, a regra de antes). `RULES_VERSION` 8,
    `STATE_SCHEMA` 8 (salas abertas encerradas no deploy), `PROTOCOL_VERSION` 3 (a aba velha recarrega).
  - Portão do Difícil aprovado (a 67,5%, b 71,5%, p95 256 ms); calibração greedy × greedy: mediana 12 → 13 rodadas de Ataque, nenhuma no
    teto.
- **Junto no PR #22:** o menu da partida fecha com o clique no fundo, fora da moldura (`closeOnBackdrop` no `Modal`, só o `GameMenu` liga).
- **Para ele, sem pergunta (dito no fim do bloco):** o cadeado fica à vista o Equipar inteiro quando a carta fica no último turno da rodada;
  é o mesmo desenho do cadeado da carta da mão sem jogada; contra quem nunca ataca, ele volta a cada turno e o histórico ganha uma linha por
  turno.
- **Achado, não consertado (decide ele):** a espada da iniciativa no retrato do oponente (à direita) faz o Chrome deixar o `scrollWidth` do
  `<main>` preso na borda antiga dela quando a janela passa do PC para 360 px (nada rola: o `<main>` corta). O `looks.spec` ganhou semente
  própria por isso (o diário 2026-11-30). Conserto possível: `overflow-x: clip` no placar.
- **Do bloco de 2026-11-28 / 29** (botões só com ícone, PR #20 na `main`, `9e1cd54`; `decisoes.md` 2026-11-28 (1) a 2026-11-29 (1)), ainda com
  ele: a prévia do Atacar e o detalhe das especiais (só no leitor de tela e na dica do mouse, no toque não aparecem); o Atacar e o Passar não
  têm selos, então "fixo" só vale no Equipar. (A lista "Jogadas" e os alvos que quebram uma especial ganharam arte em 2026-11-30 (5) a (8).)
  Achado antigo, para ele: duas dicas do tutorial ("O botão mostra a conta", no primeiro ataque e no Roubo) falam da prévia que desde
  2026-11-28 só está no leitor de tela e no mouse.
- **Limites conhecidos, para ele olhar no playtest:** no PC, entre 1024 e 1136 px, a linha do Equipar quebra (o Desfazer em cima, o
  Recomeçar embaixo; medido em 2026-11-30 com os quadrados de 72 px, aceito por ele; no celular cabe a partir de 360 px); na coluna dos botões (30%) as especiais ficam acima do Atacar (lado a lado não cabem); no celular e no tablet as especiais
  em retângulo ocupam mais altura (o título com 20 px no celular); a 1024 px com 4 especiais a mão sobrepõe as cartas; a moldura encolhe nas
  telas mais estreitas e some a 1280 ou menos; a faixa da dica no PC tem 2 a 3 linhas de texto, não 1.
- **Do plano anterior:** o plano `docs/superpowers/plans/2026-11-26-equipar-abertura-niveis.md` terminou (`decisoes.md` 2026-11-25 (1) a
  2026-11-26 (6); o diário 2026-11-26 (1) a (3)), em três PRs na `main`: o Equipar sem texto, o Passar quadrado e a mão vazia (#14,
  `35d9239`); a abertura sem título, aura, anel e faíscas, com o Coringa ~0,5 s parado e a chamada do som no pouso (#15, `0e22f94`); os
  níveis do treino na direção A (#16, `20c999b`). Fotos de cada um em `docs/superpowers/specs/2026-11-26-pr{1-fotos,2-abertura,3-niveis}/`
  (fora do git).
- **Aberta com o autor (tarefa 3):** retomar o treino depois de recarregar (a queda foi no iPhone, com deck de arte, no meio de uma partida
  longa contra o Difícil). Medido no Chromium (não reproduz o iOS): sem vazamento claro; o deck de arte soma ~70 a 80 MB ao processo da aba
  (o diário 2026-11-26 (1)). Sem resposta até aqui.
- **O que espera o autor:** se quiser, apagar as pastas de fotos
  soltas `docs/superpowers/specs/2026-11-25-*`, `2026-11-26-*` e `2026-11-30-carta-fica-direcoes/` (não versionadas; a de 2026-11-30 tem
  os scripts `fotos.mjs` e `fotos-implementado.mjs` e a partida `fixture.json`, a golden `greedy-3` na regra 8).
- **Menores adiados do plano** (o diário 2026-11-26 (1)): a dica do tutorial com dois parênteses seguidos ("…o escudo (Defesa) (ou
  arraste…)"); o motivo da jogada recusada lido duas vezes pelo leitor de tela.
- **Do bloco anterior, ainda com o autor:** confirmar se a carta presa era o que ele viu; o arquivamento do `decisoes.md`.

## No ar e na `main`

- **No ar** em `https://jogodocoringa.com.br`: `b570d69` (o `/api/health` em 2026-12-02, depois do deploy pedido por ele, `decisoes.md`
  2026-12-02 (32); versão do Worker `50bfb3fc-d02e-4a8e-8b2b-342d5a750093`): tudo até o PR #34, com a regra 10, o `RULES_VERSION` 10, o
  `STATE_SCHEMA` 10 e o `PROTOCOL_VERSION` 5 (as salas abertas foram encerradas e as abas velhas recarregam). A `main` está à frente do ar
  só pelo PR #35 (`d0e2f9a`, o "+" do K no J e na Q, só arte): ele espera outro deploy dele.

## Pendências abertas (fora deste bloco)

- **A `feat/intro-dragao-frente`** (o vídeo do dragão para a logo, parada) e a pasta solta `docs/superpowers/specs/2026-11-19-intro-lusacan/`
  (não versionada): sem objeto desde que a logo saiu da abertura (`decisoes.md` 2026-11-19 (6)); o autor diz se apaga.
- **A Devastação com arte no celular** perde quadros (46 a 52 contra 55 a 59 do Cordel; `notas/medicao-decks-fatia-1.md` e
  `notas/medicao-decks-fatia-2.md`): o autor não decidiu o conserto (a proposta: cortar o recálculo de estilo das cartas da mesa).
- **Achado de 2026-11-23, não mexido:** a carta de rascunho do Equipar nas fileiras mostra `opacity: 1` inline (o `layoutId` do Motion),
  e o `opacity-70` dela não vale.
- **Não visto no navegador:** a sala de espera (Lobby) com a roupa do Folheto (precisa do `wrangler dev`); os E2E online passam por ela.
- **Menores adiados** (nenhum quebra o jogo): bloco D no `arquivo/diario-2026-11-14-a-2026-11-19.md` (2026-11-14 (2)); bloco C no `arquivo/` (2026-11-08 (1)); blocos A e B
  também no `arquivo/`. O resto do que olhar no playtest e o que só ele pode fazer (proteção da `main`, `wrangler login`, branches remotas
  velhas): `notas/playtest.md`.
- **Fora da fila, a pedido:** a arte pintada dos decks, quando ele pedir (a bíblia de arte, `docs/superpowers/specs/2026-11-11-biblia-de-arte.md`).

## O que não pode regredir

- **Aparências:** com a preferência padrão, nenhum `img` de carta e o `<Coringa>` no placar; o `LookZone` não põe nó no DOM, há um
  provedor só, e o que chegou mora na loja do `ready.ts` (`useSyncExternalStore`); o `useTableLooks` memoizado pelos textos do deck e da
  raça, nunca pelo `seats`; no online, com o padrão, o POST é `{ nickname }` (mais o `hp`) e o assento não tem `look`; o assento sem
  `look` é Cordel. O Cordel Escuro saiu (2026-11-24 (10)): `cordel-escuro` guardado vira o Cordel.
- **Mesa no Feltro:** os materiais são `@utility`; o filete do placar é sombra, não borda (o `expectHudFits`); nada de sombra com desfoque
  grande nem filtro novo nos campos (a Devastação no celular); o rosa do pano com ≥ 4,5 : 1 ao papel; as placas com `text-tinta`.
- **Menus:** o rosa por padrão sem gravar nada (`menuTheme` ausente); o menu da partida, o fim e a dica com a roupa de antes (`useInMenu()`
  falso fora da `MenuScreen`); o CSS do menu fora do `styles.css`.
- **Abertura:** fora do JavaScript inicial (a marca do smoke é `abertura-palco`); pula com clique e tecla; a marca `coringa:abertura =
  pular` só nos E2E; nenhum flash de tela; sem título, aura, anel e faíscas (2026-11-25 (2)); a versão curta é só o Coringa; todo instante sai
  do `model/intro.ts` (o CSS só lê `--t-*` e guarda as durações dos gestos).
- **Mesa e cenas:** a última cena só fica com a cortina da cena (`veil === 'scene'`); a poeira é do `Leaving` e sai da página ao fim; só uma
  carta de verdade na lápide; a faixa do PC com ≤ 70 px; a carta que entra esmaecendo só guarda o alvo `opacity: 1` depois de entrar.
- **Regras:** a chave `stealBuffed` (o Roubo de antes nos replays velhos); `RULES_VERSION` 7, `STATE_SCHEMA` 7, `PROTOCOL_VERSION` 2. A Fortaleza é o nível 4 da zona dos Q (o 3 é o escudo); a coluna dos
  especiais no PC cabe as 4 cartas de um bônus.
- **Equipar (2026-11-25 (3) a (6)):** sem texto à vista; os destinos no `.carimbo-destino` quadrado (56/64 px), só a figura, o nome inteiro no
  `aria-label` (a troca com a carta pequena `data-carta-sai`); os selos sem legenda; o "Faltam", a montagem e as esperas em `sr-only`; no
  celular, duas linhas (`data-disposicao`: `flex-col`); o selo da quadra fora do painel (acima no celular, à esquerda das cartas no PC); o
  disco da recusa com `data-sem-pulo` e a dica no toque (`useMarkTip`). **Substituídos por 2026-11-26 (7)** (não "conserte" de volta): o
  Confirmar e o Passar pequenos (viram o retângulo do Atacar), a Y centrada no PC (os botões ficam presos à direita) e a numérica escolhida
  sem `z-*` (sem espaço, a escolhida fica na frente).
- **Botões principais e histórico (2026-11-26 (7) e (8)):** no PC a faixa de baixo em três colunas (35 | 35 | 30: especiais | numéricas ou informação | botões, cada um centrado na sua; 2026-11-27 (2)),
  com a moldura de 7vw dos lados (2026-11-27 (3)); o Atacar, o Encerrar turno, o Confirmar e o Passar com o `MAIN_SIZE`; as especiais em `.carimbo-tinta` à esquerda do Atacar;
  no PC o histórico é gaveta (nada de coluna), a mão tem o tamanho das cartas (nunca metade da faixa: as numéricas caem sobre o Desfazer), a
  dica do tutorial é a faixa sobre o placar (nos campos, corta a sua Defesa); a escolhida na frente (`SELECTED_FRONT`).
- **Níveis do treino (2026-11-25 (3)):** o nome acessível segue "nível + linha"; o medalhão é `aria-hidden`, com `data-humor` (feliz, sério,
  bravo); a cor sai do `data-nivel` no `menu.css` (`--nivel-cor`, `--nivel-claro`).
- O JavaScript inicial ≤ 205 KB (o smoke; eram 200 até `decisoes.md` 2026-12-01 (21)).
- **Regra 8 (2026-11-30):** a chave `keepAttackOnEmptyDefense` no `DEFAULT_CONFIG` (sem ela, a regra de antes: as fixtures do E2E e os replays
  velhos dependem disso); o `NO_ATTACK` sai sempre; o cadeado (`KeptLock`) fora do botão da carta, com `data-sem-pulo`, e zerado no `resync`.
- **Jogadas e alvos só com arte (2026-11-30 (5) a (8)):** a lista "Jogadas", os alvos (Roubo, Armadilha, Sacrifício), o Desfazer e o Recomeçar
  são `TileButton` sem texto à vista, com o mesmo nome acessível de antes; sem a estrela no Selvagem; o número de K fica (sem ele, as torres seriam
  iguais no toque); o Sacrifício é pela carta que abate (espada / escudo com chama). A chave `initiativeFaceCap` está no `DEFAULT_CONFIG` desde a regra 9 (2026-12-01).

## Para ver sem esperar no treino

Importe a fixture `packages/web/e2e/fixtures/<nome>.json` para a chave `coringa:partidas`, abra `/partidas/<nome>`, escolha a rodada e
toque "Próximo passo" a partir do passo (com `looks` na partida, ela abre com as aparências gravadas):

| Fixture | Passo (rodada) → o que toca |
|---|---|
| `especiais` | 10 e 11 (3): o J do Bot e o segundo J (o momento) · 35 (9): o Roubo · 51 (13): a Guarda · 78 (17): o ouro de quem lidera, os Q no nível 2 · 85→86: o fim do seu escudo (os 4 Q ficam) · 90 (19): a Fortaleza · 99 (21): os 4 J armados, os 4 Q e a sequência 3 · 110 (24): a sequência 5 · 116→117: a sua Armadilha num Q · 160 (34): a sequência 10 · 166→167: a Devastação do Bot · 168→169 (35): o seu golpe final |
| `absolutos` | rodada 11: o Ataque Absoluto do Bot · rodada 13: a sua Defesa Absoluta · 62→63: o fim do escudo · 97→98: a sua derrota |
| `exodia-devastacao` | 27 (7): a sua Ressurreição · 107 (23) e 182 (37): as do Bot · 210: a Devastação · 236→237 (47–48): a troca de mão depois de 10 rodadas (e o fim do seu escudo) · 331→332: o seu Reflect · 618 (125): os 3 K do Bot · 627→628 (127): a Exódia do Bot |
| `reflect` | 175 e 176 (37): o espelho e o cometa (21 de dano volta, regra 7) · 176: a linha da zona do Reflect · 358 (73): a Devastação refletida · 372→373: a sua derrota |

A regra 8 (a carta que fica e o cadeado) não está em nenhuma dessas fixtures (são partidas sem a chave `keepAttackOnEmptyDefense`). Para
vê-la: o treino `/treino?semente=e2e2631-1&nivel=medio` (rodada 3: o seu 7♠ e o 10♥ do Bot ficam; o cadeado do 10♥ segue no Equipar da
rodada 4; é o `training.spec`), ou o replay da partida `fixture.json` de `docs/superpowers/specs/2026-11-30-carta-fica-direcoes/` (fora do
git; passos 11 e 21).

## Para quem assumir

- **O que ele pede a cada bloco** (2026-11-30, colado junto do pedido): evitar regressões; **perguntar em vez de inferir** (o que for
  regra de jogo ou gosto vai como pergunta, com a recomendação na primeira opção); nada de complexidade desnecessária; **o advisor (quando a
  sessão o tiver) revisa o desenho, as specs, os planos e a implementação**, antes de escrever e antes de dar por feito.
- Um `wrangler dev` do autor pode estar na 8787: o Playwright o reaproveita e o E2E falha. Com ele aberto, rode o E2E pela CI ou troque a
  porta (`MEDIR_PORTA` no `medir-cena.ts`; para o E2E inteiro, a receita está no `arquivo/diario-ate-2026-11-02.md`, 2026-11-02 (8)).
- Não edite nada enquanto o pre-push roda.
- **Ao levar ao autor um caso de borda:** passos numerados e um exemplo de mesa, curto, com a proposta numa linha à parte.
- **Ao levar ao autor um visual:** fotos do jogo de verdade (dev server ou `medir-cena.ts`), mais de uma direção, e só a escolhida vira
  código.
- **Crases no shell executam** (`node -e "…"` com crases rodou `pnpm check` e `pnpm e2e` de verdade em 2026-11-14, e quase de novo em
  2026-11-23): texto com crases (memória, specs, CSS com comentário) só pelo Edit ou por um arquivo gravado e rodado com `node`. Sem Python
  na máquina.
- **Tire fotos:** o jsdom não tem layout. O `packages/web/e2e/medir-cena.ts` tira as fotos e mede com a CPU 4× (uso no começo dele); para
  fotos rápidas, um `.mjs` com o Playwright contra o dev server (exemplos em `docs/superpowers/specs/2026-11-23-cordel-escuro-direcoes/`).
- Um E2E que mede um elemento animado mede no meio da animação: espere `el.getAnimations()` antes (`e2e/power.spec.ts`, `expectInside`).
- Em `test/ui`, todo teste é `.test.tsx` (o Vitest da web não roda `.test.ts` ali, e nada avisa). O `animation.test.tsx` usa a sonda
  `installFlashProbe`. Uma marca que dura menos de meio segundo escapa do `toHaveCount`: quem procura é a página, a cada quadro.
- O ledger `.superpowers/sdd/…` fica fora do git: vale o `diario.md` e o `git log` (regra 6 do `CLAUDE.md`).
- **Para achar quem mexe no estilo das cartas:** o perfil do `medir-cena.ts` (`MEDIR_PERFIL=1`) diz quanto custa; um `MutationObserver` no
  `[data-palco]` com `attributeFilter: ['style']` diz quem. Detalhes em `notas/medicao-devastacao-estilo.md`.
- **A medição varia entre sessões:** só a A/B na mesma sessão decide (`git checkout --detach <main>` com a árvore limpa, medir, voltar).
- **Ruído conhecido no ar:** o console mostra o `beacon.min.js` da Cloudflare Web Analytics barrado pela CSP. Não afrouxe a CSP por ele.

## Ambiente (máquina do autor)

- Node 26.13 e pnpm 11.9 (`storeDir: D:\.pnpm-store`). O `gh` está instalado e logado. Sem a CLI `claude`, sem Python.
- E2E: `pnpm --filter @coringa/web exec playwright install chromium` na primeira vez.
- **Workerd (paliativo; a correção é do autor):** o VC++ Redistributable desta máquina é de 2020 (14.28) e derruba o `workerd.exe`. As
  DLLs `msvcp140.dll`, `vcruntime140.dll` e `vcruntime140_1.dll` do Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\156.0.4314.50\`)
  estão copiadas em `node_modules/.pnpm/@cloudflare+workerd-windows-64@1.20261012.1/node_modules/@cloudflare/workerd-windows-64/bin/`. Um
  `pnpm install` que troque o workerd perde o paliativo. A correção: instalar o VC++ x64 mais recente
  (`https://aka.ms/vs/17/release/vc_redist.x64.exe`) e apagar as três DLLs.
- **Worktrees:** só o principal, `D:\andr3\jogo-coringa`. Um worktree novo não traz as DLLs do paliativo: copie-as do principal. Uma pasta
  de worktree que o `git worktree remove` não apaga ("Filename too long") sai no PowerShell com
  `Remove-Item -LiteralPath ('\\?\' + $p) -Recurse -Force`.
- **Branches:** quase todas as locais e remotas `feat/*` já estão mescladas na `main`; o autor pode apagá-las. Fora delas: a
  `feat/intro-dragao-frente` (parada, acima) e a `feat/online-equipar-vazio` (um rebase não publicado).
- **O `.claude/launch.json`** (os servidores do preview: `server`, `pnpm dev:server` na 8787, e `web`, `pnpm dev:web` na 5173) fica fora do
  git, de propósito.
