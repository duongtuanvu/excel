import type { Page } from '@playwright/test';
import { expect } from './account-fixture';

export async function reviewLedgerImport(page: Page, impact?: string) {
  const wizard = page.getByRole('region', {name:'Nhập sổ và ghép cột'});
  await wizard.getByRole('button', {name:'Kiểm tra dữ liệu',exact:true}).click();
  await expect(wizard.getByRole('button', {name:'Xác nhận nhập sổ',exact:true})).toBeEnabled();
  if (impact) await expect(wizard).toContainText(impact);
  await wizard.getByRole('button', {name:'Xác nhận nhập sổ',exact:true}).click();
  await expect(wizard).toHaveCount(0);
}
