import { z } from 'zod';

const endpoint = 'https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=PK&rows=20&fl=id,project_name,boardapprovaldate,countrycode&sort=boardapprovaldate&order=desc';
const detail = 'https://projects.worldbank.org/en/projects-operations/project-detail/';
const project = z.object({
  id: z.string().regex(/^P[0-9]{6}$/),
  countrycode: z.tuple([z.literal('PK')]),
  boardapprovaldate: z.iso.datetime().regex(/T00:00:00Z$/),
  project_name: z.string().trim().min(1).max(300),
  url: z.string(),
});
const responseSchema = z.object({ projects: z.record(z.string(), project) });

export function projectReports(payload: unknown, now: Date) {
  const projects = Object.entries(responseSchema.parse(payload).projects);
  if (projects.length < 1 || projects.length > 20) throw new Error('Unexpected project count');
  return projects.map(([key, item]) => {
    if (key !== item.id || item.url !== detail + item.id || Date.parse(item.boardapprovaldate) > now.getTime()) {
      throw new Error('Invalid project identity or date');
    }
    const id = 'wb-' + item.id.toLowerCase();
    // Approval is a calendar date, not evidence of when this became public.
    const date = item.boardapprovaldate.slice(0, 10);
    return {
      id, externalId: id, title: item.project_name, assetIds: [], url: item.url,
      summary: 'On ' + date + ', the World Bank approved project financing in Pakistan. IIPA summary from World Bank Projects & Operations (CC BY 4.0).',
      publishedAt: null, discoveredAt: now.toISOString(),
    };
  });
}

export async function readWorldBank(signal: AbortSignal) {
  const response = await fetch(endpoint, { signal, redirect: 'error', credentials: 'omit' });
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
  return { status: 200, items: projectReports(JSON.parse(text), new Date()) };
}
