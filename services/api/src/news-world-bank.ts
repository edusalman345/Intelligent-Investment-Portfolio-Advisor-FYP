import { readPublicNews } from './news-public.js';
import { z } from 'zod';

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

export function readWorldBank(signal: AbortSignal, known?:ReadonlySet<string>) {
  return readPublicNews('world-bank-pk', signal, projectReports, known);
}
