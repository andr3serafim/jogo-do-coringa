// O título que a pessoa usa (progressão, §6.5): a fita de pano, com o texto na letra de madeira. Na abertura, na Jornada e na coleção.
import { itemOf } from '../../model/items.ts';
import './title-ribbon.css';

/** Nada, sem título ou com um que a web não conhece. */
export function TitleRibbon({ title }: { title: string | null | undefined }) {
  const item = itemOf(title, 'title');
  return item === null ? null : <span className="lj-titulo">{item.label}</span>;
}
