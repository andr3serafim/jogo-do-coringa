// "Sair do jogo" (spec 2027-01-02-sair-do-jogo): desliga a tela cheia e troca a tela pela despedida, o que solta a sala, a fila ou o treino que
// estivesse aberto. Em geral o navegador só deixa uma página fechar a aba que uma página abriu: nas outras o pedido se perde, e a despedida fica.
import { exitFullscreen } from '../ui/fullscreen/fullscreen-context.ts';
import { showFarewell } from './router.ts';

/** `closeTab`: tenta fechar a aba. Nunca ao sair de uma partida, que ainda pode estar a caminho da conta. */
export function leaveGame({ closeTab = false }: { closeTab?: boolean } = {}): void {
  exitFullscreen();
  showFarewell();
  if (closeTab) window.close();
}
