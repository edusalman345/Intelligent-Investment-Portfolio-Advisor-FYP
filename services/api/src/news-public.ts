const endpoints = {
  'world-bank-pk': 'https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=PK&rows=20&fl=id,project_name,boardapprovaldate,countrycode&sort=boardapprovaldate&order=desc',
  'gov-uk-pk': 'https://www.gov.uk/api/search.json?filter_world_locations=pakistan&filter_content_store_document_type=press_release&filter_content_store_document_type=world_news_story&filter_content_store_document_type=news_story&order=-public_timestamp&count=100&fields=link,title,public_timestamp,content_store_document_type',
};

export async function readPublicNews(source: keyof typeof endpoints, signal: AbortSignal,
  parse: (input: unknown, now: Date) => unknown) {
  const response = await fetch(endpoints[source], { signal, redirect: 'error', credentials: 'omit' });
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
  return { status: 200, items: parse(JSON.parse(text), new Date()) };
}
