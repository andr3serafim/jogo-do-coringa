// A consulta de ataques especiais (spec 2026-12-15-consulta-especiais): a lista fixa das combinações, com o texto aprovado pelo autor no
// quadro das direções. Não é regra de jogo: os números seguem a config padrão do motor, e um teste os amarra a ela.
import type { FaceKind } from '@coringa/engine';

export type SpecialComboId =
  | 'REFLECT'
  | 'DEVASTATION'
  | 'SUPER_STEAL'
  | 'MAUSOLEUM'
  | 'ABSOLUTE_ATTACK'
  | 'LIFE_STEAL'
  | 'ABSOLUTE_DEFENSE'
  | 'FINAL_JUDGMENT';

export interface SpecialCombo {
  id: SpecialComboId;
  name: string;
  /** As cartas da combinação, na ordem desenhada. */
  cards: readonly FaceKind[];
  /** A alternativa da última carta ("K + A + J ou Q"). */
  orLast?: FaceKind;
  when: string;
  effect: string;
}

export interface SpecialsGuideSection {
  title: 'Da mão' | 'No campo';
  items: readonly SpecialCombo[];
}

export const SPECIALS_GUIDE_LABEL = 'Consultar ataques especiais';
export const SPECIALS_GUIDE_TITLE = 'Ataques especiais';
export const SPECIALS_GUIDE_WILD = 'O Coringa Selvagem faz o J, a Q ou o A (vale como Ás no Mausoléu), nunca o K.';

export const SPECIALS_GUIDE_SECTIONS: readonly SpecialsGuideSection[] = [
  {
    title: 'Da mão',
    items: [
      {
        id: 'REFLECT',
        name: 'Reflect',
        cards: ['K', 'J', 'Q'],
        when: 'Na janela de reação',
        effect: 'Devolve o ataque a quem atacou, que perde todas as Q. Contra a Devastação, ela volta para quem a lançou.',
      },
      {
        id: 'DEVASTATION',
        name: 'Devastação',
        cards: ['K', 'A', 'J'],
        orLast: 'Q',
        when: 'No seu turno',
        effect: 'Esvazia a fileira de Ataque (com J) ou a de Defesa (com Q) do oponente. Só o Reflect responde.',
      },
      {
        id: 'SUPER_STEAL',
        name: 'Roubo S+',
        cards: ['A', 'A'],
        when: 'No seu turno',
        effect: 'Leva um J dos Bônus de Ataque ou uma Q dos Bônus de Defesa do oponente para os seus.',
      },
      {
        id: 'MAUSOLEUM',
        name: 'Mausoléu permanente',
        cards: ['A', 'A', 'A'],
        when: 'No seu turno',
        effect: 'Os 3 Ases vão ao cemitério e você recolhe 1 especial. Daí em diante, cada quadra sua recolhe também 1 especial.',
      },
    ],
  },
  {
    title: 'No campo',
    items: [
      {
        id: 'ABSOLUTE_ATTACK',
        name: 'Ataque Absoluto',
        cards: ['J', 'J', 'J', 'J'],
        when: '4 J nos Bônus de Ataque',
        effect: 'Ataque × 5 e quebra todos os K do alvo. Vale para um ataque, e os 4 J ficam. Um J a mais, no lugar do último, arma de novo.',
      },
      {
        id: 'LIFE_STEAL',
        name: 'Roubo de vida',
        cards: ['J', 'J', 'J', 'J'],
        when: 'Os 4 J depois do Ataque Absoluto',
        effect: 'Ataque × 5, e você cura 20% do dano que causar, mais 10% por K na sua Guarda. Um K do alvo segura o golpe, sem cura.',
      },
      {
        id: 'ABSOLUTE_DEFENSE',
        name: 'Defesa Absoluta',
        cards: ['Q', 'Q', 'Q', 'Q'],
        when: '4 Q nos Bônus de Defesa',
        effect:
          'Defesa × 5 e escudo: imune a dano e às especiais do oponente até o próximo ataque dele; só o Ataque Absoluto fura. A Fortaleza segura a carta da frente da Defesa. Uma Q a mais, no lugar da última, liga o escudo de novo.',
      },
      {
        id: 'FINAL_JUDGMENT',
        name: 'Juízo Final',
        cards: ['K', 'K', 'K', 'K'],
        when: '4 K na Guarda',
        effect: 'Você vence na hora, depois da janela de reação.',
      },
    ],
  },
];
