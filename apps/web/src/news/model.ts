import type { NewsArticle, NewsArticleGroup, NewsFeed, NewsOperations, NewsCollectionRun } from '@ifms/contracts';
export type { NewsAsset, NewsSource, NewsArticle, NewsArticleGroup, NewsFeed, NewsOperations, NewsCollectionRun } from '@ifms/contracts';

export interface NewsAdapter {
  loadFeed(): Promise<NewsFeed>;
  loadArticle(id: string): Promise<NewsArticleGroup | null>;
  loadOperations(): Promise<NewsOperations>;
  requestCollection(sourceId: string): Promise<NewsCollectionRun>;
}

export type NewsDateBasis = 'published' | 'ingested' | 'source';

export interface NewsFilters {
  readonly category: string;
  readonly sourceId: string;
  readonly assetId: string;
  readonly from: string;
  readonly to: string;
  readonly dateBasis?: NewsDateBasis;
}

export const emptyNewsFilters: NewsFilters = { category: '', sourceId: '', assetId: '', from: '', to: '' };

const marketDateFormat = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Karachi',
});

export function newsDate(article: NewsArticle, basis: NewsDateBasis = 'ingested'): string | null {
  if (basis === 'source') {
    if (article.sourceDate) return article.sourceDate;
    // Only use dates in our attributed adapter envelopes, never dates from headline text.
    if (article.sourceId === 'world-bank-pk') {
      return /^On (\d{4}-\d{2}-\d{2}), the World Bank approved/.exec(article.summary)?.[1] ?? null;
    }
    const stamp = article.sourceId === 'gov-uk-pk'
      ? /GOV[.]UK public timestamp (\S+)\. Contains public sector/.exec(article.summary)?.[1] : null;
    return stamp && Number.isFinite(Date.parse(stamp)) ? marketDateFormat.format(new Date(stamp)) : null;
  }
  const timestamp = basis === 'published' ? article.publishedAt : article.ingestedAt;
  if (timestamp === null || !Number.isFinite(Date.parse(timestamp))) return null;
  return marketDateFormat.format(new Date(timestamp));
}

export function filterNews(groups: readonly NewsArticleGroup[], filters: NewsFilters): readonly NewsArticleGroup[] {
  return groups.filter(group => [group.canonical, ...group.duplicates].some(article => {
    if (filters.category && article.category !== filters.category) return false;
    if (filters.sourceId && article.sourceId !== filters.sourceId) return false;
    if (filters.assetId && !article.assetIds.includes(filters.assetId)) return false;
    if (!filters.from && !filters.to) return true;

    const date = newsDate(article, filters.dateBasis);
    return date !== null && (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
  }));
}
