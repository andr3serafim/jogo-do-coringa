// `/entrar`: a volta do Google (desenho das contas, 2026-12-23). Troca o código pela sessão e vai ao Início com `replace`, para o Voltar não
// passar por aqui; quem veio do link de um amigo volta a ele. Não é o Início que recebe a volta porque abrir a página nele toca a abertura do jogo (~5 s).
import { useEffect, useState } from 'react';
import { takeFriendLink } from '../../app/friend-link.ts';
import { navigate } from '../../app/router.ts';
import { parseSignInReturn } from '../../model/account.ts';
import { SIGN_IN_FAILED } from '../../model/copy.ts';
import { useAccount } from '../account-context.ts';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { BackHome, MenuTitle } from '../menu/parts.tsx';
import '../menu/account.css';

export default function SignIn() {
  const { controller } = useAccount();
  // Lida uma vez, fora do efeito: ele limpa o endereço, e no modo estrito roda duas vezes.
  const [back] = useState(() => parseSignInReturn(window.location.search, window.location.hash));
  const [failed, setFailed] = useState(back.kind === 'failed');

  useEffect(() => {
    let live = true;
    const leave = () => {
      if (live) navigate(takeFriendLink() ?? '/', { replace: true });
    };
    if (back.kind === 'code') {
      // O código serve uma vez e não fica no endereço nem no histórico.
      window.history.replaceState(null, '', '/entrar');
      (controller?.finish(back.code) ?? Promise.reject(new Error('sem controlador da conta'))).then(leave, () => {
        if (controller?.getSnapshot()) leave();
        else if (live) setFailed(true);
      });
    } else if (back.kind === 'failed') {
      window.history.replaceState(null, '', '/entrar');
    } else {
      // Não na hora: no modo estrito o efeito roda duas vezes, e a primeira gastaria o link do amigo.
      void Promise.resolve().then(leave);
    }
    return () => {
      live = false;
    };
  }, [back, controller]);

  return (
    <MenuScreen>
      <BackHome />
      <MenuTitle focusOnMount>Entrar</MenuTitle>
      {failed ? (
        <p role="alert" className="conta-erro">
          {SIGN_IN_FAILED}
        </p>
      ) : (
        <p role="status">Entrando…</p>
      )}
    </MenuScreen>
  );
}
