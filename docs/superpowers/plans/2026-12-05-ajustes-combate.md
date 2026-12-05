# Plano dos ajustes de combate

Especificação em [Ajustes de leitura e reação no combate](../specs/2026-12-05-ajustes-combate-design.md).

- [x] Atualizar o texto do escudo em `model/copy.ts` e validar os dois campos, com e sem Ataque Absoluto armado.
- [x] Garantir o passe em `model/automation.ts` e `model/session.ts`. No treino, preservar a apresentação em `model/local-room.ts` e manter a exceção no tutorial. Retirar a chave dos menus e o convite de reação na faixa ao vivo. Cobrir preferência antiga desligada, reação com alternativas, reconexão e treino.
- [x] Exibir o medalhão da Fortaleza em `ui/table/PlayerField.tsx`, usando `MarkFigure` e `fullDefense` sobre os Q que já pousaram. Cobrir o balão, a fileira cheia, a coexistência com o escudo e a perda do quarto Q.
- [x] Ajustar a duração em `model/reading.ts`. Cobrir o piso, a proporcionalidade e o teto, com controles disponíveis durante a leitura.
- [x] Revisar o diff com o Advisor.

A validação da branch usa `pnpm check` e `pnpm e2e`.
