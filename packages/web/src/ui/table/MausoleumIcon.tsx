import { Crypt, TinyCrypt } from './play-figures.tsx';

/** A cripta do Mausoléu. `tiny`: a versão sem medalhão nem grades, para os lugares de menos de 24 px, onde o detalhe viraria borrão. */
export function MausoleumIcon({ className = 'size-9', tiny = false }: { className?: string; tiny?: boolean }) {
  return (
    <svg aria-hidden="true" data-arte={tiny ? 'mausoleu-mini' : 'mausoleu'} viewBox="0 0 24 24" className={`overflow-visible ${className}`} fill="none">
      {tiny ? <TinyCrypt /> : <Crypt />}
    </svg>
  );
}
