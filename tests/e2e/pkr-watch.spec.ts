import { test, expect } from '@playwright/test';
import { loginModuleUser } from './module-user';

test('PSX watchlist saves equities and indices across navigation without quote entitlement',async ({page})=>{
  await loginModuleUser(page,'INVESTOR');
  await page.goto('/watchlists');
  await page.getByLabel('PSX list name').fill('Pakistan pilot');
  await page.getByRole('button',{name:'Create PSX list'}).click();
  for (const code of ['OGDC','PSO','HBL','LUCK','SYS','KSE100','KSEALL']) {
    await page.getByLabel('PSX instrument').selectOption(code);
    await page.getByRole('button',{name:'Add to PSX list'}).click();
    await expect(page.getByRole('button',{name:'Remove '+code+' from PSX list'})).toBeVisible();
  }
  // Remount through the app, without repeating the full session bootstrap.
  await page.getByRole('link',{name:'Portfolios',exact:true}).click();
  await expect(page.getByRole('heading',{name:'A home for your investments.'})).toBeVisible();
  await page.getByRole('link',{name:'Watchlists',exact:true}).click();
  await page.getByRole('button',{name:'Remove OGDC from PSX list'}).click();
  await expect(page.getByRole('button',{name:'Remove OGDC from PSX list'})).toHaveCount(0);
  // Remount through the app, without repeating the full session bootstrap.
  await page.getByRole('link',{name:'Portfolios',exact:true}).click();
  await expect(page.getByRole('heading',{name:'A home for your investments.'})).toBeVisible();
  await page.getByRole('link',{name:'Watchlists',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove KSEALL from PSX list'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Remove OGDC from PSX list'})).toHaveCount(0);
});
