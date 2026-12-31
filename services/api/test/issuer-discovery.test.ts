import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidates,discoveryClient} from '../src/issuer-discovery.js';

const link='https://www.systemsltd.com/newsroom/systems-limited-partnership';
const index=(...links:string[])=>'<urlset xmlns="test">'+links.map(url=>'<url><loc>'+url+
  '</loc><lastmod>2001-01-01</lastmod></url>').join('')+'</urlset>';
test('issuer index isolates hosts and subjects and fails closed on malformed input',()=>{
  assert.deepEqual([...candidates(index(link,link,link+'?redirect=x',link.replace('www.','other.'),
    link.replace('systems-limited','systems-arabia'),link.replace('partnership','award')))], [link]);
  assert.throws(()=>candidates(index(link).slice(0,-1)));
  assert.throws(()=>candidates('<!DOCTYPE a>'+index(link)));
});
test('incremental link checks preserve discovery time and last good state on rate limit',async()=>{
  let n=0;
  const client=discoveryClient(async()=>++n===1?new Response(index(link)):
    n===2?new Response(index(link,link+'-new')):new Response(null,{status:429,headers:{'Retry-After':'7200'}}));
  const hour=3600000;
  await client.refresh(hour);
  await client.refresh(hour+1);
  assert.equal(n,1);
  await client.refresh(2*hour);
  const good=client.read();
  assert.equal(good.links.length,2);
  assert.equal(good.links[1]?.firstSeen,new Date(hour).toISOString());
  await client.refresh(3*hour);
  await client.refresh(4*hour);
  assert.equal(n,3);
  assert.deepEqual(client.read(),{...good,unavailable:true});
});
