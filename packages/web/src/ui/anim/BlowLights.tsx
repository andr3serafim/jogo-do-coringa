// As luzes da tela do golpe (impacto no combate §1, §3): a vinheta vermelha do dano em você e o brilho azul da sua defesa. Só acendem com a
// licença da trava de flash (`useBeatPlayer`, `shining`) e seguem até o fim delas, mesmo depois do pulo: o desligar gravado na trava é o do
// fim. A piscada do campo dele é das marcas do campo (`BlowMarks`).
import type { Shining } from './useBeatPlayer.ts';

export function BlowLights({ shining }: { shining: Shining | null }) {
  if (shining === null || shining.light === 'flash') return null;
  return <span key={shining.serial} aria-hidden="true" data-luz={shining.light === 'vignette' ? 'vinheta' : 'brilho'} className="pointer-events-none absolute inset-0" />;
}
