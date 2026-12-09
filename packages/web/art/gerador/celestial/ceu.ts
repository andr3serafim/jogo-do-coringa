/**
 * O que as cartas do Celestial dividem: a máscara das três zonas calmas (valor, naipe da mão e naipe do campo). Cada carta pinta o próprio
 * céu (paleta e luz próprias, §3.2 da direção) e escurece as zonas com `<máscara>-zonas` no fim do fundo-meio.
 */

/** A máscara que apaga as três zonas calmas (valor, naipe da mão e naipe do campo); `ten` alarga a do valor para os dois dígitos. */
export function calmMask(id: string, ten = false): string {
  const zones = `<rect x="-30" y="-30" width="${ten ? 233 : 173}" height="164"/><rect x="196" y="-30" width="134" height="156"/><rect x="166" y="286" width="164" height="164"/>`;
  return (
    // O contrário: só as zonas, para escurecê-las por cima da luz.
    `<mask id="${id}-zonas" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><g fill="#fff" filter="url(#${id}-b)">${zones}</g></mask>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><rect width="300" height="420" fill="#fff"/>` +
    `<g fill="#000" filter="url(#${id}-b)">${zones}</g></mask>` +
    `<filter id="${id}-b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>`
  );
}
