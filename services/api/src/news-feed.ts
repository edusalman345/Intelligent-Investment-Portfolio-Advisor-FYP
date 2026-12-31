import { bisUrl, referenceUrls, readBis, referenceReports } from './news-pakistan.js';
import { readUkNews } from './news-uk.js';
import { readWorldBank } from './news-world-bank.js';
import { z } from 'zod';

export const assets = [
  { id: 'OGDC', symbol: 'OGDC', name: 'Oil & Gas Development Company Limited' },
  { id: 'PSO', symbol: 'PSO', name: 'Pakistan State Oil Company Limited' },
  { id: 'LUCK', symbol: 'LUCK', name: 'Lucky Cement Limited' },
  { id: 'HBL', symbol: 'HBL', name: 'Habib Bank Limited' },
  { id: 'SYS', symbol: 'SYS', name: 'Systems Limited' },
];

export const sourceId = z.enum(['bis-sbp','pk-references','world-bank-pk', 'gov-uk-pk', 'sample-market-desk', 'sample-economy-wire', 'sample-company-bulletin']);
export type SourceId = z.infer<typeof sourceId>;
const key = z.string().regex(/^[a-z0-9-]{1,100}$/);
const report = z.object({
  id: key, externalId: key, sourceDate:z.iso.date().optional(), title: z.string().trim().min(1).max(300),
  summary: z.string().trim().max(2000), assetIds: z.array(z.enum(['OGDC','PSO','LUCK','HBL','SYS'])).max(5),
  url: z.string().regex(/^https:\/\/news\.invalid\/[a-z0-9-]{1,100}$/),
  publishedAt: z.iso.datetime().nullable(), discoveredAt: z.iso.datetime(),
});
const dated = (item: z.infer<typeof report>) => !item.publishedAt || Date.parse(item.publishedAt) <= Date.parse(item.discoveredAt);
export type Report = z.infer<typeof report>;

function sample(id: string, title: string, summary: string, assetIds: string[], day: number, published = true) {
  return { id, externalId: id, title, summary, assetIds, url: 'https://news.invalid/' + id,
    publishedAt: published ? '2026-12-' + day + 'T04:30:00Z' : null, discoveredAt: '2026-12-' + day + 'T05:00:00Z' };
}

// Unclassified synthetic inputs. No source-provided categories or duplicate labels.
const desk = [
  sample('energy-import-cost-scenarios', 'Energy import-cost scenarios in a sample sector briefing',
    'A fictional briefing considers how different fuel import-cost assumptions could affect energy-sector planning in Pakistan.', ['PSO','OGDC'],11),
  sample('cement-freight-cost-example', 'Fictional cement sector note compares freight costs',
    'A sample sector note models freight assumptions.', ['LUCK'],10),
  sample('technology-metadata-example', 'Sample technology dispatch with an unknown publication date',
    'The source did not supply a publication time.', ['SYS'],10,false),
  sample('pso-dividend', 'PSO announces a dividend and reports rising profit',
    'On 2026-12-13, Pakistan State Oil announced a cash dividend and reported a 12% profit increase.', ['PSO'],13),
  sample('pso-supply', 'PSO approves supply agreement',
    'On 2026-12-14, Pakistan State Oil signed a fuel supply agreement.', ['PSO'],14),
];
const wire = [
  sample('energy-import-cost-scenarios-wire', 'Sample energy briefing revisits import-cost scenarios',
    'A fictional wire item covers the same briefing from a different source.', ['PSO'],12),
  sample('bank-deposit-planning', 'Sample research note explores deposit planning',
    'A fictional research desk compares deposit assumptions in banking.', ['HBL'],12),
  sample('hbl-results', 'HBL reports lower earnings', 'On 2026-12-15, Habib Bank Limited reported a 6% profit decline.', ['HBL'],15),
  sample('sbp-rate', 'State Bank raises policy rate', 'On 2026-12-16, State Bank of Pakistan raised the policy rate by 25 basis points.', [],16),
];

type Source = (id: SourceId, signal: AbortSignal, known?:ReadonlySet<string>) => Promise<{ status: number; items: unknown }>;
const provider: Source = async (id, signal, known) => {
  switch (id) {
    case 'bis-sbp': return readBis(signal);
    case 'pk-references': return {status:200,items:referenceReports(new Date())};
    case 'gov-uk-pk': return readUkNews(signal, known);
    case 'world-bank-pk': return readWorldBank(signal, known);
    case 'sample-market-desk': return { status: 200, items: desk };
    case 'sample-economy-wire': return { status: 200, items: wire };
    case 'sample-company-bulletin': return { status: 503, items: [] };
  }
};

export async function readBatch(id: SourceId, source: Source = provider, timeout = id.startsWith('sample-') ? 3000 : 20000, known?:ReadonlySet<string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await Promise.race([
      source(id, controller.signal,known),
      new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error()), { once: true })),
    ]);
    if (response.status === 429) return { error: 'Source rate limited. Retry later.' };
    if ([401,403].includes(response.status)) return { error: 'Source permission denied.' };
    if (response.status !== 200) return { error: 'Source unavailable.' };
    const schema: z.ZodType<Report> = id==='bis-sbp' || id==='pk-references' ? report.extend({
      url: id==='bis-sbp' ? z.string().regex(bisUrl) : z.string().refine(url=>referenceUrls.has(url)),
      assetIds:z.array(z.never()).max(0),sourceDate:z.iso.date(),
    }) : id === 'world-bank-pk' ? report.extend({
      url: z.string().regex(/^https:\/\/projects\.worldbank\.org\/en\/projects-operations\/project-detail\/P[0-9]{6}$/),
      publishedAt: z.null(), assetIds: z.array(z.never()).max(0),
    }) : id === 'gov-uk-pk' ? report.extend({
      url: z.string().regex(/^https:\/\/www\.gov\.uk\/government\/news\/[a-z0-9-]{1,240}$/),
      publishedAt: z.null(), assetIds: z.array(z.never()).max(0),
    }) : report;
    const parsed = z.array(schema.refine(dated)).max(id==='gov-uk-pk' ? 300 : 100).safeParse(response.items);
    if (!parsed.success) return { error: 'Invalid feed. No articles saved.' };
    return { items: parsed.data };
  } catch {
    return { error: controller.signal.aborted ? 'Source timed out.' : 'Source unavailable.' };
  } finally { clearTimeout(timer); }
}

const taxonomy = {
  Energy: ['fuel','oil','energy','pso','ogdc'],
  Banking: ['bank','deposit','banking','hbl'],
  Industrials: ['cement','freight','manufacturing'],
  Economy: ['policy','rate','inflation','gdp'],
};

const publicTaxonomy = {
  ...taxonomy, Economy: [...taxonomy.Economy,'jetco','trade','exports','imports','investment','aid','finance','business'],
};

export function categorize(item: Pick<Report,'title'|'summary'>, source?: SourceId) {
  const words = new Set((item.title + ' ' + item.summary).toLowerCase().match(/[a-z]+/g));
  const scores = Object.entries(source === 'gov-uk-pk' ? publicTaxonomy : taxonomy).map(([category, terms]) => ({
    category, count: terms.filter(word => words.has(word)).length,
  })).sort((a,b) => b.count - a.count);
  const top = scores[0]!;
  if (!top.count || top.count === scores[1]!.count) return { category: 'Uncategorized', confidence: 0 };
  return { category: top.category, confidence: top.count / scores.reduce((sum, s) => sum + s.count, 1) };
}

function tokens(title: string) {
  return new Set((title.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter(word => !['a','an','the','in','of','sample','fictional'].includes(word)));
}

// Require shared issuer evidence and a close discovery window before title similarity.
export function nearDuplicate(a: Pick<Report,'title'|'assetIds'|'discoveredAt'>, b: Pick<Report,'title'|'assetIds'|'discoveredAt'>) {
  if (!a.assetIds.some(id => b.assetIds.includes(id)) ||
      Math.abs(Date.parse(a.discoveredAt) - Date.parse(b.discoveredAt)) > 48*3600000) return false;
  const left = tokens(a.title), right = tokens(b.title);
  const overlap = [...left].filter(word => right.has(word)).length;
  return overlap >= 4 && overlap / new Set([...left,...right]).size >= 0.7;
}
