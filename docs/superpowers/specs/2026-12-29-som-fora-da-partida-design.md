# Som nas telas fora da partida: os efeitos

- **Data:** 2026-12-29. **Estado:** efeitos aprovados pelo autor em 2026-12-29, ouvindo o vídeo das telas. A música dos menus é outra entrega, ainda em
  escolha.
- **Escopo:** só áudio, fora da mesa. Nenhuma regra, fluxo ou duração muda.

## 1. Por quê

Fora da partida, só os `<button>` tinham som, um clique bem baixo. As linhas do Início são links, e as escolhas e as chaves são `<input>`: tudo isso
era mudo. O autor quer mais ânimo nessas telas, com a mesma identidade dos sons da mesa.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**

1. Toda ação das telas fora da partida responde com som.
2. O timbre é o da mesa: papel, madeira e tambor, com uma nota dedilhada em Ré ou Lá (as das fanfarras do Slot, sem terça).
3. Entrar na busca soa como um chamado, a que o `oponente` responde: os mesmos dois tambores.

**Não objetivos:** a música dos menus; um som para a chegada do amigo na sala (é do convite, spec 2026-12-28-convite-amigo); mudar os sons da mesa.

**Antiobjetivos:** um som que canse ao navegar depressa; a interface esperar pelo som; dois sons para o mesmo toque.

## 3. Abordagens

| Abordagem | Troca | Decisão |
|---|---|---|
| **O ouvinte único que já existe decide pelo elemento** | Tela nova soa sem código; quem escolhe a pista é o tipo do elemento e a classe da entrada | **Escolhida** |
| `sound.play` em cada componente | Controle fino; fácil de esquecer numa tela nova | Só onde o som espera uma resposta |
| O mesmo clique em tudo | O mais simples; sem a diferença entre abrir, voltar e escolher | Descartada |

## 4. As pistas

| Pista | Quando | Som |
|---|---|---|
| `menu-entra` | clique numa entrada (`.menu-item`, `.menu-escolha`) | a carta que vira, o toque na madeira e a quinta que sobe |
| `menu-volta` | clique num link para `/` | a carta que recolhe, e uma nota embaixo |
| `menu-escolhe` | um rádio muda (deck, Coringa, vida inicial) | a carta que assenta |
| `menu-liga`, `menu-desliga` | uma chave muda | o trinco de madeira, com a nota de cima ou a de baixo |
| `guizos` | a Carta do dia acabou de virar; o presente do correio chegou | sete batidas miúdas de latão, e a oitava |
| `busca` | a fila respondeu, uma vez por busca | dois tambores e a trompa que pergunta |

- O giro da Carta do dia toca `momento` (a carta que vira na mesa); com movimento reduzido não há giro, e só os guizos soam.
- `ui-foco` passa a valer nas entradas do menu e nos níveis do treino, com as travas de sempre (só mouse e Tab, uma vez a cada 80 ms).
- `ui-clique` passa a valer em todo link e no resumo que abre (`<summary>`).
- A barra de volume e os campos de texto seguem mudos.
- O menu da partida usa as mesmas chaves e escolhas, então elas soam lá também.

## 5. Volume

Medido com o próprio sintetizador (LUFS, o momento mais alto): `menu-entra` −24, `menu-volta` −28, `menu-escolhe` −26, chaves −30, `guizos` −24, `busca`
−19. Para comparar, na mesa: `carta` −26 e `oponente` −17. Nenhuma voz das pistas frequentes passa de 0,35.
