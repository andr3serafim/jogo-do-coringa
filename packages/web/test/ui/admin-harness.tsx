// O painel montado com a conta de mentira: o que os testes dele têm em comum.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onTestFinished, vi } from 'vitest';
import AdminPanel from '../../src/ui/screens/AdminPanel.tsx';
import { NotFound } from '../../src/ui/screens/NotFound.tsx';
import { fakeAccount, flush, type AccountOptions, type FakeAuth } from './account-harness.tsx';

export async function openPanel(options: AccountOptions = {}, prepare: (auth: FakeAuth) => void = () => undefined) {
  const fake = fakeAccount(options);
  prepare(fake.auth);
  const view = render(<AdminPanel />, { wrapper: fake.wrapper });
  await act(flush);
  return { ...fake, ...view, user: userEvent.setup() };
}

/** Uma resposta do banco nas mãos do teste. */
export function pending() {
  let settle!: { resolve: (value: unknown) => void; reject: (error: unknown) => void };
  const promise = new Promise<unknown>((resolve, reject) => (settle = { resolve, reject }));
  return {
    promise,
    resolve: (value: unknown) => act(async () => void (settle.resolve(value), await flush())),
    reject: (error: unknown) => act(async () => void (settle.reject(error), await flush())),
  };
}

/**
 * Com que janela aberta o recado da ficha recebeu o foco, a cada vez. No navegador, a página atrás de uma janela é inerte, e o foco dado ali se
 * perde; o jsdom não sabe disso.
 */
export function watchLineFocus(): (Element | null)[] {
  const seen: (Element | null)[] = [];
  const focus = HTMLElement.prototype.focus;
  const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
    if (this.closest('.pn-recado') !== null) seen.push(document.querySelector('dialog[open]'));
    focus.call(this, options);
  });
  onTestFinished(() => spy.mockRestore());
  return seen;
}

/** O erro do banco; com o código vazio, o do cliente sem rede. */
export const refusal = (code: string): Error => Object.assign(new Error('não'), { code });

/** A tela de um endereço que não existe, para comparar letra por letra. */
export function nowhere(): string {
  const { container, unmount } = render(<NotFound />);
  const html = container.innerHTML;
  unmount();
  return html;
}

export const row = (name: RegExp | string) => screen.getByRole('button', { name });
export const block = (total: number) => screen.getByRole('region', { name: `Jogadores (${total})` });
export const turnTo = (name: 'Anterior' | 'Próxima') => screen.getByRole('button', { name });
export const button = (name: string) => screen.getByRole('button', { name });
export const sheet = () => document.querySelector<HTMLElement>('.pn-ficha');
