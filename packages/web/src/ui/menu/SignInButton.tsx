// "Entrar com Google", abaixo do menu do Início (desenho das contas, 2026-12-23; botão A do protótipo): o carimbo de papel com a marca do
// Google nas cores dela, sobre branco. O clique leva a página ao Google; a volta é em `/entrar`.
import { useEffect, useRef, useState } from 'react';
import { SIGN_IN_BUSY, SIGN_IN_FAILED, SIGN_IN_LABEL } from '../../model/copy.ts';
import { useAccount } from '../account-context.ts';
import { StampButton } from './parts.tsx';

const GOOGLE_MARK = (
  <span className="conta-google">
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  </span>
);

export interface SignInButtonProps {
  /** A pessoa acabou de sair da conta, e o avatar onde estava o foco sumiu. */
  focusOnMount?: boolean;
  /** Antes de sair para o Google: guardar para onde voltar. */
  onEnter?: () => void;
}

export function SignInButton({ focusOnMount = false, onEnter }: SignInButtonProps) {
  const { controller } = useAccount();
  const [step, setStep] = useState<'idle' | 'busy' | 'failed'>('idle');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusOnMount) box.current?.querySelector('button')?.focus();
  }, [focusOnMount]);

  // O Voltar do navegador, já no Google, pode trazer a página congelada como estava: com o botão travado.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setStep('idle');
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  async function enter() {
    setStep('busy');
    onEnter?.();
    try {
      await controller?.signIn();
      // Segue travado: a página já está saindo para o Google.
    } catch {
      setStep('failed');
    }
  }

  return (
    <div ref={box} className="conta-entrada">
      {step === 'failed' ? (
        <p role="alert" className="conta-erro">
          {SIGN_IN_FAILED}
        </p>
      ) : null}
      <StampButton className="conta-entrar" disabled={step === 'busy'} onClick={() => void enter()}>
        {GOOGLE_MARK}
        {step === 'busy' ? SIGN_IN_BUSY : SIGN_IN_LABEL}
      </StampButton>
    </div>
  );
}
