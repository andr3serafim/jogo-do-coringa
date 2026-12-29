// O título da aba enquanto o componente está na tela; ao sair, volta o de antes. Com `null`, a aba fica como está.
import { useEffect } from 'react';

export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    if (title === null) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
