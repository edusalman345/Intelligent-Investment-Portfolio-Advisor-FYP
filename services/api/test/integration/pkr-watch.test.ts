import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createTestPool, resetDatabase, testConfig } from './helpers.js';

test('PKR lists persist across app instances and enforce identity, CSRF and the pilot universe', async t=>{
  const pool = createTestPool();
  t.after(()=>pool.end());
  await resetDatabase(pool);
  const config = testConfig();
  const start = ()=>createApp({pool,config,sendReset:async()=>undefined});
  let app = start();
  const path = '/api/v1/pkr/watchlists';
  const login = async (email:string)=>{
    const reply = await request(app).post('/api/v1/auth/register').set('Origin',config.frontendOrigin)
      .send({email,password:'a sufficiently long test password',displayName:'Test investor'}).expect(201);
    const cookie = (reply.headers['set-cookie'] as string[]).find(v=>v.startsWith('ifms_session='))!.split(';')[0]!;
    return (method:'get'|'post'|'delete',suffix='')=>request(app)[method](path+suffix)
      .set('Cookie',cookie).set('Origin',config.frontendOrigin).set('X-CSRF-Token',reply.body.data.csrfToken);
  };
  await request(app).get(path).expect(401);
  const alice = await login('alice-list@example.invalid');
  const bob = await login('bob-list@example.invalid');
  const body = {name:'Pakistan'};
  await alice('post').unset('X-CSRF-Token').send(body).expect(403);
  const list = (await alice('post').send(body).expect(201)).body.data;
  await alice('post').send({name:'PAKISTAN'}).expect(409);
  const detail = '/'+list.id;
  const items = detail+'/items';
  const equity = {symbol:'OGDC'};
  await bob('get',detail).expect(404);
  await bob('post',items).send(equity).expect(404);
  await bob('get').expect(200,{data:[]});
  await alice('post',items).unset('X-CSRF-Token').send(equity).expect(403);
  await alice('post',items).send({symbol:'AAPL'}).expect(400);
  await alice('post',items).send(equity).expect(200);
  await alice('post',items).send(equity).expect(200);
  await alice('post',items).send({symbol:'KSEALL'}).expect(200);
  app = start();
  const saved = (await alice('get',detail).expect(200)).body.data;
  assert.deepEqual(saved.symbols.sort(),['KSEALL','OGDC']);
  await bob('delete',items+'/OGDC').expect(404);
  await alice('delete',items+'/OGDC').unset('X-CSRF-Token').expect(403);
  await alice('delete',items+'/OGDC').expect(200);
  await alice('delete',items+'/OGDC').expect(404);
  assert.deepEqual((await alice('get')).body.data[0].symbols,['KSEALL']);
});
