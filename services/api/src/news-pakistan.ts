import { createHash } from 'node:crypto';
import { z } from 'zod';
import { readPublicNews } from './news-public.js';

// Original factual notes. A document or decision date is not a publication time.
// Do not fetch or reproduce publisher material when replaying these links.
const references = [
  ['2026-10-30','Oil and Gas Development Company declares an interim dividend','The declared amount was PKR 5 per share.',
    'https://ogdcl.com/cms-admin/uploads/Annexure_III_Financial_Highlights_LSE_e1f7f9775c.pdf'],
  ['2026-02-18','Habib Bank Limited reports 2025 profit before tax','The bank reported PKR 148.1 billion before tax.',
    'https://www.hbl.com/assets/documents/Media_Release_HBL_Annual_Financial_Results_25_-_18Feb26_%28003%29.pdf'],
  ['2026-10-23','Systems Limited reports nine-month revenue growth','Consolidated revenue rose 33.2% in the nine months to September 2026.',
    'https://www.systemsltd.com/sites/default/files/2026-10/SL%20Q3%202026%20V4.pdf'],
  ['2025-08-08','Lucky Cement reports FY2025 standalone earnings','Standalone earnings per share were PKR 22.59 for the year to June 2025.',
    'https://assets.lucky-cement.com/Annual_Report_2025_7c9f8f1249.pdf'],
  ['2025-08-19','Pakistan State Oil declares FY2025 dividend','The company declared PKR 10 per share.',
    'https://psopk.com/index.php/en/media/press-releases/pso-shows-resilience-in-a-challenging-market-posts-profit-after-tax-of-pkr-209-billion-in-fy25'],
  ['2026-03-18','Systems Limited receives merger clearance for Confiz proposal','The Competition Commission permitted the proposed merger. Clearance does not confirm completion.',
    'https://appadminccp.cc.gov.pk/mergerorders/b37a9eb6589202aaa20ef611c0b38bfe.pdf'],
  ['2024-02-15','Competition Commission clears Lucky Cement investment proposal','The regulator approved a proposed 33.33% interest in National Resources.',
    'https://cc.gov.pk/home/viewpressreleases/443'],
  ['2026-10-26','Pakistan State Oil board nomination proposal approved','A cabinet committee considered nominations for the company board.',
    'https://pid.gov.pk/site/press_detail/34528'],
  ['2026-12-14','December monetary policy statement from the State Bank of Pakistan','Official decision reference for December 2026.',
    'https://www.sbp.org.pk/assets/documents/press-release/PR-14-December-2026.pdf'],
  ['2026-10-26','October monetary policy statement from the State Bank of Pakistan','Official decision reference for October 2026.',
    'https://www.sbp.org.pk/assets/documents/press-release/PR-26-Oct-2026-Eng.pdf'],
] as const;

export const referenceUrls = new Set<string>(references.map(row=>row[3]));
const key = (url:string)=>'pk-'+createHash('sha256').update(url).digest('hex');
export function referenceReports(now:Date) {
  return references.filter(([day])=>day<=now.toISOString().slice(0,10)).map(([sourceDate,title,summary,url])=>({
    id:key(url),externalId:key(url),title,summary,url,assetIds:[],publishedAt:null,sourceDate,discoveredAt:now.toISOString(),
  }));
}
export const bisUrl = /^https:\/\/www\.bis\.org\/speeches\/[a-z0-9-]{1,250}$/;

// Accept only the BIS RSS 1.0 plain-text item format. No DTD or external entities.
export function bisReports(input:unknown,now:Date) {
  const text=z.string().max(524288).parse(input);
  if (/<!/i.test(text) || !text.includes('<rdf:RDF ') || !text.trimEnd().endsWith('</rdf:RDF>')) throw Error('Invalid RSS');
  const items=text.split('<item ').slice(1);
  if (!items.length || items.length>100 || items.length!==text.split('</item>').length-1) throw Error('Invalid item count');
  return items.flatMap(raw=>{
    const [item]=raw.split('</item>');
    if (!item || !raw.includes('</item>')) throw Error('Incomplete item');
    function field(tag:string) {
      const parts=item!.split('<'+tag+'>');
      const value=parts[1]?.split('</'+tag+'>')[0];
      if (parts.length!==2 || !parts[1]?.includes('</'+tag+'>') || !value || /[<>]/.test(value)) throw Error('Invalid field');
      return value.trim().replaceAll('&apos;',"'").replaceAll('&quot;','"').replaceAll('&amp;','&');
    }
    if (!/\bState Bank of Pakistan\b/i.test(field('description'))) return [];
    const url=z.string().regex(bisUrl).parse(field('link'));
    if (!item.startsWith('rdf:about="'+url+'">')) throw Error('Mismatched link');
    const publishedAt=z.iso.datetime().parse(field('dc:date'));
    if (Date.parse(publishedAt)>now.getTime()) throw Error('Future record');
    return [{id:key(url),externalId:key(url),title:field('title'),url,assetIds:[],publishedAt,
      sourceDate:publishedAt.slice(0,10),discoveredAt:now.toISOString(),
      summary:'State Bank of Pakistan speech indexed by the Bank for International Settlements. Timestamp refers to BIS publication.'}];
  });
}
export function readBis(signal:AbortSignal) {
  return readPublicNews('bis-sbp',signal,bisReports);
}
