// Os grupos e os textos das 31 conquistas, os do protótipo aprovado em 27/12/2026 (`docs/superpowers/specs/2026-12-27-conquistas-direcoes/`). A
// meta, a cor e o prêmio vêm do banco. Só a mesa, a Jornada e `/conquistas` importam isto: não entra no JavaScript inicial. Conquista nova: o texto
// aqui, no lugar que ela tem no catálogo do banco, e a figura em `art/gerador/conquistas.ts`.
import { numberText } from './progress-copy.ts';
import type { Medal } from './progress.ts';

interface Copy<Id extends string> {
  /** O nome no banco, que é também o da figura (`ui/achievements/art.ts`). */
  id: Id;
  name: string;
  line: string;
  /** O que fazer para ganhar, com a meta de um grau. */
  todo: (goal: number) => string;
  /** A barra mostra a conta de agora, que pode cair: "2 de 8 agora". */
  now?: true;
}

interface Group<Id extends string> {
  name: string;
  note?: string;
  list: readonly Copy<Id>[];
}

const count = (verb: string, one: string, many: string) => (goal: number) => `${verb} ${numberText(goal)} ${goal === 1 ? one : many}`;

const LIST = [
  {
    name: 'Primeiros passos',
    list: [
      { id: 'estreia', name: 'Estreia', line: 'A feira abriu. Pode entrar.', todo: () => 'Concluir a primeira partida' },
      { id: 'primeiro-riso', name: 'Primeiro riso', line: 'Quem ri primeiro também conta.', todo: () => 'Vencer a primeira partida' },
      { id: 'roupa-nova', name: 'Roupa nova', line: 'Mudou a roupa, não o truque.', todo: () => 'Concluir uma partida com um deck ou Coringa fora do padrão' },
      { id: 'me-da-outra', name: 'Me dá outra', line: 'Ganhando ou perdendo, de novo.', todo: () => 'Concluir uma revanche' },
      { id: 'achei-alguem', name: 'Achei alguém', line: 'Um estranho a menos no mundo.', todo: () => 'Concluir uma partida achada pela busca' },
    ],
  },
  {
    name: 'Treino',
    note: 'Conta a vitória que vale XP. Com o limite do dia gasto, fica para o dia seguinte.',
    list: [
      { id: 'aquecimento', name: 'Aquecimento', line: 'Todo mundo começa por baixo.', todo: () => 'Vencer o bot fácil' },
      { id: 'treino-puxado', name: 'Treino puxado', line: 'Esse já pensa antes de jogar.', todo: () => 'Vencer o bot médio' },
      { id: 'domador-de-robos', name: 'Domador de robôs', line: 'Desligou de vergonha.', todo: () => 'Vencer o bot difícil' },
    ],
  },
  {
    name: 'Carreira',
    list: [
      { id: 'fregues-da-feira', name: 'Freguês da feira', line: 'Já tem lugar cativo na roda.', todo: count('Concluir', 'partida', 'partidas') },
      { id: 'riso-solto', name: 'Riso solto', line: 'A graça está em vencer.', todo: count('Vencer', 'partida', 'partidas') },
      { id: 'embalo', name: 'Embalo', line: 'Ninguém segura.', todo: (goal) => `Vencer ${numberText(goal)} partidas seguidas`, now: true },
      {
        id: 'roda-grande',
        name: 'Roda grande',
        line: 'Cada rosto, uma história.',
        todo: (goal) => `Jogar com ${numberText(goal)} pessoas diferentes que tenham conta`,
      },
      { id: 'tres-tamanhos', name: 'Três tamanhos', line: 'Curta, média ou comprida: tanto faz.', todo: () => 'Vencer com 300, com 500 e com 800 de vida' },
    ],
  },
  {
    name: 'Jogadas',
    list: [
      { id: 'quatro-na-mesa', name: 'Quatro na mesa', line: 'Quatro iguais não é coincidência.', todo: count('Formar', 'quadra', 'quadras') },
      { id: 'mao-leve', name: 'Mão leve', line: 'Estava aqui agora mesmo…', todo: count('Roubar', 'numérica', 'numéricas') },
      { id: 'armadilheiro', name: 'Armadilheiro', line: 'Pisou, fechou.', todo: count('Usar', 'Armadilha', 'Armadilhas') },
      { id: 'de-volta-a-mesa', name: 'De volta à mesa', line: 'O cemitério empresta.', todo: count('Ressuscitar', 'carta', 'cartas') },
      { id: 'troco-a-mais', name: 'Troco a mais', line: 'Fique com o troco.', todo: count('Ganhar', 'compra extra', 'compras extras') },
    ],
  },
  {
    name: 'Proezas',
    list: [
      { id: 'terra-arrasada', name: 'Terra arrasada', line: 'Onde havia fileira, agora há vento.', todo: () => 'Devastar uma fileira do oponente' },
      { id: 'muralha', name: 'Muralha', line: 'Pode bater. Não vai entrar.', todo: () => 'Ativar a Defesa Absoluta' },
      { id: 'com-tudo', name: 'Com tudo', line: 'Defesa? Que defesa?', todo: () => 'Fazer um Ataque Absoluto' },
      { id: 'espelho-espelho-meu', name: 'Espelho, espelho meu', line: 'Devolvido com carinho.', todo: () => 'Devolver dano com o Reflect' },
      { id: 'roubo-do-seculo', name: 'Roubo do século', line: 'Levou até o bônus.', todo: () => 'Fazer um Roubo S+' },
      { id: 'quinta-igual', name: 'A quinta igual', line: 'A sorte gira para quem insiste.', todo: () => 'Ganhar uma carta no Slot da Sorte' },
      { id: 'guardiao-do-mausoleu', name: 'Guardião do Mausoléu', line: 'Os mortos têm dono.', todo: () => 'Ativar o Mausoléu' },
      { id: 'por-um-fio', name: 'Por um fio', line: 'Contado nos dedos, mas contado.', todo: () => 'Vencer com 10% da vida inicial ou menos' },
      { id: 'virada-de-mesa', name: 'Virada de mesa', line: 'Só acaba quando acaba.', todo: () => 'Vencer depois de estar atrás por metade da vida inicial' },
      { id: 'juizo-final', name: 'Juízo Final', line: 'As trombetas tocaram. Para o outro.', todo: () => 'Vencer pelo Juízo Final' },
    ],
  },
  {
    name: 'Secretas',
    list: [
      {
        id: 'ultima-gargalhada',
        name: 'Última gargalhada',
        line: 'Quem ri por último chama o dragão.',
        todo: () => 'Vencer pelo Juízo Final com 25% da vida inicial ou menos',
      },
      {
        id: 'dois-raios',
        name: 'Dois raios',
        line: 'Dizem que não cai duas vezes no mesmo lugar.',
        todo: () => 'Ganhar duas cartas no Slot da Sorte na mesma partida',
      },
    ],
  },
  {
    name: 'Casa',
    list: [
      {
        id: 'da-casa',
        name: 'Da casa',
        line: 'A porta já até conhece a sua mão.',
        todo: (goal) => `Virar a Carta do dia em ${numberText(goal)} dias, somados`,
      },
    ],
  },
] as const satisfies readonly Group<string>[];

/** As que a web conhece. */
export type AchievementId = (typeof LIST)[number]['list'][number]['id'];
export type AchievementCopy = Copy<AchievementId>;

export const GROUPS: readonly Group<AchievementId>[] = LIST;

const BY_ID = new Map<AchievementId, AchievementCopy>(GROUPS.flatMap(({ list }) => list).map((copy) => [copy.id, copy]));
export const copyOf = (id: AchievementId): AchievementCopy => BY_ID.get(id)!;

export const newMedalText = (medal: Medal): string => `Nova medalha de ${medal}`;
export const medalText = (medal: Medal): string => `Medalha de ${medal}`;
/** O botão do aviso, com as que ele não mostra. */
export const moreText = (count: number): string => `e mais ${count}`;
/** O título da lista, que só abre com duas ou mais. */
export const medalsTitle = (count: number): string => `${count} medalhas nesta partida`;
