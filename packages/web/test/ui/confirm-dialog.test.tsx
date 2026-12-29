// O que a confirmação ganhou para o painel: o tom de ouro, e um campo que não entra no que o leitor de tela lê ao abrir.
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ConfirmDialog, type ConfirmDialogProps } from '../../src/ui/table/ConfirmDialog.tsx';

const show = (extra: Partial<ConfirmDialogProps> = {}) =>
  render(<ConfirmDialog open title="Bloquear?" text="Ela deixa de jogar." confirmLabel="Bloquear" onCancel={() => undefined} onConfirm={() => undefined} {...extra} />);
const confirm = () => screen.getByRole('button', { name: 'Bloquear' });

it('sem nada novo: o vermelho, e o foco no Cancelar', () => {
  show();
  expect(confirm()).toHaveClass('bg-vermelho');
  expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  expect(screen.getByRole('dialog', { name: 'Bloquear?' })).toHaveAccessibleDescription('Ela deixa de jogar.');
});

it('com o campo, ele recebe o foco e fica fora da descrição', () => {
  show({ field: <input aria-label="Motivo" defaultValue="segredo" /> });
  expect(screen.getByRole('textbox', { name: 'Motivo' })).toHaveFocus();
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Ela deixa de jogar.');
});

it('em ouro, quando nada se perde', () => {
  show({ tone: 'gold' });
  expect(confirm()).toHaveClass('bg-ouro');
  expect(confirm()).not.toHaveClass('bg-vermelho');
});
