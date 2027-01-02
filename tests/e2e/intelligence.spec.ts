import { checkObservedActivity } from './news-activity';
import { expect, test } from '@playwright/test';
import { loginModuleUser } from './module-user';

test('anonymous sessions cannot access intelligence', async ({page}) => {
  await page.goto('/intelligence/sentiment');
  await expect(page).toHaveURL(/\/login$/);
});

test('admin trains twice, compares measured results and activates a reviewed batch', async ({page}) => {
  test.setTimeout(90000);
  await loginModuleUser(page,'ADMIN');
  await page.goto('/intelligence/runs');
  await expect(page.getByText('Synthetic data',{exact:true})).toBeVisible();
  for (let i=0; i<2; i++) {
    const response = page.waitForResponse(r => r.url().endsWith('/intelligence/train'));
    await page.getByRole('button',{name:'Train synthetic models'}).click();
    expect((await response).status()).toBe(201);
    await expect(page.getByText('Training finished. Review the batch in Model evaluation.')).toBeVisible();
  }
  await page.getByRole('link',{name:'Model evaluation',exact:true}).click();
  await expect(page.getByText('Financial sentiment benchmark')).toBeVisible();
  await expect(page.getByText(/Test accuracy 84\.11%/)).toBeVisible();
  const compare = page.getByRole('combobox',{name:'Compare with',exact:true});
  await expect(compare).toBeEnabled();
  await compare.selectOption({index:1});
  const metrics=page.getByRole('table',{name:'Model evaluation metrics'});
  await expect(metrics.getByRole('cell',{name:'Macro-F1'})).toBeVisible();
  await expect(metrics.getByRole('columnheader',{name:/Comparison/})).toBeVisible();
  await page.getByRole('button',{name:'Review and activate synthetic run'}).click();
  await expect(page.getByText('Active synthetic batch')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Active synthetic batch')).toBeVisible();

  await loginModuleUser(page,'INVESTOR');
  await page.goto('/intelligence');
  await expect(page.getByRole('table',{name:'Recent intelligence signals'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Model training',exact:true})).toHaveCount(0);
  const sections=page.getByRole('navigation',{name:'Intelligence sections'});
  await sections.getByRole('link',{name:'Anomalies'}).click();
  await page.getByRole('button',{name:'Inspect PSO trading volume check'}).click();
  await expect(page.getByText('Baseline window (PKT)')).toBeVisible();
  await page.getByRole('button',{name:'Inspect PSO news activity check'}).click();
  await expect(page.getByText('Observed value')).toBeVisible();
  await sections.getByRole('link',{name:'Activity trends'}).click();
  await page.getByRole('button',{name:'Inspect PSO trading volume trend'}).click();
  await expect(page.getByRole('img',{name:/over the analysis window/})).toBeVisible();
  await page.getByText('View activity data table').click();
  await expect(page.getByRole('table',{name:'Historical activity observations'})).toBeVisible();
  await sections.getByRole('link',{name:'Sentiment',exact:true}).click();
  await expect(page.getByRole('heading',{level:1,name:'Sentiment analysis'})).toBeVisible();
  await page.getByRole('combobox',{name:'Asset',exact:true}).selectOption('PSO');
  await page.getByLabel('From date',{exact:true}).fill('2099-12-31');
  await expect(page.getByText('No signals match these filters.')).toBeVisible();
  await page.getByRole('button',{name:'Clear filters'}).click();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:/Inspect .*dividend/i}).first().click();
  const evidence=page.getByRole('link',{name:/dividend/i}).first();
  await expect(evidence).toHaveAttribute('href',/\/news\/pso-dividend/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await evidence.click();
  await expect(page.getByRole('heading',{level:1,name:/dividend/i})).toBeVisible();
  for (const path of ['runs','evaluation']) {
    await page.goto('/intelligence/'+path);
    await expect(page.getByRole('heading',{name:'Operator access required'})).toBeVisible();
  }
  await test.step('Observed charts preserve gaps and issuer insufficiency',()=>checkObservedActivity(page));
});
