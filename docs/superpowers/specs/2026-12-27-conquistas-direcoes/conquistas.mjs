// Os textos das 31 conquistas da E4 (spec §6, com o que o autor aprovou em 27/12/2026). Metas, medalhas e guizos: no jogo, vêm do banco.
const B = 'bronze', P = 'prata', O = 'ouro';
/** Uma meta: quanto, a cor, os guizos e, no fim de algumas, o título. */
const m = (goal, medal, coins, title) => ({ goal, medal, coins, title });
const uma = (medal, coins, title) => [m(1, medal, coins, title)];
const tres = (goals, coins, title) => goals.map((goal, i) => m(goal, [B, P, O][i], coins[i], i === 2 ? title : undefined));
const n = (v) => v.toLocaleString('pt-BR');
const conta = (verbo, um, varios) => (goal) => `${verbo} ${n(goal)} ${goal === 1 ? um : varios}`;

export const GRUPOS = [
  { nome: 'Primeiros passos', lista: [
    { id: 'estreia', nome: 'Estreia', frase: 'A feira abriu. Pode entrar.', faz: 'Concluir a primeira partida', metas: uma(B, 10) },
    { id: 'primeiro-riso', nome: 'Primeiro riso', frase: 'Quem ri primeiro também conta.', faz: 'Vencer a primeira partida', metas: uma(B, 15) },
    { id: 'roupa-nova', nome: 'Roupa nova', frase: 'Mudou a roupa, não o truque.', faz: 'Concluir uma partida com um deck ou Coringa fora do padrão', metas: uma(B, 5) },
    { id: 'me-da-outra', nome: 'Me dá outra', frase: 'Ganhando ou perdendo, de novo.', faz: 'Concluir uma revanche', metas: uma(B, 5) },
    { id: 'achei-alguem', nome: 'Achei alguém', frase: 'Um estranho a menos no mundo.', faz: 'Concluir uma partida achada pela busca', metas: uma(B, 10) },
  ] },
  { nome: 'Treino', nota: 'Conta a vitória que vale XP. Com o limite do dia gasto, fica para o dia seguinte.', lista: [
    { id: 'aquecimento', nome: 'Aquecimento', frase: 'Todo mundo começa por baixo.', faz: 'Vencer o bot fácil', metas: uma(B, 5) },
    { id: 'treino-puxado', nome: 'Treino puxado', frase: 'Esse já pensa antes de jogar.', faz: 'Vencer o bot médio', metas: uma(B, 10) },
    { id: 'domador-de-robos', nome: 'Domador de robôs', frase: 'Desligou de vergonha.', faz: 'Vencer o bot difícil', metas: uma(B, 20) },
  ] },
  { nome: 'Carreira', lista: [
    { id: 'fregues-da-feira', nome: 'Freguês da feira', frase: 'Já tem lugar cativo na roda.', faz: conta('Concluir', 'partida', 'partidas'), metas: tres([10, 50, 200], [15, 40, 100]) },
    { id: 'riso-solto', nome: 'Riso solto', frase: 'A graça está em vencer.', faz: conta('Vencer', 'partida', 'partidas'), metas: tres([5, 25, 100], [15, 40, 100], 'Cem Risos') },
    { id: 'embalo', nome: 'Embalo', frase: 'Ninguém segura.', faz: (goal) => `Vencer ${goal} partidas seguidas`, metas: tres([3, 5, 8], [20, 40, 75]), agora: true },
    { id: 'roda-grande', nome: 'Roda grande', frase: 'Cada rosto, uma história.', faz: (goal) => `Jogar com ${goal} pessoas diferentes que tenham conta`, metas: tres([3, 10, 30], [15, 40, 100], 'Dono da Roda') },
    { id: 'tres-tamanhos', nome: 'Três tamanhos', frase: 'Curta, média ou comprida: tanto faz.', faz: 'Vencer com 300, com 500 e com 800 de vida', metas: [m(3, P, 25)] },
  ] },
  { nome: 'Jogadas', lista: [
    { id: 'quatro-na-mesa', nome: 'Quatro na mesa', frase: 'Quatro iguais não é coincidência.', faz: conta('Formar', 'quadra', 'quadras'), metas: tres([1, 25, 100], [5, 25, 60]) },
    { id: 'mao-leve', nome: 'Mão leve', frase: 'Estava aqui agora mesmo…', faz: conta('Roubar', 'numérica', 'numéricas'), metas: tres([10, 100, 500], [5, 25, 60]) },
    { id: 'armadilheiro', nome: 'Armadilheiro', frase: 'Pisou, fechou.', faz: conta('Usar', 'Armadilha', 'Armadilhas'), metas: tres([5, 50, 200], [5, 25, 60]) },
    { id: 'de-volta-a-mesa', nome: 'De volta à mesa', frase: 'O cemitério empresta.', faz: conta('Ressuscitar', 'carta', 'cartas'), metas: tres([1, 20, 80], [5, 25, 60]) },
    { id: 'troco-a-mais', nome: 'Troco a mais', frase: 'Fique com o troco.', faz: conta('Ganhar', 'compra extra', 'compras extras'), metas: tres([1, 40, 160], [5, 25, 60]) },
  ] },
  { nome: 'Proezas', lista: [
    { id: 'terra-arrasada', nome: 'Terra arrasada', frase: 'Onde havia fileira, agora há vento.', faz: 'Devastar uma fileira do oponente', metas: uma(B, 20) },
    { id: 'muralha', nome: 'Muralha', frase: 'Pode bater. Não vai entrar.', faz: 'Ativar a Defesa Absoluta', metas: uma(B, 20) },
    { id: 'com-tudo', nome: 'Com tudo', frase: 'Defesa? Que defesa?', faz: 'Fazer um Ataque Absoluto', metas: uma(B, 20) },
    { id: 'espelho-espelho-meu', nome: 'Espelho, espelho meu', frase: 'Devolvido com carinho.', faz: 'Devolver dano com o Reflect', metas: uma(P, 30) },
    { id: 'roubo-do-seculo', nome: 'Roubo do século', frase: 'Levou até o bônus.', faz: 'Fazer um Roubo S+', metas: uma(P, 30) },
    { id: 'quinta-igual', nome: 'A quinta igual', frase: 'A sorte gira para quem insiste.', faz: 'Ganhar uma carta no Slot da Sorte', metas: uma(B, 20) },
    { id: 'guardiao-do-mausoleu', nome: 'Guardião do Mausoléu', frase: 'Os mortos têm dono.', faz: 'Ativar o Mausoléu', metas: uma(P, 30) },
    { id: 'por-um-fio', nome: 'Por um fio', frase: 'Contado nos dedos, mas contado.', faz: 'Vencer com 10% da vida inicial ou menos', metas: uma(P, 30) },
    { id: 'virada-de-mesa', nome: 'Virada de mesa', frase: 'Só acaba quando acaba.', faz: 'Vencer depois de estar atrás por metade da vida inicial', metas: uma(P, 40) },
    { id: 'juizo-final', nome: 'Juízo Final', frase: 'As trombetas tocaram. Para o outro.', faz: 'Vencer pelo Juízo Final', metas: uma(O, 75, 'Arauto do Juízo') },
  ] },
  { nome: 'Secretas', lista: [
    { id: 'ultima-gargalhada', secreta: true, nome: 'Última gargalhada', frase: 'Quem ri por último chama o dragão.', faz: 'Vencer pelo Juízo Final com 25% da vida inicial ou menos', metas: uma(O, 100, 'Quem Ri por Último') },
    { id: 'dois-raios', secreta: true, nome: 'Dois raios', frase: 'Dizem que não cai duas vezes no mesmo lugar.', faz: 'Ganhar duas cartas no Slot da Sorte na mesma partida', metas: uma(P, 40) },
  ] },
  { nome: 'Casa', lista: [
    { id: 'da-casa', nome: 'Da casa', frase: 'A porta já até conhece a sua mão.', faz: (goal) => `Virar a Carta do dia em ${goal} dias, somados`, metas: tres([7, 30, 100], [10, 30, 75]) },
  ] },
];
export const TODAS = GRUPOS.flatMap((g) => g.lista);
export const MEDALHAS = TODAS.reduce((total, c) => total + c.metas.length, 0);
const guizos = TODAS.flatMap((c) => c.metas).reduce((total, meta) => total + meta.coins, 0);
if (TODAS.length !== 31 || MEDALHAS !== 51 || guizos !== 1725) throw new Error(`o catálogo não fecha: ${TODAS.length} conquistas, ${MEDALHAS} medalhas, ${guizos} guizos`);
