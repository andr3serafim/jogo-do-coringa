// O fim da partida numa tela baixa: se os botões não cabem no painel, sai "A virada", depois a história da partida, e por fim a faixa aperta
// (`data-aperto`, no `xp-result.css`). Medido, e não por tamanho de tela: quem decide é a largura dos apelidos, que quebram a linha do placar.
import { useCallback, useEffect, type RefObject } from 'react';

const STEPS = ['virada', 'historia', 'folga'] as const;

export function useEndFit(ref: RefObject<HTMLElement | null>, enabled: boolean): void {
  const fit = useCallback(() => {
    const band = ref.current;
    const dialog = band?.closest('dialog');
    const exits = band?.querySelector('[data-saidas]');
    if (!band || !dialog || !exits) return;
    // 1 px de folga para o arredondamento do navegador.
    const over = () => exits.getBoundingClientRect().bottom + dialog.scrollTop > dialog.getBoundingClientRect().top + dialog.clientTop + dialog.clientHeight + 1;
    delete band.dataset.aperto;
    if (!enabled || !over()) return;
    for (const step of STEPS) {
      band.dataset.aperto = step;
      if (!over()) return;
    }
    // Nem assim cabe (o celular deitado): o painel rola de qualquer jeito, e a história volta.
    delete band.dataset.aperto;
  }, [ref, enabled]);

  // A cada desenho, e depois do `showModal`, que é um efeito do filho: antes dele o painel não tem altura.
  useEffect(fit);

  // O que muda sem passar por aqui: a letra que chega, a linha do XP, que cresce sozinha, e a tela que gira. No quadro seguinte, porque a conta muda a
  // altura do que o observador olha. A janela é ouvida à parte: com a história já fora, ela cresce sem mudar o painel nem a faixa.
  useEffect(() => {
    const band = ref.current;
    if (!band) return;
    let frame = 0;
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    observer?.observe(band);
    window.addEventListener('resize', again);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', again);
    };
  }, [ref, fit]);
}
