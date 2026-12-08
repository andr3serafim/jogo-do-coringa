import './MausoleumArt.css';

/** A estrela de quatro pontas do medalhão e da carta fundida: desenho original, em SVG para ficar nítida em qualquer tamanho. */
export function Sparkle() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
      <path d="M10 0c.7 5.6 3.1 8.6 10 10-6.9 1.4-9.3 4.4-10 10-.7-5.6-3.1-8.6-10-10 6.9-1.4 9.3-4.4 10-10z" />
    </svg>
  );
}

/**
 * Fachada original preservada do protótipo aprovado, com a contagem e a carta desenhadas pela mesa. `silhouette`: a mesma fachada toda
 * em branco, a forma da evolução (spec 2026-12-06-ressurreicao-s-mais §6); `leaving`: a fachada que esmaece quando o Mausoléu passa ao
 * oponente.
 */
export function MausoleumArt({ silhouette, leaving }: { silhouette?: boolean; leaving?: boolean }) {
  const variant = silhouette ? ' mausoleu-arte--silhueta' : leaving ? ' mausoleu-arte--saindo' : '';
  return (
    <div aria-hidden="true" data-arte-mausoleu={silhouette || leaving ? undefined : ''} data-silhueta-mausoleu={silhouette ? '' : undefined} className={`mausoleu-arte${variant}`}>
      <i className="mausoleu-parede" /><i className="mausoleu-soleira" />
      <i className="mausoleu-arco" /><i className="mausoleu-portao" />
      <i className="mausoleu-colunas" /><i className="mausoleu-frontao" />
      <span className="mausoleu-medalhao"><Sparkle /></span>
    </div>
  );
}
