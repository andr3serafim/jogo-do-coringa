// A mesa com as dicas mora num pedaço à parte: só quem nunca jogou a baixa, e a tela de entrada a pede com antecedência.
/** Carrega a mesa com as dicas. O navegador guarda o módulo: pedir de novo não baixa outra vez. */
export const loadGuide = () => import('./GuidedTable.tsx').then(({ GuidedTable }) => GuidedTable);
