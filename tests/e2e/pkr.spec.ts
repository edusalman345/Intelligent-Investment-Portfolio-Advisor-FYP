import { expect, test } from '@playwright/test';
import { loginModuleUser } from './module-user';

test('investor can record and reverse a manual PKR purchase in a separate ledger', async ({page}) => {
  await loginModuleUser(page,'INVESTOR');
  await page.goto('/portfolios');
  await page.getByText('PSX portfolios (PKR)',{exact:true}).click();
  await page.getByRole('button',{name:'New portfolio',exact:true}).click();
  await page.getByLabel('Portfolio name').fill('PKR ledger test');
  await page.getByRole('dialog').getByRole('button',{name:'Create portfolio'}).click();
  await expect(page.getByText(/Manual PKR ledger/)).toBeVisible();
  await page.getByRole('button',{name:'Add transaction',exact:true}).first().click();
  await page.getByLabel('Transaction type').selectOption('BUY');
  await page.getByRole('combobox',{name:/^Asset/}).selectOption({index:1});
  await page.getByLabel(/^Quantity/).fill('2');
  await page.getByLabel('Price per unit (PKR)').fill('100');
  await page.getByRole('button',{name:'Record transaction',exact:true}).click();
  await page.getByRole('button',{name:'Reverse buy transaction'}).click();
  await page.getByRole('button',{name:'Reverse transaction',exact:true}).click();
  await expect(page.getByRole('button',{name:'Reverse buy transaction'})).toHaveCount(0);
  await page.getByRole('link',{name:'Portfolios',exact:true}).click();
  await expect(page.getByRole('heading',{name:'A home for your investments.'})).toBeVisible();
  await expect(page.getByText('PKR ledger test')).toHaveCount(0);
});
