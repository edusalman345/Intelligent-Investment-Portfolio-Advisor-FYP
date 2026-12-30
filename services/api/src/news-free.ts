import type { FreeAnnouncement } from '@ifms/contracts';
import { z } from 'zod';

const symbols = ['OGDC', 'PSO', 'LUCK', 'HBL', 'SYS'] as const;
const page = z.object({ data: z.array(z.object({
  symbol: z.enum(symbols), title: z.string().trim().min(1).max(500),
  date: z.iso.date(), published_at: z.iso.date(), source_name: z.literal('psx'),
  document_url: z.string().max(500).nullish(),
})).max(5) });
const document = /^https:\/\/dps\.psx\.com\.pk\/download\/document\/\d+\.pdf$/;

export function parseAnnouncements(symbol: string, input: unknown, now: Date): FreeAnnouncement[] {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Karachi' }).format(now);
  return page.parse(input).data.map(item => {
    if (item.symbol !== symbol || item.published_at !== item.date || item.date > today) {
      throw new Error('Invalid announcement identity or publication date');
    }
    const url = item.document_url && document.test(item.document_url) ? item.document_url : null;
    return { symbol, title:item.title, date:item.date, url };
  });
}

// Public metadata only. Never download attachments or accept caller-supplied URLs.
export async function readAnnouncements(): Promise<FreeAnnouncement[]> {
  const signal = AbortSignal.timeout(10000);
  const batches = await Promise.all(symbols.map(async symbol => {
    // Query-string symbol filters can return other issuers. Use the dedicated path.
    const response = await fetch('https://api.psxlens.com/v1/announcements/' + symbol + '?limit=5',
      { signal, redirect:'error', credentials:'omit' });
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      throw new Error('Announcement provider unavailable');
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > 65536) throw new Error('Announcement response too large');
      chunks.push(chunk);
    }
    const text = new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks));
    return parseAnnouncements(symbol,JSON.parse(text),new Date());
  }));
  return batches.flat().sort((a,b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol));
}
