import './MausoleumArt.css';

/** Fachada original preservada do protótipo aprovado, com a contagem e a carta desenhadas pela mesa. */
export function MausoleumArt() {
  return (
    <div aria-hidden="true" data-arte-mausoleu className="mausoleu-arte">
      <i className="mausoleu-parede" /><i className="mausoleu-soleira" />
      <i className="mausoleu-arco" /><i className="mausoleu-portao" />
      <i className="mausoleu-colunas" /><i className="mausoleu-frontao" />
      <span className="mausoleu-medalhao">✦</span>
    </div>
  );
}
