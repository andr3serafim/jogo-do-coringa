// A foto da conta; sem ela, ou se ela não abrir, a inicial do apelido.
import { useState } from 'react';
import { initialOf, type Account } from '../../model/account.ts';

export function AccountPhoto({ account }: { account: Account }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (account.photo === null || account.photo === broken) return <span aria-hidden="true">{initialOf(account.nickname)}</span>;
  // Sem o endereço do jogo no pedido: o Google recusa algumas fotos pedidas com ele.
  return <img src={account.photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(account.photo)} />;
}
