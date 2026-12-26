// "Seu apelido", o mesmo campo em Jogar online e na entrada por link, com o que o banco disse da reserva logo abaixo.
import { useEffect } from 'react';
import { TextField } from './parts.tsx';
import { useProgress } from './progress-context.ts';
import { CHANGE_HINT, CLAIMED_TEXT } from './text.ts';
import type { NicknameState } from './useNickname.ts';

export interface NicknameFieldProps {
  nickname: NicknameState;
  /** Um pedido está no ar. */
  busy: boolean;
  hint?: string;
  enterKeyHint?: 'go';
}

/** O aviso nasce perto do campo, longe do botão que a pessoa tocou: vem para a vista. (O jsdom não tem `scrollIntoView`.) */
const reveal = (el: HTMLElement | null): void => el?.scrollIntoView?.({ block: 'center' });

export function NicknameField({ nickname, busy, hint, enterKeyHint }: NicknameFieldProps) {
  const { value, change, error, missed, mine, changing, field } = nickname;
  // Quem abre a tela direto, sem passar pelo Início, ainda não sabe qual apelido o banco tem. Ninguém espera pela resposta.
  const { store } = useProgress();
  useEffect(() => {
    if (store !== null && store.getSnapshot().progress === null) void store.refresh();
  }, [store]);
  return (
    <>
      <TextField
        ref={field}
        label="Seu apelido"
        hint={changing ? [hint, CHANGE_HINT].filter(Boolean).join(' ') : hint}
        value={value}
        onChange={(event) => change(event.target.value)}
        error={error}
        autoComplete="nickname"
        autoCapitalize="words"
        enterKeyHint={enterKeyHint}
      />
      {missed !== null ? (
        <p ref={reveal} role="alert" className="mt-1.5 border-[3px] border-tinta bg-papel px-3 py-2 text-[15px] font-semibold text-tinta">
          {missed}
        </p>
      ) : mine && !busy && error === null ? (
        <p className="mt-1.5 text-[15px] font-semibold">{CLAIMED_TEXT}</p>
      ) : null}
    </>
  );
}
