// O aviso de que a troca da moldura ou do título não se guardou, na coleção e na loja.
import { useEffect, useRef } from 'react';
import { NOT_KEPT_TEXT } from '../../model/collection-copy.ts';

/** Quem troca lá embaixo, na lista dos títulos, não veria o aviso no alto da tela. (O jsdom não tem `scrollIntoView`.) */
export function NotKept() {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => void line.current?.scrollIntoView?.({ block: 'center' }), []);
  return (
    <p ref={line} role="alert" className="lj-aviso">
      {NOT_KEPT_TEXT}
    </p>
  );
}
