// Os textos do tutorial (spec 2026-12-23-cinco-melhorias §1, que troca os da fatia 4): uma frase curta por jogada, com os números da mesa.
// Moram aqui, e não no `copy.ts`, porque só a tela do tutorial os importa: o `copy.ts` é do JavaScript inicial, e este arquivo vai no
// pedaço do tutorial (`scripts/smoke.ts` confere). Os números chegam prontos de `tutorial.ts` (do motor): aqui só se escreve.

/** Enquanto o módulo da sala local (o bot) chega, e se ele não chegar (o diálogo é o mesmo do treino: "Recarregar" e "Voltar ao início"). */
export const TUTORIAL_LOADING_TEXT = 'Preparando o tutorial…';
export const TUTORIAL_FAILED_TITLE = 'Não deu para carregar o tutorial';

/** O nome do painel (região da dica). */
export const HINT_PANEL_LABEL = 'Dica';
/** Só nas frases que não pedem jogada: marca a dica como vista. */
export const HINT_GOT_IT_LABEL = 'Entendi';
/** Esconde o painel e grava `skipped`; a partida segue. */
export const HINT_SKIP_LABEL = 'Pular o tutorial';
/** O mesmo botão, à vista: a frase divide a linha com ele. */
export const HINT_SKIP_SHORT = 'Pular';
/** O link da dica do fim, para a tela inicial. */
export const HINT_FRIEND_LABEL = 'Jogar com um amigo';

/** A última dica, o fim: mora no painel de fim da partida (`EndHintNote`), e o link "Jogar com um amigo" é da tela. */
export const END_HINT = 'Você também vence com 4 K na Guarda. Gostou? Chame alguém para uma sala.';

/** "K, J e Q": as cartas de uma jogada combinada. */
const together = (cards: readonly string[]): string => `${cards.slice(0, -1).join(', ')} e ${cards.at(-1)}`;

export const HINT_TEXT = {
  equipAttack: (value: number) => `Ponha o ${value} no Ataque: toque na espada.`,
  equipDefense: (value: number) => `Agora o ${value} na Defesa: toque no escudo.`,
  equipConfirm: 'Confirme para revelar as cartas dos dois.',
  order: 'Ataque primeiro. Defender dobra a sua Defesa, mas você não ataca.',
  /** Só o primeiro J dobra. */
  playJ: (before: number, after: number) => `Jogue o J: seu Ataque ${after === before * 2 ? 'dobra,' : 'sobe'} de ${before} para ${after}.`,
  playQ: (before: number, after: number) => `Jogue a Q: sua Defesa sobe de ${before} para ${after}.`,
  playK: 'Jogue o K: ele segura um golpe inteiro.',
  attackHits: (attack: number, defense: number, damage: number) => `Ataque: ${attack} contra a Defesa ${defense} tira ${damage} de vida.`,
  attackHeld: 'A Defesa dele segura, mas com cartas no Ataque você precisa atacar.',
  attackGuarded: 'O K dele segura este golpe e quebra.',
  spent: 'A primeira carta de cada fila foi ao cemitério: é assim a cada golpe.',
  trapAttack: (target: string) => `Ele vai atacar: use o A para destruir ${target} dele, ou passe.`,
  trapGuard: 'Ele pôs um K na Guarda: use o A para destruí-lo, ou passe.',
  /** Com a vida cheia não há cura, e a frase não a promete. */
  steal: (value: number, damage: number, heal: number) =>
    `Use o A para roubar o ${value} dele: ele perde ${damage}${heal > 0 ? `, você cura ${heal}` : ''}.`,
  superSteal: 'Com 2 A, você rouba um J ou uma Q dele.',
  wild: 'O Selvagem vale como J, Q ou A.',
  devastation: (cards: readonly string[], row: string) => `${together(cards)} juntos esvaziam ${row} dele.`,
  reflect: (cards: readonly string[], back: string) => `${together(cards)} juntos devolvem ${back} para ele.`,
  reflected: (cards: readonly string[], back: string) => `Ele jogou ${together(cards)}: ${back} volta para você.`,
  quad: (value: number, resurrection: boolean) => `Quatro cartas iguais na fileira: +${value}${resurrection ? ' e uma Ressurreição' : ''}.`,
  resurrection: 'Traga uma carta do cemitério de volta antes do ataque.',
  initiativeCap: 'Com a iniciativa, só 1 J e 1 Q por turno.',
  heldSpecials: 'Cada especial guardada é uma carta a menos no próximo Equipar.',
} as const;
