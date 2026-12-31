const endpoints = {
  'bis-sbp':'https://www.bis.org/doclist/cbspeeches.rss',
  'world-bank-pk': 'https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=PK&rows=20&fl=id,project_name,boardapprovaldate,countrycode&sort=boardapprovaldate&order=desc',
  'gov-uk-pk': 'https://www.gov.uk/api/search.json?filter_world_locations=pakistan&filter_content_store_document_type=press_release&filter_content_store_document_type=world_news_story&filter_content_store_document_type=news_story&order=-public_timestamp&count=100&fields=link,title,public_timestamp,content_store_document_type',
};

const blocked = new Map<string,number>();
async function request(source:keyof typeof endpoints,url:string,signal:AbortSignal) {
  const response = await fetch(url, { signal, redirect: 'error', credentials: 'omit' });
  if (response.status===429 || response.status===503) {
    const retry=response.headers.get('retry-after') ?? '';
    const until=/^[0-9]+$/.test(retry) ? Date.now()+Number(retry)*1000 : Date.parse(retry);
    blocked.set(source,Math.max(Date.now()+60000,Number.isFinite(until)?until:0));
  }
  return response;
}

export async function readPublicNews(source: keyof typeof endpoints, signal: AbortSignal,
  parse: (input: unknown, now: Date) => unknown[], known:ReadonlySet<string>=new Set()) {
  if ((blocked.get(source)??0)>Date.now()) return {status:429,items:null};
  const items:unknown[]=[];
  const width=source==='world-bank-pk' ? 20 : 100;
  // Bound history scans. Following a full page stops at the saved frontier.
  for(let page=0; page<3; page++) {
    const offset=page*width;
    const suffix=page ? (source==='world-bank-pk' ? '&os=' : '&start=')+offset : '';
    const response=await request(source,endpoints[source]+suffix,signal);

    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      return { status: response.status, items: null };
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 512 * 1024) throw new Error('Source response too large');
        chunks.push(chunk.value);
      }
    } finally { await reader.cancel(); }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    const data=source==='bis-sbp' ? text : JSON.parse(text);
    const rows=parse(data,new Date());
    items.push(...rows);
    if (source==='bis-sbp' || rows.some(row=>known.has((row as {externalId:string}).externalId))
      || !(Number(data.total)>offset+width) || Number(data.start ?? data.os ?? offset)!==offset) break;
  }
  return {status:200,items};
}
