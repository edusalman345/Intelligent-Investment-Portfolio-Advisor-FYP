import {expect,test} from '@playwright/test';
import { loginModuleUser } from './module-user';
import { observedActivity } from '../../services/api/src/news-activity.js';

test('observed news charts keep publisher gaps and issuer insufficiency visible',async({page})=>{
  await loginModuleUser(page,'INVESTOR');
  const counts=[1,1,1,1,1,1,1,5];
  const sample=observedActivity({
    assets:[{id:'A',symbol:'AAA',name:'Example issuer'}],categories:[],sources:[],groups:[],synthetic:false,
  },counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>({
    url:'https://example.org/'+i+'/'+j,title:'Item '+i+'-'+j,
    publishedAt:new Date(Date.UTC(2026,0,1+2*i)).toISOString(),assetIds:i===0?['A']:[],
  }))),Date.UTC(2026,0,18));
  await page.route('**/intelligence/signals',route=>route.fulfill({json:{data:{
    synthetic:false,signals:[],articles:[],assets:[],evaluatedAt:null,
  }}}));
  await page.route('**/intelligence/news-activity',route=>route.fulfill({json:{data:{
    stories:0,dated:0,observedDays:0,completeDays:0,requiredDays:15,latest:null,evidence:null,sample,
  }}}));
  await page.goto('/intelligence/trends');
  await expect(page.getByText('Increasing',{exact:true})).toBeVisible();
  await expect(page.getByText(/Unusual observed count on 2026-01-15/)).toBeVisible();
  const meters=page.locator('figure[aria-label="Observed story counts"] meter');
  await expect(meters).toHaveCount(8);
  await expect(meters.last()).toHaveAttribute('value','5');
  await page.getByLabel('News activity scope').selectOption('AAA');
  await expect(page.getByText(/Insufficient history for AAA/)).toBeVisible();
  await expect(meters).toHaveCount(1);
  await expect(page.getByText('Increasing',{exact:true})).toHaveCount(0);
});
