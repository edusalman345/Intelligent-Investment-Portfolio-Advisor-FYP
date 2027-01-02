import { test,expect } from '@playwright/test';
import { loginModuleUser } from './module-user';

test('GNews requires authentication and operator writes require CSRF',async({page})=>{
  const path='/api/v1/news/gnews';
  expect((await page.request.get(path)).status()).toBe(401);
  await loginModuleUser(page,'INVESTOR');
  expect((await page.request.post(path,{data:{}})).status()).toBe(403);
  await loginModuleUser(page,'ADMIN');
  expect((await page.request.post(path,{data:{}})).status()).toBe(403);
  expect((await page.request.get(path)).status()).toBe(200);
});

test('delayed GNews panel filters verified symbols and separates incomplete coverage',async({page})=>{
  await loginModuleUser(page,'ADMIN');
  await page.route('**/api/v1/news',async route=>{
    const response=await route.fetch();
    const json=await response.json();
    json.data.synthetic=false;
    await route.fulfill({response,json});
  });
  let posts=0;
  await page.route('**/api/v1/news/gnews',async route=>{
    if(route.request().method()==='POST')posts++;
    await route.fulfill({json:{data:{
      status:posts?'Incomplete search: HTTP 429':'Partial search',observedDays:1,
      usage:{company:5,general:1,history:0,manual:posts},
      rows:[{title:'Test headline only',publisher:'Test publisher',publishedAt:'2026-01-01T00:00:00Z',
        url:'https://example.org/',category:'Unknown',assetIds:['PSO'],sentiment:null,events:[]}],
    }}});
  });
  await page.goto('/news');
  await expect(page.getByText(/Insufficient evidence for 15 complete days/)).toBeVisible();
  await page.getByText('View 1 delayed headlines').click();
  const link=page.getByRole('link',{name:'Test headline only'});
  await expect(link).toBeVisible();
  await page.getByLabel(/Filter GNews/).selectOption('SYS');
  await expect(link).toHaveCount(0);
  await page.getByLabel(/Filter GNews/).selectOption('PSO');
  await page.getByRole('button',{name:'Collect GNews'}).click();
  await expect(page.getByText(/Incomplete search: HTTP 429/)).toBeVisible();
  await expect(link).toBeVisible();
  expect(posts).toBe(1);
});
