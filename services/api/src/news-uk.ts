import { createHash } from 'node:crypto';
import { z } from 'zod';
import { readPublicNews } from './news-public.js';

const page = z.object({
  results: z.array(z.object({
    link: z.string().regex(/^\/government\/news\/[a-z0-9-]{1,240}$/),
    content_store_document_type: z.enum(['news_story','world_news_story','press_release']),
    public_timestamp: z.iso.datetime({ offset: true }),
    title: z.string().trim().min(1).max(300),
  })).min(1).max(100),
});
const financial = /\b(?:investments?|trade|jetco|financ(?:e|ing|ial)|funding|econom(?:y|ic)|business(?:es)?|aid|exports?|imports?|banking|loans?|grants?)\b/i;

export function ukReports(payload: unknown, now: Date) {
  return page.parse(payload).results
    .filter(item => /\bpakistani?\b/i.test(item.title) && financial.test(item.title))
    .map(item => {
      if (Date.parse(item.public_timestamp) > now.getTime()) throw new Error('Future news timestamp');
      const url = 'https://www.gov.uk' + item.link;
      const id = 'uk-' + createHash('sha256').update(url).digest('hex');
      // public_timestamp may reflect a subsequent edit. Never infer first publication or occurrence.
      return {
        id, externalId: id, title: item.title, assetIds: [], url,
        summary: 'The UK government issued a financial news update about Pakistan. GOV.UK public timestamp ' +
          item.public_timestamp + '. Contains public sector information licensed under the Open Government Licence v3.0.',
        publishedAt: null, discoveredAt: now.toISOString(),
      };
    });
}

export function readUkNews(signal: AbortSignal, known?:ReadonlySet<string>) {
  return readPublicNews('gov-uk-pk', signal, ukReports, known);
}
