export interface NewsAsset {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
}

export interface NewsSource {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly health: 'ready' | 'degraded' | 'unavailable';
}

export interface NewsArticle {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceId: string;
  readonly category: string;
  readonly categoryMethod?: string;
  readonly assetIds: readonly string[];
  readonly publishedAt: string | null;
  readonly discoveredAt: string;
  readonly ingestedAt: string;
  readonly href?: string;
}

export interface NewsArticleGroup {
  readonly canonical: NewsArticle;
  readonly duplicates: readonly NewsArticle[];
}

export interface NewsFeed {
  readonly groups: readonly NewsArticleGroup[];
  readonly sources: readonly NewsSource[];
  readonly assets: readonly NewsAsset[];
  readonly categories: readonly string[];
}

export interface NewsCollectionRun {
  readonly id: string;
  readonly sourceId: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly status: 'completed' | 'failed' | 'running';
  readonly received: number;
  readonly accepted: number;
  readonly duplicates: number;
  readonly message: string | null;
}

export interface NewsOperations {
  readonly sources: readonly NewsSource[];
  readonly runs: readonly NewsCollectionRun[];
}

export interface NewsAdapter {
  loadFeed(): Promise<NewsFeed>;
  loadArticle(id: string): Promise<NewsArticleGroup | null>;
  loadOperations(): Promise<NewsOperations>;
  requestCollection(sourceId: string): Promise<NewsCollectionRun>;
}

export type NewsDateBasis = 'published' | 'ingested';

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
