# A arte das vagas vazias da mesa

Nada na mesa dizia que uma fileira é de Ataque e a outra de Defesa: as vagas vazias eram só o tracejado. Agora cada vaga vazia mostra, em linha, a figura do que vai ali: a espada na fileira de Ataque, o escudo com a cruz na de Defesa, a espada com o "+" nos bônus de ataque (J), o escudo com o "+" nos de defesa (Q) e a torre na Guarda (K). São as mesmas figuras dos títulos das zonas e dos totais, para a mesa falar uma língua só.

A figura é só contorno, plana, sem preenchimento nem volume, com mais ou menos metade da altura da vaga. A cor é a tinta a 40%: discreta no rosa, ainda visível no verde escuro do oponente. O traço tem 1,3 px em qualquer tamanho de vaga (`non-scaling-stroke`), para continuar fino na vaga pequena do celular. A borda da vaga não muda: segue o tracejado de antes. A figura é desenho (`aria-hidden`); o nome das fileiras e das zonas segue dizendo o que é.

## Direções

O autor viu três direções sobre uma réplica do campo dele: A, a figura em linha dentro da vaga; B, a vaga como o rascunho de uma carta (moldura, "naipe" nos cantos); C, nada na vaga, com o pano marcando a raia (setas no Ataque, tijolos e ameias na Defesa). Escolheu a A. Depois pediu a figura menor e escura, passou por um volume com faces de luz e sombra e por um wireframe 3D, e fechou na linha plana, em tom mais claro: a tinta a 40%, entre 30% e 50%. O protótipo final está em `2026-12-10-arte-das-vagas-direcoes/prototipo.html`.

## Onde mora

`VacancyArt` em `packages/web/src/ui/table/icons.tsx` desenha a figura (com a cor em `VACANCY_ART_CLASS`); a `Row` a põe nas vagas das fileiras e a `Zone` do `PlayerField`, nas da Guarda e dos bônus, pelo tipo da zona (`power.kind`). O Reflect não tem vaga vazia.
