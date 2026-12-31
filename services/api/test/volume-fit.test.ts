import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitVolume} from '../src/volume-fit.js';

const input=Array.from({length:120},(_,i)=>{
  const day=new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10);
  return [{symbol:'KSE100',day,volume:null},{symbol:'PSO',day,volume:String(10+i%7)}];
}).flat();
test('chronological volume fit is frozen before holdout and excludes missing volumes',()=>{
  const model=fitVolume(input,'PSO');
  const change=input.map((r,i)=>i===239 ? {...r,volume:'1000000'} : i===205 ? {...r,volume:null} : r);
  const next=fitVolume(change,'PSO');
  assert.deepEqual(next.parameters,model.parameters);
  assert.deepEqual(next.fit.splits.map(p=>p.size),[72,24,23]);
  assert.equal(next.fit.latest.flag,true);
  assert.equal(model.fit.latest.flag,false);
  assert.throws(()=>fitVolume([...input,input[1]!],'PSO'));
  assert.throws(()=>fitVolume(input.slice(0,80),'PSO'));
  assert.throws(()=>fitVolume(input,'OTHER'));
});
