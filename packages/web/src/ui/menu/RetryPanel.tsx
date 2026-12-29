// Um pedido que não deu certo, com o botão de tentar de novo.
import { useState } from 'react';
import { TRY_AGAIN_LABEL } from '../../model/progress-copy.ts';
import { MenuPanel, StampButton } from './parts.tsx';

export function RetryPanel({ title, text, ask, order }: { title: string; text: string; ask: () => Promise<void>; order: number }) {
  const [asking, setAsking] = useState(false);
  async function retry() {
    setAsking(true);
    await ask();
    setAsking(false);
  }
  return (
    <MenuPanel title={title} order={order}>
      <p>{text}</p>
      <StampButton tone="gold" disabled={asking} onClick={() => void retry()}>
        {TRY_AGAIN_LABEL}
      </StampButton>
    </MenuPanel>
  );
}
