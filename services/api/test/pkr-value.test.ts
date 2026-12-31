import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Decimal} from 'decimal.js';
import {calculatePkr} from '../src/pkr.js';

const catalog = [{id:'one',symbol:'EXAMPLE'}];
const ledger = {cash:new Decimal('2.10000001'),positions:new Map([
  ['one',{quantity:new Decimal('2.5'),costTotal:new Decimal('8.75')}],
])};
const now = new Date('2025-01-01T12:00:00Z');
const q = {price:'4.01',symbol:'EXAMPLE',currency:'PKR' as const,asOf:'2025-01-01T11:00:00Z',source:'test',stale:false};

test('eligible PKR quotes value fractional units and separate cash from open P/L',()=>{
  const result = calculatePkr(ledger,catalog,new Map([['one',q]]),now);
  assert.equal(result.totalMarketValue,'10.02500000');
  assert.equal(result.totalValue,'12.12500001');
  assert.equal(result.unrealizedPnl,'1.27500000');
  assert.equal(result.positions[0]?.unrealizedPnl,result.unrealizedPnl);
  assert.equal(calculatePkr(ledger,catalog,new Map([['one',{...q,price:'3'}]]),now).unrealizedPnl,'-1.25000000');
});

test('ineligible, missing and stale quotes cannot substitute cost or show a complete P/L',()=>{
  for (const quote of [null,{...q,stale:true},{...q,price:'0'},{...q,symbol:'OTHER'},{...q,asOf:'2026-02-01'}]) {
    const result = calculatePkr(ledger,catalog,quote ? new Map([['one',quote]]) : undefined,now);
    assert.equal(result.totalValue,'2.10000001');
    assert.equal(result.unpricedPositionCount,1);
    assert.equal(result.positions[0]?.marketValue,null);
    assert.equal(result.unrealizedPnl,null);
  }
});
