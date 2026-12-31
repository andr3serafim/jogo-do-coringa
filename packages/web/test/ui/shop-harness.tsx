// A loja montada com a conta de mentira, e as peças que os testes da tela e da janela de compra dividem.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Progress } from '../../src/model/progress.ts';
import type { Wallet } from '../../src/model/wallet.ts';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import Shop from '../../src/ui/screens/Shop.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { SHOP, walletOf } from '../wallet-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { cueLog } from './sound-harness.tsx';

export const on = (extra: Partial<Progress> = {}): Progress => progressOfLevel9({ coins: 1_287, level: 11, shop: true, ...extra });
/** A carteira de quem chega à loja aberta: 1.287 guizos e nada comprado. */
export const shopWallet = (extra: Partial<Wallet> = {}): Wallet => walletOf({ coins: 1_287, items: {}, shop: SHOP, ...extra });

export async function openShop(options: AccountOptions = {}) {
  const fake = fakeAccount({ data: { apelido: 'Bia' }, progress: on(), wallet: shopWallet(), ...options });
  const { played, Sound } = cueLog();
  const { wrapper: Account } = fake;
  const view = render(
    <Account>
      <Sound>
        <MenuThemeProvider store={fake.store}>
          <Shop store={fake.store} />
        </MenuThemeProvider>
      </Sound>
    </Account>,
  );
  await act(flush);
  return { ...fake, ...view, played, user: userEvent.setup() };
}

export const shelf = (name: 'Molduras' | 'Títulos') => screen.getByRole('region', { name });
export const rows = (name: 'Molduras' | 'Títulos') => within(shelf(name)).getAllByRole('listitem');
/** O pé de um item, onde moram o preço, o "Usar" e o "Em uso". */
export const foot = (id: string) => document.querySelector<HTMLElement>(`[data-pe="${id}"]`)!;
export const button = (name: string | RegExp) => screen.getByRole('button', { name });
export const balance = () => document.querySelector('.gz-saldo');
