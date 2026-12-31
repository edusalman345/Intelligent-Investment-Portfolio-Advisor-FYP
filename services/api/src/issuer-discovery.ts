import type { IssuerDiscovery } from '@ifms/contracts';

// Discovery only. Never dereference candidate URLs or infer publication from lastmod.
const site='https://www.systemsltd.com';
export function candidates(xml:string) {
  if (!/<urlset\s/.test(xml) || !xml.trimEnd().endsWith('</urlset>') ||
      /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unexpected index');
  const links=new Set<string>();
  for(const match of xml.matchAll(/<loc>https:\/\/www\.systemsltd\.com\/newsroom\/([a-z0-9-]{1,250})<\/loc>/g)){
    const slug=match[1]!;
    if (/(^|-)systems-limited(-|$)/.test(slug) &&
        /(^|-)(acquisition|partnership|earnings|dividend|profit|revenue|financial-results|merger|contract)(-|$)/.test(slug)) {
      links.add(site+'/newsroom/'+slug);
    }
  }
  if(!links.size || links.size>200) throw Error('Unverified index');
  return links;
}

export function discoveryClient(request:typeof fetch=fetch){
  let state:IssuerDiscovery={checkedAt:null,unavailable:false,links:[]};
  let next=0;
  async function refresh(now=Date.now()) {
    if(now<next) return;
    next=now+3600000;
    try{
      const response=await request(site+'/sitemap.xml',{
        credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000),
      });
      if(response.status!==200 || !response.body){
        const retry=response.headers.get('retry-after')??'';
        const until=/^\d+$/.test(retry)?now+Number(retry)*1000:Date.parse(retry);
        if(Number.isFinite(until)) next=Math.max(next,until);
        await response.body?.cancel();
        throw Error('Index unavailable');
      }
      const stream=response.body.getReader();
      const chunks:Uint8Array[]=[];
      let bytes=0;
      while(true){
        const {done,value}=await stream.read();
        if(done) break;
        bytes+=value.length;
        if(bytes>512000){await stream.cancel(); throw Error('Oversize');}
        chunks.push(value);
      }
      const urls=candidates(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
      const previous=new Map(state.links.map(item=>[item.url,item]));
      const checkedAt=new Date(now).toISOString();
      const links=Array.from(urls,url=>previous.get(url)??{url,firstSeen:checkedAt});
      state={checkedAt,unavailable:false,links:links.sort((a,b)=>b.firstSeen.localeCompare(a.firstSeen))};
    }catch{state={...state,unavailable:true};}
  }
  return {refresh,read:()=>state};
}
export const issuerIndex=discoveryClient();
